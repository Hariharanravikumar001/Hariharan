import { UserManagement } from '@zcatalyst/auth';
import type { NextFunction, Request, Response } from 'express';
import { ADMIN_ROLE_NAME } from '../config/constants';
import { extractSessionCookie, resolveSessionSecret, verifySessionToken } from '../services/adminAuth';
import type { DataStoreDriver } from '../services/datastore';
import type { AuthenticatedAdmin } from '../types';
import { initCatalystApp } from '../utils/catalystApp';
import { ApiError } from './errorHandler';

export interface AuthVerifier {
  getAuthenticatedUser(
    req: Request,
    getDataStore?: (req: Request) => DataStoreDriver
  ): Promise<AuthenticatedAdmin | null>;
}

export class CatalystAuthVerifier implements AuthVerifier {
  async getAuthenticatedUser(
    req: Request,
    getDataStore?: (req: Request) => DataStoreDriver
  ): Promise<AuthenticatedAdmin | null> {
    // 1. Check signed HttpOnly PIN+OTP session cookie
    const cookieToken = extractSessionCookie(req);
    if (cookieToken) {
      const secret = await resolveSessionSecret(getDataStore ? getDataStore(req) : undefined);
      const sessionUser = verifySessionToken(cookieToken, secret);
      if (sessionUser) return sessionUser;
    }

    // 2. Fall back to Zoho Catalyst Embedded Authentication session
    try {
      const app = await initCatalystApp(req, 'user');
      const um = new UserManagement(app);
      const user = await um.getCurrentUser();
      if (!user || !user.email_id) return null;
      return {
        user_id: String(user.user_id || ''),
        email_id: String(user.email_id),
        first_name: String(user.first_name || ''),
        last_name: String(user.last_name || ''),
        role_name: String(user.role_details?.role_name || ''),
      };
    } catch {
      return null;
    }
  }
}

export interface RequestWithAdmin extends Request {
  adminUser?: AuthenticatedAdmin;
}

export function createRequireAdmin(
  verifier: AuthVerifier,
  getDataStore?: (req: Request) => DataStoreDriver
) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const user = await verifier.getAuthenticatedUser(req, getDataStore);
    if (!user) {
      next(
        new ApiError(
          401,
          'UNAUTHORIZED',
          'Authentication required. Please sign in with your 6-digit Admin PIN and OTP.'
        )
      );
      return;
    }
    if (user.role_name !== ADMIN_ROLE_NAME) {
      next(
        new ApiError(
          403,
          'FORBIDDEN',
          'Administrator privileges (App Administrator role) are required for this action.'
        )
      );
      return;
    }
    (req as RequestWithAdmin).adminUser = user;
    next();
  };
}
