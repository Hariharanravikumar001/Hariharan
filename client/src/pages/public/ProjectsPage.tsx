import { useEffect, useState } from 'react';
import { FolderKanban } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { ProjectCard } from '@/components/shared/ProjectCard';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import type { Project } from '@/types/portfolio';

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    apiRequest<Project[]>('/portfolio/projects')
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
  }, [reloadNonce]);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={FolderKanban}
        title="Projects"
        subtitle="Each project begins with the real-world operational problem it solves, followed by implementation details, architecture, and live project access."
      />

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : errorMsg ? (
        <ErrorBanner message={errorMsg} onRetry={() => setReloadNonce((n) => n + 1)} />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects published yet"
          description="Published projects with case studies and live links will appear here."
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
