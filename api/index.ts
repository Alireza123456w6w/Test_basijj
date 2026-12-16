import type { IncomingMessage, ServerResponse } from 'node:http';
import { createPortalApp } from '../src/server/portalApp.ts';

const app = createPortalApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url && req.url.includes('__route=')) {
    const parsed = new URL(req.url, 'http://localhost');
    const targetRoute = parsed.searchParams.get('__route');
    if (targetRoute) {
      parsed.searchParams.delete('__route');
      const remainingQuery = parsed.searchParams.toString();
      req.url = remainingQuery ? `${targetRoute}?${remainingQuery}` : targetRoute;
    }
  }
  return app(req, res);
}
