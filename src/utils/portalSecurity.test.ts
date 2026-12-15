import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkLoginRateLimit,
  constantTimeEqualText,
  createBotChallenge,
  hashPassword,
  isIpLocked,
  listActiveIpLocks,
  nextFailedRateLimitState,
  normalizeChallengeDigits,
  recordUnauthorizedSecurityEvent,
  signAdminToken,
  validateAdminPasswordStrength,
  verifyAdminToken,
  verifyBotChallenge,
  verifyPassword,
  type IpLockRecord,
  type RateLimitState,
  type SecurityIncidentRecord,
} from './portalSecurity';

test('hashPassword and verifyPassword validate salted PBKDF2 hashes securely', async () => {
  const hash = await hashPassword('Kangavar@1405!', 10_000);
  assert.ok(hash.startsWith('pbkdf2_sha256$10000$'));
  assert.equal(await verifyPassword('Kangavar@1405!', hash), true);
  assert.equal(await verifyPassword('WrongPass123', hash), false);
  assert.equal(await verifyPassword('Kangavar@1405!', 'invalid-hash'), false);
});

test('signAdminToken and verifyAdminToken verify HMAC signatures and expiration', async () => {
  const secret = 'test-signing-secret-32-bytes-minimum';
  const { token, payload } = await signAdminToken(secret, 600);
  assert.equal(payload.role, 'admin');

  const verified = await verifyAdminToken(token, secret, payload.iat + 10);
  assert.ok(verified);
  assert.equal(verified?.jti, payload.jti);

  const wrongSecret = await verifyAdminToken(token, 'tampered-secret', payload.iat + 10);
  assert.equal(wrongSecret, null);

  const expired = await verifyAdminToken(token, secret, payload.exp + 1);
  assert.equal(expired, null);

  const tamperedPayloadToken = `${token.split('.')[0]}.e30.${token.split('.')[2]}`;
  assert.equal(await verifyAdminToken(tamperedPayloadToken, secret), null);
});

test('validateAdminPasswordStrength enforces minimum length and mixed characters', () => {
  assert.equal(validateAdminPasswordStrength('12345').valid, false);
  assert.equal(validateAdminPasswordStrength('abcdefghij').valid, false);
  assert.equal(validateAdminPasswordStrength('1234567890').valid, false);
  assert.equal(validateAdminPasswordStrength('Basij1405Kangavar').valid, true);
});

test('login rate limiter locks after 5 consecutive failures and resets after expiry', () => {
  let state = undefined;
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) {
    state = nextFailedRateLimitState(state, t0 + i * 1000);
    assert.equal(checkLoginRateLimit(state, t0 + i * 1000).allowed, true);
  }
  state = nextFailedRateLimitState(state, t0 + 5000);
  const blocked = checkLoginRateLimit(state, t0 + 6000);
  assert.equal(blocked.allowed, false);
  if (!blocked.allowed) {
    assert.ok(blocked.retryAfterSeconds > 800);
  }
  assert.equal(checkLoginRateLimit(state, t0 + 5000 + 15 * 60 * 1000 + 1).allowed, true);
});

test('constantTimeEqualText matches identical strings only', () => {
  assert.equal(constantTimeEqualText('secret-1', 'secret-1'), true);
  assert.equal(constantTimeEqualText('secret-1', 'secret-2'), false);
  assert.equal(constantTimeEqualText('secret-1', 'secret-10'), false);
});

function solvePromptExpression(promptText: string): string {
  const clean = normalizeChallengeDigits(promptText).replace(/[^\d+\-−×*]/g, '');
  const match = clean.match(/^(\d+)([+\-−×*])(\d+)$/);
  assert.ok(match, `Could not parse math prompt: ${promptText}`);
  const a = Number(match[1]);
  const op = match[2];
  const b = Number(match[3]);
  if (op === '+') return String(a + b);
  if (op === '-' || op === '−') return String(a - b);
  return String(a * b);
}

