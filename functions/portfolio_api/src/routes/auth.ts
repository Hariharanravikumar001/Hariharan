import crypto from 'crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { ADMIN_ROLE_NAME } from '../config/constants';
import type { AuthVerifier } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';
import { createRateLimiter } from '../middleware/rateLimit';
import { parseWithSchema } from '../middleware/validate';
import { recordActivity } from '../services/activity';
import {
  MAX_OTP_ATTEMPTS,
  OTP_TTL_MS,
  clearSessionCookie,
  createSessionToken,
  generateSixDigitCode,
  getOrCreateAdminAuth,
  hashSecret,
  maskEmail,
  matchesAdminIdentifier,
  resolveSessionSecret,
  saveAdminAuthState,
  sendOtpEmail,
  setSessionCookie,
  verifySecret,
} from '../services/adminAuth';
import type { DataStoreDriver } from '../services/datastore';

const pinLoginSchema = z.object({
  pin: z.string().trim().regex(/^\d{6}$/, 'PIN must be exactly 6 digits'),
});

const requestOtpSchema = z.object({
  identifier: z.string().trim().min(2, 'Enter your Registered Number or Email ID').max(180),
  pin: z.string().trim().regex(/^\d{6}$/, 'PIN must be exactly 6 digits'),
});

const verifyOtpSchema = z.object({
  identifier: z.string().trim().min(2).max(180),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
});

const forgotSendSchema = z.object({
  email: z.string().trim().email('Enter a valid Email ID').max(180),
});

const forgotVerifySchema = z.object({
  email: z.string().trim().email().max(180),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
});

const forgotResetSchema = z
  .object({
    email: z.string().trim().email().max(180),
    reset_token: z.string().trim().min(16).max(200),
    new_pin: z.string().trim().regex(/^\d{6}$/, 'New password/PIN must be exactly 6 digits'),
    confirm_pin: z.string().trim().regex(/^\d{6}$/, 'Confirm password/PIN must be 6 digits'),
  })
  .refine((d) => d.new_pin === d.confirm_pin, {
    message: 'New 6-digit PIN and confirmation do not match',
    path: ['confirm_pin'],
  });

