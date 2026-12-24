import { Logger } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

const logger = new Logger('HTTP');

/** Logs no bodies, query strings or headers, so no codes, tokens or phone numbers. */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  const started = Date.now();
  const path = req.path;
  res.setHeader('X-Request-Id', id);
  res.on('finish', () =>
    logger.log(`${id} ${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`),
  );
  next();
}
