import { Mail } from '@zcatalyst/mail';
import type { Request } from 'express';
import nodemailer from 'nodemailer';
import { TABLES } from '../config/constants';
import { getEnvConfig } from '../config/env';
import { escapeHtml } from '../middleware/validate';
import type { EmailDeliveryStatus, EmailLogRecord, SiteSettings } from '../types';
import { initCatalystApp } from '../utils/catalystApp';
import type { DataStoreDriver } from './datastore';
import {
  findDefaultSettingsRow,
  mapContactMessage,
  mapEmailLog,
  mapEmailTemplate,
  mapSettings,
} from './mappers';

export interface EmailSendRequest {
  req?: Request;
  messageRefId: string;
  templateKey: string;
  toEmail: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  replyTo?: string;
  forceSmtpFirst?: boolean;
}

export function renderTemplate(
  template: string,
  vars: Record<string, string>,
  escapeValues = false
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = vars[key] ?? '';
    return escapeValues ? escapeHtml(val) : val;
  });
}

function formatEmailError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.message === 'string' && rec.message.trim()) return rec.message;
    try {
      return JSON.stringify(rec).slice(0, 500);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

export function isSmtpEnvConfigured(): boolean {
  const env = getEnvConfig();
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

async function resolveSmtpConfig(ds: DataStoreDriver): Promise<{
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
} | null> {
  const env = getEnvConfig();
  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    return {
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      user: env.smtpUser,
      pass: env.smtpPass,
      from: env.smtpFrom || env.smtpUser,
    };
  }
  try {
    const rows = await ds.listAll(TABLES.SITE_SETTINGS);
    const authRow = rows.find((r) => String(r.setting_key || '') === 'admin_auth');
    if (authRow) {
      const parsed = JSON.parse(String(authRow.seo_description || '{}')) as {
        smtp?: { host?: string; port?: number; secure?: boolean; user?: string; pass?: string; from?: string };
      };
      if (parsed.smtp?.host && parsed.smtp?.user && parsed.smtp?.pass) {
        const port = Number(parsed.smtp.port || 465);
        return {
          host: parsed.smtp.host,
          port,
          secure: parsed.smtp.secure ?? port === 465,
          user: parsed.smtp.user,
          pass: parsed.smtp.pass,
          from: parsed.smtp.from || parsed.smtp.user,
        };
      }
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function getEmailConfigStatus(settings?: SiteSettings) {
  const env = getEnvConfig();
  const provider = settings?.email_provider || 'none';
  const smtpReady = isSmtpEnvConfigured();
  const catalystConfigured = Boolean(env.catalystMailFrom || settings?.email_reply_to);
  const zeptoConfigured = Boolean(
    env.zeptoMailApiKey && (env.zeptoMailFrom || settings?.email_reply_to)
  );

  return {
    selected_provider: provider,
    smtp_ready: smtpReady,
    smtp_host: env.smtpHost || '',
    catalyst_mail_ready: catalystConfigured,
    zeptomail_ready: zeptoConfigured,
    sender_name: settings?.email_sender_name || 'Hariharan Portfolio',
    reply_to: settings?.email_reply_to || env.smtpFrom || env.catalystMailFrom || env.zeptoMailFrom || '',
    note: smtpReady
      ? `SMTP configured (${env.smtpHost}:${env.smtpPort}).`
      : provider === 'none'
        ? 'Enquiry logging mode active. Contact submissions and manual replies are safely saved in Zoho Catalyst Data Store.'
        : provider === 'smtp' && !smtpReady
          ? 'SMTP environment variables are not configured on this server. Select Zoho Catalyst Mail, Zoho ZeptoMail, or None (Log enquiries only).'
          : provider === 'catalyst_mail' && !catalystConfigured
            ? 'Zoho Catalyst Mail selected, but no verified sender address (CATALYST_MAIL_FROM or Reply-To) is configured.'
            : provider === 'catalyst_mail'
              ? `Zoho Catalyst Mail selected (sender: ${settings?.email_reply_to || env.catalystMailFrom}). Ensure this address is verified in Catalyst Console → Mail.`
              : provider === 'zeptomail' && !zeptoConfigured
                ? 'ZeptoMail selected, but ZEPTOMAIL_API_KEY or ZEPTOMAIL_FROM_EMAIL is missing from server environment variables.'
                : 'Configured.',
  };
}

async function sendViaSmtp(
  ds: DataStoreDriver,
  params: {
    toEmail: string;
    senderName: string;
    fromEmail: string;
    replyTo?: string;
    subject: string;
    htmlBody: string;
    textBody: string;
  }
): Promise<{ status: EmailDeliveryStatus; providerResponse: string; errorMessage: string }> {
  const smtp = await resolveSmtpConfig(ds);
  if (!smtp) {
    return {
      status: 'not_configured',
      providerResponse: '',
      errorMessage: 'SMTP requires host, user, and password (via .env or Admin Email SMTP Settings).',
    };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });
    const info = await transporter.sendMail({
      from: `"${params.senderName}" <${params.fromEmail || smtp.from || smtp.user}>`,
      to: params.toEmail,
      replyTo: params.replyTo || undefined,
      subject: params.subject,
      text: params.textBody,
      html: params.htmlBody,
    });
    return {
      status: 'sent',
      providerResponse: JSON.stringify({ messageId: info.messageId, accepted: info.accepted }),
      errorMessage: '',
    };
  } catch (err) {
    return {
      status: 'failed',
      providerResponse: '',
      errorMessage: formatEmailError(err),
    };
  }
}

export async function dispatchAndLogEmail(
  ds: DataStoreDriver,
  payload: EmailSendRequest,
  settings?: SiteSettings,
  existingLog?: EmailLogRecord
): Promise<{ status: EmailDeliveryStatus; log: EmailLogRecord; effectiveProvider: string }> {
  const env = getEnvConfig();
  const smtpConfig = await resolveSmtpConfig(ds);
  const smtpConfigured = Boolean(smtpConfig);
  const configuredProvider = settings?.email_provider || 'none';
  const effectiveProvider =
    payload.forceSmtpFirst && smtpConfigured
      ? 'smtp'
      : configuredProvider === 'none' && smtpConfigured
        ? 'smtp'
        : configuredProvider;

  const senderName = settings?.email_sender_name || 'Hariharan';
  const fromEmail =
    effectiveProvider === 'smtp'
      ? smtpConfig?.from || smtpConfig?.user || env.smtpFrom || env.smtpUser || settings?.email_reply_to || ''
      : effectiveProvider === 'zeptomail'
        ? env.zeptoMailFrom || settings?.email_reply_to || ''
        : env.catalystMailFrom || settings?.email_reply_to || '';
  const replyTo = payload.replyTo || settings?.email_reply_to || fromEmail;

  let status: EmailDeliveryStatus = 'not_configured';
  let providerResponse = '';
  let errorMessage = '';

  if (effectiveProvider === 'smtp') {
    const smtpRes = await sendViaSmtp(ds, {
      toEmail: payload.toEmail,
      senderName,
      fromEmail,
      replyTo,
      subject: payload.subject,
      htmlBody: payload.htmlBody,
      textBody: payload.textBody,
    });
    status = smtpRes.status;
    providerResponse = smtpRes.providerResponse;
    errorMessage = smtpRes.errorMessage;
  } else if (effectiveProvider === 'catalyst_mail') {
    if (!fromEmail || !payload.req) {
      status = 'not_configured';
      errorMessage = !fromEmail
        ? 'Catalyst Mail sender address (CATALYST_MAIL_FROM or Reply-To) is not configured.'
        : 'Catalyst request context unavailable for Catalyst Mail.';
    } else {
      try {
        const app = await initCatalystApp(payload.req, 'admin');
        const mail = new Mail(app);
        const res = await mail.sendMail({
          from_email: fromEmail,
          to_email: [payload.toEmail],
          ...(replyTo ? { reply_to: [replyTo] } : {}),
          display_name: senderName,
          subject: payload.subject,
          content: payload.htmlBody || payload.textBody,
          html_mode: Boolean(payload.htmlBody),
        });
        status = 'sent';
        providerResponse = JSON.stringify(res);
      } catch (err) {
        status = 'failed';
        const formatted = formatEmailError(err);
        errorMessage = /no such from_email/i.test(formatted)
          ? `Sender email "${fromEmail}" is not verified in Zoho Catalyst Console → Mail. Add & verify it there, or switch Email Provider to None / ZeptoMail.`
          : formatted;
      }
    }
  } else if (effectiveProvider === 'zeptomail') {
    if (!env.zeptoMailApiKey || !fromEmail) {
      status = 'not_configured';
      errorMessage =
        'ZeptoMail requires ZEPTOMAIL_API_KEY and ZEPTOMAIL_FROM_EMAIL server environment variables.';
    } else {
      try {
        const resp = await fetch(env.zeptoMailUrl, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: env.zeptoMailApiKey.startsWith('Zoho-enczapikey')
              ? env.zeptoMailApiKey
              : `Zoho-enczapikey ${env.zeptoMailApiKey}`,
          },
          body: JSON.stringify({
            from: { address: fromEmail, name: senderName },
            to: [{ email_address: { address: payload.toEmail } }],
            reply_to: replyTo ? [{ address: replyTo }] : undefined,
            subject: payload.subject,
            htmlbody: payload.htmlBody,
            textbody: payload.textBody,
          }),
        });
        const rawText = await resp.text();
        if (resp.ok) {
          status = 'sent';
          providerResponse = rawText.slice(0, 4000);
        } else {
          status = 'failed';
          errorMessage = `ZeptoMail HTTP ${resp.status}: ${rawText.slice(0, 500)}`;
        }
      } catch (err) {
        status = 'failed';
        errorMessage = err instanceof Error ? err.message : String(err);
      }
    }
  } else {
    status = 'not_configured';
    errorMessage =
      'No active email provider configured yet. Verify a sender in Zoho Catalyst Console → Mail and select Zoho Catalyst Mail, or configure Zoho ZeptoMail.';
  }

  const now = new Date().toISOString();

  if (existingLog?.ROWID) {
    const updatedRow = await ds.update(TABLES.EMAIL_LOGS, existingLog.ROWID, {
      provider: effectiveProvider,
      status,
      provider_response: providerResponse,
      error_message: errorMessage,
      attempt_count: (existingLog.attempt_count || 1) + 1,
      sent_at: now,
    });
    return { status, log: mapEmailLog(updatedRow), effectiveProvider };
  }

  const inserted = await ds.insert(TABLES.EMAIL_LOGS, {
    message_ref_id: payload.messageRefId,
    template_key: payload.templateKey,
    recipient_email: payload.toEmail,
    subject: payload.subject,
    body_snapshot: payload.htmlBody || payload.textBody,
    provider: effectiveProvider,
    status,
    provider_response: providerResponse,
    error_message: errorMessage,
    attempt_count: 1,
    sent_at: now,
  });

  return { status, log: mapEmailLog(inserted), effectiveProvider };
}

