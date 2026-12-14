import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkLoginRateLimit,
  constantTimeEqualText,
  hashPassword,
  nextFailedRateLimitState,
  signAdminToken,
  validateAdminPasswordStrength,
  verifyAdminToken,
  verifyPassword,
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