test('createBotChallenge and verifyBotChallenge enforce human answer, timing, honeypot, IP, and replay defense', async () => {
  const secret = 'bot-challenge-hmac-secret-key-2026';
  const t0 = 2_000_000;
  const challenge = await createBotChallenge(secret, '203.0.113.10', 300, t0);
  const answer = solvePromptExpression(challenge.promptText);

  // Convert answer to Persian digits to ensure Persian numeral input works
  const persianAnswer = answer.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

  // Honeypot triggered -> immediate bot detection
  const honeyResult = await verifyBotChallenge({
    challengeToken: challenge.challengeToken,
    captchaAnswer: persianAnswer,
    honeypot: 'http://spam-bot.example',
    secret,
    clientIp: '203.0.113.10',
    nowMs: t0 + 3000,
  });
  assert.equal(honeyResult.ok, false);
  if (!honeyResult.ok) {
    assert.equal(honeyResult.botSuspected, true);
    assert.equal(honeyResult.reason, 'honeypot_trap');
  }

  // Fast automated submission (< 1200ms) -> bot suspected
  const fastResult = await verifyBotChallenge({
    challengeToken: challenge.challengeToken,
    captchaAnswer: persianAnswer,
    secret,
    clientIp: '203.0.113.10',
    nowMs: t0 + 300,
  });
  assert.equal(fastResult.ok, false);
  if (!fastResult.ok) {
    assert.equal(fastResult.botSuspected, true);
    assert.equal(fastResult.reason, 'fast_bot_submission');
  }

  // IP mismatch -> bot suspected
  const ipMismatch = await verifyBotChallenge({
    challengeToken: challenge.challengeToken,
    captchaAnswer: persianAnswer,
    secret,
    clientIp: '198.51.100.99',
    nowMs: t0 + 3000,
  });
  assert.equal(ipMismatch.ok, false);
  if (!ipMismatch.ok) {
    assert.equal(ipMismatch.botSuspected, true);
    assert.equal(ipMismatch.reason, 'ip_mismatch_challenge');
  }

  // Wrong answer -> failed without bot flag
  const wrongAns = await verifyBotChallenge({
    challengeToken: challenge.challengeToken,
    captchaAnswer: '9999',
    secret,
    clientIp: '203.0.113.10',
    nowMs: t0 + 3000,
  });
  assert.equal(wrongAns.ok, false);
  if (!wrongAns.ok) {
    assert.equal(wrongAns.botSuspected, false);
    assert.equal(wrongAns.reason, 'wrong_captcha');
  }

  // Valid human solve
  const valid = await verifyBotChallenge({
    challengeToken: challenge.challengeToken,
    captchaAnswer: persianAnswer,
    secret,
    clientIp: '203.0.113.10',
    nowMs: t0 + 3000,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    // Replaying same nonce must fail
    const replayed = await verifyBotChallenge({
      challengeToken: challenge.challengeToken,
      captchaAnswer: persianAnswer,
      secret,
      clientIp: '203.0.113.10',
      usedNonces: [valid.nonce],
      nowMs: t0 + 4000,
    });
    assert.equal(replayed.ok, false);
    if (!replayed.ok) {
      assert.equal(replayed.reason, 'replayed_challenge');
    }
  }
});

test('recordUnauthorizedSecurityEvent locks attacker IP and logs Chief incident reports', () => {
  const rateLimits: Record<string, RateLimitState> = {};
  const ipBlocks: Record<string, IpLockRecord> = {};
  const incidents: SecurityIncidentRecord[] = [];
  const t0 = 5_000_000;

  for (let i = 1; i <= 2; i++) {
    const res = recordUnauthorizedSecurityEvent({
      ip: '192.0.2.77',
      userAgent: 'TestAgent/1.0',
      type: 'unauthorized_login',
      detail: `تلاش ناموفق ${i}`,
      maxFailedAttempts: 3,
      ipBanMinutes: 30,
      rateLimits,
      ipBlocks,
      incidents,
      nowMs: t0 + i * 1000,
    });
    assert.equal(res.lockedNow, false);
    assert.equal(isIpLocked(ipBlocks, '192.0.2.77', t0 + i * 1000).locked, false);
  }

  const lockedEvt = recordUnauthorizedSecurityEvent({
    ip: '192.0.2.77',
    userAgent: 'TestAgent/1.0',
    type: 'unauthorized_login',
    detail: 'تلاش ناموفق ۳',
    maxFailedAttempts: 3,
    ipBanMinutes: 30,
    rateLimits,
    ipBlocks,
    incidents,
    nowMs: t0 + 3000,
  });

  assert.equal(lockedEvt.lockedNow, true);
  assert.equal(lockedEvt.incident.severity, 'critical');
  assert.equal(lockedEvt.incident.status, 'unread');
  assert.equal(incidents.length, 3);
  assert.equal(listActiveIpLocks(ipBlocks, t0 + 4000).length, 1);

  const lockState = isIpLocked(ipBlocks, '192.0.2.77', t0 + 4000);
  assert.equal(lockState.locked, true);

  // Unlock after 30 minutes
  assert.equal(isIpLocked(ipBlocks, '192.0.2.77', t0 + 3000 + 30 * 60 * 1000 + 1).locked, false);
});

