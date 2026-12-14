import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveApiUrl,
  resolveApiUrlWithBase,
  resolveAssetUrl,
  resolveAssetUrlWithBase,
} from './runtimeConfig';

test('resolveAssetUrlWithBase keeps root-relative paths on local dev base /', () => {
  assert.equal(
    resolveAssetUrlWithBase('/assets/aistudio/screen_46800f37.jpeg', '/'),
    '/assets/aistudio/screen_46800f37.jpeg'
  );
  assert.equal(
    resolveAssetUrlWithBase('src/assets/images/hero.jpg', '/'),
    '/src/assets/images/hero.jpg'
  );
});

test('resolveAssetUrlWithBase prefixes GitHub Pages repository subpath and routes /api/media to Worker', () => {
  assert.equal(
    resolveAssetUrlWithBase('/assets/aistudio/screen_46800f37.jpeg', '/Test_basijj/'),
    '/Test_basijj/assets/aistudio/screen_46800f37.jpeg'
  );
  assert.equal(
    resolveAssetUrlWithBase('/src/assets/images/hero.jpg', '/Test_basijj'),
    '/Test_basijj/src/assets/images/hero.jpg'
  );
  assert.equal(
    resolveAssetUrlWithBase('/api/media/photo.jpg', '/Test_basijj/', 'https://worker.example.dev'),
    'https://worker.example.dev/api/media/photo.jpg'
  );
});

test('resolveAssetUrlWithBase preserves external and data URLs', () => {
  assert.equal(
    resolveAssetUrlWithBase('https://cdn.example.com/a.jpg', '/Test_basijj/'),
    'https://cdn.example.com/a.jpg'
  );
  assert.equal(
    resolveAssetUrlWithBase('data:image/png;base64,abc', '/Test_basijj/'),
    'data:image/png;base64,abc'
  );
});

test('resolveApiUrlWithBase switches between same-origin /api and Cloudflare Worker URL', () => {
  assert.equal(resolveApiUrlWithBase('/api/portal', ''), '/api/portal');
  assert.equal(
    resolveApiUrlWithBase('/api/services', 'https://basij-dastgheib-kangavar-portal.demo.workers.dev/'),
    'https://basij-dastgheib-kangavar-portal.demo.workers.dev/api/services'
  );
  assert.equal(
    resolveApiUrlWithBase('api/publications/pub-1/pdf', 'https://worker.example.com'),
    'https://worker.example.com/api/publications/pub-1/pdf'
  );
});

test('runtime defaults work safely in Node without Vite compile-time env', () => {
  assert.equal(resolveAssetUrl('/assets/emblem.jpg'), '/assets/emblem.jpg');
  assert.equal(resolveApiUrl('/api/health'), '/api/health');
});
