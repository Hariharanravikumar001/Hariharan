import { Router } from 'express';
import { registerAdminContentRoutes, type AdminDeps } from './adminContent';
import { registerAdminOpsRoutes } from './adminOps';

export function createAdminRouter(deps: AdminDeps) {
  const router = Router();
  registerAdminContentRoutes(router, deps);
  registerAdminOpsRoutes(router, deps);
  return router;
}
