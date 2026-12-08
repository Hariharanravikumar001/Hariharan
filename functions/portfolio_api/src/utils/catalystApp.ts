import { zcAuth } from '@zcatalyst/auth';
import type { Request } from 'express';

export async function initCatalystApp(req: Request, scope: 'admin' | 'user' = 'admin') {
  return zcAuth.init(req as never, { scope });
}
