import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRobotsTxt,
  buildSitemapXml,
  formatIsoDateForSitemap,
  resolveRequestOrigin,
} from './seoHelpers.ts';

test('buildRobotsTxt emits index allow rule and canonical sitemap URL', () => {
  const txt = buildRobotsTxt('https://dastgheyb-basij.pfmc.ir/');
  assert.match(txt, /User-agent: \*/);
  assert.match(txt, /Allow: \//);
  assert.match(txt, /Disallow: \/api\/admin\//);
  assert.match(txt, /Sitemap: https:\/\/dastgheyb-basij\.pfmc\.ir\/sitemap\.xml/);
});

test('buildSitemapXml builds valid XML with home URL and deduplicated news URLs', () => {
  const xml = buildSitemapXml({
    baseUrl: 'https://dastgheyb-basij.pfmc.ir',
    lastModifiedIso: '2026-12-16T07:26:13.326Z',
    newsIds: ['news-1', 'news-1', 'news-2&x'],
  });
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<loc>https:\/\/dastgheyb-basij\.pfmc\.ir\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/dastgheyb-basij\.pfmc\.ir\/\?news=news-1<\/loc>/);
  assert.match(xml, /<loc>https:\/\/dastgheyb-basij\.pfmc\.ir\/\?news=news-2%26x<\/loc>/);
  assert.match(xml, /<lastmod>2026-12-16<\/lastmod>/);
});

test('resolveRequestOrigin handles forwarded HTTPS host and localhost safely', () => {
  assert.equal(
    resolveRequestOrigin({ 'x-forwarded-host': 'dastgheyb-basij.pfmc.ir', 'x-forwarded-proto': 'https' }),
    'https://dastgheyb-basij.pfmc.ir'
  );
  assert.equal(
    resolveRequestOrigin({ host: 'localhost:3000' }),
    'http://localhost:3000'
  );
});

test('formatIsoDateForSitemap guards against epoch-0 timestamps', () => {
  const date = formatIsoDateForSitemap('1970-01-01T00:00:00.000Z');
  assert.notEqual(date, '1970-01-01');
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
});
