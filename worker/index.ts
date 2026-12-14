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
} from '../src/utils/portalLogic.ts';
import {
  checkLoginRateLimit,
  constantTimeEqualText,
  DEFAULT_SECURITY_SETTINGS,
  detectBotSignature,
  generateRandomSecretHex,
  hashPassword,
  isPublicPathBlockedInMaintenance,
  nextFailedRateLimitState,
  signAdminToken,
  summarizeRateLimits,
  validateAdminPasswordStrength,
  verifyAdminToken,
  validateSecuritySettings,
  verifyPassword,
  type RateLimitState,
  type SecuritySettings,
} from '../src/utils/portalSecurity.ts';
import { buildPublicationPdfBytes } from '../src/utils/pdfBuilder.ts';

interface KvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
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
  revokedJtis: string[];
}

const memoryRequests = new Map<string, ServiceRequestRecord>(
  SEED_SERVICE_REQUESTS.map((item) => [item.trackingCode.toUpperCase(), item])
);
let memoryNews: NewsArticle[] = [...INITIAL_NEWS];
let memoryNotices: NoticeItem[] = [...INITIAL_NOTICES];
let memorySettings: PortalSettings = { ...INITIAL_PORTAL_SETTINGS };
let memoryAuditLogs: AdminAuditEntry[] = [];
const memoryMedia = new Map<string, { record: MediaUploadRecord; bytes: Uint8Array }>();
let memoryAuth: StoredAuthState = { rateLimits: {}, revokedJtis: [] };
let memorySecuritySettings: SecuritySettings = { ...DEFAULT_SECURITY_SETTINGS };
let ephemeralSigningSecret = '';
let memorySequence = 1003;

function publicCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin')?.trim().replace(/\/+$/, '') ?? '';
  const allowlist = getAllowedAdminOrigins(env);
  const configured = (env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  let allowOrigin = '*';
  if (configured.length > 0 && !configured.includes('*')) {
    if (origin && allowlist.includes(origin)) {
      allowOrigin = origin;
    } else {
      allowOrigin = allowlist[0] || '*';
    }
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function getAllowedAdminOrigins(env: WorkerEnv): string[] {
  const configured = (env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter((o) => o && o !== '*');
  const defaults = ['https://alireza123456w6w.github.io', 'http://localhost:3000', 'http://127.0.0.1:3000'];
  return Array.from(new Set([...configured, ...defaults]));
}

function adminCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin')?.trim().replace(/\/+$/, '') ?? '';
  const allowlist = getAllowedAdminOrigins(env);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };

  if (origin && allowlist.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function isOriginAllowedForAdmin(request: Request, env: WorkerEnv): boolean {
  const origin = request.headers.get('Origin')?.trim().replace(/\/+$/, '');
  if (!origin) return true; // Non-browser CLI / curl or same-origin without Origin header
  const reqOrigin = new URL(request.url).origin.replace(/\/+$/, '');
  if (origin === reqOrigin) return true;
  return getAllowedAdminOrigins(env).includes(origin);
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

async function getSecuritySettings(env: WorkerEnv): Promise<SecuritySettings> {
  const stored = await getKvValue<Partial<SecuritySettings>>(env, 'security_settings');
  if (stored) {
    return {
      botProtectionEnabled:
        typeof stored.botProtectionEnabled === 'boolean'
          ? stored.botProtectionEnabled
          : DEFAULT_SECURITY_SETTINGS.botProtectionEnabled,
      maintenanceMode:
        typeof stored.maintenanceMode === 'boolean'
          ? stored.maintenanceMode
          : DEFAULT_SECURITY_SETTINGS.maintenanceMode,
    };
  }
  return memorySecuritySettings;
}

async function saveSecuritySettings(env: WorkerEnv, settings: SecuritySettings): Promise<void> {
  memorySecuritySettings = settings;
  if (env.DB || env.PORTAL_KV) {
    try {
      await setKvValue(env, 'security_settings', settings);
    } catch {
      // Memory state updated
    }
  }
}

async function getNewsList(env: WorkerEnv): Promise<NewsArticle[]> {
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, date_jalali, category, category_label, title, summary, body_json, author, reading_minutes, img, alt, caption
         FROM news_articles ORDER BY sort_order ASC, updated_at_iso DESC`
      ).all<Record<string, unknown>>();
      if (res.results.length > 0) {
        return res.results.map((r) => ({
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
  return memoryNews;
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
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT id, badge_text, variant, date_jalali, title, summary, location, schedule, action_service_type, action_label
         FROM notices ORDER BY sort_order ASC, updated_at_iso DESC`
      ).all<Record<string, unknown>>();
      if (res.results.length > 0) {
        return res.results.map((r) => ({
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
  return memoryNotices;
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
  let nextSeq = memorySequence++;
  if (env.DB) {
    const row = await env.DB.prepare(
      `SELECT MAX(CAST(SUBSTR(tracking_code, 10) AS INTEGER)) AS max_seq
       FROM service_requests
       WHERE tracking_code LIKE 'KNG-1405-%'`
    ).first<{ max_seq?: number | string | null }>();
    const dbMax = row?.max_seq !== null && row?.max_seq !== undefined ? Number(row.max_seq) : 1002;
    if (Number.isFinite(dbMax)) {
      nextSeq = Math.max(1003, dbMax + 1);
      memorySequence = Math.max(memorySequence, nextSeq + 1);
    }
  } else if (env.PORTAL_KV) {
    const rawCounter = await env.PORTAL_KV.get('service_sequence');
    const parsed = rawCounter ? Number(rawCounter) : 1003;
    nextSeq = Number.isFinite(parsed) && parsed >= 1003 ? parsed : 1003;
    await env.PORTAL_KV.put('service_sequence', String(nextSeq + 1));
  }

  const meta = SERVICE_METADATA[input.serviceType];
  const record: ServiceRequestRecord = {
    ...input,
    trackingCode: generateTrackingCode(nextSeq, '1405'),
    status: 'pending',
    submittedAtJalali: '۱۴۰۵/۰۹/۲۴',
    createdAtIso: new Date().toISOString(),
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
      if (res.results.length) {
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
      }
    } catch {
      // Fallback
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

async function requireAdmin(
  request: Request,
  env: WorkerEnv
): Promise<{ ok: true; jti: string } | { ok: false; response: Response }> {
  const headers = adminCorsHeaders(request, env);
  if (!isOriginAllowedForAdmin(request, env)) {
    return { ok: false, response: jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, headers) };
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
    return {
      ok: false,
      response: jsonResponse({ error: 'نشست مدیریت منقضی شده یا نامعتبر است.' }, 401, headers),
    };
  }
  const authState = await loadAuthState(env);
  if (authState.revokedJtis.includes(payload.jti)) {
    return {
      ok: false,
      response: jsonResponse({ error: 'این نشست مدیریت قبلاً بسته شده است.' }, 401, headers),
    };
  }
  return { ok: true, jti: payload.jti };
}

function getClientKey(request: Request): string {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'global';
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

    // Maintenance Mode Gate: while the portal is under maintenance, public API routes
    // respond with 503. Admin routes, health and the portal payload remain available.
    if (isPublicPathBlockedInMaintenance(path)) {
      const security = await getSecuritySettings(env);
      if (security.maintenanceMode) {
        return jsonResponse(
          { error: 'درگاه در حال بروزرسانی است؛ به‌زودی بازخواهیم گشت.', maintenance: true },
          503,
          pubHeaders
        );
      }
    }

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
      const [news, notices, settings, security] = await Promise.all([
        getNewsList(env),
        getNoticesList(env),
        getSettings(env),
        getSecuritySettings(env),
      ]);
      const slides = buildHeroSlidesFromNews(news, settings.featuredNewsIds);
      return jsonResponse(
        {
          slides,
          notices,
          news,
          settings,
          security: { maintenanceMode: security.maintenanceMode },
          multimedia: {
            photos: INITIAL_PHOTO_REPORTS,
            videos: INITIAL_VIDEO_REPORTS,
            audio: INITIAL_AUDIO_TRACKS,
            publications: INITIAL_PUBLICATIONS,
          },
        },
        200,
        pubHeaders,
        30
      );
    }

    if (request.method === 'GET' && path === '/api/news') {
      const q = url.searchParams.get('q') ?? '';
      const category = (url.searchParams.get('category') ?? 'all') as NewsCategory;
      const news = await getNewsList(env);
      return jsonResponse({ items: filterNews(news, { query: q, category }) }, 200, pubHeaders, 30);
    }

    if (request.method === 'GET' && path.startsWith('/api/news/')) {
      const id = path.replace('/api/news/', '').trim();
      const news = await getNewsList(env);
      const article = news.find((item) => item.id === id);
      if (!article) {
        return jsonResponse({ error: 'خبر مورد نظر یافت نشد.' }, 404, pubHeaders);
      }
      return jsonResponse({ item: article }, 200, pubHeaders, 30);
    }

    if (request.method === 'GET' && path === '/api/notices') {
      return jsonResponse({ items: await getNoticesList(env) }, 200, pubHeaders, 30);
    }

    if (request.method === 'GET' && path === '/api/multimedia') {
      return jsonResponse(
        {
          photos: INITIAL_PHOTO_REPORTS,
          videos: INITIAL_VIDEO_REPORTS,
          audio: INITIAL_AUDIO_TRACKS,
          publications: INITIAL_PUBLICATIONS,
        },
        200,
        pubHeaders,
        120
      );
    }

    if (request.method === 'GET' && path.startsWith('/api/publications/') && path.endsWith('/pdf')) {
      const pubId = path.replace('/api/publications/', '').replace('/pdf', '').trim();
      const pub = INITIAL_PUBLICATIONS.find((item) => item.id === pubId);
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
      return jsonResponse({ item: created }, 201, pubHeaders);
    }

    if (request.method === 'GET' && path.startsWith('/api/services/')) {
      const code = decodeURIComponent(path.replace('/api/services/', '')).trim();
      const found = await findServiceRequest(env, code);
      if (!found) {
        return jsonResponse({ error: 'درخواستی با این کد رهگیری یافت نشد.' }, 404, pubHeaders);
      }
      return jsonResponse({ item: found }, 200, pubHeaders);
    }

    // ==================== ADMIN SECURITY & AUTH ====================
    if (request.method === 'GET' && path === '/api/admin/status') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const envPass = env.ADMIN_PASSCODE?.trim();
      const authState = await loadAuthState(env);
      const clientKey = getClientKey(request);
      const limit = checkLoginRateLimit(authState.rateLimits[clientKey]);
      return jsonResponse(
        {
          initialized: Boolean(envPass || authState.passwordHash),
          envLocked: Boolean(envPass),
          rateLimitedSeconds: limit.allowed ? 0 : limit.retryAfterSeconds,
          d1Bound: Boolean(env.DB),
          r2Bound: Boolean(env.MEDIA_BUCKET),
        },
        200,
        admHeaders
      );
    }

    if (request.method === 'POST' && path === '/api/admin/setup') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const envPass = env.ADMIN_PASSCODE?.trim();
      const authState = await loadAuthState(env);
      if (envPass || authState.passwordHash) {
        return jsonResponse(
          { error: 'رمز عبور مدیریت قبلاً تنظیم شده است و امکان بازنشانی از این مسیر وجود ندارد.' },
          409,
          admHeaders
        );
      }
      let body: { password?: string };
      try {
        body = (await request.json()) as { password?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const check = validateAdminPasswordStrength(body.password ?? '');
      if (!check.valid) {
        return jsonResponse({ error: check.error }, 400, admHeaders);
      }

      const passwordHash = await hashPassword(body.password!);
      await saveAuthState(env, {
        ...authState,
        passwordHash,
      });
      await appendAuditLog(env, 'راه‌اندازی امنیت مدیریت', 'رمز عبور اصلی مدیریت با الگوریتم PBKDF2 ثبت و قفل شد.');

      const secret = await getSigningSecret(env);
      const { token, payload } = await signAdminToken(secret, 3600);
      return jsonResponse({ token, expiresAt: payload.exp }, 201, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/login') {
      if (!isOriginAllowedForAdmin(request, env)) {
        return jsonResponse({ error: 'مبدأ درخواست مجاز نیست.' }, 403, admHeaders);
      }
      const authState = await loadAuthState(env);
      const clientKey = getClientKey(request);

      // Bot Signature Detection (toggleable from the admin security center)
      const securitySettings = await getSecuritySettings(env);
      if (securitySettings.botProtectionEnabled && detectBotSignature(request.headers.get('user-agent'))) {
        const botLimit = nextFailedRateLimitState(authState.rateLimits[clientKey]);
        await saveAuthState(env, {
          ...authState,
          rateLimits: { ...authState.rateLimits, [clientKey]: botLimit },
        });
        await appendAuditLog(env, 'تلاش ورود ربات', `امضای ربات شناسایی و درخواست مسدود شد. (IP: ${clientKey})`, 'ربات خودکار');
        return jsonResponse({ error: 'درخواست خودکار در این مسیر پذیرفته نمی‌شود.' }, 403, admHeaders);
      }

      const rateCheck = checkLoginRateLimit(authState.rateLimits[clientKey]);
      if (!rateCheck.allowed) {
        return jsonResponse(
          {
            error: `تعداد تلاش ناموفق بیش از حد مجاز بوده است. لطفاً ${rateCheck.retryAfterSeconds} ثانیه صبر کنید.`,
            retryAfterSeconds: rateCheck.retryAfterSeconds,
          },
          429,
          admHeaders
        );
      }

      let body: { password?: string };
      try {
        body = (await request.json()) as { password?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }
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
        const nextLimit = nextFailedRateLimitState(authState.rateLimits[clientKey]);
        await saveAuthState(env, {
          ...authState,
          rateLimits: { ...authState.rateLimits, [clientKey]: nextLimit },
        });
        await appendAuditLog(env, 'ورود ناموفق', 'تلاش ناموفق برای ورود به پنل مدیریت ثبت شد.', 'ناشناس');
        return jsonResponse({ error: 'رمز عبور وارد شده صحیح نیست.' }, 401, admHeaders);
      }

      if (authState.rateLimits[clientKey]) {
        const cleaned = { ...authState.rateLimits };
        delete cleaned[clientKey];
        await saveAuthState(env, { ...authState, rateLimits: cleaned });
      }

      const secret = await getSigningSecret(env);
      const { token, payload } = await signAdminToken(secret, 3600);
      await appendAuditLog(env, 'ورود موفق مدیر', 'نشست امن مدیریت صادر گردید.');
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

      const [news, notices, settings, requests, media, auditLogs] = await Promise.all([
        getNewsList(env),
        getNoticesList(env),
        getSettings(env),
        listServiceRequests(env),
        listMediaAssets(env),
        listAuditLogs(env),
      ]);

      return jsonResponse(
        {
          news,
          notices,
          settings,
          requests,
          media,
          auditLogs,
          capabilities: { d1Bound: Boolean(env.DB), r2Bound: Boolean(env.MEDIA_BUCKET) },
        },
        200,
        admHeaders
      );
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

      await saveSettings(env, check.sanitized);
      await appendAuditLog(env, 'ویرایش تنظیمات درگاه', `عنوان: ${check.sanitized.siteTitle}`);
      return jsonResponse({ settings: check.sanitized }, 200, admHeaders);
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

    // ==================== SECURITY CONTROLS CENTER ====================
    if (request.method === 'GET' && path === '/api/admin/security') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      const [settings, state, auditLogs] = await Promise.all([
        getSecuritySettings(env),
        loadAuthState(env),
        listAuditLogs(env),
      ]);

      const securityActionKeys = ['تلاش ورود ربات', 'ورود ناموفق', 'ورود موفق مدیر', 'رفع قفل IP', 'ویرایش تنظیمات امنیتی'];
      return jsonResponse(
        {
          settings,
          lockedIps: summarizeRateLimits(state.rateLimits),
          securityLogs: auditLogs
            .filter((entry) => securityActionKeys.some((key) => entry.action.includes(key)))
            .slice(0, 15),
        },
        200,
        admHeaders
      );
    }

    if (request.method === 'PUT' && path === '/api/admin/security') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: Partial<SecuritySettings>;
      try {
        body = (await request.json()) as Partial<SecuritySettings>;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const current = await getSecuritySettings(env);
      const check = validateSecuritySettings(body, current);
      if (!check.valid) {
        return jsonResponse({ error: 'تنظیمات امنیتی معتبر نیست.', errors: check.errors }, 400, admHeaders);
      }

      await saveSecuritySettings(env, check.sanitized);
      await appendAuditLog(
        env,
        'ویرایش تنظیمات امنیتی',
        `تشخیص ربات: ${check.sanitized.botProtectionEnabled ? 'فعال' : 'غیرفعال'} — حالت بروزرسانی سایت: ${
          check.sanitized.maintenanceMode ? 'فعال' : 'غیرفعال'
        }`
      );
      return jsonResponse({ settings: check.sanitized }, 200, admHeaders);
    }

    if (request.method === 'POST' && path === '/api/admin/security/unlock') {
      const auth = await requireAdmin(request, env);
      if (!auth.ok) return auth.response;

      let body: { ip?: string };
      try {
        body = (await request.json()) as { ip?: string };
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, admHeaders);
      }

      const ip = String(body.ip ?? '').trim();
      if (!ip) {
        return jsonResponse({ error: 'نشانی IP برای رفع قفل ارسال نشده است.' }, 400, admHeaders);
      }

      const state = await loadAuthState(env);
      if (!state.rateLimits[ip]) {
        return jsonResponse({ error: 'این نشانی در فهرست قفل‌ها یافت نشد.' }, 404, admHeaders);
      }

      const cleaned = { ...state.rateLimits };
      delete cleaned[ip];
      await saveAuthState(env, { ...state, rateLimits: cleaned });
      await appendAuditLog(env, 'رفع قفل IP', `قفل نشانی ${ip} توسط مدیر برداشته شد.`);
      return jsonResponse({ ok: true, lockedIps: summarizeRateLimits(cleaned) }, 200, admHeaders);
    }

    return jsonResponse({ error: 'مسیر درخواستی در سرور یافت نشد.' }, 404, isAdminRoute ? admHeaders : pubHeaders);
  },
};
