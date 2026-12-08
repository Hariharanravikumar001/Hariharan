import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Briefcase, FileText, FolderKanban, Search, Wrench } from 'lucide-react';
import { Modal } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import type {
  CertificationRecord,
  ExperienceRecord,
  Project,
  ResumeRecord,
  Skill,
} from '@/types/portfolio';

interface SearchResults {
  projects: Project[];
  skills: Skill[];
  certifications: CertificationRecord[];
  resumes: ResumeRecord[];
  experience: ExperienceRecord[];
}

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults(null);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiRequest<SearchResults>(`/portfolio/search?q=${encodeURIComponent(q)}`);
        setResults(data);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <Modal open={open} onClose={onClose} title="Global Portfolio Search" maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, troubleshooting skills, Zoho tools, resumes..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {loading && <p className="text-xs text-slate-500">Searching portfolio...</p>}

        {!loading && query.trim().length < 2 && (
          <p className="text-xs text-slate-500">
            Type at least 2 characters (e.g., &ldquo;TechCare&rdquo;, &ldquo;SLA&rdquo;, &ldquo;Catalyst&rdquo;, &ldquo;Support&rdquo;).
          </p>
        )}

        {results && (
          <div className="space-y-4">
            {results.projects.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <FolderKanban className="h-3.5 w-3.5" /> Projects
                </p>
                <div className="space-y-1">
                  {results.projects.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => go(`/projects/${p.slug}`)}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="font-medium text-slate-900 dark:text-white">{p.title}</span>
                      <span className="block truncate text-xs text-slate-500">{p.summary}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.skills.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Wrench className="h-3.5 w-3.5" /> Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {results.skills.slice(0, 10).map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onClick={() => go('/skills')}
                      className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.resumes.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <FileText className="h-3.5 w-3.5" /> Resumes
                </p>
                <div className="space-y-1">
                  {results.resumes.map((r) => (
                    <a
                      key={r.slug}
                      href={`/server/portfolio_api/api/portfolio/resumes/${encodeURIComponent(r.slug)}/file?mode=preview`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={onClose}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="font-medium">{r.title}</span>
                      <span className="block text-xs text-slate-500">{r.target_role}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {results.experience.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Briefcase className="h-3.5 w-3.5" /> Experience &amp; Projects
                </p>
                <div className="space-y-1">
                  {results.experience.map((e, i) => (
                    <button
                      key={`${e.title}-${i}`}
                      type="button"
                      onClick={() => go('/experience')}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="font-medium">{e.title}</span>
                      <span className="block text-xs text-slate-500">{e.record_type}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.certifications.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Award className="h-3.5 w-3.5" /> Certifications
                </p>
                <div className="space-y-1">
                  {results.certifications.map((c, i) => (
                    <button
                      key={`${c.title}-${i}`}
                      type="button"
                      onClick={() => go('/certifications')}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {c.title} — {c.issuing_org}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.projects.length === 0 &&
              results.skills.length === 0 &&
              results.resumes.length === 0 &&
              results.experience.length === 0 &&
              results.certifications.length === 0 && (
                <p className="text-sm text-slate-500">No matching records found for &ldquo;{query}&rdquo;.</p>
              )}
          </div>
        )}
      </div>
    </Modal>
  );
}
