export interface AdminTokenPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ba = i < a.length ? a[i] : 0;
    const bb = i < b.length ? b[i] : 0;
    diff |= ba ^ bb;
  }
  return diff === 0;
}

export function constantTimeEqualText(a: string, b: string): boolean {
  return constantTimeEqualBytes(textEncoder.encode(a), textEncoder.encode(b));
}

export function validateAdminPasswordStrength(password: string): { valid: true } | { valid: false; error: string } {
  if (typeof password !== 'string' || password.length < 10) {
    return { valid: false, error: 'رمز عبور باید حداقل ۱۰ کاراکتر باشد.' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'رمز عبور نباید بیشتر از ۱۲۸ کاراکتر باشد.' };
  }
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /\d/.test(password);
  if (!hasLetter || !hasDigit) {
    return { valid: false, error: 'رمز عبور باید ترکیبی از حروف انگلیسی و اعداد باشد.' };
  }
  return { valid: true };
}

export async function hashPassword(password: string, iterations = 100_000): Promise<string> {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);

  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  const derivedHex = toHex(new Uint8Array(derivedBits));
  return `pbkdf2_sha256$${iterations}$${toHex(salt)}$${derivedHex}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false;
  }
  const iterations = Number(parts[1]);
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  if (!Number.isFinite(iterations) || iterations < 10_000 || !salt || !expected) {
    return false;
  }

  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    expected.length * 8
  );

  return constantTimeEqualBytes(new Uint8Array(derivedBits), expected);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signAdminToken(
  secret: string,
  ttlSeconds = 3600,
  subject = 'base-admin'
): Promise<{ token: string; payload: AdminTokenPayload }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const rand = new Uint8Array(12);
  globalThis.crypto.getRandomValues(rand);

  const payload: AdminTokenPayload = {
    sub: subject,
    role: 'admin',
    iat: nowSec,
    exp: nowSec + ttlSeconds,
    jti: toHex(rand),
  };

  const headerB64 = toBase64Url(textEncoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await importHmacKey(secret);
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput));
  const sigB64 = toBase64Url(new Uint8Array(sig));

  return { token: `${signingInput}.${sigB64}`, payload };
}

export async function verifyAdminToken(
  token: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<AdminTokenPayload | null> {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  try {
    const sigBytes = fromBase64Url(sigB64);
    const key = await importHmacKey(secret);
    const expectedSig = new Uint8Array(
      await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(`${headerB64}.${payloadB64}`))
    );

    if (!constantTimeEqualBytes(sigBytes, expectedSig)) {
      return null;
    }

    const parsed = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64))) as Partial<AdminTokenPayload>;
    if (
      parsed.role !== 'admin' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }

    if (parsed.exp <= nowSec) {
      return null;
    }

    return parsed as AdminTokenPayload;
  } catch {
    return null;
  }
}

export function generateRandomSecretHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export interface RateLimitState {
  failedCount: number;
  lockedUntilMs: number;
}

export function checkLoginRateLimit(
  state: RateLimitState | undefined,
  nowMs = Date.now()
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  if (!state) return { allowed: true };
  if (state.lockedUntilMs > nowMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((state.lockedUntilMs - nowMs) / 1000)),
    };
  }
  return { allowed: true };
}

export function nextFailedRateLimitState(
  prev: RateLimitState | undefined,
  nowMs = Date.now(),
  maxAttempts = 5,
  lockDurationMs = 15 * 60 * 1000
): RateLimitState {
  const activeCount = prev && prev.lockedUntilMs <= nowMs && prev.failedCount >= maxAttempts ? 0 : (prev?.failedCount ?? 0);
  const nextCount = activeCount + 1;
  return {
    failedCount: nextCount,
    lockedUntilMs: nextCount >= maxAttempts ? nowMs + lockDurationMs : 0,
  };
}

// ==================== Security Controls: Bot Detection & Maintenance Mode ====================

export interface SecuritySettings {
  botProtectionEnabled: boolean;
  maintenanceMode: boolean;
}

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  botProtectionEnabled: true,
  maintenanceMode: false,
};

export function validateSecuritySettings(
  input: Partial<SecuritySettings> | null | undefined,
  fallback: SecuritySettings = DEFAULT_SECURITY_SETTINGS
): { valid: true; sanitized: SecuritySettings } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  let botProtectionEnabled = fallback.botProtectionEnabled;
  if (input?.botProtectionEnabled !== undefined) {
    if (typeof input.botProtectionEnabled !== 'boolean') {
      errors.botProtectionEnabled = 'مقدار گزینه تشخیص ربات باید «فعال» یا «غیرفعال» باشد.';
    } else {
      botProtectionEnabled = input.botProtectionEnabled;
    }
  }

  let maintenanceMode = fallback.maintenanceMode;
  if (input?.maintenanceMode !== undefined) {
    if (typeof input.maintenanceMode !== 'boolean') {
      errors.maintenanceMode = 'مقدار حالت بروزرسانی سایت باید «فعال» یا «غیرفعال» باشد.';
    } else {
      maintenanceMode = input.maintenanceMode;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, sanitized: { botProtectionEnabled, maintenanceMode } };
}

const BOT_SIGNATURE_PATTERN =
  /(curl|wget|python-requests|python-http|python-urllib|scrapy|httpclient|libwww|go-http-client|java\/|okhttp|apache-httpclient|node-fetch|axios\/|bot|crawler|spider|headlesschrome|puppeteer|playwright|phantomjs)/i;

/**
 * تشخیص امضای درخواست‌های خودکار (ربات‌ها) در مسیرهای مدیریت.
 * درخواست فاقد شناسه مرورگر یا دارای امضای ابزارهای شناخته‌شده، ربات فرض می‌شود.
 */
export function detectBotSignature(userAgent: string | null | undefined): boolean {
  if (!userAgent || userAgent.trim().length < 12) {
    return true;
  }
  return BOT_SIGNATURE_PATTERN.test(userAgent);
}

export interface LockedIpSummary {
  ip: string;
  failedCount: number;
  locked: boolean;
  lockedUntilMs: number;
}

export function summarizeRateLimits(
  rateLimits: Record<string, RateLimitState>,
  nowMs = Date.now(),
  limit = 50
): LockedIpSummary[] {
  return Object.entries(rateLimits)
    .filter(([, state]) => state.failedCount > 0)
    .map(([ip, state]) => ({
      ip,
      failedCount: state.failedCount,
      locked: state.lockedUntilMs > nowMs,
      lockedUntilMs: state.lockedUntilMs,
    }))
    .sort((a, b) => Number(b.locked) - Number(a.locked) || b.failedCount - a.failedCount)
    .slice(0, limit);
}

/**
 * در حالت بروزرسانی، کدام مسیرهای عمومی باید بسته شوند؟
 * مسیرهای مدیریت، health و portal همیشه باز می‌مانند.
 */
export function isPublicPathBlockedInMaintenance(path: string): boolean {
  if (!path.startsWith('/api/')) return false;
  if (path.startsWith('/api/admin')) return false;
  return path !== '/api/health' && path !== '/api/portal';
}
