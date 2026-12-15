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

// ==================== BOT DETECTION & SIGNED CAPTCHA ====================

export interface BotChallengePayload {
  nonce: string;
  iatMs: number;
  expMs: number;
  answerHash: string;
  ipHash: string;
}

export interface GeneratedBotChallenge {
  challengeToken: string;
  promptText: string;
  svgMarkup: string;
  expiresInSeconds: number;
}

export interface BotChallengeVerifyInput {
  challengeToken: string;
  captchaAnswer: string;
  honeypot?: string;
  secret: string;
  clientIp: string;
  usedNonces?: string[];
  minElapsedMs?: number;
  nowMs?: number;
}

export type BotChallengeVerifyResult =
  | { ok: true; nonce: string }
  | { ok: false; botSuspected: boolean; reason: string; error: string };

const PERSIAN_DIGITS_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

const EN_TO_FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function normalizeChallengeDigits(input: string): string {
  return (input || '')
    .trim()
    .split('')
    .map((ch) => PERSIAN_DIGITS_MAP[ch] ?? ch)
    .join('')
    .replace(/\s+/g, '');
}

function toPersianChallengeDigits(num: number): string {
  return String(num)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? EN_TO_FA_DIGITS[Number(ch)] : ch))
    .join('');
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return toHex(new Uint8Array(digest));
}