export function createAuthRouter(
  verifier: AuthVerifier,
  getDataStore?: (req: Request) => DataStoreDriver
) {
  const router = Router();
  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
    keyPrefix: 'admin-auth',
  });

  router.get('/me', async (req, res, next) => {
    try {
      const user = await verifier.getAuthenticatedUser(req, getDataStore);
      if (!user) {
        res.json({
          success: true,
          data: {
            authenticated: false,
            isAdmin: false,
            user: null,
          },
        });
        return;
      }

      res.json({
        success: true,
        data: {
          authenticated: true,
          isAdmin: user.role_name === ADMIN_ROLE_NAME,
          user,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login/pin', authLimiter, async (req, res, next) => {
    try {
      if (!getDataStore) {
        throw new ApiError(500, 'AUTH_MISCONFIGURED', 'DataStore driver unavailable');
      }
      const payload = parseWithSchema(pinLoginSchema, req.body);
      const ds = getDataStore(req);
      const { state } = await getOrCreateAdminAuth(ds);

      if (!verifySecret(payload.pin, state.pin_hash)) {
        throw new ApiError(401, 'INVALID_PIN', 'Incorrect 6-digit PIN');
      }

      const secret = await resolveSessionSecret(ds);
      const token = createSessionToken(state.email, secret);
      setSessionCookie(res, token, req);

      await recordActivity(ds, {
        actor_email: state.email,
        action: 'ADMIN_LOGIN',
        entity_type: 'AdminAuth',
        entity_id: state.registered_number,
        summary: `Admin signed in via 6-digit PIN (${state.email})`,
      });

      res.json({
        success: true,
        data: {
          authenticated: true,
          isAdmin: true,
          user: {
            user_id: 'admin-local',
            email_id: state.email,
            first_name: 'Hariharan',
            last_name: '',
            role_name: ADMIN_ROLE_NAME,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login/request-otp', authLimiter, async (req, res, next) => {
    try {
      if (!getDataStore) {
        throw new ApiError(500, 'AUTH_MISCONFIGURED', 'DataStore driver unavailable');
      }
      const payload = parseWithSchema(requestOtpSchema, req.body);
      const ds = getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      if (!matchesAdminIdentifier(state, payload.identifier) || !verifySecret(payload.pin, state.pin_hash)) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid Registered Number / Email ID or 6-digit PIN');
      }

      const otp = generateSixDigitCode();
      const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

      await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        login_otp_hash: hashSecret(otp),
        login_otp_expires_at: expiresAt,
        login_otp_attempts: 0,
      });

      const emailRes = await sendOtpEmail({
        ds,
        req,
        toEmail: state.email,
        otp,
        purpose: 'login',
      });

      const liveSent = emailRes.delivery_status === 'sent';

      res.json({
        success: true,
        data: {
          otp_sent: true,
          masked_email: maskEmail(state.email),
          delivery_status: emailRes.delivery_status,
          smtp_configured: emailRes.smtp_configured,
          error_message: liveSent ? '' : emailRes.error_message,
          dev_otp: emailRes.dev_otp,
          message: liveSent
            ? `6-digit OTP sent to ${maskEmail(state.email)}.`
            : emailRes.dev_otp
              ? `Local dev mode active: use the Dev OTP displayed below for ${maskEmail(state.email)}.`
              : `Live email is not active on this server yet, so the OTP could not be emailed to ${maskEmail(state.email)}. Configure Gmail SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) in Zoho Catalyst Console → Functions → portfolio_api → Environment Variables.`,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login/verify-otp', authLimiter, async (req, res, next) => {
    try {
      if (!getDataStore) {
        throw new ApiError(500, 'AUTH_MISCONFIGURED', 'DataStore driver unavailable');
      }
      const payload = parseWithSchema(verifyOtpSchema, req.body);
      const ds = getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      if (!matchesAdminIdentifier(state, payload.identifier)) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid Registered Number / Email ID');
      }
      if (!state.login_otp_hash || !state.login_otp_expires_at) {
        throw new ApiError(400, 'OTP_NOT_REQUESTED', 'Please request a 6-digit OTP first.');
      }
      if (state.login_otp_attempts >= MAX_OTP_ATTEMPTS) {
        throw new ApiError(429, 'OTP_LOCKED', 'Too many invalid OTP attempts. Please request a new OTP.');
      }
      if (Date.now() > new Date(state.login_otp_expires_at).getTime()) {
        throw new ApiError(401, 'OTP_EXPIRED', 'This 6-digit OTP has expired. Please request a new one.');
      }

      if (!verifySecret(payload.otp, state.login_otp_hash)) {
        await saveAdminAuthState(ds, String(row.ROWID), {
          ...state,
          login_otp_attempts: state.login_otp_attempts + 1,
        });
        throw new ApiError(401, 'INVALID_OTP', 'Incorrect 6-digit OTP.');
      }

      await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        login_otp_hash: '',
        login_otp_expires_at: '',
        login_otp_attempts: 0,
      });

      const secret = await resolveSessionSecret(ds);
      const token = createSessionToken(state.email, secret);
      setSessionCookie(res, token, req);

      await recordActivity(ds, {
        actor_email: state.email,
        action: 'ADMIN_LOGIN',
        entity_type: 'AdminAuth',
        entity_id: state.registered_number,
        summary: `Admin signed in via 6-digit PIN + SMTP OTP (${state.email})`,
      });

      res.json({
        success: true,
        data: {
          authenticated: true,
          isAdmin: true,
          user: {
            user_id: 'admin-local',
            email_id: state.email,
            first_name: 'Hariharan',
            last_name: '',
            role_name: ADMIN_ROLE_NAME,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (req, res) => {
    clearSessionCookie(res, req);
    res.json({ success: true });
  });

  // --- Forgot Password / PIN & Email Reset Flow ---
  router.post('/forgot-pin/send-otp', authLimiter, async (req, res, next) => {
    try {
      if (!getDataStore) {
        throw new ApiError(500, 'AUTH_MISCONFIGURED', 'DataStore driver unavailable');
      }
      const payload = parseWithSchema(forgotSendSchema, req.body);
      const ds = getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      if (payload.email.trim().toLowerCase() !== state.email.trim().toLowerCase()) {
        throw new ApiError(
          404,
          'EMAIL_NOT_FOUND',
          'Email ID does not match the registered administrator email.'
        );
      }

      const otp = generateSixDigitCode();
      const targetEmail = state.email;
      const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

      await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        reset_otp_hash: hashSecret(otp),
        reset_otp_expires_at: expiresAt,
        reset_otp_attempts: 0,
        reset_token_hash: '',
        reset_token_expires_at: '',
      });

      const emailRes = await sendOtpEmail({
        ds,
        req,
        toEmail: targetEmail,
        otp,
        purpose: 'reset',
      });

      const liveSent = emailRes.delivery_status === 'sent';

      res.json({
        success: true,
        data: {
          otp_sent: true,
          masked_email: maskEmail(targetEmail),
          delivery_status: emailRes.delivery_status,
          smtp_configured: emailRes.smtp_configured,
          error_message: liveSent ? '' : emailRes.error_message,
          dev_otp: emailRes.dev_otp,
          message: liveSent
            ? `Reset OTP sent to ${maskEmail(targetEmail)}.`
            : emailRes.dev_otp
              ? `Local dev mode active: use the Dev OTP displayed below for ${maskEmail(targetEmail)}.`
              : `Live email is not active on this server yet, so the Reset OTP could not be emailed to ${maskEmail(targetEmail)}. Add Gmail SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) in Zoho Catalyst Console → Functions → portfolio_api → Environment Variables, or sign in with your current 6-digit PIN and update it under Change Password.`,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/forgot-pin/verify-otp', authLimiter, async (req, res, next) => {
    try {
      if (!getDataStore) {
        throw new ApiError(500, 'AUTH_MISCONFIGURED', 'DataStore driver unavailable');
      }
      const payload = parseWithSchema(forgotVerifySchema, req.body);
      const ds = getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      if (payload.email.trim().toLowerCase() !== state.email.trim().toLowerCase()) {
        throw new ApiError(400, 'EMAIL_MISMATCH', 'Email ID verification mismatch.');
      }
      if (!state.reset_otp_hash || !state.reset_otp_expires_at) {
        throw new ApiError(400, 'OTP_NOT_REQUESTED', 'Request a reset OTP first.');
      }
      if (state.reset_otp_attempts >= MAX_OTP_ATTEMPTS) {
        throw new ApiError(429, 'OTP_LOCKED', 'Too many failed attempts. Request a new reset OTP.');
      }
      if (Date.now() > new Date(state.reset_otp_expires_at).getTime()) {
        throw new ApiError(401, 'OTP_EXPIRED', 'Reset OTP has expired. Request a new one.');
      }
      if (!verifySecret(payload.otp, state.reset_otp_hash)) {
        await saveAdminAuthState(ds, String(row.ROWID), {
          ...state,
          reset_otp_attempts: state.reset_otp_attempts + 1,
        });
        throw new ApiError(401, 'INVALID_OTP', 'Incorrect 6-digit email OTP.');
      }

      const resetToken = crypto.randomBytes(24).toString('hex');
      const tokenExpiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

      await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        reset_otp_hash: '',
        reset_otp_expires_at: '',
        reset_otp_attempts: 0,
        reset_token_hash: hashSecret(resetToken),
        reset_token_expires_at: tokenExpiresAt,
      });

      res.json({
        success: true,
        data: {
          verified: true,
          reset_token: resetToken,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/forgot-pin/reset', authLimiter, async (req, res, next) => {
    try {
      if (!getDataStore) {
        throw new ApiError(500, 'AUTH_MISCONFIGURED', 'DataStore driver unavailable');
      }
      const payload = parseWithSchema(forgotResetSchema, req.body);
      const ds = getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      if (payload.email.trim().toLowerCase() !== state.email.trim().toLowerCase()) {
        throw new ApiError(400, 'EMAIL_MISMATCH', 'Email ID does not match.');
      }
      if (!state.reset_token_hash || !state.reset_token_expires_at) {
        throw new ApiError(400, 'RESET_SESSION_INVALID', 'Verify your email OTP first.');
      }
      if (Date.now() > new Date(state.reset_token_expires_at).getTime()) {
        throw new ApiError(401, 'RESET_TOKEN_EXPIRED', 'Reset session expired. Please verify OTP again.');
      }
      if (!verifySecret(payload.reset_token, state.reset_token_hash)) {
        throw new ApiError(401, 'INVALID_RESET_TOKEN', 'Invalid reset token.');
      }

      await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        pin_hash: hashSecret(payload.new_pin),
        reset_token_hash: '',
        reset_token_expires_at: '',
      });

      await recordActivity(ds, {
        actor_email: state.email,
        action: 'RESET_ADMIN_PIN',
        entity_type: 'AdminAuth',
        entity_id: state.registered_number,
        summary: `Reset 6-digit Admin PIN via verified email OTP (${state.email})`,
      });

      res.json({
        success: true,
        data: {
          reset: true,
          email: state.email,
          message: 'Your 6-digit password/PIN has been updated in the database.',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
