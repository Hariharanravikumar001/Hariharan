import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Modal,
  Select,
  Textarea,
  buttonVariants,
} from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { API_BASE, apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import {
  ENQUIRY_TYPES,
  type ContactMessageRecord,
  type ContactStatus,
  type EmailLogRecord,
} from '@/types/portfolio';

export function AdminInboxPage() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [emailReady, setEmailReady] = useState<{ ready: boolean; note: string }>({
    ready: false,
    note: '',
  });
  const [selected, setSelected] = useState<ContactMessageRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyForm, setReplyForm] = useState({ subject: '', body: '' });
  const [replying, setReplying] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessageRecord | null>(null);
  const autoMarkedRef = useRef<Set<string>>(new Set());

  const notifyInboxUpdated = () => {
    window.dispatchEvent(new CustomEvent('portfolio:inbox-updated'));
  };

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    const params = new URLSearchParams();
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (typeFilter !== 'All') params.set('enquiry_type', typeFilter);
    if (search.trim()) params.set('search', search.trim());
    params.set('archived', String(archived));

    Promise.all([
      apiRequest<ContactMessageRecord[]>(`/admin/messages?${params.toString()}`),
      apiRequest<EmailLogRecord[]>('/admin/email-logs').catch(() => [] as EmailLogRecord[]),
      apiRequest<{
        selected_provider: string;
        smtp_ready?: boolean;
        catalyst_mail_ready?: boolean;
        zeptomail_ready?: boolean;
        note: string;
      }>('/admin/email-status').catch(() => null),
    ])
      .then(([list, logs, statusRes]) => {
        setMessages(list);
        setEmailLogs(logs);
        if (statusRes) {
          const isReady = Boolean(
            statusRes.smtp_ready ||
              statusRes.zeptomail_ready ||
              (statusRes.selected_provider === 'catalyst_mail' && statusRes.catalyst_mail_ready)
          );
          setEmailReady({ ready: isReady, note: statusRes.note });
        }
        setSelected((prev) => {
          if (prev) {
            return list.find((m) => m.ROWID === prev.ROWID) || list[0] || null;
          }
          return list[0] || null;
        });
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load contact inbox');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [statusFilter, typeFilter, archived, search]);

  const updateMsg = async (
    msg: ContactMessageRecord,
    patch: Record<string, unknown>,
    successTitle?: string
  ) => {
    if (!msg.ROWID) return;
    try {
      const updated = await apiRequest<ContactMessageRecord>(`/admin/messages/${msg.ROWID}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setSelected(updated);
      setMessages((prev) => prev.map((item) => (item.ROWID === updated.ROWID ? updated : item)));
      notifyInboxUpdated();
      if (successTitle) {
        toast({ variant: 'success', title: successTitle });
      }
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  useEffect(() => {
    if (!selected?.ROWID || selected.is_read) return;
    if (autoMarkedRef.current.has(selected.ROWID)) return;
    autoMarkedRef.current.add(selected.ROWID);
    void updateMsg(selected, { is_read: true });
  }, [selected?.ROWID, selected?.is_read]);

  const submitReply = async (logOnly: boolean) => {
    if (!selected?.ROWID) return;
    if (!replyForm.subject.trim() || !replyForm.body.trim()) {
      toast({ variant: 'error', title: 'Subject and reply body are required.' });
      return;
    }
    setReplying(true);
    try {
      const res = await apiRequest<{
        status: string;
        effectiveProvider?: string;
        log?: { error_message?: string } | null;
      }>(`/admin/messages/${selected.ROWID}/reply`, {
        method: 'POST',
        body: JSON.stringify({
          subject: replyForm.subject.trim(),
          body: replyForm.body.trim(),
          log_only: logOnly,
        }),
      });
      setReplyOpen(false);
      if (logOnly) {
        toast({
          variant: 'success',
          title: 'Reply recorded & marked Replied',
          description: `Saved reply note on ${selected.reference_id}.`,
        });
      } else {
        toast({
          variant: res.status === 'sent' ? 'success' : res.status === 'failed' ? 'error' : 'info',
          title:
            res.status === 'sent'
              ? 'Email reply sent'
              : res.status === 'failed'
                ? 'Email delivery failed'
                : 'Email provider not configured',
          description:
            res.status === 'sent'
              ? `Reply dispatched to ${selected.email} and marked Replied.`
              : res.log?.error_message ||
                'Configure an email provider in Email & Logs or use "Open in Email App" / "Log Reply & Mark Replied".',
        });
      }
      load();
      notifyInboxUpdated();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Reply failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setReplying(false);
    }
  };

  const selectedLogs = selected
    ? emailLogs.filter((l) => l.message_ref_id === selected.reference_id)
    : [];

  const mailtoUrl = selected
    ? `mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(
        replyForm.subject || `Re: ${selected.enquiry_type} [${selected.reference_id}]`
      )}&body=${encodeURIComponent(replyForm.body || '')}`
    : '#';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B4D]">Contact Inbox</h1>
          <p className="text-sm text-[#64748B]">
            Triage enquiries, record private notes, set follow-up dates, export CSV, and reply.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={archived ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setArchived((a) => !a)}
          >
            <Archive className="h-4 w-4" /> {archived ? 'Showing Archived' : 'View Archive'}
          </Button>
          <a
            href={`${API_BASE}/admin/messages/export.csv`}
            download="portfolio-enquiries.csv"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            <Download className="h-4 w-4" /> Export CSV
          </a>
        </div>
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} onRetry={load} />}

      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, ref ID..."
            aria-label="Search enquiries"
            className="min-h-[42px] w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-sm text-[#172B4D]"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {(['New', 'In Progress', 'Replied', 'Closed'] as const).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="All">All Enquiry Types</option>
          {ENQUIRY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : messages.length === 0 ? (
        <EmptyState
          title="No enquiries match filters"
          description="New contact submissions appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {messages.map((m) => (
              <button
                key={m.reference_id}
                type="button"
                onClick={() => {
                  setSelected(m);
                  if (!m.is_read) void updateMsg(m, { is_read: true });
                }}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  selected?.ROWID === m.ROWID
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-[#E5E7EB] bg-white hover:bg-[#F5F7FA]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#64748B]">{m.reference_id}</span>
                  <div className="flex items-center gap-1.5">
                    {!m.is_read && <span className="h-2 w-2 rounded-full bg-[#2563EB]" />}
                    <Badge variant={m.status === 'New' ? 'accent' : m.status === 'Replied' ? 'success' : 'default'}>
                      {m.status}
                    </Badge>
                  </div>
                </div>
                <p className="mt-1 font-display text-sm font-bold text-[#172B4D]">{m.full_name}</p>
                <p className="truncate text-xs text-[#64748B]">
                  {m.enquiry_type} · {m.email} · {formatDate(m.submitted_at)}
                </p>
              </button>
            ))}
          </div>

          <div className="min-w-0 lg:col-span-7">
            {selected ? (
              <Card className="space-y-5 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent">{selected.enquiry_type}</Badge>
                      <span className="font-mono text-xs text-[#64748B]">
                        {selected.reference_id}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-xl font-bold text-[#172B4D]">
                      {selected.full_name}
                    </h2>
                    <p className="break-all text-xs text-[#64748B]">
                      {selected.email} {selected.phone ? `· ${selected.phone}` : ''}{' '}
                      {selected.company ? `· ${selected.company}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label="Toggle star"
                      onClick={() => void updateMsg(selected, { is_starred: !selected.is_starred })}
                    >
                      <Star
                        className={`h-4 w-4 ${selected.is_starred ? 'fill-amber-400 text-amber-500' : ''}`}
                      />
                    </Button>
                    {selected.status !== 'Replied' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void updateMsg(
                            selected,
                            { status: 'Replied', is_read: true },
                            'Marked as Replied'
                          )
                        }
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Mark as Replied
                      </Button>
                    ) : (
                      <Badge variant="success" className="self-center px-2.5 py-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Replied
                      </Badge>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        setReplyForm({
                          subject: `Re: ${selected.enquiry_type} [${selected.reference_id}]`,
                          body: `Hi ${selected.full_name},\n\nThank you for reaching out.\n\nBest regards,\nHariharan`,
                        });
                        setReplyOpen(true);
                      }}
                    >
                      <Mail className="h-4 w-4" /> Reply
                    </Button>
                  </div>
                </div>

                <div className="whitespace-pre-wrap rounded-xl border border-[#E5E7EB] bg-[#F5F7FA] p-4 text-sm leading-relaxed text-[#172B4D]">
                  {selected.message}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Select
                    label="Status"
                    value={selected.status}
                    onChange={(e) =>
                      void updateMsg(
                        selected,
                        { status: e.target.value as ContactStatus },
                        `Status updated to ${e.target.value}`
                      )
                    }
                  >
                    {(['New', 'In Progress', 'Replied', 'Closed'] as const).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="date"
                    label="Follow-up Date"
                    value={selected.follow_up_date || ''}
                    onChange={(e) =>
                      void updateMsg(selected, { follow_up_date: e.target.value }, 'Follow-up updated')
                    }
                  />
                </div>

                <Textarea
                  rows={4}
                  label="Private Internal Notes & Reply Log"
                  value={selected.private_notes || ''}
                  onChange={(e) => setSelected({ ...selected, private_notes: e.target.value })}
                />

                <div className="flex flex-wrap justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={savingNotes}
                    onClick={async () => {
                      setSavingNotes(true);
                      await updateMsg(
                        selected,
                        { private_notes: selected.private_notes || '' },
                        'Notes saved'
                      );
                      setSavingNotes(false);
                    }}
                  >
                    {savingNotes ? 'Saving...' : 'Save Notes'}
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void updateMsg(
                          selected,
                          { is_archived: !selected.is_archived },
                          selected.is_archived ? 'Restored from archive' : 'Archived'
                        )
                      }
                    >
                      {selected.is_archived ? 'Unarchive' : 'Archive'}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setDeleteTarget(selected)}>
                      <Trash2 className="h-4 w-4" /> Delete
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#E5E7EB] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>
                      Admin Notification: <strong>{selected.admin_email_status}</strong> · Visitor Ack:{' '}
                      <strong>{selected.ack_email_status}</strong>
                    </span>
                    <Link to="/admin/email" className="font-medium text-[#2563EB] hover:underline">
                      Email &amp; Logs Settings →
                    </Link>
                  </div>

                  {selectedLogs.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        Email Attempts ({selectedLogs.length})
                      </p>
                      {selectedLogs.slice(0, 4).map((l) => (
                        <div
                          key={l.ROWID}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-medium text-[#172B4D]">{l.template_key}</span>{' '}
                            <span className="text-[#64748B]">({l.provider})</span>
                            {l.error_message && (
                              <p className="truncate text-rose-700">{l.error_message}</p>
                            )}
                          </div>
                          <Badge
                            variant={
                              l.status === 'sent'
                                ? 'success'
                                : l.status === 'failed'
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {l.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            ) : (
              <Card className="p-8 text-center text-sm text-[#64748B]">
                Select an enquiry on the left to view details, notes, and reply actions.
              </Card>
            )}
          </div>
        </div>
      )}

      <Modal open={replyOpen} onClose={() => setReplyOpen(false)} title="Reply to Enquiry">
        <div className="space-y-4">
          {!emailReady.ready && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-semibold">Live Server Email Not Active</p>
              <p className="mt-1">
                {emailReady.note ||
                  'Configure Zoho Catalyst Mail or ZeptoMail in Email & Logs to send directly from Admin CMS, or use Open in Email App below.'}
              </p>
              <Link
                to="/admin/email"
                onClick={() => setReplyOpen(false)}
                className="mt-1.5 inline-block font-semibold text-[#2563EB] underline"
              >
                Open Email &amp; Logs Settings →
              </Link>
            </div>
          )}

          <Input
            required
            label="To"
            value={selected?.email || ''}
            readOnly
            className="bg-[#F5F7FA]"
          />
          <Input
            required
            label="Subject"
            value={replyForm.subject}
            onChange={(e) => setReplyForm({ ...replyForm, subject: e.target.value })}
          />
          <Textarea
            required
            rows={6}
            label="Reply Body"
            value={replyForm.body}
            onChange={(e) => setReplyForm({ ...replyForm, body: e.target.value })}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={replying}
                onClick={() => void submitReply(false)}
              >
                <Mail className="h-4 w-4" />
                {replying ? 'Sending...' : 'Send Email Reply'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={replying}
                onClick={() => void submitReply(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                Log Reply &amp; Mark Replied
              </Button>
            </div>
            <a
              href={mailtoUrl}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open in Email App
            </a>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Enquiry"
        message={`Permanently delete enquiry ${deleteTarget?.reference_id}?`}
        onConfirm={async () => {
          if (!deleteTarget?.ROWID) return;
          try {
            await apiRequest(`/admin/messages/${deleteTarget.ROWID}`, { method: 'DELETE' });
            toast({ variant: 'success', title: 'Enquiry deleted' });
            setDeleteTarget(null);
            setSelected(null);
            load();
            notifyInboxUpdated();
          } catch (err) {
            toast({
              variant: 'error',
              title: 'Delete failed',
              description: err instanceof Error ? err.message : String(err),
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
