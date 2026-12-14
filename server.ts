import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  INITIAL_AUDIO_TRACKS,
  INITIAL_HERO_SLIDES,
  INITIAL_NEWS,
  INITIAL_NOTICES,
  INITIAL_PHOTO_REPORTS,
  INITIAL_PUBLICATIONS,
  INITIAL_VIDEO_REPORTS,
  SEED_SERVICE_REQUESTS,
  SERVICE_METADATA,
  filterNews,
  generateTrackingCode,
  validateServiceSubmission,
} from './src/utils/portalLogic.ts';
import type { NewsCategory, ServiceRequestRecord, ServiceSubmissionInput } from './src/utils/portalLogic.ts';
import { buildPublicationPdfBytes } from './src/utils/pdfBuilder.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'service_requests.json');

interface StoreData {
  sequence: number;
  requests: ServiceRequestRecord[];
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as StoreData;
      if (Array.isArray(parsed.requests) && typeof parsed.sequence === 'number') {
        return parsed;
      }
    }
  } catch {
    // Fall back to initial seeded state if local file cannot be parsed
  }
  return {
    sequence: 1003,
    requests: [...SEED_SERVICE_REQUESTS],
  };
}

function saveStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'basij-dastgheib-kangavar-portal' });
  });

  app.get('/api/portal', (_req, res) => {
    res.json({
      slides: INITIAL_HERO_SLIDES,
      notices: INITIAL_NOTICES,
      news: INITIAL_NEWS,
      multimedia: {
        photos: INITIAL_PHOTO_REPORTS,
        videos: INITIAL_VIDEO_REPORTS,
        audio: INITIAL_AUDIO_TRACKS,
        publications: INITIAL_PUBLICATIONS,
      },
    });
  });

  app.get('/api/news', (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const category = (typeof req.query.category === 'string' ? req.query.category : 'all') as NewsCategory;
    res.json({ items: filterNews(INITIAL_NEWS, { query, category }) });
  });

  app.get('/api/news/:id', (req, res) => {
    const article = INITIAL_NEWS.find((item) => item.id === req.params.id);
    if (!article) {
      res.status(404).json({ error: 'خبر مورد نظر یافت نشد.' });
      return;
    }
    res.json({ item: article });
  });

  app.get('/api/notices', (_req, res) => {
    res.json({ items: INITIAL_NOTICES });
  });

  app.get('/api/multimedia', (_req, res) => {
    res.json({
      photos: INITIAL_PHOTO_REPORTS,
      videos: INITIAL_VIDEO_REPORTS,
      audio: INITIAL_AUDIO_TRACKS,
      publications: INITIAL_PUBLICATIONS,
    });
  });

  app.get('/api/publications/:id/pdf', (req, res) => {
    const pub = INITIAL_PUBLICATIONS.find((item) => item.id === req.params.id);
    if (!pub) {
      res.status(404).json({ error: 'نشریه درخواستی یافت نشد.' });
      return;
    }
    const bytes = buildPublicationPdfBytes(pub);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${pub.pdfFileName}"`);
    res.send(Buffer.from(bytes));
  });

  app.post('/api/services', async (req, res) => {
    const body = (req.body ?? {}) as ServiceSubmissionInput;
    const validation = validateServiceSubmission(body);
    if (!validation.valid) {
      res.status(400).json({ error: 'اطلاعات فرم ناقص یا نامعتبر است.', errors: validation.errors });
      return;
    }

    const store = loadStore();
    const trackingCode = generateTrackingCode(store.sequence, '1405');
    store.sequence += 1;

    const meta = SERVICE_METADATA[validation.sanitized.serviceType];
    const created: ServiceRequestRecord = {
      ...validation.sanitized,
      trackingCode,
      status: 'pending',
      submittedAtJalali: '۱۴۰۵/۰۹/۲۴',
      createdAtIso: new Date().toISOString(),
      unitNote: meta.unitNote,
    };

    store.requests.unshift(created);
    saveStore(store);

    const workerUrl = process.env.CLOUDFLARE_WORKER_URL?.trim();
    if (workerUrl) {
      try {
        await fetch(`${workerUrl.replace(/\/$/, '')}/api/services`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.sanitized),
        });
      } catch {
        // Local persistence remains authoritative if optional upstream Worker sync is unavailable
      }
    }

    res.status(201).json({ item: created });
  });

  app.get('/api/services/:trackingCode', (req, res) => {
    const code = decodeURIComponent(req.params.trackingCode).trim().toUpperCase();
    const store = loadStore();
    const found = store.requests.find((item) => item.trackingCode.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: 'درخواستی با این کد رهگیری یافت نشد.' });
      return;
    }
    res.json({ item: found });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal server listening on http://localhost:${PORT}`);
  });
}

createServer();
