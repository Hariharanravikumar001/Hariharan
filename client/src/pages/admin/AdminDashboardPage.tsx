import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CalendarClock,
  Download,
  Eye,
  FileText,
  FolderKanban,
  Inbox,
  MailWarning,
} from 'lucide-react';
import { Badge, Card, ErrorBanner, LoadingSkeleton, buttonVariants } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { ActivityLogRecord, ContactMessageRecord } from '@/types/portfolio';

interface DashboardData {
  counts: {
    total_enquiries: number;
    new_enquiries: number;
    unread_enquiries: number;
    published_projects: number;
    total_projects: number;
    published_resumes: number;
    resume_downloads: number;
    total_page_views: number;
  };
  recent_activity: ActivityLogRecord[];
  pending_follow_ups: ContactMessageRecord[];
}

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    apiRequest<DashboardData>('/admin/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error || !data) return <ErrorBanner message={error || 'No data'} onRetry={load} />;

  const metrics = [
    { label: 'Total Enquiries', value: data.counts.total_enquiries, icon: Inbox },
    { label: 'Unread Enquiries', value: data.counts.unread_enquiries, icon: MailWarning },
    { label: 'Published Projects', value: data.counts.published_projects, icon: FolderKanban },
    { label: 'Published Resumes', value: data.counts.published_resumes, icon: FileText },
    { label: 'Resume Downloads', value: data.counts.resume_downloads, icon: Download },
    { label: 'Page Views', value: data.counts.total_page_views, icon: Eye },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Admin Overview
          </h1>
          <p className="text-sm text-slate-500">
            Live metrics directly from Zoho Catalyst Data Store—no simulated counters.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/resumes" className={buttonVariants({ size: 'sm' })}>
            Upload Resume
          </Link>
          <Link
            to="/admin/change-password"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Change Password
          </Link>
          <Link
            to="/admin/projects"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Manage Projects
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.label} className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">{m.label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {m.value}
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 p-3 text-[var(--accent)] dark:bg-blue-950/60">
                <Icon className="h-5 w-5" />
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
              Pending Follow-ups
            </h2>
            <Link to="/admin/inbox" className="text-xs font-medium text-[var(--accent)]">
              Open Inbox
            </Link>
          </div>
          {data.pending_follow_ups.length === 0 ? (
            <p className="text-sm text-slate-500">No scheduled follow-up reminders.</p>
          ) : (
            <div className="space-y-3">
              {data.pending_follow_ups.map((m) => (
                <div
                  key={m.reference_id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
                >
                  <div>
                    <p className="font-medium">{m.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {m.enquiry_type} · {m.reference_id}
                    </p>
                  </div>
                  <Badge variant="warning">{m.follow_up_date}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <Activity className="h-4 w-4 text-[var(--accent)]" />
              Recent Admin Activity
            </h2>
            <Link to="/admin/insights" className="text-xs font-medium text-[var(--accent)]">
              All Logs
            </Link>
          </div>
          {data.recent_activity.length === 0 ? (
            <p className="text-sm text-slate-500">No admin actions recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_activity.map((log, i) => (
                <div
                  key={log.ROWID || i}
                  className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2 text-xs last:border-none dark:border-slate-800"
                >
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{log.summary}</p>
                    <p className="text-slate-500">
                      {log.action} · {log.actor_email}
                    </p>
                  </div>
                  <span className="shrink-0 text-slate-400">{formatDate(log.occurred_at)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
