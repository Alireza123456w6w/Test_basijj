import {
  INITIAL_AUDIO_TRACKS,
  INITIAL_HERO_SLIDES,
  INITIAL_NEWS,
  INITIAL_NOTICES,
  INITIAL_PHOTO_REPORTS,
  INITIAL_PUBLICATIONS,
  INITIAL_VIDEO_REPORTS,
  SEED_SERVICE_REQUESTS,
  SERVICE_METADATA,
  filterNews,
  generateTrackingCode,
  validateServiceSubmission,
  type NewsCategory,
  type ServiceRequestRecord,
  type ServiceSubmissionInput,
} from '../src/utils/portalLogic.ts';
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

export interface WorkerEnv {
  PORTAL_KV?: KvNamespaceLike;
  DB?: D1DatabaseLike;
  ALLOWED_ORIGIN?: string;
}

const memoryRequests = new Map<string, ServiceRequestRecord>(
  SEED_SERVICE_REQUESTS.map((item) => [item.trackingCode.toUpperCase(), item])
);
let memorySequence = 1003;

function corsHeaders(env: WorkerEnv): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function jsonResponse(data: unknown, status = 200, env: WorkerEnv = {}, cacheSeconds = 0): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders(env),
  };
  if (cacheSeconds > 0) {
    headers['Cache-Control'] = `public, max-age=${cacheSeconds}`;
  }
  return new Response(JSON.stringify(data), { status, headers });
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
        status: String(row.status) as ServiceRequestRecord['status'],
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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'GET' && path === '/api/health') {
      return jsonResponse(
        {
          ok: true,
          service: 'basij-dastgheib-kangavar-worker',
          runtime: 'cloudflare-workers',
        },
        200,
        env
      );
    }

    if (request.method === 'GET' && path === '/api/portal') {
      return jsonResponse(
        {
          slides: INITIAL_HERO_SLIDES,
          notices: INITIAL_NOTICES,
          news: INITIAL_NEWS,
          multimedia: {
            photos: INITIAL_PHOTO_REPORTS,
            videos: INITIAL_VIDEO_REPORTS,
            audio: INITIAL_AUDIO_TRACKS,
            publications: INITIAL_PUBLICATIONS,
          },
        },
        200,
        env,
        120
      );
    }

    if (request.method === 'GET' && path === '/api/news') {
      const q = url.searchParams.get('q') ?? '';
      const category = (url.searchParams.get('category') ?? 'all') as NewsCategory;
      return jsonResponse({ items: filterNews(INITIAL_NEWS, { query: q, category }) }, 200, env, 60);
    }

    if (request.method === 'GET' && path.startsWith('/api/news/')) {
      const id = path.replace('/api/news/', '').trim();
      const article = INITIAL_NEWS.find((item) => item.id === id);
      if (!article) {
        return jsonResponse({ error: 'خبر مورد نظر یافت نشد.' }, 404, env);
      }
      return jsonResponse({ item: article }, 200, env, 120);
    }

    if (request.method === 'GET' && path === '/api/notices') {
      return jsonResponse({ items: INITIAL_NOTICES }, 200, env, 120);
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
        env,
        120
      );
    }

    if (request.method === 'GET' && path.startsWith('/api/publications/') && path.endsWith('/pdf')) {
      const pubId = path.replace('/api/publications/', '').replace('/pdf', '').trim();
      const pub = INITIAL_PUBLICATIONS.find((item) => item.id === pubId);
      if (!pub) {
        return jsonResponse({ error: 'نشریه درخواستی یافت نشد.' }, 404, env);
      }
      const bytes = buildPublicationPdfBytes(pub);
      return new Response(bytes.slice().buffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${pub.pdfFileName}"`,
          'Cache-Control': 'public, max-age=3600',
          ...corsHeaders(env),
        },
      });
    }

    if (request.method === 'POST' && path === '/api/services') {
      let body: ServiceSubmissionInput;
      try {
        body = (await request.json()) as ServiceSubmissionInput;
      } catch {
        return jsonResponse({ error: 'قالب درخواست نامعتبر است.' }, 400, env);
      }

      const validation = validateServiceSubmission(body);
      if (!validation.valid) {
        return jsonResponse({ error: 'اطلاعات فرم ناقص یا نامعتبر است.', errors: validation.errors }, 400, env);
      }

      const created = await saveServiceRequest(env, validation.sanitized);
      return jsonResponse({ item: created }, 201, env);
    }

    if (request.method === 'GET' && path.startsWith('/api/services/')) {
      const code = decodeURIComponent(path.replace('/api/services/', '')).trim();
      const found = await findServiceRequest(env, code);
      if (!found) {
        return jsonResponse({ error: 'درخواستی با این کد رهگیری یافت نشد.' }, 404, env);
      }
      return jsonResponse({ item: found }, 200, env);
    }

    return jsonResponse({ error: 'مسیر درخواستی در سرور یافت نشد.' }, 404, env);
  },
};
