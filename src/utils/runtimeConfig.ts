function getViteEnv(): Record<string, string | undefined> {
  try {
    // IMPORTANT: keep direct `import.meta.env.X` member expressions here.
    // Vite statically replaces only direct member access during build;
    // aliasing (const meta = import.meta) leaves a runtime lookup that is
    // undefined in production, which broke asset base paths and the API base URL.
    return {
      BASE_URL: import.meta.env.BASE_URL,
      VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
    };
  } catch {
    // In plain Node (unit tests) import.meta.env is undefined -> fall back to defaults.
    return {};
  }
}

interface PortalRuntimeConfig {
  apiBaseUrl?: string;
}

function getRuntimeConfig(): PortalRuntimeConfig {
  if (typeof window === 'undefined') return {};
  const injected = (window as unknown as { __PORTAL_RUNTIME_CONFIG__?: PortalRuntimeConfig })
    .__PORTAL_RUNTIME_CONFIG__;
  return injected && typeof injected === 'object' ? injected : {};
}

function isLocalHostname(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname || '');
}

/**
 * Resolve the API origin for statically deployed builds (e.g. Vercel).
 * Precedence:
 *   1. Build-time VITE_API_BASE_URL (used by the GitHub Pages workflow).
 *   2. Runtime override from public/runtime-config.js (skipped on localhost so
 *      local `npm run dev` keeps hitting the same-origin Express server).
 *   3. Same-origin ('') — used when the API is served by server.ts itself.
 */
function resolveApiBase(): string {
  const env = getViteEnv();
  const buildTime = (env.VITE_API_BASE_URL || '').trim();
  if (buildTime) return buildTime;
  if (!isLocalHostname()) {
    const runtime = (getRuntimeConfig().apiBaseUrl || '').trim();
    if (runtime) return runtime;
  }
  return '';
}

export function resolveApiUrlWithBase(path: string, apiBaseUrl = ''): string {
  const apiBase = (apiBaseUrl || '').trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return apiBase ? `${apiBase}${normalizedPath}` : normalizedPath;
}

export function resolveAssetUrlWithBase(path: string, baseUrl = '/', apiBaseUrl = ''): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (normalizedPath.startsWith('/api/')) {
    return resolveApiUrlWithBase(normalizedPath, apiBaseUrl);
  }
  const base = (baseUrl || '/').replace(/\/+$/, '');
  return `${base}${normalizedPath}`;
}

export function resolveAssetUrl(path: string): string {
  const env = getViteEnv();
  return resolveAssetUrlWithBase(path, env.BASE_URL || '/', resolveApiBase());
}

export function resolveApiUrl(path: string): string {
  return resolveApiUrlWithBase(path, resolveApiBase());
}
