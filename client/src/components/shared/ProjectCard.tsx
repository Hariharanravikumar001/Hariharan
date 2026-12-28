import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Github, Headphones, Server } from 'lucide-react';
import { Badge, Card, buttonVariants } from '@/components/ui/primitives';
import { getAssetUrl } from '@/lib/api';
import type { Project } from '@/types/portfolio';

export function ProjectCard({ project }: { project: Project }) {
  const coverImage = project.images?.[0];
  const isInternalIt = project.slug === 'itdesk-pro' || project.category.toLowerCase().includes('it help');

  return (
    <Card className="flex flex-col overflow-hidden">
      {/* Distinct Screenshot or Clean Architectural Visual Header */}
      <div className="border-b border-[#E5E7EB] bg-[#F5F7FA]">
        {coverImage ? (
          <img
            src={getAssetUrl(coverImage.object_key)}
            alt={coverImage.alt_text || `${project.title} screenshot`}
            loading="lazy"
            className="h-48 w-full object-cover object-top"
          />
        ) : (
          <div className="flex h-44 flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#172B4D]">
                {isInternalIt ? (
                  <Server className="h-3.5 w-3.5 text-[#2563EB]" />
                ) : (
                  <Headphones className="h-3.5 w-3.5 text-[#2563EB]" />
                )}
                {isInternalIt ? 'Internal IT Operations' : 'External Customer Support'}
              </span>
              <Badge variant="outline" className="shrink-0 whitespace-nowrap">
                {project.project_status}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2.5 pt-3">
              {(isInternalIt
                ? ['Employee Incidents', 'Asset CMDB', 'RBAC & Access']
                : ['Customer Tickets', 'SLA Sweeps', 'Escalations']
              ).map((label) => (
                <div
                  key={label}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-center text-[11px] font-medium text-[#475569] shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  {label}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="accent">{project.category}</Badge>
            {coverImage && (
              <Badge variant="outline" className="shrink-0 whitespace-nowrap">
                {project.project_status}
              </Badge>
            )}
          </div>

          <div>
            <h3 className="font-display text-lg font-bold leading-snug text-[#172B4D]">
              {project.title}
            </h3>
          </div>

          <div className="space-y-2.5 text-sm leading-relaxed text-[#475569]">
            <div>
              <span className="font-semibold text-[#172B4D]">Problem: </span>
              <span>{project.problem_statement || project.summary}</span>
            </div>
            {project.proposed_solution && (
              <div>
                <span className="font-semibold text-[#172B4D]">Solution: </span>
                <span>{project.proposed_solution}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {project.tech_stack.slice(0, 6).map((tech) => (
              <span
                key={tech}
                className="rounded-md border border-[#E5E7EB] bg-[#F5F7FA] px-2 py-0.5 font-mono text-[11px] text-[#475569]"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
          <Link to={`/projects/${project.slug}`} className={buttonVariants({ size: 'sm' })}>
            View Details <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {project.github_url && (
              <a
                href={project.github_url}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <Github className="h-3.5 w-3.5" /> GitHub
              </a>
            )}
            {project.demo_url && (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <ExternalLink className="h-3.5 w-3.5" /> Live Project
              </a>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
