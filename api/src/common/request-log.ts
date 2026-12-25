import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

const log = new Logger('Request');

// One line per request. The same id is in the x-request-id header and in error responses
export function requestLog(req: Request & { user?: { id: number } }, res: Response, next: NextFunction) {
  const sent = req.headers['x-request-id'];
  // Only accept a harmless id from a proxy, so nobody can write fake log lines
  const id = typeof sent === 'string' && /^[\w-]{1,64}$/.test(sent) ? sent : randomUUID();
  const started = Date.now();
  res.setHeader('x-request-id', id);
  res.on('finish', () => {
    const path = req.originalUrl.split('?')[0];
    log.log(`id=${id} ${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms user=${req.user?.id ?? '-'}`);
  });
  next();
}
