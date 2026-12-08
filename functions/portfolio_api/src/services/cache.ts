import type { Request } from 'express';
import { Cache } from '@zcatalyst/cache';
import { initCatalystApp } from '../utils/catalystApp';

export interface CacheDriver {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlHours?: number): Promise<void>;
  invalidate(keys?: string[]): Promise<void>;
}

const PUBLIC_CACHE_KEYS = [
  'portfolio:bootstrap',
  'portfolio:profile',
  'portfolio:skills',
  'portfolio:projects',
  'portfolio:education',
  'portfolio:certifications',
  'portfolio:experience',
  'portfolio:resumes',
  'portfolio:testimonials',
  'portfolio:settings',
];

export class CatalystCacheDriver implements CacheDriver {
  private readonly req: Request;

  constructor(req: Request) {
    this.req = req;
  }

  private async getSegment() {
    const app = await initCatalystApp(this.req, 'admin');
    return new Cache(app).segment();
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const seg = await this.getSegment();
      const raw = await seg.getValue(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set(key: string, value: unknown, ttlHours = 1): Promise<void> {
    try {
      const seg = await this.getSegment();
      await seg.put(key, JSON.stringify(value), ttlHours);
    } catch {
      // Cache failures must never break core API responses
    }
  }

  async invalidate(keys: string[] = PUBLIC_CACHE_KEYS): Promise<void> {
    try {
      const seg = await this.getSegment();
      await Promise.allSettled(keys.map((k) => seg.delete(k)));
    } catch {
      // Cache invalidation fallback
    }
  }
}

export class NoopCacheDriver implements CacheDriver {
  async get<T>(_key: string): Promise<T | null> {
    return null;
  }
  async set(_key: string, _value: unknown, _ttlHours?: number): Promise<void> {}
  async invalidate(_keys?: string[]): Promise<void> {}
}

export { PUBLIC_CACHE_KEYS };
