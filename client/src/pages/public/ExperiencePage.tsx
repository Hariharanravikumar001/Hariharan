import { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2 } from 'lucide-react';
import { Badge, Card, EmptyState, LoadingSkeleton } from '@/components/ui/primitives';
import { RevealSection } from '@/components/shared/MotionPrimitives';
import { apiRequest } from '@/lib/api';
import type { ExperienceRecord } from '@/types/portfolio';

export function ExperiencePage() {
  const [items, setItems] = useState<ExperienceRecord[]>([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<ExperienceRecord[]>('/portfolio/experience')
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  const types = ['All', 'Employment', 'Internship', 'Training', 'Academic Project', 'Personal Project'];
  const visible = items.filter((i) => filter === 'All' || i.record_type === filter);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <RevealSection>
        <Badge variant="accent">Experience &amp; Practical Work</Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white">
          Experience, Training &amp; Academic Projects
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Every record clearly states its exact type—distinguishing employment, internships,
          training, and academic/personal engineering projects accurately.
        </p>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === t
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </RevealSection>

      {loading ? (
        <LoadingSkeleton rows={3} />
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
                  <div className="mt-1 rounded-xl bg-blue-50 p-2 text-[var(--accent)] dark:bg-blue-950/60">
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
                    <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                      {exp.title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {exp.organization} {exp.location ? `· ${exp.location}` : ''}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {exp.start_date} {exp.end_date ? `– ${exp.end_date}` : ''}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {exp.description}
              </p>

              {exp.highlights.length > 0 && (
                <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {exp.highlights.map((h) => (
                    <li
                      key={h}
                      className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"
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
