import { useEffect, useState } from 'react';
import { Activity, BarChart3, Download } from 'lucide-react';
import { Badge, Button, Card, ErrorBanner, LoadingSkeleton } from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { ActivityLogRecord } from '@/types/portfolio';

interface AnalyticsSummary {
  totals: {
    page_views: number;
    project_views: number;
    resume_downloads: number;
    contact_submissions: number;
  };
  popular_pages: Array<{ path: string; count: number }>;
  popular_projects: Array<{ slug: string; count: number }>;
  popular_resumes: Array<{ slug: string; count: number }>;
  referrers: Array<{ source: string; count: number }>;
}

export function AdminInsightsPage() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [logs, setLogs] = useState<{ items: ActivityLogRecord[]; total: number; page: number }>({
    items: [],
    total: 0,
    page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPage = (page = 1) => {
    setLoading(true);
    setErrorMsg(null);
    Promise.all([
      apiRequest<AnalyticsSummary>('/admin/analytics'),
      apiRequest<{ items: ActivityLogRecord[]; total: number; page: number }>(
        `/admin/activity-logs?page=${page}&limit=20`
      ),
    ])
      .then(([an, lg]) => {
        setAnalytics(an);
        setLogs(lg);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load analytics');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPage(1);
  }, []);

  const exportBackup = async () => {
    try {
      const snapshot = await apiRequest<Record<string, unknown>>('/admin/backup');
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hariharan-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ variant: 'success', title: 'Backup JSON exported' });
    } catch (err) {
      toast({ variant: 'error', title: 'Export failed', description: String(err) });
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (errorMsg) return <ErrorBanner message={errorMsg} onRetry={() => loadPage(1)} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Privacy-Conscious Analytics, Audit Logs &amp; Backup
          </h1>
          <p className="text-sm text-slate-500">
            Real collected traffic events (no visitor IPs), admin audit trail, and JSON backup.
          </p>
        </div>
        <Button onClick={() => void exportBackup()}>
          <Download className="h-4 w-4" /> Export JSON Backup
        </Button>
      </div>

      {analytics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Page Views', analytics.totals.page_views],
              ['Project Case Views', analytics.totals.project_views],
              ['Resume Downloads', analytics.totals.resume_downloads],
              ['Contact Submissions', analytics.totals.contact_submissions],
            ].map(([label, val]) => (
              <Card key={String(label)} className="p-5">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 font-display text-2xl font-bold">{val}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <Card className="p-5">
              <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
                <BarChart3 className="h-4 w-4 text-[var(--accent)]" /> Popular Pages
              </h2>
              <div className="space-y-2 text-xs">
                {analytics.popular_pages.map((p) => (
                  <div key={p.path} className="flex justify-between">
                    <span className="truncate font-mono">{p.path}</span>
                    <strong>{p.count}</strong>
                  </div>
                ))}
                {analytics.popular_pages.length === 0 && (
                  <p className="text-slate-500">No page views recorded yet.</p>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 font-display text-sm font-bold">Popular Projects &amp; Resumes</h2>
              <div className="space-y-2 text-xs">
                {analytics.popular_projects.map((p) => (
                  <div key={p.slug} className="flex justify-between">
                    <span>Project: {p.slug}</span>
                    <strong>{p.count}</strong>
                  </div>
                ))}
                {analytics.popular_resumes.map((r) => (
                  <div key={r.slug} className="flex justify-between">
                    <span>Resume: {r.slug}</span>
                    <strong>{r.count}</strong>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 font-display text-sm font-bold">Referrer Sources</h2>
              <div className="space-y-2 text-xs">
                {analytics.referrers.map((r) => (
                  <div key={r.source} className="flex justify-between gap-2">
                    <span className="truncate">{r.source}</span>
                    <strong>{r.count}</strong>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <Activity className="h-4 w-4 text-[var(--accent)]" /> Admin Activity Audit Trail (
            {logs.total})
          </h2>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={logs.page <= 1}
              onClick={() => loadPage(logs.page - 1)}
            >
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={logs.page * 20 >= logs.total}
              onClick={() => loadPage(logs.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.items.map((l, i) => (
                <tr key={l.ROWID || i}>
                  <td className="px-4 py-3">{formatDate(l.occurred_at)}</td>
                  <td className="px-4 py-3">{l.actor_email}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{l.action}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono">{l.entity_type}</td>
                  <td className="px-4 py-3">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
