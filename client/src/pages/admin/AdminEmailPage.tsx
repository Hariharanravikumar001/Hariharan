import { useEffect, useState } from 'react';
import { RefreshCw, Save, Send } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Select,
} from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { EmailLogRecord, EmailProvider, SiteSettings } from '@/types/portfolio';

const DEFAULT_EMAIL_SETTINGS: SiteSettings = {
  setting_key: 'default',
  theme_mode: 'light',
  accent_color: '#2563EB',
  section_order: [],
  footer_text: '',
  seo_title: '',
  seo_description: '',
  canonical_url: '',
  og_title: '',
  og_description: '',
  og_image_key: '',
  indexing_enabled: true,
  email_sender_name: 'Hariharan Portfolio',
  email_reply_to: '',
  email_provider: 'none',
};

export function AdminEmailPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [logs, setLogs] = useState<EmailLogRecord[]>([]);
  const [statusInfo, setStatusInfo] = useState<{
    selected_provider: string;
    smtp_ready?: boolean;
    catalyst_mail_ready: boolean;
    zeptomail_ready: boolean;
    note: string;
  } | null>(null);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    Promise.all([
      apiRequest<SiteSettings>('/admin/settings'),
      apiRequest<EmailLogRecord[]>('/admin/email-logs'),
      apiRequest<typeof statusInfo>('/admin/email-status'),
    ])
      .then(([setRes, logRes, stRes]) => {
        setSettings(setRes ?? DEFAULT_EMAIL_SETTINGS);
        setLogs(logRes);
        setStatusInfo(stRes);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load email configuration');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const saveEmailSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await apiRequest('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      toast({ variant: 'success', title: 'Email provider settings saved' });
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const sendTestEmail = async () => {
    setTesting(true);
    try {
      const res = await apiRequest<{
        status: string;
        provider: string;
        error_message: string;
        to_email: string;
      }>('/admin/email-test', {
        method: 'POST',
        body: JSON.stringify({ to_email: settings?.email_reply_to || '' }),
      });
      if (res.status === 'sent') {
        toast({
          variant: 'success',
          title: `Test email sent to ${res.to_email}`,
          description: `Delivered via ${res.provider}.`,
        });
      } else {
        toast({
          variant: res.status === 'not_configured' ? 'info' : 'error',
          title: `Test email status: ${res.status}`,
          description: res.error_message || undefined,
        });
      }
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Test email failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  const retryLog = async (id: string) => {
    try {
      const res = await apiRequest<{ status: string; log?: { error_message?: string } }>(
        `/admin/email-logs/${id}/retry`,
        { method: 'POST' }
      );
      toast({
        variant: res.status === 'sent' ? 'success' : res.status === 'failed' ? 'error' : 'info',
        title: `Retry result: ${res.status}`,
        description: res.log?.error_message || undefined,
      });
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Retry failed',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (errorMsg) return <ErrorBanner message={errorMsg} onRetry={load} />;

  const isHealthy = Boolean(
    statusInfo &&
      (statusInfo.selected_provider === 'none' ||
        statusInfo.smtp_ready ||
        statusInfo.zeptomail_ready ||
        (statusInfo.selected_provider === 'catalyst_mail' && statusInfo.catalyst_mail_ready))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B4D]">
            Email Management &amp; Delivery Logs
          </h1>
          <p className="text-sm text-[#64748B]">
            Configure your email provider and inspect or retry enquiry and reply delivery logs.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {statusInfo && (
        <Card
          className={
            isHealthy
              ? 'border-[#E5E7EB] bg-[#F5F7FA] p-4 text-sm'
              : 'border-amber-200 bg-amber-50/60 p-4 text-sm'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[#172B4D]">
              Active Mode:{' '}
              {statusInfo.selected_provider === 'none'
                ? 'Enquiry Logging (Data Store)'
                : statusInfo.selected_provider === 'catalyst_mail'
                  ? 'Zoho Catalyst Mail'
                  : statusInfo.selected_provider === 'zeptomail'
                    ? 'Zoho ZeptoMail'
                    : statusInfo.selected_provider}
            </strong>
            <div className="flex flex-wrap gap-2">
              {statusInfo.smtp_ready && <Badge variant="success">Server SMTP: Ready</Badge>}
              <Badge variant={statusInfo.catalyst_mail_ready ? 'accent' : 'default'}>
                Catalyst Mail:{' '}
                {statusInfo.catalyst_mail_ready ? 'Sender Configured' : 'Not Configured'}
              </Badge>
              <Badge variant={statusInfo.zeptomail_ready ? 'success' : 'default'}>
                ZeptoMail: {statusInfo.zeptomail_ready ? 'Ready' : 'Env Missing'}
              </Badge>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-[#475569]">{statusInfo.note}</p>
        </Card>
      )}

      {settings && (
        <Card className="space-y-4 p-6">
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">
              Provider &amp; Sender Settings
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Enquiries are always stored safely in Zoho Catalyst Data Store first, regardless of
              email delivery status.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Email Provider"
              value={settings.email_provider}
              onChange={(e) =>
                setSettings({ ...settings, email_provider: e.target.value as EmailProvider })
              }
            >
              <option value="none">None (Log enquiries &amp; replies only)</option>
              <option value="catalyst_mail">Zoho Catalyst Mail (Console Verified Sender)</option>
              <option value="zeptomail">Zoho ZeptoMail</option>
              {(statusInfo?.smtp_ready || settings.email_provider === 'smtp') && (
                <option value="smtp">Server SMTP (Environment Variables)</option>
              )}
            </Select>
            <Input
              label="Sender Display Name"
              value={settings.email_sender_name}
              onChange={(e) => setSettings({ ...settings, email_sender_name: e.target.value })}
            />
            <Input
              label="Verified Sender / Reply-To Email"
              value={settings.email_reply_to}
              onChange={(e) => setSettings({ ...settings, email_reply_to: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={saving} onClick={() => void saveEmailSettings()}>
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Provider Settings'}
            </Button>
            {settings.email_provider !== 'none' && (
              <Button
                type="button"
                variant="outline"
                disabled={testing}
                onClick={() => void sendTestEmail()}
              >
                <Send className="h-4 w-4" /> {testing ? 'Sending Test...' : 'Send Test Email'}
              </Button>
            )}
          </div>

          {settings.email_provider === 'catalyst_mail' && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-[#172B4D]">
              <p className="font-semibold">Zoho Catalyst Mail Setup Checklist</p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-[#475569]">
                <li>
                  Open{' '}
                  <a
                    href="https://console.catalyst.zoho.in"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#2563EB] underline"
                  >
                    Zoho Catalyst Console
                  </a>{' '}
                  → Project <strong>Hariharan</strong> → <strong>CloudScale</strong> →{' '}
                  <strong>Notify</strong> → <strong>Mail</strong>.
                </li>
                <li>
                  Click <strong>Add Email Address</strong>, add{' '}
                  <code>{settings.email_reply_to || 'hariharanravikumar2022@gmail.com'}</code>, and
                  submit.
                </li>
                <li>
                  Click <strong>Click to confirm</strong> and enter the verification code sent to
                  that inbox.
                </li>
                <li>Return here and click <strong>Send Test Email</strong> to verify live delivery.</li>
              </ol>
            </div>
          )}
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#172B4D]">
            Email Processing &amp; Error Logs
          </h2>
          <span className="text-xs text-[#64748B]">{logs.length} record(s)</span>
        </div>

        {logs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No email logs yet"
              description="Email delivery attempts from contact enquiries and admin replies will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Error / Info</th>
                  <th className="px-4 py-3 text-right">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {logs.map((log) => (
                  <tr key={log.ROWID}>
                    <td className="px-4 py-3 font-mono text-[#172B4D]">{log.message_ref_id}</td>
                    <td className="px-4 py-3 text-[#475569]">{log.recipient_email}</td>
                    <td className="px-4 py-3 text-[#475569]">{log.template_key}</td>
                    <td className="px-4 py-3 text-[#64748B]">{log.provider}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.status === 'sent'
                            ? 'success'
                            : log.status === 'failed'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{log.attempt_count}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-[#64748B]" title={log.error_message || formatDate(log.sent_at)}>
                      {log.error_message || formatDate(log.sent_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {log.status !== 'sent' && log.ROWID && (
                        <Button variant="outline" size="sm" onClick={() => void retryLog(log.ROWID!)}>
                          <RefreshCw className="h-3 w-3" /> Retry
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
