function getViteEnv(): Record<string, string | undefined> {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta.env ?? {};
  } catch {
    return {};
  }
}

export function resolveAssetUrlWithBase(path: string, baseUrl = '/'): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const base = (baseUrl || '/').replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export function resolveApiUrlWithBase(path: string, apiBaseUrl = ''): string {
  const apiBase = (apiBaseUrl || '').trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return apiBase ? `${apiBase}${normalizedPath}` : normalizedPath;
}

export function resolveAssetUrl(path: string): string {
  const env = getViteEnv();
  return resolveAssetUrlWithBase(path, env.BASE_URL || '/');
}

export function resolveApiUrl(path: string): string {
  const env = getViteEnv();
  return resolveApiUrlWithBase(path, env.VITE_API_BASE_URL || '');
}
