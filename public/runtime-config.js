/*
 * Runtime configuration for static deployments (Vercel, Netlify, ...).
 * This file is loaded by index.html BEFORE the app bundle, so the API base
 * URL can be changed on any static host without rebuilding the project.
 *
 * The GitHub Pages deployment still uses the build-time VITE_API_BASE_URL
 * env var (it takes precedence over this file).
 *
 * On localhost / 127.0.0.1 this value is ignored and the app talks to the
 * same-origin Express server (npm run dev).
 */
window.__PORTAL_RUNTIME_CONFIG__ = {
  // Cloudflare Worker origin that fronts the D1 database.
  apiBaseUrl: 'https://dast-gheyb-basij.alireza123456w6w6w.workers.dev'
};
