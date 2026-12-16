import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  INITIAL_AUDIO_TRACKS,
  INITIAL_NEWS,
  INITIAL_NOTICES,
  INITIAL_PHOTO_REPORTS,
  INITIAL_PORTAL_SETTINGS,
  INITIAL_PUBLICATIONS,
  INITIAL_VIDEO_REPORTS,
  SEED_SERVICE_REQUESTS,
  SERVICE_METADATA,
  buildHeroSlidesFromNews,
  filterNews,
  generateRandomTrackingCode,
  redactPublicServiceRecord,
  sanitizeMediaFilename,
  validateAudioTrackInput,
  validateNewsInput,
  validateNoticeInput,
  validatePhotoGalleryInput,
  validatePortalSettings,
  validatePublicationInput,
  validateServiceSubmission,
  validateVideoReportInput,
  type AdminAuditEntry,
  type MediaUploadRecord,
  type MultimediaDataset,
  type NewsArticle,
  type NewsCategory,
  type NoticeItem,
  type PortalSettings,
  type RequestStatus,
  type ServiceRequestRecord,
  type ServiceSubmissionInput,
} from '../utils/portalLogic.ts';
import {
  constantTimeEqualText,
  createBotChallenge,
  formatBotReasonFa,
  hashPassword,
  isIpLocked,
  listActiveIpLocks,
  recordUnauthorizedSecurityEvent,
  signAdminToken,
  validateAdminPasswordStrength,
  verifyAdminToken,
  verifyBotChallenge,
  verifyPassword,
  type IpLockRecord,
  type RateLimitState,
  type SecurityIncidentRecord,
} from '../utils/portalSecurity.ts';
import { buildPublicationPdfBytes } from '../utils/pdfBuilder.ts';
import {
  LEGACY_PLACEHOLDER_DATE_JALALI,
  getIranClockSnapshot,
  resolveEffectiveUpdateInfo,
  stampNowUpdateMetadata,
} from '../utils/iranTime.ts';
import {
  checkSqlHealth,
  isSqlConfigured,
  readMediaFromSql,
  readPortalStoreFromSql,
  saveMediaToSql,
  writePortalStoreToSql,
} from './portalDb.ts';
import { buildRobotsTxt, buildSitemapXml, resolveRequestOrigin } from '../utils/seoHelpers.ts';

const SERVER_BOOT_ISO = new Date().toISOString();

interface StoreData {
  sequence: number;
  requests: ServiceRequestRecord[];
  news: NewsArticle[];
  notices: NoticeItem[];
  multimedia: MultimediaDataset;
  settings: PortalSettings;
  auth: {
    passwordHash?: string;
    rateLimits: Record<string, RateLimitState>;
    ipBlocks: Record<string, IpLockRecord>;
    incidents: SecurityIncidentRecord[];
    usedChallengeNonces: string[];
    revokedJtis: string[];
  };
  media: MediaUploadRecord[];
  auditLogs: AdminAuditEntry[];
}

interface AdminRequest extends Request {
  adminJti?: string;
}

function resolveWritableDataDir(): string {
  const configured = process.env.PORTAL_DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'basij-portal-data');
  }
  return path.resolve(process.cwd(), '.data');
}

export function resolveUpstreamApiBase(): string {
  const explicit = process.env.PORTAL_UPSTREAM_API_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }
  if (process.env.VERCEL === '1' && process.env.CLOUDFLARE_WORKER_URL?.trim()) {
    return process.env.CLOUDFLARE_WORKER_URL.trim().replace(/\/+$/, '');
  }
  return '';
}

const DATA_DIR = resolveWritableDataDir();
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
const STORE_FILE = path.join(DATA_DIR, 'portal_store.json');
const LEGACY_REQUESTS_FILE = path.join(DATA_DIR, 'service_requests.json');

const IN_MEMORY_TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

let memoryStoreCache: StoreData | null = null;
const memoryMediaBuffers = new Map<string, Buffer>();

function defaultMultimedia(): MultimediaDataset {
  return {
    photos: [...INITIAL_PHOTO_REPORTS],
    videos: [...INITIAL_VIDEO_REPORTS],
    audio: [...INITIAL_AUDIO_TRACKS],
    publications: [...INITIAL_PUBLICATIONS],
  };
}

function createInitialStore(): StoreData {
  return {
    sequence: 1003,
    requests: [...SEED_SERVICE_REQUESTS],
    news: [...INITIAL_NEWS],
    notices: [...INITIAL_NOTICES],
    multimedia: defaultMultimedia(),
    settings: { ...INITIAL_PORTAL_SETTINGS },
    auth: {
      rateLimits: {},
      ipBlocks: {},
      incidents: [],
      usedChallengeNonces: [],
      revokedJtis: [],
    },
    media: [],
    auditLogs: [],
  };
}

function normalizeStore(parsed: Partial<StoreData>): StoreData {
  const defaults = createInitialStore();
  return {
    sequence: typeof parsed.sequence === 'number' ? parsed.sequence : defaults.sequence,
    requests: Array.isArray(parsed.requests) ? parsed.requests : defaults.requests,
    news: Array.isArray(parsed.news) ? parsed.news : defaults.news,
    notices: Array.isArray(parsed.notices) ? parsed.notices : defaults.notices,
    multimedia: parsed.multimedia
      ? {
          photos: Array.isArray(parsed.multimedia.photos)
            ? parsed.multimedia.photos
            : defaults.multimedia.photos,
          videos: Array.isArray(parsed.multimedia.videos)
            ? parsed.multimedia.videos
            : defaults.multimedia.videos,
          audio: Array.isArray(parsed.multimedia.audio)
            ? parsed.multimedia.audio
            : defaults.multimedia.audio,
          publications: Array.isArray(parsed.multimedia.publications)
            ? parsed.multimedia.publications
            : defaults.multimedia.publications,
        }
      : defaults.multimedia,
    settings: parsed.settings
      ? { ...INITIAL_PORTAL_SETTINGS, ...parsed.settings }
      : defaults.settings,
    auth: {
      passwordHash: parsed.auth?.passwordHash,
      rateLimits: parsed.auth?.rateLimits ?? {},
      ipBlocks: parsed.auth?.ipBlocks ?? {},
      incidents: Array.isArray(parsed.auth?.incidents) ? parsed.auth.incidents.slice(0, 80) : [],
      usedChallengeNonces: Array.isArray(parsed.auth?.usedChallengeNonces)
        ? parsed.auth.usedChallengeNonces.slice(-100)
        : [],
      revokedJtis: Array.isArray(parsed.auth?.revokedJtis)
        ? parsed.auth.revokedJtis.slice(-50)
        : [],
    },
    media: Array.isArray(parsed.media) ? parsed.media : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
  };
}

