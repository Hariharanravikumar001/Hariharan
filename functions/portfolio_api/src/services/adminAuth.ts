import crypto from 'crypto';
import type { Request, Response } from 'express';
import { ADMIN_ROLE_NAME, TABLES } from '../config/constants';
import { getEnvConfig } from '../config/env';
import type { AuthenticatedAdmin } from '../types';
import type { DataStoreDriver, RawRow } from './datastore';
import { findDefaultSettingsRow, mapSettings } from './mappers';
import { dispatchAndLogEmail, isSmtpEnvConfigured } from './email';

export const ADMIN_AUTH_SETTING_KEY = 'admin_auth';
export const SESSION_COOKIE_NAME = 'portfolio_admin_session';
const OTP_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export interface SmtpRuntimeConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface AdminAuthState {
  email: string;
  registered_number: string;
  pin_hash: string;
  session_secret?: string;
  login_otp_hash: string;
  login_otp_expires_at: string;
  login_otp_attempts: number;
  reset_otp_hash: string;
  reset_otp_expires_at: string;
  reset_otp_attempts: number;
  reset_token_hash: string;
  reset_token_expires_at: string;
  smtp?: SmtpRuntimeConfig;
  updated_at: string;
}

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(value: string, stored: string): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(value, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

export async function getOrCreateAdminAuth(ds: DataStoreDriver): Promise<{
  row: RawRow;
  state: AdminAuthState;
}> {
  const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
  const existingRow = settingsRows.find((r) => String(r.setting_key || '') === ADMIN_AUTH_SETTING_KEY);

  if (existingRow) {
    try {
      const parsed = JSON.parse(String(existingRow.seo_description || '{}')) as Partial<AdminAuthState>;
      if (parsed.email && parsed.pin_hash) {
        const state: AdminAuthState = {
          email: parsed.email,
          registered_number: parsed.registered_number || '202601',
          pin_hash: parsed.pin_hash,
          session_secret: parsed.session_secret || crypto.randomBytes(32).toString('hex'),
          login_otp_hash: parsed.login_otp_hash || '',
          login_otp_expires_at: parsed.login_otp_expires_at || '',
          login_otp_attempts: Number(parsed.login_otp_attempts || 0),
          reset_otp_hash: parsed.reset_otp_hash || '',
          reset_otp_expires_at: parsed.reset_otp_expires_at || '',
          reset_otp_attempts: Number(parsed.reset_otp_attempts || 0),
          reset_token_hash: parsed.reset_token_hash || '',
          reset_token_expires_at: parsed.reset_token_expires_at || '',
          smtp: parsed.smtp,
          updated_at: parsed.updated_at || new Date().toISOString(),
        };
        if (!parsed.session_secret && existingRow.ROWID) {
          await saveAdminAuthState(ds, String(existingRow.ROWID), state);
        }
        return { row: existingRow, state };
      }
    } catch {
      // Re-initialize below if corrupted
    }
  }

  const profileRows = await ds.listAll(TABLES.SITE_PROFILE);
  const profileEmail = profileRows[0] ? String(profileRows[0].email || '').trim() : '';
  const env = getEnvConfig();
  const initialEmail = env.adminNotificationEmail || profileEmail || 'hariharanravikumar2022@gmail.com';
  const initialPin = /^\d{6}$/.test(env.adminInitialPin) ? env.adminInitialPin : '123456';
  const initialRegNo = env.adminRegisteredNumber || '202601';

  const initialState: AdminAuthState = {
    email: initialEmail,
    registered_number: initialRegNo,
    pin_hash: hashSecret(initialPin),
    session_secret: crypto.randomBytes(32).toString('hex'),
    login_otp_hash: '',
    login_otp_expires_at: '',
    login_otp_attempts: 0,
    reset_otp_hash: '',
    reset_otp_expires_at: '',
    reset_otp_attempts: 0,
    reset_token_hash: '',
    reset_token_expires_at: '',
    updated_at: new Date().toISOString(),
  };

  const rowPayload = {
    setting_key: ADMIN_AUTH_SETTING_KEY,
    theme_mode: 'light',
    accent_color: 'blue',
    section_order_json: '[]',
    footer_text: '',
    seo_title: 'admin_auth',
    seo_description: JSON.stringify(initialState),
    canonical_url: '',
    og_title: '',
    og_description: '',
    og_image_key: '',
    indexing_enabled: false,
    email_sender_name: '',
    email_reply_to: '',
    email_provider: 'none',
  };

  const savedRow = existingRow?.ROWID
    ? await ds.update(TABLES.SITE_SETTINGS, String(existingRow.ROWID), rowPayload)
    : await ds.insert(TABLES.SITE_SETTINGS, rowPayload);

  return { row: savedRow, state: initialState };
}

export async function saveAdminAuthState(
  ds: DataStoreDriver,
  rowId: string,
  state: AdminAuthState
): Promise<AdminAuthState> {
  const next = { ...state, updated_at: new Date().toISOString() };
  await ds.update(TABLES.SITE_SETTINGS, rowId, {
    seo_description: JSON.stringify(next),
  });
  return next;
}

export function matchesAdminIdentifier(state: AdminAuthState, identifier: string): boolean {
  const norm = identifier.trim().toLowerCase();
  if (!norm) return false;
  return (
    norm === state.email.trim().toLowerCase() ||
    norm === state.registered_number.trim().toLowerCase()
  );
}

export async function sendOtpEmail(params: {
  ds: DataStoreDriver;
  req: Request;
  toEmail: string;
  otp: string;
  purpose: 'login' | 'reset';
}) {
  const settingsRows = await params.ds.listAll(TABLES.SITE_SETTINGS);
  const defaultRow = findDefaultSettingsRow(settingsRows);
  const settings = defaultRow ? mapSettings(defaultRow) : undefined;
  const env = getEnvConfig();

  const subject =
    params.purpose === 'login'
      ? `Admin Login 6-Digit OTP: ${params.otp}`
      : `Admin PIN Reset 6-Digit OTP: ${params.otp}`;

  const htmlBody =
    params.purpose === 'login'
      ? `<p>Hello,</p><p>Your 6-digit OTP to sign in to the Portfolio Admin CMS is:</p><h2 style="letter-spacing:4px;font-family:monospace;">${params.otp}</h2><p>This code expires in 10 minutes. Do not share it with anyone.</p>`
      : `<p>Hello,</p><p>Your 6-digit OTP to reset your Portfolio Admin PIN / Email is:</p><h2 style="letter-spacing:4px;font-family:monospace;">${params.otp}</h2><p>This code expires in 10 minutes. If you did not request this, ignore this email.</p>`;

  const textBody =
    params.purpose === 'login'
      ? `Your 6-digit Portfolio Admin Login OTP is: ${params.otp} (valid for 10 minutes).`
      : `Your 6-digit Portfolio Admin PIN Reset OTP is: ${params.otp} (valid for 10 minutes).`;

  const result = await dispatchAndLogEmail(
    params.ds,
    {
      req: params.req,
      messageRefId: `OTP-${Date.now()}`,
      templateKey: params.purpose === 'login' ? 'admin_login_otp' : 'admin_reset_otp',
      toEmail: params.toEmail,
      subject,
      htmlBody,
      textBody,
      forceSmtpFirst: true,
    },
    settings
  );

  // In explicit local memory dev mode only, log OTP and return dev_otp when SMTP is not configured
  const isLocalDevUnconfigured =
    env.localMemoryDev && env.nodeEnv !== 'production' && result.status !== 'sent';
  if (isLocalDevUnconfigured) {
    console.info(
      `[LOCAL_MEMORY_DEV SMTP OTP] purpose=${params.purpose} to=${params.toEmail} otp=${params.otp} status=${result.status}`
    );
  }

  return {
    delivery_status: result.status,
    smtp_configured: isSmtpEnvConfigured() || result.effectiveProvider !== 'none',
    error_message: result.log.error_message,
    dev_otp: isLocalDevUnconfigured ? params.otp : undefined,
  };
}

export async function resolveSessionSecret(ds?: DataStoreDriver): Promise<string> {
  if (process.env.ADMIN_SESSION_SECRET) {
    return process.env.ADMIN_SESSION_SECRET;
  }
  if (ds) {
    const { state } = await getOrCreateAdminAuth(ds);
    if (state.session_secret) return state.session_secret;
  }
  return getEnvConfig().adminSessionSecret;
}

export function createSessionToken(email: string, secretOverride?: string): string {
  const secret = secretOverride || getEnvConfig().adminSessionSecret;
  const payload = Buffer.from(
    JSON.stringify({
      email_id: email,
      role_name: ADMIN_ROLE_NAME,
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string, secretOverride?: string): AuthenticatedAdmin | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const secret = secretOverride || getEnvConfig().adminSessionSecret;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email_id?: string;
      role_name?: string;
      exp?: number;
    };
    if (!decoded.email_id || !decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return {
      user_id: 'admin-local',
      email_id: decoded.email_id,
      first_name: 'Hariharan',
      last_name: '',
      role_name: decoded.role_name || ADMIN_ROLE_NAME,
    };
  } catch {
    return null;
  }
}

export function extractSessionCookie(req: Request): string {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === SESSION_COOKIE_NAME) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return '';
}

function shouldUseSecureCookie(req?: Request): boolean {
  if (process.env.NODE_ENV === 'production') return true;
  if (!req) return false;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return Boolean(req.secure || proto === 'https');
}

function isCrossOriginRequest(req?: Request): boolean {
  if (!req) return false;
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const host = typeof req.headers.host === 'string' ? req.headers.host : '';
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() !== host.toLowerCase();
  } catch {
    return false;
  }
}

export function setSessionCookie(res: Response, token: string, req?: Request): void {
  const secure = shouldUseSecureCookie(req);
  const crossSite = secure && isCrossOriginRequest(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: crossSite ? 'none' : 'lax',
    secure,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response, req?: Request): void {
  const secure = shouldUseSecureCookie(req);
  const crossSite = secure && isCrossOriginRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: crossSite ? 'none' : 'lax',
    secure,
    path: '/',
  });
}

export { MAX_OTP_ATTEMPTS, OTP_TTL_MS };
