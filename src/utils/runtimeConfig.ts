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
  return resolveAssetUrlWithBase(path, env.BASE_URL || '/', env.VITE_API_BASE_URL || '');
}

export function resolveApiUrl(path: string): string {
  const env = getViteEnv();
  return resolveApiUrlWithBase(path, env.VITE_API_BASE_URL || '');
}