function buildCaptchaSvgMarkup(expressionFa: string, seedBytes: Uint8Array): string {
  const x1 = 10 + (seedBytes[0] % 35);
  const y1 = 12 + (seedBytes[1] % 28);
  const x2 = 120 + (seedBytes[2] % 55);
  const y2 = 14 + (seedBytes[3] % 28);
  const rot = (seedBytes[4] % 9) - 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 54" width="210" height="54" role="img" aria-label="کد امنیتی عددی">
  <rect width="210" height="54" rx="6" fill="#F2F4F1" stroke="#C5CDC4" />
  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9AA89B" stroke-width="1.3" stroke-dasharray="4 3" />
  <line x1="16" y1="42" x2="192" y2="14" stroke="#B68D3E" stroke-width="1" opacity="0.55" />
  <circle cx="${30 + (seedBytes[5] % 140)}" cy="${14 + (seedBytes[6] % 26)}" r="2" fill="#0B3D2E" opacity="0.25" />
  <circle cx="${40 + (seedBytes[7] % 140)}" cy="${14 + (seedBytes[8] % 26)}" r="2" fill="#B68D3E" opacity="0.35" />
  <text x="105" y="34" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="21" font-weight="700" fill="#0B3D2E" transform="rotate(${rot} 105 27)">${expressionFa}</text>
</svg>`;
}

export async function createBotChallenge(
  secret: string,
  clientIp: string,
  ttlSeconds = 300,
  nowMs = Date.now()
): Promise<GeneratedBotChallenge> {
  const rand = new Uint8Array(12);
  globalThis.crypto.getRandomValues(rand);

  const opPick = rand[0] % 3;
  let a = 3 + (rand[1] % 14);
  let b = 2 + (rand[2] % 9);
  let answer = 0;
  let expr = '';

  if (opPick === 0) {
    answer = a + b;
    expr = `${toPersianChallengeDigits(a)} + ${toPersianChallengeDigits(b)} = ؟`;
  } else if (opPick === 1) {
    if (a < b) {
      const tmp = a;
      a = b + 2;
      b = tmp;
    }
    answer = a - b;
    expr = `${toPersianChallengeDigits(a)} − ${toPersianChallengeDigits(b)} = ؟`;
  } else {
    a = 2 + (rand[1] % 7);
    b = 2 + (rand[2] % 7);
    answer = a * b;
    expr = `${toPersianChallengeDigits(a)} × ${toPersianChallengeDigits(b)} = ؟`;
  }

  const nonce = toHex(rand.slice(3, 12));
  const answerHash = await sha256Hex(`${nonce}:${String(answer)}`);
  const ipHash = await sha256Hex(`ip:${clientIp || 'unknown'}:${secret.slice(0, 8)}`);

  const payload: BotChallengePayload = {
    nonce,
    iatMs: nowMs,
    expMs: nowMs + ttlSeconds * 1000,
    answerHash,
    ipHash,
  };

  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64)));
  const sigB64 = toBase64Url(sig);

  return {
    challengeToken: `${payloadB64}.${sigB64}`,
    promptText: `حاصل عبارت ${expr}`,
    svgMarkup: buildCaptchaSvgMarkup(expr, rand),
    expiresInSeconds: ttlSeconds,
  };
}

export async function verifyBotChallenge(
  input: BotChallengeVerifyInput
): Promise<BotChallengeVerifyResult> {
  const nowMs = input.nowMs ?? Date.now();
  const minElapsedMs = input.minElapsedMs ?? 1200;

  if (typeof input.honeypot === 'string' && input.honeypot.trim().length > 0) {
    return {
      ok: false,
      botSuspected: true,
      reason: 'honeypot_trap',
      error: 'رفتار خودکار ربات شناسایی شد و درخواست مسدود گردید.',
    };
  }

  if (!input.challengeToken || !input.secret) {
    return {
      ok: false,
      botSuspected: true,
      reason: 'missing_challenge',
      error: 'توکن کپچای امنیتی ارسال نشده است.',
    };
  }

  const parts = input.challengeToken.split('.');
  if (parts.length !== 2) {
    return {
      ok: false,
      botSuspected: true,
      reason: 'malformed_challenge',
      error: 'کد چالش امنیتی نامعتبر است.',
    };
  }

  const [payloadB64, sigB64] = parts;
  try {
    const key = await importHmacKey(input.secret);
    const sigBytes = fromBase64Url(sigB64);
    const expectedSig = new Uint8Array(
      await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64))
    );
    if (!constantTimeEqualBytes(sigBytes, expectedSig)) {
      return {
        ok: false,
        botSuspected: true,
        reason: 'invalid_challenge_signature',
        error: 'امضای کد امنیتی معتبر نیست.',
      };
    }

    const payload = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64))) as Partial<BotChallengePayload>;
    if (
      typeof payload.nonce !== 'string' ||
      typeof payload.iatMs !== 'number' ||
      typeof payload.expMs !== 'number' ||
      typeof payload.answerHash !== 'string' ||
      typeof payload.ipHash !== 'string'
    ) {
      return {
        ok: false,
        botSuspected: true,
        reason: 'corrupted_challenge',
        error: 'ساختار چالش امنیتی نامعتبر است.',
      };
    }

    if (payload.expMs <= nowMs) {
      return {
        ok: false,
        botSuspected: false,
        reason: 'expired_challenge',
        error: 'کد امنیتی منقضی شده است. لطفاً کد جدید دریافت کنید.',
      };
    }

    const expectedIpHash = await sha256Hex(`ip:${input.clientIp || 'unknown'}:${input.secret.slice(0, 8)}`);
    if (!constantTimeEqualText(payload.ipHash, expectedIpHash)) {
      return {
        ok: false,
        botSuspected: true,
        reason: 'ip_mismatch_challenge',
        error: 'تطابق IP در بررسی ضدربات رد شد. لطفاً کد امنیتی جدید دریافت کنید.',
      };
    }

    if (Array.isArray(input.usedNonces) && input.usedNonces.includes(payload.nonce)) {
      return {
        ok: false,
        botSuspected: true,
        reason: 'replayed_challenge',
        error: 'از این کد امنیتی قبلاً استفاده شده است. لطفاً کد جدید بگیرید.',
      };
    }

    if (nowMs - payload.iatMs < minElapsedMs) {
      return {
        ok: false,
        botSuspected: true,
        reason: 'fast_bot_submission',
        error: 'ارسال بیش از حد سریع فرم به عنوان رفتار ربات تشخیص داده شد.',
      };
    }

    const normalizedAnswer = normalizeChallengeDigits(input.captchaAnswer);
    if (!normalizedAnswer) {
      return {
        ok: false,
        botSuspected: false,
        reason: 'empty_captcha',
        error: 'پاسخ پرسش امنیتی ضدربات را وارد نمایید.',
      };
    }

    const candidateHash = await sha256Hex(`${payload.nonce}:${normalizedAnswer}`);
    if (!constantTimeEqualText(candidateHash, payload.answerHash)) {
      return {
        ok: false,
        botSuspected: false,
        reason: 'wrong_captcha',
        error: 'پاسخ پرسش امنیتی نادرست است.',
      };
    }

    return { ok: true, nonce: payload.nonce };
  } catch {
    return {
      ok: false,
      botSuspected: true,
      reason: 'challenge_parse_error',
      error: 'بررسی امنیتی ضدربات با خطا مواجه شد.',
    };
  }
}

// ==================== IP LOCKOUTS & COMMANDER SECURITY INCIDENTS ====================

export interface IpLockRecord {
  ip: string;
  reason: string;
  blockedAtIso: string;
  lockedUntilMs: number;
  attemptCount: number;
  source: 'auto' | 'manual';
}

export type IncidentSeverity = 'critical' | 'high' | 'medium';
export type IncidentType =
  | 'unauthorized_login'
  | 'bot_detected'
  | 'ip_locked'
  | 'token_tampering';

export interface SecurityIncidentRecord {
  id: string;
  severity: IncidentSeverity;
  type: IncidentType;
  ip: string;
  userAgent: string;
  detail: string;
  timestampIso: string;
  lockedUntilIso?: string;
  attemptCount: number;
  status: 'unread' | 'reviewed';
}

export function isIpLocked(
  ipBlocks: Record<string, IpLockRecord> | undefined,
  ip: string,
  nowMs = Date.now()
): { locked: true; record: IpLockRecord; retryAfterSeconds: number } | { locked: false } {
  if (!ipBlocks || !ip) return { locked: false };
  const rec = ipBlocks[ip];
  if (!rec) return { locked: false };
  if (rec.lockedUntilMs > nowMs) {
    return {
      locked: true,
      record: rec,
      retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntilMs - nowMs) / 1000)),
    };
  }
  return { locked: false };
}

export function listActiveIpLocks(
  ipBlocks: Record<string, IpLockRecord> | undefined,
  nowMs = Date.now()
): IpLockRecord[] {
  if (!ipBlocks) return [];
  return Object.values(ipBlocks)
    .filter((rec) => rec.lockedUntilMs > nowMs)
    .sort((a, b) => b.lockedUntilMs - a.lockedUntilMs);
}

export function recordUnauthorizedSecurityEvent(params: {
  ip: string;
  userAgent: string;
  type: IncidentType;
  detail: string;
  immediateLock?: boolean;
  maxFailedAttempts?: number;
  ipBanMinutes?: number;
  rateLimits: Record<string, RateLimitState>;
  ipBlocks: Record<string, IpLockRecord>;
  incidents: SecurityIncidentRecord[];
  nowMs?: number;
}): {
  lockedNow: boolean;
  lockedUntilMs: number;
  attemptCount: number;
  incident: SecurityIncidentRecord;
} {
  const nowMs = params.nowMs ?? Date.now();
  const maxAttempts = Math.max(1, Math.min(20, params.maxFailedAttempts ?? 3));
  const banDurationMs = Math.max(1, Math.min(1440, params.ipBanMinutes ?? 30)) * 60 * 1000;

  const prev = params.rateLimits[params.ip];
  const nextState = params.immediateLock
    ? { failedCount: (prev?.failedCount ?? 0) + 1, lockedUntilMs: nowMs + banDurationMs }
    : nextFailedRateLimitState(prev, nowMs, maxAttempts, banDurationMs);

  params.rateLimits[params.ip] = nextState;

  const lockedNow = nextState.lockedUntilMs > nowMs;
  const nowIso = new Date(nowMs).toISOString();

  if (lockedNow) {
    params.ipBlocks[params.ip] = {
      ip: params.ip,
      reason: params.detail,
      blockedAtIso: nowIso,
      lockedUntilMs: nextState.lockedUntilMs,
      attemptCount: nextState.failedCount,
      source: 'auto',
    };
  }

  const rand = new Uint8Array(3);
  globalThis.crypto.getRandomValues(rand);
  const incident: SecurityIncidentRecord = {
    id: `inc-${nowMs}-${toHex(rand)}`,
    severity: params.immediateLock || lockedNow ? 'critical' : params.type === 'bot_detected' ? 'high' : 'medium',
    type: lockedNow && params.type !== 'bot_detected' ? 'ip_locked' : params.type,
    ip: params.ip,
    userAgent: (params.userAgent || 'نامشخص').slice(0, 140),
    detail: lockedNow
      ? `${params.detail} (IP به مدت ${Math.round(banDurationMs / 60000)} دقیقه قفل شد)`
      : params.detail,
    timestampIso: nowIso,
    lockedUntilIso: lockedNow ? new Date(nextState.lockedUntilMs).toISOString() : undefined,
    attemptCount: nextState.failedCount,
    status: 'unread',
  };

  params.incidents.unshift(incident);
  if (params.incidents.length > 80) {
    params.incidents.length = 80;
  }

  return {
    lockedNow,
    lockedUntilMs: nextState.lockedUntilMs,
    attemptCount: nextState.failedCount,
    incident,
  };
}

const BOT_REASON_FA: Record<string, string> = {
  honeypot_trap: 'تله خودکار ربات (پر شدن فیلد پنهان)',
  fast_bot_submission: 'ارسال غیرعادی و بیش از حد سریع ربات',
  ip_mismatch_challenge: 'عدم تطابق نشانی IP با چالش امنیتی',
  replayed_challenge: 'تلاش برای استفاده مجدد از کد امنیتی قبلی',
  invalid_challenge_signature: 'امضای نامعتبر در توکن ضدربات',
  malformed_challenge: 'ساختار دستکاری‌شده چالش امنیتی',
  corrupted_challenge: 'اطلاعات ناقص در توکن چالش',
  missing_challenge: 'نبود توکن چالش امنیتی',
  expired_challenge: 'انقضای زمان کد امنیتی',
  empty_captcha: 'خالی بودن پاسخ پرسش امنیتی',
  wrong_captcha: 'پاسخ نادرست به پرسش ضدربات',
  challenge_parse_error: 'خطا در پردازش چالش امنیتی',
};

export function formatBotReasonFa(reason: string): string {
  return BOT_REASON_FA[reason] ?? 'رفتار مشکوک در احراز هویت';
}


