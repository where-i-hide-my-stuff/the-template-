import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';

// Every page the website has. Add new ones here, or they are answered with 404
const pages = ['/'];

// In production the API also serves the built frontend
export function serveWebsite(app: NestExpressApplication, folder: string) {
  if (!existsSync(folder)) return;
  app.useStaticAssets(folder, {
    // Built files have a new name after each change, so browsers may keep them. index.html is always checked
    setHeaders: (res: Response, path: string) => {
      const keep = /[\\/]assets[\\/]/.test(path.slice(folder.length));
      res.setHeader('Cache-Control', keep ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || /^\/api(\/|$)/i.test(req.path) || !req.accepts('html')) return next();
    // The website shows its own "Page not found". The 404 tells search engines the same
    if (!pages.includes(req.path)) res.status(404);
    res.sendFile('index.html', { root: folder });
  });
}
