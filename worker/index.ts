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
} from '../src/utils/portalLogic.ts';
import {
  constantTimeEqualText,
  createBotChallenge,
  formatBotReasonFa,
  generateRandomSecretHex,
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
} from '../src/utils/portalSecurity.ts';
import { buildPublicationPdfBytes } from '../src/utils/pdfBuilder.ts';
import { isAllowedPortalOrigin, normalizeOrigin } from '../src/utils/corsLogic.ts';
import {
  LEGACY_PLACEHOLDER_DATE_JALALI,
  getIranClockSnapshot,
  resolveEffectiveUpdateInfo,
  stampNowUpdateMetadata,
} from '../src/utils/iranTime.ts';

interface KvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
}

interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export interface WorkerEnv {
  PORTAL_KV?: KvNamespaceLike;
  DB?: D1DatabaseLike;
  MEDIA_BUCKET?: R2BucketLike;
  ALLOWED_ORIGIN?: string;
  ADMIN_PASSCODE?: string;
  ADMIN_TOKEN_SECRET?: string;
}

interface StoredAuthState {
  passwordHash?: string;
  rateLimits: Record<string, RateLimitState>;
  ipBlocks: Record<string, IpLockRecord>;
  incidents: SecurityIncidentRecord[];
  usedChallengeNonces: string[];
  revokedJtis: string[];
}

interface StoredVisibilityFlags {
  hiddenNewsIds: string[];
  pinnedNewsIds: string[];
  hiddenNoticeIds: string[];
}

const memoryRequests = new Map<string, ServiceRequestRecord>(
  SEED_SERVICE_REQUESTS.map((item) => [item.trackingCode.toUpperCase(), item])
);
let memoryNews: NewsArticle[] = [...INITIAL_NEWS];
let memoryNotices: NoticeItem[] = [...INITIAL_NOTICES];
let memoryMultimedia: MultimediaDataset = {
  photos: [...INITIAL_PHOTO_REPORTS],
  videos: [...INITIAL_VIDEO_REPORTS],
  audio: [...INITIAL_AUDIO_TRACKS],
  publications: [...INITIAL_PUBLICATIONS],
};
let memoryVisibility: StoredVisibilityFlags = {
  hiddenNewsIds: [],
  pinnedNewsIds: [],
  hiddenNoticeIds: [],
};
let memorySettings: PortalSettings = { ...INITIAL_PORTAL_SETTINGS };
let memoryAuditLogs: AdminAuditEntry[] = [];
const memoryMedia = new Map<string, { record: MediaUploadRecord; bytes: Uint8Array }>();
let memoryAuth: StoredAuthState = {
  rateLimits: {},
  ipBlocks: {},
  incidents: [],
  usedChallengeNonces: [],
  revokedJtis: [],
};
let ephemeralSigningSecret = '';
let memorySequence = 1003;

function publicCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const rawOrigin = request.headers.get('Origin')?.trim() ?? '';
  const cleanOrigin = normalizeOrigin(rawOrigin);
  const configured = (env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  let allowOrigin = '*';
  if (configured.length > 0 && !configured.includes('*')) {
    const reqOrigin = new URL(request.url).origin;
    if (cleanOrigin && isAllowedPortalOrigin(cleanOrigin, env.ALLOWED_ORIGIN || '', reqOrigin)) {
      allowOrigin = rawOrigin.replace(/\/+$/, '');
    } else {
      allowOrigin = 'https://alireza123456w6w.github.io';
    }
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function adminCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const rawOrigin = request.headers.get('Origin')?.trim() ?? '';
  const reqOrigin = new URL(request.url).origin;
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };

  if (rawOrigin && isAllowedPortalOrigin(rawOrigin, env.ALLOWED_ORIGIN || '', reqOrigin)) {
    headers['Access-Control-Allow-Origin'] = rawOrigin.replace(/\/+$/, '');
  }
  return headers;
}

function isOriginAllowedForAdmin(request: Request, env: WorkerEnv): boolean {
  const origin = request.headers.get('Origin')?.trim() ?? '';
  if (!origin) return true;
  const reqOrigin = new URL(request.url).origin;
  return isAllowedPortalOrigin(origin, env.ALLOWED_ORIGIN || '', reqOrigin);
}

function jsonResponse(
  data: unknown,
  status = 200,
  headersMap: Record<string, string> = {},
  cacheSeconds = 0
): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headersMap,
  };
  if (cacheSeconds > 0) {
    headers['Cache-Control'] = `public, max-age=${cacheSeconds}`;
  } else {
    headers['Cache-Control'] = 'no-store';
  }
  return new Response(JSON.stringify(data), { status, headers });
}

async function checkD1Connected(env: WorkerEnv): Promise<boolean> {
  if (!env.DB) return false;
  try {
    const row = await env.DB.prepare('SELECT 1 AS ok').first<{ ok?: number }>();
    return Number(row?.ok) === 1;
  } catch {
    return false;
  }
}

async function getKvValue<T>(env: WorkerEnv, key: string): Promise<T | null> {
  if (env.DB) {
    try {
      const row = await env.DB.prepare('SELECT value_json FROM portal_kv_store WHERE key = ? LIMIT 1')
        .bind(key)
        .first<{ value_json?: string }>();
      if (row?.value_json) {
        return JSON.parse(row.value_json) as T;
      }
    } catch {
      // Fallback to KV/memory if schema hasn't migrated yet
    }
  }
  if (env.PORTAL_KV) {
    const raw = await env.PORTAL_KV.get(key);
    if (raw) {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    }
  }
  return null;
}