function loadStore(): StoreData {
  if (memoryStoreCache) {
    return memoryStoreCache;
  }

  const defaults = createInitialStore();
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<StoreData>;
      memoryStoreCache = normalizeStore(parsed);
      return memoryStoreCache;
    }

    if (fs.existsSync(LEGACY_REQUESTS_FILE)) {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_REQUESTS_FILE, 'utf8')) as {
        sequence?: number;
        requests?: ServiceRequestRecord[];
      };
      if (Array.isArray(legacy.requests)) {
        defaults.requests = legacy.requests;
      }
      if (typeof legacy.sequence === 'number') {
        defaults.sequence = legacy.sequence;
      }
    }
  } catch {
    // Fall back cleanly to initial state
  }

  memoryStoreCache = defaults;
  return memoryStoreCache;
}

let sqlHydrated = false;
let sqlHealthy = true;
let sqlHydratePromise: Promise<boolean> | null = null;
let sqlWriteChain: Promise<void> = Promise.resolve();

async function ensureSqlHydrated(): Promise<boolean> {
  if (!isSqlConfigured()) {
    sqlHydrated = true;
    sqlHealthy = true;
    return true;
  }
  if (sqlHydrated && sqlHealthy) {
    return true;
  }
  if (sqlHydratePromise) {
    return sqlHydratePromise;
  }

  sqlHydratePromise = (async () => {
    try {
      const rawJson = await readPortalStoreFromSql();
      if (rawJson) {
        const parsed = JSON.parse(rawJson) as Partial<StoreData>;
        memoryStoreCache = normalizeStore(parsed);
      } else {
        const initial = loadStore();
        await writePortalStoreToSql(JSON.stringify(initial), new Date().toISOString());
      }
      sqlHydrated = true;
      sqlHealthy = true;
      return true;
    } catch {
      sqlHealthy = false;
      return false;
    } finally {
      sqlHydratePromise = null;
    }
  })();

  return sqlHydratePromise;
}

function saveStore(data: StoreData): Promise<void> {
  memoryStoreCache = data;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Keep serving from memory if persistent disk storage is read-only
  }

  if (isSqlConfigured()) {
    const payload = JSON.stringify(data);
    const nowIso = new Date().toISOString();
    sqlWriteChain = sqlWriteChain
      .then(() => writePortalStoreToSql(payload, nowIso))
      .catch(() => {
        // Keep serving and retry on next write
      });
    return sqlWriteChain;
  }
  return Promise.resolve();
}

function recordAudit(store: StoreData, action: string, detail: string, actor = 'مدیر پایگاه'): void {
  const entry: AdminAuditEntry = {
    id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    action,
    detail,
    actor,
    timestampIso: new Date().toISOString(),
  };
  store.auditLogs = [entry, ...store.auditLogs].slice(0, 40);
}

function touchPortalContentTimestamp(store: StoreData): void {
  const stamped = stampNowUpdateMetadata();
  store.settings.updatedAtIso = stamped.updatedAtIso;
  store.settings.updatedDateJalali = stamped.updatedDateJalali;
  store.settings.currentDateJalali = stamped.currentDateJalali;
}

function buildPublicSettings(store: StoreData): PortalSettings {
  const eff = resolveEffectiveUpdateInfo({
    updatedAtIso: store.settings.updatedAtIso,
    updatedDateJalali: store.settings.updatedDateJalali,
    auditTimestampsIso: store.auditLogs.map((a) => a.timestampIso),
    fallbackIso: SERVER_BOOT_ISO,
  });
  return {
    ...store.settings,
    currentDateJalali: getIranClockSnapshot().jalaliLong,
    updatedAtIso: eff.updatedAtIso,
    updatedDateJalali: eff.updatedDateJalali,
  };
}