export async function processContactEmails(
  ds: DataStoreDriver,
  req: Request,
  messageRowId: string,
  vars: {
    reference_id: string;
    full_name: string;
    email: string;
    phone: string;
    company: string;
    enquiry_type: string;
    message: string;
  },
  adminEmail: string
) {
  const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
  const defaultRow = findDefaultSettingsRow(settingsRows);
  const settings = defaultRow ? mapSettings(defaultRow) : undefined;
  const templates = (await ds.listAll(TABLES.EMAIL_TEMPLATES)).map(mapEmailTemplate);

  const adminTpl = templates.find((t) => t.template_key === 'admin_notification');
  const ackTpl = templates.find((t) => t.template_key === 'visitor_acknowledgement');

  let adminStatus: EmailDeliveryStatus = 'not_configured';
  let ackStatus: EmailDeliveryStatus = 'not_configured';

  const targetAdminEmail =
    getEnvConfig().adminNotificationEmail || settings?.email_reply_to || adminEmail;

  if (adminTpl?.is_enabled !== false && targetAdminEmail) {
    const subject = renderTemplate(
      adminTpl?.subject || '[Portfolio Enquiry {{reference_id}}] {{enquiry_type}} from {{full_name}}',
      vars
    );
    const htmlBody = renderTemplate(
      adminTpl?.body_html ||
        '<p>New enquiry <strong>{{reference_id}}</strong> from {{full_name}} ({{email}}).</p><p><strong>Type:</strong> {{enquiry_type}}</p><p><strong>Company:</strong> {{company}}</p><p>{{message}}</p>',
      vars,
      true
    );
    const textBody = renderTemplate(
      adminTpl?.body_text ||
        'New enquiry {{reference_id}} from {{full_name}} ({{email}}). Type: {{enquiry_type}}. Message: {{message}}',
      vars
    );

    const res = await dispatchAndLogEmail(
      ds,
      {
        req,
        messageRefId: vars.reference_id,
        templateKey: 'admin_notification',
        toEmail: targetAdminEmail,
        subject,
        htmlBody,
        textBody,
        replyTo: vars.email,
      },
      settings
    );
    adminStatus = res.status;
  }

  if (ackTpl?.is_enabled !== false) {
    const subject = renderTemplate(
      ackTpl?.subject || 'Thank you for contacting Hariharan [Ref: {{reference_id}}]',
      vars
    );
    const htmlBody = renderTemplate(
      ackTpl?.body_html ||
        '<p>Hi {{full_name}},</p><p>Thank you for reaching out regarding <strong>{{enquiry_type}}</strong>. Your enquiry reference ID is <strong>{{reference_id}}</strong>.</p><p>I will review your message and respond promptly.</p><p>Best regards,<br/>Hariharan</p>',
      vars,
      true
    );
    const textBody = renderTemplate(
      ackTpl?.body_text ||
        'Hi {{full_name}}, Thank you for reaching out regarding {{enquiry_type}}. Reference ID: {{reference_id}}. Best regards, Hariharan',
      vars
    );

    const res = await dispatchAndLogEmail(
      ds,
      {
        req,
        messageRefId: vars.reference_id,
        templateKey: 'visitor_acknowledgement',
        toEmail: vars.email,
        subject,
        htmlBody,
        textBody,
      },
      settings
    );
    ackStatus = res.status;
  }

  await ds.update(TABLES.CONTACT_MESSAGES, messageRowId, {
    admin_email_status: adminStatus,
    ack_email_status: ackStatus,
  });

  const updated = await ds.findById(TABLES.CONTACT_MESSAGES, messageRowId);
  return {
    admin_email_status: adminStatus,
    ack_email_status: ackStatus,
    message: updated ? mapContactMessage(updated) : null,
  };
}
