import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge, Card, EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import type { Project, Skill, SkillCategory } from '@/types/portfolio';

export function SkillsPage() {
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSkills = () => {
    setLoading(true);
    setErrorMsg(null);
    Promise.all([
      apiRequest<{ categories: SkillCategory[]; skills: Skill[] }>('/portfolio/skills'),
      apiRequest<Project[]>('/portfolio/projects').catch(() => [] as Project[]),
    ])
      .then(([skillRes, projRes]) => {
        setCategories(skillRes.categories);
        setSkills(skillRes.skills);
        setProjects(projRes);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load skills');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSkills();
  }, []);

  const projectNameBySlug = new Map(projects.map((p) => [p.slug, p.title.split('—')[0].trim()]));

  const filteredCategories = categories.filter(
    (c) => activeCategory === 'all' || c.slug === activeCategory
  );

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <PageHeader
          icon={Wrench}
          title="Technical Skills"
          subtitle="Structured capabilities across Technical Support, IT Infrastructure, Zoho Ecosystem, Development, and Customer Support—linked directly to applied projects."
        />

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeCategory === 'all'
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F5F7FA]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeCategory === cat.slug
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F5F7FA]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter skills..."
              aria-label="Filter skills"
              className="min-h-[40px] w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-sm text-[#172B4D] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : errorMsg ? (
        <ErrorBanner message={errorMsg} onRetry={loadSkills} />
      ) : filteredCategories.length === 0 ? (
        <EmptyState title="No skill categories" description="No skills found for this selection." />
      ) : (
        <div className="space-y-8">
          {filteredCategories.map((cat) => {
            const catSkills = skills.filter(
              (s) =>
                s.category_slug === cat.slug &&
                (!query.trim() ||
                  s.name.toLowerCase().includes(query.toLowerCase()) ||
                  s.description.toLowerCase().includes(query.toLowerCase()))
            );
            if (catSkills.length === 0) return null;

            return (
              <section key={cat.slug} className="space-y-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#172B4D]">{cat.name}</h2>
                  <p className="text-sm text-[#64748B]">{cat.description}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {catSkills.map((skill) => (
                    <Card key={`${cat.slug}-${skill.name}`} className="flex flex-col justify-between p-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-sm font-bold text-[#172B4D]">
                            {skill.name}
                          </h3>
                          {skill.is_featured && <Badge variant="accent">Core</Badge>}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                          {skill.description}
                        </p>
                      </div>

                      {skill.project_slugs.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#E5E7EB] pt-2.5">
                          <span className="text-[11px] text-[#64748B]">Applied in:</span>
                          {skill.project_slugs.map((slug) => (
                            <Link
                              key={slug}
                              to={`/projects/${slug}`}
                              className="rounded border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#2563EB] hover:bg-[#DBEAFE]"
                            >
                              {projectNameBySlug.get(slug) || slug}
                            </Link>
                          ))}
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
