import type { NextFunction, Request, Response } from 'express';
import { ApiError } from './errorHandler';

interface RateBucket {
  timestamps: number[];
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number; keyPrefix: string }) {
  const store = new Map<string, RateBucket>();

  return (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ||
      req.socket.remoteAddress ||
      'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;

    const entry = store.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => now - t < options.windowMs);

    if (entry.timestamps.length >= options.maxRequests) {
      next(
        new ApiError(
          429,
          'RATE_LIMITED',
          'Too many requests. Please wait a few minutes before trying again.'
        )
      );
      return;
    }

    entry.timestamps.push(now);
    store.set(key, entry);
    next();
  };
}