function getClientKey(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

async function requireAdminMiddleware(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const clientIp = getClientKey(req);
  const store = loadStore();
  const lockCheck = isIpLocked(store.auth.ipBlocks, clientIp);
  if (lockCheck.locked) {
    res.status(423).json({
      error: `نشانی IP شما به دلیل تلاش غیرمجاز تا ${lockCheck.retryAfterSeconds} ثانیه مسدود است.`,
      retryAfterSeconds: lockCheck.retryAfterSeconds,
      lockedIp: true,
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'احراز هویت مدیریت انجام نشده است.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const payload = await verifyAdminToken(token, IN_MEMORY_TOKEN_SECRET);
  if (!payload) {
    const evt = recordUnauthorizedSecurityEvent({
      ip: clientIp,
      userAgent: String(req.headers['user-agent'] || ''),
      type: 'token_tampering',
      detail: `ارسال توکن نامعتبر یا منقضی به مسیر محافظت‌شده ${req.path}`,
      immediateLock: false,
      maxFailedAttempts: store.settings.maxFailedAttempts,
      ipBanMinutes: store.settings.ipBanMinutes,
      rateLimits: store.auth.rateLimits,
      ipBlocks: store.auth.ipBlocks,
      incidents: store.auth.incidents,
    });
    recordAudit(store, 'هشدار امنیتی توکن', evt.incident.detail, clientIp);
    saveStore(store);
    res.status(401).json({ error: 'نشست مدیریت منقضی شده یا نامعتبر است.' });
    return;
  }

  if (store.auth.revokedJtis.includes(payload.jti)) {
    res.status(401).json({ error: 'این نشست مدیریت قبلاً بسته شده است.' });
    return;
  }

  req.adminJti = payload.jti;
  next();
}

async function forwardToUpstreamApi(req: Request, res: Response, upstreamBase: string): Promise<void> {
  const targetUrl = `${upstreamBase}${req.originalUrl}`;
  const headers: Record<string, string> = {};
  const forwardHeaderNames = ['authorization', 'content-type', 'accept', 'user-agent', 'x-forwarded-for'];

  for (const name of forwardHeaderNames) {
    const value = req.headers[name];
    if (typeof value === 'string' && value) {
      headers[name] = value;
    }
  }

  let body: BodyInit | undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined) {
    body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (!headers['content-type']) {
      headers['content-type'] = 'application/json';
    }
  }

  const upstreamRes = await fetch(targetUrl, {
    method: req.method,
    headers,
    body,
  });

  res.status(upstreamRes.status);
  for (const headerName of ['content-type', 'cache-control', 'content-disposition', 'x-content-type-options']) {
    const val = upstreamRes.headers.get(headerName);
    if (val) {
      res.setHeader(headerName, val);
    }
  }

  const bytes = Buffer.from(await upstreamRes.arrayBuffer());
  res.send(bytes);
}

export function createPortalApp(): Express {
  const app = express();
  app.set('trust proxy', true);
  app.use('/api/admin/media', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '128kb' }));

  const upstreamBase = resolveUpstreamApiBase();
  if (upstreamBase) {
    app.use('/api', async (req, res, next) => {
      if (req.path === '/health') {
        next();
        return;
      }
      try {
        await forwardToUpstreamApi(req, res, upstreamBase);
      } catch {
        res.status(502).json({
          error: 'اتصال به سرور بالادست درگاه برقرار نشد. لطفاً لحظاتی دیگر تلاش کنید.',
        });
      }
    });
  }

  app.get('/robots.txt', (req, res) => {
    const origin = resolveRequestOrigin(req.headers, process.env.APP_URL);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', async (req, res) => {
    await ensureSqlHydrated().catch(() => false);
    const origin = resolveRequestOrigin(req.headers, process.env.APP_URL);
    const store = loadStore();
    const visibleNewsIds = store.news.filter((n) => !n.hidden).map((n) => n.id);
    const publicSettings = buildPublicSettings(store);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(
      buildSitemapXml({
        baseUrl: origin,
        lastModifiedIso: publicSettings.updatedAtIso,
        newsIds: visibleNewsIds,
      })
    );
  });

  app.get('/api/health', async (_req, res) => {
    const db = await checkSqlHealth();
    res.json({
      ok: db.connected,
      service: 'basij-dastgheib-kangavar-portal',
      mode: upstreamBase ? 'upstream-proxy' : 'standalone-node',
      database: upstreamBase ? 'upstream-worker' : db.dialect,
      dbConnected: upstreamBase ? true : db.connected,
      vercel: process.env.VERCEL === '1',
    });
  });

  if (!upstreamBase) {
    app.use('/api', async (req, res, next) => {
      if (req.path === '/health') {
        next();
        return;
      }
      const ready = await ensureSqlHydrated();
      if (!ready && req.path !== '/portal') {
        res.status(503).json({
          error: 'اتصال به پایگاه داده سرور برقرار نشد. لطفاً تنظیمات دیتابیس را بررسی کنید.',
        });
        return;
      }
      next();
    });
  }

  app.get('/api/media/:key', async (req, res) => {
    const rawKey = decodeURIComponent(req.params.key).trim();
    const safeKey = sanitizeMediaFilename(rawKey);
    if (!safeKey || safeKey !== rawKey) {
      res.status(400).json({ error: 'نام فایل نامعتبر است.' });
      return;
    }

    const store = loadStore();
    const meta = store.media.find((m) => m.key === safeKey);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', meta?.contentType || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const targetPath = path.resolve(MEDIA_DIR, safeKey);
    if (targetPath.startsWith(MEDIA_DIR + path.sep) && fs.existsSync(targetPath)) {
      res.sendFile(targetPath);
      return;
    }

    const memBuf = memoryMediaBuffers.get(safeKey);
    if (memBuf) {
      res.send(memBuf);
      return;
    }

    if (isSqlConfigured()) {
      try {
        const fromSql = await readMediaFromSql(safeKey);
        if (fromSql) {
          res.setHeader('Content-Type', fromSql.contentType);
          memoryMediaBuffers.set(safeKey, fromSql.buffer);
          res.send(fromSql.buffer);
          return;
        }
      } catch {
        // Fall through to 404
      }
    }

    res.status(404).json({ error: 'فایل درخواستی یافت نشد.' });
  });

  app.get('/api/portal', async (_req, res) => {
    if (process.env.DISABLE_DB === 'true' || (isSqlConfigured() && !(await ensureSqlHydrated()))) {
      const snap = getIranClockSnapshot();
      res.json({
        dbConnected: false,
        slides: [],
        notices: [],
        news: [],
        settings: {
          ...INITIAL_PORTAL_SETTINGS,
          currentDateJalali: snap.jalaliLong,
          updatedDateJalali: snap.jalaliNumeric,
          updatedAtIso: snap.iso,
        },
        multimedia: { photos: [], videos: [], audio: [], publications: [] },
      });
      return;
    }
    const store = loadStore();
    const visibleNews = store.news
      .filter((n) => !n.hidden)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    const visibleNotices = store.notices.filter((n) => !n.hidden);
    const slides = buildHeroSlidesFromNews(visibleNews, store.settings.featuredNewsIds);
    res.json({
      dbConnected: true,
      slides,
      notices: visibleNotices,
      news: visibleNews,
      settings: buildPublicSettings(store),
      multimedia: store.multimedia,
    });
  });

  app.get('/api/news', (req, res) => {
    const store = loadStore();
    const visibleNews = store.news.filter((n) => !n.hidden);
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const category = (typeof req.query.category === 'string' ? req.query.category : 'all') as NewsCategory;
    res.json({ items: filterNews(visibleNews, { query, category }) });
  });

  app.get('/api/news/:id', (req, res) => {
    const store = loadStore();
    const article = store.news.find((item) => item.id === req.params.id && !item.hidden);
    if (!article) {
      res.status(404).json({ error: 'خبر مورد نظر یافت نشد.' });
      return;
    }
    res.json({ item: article });
  });

  app.get('/api/notices', (_req, res) => {
    const store = loadStore();
    res.json({ items: store.notices.filter((n) => !n.hidden) });
  });

  app.get('/api/multimedia', (_req, res) => {
    const store = loadStore();
    res.json(store.multimedia);
  });

  app.get('/api/publications/:id/pdf', (req, res) => {
    const store = loadStore();
    const pub = store.multimedia.publications.find((item) => item.id === req.params.id);
    if (!pub) {
      res.status(404).json({ error: 'نشریه درخواستی یافت نشد.' });
      return;
    }
    const bytes = buildPublicationPdfBytes(pub);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${pub.pdfFileName}"`);
    res.send(Buffer.from(bytes));
  });

  app.post('/api/services', async (req, res) => {
    const body = (req.body ?? {}) as ServiceSubmissionInput;
    const validation = validateServiceSubmission(body);
    if (!validation.valid) {
      res.status(400).json({ error: 'اطلاعات فرم ناقص یا نامعتبر است.', errors: validation.errors });
      return;
    }

    const store = loadStore();
    const snap = getIranClockSnapshot();
    let trackingCode = generateRandomTrackingCode(String(snap.jalaliYear));
    for (let i = 0; i < 5; i++) {
      const exists = store.requests.some((r) => r.trackingCode.toUpperCase() === trackingCode);
      if (!exists) break;
      trackingCode = generateRandomTrackingCode(String(snap.jalaliYear));
    }

    const meta = SERVICE_METADATA[validation.sanitized.serviceType];
    const created: ServiceRequestRecord = {
      ...validation.sanitized,
      trackingCode,
      status: 'pending',
      submittedAtJalali: snap.jalaliNumeric,
      createdAtIso: snap.iso,
      unitNote: meta.unitNote,
    };

    store.requests.unshift(created);
    await saveStore(store);

    const workerUrl = process.env.CLOUDFLARE_WORKER_URL?.trim();
    if (workerUrl) {
      try {
        await fetch(`${workerUrl.replace(/\/$/, '')}/api/services`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.sanitized),
        });
      } catch {
        // Local persistence remains authoritative if optional upstream sync is unavailable
      }
    }

    res.status(201).json({ item: redactPublicServiceRecord(created) });
  });

  app.get('/api/services/:trackingCode', (req, res) => {
    const code = decodeURIComponent(req.params.trackingCode).trim().toUpperCase();
    const store = loadStore();
    const found = store.requests.find((item) => item.trackingCode.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: 'درخواستی با این کد رهگیری یافت نشد.' });
      return;
    }
    res.json({ item: redactPublicServiceRecord(found) });
  });

  // ==================== ADMIN SECURITY & AUTH ====================
  app.get('/api/admin/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();
    const clientIp = getClientKey(req);
    const lock = isIpLocked(store.auth.ipBlocks, clientIp);
    res.json({
      initialized: Boolean(envPass || store.auth.passwordHash),
      envLocked: Boolean(envPass),
      rateLimitedSeconds: lock.locked ? lock.retryAfterSeconds : 0,
      lockedReason: lock.locked ? lock.record.reason : undefined,
      d1Bound: false,
      r2Bound: false,
    });
  });

  app.get('/api/admin/challenge', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = getClientKey(req);
    const store = loadStore();
    const lock = isIpLocked(store.auth.ipBlocks, clientIp);
    if (lock.locked) {
      res.status(423).json({
        error: `این IP به دلیل تلاش‌های مشکوک تا ${lock.retryAfterSeconds} ثانیه مسدود است.`,
        retryAfterSeconds: lock.retryAfterSeconds,
      });
      return;
    }
    const challenge = await createBotChallenge(IN_MEMORY_TOKEN_SECRET, clientIp);
    res.json(challenge);
  });

  app.post('/api/admin/setup', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();
    const clientIp = getClientKey(req);
    const userAgent = String(req.headers['user-agent'] || '');

    const lock = isIpLocked(store.auth.ipBlocks, clientIp);
    if (lock.locked) {
      res.status(423).json({
        error: `نشانی IP شما تا ${lock.retryAfterSeconds} ثانیه مسدود است.`,
        retryAfterSeconds: lock.retryAfterSeconds,
      });
      return;
    }

    if (envPass || store.auth.passwordHash) {
      res.status(409).json({
        error: 'رمز عبور مدیریت قبلاً تنظیم شده است و امکان بازنشانی از این مسیر وجود ندارد.',
      });
      return;
    }

    const botCheck = await verifyBotChallenge({
      challengeToken: String(req.body?.challengeToken || ''),
      captchaAnswer: String(req.body?.captchaAnswer || ''),
      honeypot: typeof req.body?.honeypot === 'string' ? req.body.honeypot : '',
      secret: IN_MEMORY_TOKEN_SECRET,
      clientIp,
      usedNonces: store.auth.usedChallengeNonces,
    });

    if (!botCheck.ok) {
      const evt = recordUnauthorizedSecurityEvent({
        ip: clientIp,
        userAgent,
        type: 'bot_detected',
        detail: `تلاش ربات/نامعتبر در صفحه راه‌اندازی: ${formatBotReasonFa(botCheck.reason)}`,
        immediateLock: botCheck.reason === 'honeypot_trap',
        maxFailedAttempts: store.settings.maxFailedAttempts,
        ipBanMinutes: store.settings.ipBanMinutes,
        rateLimits: store.auth.rateLimits,
        ipBlocks: store.auth.ipBlocks,
        incidents: store.auth.incidents,
      });
      recordAudit(store, 'تشخیص ربات در ورود', evt.incident.detail, clientIp);
      await saveStore(store);
      res.status(evt.lockedNow ? 423 : 400).json({
        error: botCheck.error,
        retryAfterSeconds: evt.lockedNow
          ? Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1000))
          : 0,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const check = validateAdminPasswordStrength(password);
    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    store.auth.usedChallengeNonces = [...store.auth.usedChallengeNonces, botCheck.nonce].slice(-100);
    store.auth.passwordHash = await hashPassword(password);
    recordAudit(store, 'راه‌اندازی امنیت مدیریت', `رمز عبور اصلی ثبت و قفل شد (${clientIp})`);
    await saveStore(store);

    const { token, payload } = await signAdminToken(IN_MEMORY_TOKEN_SECRET, 3600);
    res.status(201).json({ token, expiresAt: payload.exp });
  });

  app.post('/api/admin/login', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const store = loadStore();
    const clientIp = getClientKey(req);
    const userAgent = String(req.headers['user-agent'] || '');

    const lock = isIpLocked(store.auth.ipBlocks, clientIp);
    if (lock.locked) {
      res.status(423).json({
        error: `این IP به دلیل تلاش غیرمجاز تا ${lock.retryAfterSeconds} ثانیه قفل شده است.`,
        retryAfterSeconds: lock.retryAfterSeconds,
      });
      return;
    }

    const botCheck = await verifyBotChallenge({
      challengeToken: String(req.body?.challengeToken || ''),
      captchaAnswer: String(req.body?.captchaAnswer || ''),
      honeypot: typeof req.body?.honeypot === 'string' ? req.body.honeypot : '',
      secret: IN_MEMORY_TOKEN_SECRET,
      clientIp,
      usedNonces: store.auth.usedChallengeNonces,
    });

    if (!botCheck.ok) {
      const evt = recordUnauthorizedSecurityEvent({
        ip: clientIp,
        userAgent,
        type: 'bot_detected',
        detail: `رد شدن در بررسی ضدربات: ${formatBotReasonFa(botCheck.reason)}`,
        immediateLock: botCheck.reason === 'honeypot_trap',
        maxFailedAttempts: store.settings.maxFailedAttempts,
        ipBanMinutes: store.settings.ipBanMinutes,
        rateLimits: store.auth.rateLimits,
        ipBlocks: store.auth.ipBlocks,
        incidents: store.auth.incidents,
      });
      recordAudit(store, 'هشدار سیستم ضدربات', evt.incident.detail, clientIp);
      await saveStore(store);
      res.status(evt.lockedNow ? 423 : 400).json({
        error: botCheck.error,
        retryAfterSeconds: evt.lockedNow
          ? Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1000))
          : 0,
      });
      return;
    }

    store.auth.usedChallengeNonces = [...store.auth.usedChallengeNonces, botCheck.nonce].slice(-100);

    const candidate = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (!envPass && !store.auth.passwordHash) {
      res.status(409).json({
        error: 'هنوز رمز عبور مدیریت تعریف نشده است. ابتدا رمز اولیه را تنظیم کنید.',
      });
      return;
    }

    const valid = envPass
      ? constantTimeEqualText(candidate, envPass)
      : Boolean(store.auth.passwordHash && (await verifyPassword(candidate, store.auth.passwordHash)));

    if (!valid) {
      const evt = recordUnauthorizedSecurityEvent({
        ip: clientIp,
        userAgent,
        type: 'unauthorized_login',
        detail: `ورود غیرمجاز با رمز اشتباه (تلاش شماره ${(store.auth.rateLimits[clientIp]?.failedCount ?? 0) + 1})`,
        immediateLock: false,
        maxFailedAttempts: store.settings.maxFailedAttempts,
        ipBanMinutes: store.settings.ipBanMinutes,
        rateLimits: store.auth.rateLimits,
        ipBlocks: store.auth.ipBlocks,
        incidents: store.auth.incidents,
      });
      recordAudit(store, evt.lockedNow ? 'قفل شدن IP مهاجم' : 'ورود ناموفق', evt.incident.detail, clientIp);
      await saveStore(store);
      if (evt.lockedNow) {
        const retrySec = Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1000));
        res.status(423).json({
          error: `تلاش غیرمجاز شناسایی شد! IP شما به مدت ${store.settings.ipBanMinutes} دقیقه قفل و گزارش به رییس/فرمانده پایگاه ارسال شد.`,
          retryAfterSeconds: retrySec,
        });
        return;
      }
      res.status(401).json({
        error: `رمز عبور وارد شده صحیح نیست (${evt.attemptCount} از ${store.settings.maxFailedAttempts} خطا).`,
      });
      return;
    }

    delete store.auth.rateLimits[clientIp];
    recordAudit(store, 'ورود موفق مدیر', `نشست امن صادر شد (${clientIp})`);
    await saveStore(store);

    const { token, payload } = await signAdminToken(IN_MEMORY_TOKEN_SECRET, 3600);
    res.json({ token, expiresAt: payload.exp });
  });

  app.post('/api/admin/logout', requireAdminMiddleware, async (req: AdminRequest, res) => {
    const store = loadStore();
    if (req.adminJti) {
      store.auth.revokedJtis = [...store.auth.revokedJtis, req.adminJti].slice(-50);
    }
    recordAudit(store, 'خروج امن', 'نشست فعال مدیریت باطل شد.');
    await saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/password', requireAdminMiddleware, async (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(400).json({
        error: 'رمز عبور در متغیر امنیتی محیطی (Secret) قفل شده است و از طریق سرور تغییر می‌کند.',
      });
      return;
    }

    const store = loadStore();
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const validCurrent = Boolean(
      store.auth.passwordHash && (await verifyPassword(currentPassword, store.auth.passwordHash))
    );
    if (!validCurrent) {
      res.status(401).json({ error: 'رمز عبور فعلی صحیح نیست.' });
      return;
    }

    const strength = validateAdminPasswordStrength(newPassword);
    if (!strength.valid) {
      res.status(400).json({ error: strength.error });
      return;
    }

    store.auth.passwordHash = await hashPassword(newPassword);
    recordAudit(store, 'تغییر رمز عبور', 'رمز عبور مدیریت با موفقیت به‌روزرسانی شد.');
    await saveStore(store);
    res.json({ ok: true });
  });

  // ==================== PROTECTED ADMIN CRUD ROUTES ====================
  app.get('/api/admin/overview', requireAdminMiddleware, (_req, res) => {
    const store = loadStore();
    res.json({
      news: store.news,
      notices: store.notices,
      multimedia: store.multimedia,
      settings: buildPublicSettings(store),
      requests: store.requests,
      media: store.media,
      auditLogs: store.auditLogs,
      ipBlocks: listActiveIpLocks(store.auth.ipBlocks),
      incidents: store.auth.incidents,
      capabilities: { d1Bound: false, r2Bound: false },
    });
  });

  app.post('/api/admin/security/unblock', requireAdminMiddleware, async (req, res) => {
    const ip = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
    if (!ip) {
      res.status(400).json({ error: 'نشانی IP مشخص نشده است.' });
      return;
    }
    const store = loadStore();
    delete store.auth.ipBlocks[ip];
    delete store.auth.rateLimits[ip];
    recordAudit(store, 'رفع مسدودیت IP', `قفل نشانی ${ip} توسط مدیر باز شد.`);
    await saveStore(store);
    res.json({ ok: true, ipBlocks: listActiveIpLocks(store.auth.ipBlocks) });
  });

  app.post('/api/admin/security/block', requireAdminMiddleware, async (req, res) => {
    const ip = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
    const minutes = Math.max(5, Math.min(10080, Math.round(Number(req.body?.minutes) || 60)));
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'مسدودسازی دستی توسط فرماندهی/مدیریت پایگاه';
    if (!ip || ip.length < 3 || ip.length > 64) {
      res.status(400).json({ error: 'نشانی IP معتبر وارد کنید.' });
      return;
    }
    const store = loadStore();
    const lockedUntilMs = Date.now() + minutes * 60 * 1000;
    store.auth.ipBlocks[ip] = {
      ip,
      reason,
      blockedAtIso: new Date().toISOString(),
      lockedUntilMs,
      attemptCount: 1,
      source: 'manual',
    };
    recordAudit(store, 'مسدودسازی دستی IP', `${ip} به مدت ${minutes} دقیقه (${reason})`);
    await saveStore(store);
    res.json({ ok: true, ipBlocks: listActiveIpLocks(store.auth.ipBlocks) });
  });

  app.post('/api/admin/security/incidents/read', requireAdminMiddleware, async (req, res) => {
    const id = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
    const store = loadStore();
    store.auth.incidents = store.auth.incidents.map((inc) =>
      !id || inc.id === id ? { ...inc, status: 'reviewed' } : inc
    );
    await saveStore(store);
    res.json({ incidents: store.auth.incidents });
  });

  app.post('/api/admin/maintenance', requireAdminMiddleware, async (req, res) => {
    const store = loadStore();
    const check = validatePortalSettings(
      {
        ...store.settings,
        maintenanceMode: Boolean(req.body?.maintenanceMode),
        maintenanceTitle:
          typeof req.body?.maintenanceTitle === 'string'
            ? req.body.maintenanceTitle
            : store.settings.maintenanceTitle,
        maintenanceMessage:
          typeof req.body?.maintenanceMessage === 'string'
            ? req.body.maintenanceMessage
            : store.settings.maintenanceMessage,
        maintenanceEta:
          typeof req.body?.maintenanceEta === 'string'
            ? req.body.maintenanceEta
            : store.settings.maintenanceEta,
      },
      store.settings
    );
    if (!check.valid) {
      res.status(400).json({ error: 'مقادیر حالت بروزرسانی نامعتبر است.', errors: check.errors });
      return;
    }
    store.settings = check.sanitized;
    touchPortalContentTimestamp(store);
    recordAudit(
      store,
      check.sanitized.maintenanceMode ? 'فعال‌سازی حالت بروزرسانی' : 'پایان حالت بروزرسانی',
      check.sanitized.maintenanceTitle
    );
    await saveStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/admin/multimedia/:kind', requireAdminMiddleware, async (req, res) => {
    const kind = req.params.kind;
    const store = loadStore();
    const body = req.body ?? {};
    if (kind === 'photos') {
      const check = validatePhotoGalleryInput(body);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }
      const idx = store.multimedia.photos.findIndex((p) => p.id === check.sanitized.id);
      if (idx >= 0) store.multimedia.photos[idx] = check.sanitized;
      else store.multimedia.photos.unshift(check.sanitized);
      touchPortalContentTimestamp(store);
      recordAudit(store, 'مدیریت گالری تصاویر', check.sanitized.title);
      await saveStore(store);
      res.json({ item: check.sanitized, multimedia: store.multimedia });
      return;
    }
    if (kind === 'videos') {
      const check = validateVideoReportInput(body);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }
      const idx = store.multimedia.videos.findIndex((v) => v.id === check.sanitized.id);
      if (idx >= 0) store.multimedia.videos[idx] = check.sanitized;
      else store.multimedia.videos.unshift(check.sanitized);
      touchPortalContentTimestamp(store);
      recordAudit(store, 'مدیریت گزارش ویدیویی', check.sanitized.title);
      await saveStore(store);
      res.json({ item: check.sanitized, multimedia: store.multimedia });
      return;
    }
    if (kind === 'audio') {
      const check = validateAudioTrackInput(body);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }
      const idx = store.multimedia.audio.findIndex((a) => a.id === check.sanitized.id);
      if (idx >= 0) store.multimedia.audio[idx] = check.sanitized;
      else store.multimedia.audio.unshift(check.sanitized);
      touchPortalContentTimestamp(store);
      recordAudit(store, 'مدیریت صوت و پادکست', check.sanitized.title);
      await saveStore(store);
      res.json({ item: check.sanitized, multimedia: store.multimedia });
      return;
    }
    if (kind === 'publications') {
      const check = validatePublicationInput(body);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }
      const idx = store.multimedia.publications.findIndex((p) => p.id === check.sanitized.id);
      if (idx >= 0) store.multimedia.publications[idx] = check.sanitized;
      else store.multimedia.publications.unshift(check.sanitized);
      touchPortalContentTimestamp(store);
      recordAudit(store, 'مدیریت نشریه پایگاه', check.sanitized.title);
      await saveStore(store);
      res.json({ item: check.sanitized, multimedia: store.multimedia });
      return;
    }
    res.status(404).json({ error: 'بخش چندرسانه‌ای نامعتبر است.' });
  });

  app.delete('/api/admin/multimedia/:kind/:id', requireAdminMiddleware, async (req, res) => {
    const { kind, id } = req.params;
    const store = loadStore();
    if (kind === 'photos') store.multimedia.photos = store.multimedia.photos.filter((x) => x.id !== id);
    else if (kind === 'videos') store.multimedia.videos = store.multimedia.videos.filter((x) => x.id !== id);
    else if (kind === 'audio') store.multimedia.audio = store.multimedia.audio.filter((x) => x.id !== id);
    else if (kind === 'publications')
      store.multimedia.publications = store.multimedia.publications.filter((x) => x.id !== id);
    else {
      res.status(404).json({ error: 'بخش چندرسانه‌ای نامعتبر است.' });
      return;
    }
    touchPortalContentTimestamp(store);
    recordAudit(store, 'حذف مورد چندرسانه‌ای', `${kind}: ${id}`);
    await saveStore(store);
    res.json({ ok: true, multimedia: store.multimedia });
  });

  app.post('/api/admin/news', requireAdminMiddleware, async (req, res) => {
    const check = validateNewsInput(req.body ?? {});
    if (!check.valid) {
      res.status(400).json({ error: 'اطلاعات خبر ناقص یا نامعتبر است.', errors: check.errors });
      return;
    }
    const store = loadStore();
    const created: NewsArticle = {
      ...check.sanitized,
      id: `news-${Date.now()}`,
      categoryLabel: check.sanitized.categoryLabel!,
    };
    store.news.unshift(created);
    touchPortalContentTimestamp(store);
    recordAudit(store, 'انتشار خبر جدید', created.title);
    await saveStore(store);
    res.status(201).json({ item: created });
  });

  app.put('/api/admin/news/:id', requireAdminMiddleware, async (req, res) => {
    const id = req.params.id.trim();
    const check = validateNewsInput({ ...(req.body ?? {}), id });
    if (!check.valid) {
      res.status(400).json({ error: 'اطلاعات ویرایش خبر معتبر نیست.', errors: check.errors });
      return;
    }
    const store = loadStore();
    const idx = store.news.findIndex((n) => n.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'خبر مورد نظر یافت نشد.' });
      return;
    }
    const updated: NewsArticle = {
      ...check.sanitized,
      id,
      categoryLabel: check.sanitized.categoryLabel!,
    };
    store.news[idx] = updated;
    touchPortalContentTimestamp(store);
    recordAudit(store, 'ویرایش خبر', updated.title);
    await saveStore(store);
    res.json({ item: updated });
  });

  app.delete('/api/admin/news/:id', requireAdminMiddleware, async (req, res) => {
    const id = req.params.id.trim();
    const store = loadStore();
    store.news = store.news.filter((n) => n.id !== id);
    store.settings.featuredNewsIds = store.settings.featuredNewsIds.filter((fid) => fid !== id);
    touchPortalContentTimestamp(store);
    recordAudit(store, 'حذف خبر', `شناسه: ${id}`);
    await saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/notices', requireAdminMiddleware, async (req, res) => {
    const check = validateNoticeInput(req.body ?? {});
    if (!check.valid) {
      res.status(400).json({ error: 'اطلاعات اطلاعیه نامعتبر است.', errors: check.errors });
      return;
    }
    const store = loadStore();
    const created: NoticeItem = { ...check.sanitized, id: `notice-${Date.now()}` };
    store.notices.unshift(created);
    touchPortalContentTimestamp(store);
    recordAudit(store, 'ثبت اطلاعیه فوری', created.title);
    await saveStore(store);
    res.status(201).json({ item: created });
  });

  app.put('/api/admin/notices/:id', requireAdminMiddleware, async (req, res) => {
    const id = req.params.id.trim();
    const check = validateNoticeInput({ ...(req.body ?? {}), id });
    if (!check.valid) {
      res.status(400).json({ error: 'اطلاعات ویرایش اطلاعیه نامعتبر است.', errors: check.errors });
      return;
    }
    const store = loadStore();
    const idx = store.notices.findIndex((n) => n.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'اطلاعیه مورد نظر یافت نشد.' });
      return;
    }
    const updated: NoticeItem = { ...check.sanitized, id };
    store.notices[idx] = updated;
    touchPortalContentTimestamp(store);
    recordAudit(store, 'ویرایش اطلاعیه', updated.title);
    await saveStore(store);
    res.json({ item: updated });
  });

  app.delete('/api/admin/notices/:id', requireAdminMiddleware, async (req, res) => {
    const id = req.params.id.trim();
    const store = loadStore();
    store.notices = store.notices.filter((n) => n.id !== id);
    touchPortalContentTimestamp(store);
    recordAudit(store, 'حذف اطلاعیه', `شناسه: ${id}`);
    await saveStore(store);
    res.json({ ok: true });
  });

  app.patch('/api/admin/services/:trackingCode', requireAdminMiddleware, async (req, res) => {
    const code = decodeURIComponent(req.params.trackingCode).trim().toUpperCase();
    const status = req.body?.status as RequestStatus | undefined;
    const unitNote = typeof req.body?.unitNote === 'string' ? req.body.unitNote.trim() : '';

    if (status !== 'pending' && status !== 'reviewing' && status !== 'approved') {
      res.status(400).json({ error: 'وضعیت انتخاب‌شده معتبر نیست.' });
      return;
    }

    const store = loadStore();
    const idx = store.requests.findIndex((r) => r.trackingCode.toUpperCase() === code);
    if (idx === -1) {
      res.status(404).json({ error: 'درخواست مورد نظر یافت نشد.' });
      return;
    }

    const updated: ServiceRequestRecord = {
      ...store.requests[idx],
      status,
      unitNote: unitNote || store.requests[idx].unitNote,
    };
    store.requests[idx] = updated;
    recordAudit(store, 'به‌روزرسانی وضعیت پرونده', `${code} → ${status}`);
    await saveStore(store);
    res.json({ item: updated });
  });

  app.delete('/api/admin/services/:trackingCode', requireAdminMiddleware, async (req, res) => {
    const code = decodeURIComponent(req.params.trackingCode).trim().toUpperCase();
    const store = loadStore();
    const exists = store.requests.some((r) => r.trackingCode.toUpperCase() === code);
    if (!exists) {
      res.status(404).json({ error: 'درخواست مورد نظر یافت نشد.' });
      return;
    }
    store.requests = store.requests.filter((r) => r.trackingCode.toUpperCase() !== code);
    recordAudit(store, 'حذف درخواست پیگیری', `کد رهگیری: ${code}`);
    await saveStore(store);
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdminMiddleware, async (req, res) => {
    const store = loadStore();
    const check = validatePortalSettings(req.body ?? {}, store.settings);
    if (!check.valid) {
      res.status(400).json({ error: 'تنظیمات وارد شده معتبر نیست.', errors: check.errors });
      return;
    }
    const stamped = stampNowUpdateMetadata();
    const incomingUpdated = typeof req.body?.updatedDateJalali === 'string' ? req.body.updatedDateJalali.trim() : '';
    const userExplicitlyChangedDate =
      Boolean(incomingUpdated) &&
      incomingUpdated !== store.settings.updatedDateJalali &&
      incomingUpdated !== LEGACY_PLACEHOLDER_DATE_JALALI;

    store.settings = {
      ...check.sanitized,
      currentDateJalali: stamped.currentDateJalali,
      updatedDateJalali: userExplicitlyChangedDate ? incomingUpdated : stamped.updatedDateJalali,
      updatedAtIso: stamped.updatedAtIso,
    };
    recordAudit(store, 'ویرایش تنظیمات درگاه', `عنوان: ${check.sanitized.siteTitle}`);
    await saveStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/admin/media', requireAdminMiddleware, async (req, res) => {
    const filename = String(req.body?.filename || 'image.jpg');
    const contentType = String(req.body?.contentType || '');
    const dataBase64 = String(req.body?.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      res.status(400).json({ error: 'تنها فرمت‌های تصویر JPG، PNG و WebP مجاز هستند.' });
      return;
    }

    const buffer = Buffer.from(dataBase64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم تصویر باید کمتر از ۲ مگابایت باشد.' });
      return;
    }

    const key = `${Date.now()}-${sanitizeMediaFilename(filename)}`;
    memoryMediaBuffers.set(key, buffer);
    try {
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
      const targetPath = path.resolve(MEDIA_DIR, key);
      if (!targetPath.startsWith(MEDIA_DIR + path.sep)) {
        res.status(400).json({ error: 'مسیر فایل نامعتبر است.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
    } catch {
      // Keep buffer in memory if persistent disk storage is read-only
    }

    const uploadedAtIso = new Date().toISOString();
    if (isSqlConfigured()) {
      try {
        await saveMediaToSql(key, contentType, buffer.byteLength, buffer, uploadedAtIso);
      } catch {
        // Keep filesystem / memory fallback if SQL media write fails
      }
    }

    const record: MediaUploadRecord = {
      key,
      url: `/api/media/${key}`,
      contentType,
      sizeBytes: buffer.byteLength,
      uploadedAtIso,
    };

    const store = loadStore();
    store.media.unshift(record);
    recordAudit(store, 'بارگذاری تصویر جدید', `${key} (${Math.round(buffer.byteLength / 1024)} KB)`);
    await saveStore(store);
    res.status(201).json({ item: record });
  });

  return app;
}
