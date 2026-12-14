function getViteEnv(): Record<string, string | undefined> {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta.env ?? {};
  } catch {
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
