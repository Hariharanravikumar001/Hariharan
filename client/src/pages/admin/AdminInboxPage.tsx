import React, { useEffect, useState } from 'react';
import {
  Archive,
  Download,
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
} from '@/types/portfolio';

export function AdminInboxPage() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [selected, setSelected] = useState<ContactMessageRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyForm, setReplyForm] = useState({ subject: '', body: '' });
  const [deleteTarget, setDeleteTarget] = useState<ContactMessageRecord | null>(null);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (typeFilter !== 'All') params.set('enquiry_type', typeFilter);
    if (search.trim()) params.set('search', search.trim());
    params.set('archived', String(archived));

    apiRequest<ContactMessageRecord[]>(`/admin/messages?${params.toString()}`)
      .then((list) => {
        setMessages(list);
        if (selected) {
          const updated = list.find((m) => m.ROWID === selected.ROWID);
          if (updated) setSelected(updated);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [statusFilter, typeFilter, archived, search]);

  const updateMsg = async (msg: ContactMessageRecord, patch: Record<string, unknown>) => {
    if (!msg.ROWID) return;
    const updated = await apiRequest<ContactMessageRecord>(`/admin/messages/${msg.ROWID}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setSelected(updated);
    load();
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected?.ROWID) return;
    try {
      const res = await apiRequest<{
        status: string;
        effectiveProvider?: string;
        log?: { error_message?: string };
      }>(`/admin/messages/${selected.ROWID}/reply`, {
        method: 'POST',
        body: JSON.stringify(replyForm),
      });
      setReplyOpen(false);
      toast({
        variant: res.status === 'sent' ? 'success' : res.status === 'failed' ? 'error' : 'info',
        title:
          res.status === 'sent'
            ? 'Reply sent'
            : res.status === 'failed'
              ? 'Email reply failed'
              : 'Reply logged (not configured)',
        description:
          res.status === 'sent'
            ? `Email reply dispatched to ${selected.email}.`
            : res.log?.error_message ||
              'Configure SMTP or Catalyst Mail in Email & Logs, then retry.',
      });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Reply failed', description: String(err) });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Contact Inbox</h1>
          <p className="text-sm text-slate-500">
            Triage enquiries, record private notes, set follow-up dates, export CSV, and reply.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant={archived ? 'primary' : 'outline'} size="sm" onClick={() => setArchived((a) => !a)}>
            <Archive className="h-4 w-4" /> {archived ? 'Showing Archived' : 'View Archive'}
          </Button>
          <a
            href={`${API_BASE}/admin/messages/export.csv`}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            <Download className="h-4 w-4" /> Export CSV
          </a>
        </div>
      </div>

      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, ref ID..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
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
        <EmptyState title="No enquiries match filters" description="New contact submissions appear here." />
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
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  selected?.ROWID === m.ROWID
                    ? 'border-[var(--accent)] bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500">{m.reference_id}</span>
                  <div className="flex items-center gap-1.5">
                    {!m.is_read && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                    <Badge variant={m.status === 'New' ? 'accent' : 'default'}>{m.status}</Badge>
                  </div>
                </div>
                <p className="mt-1 font-display text-sm font-bold">{m.full_name}</p>
                <p className="text-xs text-slate-500">
                  {m.enquiry_type} · {formatDate(m.submitted_at)}
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selected ? (
              <Card className="space-y-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">{selected.enquiry_type}</Badge>
                      <span className="font-mono text-xs text-slate-500">
                        {selected.reference_id}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-xl font-bold">{selected.full_name}</h2>
                    <p className="text-xs text-slate-500">
                      {selected.email} {selected.phone ? `· ${selected.phone}` : ''}{' '}
                      {selected.company ? `· ${selected.company}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void updateMsg(selected, { is_starred: !selected.is_starred })}
                    >
                      <Star
                        className={`h-4 w-4 ${selected.is_starred ? 'fill-amber-400 text-amber-500' : ''}`}
                      />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setReplyForm({
                          subject: `Re: ${selected.enquiry_type} [${selected.reference_id}]`,
                          body: '',
                        });
                        setReplyOpen(true);
                      }}
                    >
                      <Mail className="h-4 w-4" /> Reply
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed dark:bg-slate-950">
                  {selected.message}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Select
                    label="Status"
                    value={selected.status}
                    onChange={(e) =>
                      void updateMsg(selected, { status: e.target.value as ContactStatus })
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
                    onChange={(e) => void updateMsg(selected, { follow_up_date: e.target.value })}
                  />
                </div>

                <Textarea
                  rows={3}
                  label="Private Internal Notes"
                  value={selected.private_notes || ''}
                  onChange={(e) => setSelected({ ...selected, private_notes: e.target.value })}
                />

                <div className="flex flex-wrap justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void updateMsg(selected, { private_notes: selected.private_notes })
                    }
                  >
                    Save Notes
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void updateMsg(selected, { is_archived: !selected.is_archived })
                      }
                    >
                      {selected.is_archived ? 'Unarchive' : 'Archive'}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setDeleteTarget(selected)}>
                      <Trash2 className="h-4 w-4" /> Delete
                    </Button>
                  </div>
                </div>

                <p className="text-xs text-slate-400">
                  Admin Email: {selected.admin_email_status} · Visitor Ack Email:{' '}
                  {selected.ack_email_status}
                </p>
              </Card>
            ) : (
              <Card className="p-8 text-center text-sm text-slate-500">
                Select an enquiry on the left to view details, notes, and reply actions.
              </Card>
            )}
          </div>
        </div>
      )}

      <Modal open={replyOpen} onClose={() => setReplyOpen(false)} title="Send Email Reply">
        <form onSubmit={sendReply} className="space-y-4">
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
          <Button type="submit">Send &amp; Log Reply</Button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Enquiry"
        message={`Permanently delete enquiry ${deleteTarget?.reference_id}?`}
        onConfirm={async () => {
          if (deleteTarget?.ROWID) {
            await apiRequest(`/admin/messages/${deleteTarget.ROWID}`, { method: 'DELETE' });
            setDeleteTarget(null);
            setSelected(null);
            load();
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
