import fs from 'fs';
import path from 'path';
import { createApp } from './app';
import { getEnvConfig } from './config/env';
import { NoopCacheDriver } from './services/cache';
import { MemoryDataStoreDriver } from './services/datastore';
import { MemoryStorageDriver } from './services/storage';

// Load local functions/portfolio_api/.env if present (never bundled or committed)
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const env = getEnvConfig();
const useMemoryDev = process.env.LOCAL_MEMORY_DEV === '1';

const app = useMemoryDev
  ? (() => {
      const ds = new MemoryDataStoreDriver();
      const storage = new MemoryStorageDriver();
      const cache = new NoopCacheDriver();
      return createApp({
        getDataStore: () => ds,
        getStorage: () => storage,
        getCache: () => cache,
      });
    })()
  : createApp();

app.listen(env.port, () => {
  console.log(
    `portfolio_api listening on http://localhost:${env.port}${useMemoryDev ? ' (in-memory dev mode)' : ''}`
  );
});
