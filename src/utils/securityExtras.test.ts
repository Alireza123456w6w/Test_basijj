import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SECURITY_SETTINGS,
  detectBotSignature,
  isPublicPathBlockedInMaintenance,
  summarizeRateLimits,
  validateSecuritySettings,
} from './portalSecurity';

describe('security controls extras', () => {
  it('validateSecuritySettings accepts full valid input', () => {
    const result = validateSecuritySettings({ botProtectionEnabled: false, maintenanceMode: true });
    assert.deepEqual(result, {
      valid: true,
      sanitized: { botProtectionEnabled: false, maintenanceMode: true },
    });
  });

  it('validateSecuritySettings merges partial input with fallback defaults', () => {
    const result = validateSecuritySettings({ maintenanceMode: true });
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.sanitized.botProtectionEnabled, DEFAULT_SECURITY_SETTINGS.botProtectionEnabled);
      assert.equal(result.sanitized.maintenanceMode, true);
    }
  });

  it('validateSecuritySettings rejects non-boolean values', () => {
    const bad = validateSecuritySettings({ botProtectionEnabled: 'yes' as unknown as boolean });
    assert.equal(bad.valid, false);
    if (!bad.valid) {
      assert.ok(bad.errors.botProtectionEnabled);
    }
    const bad2 = validateSecuritySettings({ maintenanceMode: 1 as unknown as boolean });
    assert.equal(bad2.valid, false);
  });

  it('validateSecuritySettings tolerates null or undefined input', () => {
    assert.deepEqual(validateSecuritySettings(null), {
      valid: true,
      sanitized: DEFAULT_SECURITY_SETTINGS,
    });
    assert.deepEqual(validateSecuritySettings(undefined), {
      valid: true,
      sanitized: DEFAULT_SECURITY_SETTINGS,
    });
  });

  it('detectBotSignature flags common tool user-agents and missing headers', () => {
    assert.equal(detectBotSignature(null), true);
    assert.equal(detectBotSignature(''), true);
    assert.equal(detectBotSignature('curl/8.5.0'), true);
    assert.equal(detectBotSignature('Wget/1.21'), true);
    assert.equal(detectBotSignature('python-requests/2.31.0'), true);
    assert.equal(detectBotSignature('Scrapy/2.11 (+https://scrapy.org)'), true);
    assert.equal(detectBotSignature('HeadlessChrome/120.0.0.0'), true);
  });

  it('detectBotSignature passes regular browser user-agents', () => {
    assert.equal(
      detectBotSignature(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
      ),
      false
    );
    assert.equal(
      detectBotSignature(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      ),
      false
    );
    assert.equal(
      detectBotSignature('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
      false
    );
  });

  it('summarizeRateLimits filters zero-count entries, marks locks and sorts locked-first', () => {
    const now = Date.now();
    const summary = summarizeRateLimits(
      {
        '1.1.1.1': { failedCount: 2, lockedUntilMs: 0 },
        '2.2.2.2': { failedCount: 5, lockedUntilMs: now + 60_000 },
        '3.3.3.3': { failedCount: 0, lockedUntilMs: 0 },
      },
      now
    );
    assert.equal(summary.length, 2);
    assert.equal(summary[0].ip, '2.2.2.2');
    assert.equal(summary[0].locked, true);
    assert.equal(summary[1].ip, '1.1.1.1');
    assert.equal(summary[1].locked, false);
  });

  it('isPublicPathBlockedInMaintenance blocks public APIs but keeps admin, health and portal open', () => {
    assert.equal(isPublicPathBlockedInMaintenance('/api/news'), true);
    assert.equal(isPublicPathBlockedInMaintenance('/api/services'), true);
    assert.equal(isPublicPathBlockedInMaintenance('/api/media/pic.jpg'), true);
    assert.equal(isPublicPathBlockedInMaintenance('/api/admin/login'), false);
    assert.equal(isPublicPathBlockedInMaintenance('/api/admin/security'), false);
    assert.equal(isPublicPathBlockedInMaintenance('/api/health'), false);
    assert.equal(isPublicPathBlockedInMaintenance('/api/portal'), false);
    assert.equal(isPublicPathBlockedInMaintenance('/'), false);
    assert.equal(isPublicPathBlockedInMaintenance('/assets/aistudio/screen_46800f37.jpeg'), false);
  });
});