async function setKvValue(env: WorkerEnv, key: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value);
  const nowIso = new Date().toISOString();
  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO portal_kv_store (key, value_json, updated_at_iso)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at_iso = excluded.updated_at_iso`
    )
      .bind(key, json, nowIso)
      .run();
  }
  if (env.PORTAL_KV) {
    await env.PORTAL_KV.put(key, json);
  }
}

async function getSigningSecret(env: WorkerEnv): Promise<string> {
  const envSecret = env.ADMIN_TOKEN_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;

  const stored = await getKvValue<{ secret?: string }>(env, 'internal_jwt_secret');
  if (stored?.secret) return stored.secret;

  if (!ephemeralSigningSecret) {
    ephemeralSigningSecret = generateRandomSecretHex(32);
    if (env.DB || env.PORTAL_KV) {
      try {
        await setKvValue(env, 'internal_jwt_secret', { secret: ephemeralSigningSecret });
      } catch {
        // Ignore if table not initialized yet
      }
    }
  }
  return ephemeralSigningSecret;
}

async function loadAuthState(env: WorkerEnv): Promise<StoredAuthState> {
  const stored = await getKvValue<StoredAuthState>(env, 'admin_auth');
  if (stored) {
    return {
      passwordHash: stored.passwordHash,
      rateLimits: stored.rateLimits ?? {},
      ipBlocks: stored.ipBlocks ?? {},
      incidents: Array.isArray(stored.incidents) ? stored.incidents.slice(0, 80) : [],
      usedChallengeNonces: Array.isArray(stored.usedChallengeNonces)
        ? stored.usedChallengeNonces.slice(-100)
        : [],
      revokedJtis: Array.isArray(stored.revokedJtis) ? stored.revokedJtis.slice(-50) : [],
    };
  }
  return memoryAuth;
}

async function saveAuthState(env: WorkerEnv, state: StoredAuthState): Promise<void> {
  memoryAuth = state;
  if (env.DB || env.PORTAL_KV) {
    try {
      await setKvValue(env, 'admin_auth', state);
    } catch {
      // Memory state updated
    }
  }
}

async function getVisibilityFlags(env: WorkerEnv): Promise<StoredVisibilityFlags> {
  const stored = await getKvValue<StoredVisibilityFlags>(env, 'portal_visibility');
  if (stored) {
    return {
      hiddenNewsIds: Array.isArray(stored.hiddenNewsIds) ? stored.hiddenNewsIds : [],
      pinnedNewsIds: Array.isArray(stored.pinnedNewsIds) ? stored.pinnedNewsIds : [],
      hiddenNoticeIds: Array.isArray(stored.hiddenNoticeIds) ? stored.hiddenNoticeIds : [],
    };
  }
  return memoryVisibility;
}

async function saveVisibilityFlags(env: WorkerEnv, flags: StoredVisibilityFlags): Promise<void> {
  memoryVisibility = flags;
  if (env.DB || env.PORTAL_KV) {
    try {
      await setKvValue(env, 'portal_visibility', flags);
    } catch {
      // Memory updated
    }
  }
}

async function getMultimedia(env: WorkerEnv): Promise<MultimediaDataset> {
  const stored = await getKvValue<MultimediaDataset>(env, 'portal_multimedia');
  if (stored) {
    return {
      photos: Array.isArray(stored.photos) ? stored.photos : [...INITIAL_PHOTO_REPORTS],
      videos: Array.isArray(stored.videos) ? stored.videos : [...INITIAL_VIDEO_REPORTS],
      audio: Array.isArray(stored.audio) ? stored.audio : [...INITIAL_AUDIO_TRACKS],
      publications: Array.isArray(stored.publications) ? stored.publications : [...INITIAL_PUBLICATIONS],
    };
  }
  return memoryMultimedia;
}

async function saveMultimedia(env: WorkerEnv, dataset: MultimediaDataset): Promise<void> {
  memoryMultimedia = dataset;
  if (env.DB || env.PORTAL_KV) {
    await setKvValue(env, 'portal_multimedia', dataset);
  }
}

async function appendAuditLog(env: WorkerEnv, action: string, detail: string, actor = 'مدیر پایگاه'): Promise<void> {
  const entry: AdminAuditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action,
    detail,
    actor,
    timestampIso: new Date().toISOString(),
  };
  memoryAuditLogs = [entry, ...memoryAuditLogs].slice(0, 40);
  if (env.DB) {
    try {
      await env.DB.prepare(
        `INSERT INTO admin_audit_logs (id, action, detail, actor, timestamp_iso) VALUES (?, ?, ?, ?, ?)`
      )
        .bind(entry.id, entry.action, entry.detail, entry.actor, entry.timestampIso)
        .run();
    } catch {
      // Ignore if table not ready
    }
  }
}

async function listAuditLogs(env: WorkerEnv): Promise<AdminAuditEntry[]> {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, action, detail, actor, timestamp_iso FROM admin_audit_logs ORDER BY timestamp_iso DESC LIMIT 30`
      ).all<Record<string, unknown>>();
      if (res.results.length) {
        return res.results.map((r) => ({
          id: String(r.id),
          action: String(r.action),
          detail: String(r.detail),
          actor: String(r.actor),
          timestampIso: String(r.timestamp_iso),
        }));
      }
    } catch {
      // Fallback
    }
  }
  return memoryAuditLogs;
}

async function getSettings(env: WorkerEnv): Promise<PortalSettings> {
  const stored = await getKvValue<PortalSettings>(env, 'portal_settings');
  return stored ? { ...INITIAL_PORTAL_SETTINGS, ...stored } : memorySettings;
}

async function saveSettings(env: WorkerEnv, settings: PortalSettings): Promise<void> {
  memorySettings = settings;
  await setKvValue(env, 'portal_settings', settings);
}

async function touchPortalContentTimestamp(env: WorkerEnv): Promise<PortalSettings> {
  const current = await getSettings(env);
  const stamped = stampNowUpdateMetadata();
  const next: PortalSettings = {
    ...current,
    currentDateJalali: stamped.currentDateJalali,
    updatedDateJalali: stamped.updatedDateJalali,
    updatedAtIso: stamped.updatedAtIso,
  };
  await saveSettings(env, next);
  return next;
}

async function buildPublicSettingsForWorker(
  env: WorkerEnv,
  settings?: PortalSettings,
  auditLogs?: AdminAuditEntry[]
): Promise<PortalSettings> {
  const baseSettings = settings ?? (await getSettings(env));
  const logs = auditLogs ?? (await listAuditLogs(env));
  const eff = resolveEffectiveUpdateInfo({
    updatedAtIso: baseSettings.updatedAtIso,
    updatedDateJalali: baseSettings.updatedDateJalali,
    auditTimestampsIso: logs.map((a) => a.timestampIso),
    fallbackIso: new Date().toISOString(),
  });
  return {
    ...baseSettings,
    currentDateJalali: getIranClockSnapshot().jalaliLong,
    updatedAtIso: eff.updatedAtIso,
    updatedDateJalali: eff.updatedDateJalali,
  };
}

async function getNewsList(env: WorkerEnv): Promise<NewsArticle[]> {
  const flags = await getVisibilityFlags(env);
  let items: NewsArticle[] = memoryNews;
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption
         FROM news_articles ORDER BY sort_order ASC, updated_at_iso DESC`
      ).all<Record<string, unknown>>();
      if (res.results.length > 0) {
        items = res.results.map((r) => ({
          id: String(r.id),
          date: String(r.date_jalali),
          category: String(r.category) as NewsArticle['category'],
          categoryLabel: String(r.category_label),
          title: String(r.title),
          summary: String(r.summary),
          body: JSON.parse(String(r.body_json)) as string[],
          author: String(r.author),
          readingMinutes: Number(r.reading_minutes) || 3,
          img: String(r.img),
          alt: String(r.alt),
          caption: String(r.caption),
        }));
      }
    } catch {
      // Fallback to initial/memory
    }
  }
  return items.map((item) => ({
    ...item,
    hidden: flags.hiddenNewsIds.includes(item.id) || Boolean(item.hidden),
    pinned: flags.pinnedNewsIds.includes(item.id) || Boolean(item.pinned),
  }));
}

async function ensureNewsSeededInDb(env: WorkerEnv): Promise<void> {
  if (!env.DB) return;
  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM news_articles').first<{ cnt?: number }>();
  if ((countRow?.cnt ?? 0) === 0) {
    for (let i = 0; i < INITIAL_NEWS.length; i++) {
      const n = INITIAL_NEWS[i];
      await env.DB.prepare(
        `INSERT OR IGNORE INTO news_articles
         (id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption, sort_order, updated_at_iso)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          n.id,
          n.date,
          n.category,
          n.categoryLabel,
          n.title,
          n.summary,
          JSON.stringify(n.body),
          n.author,
          n.readingMinutes,
          n.img,
          n.alt,
          n.caption,
          i,
          new Date().toISOString()
        )
        .run();
    }
  }
}

async function getNoticesList(env: WorkerEnv): Promise<NoticeItem[]> {
  const flags = await getVisibilityFlags(env);
  let items: NoticeItem[] = memoryNotices;
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label
         FROM notices ORDER BY sort_order ASC, updated_at_iso DESC`
      ).all<Record<string, unknown>>();
      if (res.results.length > 0) {
        items = res.results.map((r) => ({
          id: String(r.id),
          badgeText: String(r.badge_text),
          variant: String(r.variant) as NoticeItem['variant'],
          date: String(r.date_jalali),
          title: String(r.title),
          summary: String(r.summary),
          location: String(r.location),
          schedule: String(r.schedule),
          actionServiceType: r.action_service_type
            ? (String(r.action_service_type) as NoticeItem['actionServiceType'])
            : undefined,
          actionLabel: r.action_label ? String(r.action_label) : undefined,
        }));
      }
    } catch {
      // Fallback
    }
  }
  return items.map((item) => ({
    ...item,
    hidden: flags.hiddenNoticeIds.includes(item.id) || Boolean(item.hidden),
  }));
}

async function ensureNoticesSeededInDb(env: WorkerEnv): Promise<void> {
  if (!env.DB) return;
  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM notices').first<{ cnt?: number }>();
  if ((countRow?.cnt ?? 0) === 0) {
    for (let i = 0; i < INITIAL_NOTICES.length; i++) {
      const n = INITIAL_NOTICES[i];
      await env.DB.prepare(
        `INSERT OR IGNORE INTO notices
         (id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label, sort_order, updated_at_iso)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          n.id,
          n.badgeText,
          n.variant,
          n.date,
          n.title,
          n.summary,
          n.location,
          n.schedule,
          n.actionServiceType ?? null,
          n.actionLabel ?? null,
          i,
          new Date().toISOString()
        )
        .run();
    }
  }
}

