import { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge, Card, EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import type { ExperienceRecord } from '@/types/portfolio';

export function ExperiencePage() {
  const [items, setItems] = useState<ExperienceRecord[]>([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    apiRequest<ExperienceRecord[]>('/portfolio/experience')
      .then(setItems)
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load experience records');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const types = ['All', 'Employment', 'Internship', 'Training', 'Academic Project', 'Personal Project'];
  const visible = items.filter((i) => filter === 'All' || i.record_type === filter);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <PageHeader
          icon={Briefcase}
          title="Experience, Training & Projects"
          subtitle="Every record clearly states its exact type—distinguishing employment, internships, training, and academic/personal engineering projects accurately."
        />

        <div className="mt-6 flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === t
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F5F7FA]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : errorMsg ? (
        <ErrorBanner message={errorMsg} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No records for this filter"
          description="Select another category or manage experience entries from the Admin CMS."
        />
      ) : (
        <div className="space-y-5">
          {visible.map((exp, idx) => (
            <Card key={exp.ROWID || idx} className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-1 rounded-xl bg-[#EFF6FF] p-2 text-[#2563EB]">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          exp.record_type === 'Employment' || exp.record_type === 'Internship'
                            ? 'success'
                            : 'accent'
                        }
                      >
                        {exp.record_type}
                      </Badge>
                      {exp.is_current && <Badge variant="outline">Active</Badge>}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-bold text-[#172B4D]">
                      {exp.title}
                    </h2>
                    <p className="text-sm text-[#475569]">
                      {exp.organization} {exp.location ? `· ${exp.location}` : ''}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#64748B]">
                  {exp.start_date} {exp.end_date ? `– ${exp.end_date}` : ''}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#475569]">
                {exp.description}
              </p>

              {exp.highlights.length > 0 && (
                <ul className="mt-4 space-y-1.5 border-t border-[#E5E7EB] pt-3">
                  {exp.highlights.map((h) => (
                    <li
                      key={h}
                      className="flex items-start gap-2 text-sm text-[#475569]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
