export interface SitemapBuildInput {
  baseUrl: string;
  lastModifiedIso?: string;
  newsIds?: string[];
}

const DEFAULT_CANONICAL_ORIGIN = 'https://dastgheyb-basij.pfmc.ir';

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeSiteOrigin(rawOrigin?: string): string {
  const trimmed = (rawOrigin || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return DEFAULT_CANONICAL_ORIGIN;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to default canonical origin
  }
  return DEFAULT_CANONICAL_ORIGIN;
}

export function resolveRequestOrigin(
  headers: Record<string, string | string[] | undefined>,
  fallbackOrigin?: string
): string {
  const hostHeader = headers['x-forwarded-host'] ?? headers.host;
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const host = typeof rawHost === 'string' ? rawHost.split(',')[0].trim() : '';

  if (host) {
    const protoHeader = headers['x-forwarded-proto'];
    const rawProto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
    const protoCandidate = typeof rawProto === 'string' ? rawProto.split(',')[0].trim().toLowerCase() : '';
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
    const proto = protoCandidate === 'http' || protoCandidate === 'https'
      ? protoCandidate
      : isLocal
        ? 'http'
        : 'https';
    return normalizeSiteOrigin(`${proto}://${host}`);
  }

  return normalizeSiteOrigin(fallbackOrigin);
}

export function formatIsoDateForSitemap(iso?: string): string {
  if (iso) {
    const parsed = Date.parse(iso);
    if (Number.isFinite(parsed) && parsed > Date.UTC(2020, 0, 1)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

export function buildRobotsTxt(origin: string): string {
  const siteOrigin = normalizeSiteOrigin(origin);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/admin/',
    'Disallow: /api/services/',
    '',
    `Sitemap: ${siteOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(input: SitemapBuildInput): string {
  const siteOrigin = normalizeSiteOrigin(input.baseUrl);
  const lastMod = formatIsoDateForSitemap(input.lastModifiedIso);
  const uniqueNewsIds = Array.from(
    new Set(
      (input.newsIds ?? [])
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= 120)
    )
  ).slice(0, 200);

  const entries: Array<{ loc: string; changefreq: string; priority: string }> = [
    {
      loc: `${siteOrigin}/`,
      changefreq: 'daily',
      priority: '1.0',
    },
    ...uniqueNewsIds.map((id) => ({
      loc: `${siteOrigin}/?news=${encodeURIComponent(id)}`,
      changefreq: 'weekly',
      priority: '0.8',
    })),
  ];

  const urlsXml = entries
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml(lastMod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlsXml,
    '</urlset>',
    '',
  ].join('\n');
}