async function saveServiceRequest(
  env: WorkerEnv,
  input: ServiceSubmissionInput
): Promise<ServiceRequestRecord> {
  const snap = getIranClockSnapshot();
  let trackingCode = generateRandomTrackingCode(String(snap.jalaliYear));
  for (let i = 0; i < 5; i++) {
    const existing = await findServiceRequest(env, trackingCode);
    if (!existing) break;
    trackingCode = generateRandomTrackingCode(String(snap.jalaliYear));
  }

  const meta = SERVICE_METADATA[input.serviceType];
  const record: ServiceRequestRecord = {
    ...input,
    trackingCode,
    status: 'pending',
    submittedAtJalali: snap.jalaliNumeric,
    createdAtIso: snap.iso,
    unitNote: meta.unitNote,
  };

  memoryRequests.set(record.trackingCode.toUpperCase(), record);

  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO service_requests
       (tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        record.trackingCode,
        record.serviceType,
        record.fullName,
        record.phone,
        record.nationalId ?? null,
        record.ageGroup ?? null,
        record.address ?? null,
        record.details,
        record.status,
        record.submittedAtJalali,
        record.createdAtIso,
        record.unitNote
      )
      .run();
  }

  if (env.PORTAL_KV) {
    await env.PORTAL_KV.put(`req:${record.trackingCode.toUpperCase()}`, JSON.stringify(record));
  }

  return record;
}

async function listServiceRequests(env: WorkerEnv): Promise<ServiceRequestRecord[]> {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note
         FROM service_requests ORDER BY created_at_iso DESC LIMIT 100`
      ).all<Record<string, unknown>>();
      return res.results.map((row) => ({
        trackingCode: String(row.tracking_code),
        serviceType: String(row.service_type) as ServiceRequestRecord['serviceType'],
        fullName: String(row.full_name),
        phone: String(row.phone),
        nationalId: row.national_id ? String(row.national_id) : undefined,
        ageGroup: row.age_group ? String(row.age_group) : undefined,
        address: row.address ? String(row.address) : undefined,
        details: String(row.details ?? ''),
        status: String(row.status) as RequestStatus,
        submittedAtJalali: String(row.submitted_at_jalali),
        createdAtIso: String(row.created_at_iso),
        unitNote: String(row.unit_note),
      }));
    } catch {
      // Fallback if table not initialized
    }
  }
  return Array.from(memoryRequests.values()).sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

async function findServiceRequest(
  env: WorkerEnv,
  trackingCode: string
): Promise<ServiceRequestRecord | null> {
  const key = trackingCode.trim().toUpperCase();
  if (!key) return null;

  if (env.DB) {
    const row = await env.DB.prepare(
      `SELECT tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note
       FROM service_requests WHERE UPPER(tracking_code) = ? LIMIT 1`
    )
      .bind(key)
      .first<Record<string, unknown>>();

    if (row) {
      return {
        trackingCode: String(row.tracking_code),
        serviceType: String(row.service_type) as ServiceRequestRecord['serviceType'],
        fullName: String(row.full_name),
        phone: String(row.phone),
        nationalId: row.national_id ? String(row.national_id) : undefined,
        ageGroup: row.age_group ? String(row.age_group) : undefined,
        address: row.address ? String(row.address) : undefined,
        details: String(row.details ?? ''),
        status: String(row.status) as RequestStatus,
        submittedAtJalali: String(row.submitted_at_jalali),
        createdAtIso: String(row.created_at_iso),
        unitNote: String(row.unit_note),
      };
    }
    return null;
  }

  if (env.PORTAL_KV) {
    const raw = await env.PORTAL_KV.get(`req:${key}`);
    if (raw) {
      return JSON.parse(raw) as ServiceRequestRecord;
    }
  }

  return memoryRequests.get(key) ?? null;
}

async function listMediaAssets(env: WorkerEnv): Promise<MediaUploadRecord[]> {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT key, url, content_type, size_bytes, uploaded_at_iso FROM media_assets ORDER BY uploaded_at_iso DESC LIMIT 50`
      ).all<Record<string, unknown>>();
      return res.results.map((r) => ({
        key: String(r.key),
        url: String(r.url),
        contentType: String(r.content_type),
        sizeBytes: Number(r.size_bytes),
        uploadedAtIso: String(r.uploaded_at_iso),
      }));
    } catch {
      return [];
    }
  }
  return Array.from(memoryMedia.values()).map((item) => item.record);
}

function getClientKey(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP')?.trim() ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'global'
  );
}

async function requireAdmin(
  request: Request,
  env: WorkerEnv
): Promise<{ ok: true; jti: string } | { ok: false; response: Response }> {
  const headers = adminCorsHeaders(request, env);
  if (!isOriginAllowedForAdmin(request, env)) {
    return { ok: false, response: jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, headers) };
  }
  const clientIp = getClientKey(request);
  const authState = await loadAuthState(env);
  const lockCheck = isIpLocked(authState.ipBlocks, clientIp);
  if (lockCheck.locked) {
    return {
      ok: false,
      response: jsonResponse(
        {
          error: `نشانی IP شما به دلیل تلاش غیرمجاز تا ${lockCheck.retryAfterSeconds} ثانیه مسدود است.`,
          retryAfterSeconds: lockCheck.retryAfterSeconds,
          lockedIp: true,
        },
        423,
        headers
      ),
    };
  }

  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      response: jsonResponse({ error: 'احراز هویت مدیریت انجام نشده است.' }, 401, headers),
    };
  }
  const token = authHeader.slice(7).trim();
  const secret = await getSigningSecret(env);
  const payload = await verifyAdminToken(token, secret);
  if (!payload) {
    const settings = await getSettings(env);
    const evt = recordUnauthorizedSecurityEvent({
      ip: clientIp,
      userAgent: request.headers.get('User-Agent') || '',
      type: 'token_tampering',
      detail: `ارسال توکن نامعتبر یا منقضی به مسیر ${new URL(request.url).pathname}`,
      immediateLock: false,
      maxFailedAttempts: settings.maxFailedAttempts,
      ipBanMinutes: settings.ipBanMinutes,
      rateLimits: authState.rateLimits,
      ipBlocks: authState.ipBlocks,
      incidents: authState.incidents,
    });
    await saveAuthState(env, authState);
    await appendAuditLog(env, 'هشدار امنیتی توکن', evt.incident.detail, clientIp);
    return {
      ok: false,
      response: jsonResponse({ error: 'نشست مدیریت منقضی شده یا نامعتبر است.' }, 401, headers),
    };
  }
  if (authState.revokedJtis.includes(payload.jti)) {
    return {
      ok: false,
      response: jsonResponse({ error: 'این نشست مدیریت قبلاً بسته شده است.' }, 401, headers),
    };
  }
  return { ok: true, jti: payload.jti };
}

