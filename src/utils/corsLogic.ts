export const DEFAULT_ALLOWED_ORIGINS = [
  'https://alireza123456w6w.github.io',
  'https://*.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

export function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '').toLowerCase();
}

export function parseAllowedOriginPatterns(configured = ''): string[] {
  const fromEnv = configured
    .split(',')
    .map((item) => normalizeOrigin(item))
    .filter((item) => Boolean(item) && item !== '*');
  return Array.from(new Set([...fromEnv, ...DEFAULT_ALLOWED_ORIGINS.map(normalizeOrigin)]));
}

export function matchesOriginPattern(origin: string, pattern: string): boolean {
  const cleanOrigin = normalizeOrigin(origin);
  const cleanPattern = normalizeOrigin(pattern);
  if (!cleanOrigin || !cleanPattern) return false;
  if (cleanPattern === cleanOrigin) return true;

  const wildcardMatch = cleanPattern.match(/^(https?):\/\/\*\.([a-z0-9.-]+)$/);
  if (!wildcardMatch) return false;

  const [, scheme, suffix] = wildcardMatch;
  let parsed: URL;
  try {
    parsed = new URL(cleanOrigin);
  } catch {
    return false;
  }

  if (parsed.protocol !== `${scheme}:` || parsed.port) {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  return host.length > suffix.length + 1 && host.endsWith(`.${suffix}`);
}

export function isAllowedPortalOrigin(
  origin: string,
  configured = '',
  requestOrigin = ''
): boolean {
  const cleanOrigin = normalizeOrigin(origin);
  if (!cleanOrigin) return true;
  if (requestOrigin && cleanOrigin === normalizeOrigin(requestOrigin)) {
    return true;
  }
  const patterns = parseAllowedOriginPatterns(configured);
  return patterns.some((pattern) => matchesOriginPattern(cleanOrigin, pattern));
}
