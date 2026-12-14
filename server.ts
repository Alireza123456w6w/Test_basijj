import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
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
  generateTrackingCode,
  sanitizeMediaFilename,
  validateNewsInput,
  validateNoticeInput,
  validatePortalSettings,
  validateServiceSubmission,
  type AdminAuditEntry,
  type MediaUploadRecord,
  type NewsArticle,
  type NewsCategory,
  type NoticeItem,
  type PortalSettings,
  type RequestStatus,
  type ServiceRequestRecord,
  type ServiceSubmissionInput,
} from './src/utils/portalLogic.ts';
import {
  checkLoginRateLimit,
  constantTimeEqualText,
  hashPassword,
  nextFailedRateLimitState,
  signAdminToken,
  validateAdminPasswordStrength,
  verifyAdminToken,
  verifyPassword,
  type RateLimitState,
} from './src/utils/portalSecurity.ts';
import { buildPublicationPdfBytes } from './src/utils/pdfBuilder.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
const STORE_FILE = path.join(DATA_DIR, 'portal_store.json');
const LEGACY_REQUESTS_FILE = path.join(DATA_DIR, 'service_requests.json');

interface StoreData {
  sequence: number;
  requests: ServiceRequestRecord[];
  news: NewsArticle[];
  notices: NoticeItem[];
  settings: PortalSettings;
  auth: {
    passwordHash?: string;
    rateLimits: Record<string, RateLimitState>;
    revokedJtis: string[];
  };
  media: MediaUploadRecord[];
  auditLogs: AdminAuditEntry[];
}

const IN_MEMORY_TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

function loadStore(): StoreData {
  const defaults: StoreData = {
    sequence: 1003,
    requests: [...SEED_SERVICE_REQUESTS],
    news: [...INITIAL_NEWS],
    notices: [...INITIAL_NOTICES],
    settings: { ...INITIAL_PORTAL_SETTINGS },
    auth: { rateLimits: {}, revokedJtis: [] },
    media: [],
    auditLogs: [],
  };

  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<StoreData>;
      return {
        sequence: typeof parsed.sequence === 'number' ? parsed.sequence : defaults.sequence,
        requests: Array.isArray(parsed.requests) ? parsed.requests : defaults.requests,
        news: Array.isArray(parsed.news) ? parsed.news : defaults.news,
        notices: Array.isArray(parsed.notices) ? parsed.notices : defaults.notices,
        settings: parsed.settings
          ? { ...INITIAL_PORTAL_SETTINGS, ...parsed.settings }
          : defaults.settings,
        auth: {
          passwordHash: parsed.auth?.passwordHash,
          rateLimits: parsed.auth?.rateLimits ?? {},
          revokedJtis: Array.isArray(parsed.auth?.revokedJtis) ? parsed.auth.revokedJtis.slice(-50) : [],
        },
        media: Array.isArray(parsed.media) ? parsed.media : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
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
  return defaults;
}

function saveStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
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

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'local';
}

interface AdminRequest extends Request {
  adminJti?: string;
}

async function requireAdminMiddleware(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'احراز هویت مدیریت انجام نشده است.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const payload = await verifyAdminToken(token, IN_MEMORY_TOKEN_SECRET);
  if (!payload) {
    res.status(401).json({ error: 'نشست مدیریت منقضی شده یا نامعتبر است.' });
    return;
  }

  const store = loadStore();
  if (store.auth.revokedJtis.includes(payload.jti)) {
    res.status(401).json({ error: 'این نشست مدیریت قبلاً بسته شده است.' });
    return;
  }

  req.adminJti = payload.jti;
  next();
}