function decodeBase64Bytes(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64Bytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const isAdminRoute = path.startsWith('/api/admin');

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: isAdminRoute ? adminCorsHeaders(request, env) : publicCorsHeaders(request, env),
      });
    }

    const pubHeaders = publicCorsHeaders(request, env);
    const admHeaders = adminCorsHeaders(request, env);

    // Public Health & Root Status
    if (request.method === 'GET' && (path === '/' || path === '/api/health')) {
      return jsonResponse(
        {
          ok: true,
          service: 'dast-gheyb-basij',
          title: 'پایگاه مقاومت بسیج شهید دستغیب کنگاور',
          runtime: 'cloudflare-workers',
          d1Bound: Boolean(env.DB),
          r2Bound: Boolean(env.MEDIA_BUCKET),
          endpoints: ['/api/health', '/api/portal', '/api/news', '/api/services', '/api/admin/status'],
        },
        200,
        pubHeaders
      );
    }

    // Public Media Retrieval (R2 primary, D1/memory fallback)
    if (request.method === 'GET' && path.startsWith('/api/media/')) {
      const rawKey = decodeURIComponent(path.replace('/api/media/', '')).trim();
      const safeKey = sanitizeMediaFilename(rawKey);
      if (!safeKey || safeKey !== rawKey) {
        return jsonResponse({ error: 'نام فایل نامعتبر است.' }, 400, pubHeaders);
      }

      if (env.MEDIA_BUCKET) {
        const obj = await env.MEDIA_BUCKET.get(safeKey);
        if (obj) {
          const buf = await obj.arrayBuffer();
          return new Response(buf, {
            status: 200,
            headers: {
              'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
              'Cache-Control': 'public, max-age=86400',
              'X-Content-Type-Options': 'nosniff',
              ...pubHeaders,
            },
          });
        }
      }

      if (env.DB) {
        const row = await env.DB.prepare(
          `SELECT content_type, fallback_base64 FROM media_assets WHERE key = ? LIMIT 1`
        )
          .bind(safeKey)
          .first<{ content_type?: string; fallback_base64?: string }>();
        if (row?.fallback_base64) {
          const bytes = decodeBase64Bytes(row.fallback_base64);
          return new Response(bytes.slice().buffer, {
            status: 200,
            headers: {
              'Content-Type': row.content_type || 'image/jpeg',
              'Cache-Control': 'public, max-age=86400',
              'X-Content-Type-Options': 'nosniff',
              ...pubHeaders,
            },
          });
        }
      }

      const mem = memoryMedia.get(safeKey);
      if (mem) {
        return new Response(mem.bytes.slice().buffer, {
          status: 200,
          headers: {
            'Content-Type': mem.record.contentType,
            'X-Content-Type-Options': 'nosniff',
            ...pubHeaders,
          },
        });
      }
      return jsonResponse({ error: 'فایل درخواستی یافت نشد.' }, 404, pubHeaders);
    }

    // Public Portal Payload
    if (request.method === 'GET' && path === '/api/portal') {
      const dbConnected = await checkD1Connected(env);
      if (!dbConnected) {
        return jsonResponse(
          {
            dbConnected: false,
            slides: [],
            notices: [],
            news: [],
            settings: INITIAL_PORTAL_SETTINGS,
            multimedia: { photos: [], videos: [], audio: [], publications: [] },
          },
          200,
          pubHeaders,
          0
        );
      }

      const [news, notices, settings, multimedia, auditLogs] = await Promise.all([
        getNewsList(env),
        getNoticesList(env),
        getSettings(env),
        getMultimedia(env),
        listAuditLogs(env),
      ]);
      const publicSettings = await buildPublicSettingsForWorker(env, settings, auditLogs);
      const visibleNews = news
        .filter((n) => !n.hidden)
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      const visibleNotices = notices.filter((n) => !n.hidden);
      const slides = buildHeroSlidesFromNews(visibleNews, publicSettings.featuredNewsIds);
      return jsonResponse(
        {
          dbConnected: true,
          slides,
          notices: visibleNotices,
          news: visibleNews,
          settings: publicSettings,
          multimedia,
        },
        200,
        pubHeaders,
        15
      );
    }

    if (request.method === 'GET' && path === '/api/news') {
      if (!(await checkD1Connected(env))) {
        return jsonResponse({ dbConnected: false, items: [] }, 200, pubHeaders, 0);
      }
      const q = url.searchParams.get('q') ?? '';
      const category = (url.searchParams.get('category') ?? 'all') as NewsCategory;
      const news = (await getNewsList(env)).filter((n) => !n.hidden);
      return jsonResponse({ items: filterNews(news, { query: q, category }) }, 200, pubHeaders, 15);
    }

    if (request.method === 'GET' && path.startsWith('/api/news/')) {
      if (!(await checkD1Connected(env))) {
        return jsonResponse({ error: 'پایگاه داده متصل نیست.' }, 503, pubHeaders);
      }
      const id = path.replace('/api/news/', '').trim();
      const news = await getNewsList(env);
      const article = news.find((item) => item.id === id && !item.hidden);
      if (!article) {
        return jsonResponse({ error: 'خبر مورد نظر یافت نشد.' }, 404, pubHeaders);
      }
      return jsonResponse({ item: article }, 200, pubHeaders, 15);
    }

    if (request.method === 'GET' && path === '/api/notices') {
      if (!(await checkD1Connected(env))) {
        return jsonResponse({ dbConnected: false, items: [] }, 200, pubHeaders, 0);
      }
      const notices = (await getNoticesList(env)).filter((n) => !n.hidden);
      return jsonResponse({ items: notices }, 200, pubHeaders, 15);
    }

    if (request.method === 'GET' && path === '/api/multimedia') {
      if (!(await checkD1Connected(env))) {
        return jsonResponse(
          { dbConnected: false, photos: [], videos: [], audio: [], publications: [] },
          200,
          pubHeaders,
          0
        );
      }
      return jsonResponse(await getMultimedia(env), 200, pubHeaders, 30);
    }

    if (request.method === 'GET' && path.startsWith('/api/publications/') && path.endsWith('/pdf')) {
      const pubId = path.replace('/api/publications/', '').replace('/pdf', '').trim();
      const mm = await getMultimedia(env);
      const pub = mm.publications.find((item) => item.id === pubId);
      if (!pub) {
        return jsonResponse({ error: 'نشریه درخواستی یافت نشد.' }, 404, pubHeaders);
      }
      const bytes = buildPublicationPdfBytes(pub);
      return new Response(bytes.slice().buffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${pub.pdfFileName}"`,
          'Cache-Control': 'public, max-age=3600',
          ...pubHeaders,
        },
      });
    }

    if (request.method === 'POST' && path === '/api/services') {
      let body: ServiceSubmissionInput;
      try {
        body = (await request.json()) as ServiceSubmissionInput;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, pubHeaders);
      }

      const validation = validateServiceSubmission(body);
      if (!validation.valid) {
        return jsonResponse(
          { error: 'اطلاعات فرم ناقص یا نامعتبر است.', errors: validation.errors },
          400,
          pubHeaders
        );
      }

      const created = await saveServiceRequest(env, validation.sanitized);
      return jsonResponse({ item: redactPublicServiceRecord(created) }, 201, pubHeaders);
    }

    if (request.method === 'GET' && path.startsWith('/api/services/')) {
      const code = decodeURIComponent(path.replace('/api/services/', '')).trim();
      const found = await findServiceRequest(env, code);
      if (!found) {
        return jsonResponse({ error: 'درخواستی با این کد رهگیری یافت نشد.' }, 404, pubHeaders);
      }
      return jsonResponse({ item: redactPublicServiceRecord(found) }, 200, pubHeaders);
    }

    // ==================== ADMIN SECURITY & AUTH ====================
    if (request.method === 'GET' && path === '/api/admin/status') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const envPass = env.ADMIN_PASSCODE?.trim();
      const authState = await loadAuthState(env);
      const clientIp = getClientKey(request);
      const lock = isIpLocked(authState.ipBlocks, clientIp);
      return jsonResponse(
        {
          initialized: Boolean(envPass || authState.passwordHash),
          envLocked: Boolean(envPass),
          rateLimitedSeconds: lock.locked ? lock.retryAfterSeconds : 0,
          lockedReason: lock.locked ? lock.record.reason : undefined,
          d1Bound: Boolean(env.DB),
          r2Bound: Boolean(env.MEDIA_BUCKET),
        },
        200,
        admHeaders
      );
    }

    if (request.method === 'GET' && path === '/api/admin/challenge') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const clientIp = getClientKey(request);
      const authState = await loadAuthState(env);
      const lock = isIpLocked(authState.ipBlocks, clientIp);
      if (lock.locked) {
        return jsonResponse(
          {
            error: `این IP به دلیل تلاش‌های مشکوک تا ${lock.retryAfterSeconds} ثانیه مسدود است.`,
            retryAfterSeconds: lock.retryAfterSeconds,
          },
          423,
          admHeaders
        );
      }
      const secret = await getSigningSecret(env);
      const challenge = await createBotChallenge(secret, clientIp);
      return jsonResponse(challenge, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/setup') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const envPass = env.ADMIN_PASSCODE?.trim();
      const authState = await loadAuthState(env);
      const clientIp = getClientKey(request);
      const userAgent = request.headers.get('User-Agent') || '';

      const lock = isIpLocked(authState.ipBlocks, clientIp);
      if (lock.locked) {
        return jsonResponse(
          {
            error: `نشانی IP شما تا ${lock.retryAfterSeconds} ثانیه مسدود است.`,
            retryAfterSeconds: lock.retryAfterSeconds,
          },
          423,
          admHeaders
        );
      }

      if (envPass || authState.passwordHash) {
        return jsonResponse(
          { error: 'رمز عبور مدیریت قبلاً تنظیم شده است و امکان بازنشانی از این مسیر وجود ندارد.' },
          409,
          admHeaders
        );
      }
      let body: { password?: string; challengeToken?: string; captchaAnswer?: string; honeypot?: string };
      try {
        body = (await request.json()) as {
          password?: string;
          challengeToken?: string;
          captchaAnswer?: string;
          honeypot?: string;
        };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const secret = await getSigningSecret(env);
      const settings = await getSettings(env);
      const botCheck = await verifyBotChallenge({
        challengeToken: String(body.challengeToken || ''),
        captchaAnswer: String(body.captchaAnswer || ''),
        honeypot: typeof body.honeypot === 'string' ? body.honeypot : '',
        secret,
        clientIp,
        usedNonces: authState.usedChallengeNonces,
      });

      if (!botCheck.ok) {
        const evt = recordUnauthorizedSecurityEvent({
          ip: clientIp,
          userAgent,
          type: 'bot_detected',
          detail: `تلاش ربات/نامعتبر در صفحه راه‌اندازی: ${formatBotReasonFa(botCheck.reason)}`,
          immediateLock: botCheck.reason === 'honeypot_trap',
          maxFailedAttempts: settings.maxFailedAttempts,
          ipBanMinutes: settings.ipBanMinutes,
          rateLimits: authState.rateLimits,
          ipBlocks: authState.ipBlocks,
          incidents: authState.incidents,
        });
        await saveAuthState(env, authState);
        await appendAuditLog(env, 'تشخیص ربات در ورود', evt.incident.detail, clientIp);
        return jsonResponse(
          {
            error: botCheck.error,
            retryAfterSeconds: evt.lockedNow
              ? Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1000))
              : 0,
          },
          evt.lockedNow ? 423 : 400,
          admHeaders
        );
      }

      const check = validateAdminPasswordStrength(body.password ?? '');
      if (!check.valid) {
        return jsonResponse({ error: check.error }, 400, admHeaders);
      }

      const passwordHash = await hashPassword(body.password!);
      await saveAuthState(env, {
        ...authState,
        passwordHash,
        usedChallengeNonces: [...authState.usedChallengeNonces, botCheck.nonce].slice(-100),
      });
      await appendAuditLog(env, 'راه‌اندازی امنیت مدیریت', `رمز عبور اصلی ثبت و قفل شد (${clientIp})`);

      const { token, payload } = await signAdminToken(secret, 3600);
      return jsonResponse({ token, expiresAt: payload.exp }, 201, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/login') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const authState = await loadAuthState(env);
      const settings = await getSettings(env);
      const clientIp = getClientKey(request);
      const userAgent = request.headers.get('User-Agent') || '';

      const lock = isIpLocked(authState.ipBlocks, clientIp);
      if (lock.locked) {
        return jsonResponse(
          {
            error: `این IP به دلیل تلاش غیرمجاز تا ${lock.retryAfterSeconds} ثانیه قفل شده است.`,
            retryAfterSeconds: lock.retryAfterSeconds,
          },
          423,
          admHeaders
        );
      }

      let body: { password?: string; challengeToken?: string; captchaAnswer?: string; honeypot?: string };
      try {
        body = (await request.json()) as {
          password?: string;
          challengeToken?: string;
          captchaAnswer?: string;
          honeypot?: string;
        };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const secret = await getSigningSecret(env);
      const botCheck = await verifyBotChallenge({
        challengeToken: String(body.challengeToken || ''),
        captchaAnswer: String(body.captchaAnswer || ''),
        honeypot: typeof body.honeypot === 'string' ? body.honeypot : '',
        secret,
        clientIp,
        usedNonces: authState.usedChallengeNonces,
      });

      if (!botCheck.ok) {
        const evt = recordUnauthorizedSecurityEvent({
          ip: clientIp,
          userAgent,
          type: 'bot_detected',
          detail: `رد شدن در بررسی ضدربات: ${formatBotReasonFa(botCheck.reason)}`,
          immediateLock: botCheck.reason === 'honeypot_trap',
          maxFailedAttempts: settings.maxFailedAttempts,
          ipBanMinutes: settings.ipBanMinutes,
          rateLimits: authState.rateLimits,
          ipBlocks: authState.ipBlocks,
          incidents: authState.incidents,
        });
        await saveAuthState(env, authState);
        await appendAuditLog(env, 'هشدار سیستم ضدربات', evt.incident.detail, clientIp);
        return jsonResponse(
          {
            error: botCheck.error,
            retryAfterSeconds: evt.lockedNow
              ? Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1000))
              : 0,
          },
          evt.lockedNow ? 423 : 400,
          admHeaders
        );
      }

      authState.usedChallengeNonces = [...authState.usedChallengeNonces, botCheck.nonce].slice(-100);

      const candidate = body.password ?? '';
      const envPass = env.ADMIN_PASSCODE?.trim();

      if (!envPass && !authState.passwordHash) {
        return jsonResponse(
          { error: 'هنوز رمز عبور مدیریت تعریف نشده است. ابتدا رمز اولیه را تنظیم کنید.' },
          409,
          admHeaders
        );
      }

      const valid = envPass
        ? constantTimeEqualText(candidate, envPass)
        : Boolean(authState.passwordHash && (await verifyPassword(candidate, authState.passwordHash)));

      if (!valid) {
        const evt = recordUnauthorizedSecurityEvent({
          ip: clientIp,
          userAgent,
          type: 'unauthorized_login',
          detail: `ورود غیرمجاز با رمز اشتباه (تلاش شماره ${((authState.rateLimits[clientIp]?.failedCount ?? 0) + 1)})`,
          immediateLock: false,
          maxFailedAttempts: settings.maxFailedAttempts,
          ipBanMinutes: settings.ipBanMinutes,
          rateLimits: authState.rateLimits,
          ipBlocks: authState.ipBlocks,
          incidents: authState.incidents,
        });
        await saveAuthState(env, authState);
        await appendAuditLog(env, evt.lockedNow ? 'قفل شدن IP مهاجم' : 'ورود ناموفق', evt.incident.detail, clientIp);
        if (evt.lockedNow) {
          const retrySec = Math.max(1, Math.ceil((evt.lockedUntilMs - Date.now()) / 1000));
          return jsonResponse(
            {
              error: `تلاش غیرمجاز شناسایی شد! IP شما به مدت ${settings.ipBanMinutes} دقیقه قفل و گزارش به رییس/فرمانده پایگاه ارسال شد.`,
              retryAfterSeconds: retrySec,
            },
            423,
            admHeaders
          );
        }
        return jsonResponse(
          { error: `رمز عبور وارد شده صحیح نیست (${evt.attemptCount} از ${settings.maxFailedAttempts} خطا).` },
          401,
          admHeaders
        );
      }

      delete authState.rateLimits[clientIp];
      await saveAuthState(env, authState);

      const { token, payload } = await signAdminToken(secret, 3600);
      await appendAuditLog(env, 'ورود موفق مدیر', `نشست امن صادر شد (${clientIp})`);
      return jsonResponse({ token, expiresAt: payload.exp }, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/logout') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const state = await loadAuthState(env);
      await saveAuthState(env, {
        ...state,
        revokedJtis: [...state.revokedJtis, auth.jti].slice(-50),
      });
      await appendAuditLog(env, 'خروج امن', 'نشست فعال مدیریت باطل شد.');
      return jsonResponse({ ok: true }, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/password') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      if (env.ADMIN_PASSCODE?.trim()) {
        return jsonResponse(
          { error: 'رمز عبور در متغیر امنیتی محیطی (Secret) قفل شده است و از طریق سرور تغییر می‌کند.' },
          400,
          admHeaders
        );
      }

      let body: { currentPassword?: string; newPassword?: string };
      try {
        body = (await request.json()) as { currentPassword?: string; newPassword?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const state = await loadAuthState(env);
      const currentValid = Boolean(
        state.passwordHash && (await verifyPassword(body.currentPassword ?? '', state.passwordHash))
      );
      if (!currentValid) {
        return jsonResponse({ error: 'رمز عبور فعلی صحیح نیست.' }, 401, admHeaders);
      }

      const strength = validateAdminPasswordStrength(body.newPassword ?? '');
      if (!strength.valid) {
        return jsonResponse({ error: strength.error }, 400, admHeaders);
      }

      const nextHash = await hashPassword(body.newPassword!);
      await saveAuthState(env, { ...state, passwordHash: nextHash });
      await appendAuditLog(env, 'تغییر رمز عبور', 'رمز عبور مدیریت با موفقیت به‌روزرسانی شد.');
      return jsonResponse({ ok: true }, 200, admHeaders);
    }

    // ==================== PROTECTED ADMIN CRUD ROUTES ====================
    if (request.method === 'GET' && path === '/api/admin/overview') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const [news, notices, multimedia, settings, requests, media, auditLogs, authState] = await Promise.all([
        getNewsList(env),
        getNoticesList(env),
        getMultimedia(env),
        getSettings(env),
        listServiceRequests(env),
        listMediaAssets(env),
        listAuditLogs(env),
        loadAuthState(env),
      ]);

      const publicSettings = await buildPublicSettingsForWorker(env, settings, auditLogs);

      return jsonResponse(
        {
          news,
          notices,
          multimedia,
          settings: publicSettings,
          requests,
          media,
          auditLogs,
          ipBlocks: listActiveIpLocks(authState.ipBlocks),
          incidents: authState.incidents,
          capabilities: { d1Bound: Boolean(env.DB), r2Bound: Boolean(env.MEDIA_BUCKET) },
        },
        200,
        admHeaders
      );
    }

    if (request.method === 'POST' && path === '/api/admin/security/unblock') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: { ip?: string };
      try {
        body = (await request.json()) as { ip?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }
      const ip = String(body.ip || '').trim();
      if (!ip) {
        return jsonResponse({ error: 'نشانی IP مشخص نشده است.' }, 400, admHeaders);
      }
      const state = await loadAuthState(env);
      delete state.ipBlocks[ip];
      delete state.rateLimits[ip];
      await saveAuthState(env, state);
      await appendAuditLog(env, 'رفع مسدودیت IP', `قفل نشانی ${ip} توسط مدیر باز شد.`);
      return jsonResponse({ ok: true, ipBlocks: listActiveIpLocks(state.ipBlocks) }, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/security/block') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: { ip?: string; minutes?: number; reason?: string };
      try {
        body = (await request.json()) as { ip?: string; minutes?: number; reason?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }
      const ip = String(body.ip || '').trim();
      const minutes = Math.max(5, Math.min(10080, Math.round(Number(body.minutes) || 60)));
      const reason = String(body.reason || '').trim() || 'مسدودسازی دستی توسط فرماندهی/مدیریت پایگاه';
      if (!ip || ip.length < 3 || ip.length > 64) {
        return jsonResponse({ error: 'نشانی IP معتبر وارد کنید.' }, 400, admHeaders);
      }
      const state = await loadAuthState(env);
      state.ipBlocks[ip] = {
        ip,
        reason,
        blockedAtIso: new Date().toISOString(),
        lockedUntilMs: Date.now() + minutes * 60 * 1000,
        attemptCount: 1,
        source: 'manual',
      };
      await saveAuthState(env, state);
      await appendAuditLog(env, 'مسدودسازی دستی IP', `${ip} به مدت ${minutes} دقیقه (${reason})`);
      return jsonResponse({ ok: true, ipBlocks: listActiveIpLocks(state.ipBlocks) }, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/security/incidents/read') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: { id?: string } = {};
      try {
        body = (await request.json()) as { id?: string };
      } catch {
        // Optional body
      }
      const id = String(body.id || '').trim();
      const state = await loadAuthState(env);
      state.incidents = state.incidents.map((inc) =>
        !id || inc.id === id ? { ...inc, status: 'reviewed' } : inc
      );
      await saveAuthState(env, state);
      return jsonResponse({ incidents: state.incidents }, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/maintenance') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: Partial<PortalSettings>;
      try {
        body = (await request.json()) as Partial<PortalSettings>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }
      const current = await getSettings(env);
      const check = validatePortalSettings(
        {
          ...current,
          maintenanceMode: Boolean(body.maintenanceMode),
          maintenanceTitle:
            typeof body.maintenanceTitle === 'string' ? body.maintenanceTitle : current.maintenanceTitle,
          maintenanceMessage:
            typeof body.maintenanceMessage === 'string' ? body.maintenanceMessage : current.maintenanceMessage,
          maintenanceEta:
            typeof body.maintenanceEta === 'string' ? body.maintenanceEta : current.maintenanceEta,
        },
        current
      );
      if (!check.valid) {
        return jsonResponse({ error: 'مقادیر حالت بروزرسانی نامعتبر است.', errors: check.errors }, 400, admHeaders);
      }
      const stamped = stampNowUpdateMetadata();
      const updatedSettings: PortalSettings = {
        ...check.sanitized,
        currentDateJalali: stamped.currentDateJalali,
        updatedDateJalali: stamped.updatedDateJalali,
        updatedAtIso: stamped.updatedAtIso,
      };
      await saveSettings(env, updatedSettings);
      await appendAuditLog(
        env,
        updatedSettings.maintenanceMode ? 'فعال‌سازی حالت بروزرسانی' : 'پایان حالت بروزرسانی',
        updatedSettings.maintenanceTitle
      );
      return jsonResponse({ settings: updatedSettings }, 200, admHeaders);
    }

    if (request.method === 'POST' && path.startsWith('/api/admin/multimedia/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const kind = path.replace('/api/admin/multimedia/', '').trim();
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const mm = await getMultimedia(env);
      if (kind === 'photos') {
        const check = validatePhotoGalleryInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.photos.findIndex((p) => p.id === check.sanitized.id);
        if (idx >= 0) mm.photos[idx] = check.sanitized;
        else mm.photos.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, 'مدیریت گالری تصاویر', check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      if (kind === 'videos') {
        const check = validateVideoReportInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.videos.findIndex((v) => v.id === check.sanitized.id);
        if (idx >= 0) mm.videos[idx] = check.sanitized;
        else mm.videos.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, 'مدیریت گزارش ویدیویی', check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      if (kind === 'audio') {
        const check = validateAudioTrackInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.audio.findIndex((a) => a.id === check.sanitized.id);
        if (idx >= 0) mm.audio[idx] = check.sanitized;
        else mm.audio.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, 'مدیریت صوت و پادکست', check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      if (kind === 'publications') {
        const check = validatePublicationInput(body);
        if (!check.valid) return jsonResponse({ error: check.error }, 400, admHeaders);
        const idx = mm.publications.findIndex((p) => p.id === check.sanitized.id);
        if (idx >= 0) mm.publications[idx] = check.sanitized;
        else mm.publications.unshift(check.sanitized);
        await saveMultimedia(env, mm);
        await touchPortalContentTimestamp(env);
        await appendAuditLog(env, 'مدیریت نشریه پایگاه', check.sanitized.title);
        return jsonResponse({ item: check.sanitized, multimedia: mm }, 200, admHeaders);
      }
      return jsonResponse({ error: 'بخش چندرسانه‌ای نامعتبر است.' }, 404, admHeaders);
    }

    if (request.method === 'DELETE' && path.startsWith('/api/admin/multimedia/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const rest = path.replace('/api/admin/multimedia/', '').split('/');
      const [kind, id] = [rest[0], decodeURIComponent(rest[1] || '').trim()];
      const mm = await getMultimedia(env);
      if (kind === 'photos') mm.photos = mm.photos.filter((x) => x.id !== id);
      else if (kind === 'videos') mm.videos = mm.videos.filter((x) => x.id !== id);
      else if (kind === 'audio') mm.audio = mm.audio.filter((x) => x.id !== id);
      else if (kind === 'publications') mm.publications = mm.publications.filter((x) => x.id !== id);
      else return jsonResponse({ error: 'بخش چندرسانه‌ای نامعتبر است.' }, 404, admHeaders);

      await saveMultimedia(env, mm);
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'حذف مورد چندرسانه‌ای', `${kind}: ${id}`);
      return jsonResponse({ ok: true, multimedia: mm }, 200, admHeaders);
    }

    // Create News Article
    if (request.method === 'POST' && path === '/api/admin/news') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const check = validateNewsInput(body);
      if (!check.valid) {
        return jsonResponse({ error: 'اطلاعات خبر ناقص یا نامعتبر است.', errors: check.errors }, 400, admHeaders);
      }

      await ensureNewsSeededInDb(env);
      const id = `news-${Date.now()}`;
      const created: NewsArticle = { ...check.sanitized, id, categoryLabel: check.sanitized.categoryLabel! };

      const flags = await getVisibilityFlags(env);
      if (created.hidden) flags.hiddenNewsIds = Array.from(new Set([...flags.hiddenNewsIds, id]));
      if (created.pinned) flags.pinnedNewsIds = Array.from(new Set([...flags.pinnedNewsIds, id]));
      await saveVisibilityFlags(env, flags);

      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO news_articles
           (id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption, sort_order, updated_at_iso)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            created.id,
            created.date,
            created.category,
            created.categoryLabel,
            created.title,
            created.summary,
            JSON.stringify(created.body),
            created.author,
            created.readingMinutes,
            created.img,
            created.alt,
            created.caption,
            -Math.floor(Date.now() / 1000),
            new Date().toISOString()
          )
          .run();
      } else {
        memoryNews = [created, ...memoryNews];
      }

      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'انتشار خبر جدید', created.title);
      return jsonResponse({ item: created }, 201, admHeaders);
    }

    // Update News Article
    if (request.method === 'PUT' && path.startsWith('/api/admin/news/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const id = decodeURIComponent(path.replace('/api/admin/news/', '')).trim();
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const check = validateNewsInput({ ...body, id });
      if (!check.valid) {
        return jsonResponse({ error: 'اطلاعات ویرایش خبر معتبر نیست.', errors: check.errors }, 400, admHeaders);
      }

      await ensureNewsSeededInDb(env);
      const updated: NewsArticle = { ...check.sanitized, id, categoryLabel: check.sanitized.categoryLabel! };

      const flags = await getVisibilityFlags(env);
      flags.hiddenNewsIds = updated.hidden
        ? Array.from(new Set([...flags.hiddenNewsIds, id]))
        : flags.hiddenNewsIds.filter((x) => x !== id);
      flags.pinnedNewsIds = updated.pinned
        ? Array.from(new Set([...flags.pinnedNewsIds, id]))
        : flags.pinnedNewsIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);

      if (env.DB) {
        await env.DB.prepare(
          `UPDATE news_articles
           SET date_jalali = ?, category = ?, category_label = ?, title = ?, summary = ?, body_json = ?, author = ?, reading_minutes = ?, img = ?, alt = ?, caption = ?, updated_at_iso = ?
           WHERE id = ?`
        )
          .bind(
            updated.date,
            updated.category,
            updated.categoryLabel,
            updated.title,
            updated.summary,
            JSON.stringify(updated.body),
            updated.author,
            updated.readingMinutes,
            updated.img,
            updated.alt,
            updated.caption,
            new Date().toISOString(),
            id
          )
          .run();
      } else {
        memoryNews = memoryNews.map((item) => (item.id === id ? updated : item));
      }

      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'ویرایش خبر', updated.title);
      return jsonResponse({ item: updated }, 200, admHeaders);
    }

    // Delete News Article
    if (request.method === 'DELETE' && path.startsWith('/api/admin/news/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const id = decodeURIComponent(path.replace('/api/admin/news/', '')).trim();
      await ensureNewsSeededInDb(env);
      if (env.DB) {
        await env.DB.prepare('DELETE FROM news_articles WHERE id = ?').bind(id).run();
      } else {
        memoryNews = memoryNews.filter((item) => item.id !== id);
      }
      const flags = await getVisibilityFlags(env);
      flags.hiddenNewsIds = flags.hiddenNewsIds.filter((x) => x !== id);
      flags.pinnedNewsIds = flags.pinnedNewsIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);
      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'حذف خبر', `شناسه: ${id}`);
      return jsonResponse({ ok: true }, 200, admHeaders);
    }

    // Create Notice
    if (request.method === 'POST' && path === '/api/admin/notices') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const check = validateNoticeInput(body);
      if (!check.valid) {
        return jsonResponse({ error: 'اطلاعات اطلاعیه نامعتبر است.', errors: check.errors }, 400, admHeaders);
      }

      await ensureNoticesSeededInDb(env);
      const id = `notice-${Date.now()}`;
      const created: NoticeItem = { ...check.sanitized, id };

      const flags = await getVisibilityFlags(env);
      if (created.hidden) {
        flags.hiddenNoticeIds = Array.from(new Set([...flags.hiddenNoticeIds, id]));
        await saveVisibilityFlags(env, flags);
      }

      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO notices
           (id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label, sort_order, updated_at_iso)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            created.id,
            created.badgeText,
            created.variant,
            created.date,
            created.title,
            created.summary,
            created.location,
            created.schedule,
            created.actionServiceType ?? null,
            created.actionLabel ?? null,
            -Math.floor(Date.now() / 1000),
            new Date().toISOString()
          )
          .run();
      } else {
        memoryNotices = [created, ...memoryNotices];
      }

      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'ثبت اطلاعیه فوری', created.title);
      return jsonResponse({ item: created }, 201, admHeaders);
    }

    // Update Notice
    if (request.method === 'PUT' && path.startsWith('/api/admin/notices/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const id = decodeURIComponent(path.replace('/api/admin/notices/', '')).trim();
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const check = validateNoticeInput({ ...body, id });
      if (!check.valid) {
        return jsonResponse({ error: 'اطلاعات ویرایش اطلاعیه نامعتبر است.', errors: check.errors }, 400, admHeaders);
      }

      await ensureNoticesSeededInDb(env);
      const updated: NoticeItem = { ...check.sanitized, id };
      const flags = await getVisibilityFlags(env);
      flags.hiddenNoticeIds = updated.hidden
        ? Array.from(new Set([...flags.hiddenNoticeIds, id]))
        : flags.hiddenNoticeIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);
      if (env.DB) {
        await env.DB.prepare(
          `UPDATE notices
           SET badge_text = ?, variant = ?, date_jalali = ?, title = ?, summary = ?, location = ?, schedule = ?, action_service_type = ?, action_label = ?, updated_at_iso = ?
           WHERE id = ?`
        )
          .bind(
            updated.badgeText,
            updated.variant,
            updated.date,
            updated.title,
            updated.summary,
            updated.location,
            updated.schedule,
            updated.actionServiceType ?? null,
            updated.actionLabel ?? null,
            new Date().toISOString(),
            id
          )
          .run();
      } else {
        memoryNotices = memoryNotices.map((item) => (item.id === id ? updated : item));
      }

      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'ویرایش اطلاعیه', updated.title);
      return jsonResponse({ item: updated }, 200, admHeaders);
    }

    // Delete Notice
    if (request.method === 'DELETE' && path.startsWith('/api/admin/notices/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const id = decodeURIComponent(path.replace('/api/admin/notices/', '')).trim();
      await ensureNoticesSeededInDb(env);
      if (env.DB) {
        await env.DB.prepare('DELETE FROM notices WHERE id = ?').bind(id).run();
      } else {
        memoryNotices = memoryNotices.filter((item) => item.id !== id);
      }

      const flags = await getVisibilityFlags(env);
      flags.hiddenNoticeIds = flags.hiddenNoticeIds.filter((x) => x !== id);
      await saveVisibilityFlags(env, flags);

      await touchPortalContentTimestamp(env);
      await appendAuditLog(env, 'حذف اطلاعیه', `شناسه: ${id}`);
      return jsonResponse({ ok: true }, 200, admHeaders);
    }

    // Update Service Request Status & Note
    if (request.method === 'PATCH' && path.startsWith('/api/admin/services/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const code = decodeURIComponent(path.replace('/api/admin/services/', '')).trim().toUpperCase();
      let body: { status?: RequestStatus; unitNote?: string };
      try {
        body = (await request.json()) as { status?: RequestStatus; unitNote?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      if (body.status !== 'pending' && body.status !== 'reviewing' && body.status !== 'approved') {
        return jsonResponse({ error: 'وضعیت انتخاب‌شده معتبر نیست.' }, 400, admHeaders);
      }

      const existing = await findServiceRequest(env, code);
      if (!existing) {
        return jsonResponse({ error: 'درخواست مورد نظر یافت نشد.' }, 404, admHeaders);
      }

      const updated: ServiceRequestRecord = {
        ...existing,
        status: body.status,
        unitNote: (body.unitNote ?? '').trim() || existing.unitNote,
      };

      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO service_requests
           (tracking_code, service_type, full_name, phone, national_id, age_group, address, details, status, submitted_at_jalali, created_at_iso, unit_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(tracking_code) DO UPDATE SET status = excluded.status, unit_note = excluded.unit_note`
        )
          .bind(
            updated.trackingCode,
            updated.serviceType,
            updated.fullName,
            updated.phone,
            updated.nationalId ?? null,
            updated.ageGroup ?? null,
            updated.address ?? null,
            updated.details,
            updated.status,
            updated.submittedAtJalali,
            updated.createdAtIso,
            updated.unitNote
          )
          .run();
      }
      memoryRequests.set(code, updated);

      await appendAuditLog(env, 'به‌روزرسانی وضعیت پرونده', `${code} → ${updated.status}`);
      return jsonResponse({ item: updated }, 200, admHeaders);
    }

    // Delete Service Request
    if (request.method === 'DELETE' && path.startsWith('/api/admin/services/')) {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const code = decodeURIComponent(path.replace('/api/admin/services/', '')).trim().toUpperCase();
      if (!code) {
        return jsonResponse({ error: 'کد رهگیری معتبر نیست.' }, 400, admHeaders);
      }
      const existing = await findServiceRequest(env, code);
      if (!existing) {
        return jsonResponse({ error: 'درخواست مورد نظر یافت نشد.' }, 404, admHeaders);
      }

      if (env.DB) {
        await env.DB.prepare('DELETE FROM service_requests WHERE UPPER(tracking_code) = ?')
          .bind(code)
          .run();
      }
      if (env.PORTAL_KV) {
        await env.PORTAL_KV.delete(`req:${code}`);
      }
      memoryRequests.delete(code);

      await appendAuditLog(env, 'حذف درخواست پیگیری', `کد رهگیری: ${code}`);
      return jsonResponse({ ok: true }, 200, admHeaders);
    }

    // Update Portal Settings
    if (request.method === 'PUT' && path === '/api/admin/settings') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: Partial<PortalSettings>;
      try {
        body = (await request.json()) as Partial<PortalSettings>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const current = await getSettings(env);
      const check = validatePortalSettings(body, current);
      if (!check.valid) {
        return jsonResponse({ error: 'تنظیمات وارد شده معتبر نیست.', errors: check.errors }, 400, admHeaders);
      }

      const stamped = stampNowUpdateMetadata();
      const incomingUpdated = typeof body.updatedDateJalali === 'string' ? body.updatedDateJalali.trim() : '';
      const userExplicitlyChangedDate =
        Boolean(incomingUpdated) &&
        incomingUpdated !== current.updatedDateJalali &&
        incomingUpdated !== LEGACY_PLACEHOLDER_DATE_JALALI;

      const finalSettings: PortalSettings = {
        ...check.sanitized,
        currentDateJalali: stamped.currentDateJalali,
        updatedDateJalali: userExplicitlyChangedDate ? incomingUpdated : stamped.updatedDateJalali,
        updatedAtIso: stamped.updatedAtIso,
      };

      await saveSettings(env, finalSettings);
      await appendAuditLog(env, 'ویرایش تنظیمات درگاه', `عنوان: ${finalSettings.siteTitle}`);
      return jsonResponse({ settings: finalSettings }, 200, admHeaders);
    }

    // Upload Media to Cloudflare R2 (or D1 fallback)
    if (request.method === 'POST' && path === '/api/admin/media') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: { filename?: string; contentType?: string; dataBase64?: string };
      try {
        body = (await request.json()) as { filename?: string; contentType?: string; dataBase64?: string };
      } catch {
        return jsonResponse({ error: 'قالب فایل نامعتبر است.' }, 400, admHeaders);
      }

      const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
      const contentType = String(body.contentType || '');
      if (!allowedMime.includes(contentType)) {
        return jsonResponse({ error: 'تنها فرمت‌های تصویر JPG، PNG و WebP مجاز هستند.' }, 400, admHeaders);
      }

      let bytes: Uint8Array;
      try {
        bytes = decodeBase64Bytes(String(body.dataBase64 || ''));
      } catch {
        return jsonResponse({ error: 'داده‌های تصویر نامعتبر است.' }, 400, admHeaders);
      }

      if (bytes.byteLength === 0 || bytes.byteLength > 2 * 1024 * 1024) {
        return jsonResponse({ error: 'حجم تصویر باید کمتر از ۲ مگابایت باشد.' }, 400, admHeaders);
      }

      const key = `${Date.now()}-${sanitizeMediaFilename(String(body.filename || 'image.jpg'))}`;
      const record: MediaUploadRecord = {
        key,
        url: `/api/media/${key}`,
        contentType,
        sizeBytes: bytes.byteLength,
        uploadedAtIso: new Date().toISOString(),
      };

      if (env.MEDIA_BUCKET) {
        await env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType } });
      }
      if (env.DB) {
        await env.DB.prepare(
          `INSERT INTO media_assets (key, url, content_type, size_bytes, uploaded_at_iso, fallback_base64)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(
            record.key,
            record.url,
            record.contentType,
            record.sizeBytes,
            record.uploadedAtIso,
            env.MEDIA_BUCKET ? null : encodeBase64Bytes(bytes)
          )
          .run();
      } else {
        memoryMedia.set(key, { record, bytes });
      }

      await appendAuditLog(env, 'بارگذاری تصویر جدید', `${key} (${Math.round(bytes.byteLength / 1024)} KB)`);
      return jsonResponse({ item: record }, 201, admHeaders);
    }

    return jsonResponse({ error: 'مسیر درخواستی در سرور یافت نشد.' }, 404, isAdminRoute ? admHeaders : pubHeaders);
  },
};
