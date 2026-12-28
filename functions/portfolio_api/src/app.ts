import express, { type Request } from 'express';
import { CatalystAuthVerifier, createRequireAdmin, type AuthVerifier } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { createAdminRouter } from './routes/admin';
import { createAuthRouter } from './routes/auth';
import { createPublicRouter } from './routes/public';
import { CatalystCacheDriver, type CacheDriver } from './services/cache';
import { CatalystDataStoreDriver, type DataStoreDriver } from './services/datastore';
import { CatalystStratusDriver, type StorageDriver } from './services/storage';

export interface AppDependencies {
  authVerifier?: AuthVerifier;
  getDataStore?: (req: Request) => DataStoreDriver;
  getStorage?: (req: Request) => StorageDriver;
  getCache?: (req: Request) => CacheDriver;
}

function isAllowedCorsOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.onslate.in') ||
      host.endsWith('.onslate.com') ||
      host.endsWith('.catalystserverless.in') ||
      host.endsWith('.catalystserverless.com')
    );
  } catch {
    return false;
  }
}

export function createApp(customDeps: AppDependencies = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const host = typeof req.headers.host === 'string' ? req.headers.host : '';
    const isCatalystProxy = host.includes('catalystserverless.');
    if (!isCatalystProxy && origin && isAllowedCorsOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  const authVerifier = customDeps.authVerifier ?? new CatalystAuthVerifier();
  const getDataStore = customDeps.getDataStore ?? ((req: Request) => new CatalystDataStoreDriver(req));
  const getStorage = customDeps.getStorage ?? ((req: Request) => new CatalystStratusDriver(req));
  const getCache = customDeps.getCache ?? ((req: Request) => new CatalystCacheDriver(req));

  const requireAdmin = createRequireAdmin(authVerifier, getDataStore);
  const deps = { getDataStore, getStorage, getCache };

  const mountRoutes = (prefix: string) => {
    app.get(`${prefix}/health`, (_req, res) => {
      res.json({ success: true, status: 'ok', service: 'portfolio_api' });
    });
    app.use(`${prefix}/auth`, createAuthRouter(authVerifier, getDataStore));
    app.use(`${prefix}/portfolio`, createPublicRouter(deps));
    app.use(`${prefix}/admin`, requireAdmin, createAdminRouter(deps));
  };

  mountRoutes('/api');
  mountRoutes('/server/portfolio_api/api');

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'API route not found' },
    });
  });

  app.use(errorHandler);
  return app;
}
