import crypto from 'crypto';

// Runtime-only fallback secret so process-local dev works without hardcoded static keys in source
const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function getEnvConfig() {
  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT || 3001),
    catalystMailFrom: process.env.CATALYST_MAIL_FROM || '',
    zeptoMailApiKey: process.env.ZEPTOMAIL_API_KEY || '',
    zeptoMailFrom: process.env.ZEPTOMAIL_FROM_EMAIL || '',
    zeptoMailUrl: process.env.ZEPTOMAIL_API_URL || 'https://api.zeptomail.in/v1.1/email',
    adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || '',
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT || 465),
    smtpSecure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : Number(process.env.SMTP_PORT || 465) === 465,
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || '',
    adminSessionSecret: process.env.ADMIN_SESSION_SECRET || RUNTIME_SESSION_SECRET,
    adminInitialPin: process.env.ADMIN_INITIAL_PIN || '',
    adminRegisteredNumber: process.env.ADMIN_REGISTERED_NUMBER || '',
    localMemoryDev: process.env.LOCAL_MEMORY_DEV === '1',
  };
}