async function createServer() {
  const app = express();
  app.use('/api/admin/media', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'basij-dastgheib-kangavar-portal' });
  });

  app.get('/api/media/:key', (req, res) => {
    const rawKey = decodeURIComponent(req.params.key).trim();
    const safeKey = sanitizeMediaFilename(rawKey);
    if (!safeKey || safeKey !== rawKey) {
      res.status(400).json({ error: 'نام فایل نامعتبر است.' });
      return;
    }
    const targetPath = path.resolve(MEDIA_DIR, safeKey);
    if (!targetPath.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'فایل درخواستی یافت نشد.' });
      return;
    }

    const store = loadStore();
    const meta = store.media.find((m) => m.key === safeKey);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', meta?.contentType || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  app.get('/api/portal', (_req, res) => {
    const store = loadStore();
    const slides = buildHeroSlidesFromNews(store.news, store.settings.featuredNewsIds);
    res.json({
      slides,
      notices: store.notices,
      news: store.news,
      settings: store.settings,
      multimedia: {
        photos: INITIAL_PHOTO_REPORTS,
        videos: INITIAL_VIDEO_REPORTS,
        audio: INITIAL_AUDIO_TRACKS,
        publications: INITIAL_PUBLICATIONS,
      },
    });
  });

  app.get('/api/news', (req, res) => {
    const store = loadStore();
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const category = (typeof req.query.category === 'string' ? req.query.category : 'all') as NewsCategory;
    res.json({ items: filterNews(store.news, { query, category }) });
  });

  app.get('/api/news/:id', (req, res) => {
    const store = loadStore();
    const article = store.news.find((item) => item.id === req.params.id);
    if (!article) {
      res.status(404).json({ error: 'خبر مورد نظر یافت نشد.' });
      return;
    }
    res.json({ item: article });
  });

  app.get('/api/notices', (_req, res) => {
    const store = loadStore();
    res.json({ items: store.notices });
  });

  app.get('/api/multimedia', (_req, res) => {
    res.json({
      photos: INITIAL_PHOTO_REPORTS,
      videos: INITIAL_VIDEO_REPORTS,
      audio: INITIAL_AUDIO_TRACKS,
      publications: INITIAL_PUBLICATIONS,
    });
  });

  app.get('/api/publications/:id/pdf', (req, res) => {
    const pub = INITIAL_PUBLICATIONS.find((item) => item.id === req.params.id);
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
    const trackingCode = generateTrackingCode(store.sequence, '1405');
    store.sequence += 1;

    const meta = SERVICE_METADATA[validation.sanitized.serviceType];
    const created: ServiceRequestRecord = {
      ...validation.sanitized,
      trackingCode,
      status: 'pending',
      submittedAtJalali: '۱۴۰۵/۰۹/۲۴',
      createdAtIso: new Date().toISOString(),
      unitNote: meta.unitNote,
    };

    store.requests.unshift(created);
    saveStore(store);

    const workerUrl = process.env.CLOUDFLARE_WORKER_URL?.trim();
    if (workerUrl) {
      try {
        await fetch(`${workerUrl.replace(/\/$/, '')}/api/services`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.sanitized),
        });
      } catch {
        // Local persistence remains authoritative if optional upstream Worker sync is unavailable
      }
    }

    res.status(201).json({ item: created });
  });

  app.get('/api/services/:trackingCode', (req, res) => {
    const code = decodeURIComponent(req.params.trackingCode).trim().toUpperCase();
    const store = loadStore();
    const found = store.requests.find((item) => item.trackingCode.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: 'درخواستی با این کد رهگیری یافت نشد.' });
      return;
    }
    res.json({ item: found });
  });

  // ==================== ADMIN SECURITY & AUTH ====================
  app.get('/api/admin/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();
    const limit = checkLoginRateLimit(store.auth.rateLimits[getClientKey(req)]);
    res.json({
      initialized: Boolean(envPass || store.auth.passwordHash),
      envLocked: Boolean(envPass),
      rateLimitedSeconds: limit.allowed ? 0 : limit.retryAfterSeconds,
      d1Bound: false,
      r2Bound: false,
    });
  });

  app.post('/api/admin/setup', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();
    if (envPass || store.auth.passwordHash) {
      res.status(409).json({
        error: 'رمز عبور مدیریت قبلاً تنظیم شده است و امکان بازنشانی از این مسیر وجود ندارد.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const check = validateAdminPasswordStrength(password);
    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    store.auth.passwordHash = await hashPassword(password);
    recordAudit(store, 'راه‌اندازی امنیت مدیریت', 'رمز عبور اصلی مدیریت با الگوریتم PBKDF2 ثبت و قفل شد.');
    saveStore(store);

    const { token, payload } = await signAdminToken(IN_MEMORY_TOKEN_SECRET, 3600);
    res.status(201).json({ token, expiresAt: payload.exp });
  });

  app.post('/api/admin/login', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const store = loadStore();
    const clientKey = getClientKey(req);
    const rateCheck = checkLoginRateLimit(store.auth.rateLimits[clientKey]);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `تعداد تلاش ناموفق بیش از حد مجاز بوده است. لطفاً ${rateCheck.retryAfterSeconds} ثانیه صبر کنید.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }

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
      store.auth.rateLimits[clientKey] = nextFailedRateLimitState(store.auth.rateLimits[clientKey]);
      recordAudit(store, 'ورود ناموفق', 'تلاش ناموفق برای ورود به پنل مدیریت ثبت شد.', 'ناشناس');
      saveStore(store);
      res.status(401).json({ error: 'رمز عبور وارد شده صحیح نیست.' });
      return;
    }

    delete store.auth.rateLimits[clientKey];
    recordAudit(store, 'ورود موفق مدیر', 'نشست امن مدیریت صادر گردید.');
    saveStore(store);

    const { token, payload } = await signAdminToken(IN_MEMORY_TOKEN_SECRET, 3600);
    res.json({ token, expiresAt: payload.exp });
  });

  app.post('/api/admin/logout', requireAdminMiddleware, (req: AdminRequest, res) => {
    const store = loadStore();
    if (req.adminJti) {
      store.auth.revokedJtis = [...store.auth.revokedJtis, req.adminJti].slice(-50);
    }
    recordAudit(store, 'خروج امن', 'نشست فعال مدیریت باطل شد.');
    saveStore(store);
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
    saveStore(store);
    res.json({ ok: true });
  });

  // ==================== PROTECTED ADMIN CRUD ROUTES ====================
  app.get('/api/admin/overview', requireAdminMiddleware, (_req, res) => {
    const store = loadStore();
    res.json({
      news: store.news,
      notices: store.notices,
      settings: store.settings,
      requests: store.requests,
      media: store.media,
      auditLogs: store.auditLogs,
      capabilities: { d1Bound: false, r2Bound: false },
    });
  });

  app.post('/api/admin/news', requireAdminMiddleware, (req, res) => {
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
    recordAudit(store, 'انتشار خبر جدید', created.title);
    saveStore(store);
    res.status(201).json({ item: created });
  });

  app.put('/api/admin/news/:id', requireAdminMiddleware, (req, res) => {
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
    recordAudit(store, 'ویرایش خبر', updated.title);
    saveStore(store);
    res.json({ item: updated });
  });

  app.delete('/api/admin/news/:id', requireAdminMiddleware, (req, res) => {
    const id = req.params.id.trim();
    const store = loadStore();
    store.news = store.news.filter((n) => n.id !== id);
    store.settings.featuredNewsIds = store.settings.featuredNewsIds.filter((fid) => fid !== id);
    recordAudit(store, 'حذف خبر', `شناسه: ${id}`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/notices', requireAdminMiddleware, (req, res) => {
    const check = validateNoticeInput(req.body ?? {});
    if (!check.valid) {
      res.status(400).json({ error: 'اطلاعات اطلاعیه نامعتبر است.', errors: check.errors });
      return;
    }
    const store = loadStore();
    const created: NoticeItem = { ...check.sanitized, id: `notice-${Date.now()}` };
    store.notices.unshift(created);
    recordAudit(store, 'ثبت اطلاعیه فوری', created.title);
    saveStore(store);
    res.status(201).json({ item: created });
  });

  app.put('/api/admin/notices/:id', requireAdminMiddleware, (req, res) => {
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
    recordAudit(store, 'ویرایش اطلاعیه', updated.title);
    saveStore(store);
    res.json({ item: updated });
  });

  app.delete('/api/admin/notices/:id', requireAdminMiddleware, (req, res) => {
    const id = req.params.id.trim();
    const store = loadStore();
    store.notices = store.notices.filter((n) => n.id !== id);
    recordAudit(store, 'حذف اطلاعیه', `شناسه: ${id}`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.patch('/api/admin/services/:trackingCode', requireAdminMiddleware, (req, res) => {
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
    saveStore(store);
    res.json({ item: updated });
  });

  app.put('/api/admin/settings', requireAdminMiddleware, (req, res) => {
    const store = loadStore();
    const check = validatePortalSettings(req.body ?? {}, store.settings);
    if (!check.valid) {
      res.status(400).json({ error: 'تنظیمات وارد شده معتبر نیست.', errors: check.errors });
      return;
    }
    store.settings = check.sanitized;
    recordAudit(store, 'ویرایش تنظیمات درگاه', `عنوان: ${check.sanitized.siteTitle}`);
    saveStore(store);
    res.json({ settings: check.sanitized });
  });

  app.post('/api/admin/media', requireAdminMiddleware, (req, res) => {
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
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    const targetPath = path.resolve(MEDIA_DIR, key);
    if (!targetPath.startsWith(MEDIA_DIR + path.sep)) {
      res.status(400).json({ error: 'مسیر فایل نامعتبر است.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    const record: MediaUploadRecord = {
      key,
      url: `/api/media/${key}`,
      contentType,
      sizeBytes: buffer.byteLength,
      uploadedAtIso: new Date().toISOString(),
    };

    const store = loadStore();
    store.media.unshift(record);
    recordAudit(store, 'بارگذاری تصویر جدید', `${key} (${Math.round(buffer.byteLength / 1024)} KB)`);
    saveStore(store);
    res.status(201).json({ item: record });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal server listening on http://localhost:${PORT}`);
  });
}

createServer();
