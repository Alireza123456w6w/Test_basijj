import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedPortalOrigin,
  matchesOriginPattern,
  parseAllowedOriginPatterns,
} from './corsLogic.ts';

describe('corsLogic', () => {
  it('matches exact origins and wildcard subdomains safely', () => {
    assert.equal(
      matchesOriginPattern('https://Test-Basijj.vercel.app/', 'https://*.vercel.app'),
      true
    );
    assert.equal(
      matchesOriginPattern('https://portal.pufferland.ir', 'https://*.pufferland.ir'),
      true
    );
    assert.equal(
      matchesOriginPattern('https://evilvercel.app', 'https://*.vercel.app'),
      false
    );
    assert.equal(
      matchesOriginPattern('http://app.vercel.app', 'https://*.vercel.app'),
      false
    );
  });

  it('allows default GitHub Pages, Vercel, localhost, and configured custom origins', () => {
    const custom = 'https://basij-kangavar.ir, https://*.pufferhost.ir';
    const patterns = parseAllowedOriginPatterns(custom);
    assert.ok(patterns.includes('https://basij-kangavar.ir'));
    assert.equal(isAllowedPortalOrigin('https://basij-kangavar.ir', custom), true);
    assert.equal(isAllowedPortalOrigin('https://panel.pufferhost.ir', custom), true);
    assert.equal(isAllowedPortalOrigin('https://my-basij-site.vercel.app', custom), true);
    assert.equal(isAllowedPortalOrigin('https://alireza123456w6w.github.io', custom), true);
    assert.equal(isAllowedPortalOrigin('https://untrusted-site.example', custom), false);
    assert.equal(
      isAllowedPortalOrigin('https://same.example.ir', '', 'https://same.example.ir'),
      true
    );
  });
});
