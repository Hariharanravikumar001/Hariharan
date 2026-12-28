import { useEffect, useState } from 'react';
import { FolderKanban, Search } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { ProjectCard } from '@/components/shared/ProjectCard';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import { PROJECT_FILTER_CATEGORIES, type Project } from '@/types/portfolio';

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    const params = new URLSearchParams();
    if (activeCategory !== 'All') params.set('category', activeCategory);
    if (search.trim()) params.set('search', search.trim());

    apiRequest<Project[]>(`/portfolio/projects?${params.toString()}`)
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Unable to load projects');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeCategory, search, reloadNonce]);

  return (
    <div className="w-full max-w-[1280px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <PageHeader
          icon={FolderKanban}
          title="Projects"
          subtitle="Each project begins with the real-world operational problem it solves, followed by implementation details, architecture, and verified feature status."
        />

        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {PROJECT_FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeCategory === cat
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F5F7FA]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="min-h-[40px] w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-sm text-[#172B4D] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : errorMsg ? (
        <ErrorBanner message={errorMsg} onRetry={() => setReloadNonce((n) => n + 1)} />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No matching projects"
          description="Try clearing your search or selecting another category filter."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {projects.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
      )}
    </div>
  );
}
