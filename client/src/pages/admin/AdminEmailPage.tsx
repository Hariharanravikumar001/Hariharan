import { useEffect, useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type {
  EmailLogRecord,
  EmailProvider,
  EmailTemplateRecord,
  SiteSettings,
} from '@/types/portfolio';

export function AdminEmailPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [templates, setTemplates] = useState<EmailTemplateRecord[]>([]);
  const [logs, setLogs] = useState<EmailLogRecord[]>([]);
  const [statusInfo, setStatusInfo] = useState<{
    selected_provider: string;
    smtp_ready?: boolean;
    catalyst_mail_ready: boolean;
    zeptomail_ready: boolean;
    note: string;
  } | null>(null);

  const [smtpForm, setSmtpForm] = useState({
    host: '',
    port: '465',
    secure: true,
    user: '',
    pass: '',
    from: '',
    has_password: false,
  });
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    Promise.all([
      apiRequest<SiteSettings>('/admin/settings'),
      apiRequest<EmailTemplateRecord[]>('/admin/email-templates'),
      apiRequest<EmailLogRecord[]>('/admin/email-logs'),
      apiRequest<typeof statusInfo>('/admin/email-status'),
      apiRequest<{
        host: string;
        port: number;
        secure: boolean;
        user: string;
        from: string;
        has_password: boolean;
      }>('/admin/email-smtp').catch(() => null),
    ])
      .then(([setRes, tplRes, logRes, stRes, smtpRes]) => {
        setSettings(setRes);
        setTemplates(tplRes);
        setLogs(logRes);
        setStatusInfo(stRes);
        if (smtpRes) {
          setSmtpForm({
            host: smtpRes.host,
            port: String(smtpRes.port || 465),
            secure: smtpRes.secure,
            user: smtpRes.user,
            pass: '',
            from: smtpRes.from,
            has_password: smtpRes.has_password,
          });
        }
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load email configuration');
      })
      .finally(() => setLoading(false));
  };

  const saveSmtpSettings = async () => {
    setSavingSmtp(true);
    try {
      await apiRequest('/admin/email-smtp', {
        method: 'PUT',
        body: JSON.stringify({
          host: smtpForm.host.trim(),
          port: Number(smtpForm.port || 465),
          secure: smtpForm.secure,
          user: smtpForm.user.trim(),
          pass: smtpForm.pass,
          from: smtpForm.from.trim(),
        }),
      });
      toast({ variant: 'success', title: 'SMTP settings saved to Data Store' });
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'SMTP save failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSavingSmtp(false);
    }
  };

  const testSmtp = async () => {
    setTestingSmtp(true);
    try {
      const res = await apiRequest<{ status: string; error_message: string; to_email: string }>(
        '/admin/email-smtp/test',
        { method: 'POST', body: JSON.stringify({}) }
      );
      if (res.status === 'sent') {
        toast({ variant: 'success', title: `Test email sent to ${res.to_email}` });
      } else {
        toast({
          variant: 'error',
          title: `SMTP status: ${res.status}`,
          description: res.error_message,
        });
      }
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'SMTP test failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTestingSmtp(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveEmailSettings = async () => {
    if (!settings) return;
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
    }
  };

  const saveTemplate = async (tpl: EmailTemplateRecord) => {
    if (!tpl.ROWID) return;
    try {
      await apiRequest(`/admin/email-templates/${tpl.ROWID}`, {
        method: 'PUT',
        body: JSON.stringify(tpl),
      });
      toast({ variant: 'success', title: `Saved template "${tpl.name}"` });
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Template save failed',
        description: err instanceof Error ? err.message : String(err),
      });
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Email Management &amp; Delivery Logs</h1>
        <p className="text-sm text-slate-500">
          Configure Catalyst Mail or ZeptoMail, customize templates, and safely retry failed sends.
        </p>
      </div>

      {statusInfo && (
        <Card
          className={
            statusInfo.smtp_ready || statusInfo.zeptomail_ready
              ? 'border-emerald-200 bg-emerald-50/60 p-4 text-sm'
              : 'border-amber-200 bg-amber-50/50 p-4 text-sm'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>Configuration Status: {statusInfo.selected_provider}</strong>
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusInfo.smtp_ready ? 'success' : 'default'}>
                SMTP: {statusInfo.smtp_ready ? 'Ready' : 'Not Configured'}
              </Badge>
              <Badge variant={statusInfo.catalyst_mail_ready ? 'success' : 'default'}>
                Catalyst Mail: {statusInfo.catalyst_mail_ready ? 'Sender Set' : 'Not Configured'}
              </Badge>
              <Badge variant={statusInfo.zeptomail_ready ? 'success' : 'default'}>
                ZeptoMail: {statusInfo.zeptomail_ready ? 'Ready' : 'Env Missing'}
              </Badge>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-600">{statusInfo.note}</p>
        </Card>
      )}

      {settings && (
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-base font-bold">Provider &amp; Sender Settings</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Email Provider"
              value={settings.email_provider}
              onChange={(e) =>
                setSettings({ ...settings, email_provider: e.target.value as EmailProvider })
              }
            >
              <option value="none">None (Log enquiries only)</option>
              <option value="smtp">SMTP (Nodemailer / Zoho / Gmail SMTP)</option>
              <option value="catalyst_mail">Zoho Catalyst Mail</option>
              <option value="zeptomail">Zoho ZeptoMail</option>
            </Select>
            <Input
              label="Sender Display Name"
              value={settings.email_sender_name}
              onChange={(e) => setSettings({ ...settings, email_sender_name: e.target.value })}
            />
            <Input
              label="Reply-To / Verified Sender Email"
              value={settings.email_reply_to}
              onChange={(e) => setSettings({ ...settings, email_reply_to: e.target.value })}
            />
          </div>
          <Button onClick={() => void saveEmailSettings()}>
            <Save className="h-4 w-4" /> Save Provider Settings
          </Button>
        </Card>
      )}

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">
              SMTP Server Settings (Live Reply, Contact &amp; OTP Mail)
            </h2>
            <p className="text-xs text-[#64748B]">
              Saving SMTP activates live email sending in Data Store. Use a Gmail App Password (`smtp.gmail.com:465`) or Zoho Mail (`smtp.zoho.in:465`).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setSmtpForm((prev) => ({
                  ...prev,
                  host: 'smtp.gmail.com',
                  port: '465',
                  secure: true,
                  user: prev.user || 'hariharanravikumar2022@gmail.com',
                  from: prev.from || 'hariharanravikumar2022@gmail.com',
                }))
              }
            >
              Gmail Preset
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setSmtpForm((prev) => ({
                  ...prev,
                  host: 'smtp.zoho.in',
                  port: '465',
                  secure: true,
                }))
              }
            >
              Zoho Mail Preset
            </Button>
            {smtpForm.has_password && <Badge variant="success">Password Stored</Badge>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            label="SMTP Host"
            placeholder="smtp.zoho.in or smtp.gmail.com"
            value={smtpForm.host}
            onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
          />
          <Input
            label="SMTP Port"
            type="number"
            value={smtpForm.port}
            onChange={(e) => {
              const p = e.target.value;
              setSmtpForm({ ...smtpForm, port: p, secure: p === '465' });
            }}
          />
          <Select
            label="Security Mode"
            value={smtpForm.secure ? 'ssl' : 'starttls'}
            onChange={(e) => setSmtpForm({ ...smtpForm, secure: e.target.value === 'ssl' })}
          >
            <option value="ssl">SSL / TLS (Port 465)</option>
            <option value="starttls">STARTTLS (Port 587)</option>
          </Select>
          <Input
            label="SMTP Username / Email"
            placeholder="hariharanravikumar2022@gmail.com"
            value={smtpForm.user}
            onChange={(e) => setSmtpForm({ ...smtpForm, user: e.target.value })}
          />
          <Input
            label={smtpForm.has_password ? 'SMTP Password / App Password (leave blank to keep)' : 'SMTP Password / App Password'}
            type="password"
            placeholder="Enter SMTP App Password"
            value={smtpForm.pass}
            onChange={(e) => setSmtpForm({ ...smtpForm, pass: e.target.value })}
          />
          <Input
            label="From Email Address"
            placeholder="Same as SMTP Username"
            value={smtpForm.from}
            onChange={(e) => setSmtpForm({ ...smtpForm, from: e.target.value })}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={savingSmtp} onClick={() => void saveSmtpSettings()}>
            <Save className="h-4 w-4" /> {savingSmtp ? 'Saving...' : 'Save SMTP Settings'}
          </Button>
          <Button type="button" variant="outline" disabled={testingSmtp} onClick={() => void testSmtp()}>
            {testingSmtp ? 'Sending Test...' : 'Send Test SMTP Email'}
          </Button>
        </div>
      </Card>

      <div className="space-y-4">
        <h2 className="font-display text-lg font-bold">Editable Email Templates</h2>
        {templates.map((tpl, idx) => (
          <Card key={tpl.template_key} className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">{tpl.name}</h3>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={tpl.is_enabled}
                  onChange={(e) => {
                    const copy = [...templates];
                    copy[idx] = { ...tpl, is_enabled: e.target.checked };
                    setTemplates(copy);
                  }}
                />
                Enabled
              </label>
            </div>
            <Input
              label="Subject"
              value={tpl.subject}
              onChange={(e) => {
                const copy = [...templates];
                copy[idx] = { ...tpl, subject: e.target.value };
                setTemplates(copy);
              }}
            />
            <Textarea
              rows={3}
              label="HTML Body"
              value={tpl.body_html}
              onChange={(e) => {
                const copy = [...templates];
                copy[idx] = { ...tpl, body_html: e.target.value };
                setTemplates(copy);
              }}
            />
            <Textarea
              rows={2}
              label="Plain Text Body"
              value={tpl.body_text}
              onChange={(e) => {
                const copy = [...templates];
                copy[idx] = { ...tpl, body_text: e.target.value };
                setTemplates(copy);
              }}
            />
            <Button size="sm" variant="outline" onClick={() => void saveTemplate(tpl)}>
              Save Template
            </Button>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold">Email Processing &amp; Error Logs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Template</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Attempts</th>
                <th className="px-4 py-3">Error / Info</th>
                <th className="px-4 py-3 text-right">Retry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.ROWID}>
                  <td className="px-4 py-3 font-mono">{log.message_ref_id}</td>
                  <td className="px-4 py-3">{log.recipient_email}</td>
                  <td className="px-4 py-3">{log.template_key}</td>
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
                  <td className="px-4 py-3">{log.attempt_count}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-slate-500">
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
      </Card>
    </div>
  );
}
