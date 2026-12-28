import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Github,
  Lightbulb,
  Target,
  Wrench,
} from 'lucide-react';
import {
  Badge,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  buttonVariants,
} from '@/components/ui/primitives';
import { apiRequest, getAssetUrl } from '@/lib/api';
import type { FeatureStatus, Project } from '@/types/portfolio';

const FEATURE_STATUS_META: Record<
  FeatureStatus,
  { label: string; variant: 'success' | 'warning' | 'outline' }
> = {
  completed: { label: 'Completed', variant: 'success' },
  in_progress: { label: 'In Progress', variant: 'warning' },
  planned: { label: 'Planned', variant: 'outline' },
};

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    apiRequest<Project>(`/portfolio/projects/${encodeURIComponent(slug)}`)
      .then((data) => {
        setProject(data);
        void apiRequest('/portfolio/analytics', {
          method: 'POST',
          body: JSON.stringify({
            event_type: 'project_view',
            target_path: `/projects/${slug}`,
            target_slug: slug,
            referrer_source: document.referrer || 'direct',
          }),
        }).catch(() => {});
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load project'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto w-full max-w-[1200px] space-y-4 px-4 py-12 sm:px-6 lg:px-8">
        <ErrorBanner message={error || 'Project not found'} />
        <Link to="/" className={buttonVariants({ variant: 'outline' })}>
          <ArrowLeft className="h-4 w-4" /> Back to Portfolio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#2563EB]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Portfolio
      </Link>

      {/* Project Overview */}
      <div className="space-y-4 border-b border-[#E5E7EB] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">{project.category}</Badge>
          <Badge variant="outline">Status: {project.project_status}</Badge>
        </div>

        <h1 className="font-display text-3xl font-bold text-[#172B4D] sm:text-4xl">
          {project.title}
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-[#475569]">{project.summary}</p>

        {(project.github_url || project.demo_url) && (
          <div className="flex flex-wrap gap-3 pt-1">
            {project.github_url && (
              <a
                href={project.github_url}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'outline' })}
              >
                <Github className="h-4 w-4" /> GitHub Repository
              </a>
            )}
            {project.demo_url && (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants()}
              >
                <ExternalLink className="h-4 w-4" /> Live Project
              </a>
            )}
          </div>
        )}
      </div>

      {/* Problem & Solution */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B4D]">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            Problem Statement
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            {project.problem_statement}
          </p>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B4D]">
            <Lightbulb className="h-5 w-5 text-emerald-600" />
            Solution Summary
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            {project.proposed_solution}
          </p>
        </Card>
      </div>

      {/* Objectives */}
      {project.objectives.length > 0 && (
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B4D]">
            <Target className="h-5 w-5 text-[#2563EB]" />
            Objectives
          </h2>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {project.objectives.map((obj) => (
              <li key={obj} className="flex items-start gap-2 text-sm text-[#475569]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Contribution, Architecture & Technology Stack */}
      <Card className="p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B4D]">
          <Cpu className="h-5 w-5 text-[#2563EB]" />
          My Contribution &amp; Architecture
        </h2>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-[#172B4D]">My Contribution</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
              {project.my_contribution}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#172B4D]">Architecture</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
              {project.architecture_notes}
            </p>
          </div>
        </div>
        <div className="mt-5 border-t border-[#E5E7EB] pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Technology Stack
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {project.tech_stack.map((tech) => (
              <span
                key={tech}
                className="rounded-md border border-[#E5E7EB] bg-[#F5F7FA] px-2.5 py-1 font-mono text-xs text-[#172B4D]"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </Card>

      {/* Features with Completion Status & Challenges */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-[#172B4D]">
            Features &amp; Implementation Status
          </h2>
          <ul className="mt-4 space-y-2.5">
            {project.features.map((f) => {
              const meta = FEATURE_STATUS_META[f.status] || FEATURE_STATUS_META.in_progress;
              return (
                <li
                  key={f.title}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] px-3.5 py-2.5 text-sm"
                >
                  <span className="flex items-start gap-2 text-[#172B4D]">
                    {f.status === 'completed' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
                    )}
                    <span>{f.title}</span>
                  </span>
                  <Badge variant={meta.variant} className="shrink-0">
                    {meta.label}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-[#172B4D]">
            Implementation Details &amp; Challenges
          </h2>
          <ul className="mt-4 space-y-2.5">
            {project.challenges.map((c) => (
              <li key={c} className="flex items-start gap-2.5 text-sm text-[#475569]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Troubleshooting Approach & Examples */}
      {(project.troubleshooting_approach || project.troubleshooting_examples.length > 0) && (
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B4D]">
            <Wrench className="h-5 w-5 text-[#2563EB]" />
            Troubleshooting Approach
          </h2>
          {project.troubleshooting_approach && (
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              {project.troubleshooting_approach}
            </p>
          )}
          {project.troubleshooting_examples.length > 0 && (
            <div className="mt-4 space-y-3">
              {project.troubleshooting_examples.map((ex, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] p-4"
                >
                  <p className="text-sm font-semibold text-[#172B4D]">Issue: {ex.issue}</p>
                  <p className="mt-1 text-xs text-[#475569]">
                    <strong>Root Cause:</strong> {ex.root_cause}
                  </p>
                  <p className="mt-1 text-xs text-emerald-700">
                    <strong>Resolution:</strong> {ex.resolution}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Screenshots */}
      {project.images && project.images.length > 0 && (
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-[#172B4D]">Screenshots</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {project.images.map((img, i) => (
              <figure
                key={img.ROWID || i}
                className="overflow-hidden rounded-xl border border-[#E5E7EB]"
              >
                <img
                  src={getAssetUrl(img.object_key)}
                  alt={img.alt_text || img.caption || project.title}
                  loading="lazy"
                  className="h-56 w-full object-cover"
                />
                {img.caption && (
                  <figcaption className="bg-[#F5F7FA] px-3 py-2 text-xs text-[#475569]">
                    {img.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
