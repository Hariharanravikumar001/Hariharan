import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Code2,
  ExternalLink,
  Eye,
  Github,
  GraduationCap,
  Headphones,
  Layers,
  Linkedin,
  Server,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  CertificatePreviewModal,
  isImageAsset,
} from '@/components/shared/CertificatePreviewModal';
import { ContactFormCard } from '@/components/shared/ContactFormCard';
import { AnimatedHeroGreeting, AnimatedRoleTitle } from '@/components/shared/MotionPrimitives';
import { ProjectCard } from '@/components/shared/ProjectCard';
import { ResumeCentreSection } from '@/components/shared/ResumeCentreSection';
import { ResumeDropdown } from '@/components/shared/ResumeDropdown';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  buttonVariants,
} from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { apiRequest, getAssetUrl } from '@/lib/api';
import type {
  CertificationRecord,
  EducationRecord,
  FeatureHighlightItem,
  HighlightIcon,
  Project,
  Skill,
  SkillCategory,
} from '@/types/portfolio';

const DEFAULT_HIGHLIGHTS: FeatureHighlightItem[] = [
  {
    icon: 'wrench',
    title: 'Technical Troubleshooting',
    description:
      'Reproducing user-reported defects step by step across browser UI, REST APIs, and server logs to isolate root causes.',
  },
  {
    icon: 'headphones',
    title: 'Product and Application Support',
    description:
      'Managing customer tickets, SLA targets, structured escalations, and clear documentation for web and SaaS products.',
  },
  {
    icon: 'server',
    title: 'IT Infrastructure Support',
    description:
      'Supporting Windows 10/11, Active Directory, Entra ID, MFA, SSO, and TCP/IP, DNS, DHCP, and VPN fundamentals.',
  },
  {
    icon: 'code',
    title: 'Full Stack Development',
    description:
      'Building dependable web applications and support tooling with React, TypeScript, Node.js, Express, and Zoho Catalyst.',
  },
];

const ICON_MAP: Record<HighlightIcon, typeof Wrench> = {
  wrench: Wrench,
  headphones: Headphones,
  server: Server,
  code: Code2,
  shield: ShieldCheck,
  layers: Layers,
};

export function HomePage() {
  const { profile, settings, loading: bootLoading, error: bootError, refresh } = usePortfolio();
  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [education, setEducation] = useState<EducationRecord[]>([]);
  const [certifications, setCertifications] = useState<CertificationRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [selectedCert, setSelectedCert] = useState<CertificationRecord | null>(null);

  useEffect(() => {
    const fullName = profile?.full_name || 'Hariharan';
    const role = profile?.primary_role || 'Technical Support & Product Support Engineer';
    document.title = settings?.seo_title || `${fullName} | ${role}`;
  }, [profile, settings]);

  useEffect(() => {
    let active = true;
    async function load() {
      setDataLoading(true);
      try {
        const [projRes, skillRes, eduRes, certRes] = await Promise.all([
          apiRequest<Project[]>('/portfolio/projects'),
          apiRequest<{ categories: SkillCategory[]; skills: Skill[] }>('/portfolio/skills'),
          apiRequest<EducationRecord[]>('/portfolio/education'),
          apiRequest<CertificationRecord[]>('/portfolio/certifications'),
        ]);
        if (!active) return;
        setProjects(Array.isArray(projRes) ? projRes : []);
        setCategories(Array.isArray(skillRes?.categories) ? skillRes.categories : []);
        setSkills(Array.isArray(skillRes?.skills) ? skillRes.skills : []);
        setEducation(Array.isArray(eduRes) ? eduRes : []);
        setCertifications(Array.isArray(certRes) ? certRes : []);
      } catch {
        // Error banner handled via PortfolioContext if bootstrap failed
      } finally {
        if (active) setDataLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (bootLoading) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <ErrorBanner message={bootError} onRetry={() => void refresh()} />
      </div>
    );
  }

  const fullName = profile?.full_name || 'Hariharan';
  const mainHeadline = profile?.primary_role || 'Technical Support & Product Support Engineer';
  const rawAnimatedRoles =
    profile?.animated_roles && profile.animated_roles.length > 1
      ? profile.animated_roles
      : ['IT Support & Service Desk Engineer', 'Full Stack & React Web Developer'];
  const animatedRoles = Array.from(
    new Set([mainHeadline, ...rawAnimatedRoles].filter(Boolean))
  );
  const supportingHeadline =
    profile?.headline || 'Solving Technical Problems. Building Reliable Digital Experiences.';
  const introText =
    profile?.intro_text ||
    'Computer Science and Engineering graduate interested in technical troubleshooting, application support, root cause analysis and building reliable software solutions.';
  const githubUrl = profile?.github_url || 'https://github.com/Hariharanravikumar001';

  const highlights =
    profile?.highlights && profile.highlights.length > 0 ? profile.highlights : DEFAULT_HIGHLIGHTS;

  const displayProjects = projects;
  const projectTitleBySlug = new Map(projects.map((p) => [p.slug, p.title.split('—')[0].trim()]));

  const defaultSectionIds = [
    'hero',
    'highlights',
    'about',
    'skills',
    'projects',
    'certifications',
    'resumes',
    'contact',
  ];
  const configuredSections =
    settings?.section_order && settings.section_order.length > 0
      ? settings.section_order
      : defaultSectionIds.map((id) => ({ id, label: id, visible: true }));
  const normalizedSections = (() => {
    const validSet = new Set(defaultSectionIds);
    const filtered = configuredSections.filter((s) => validSet.has(s.id));
    if (filtered.length === 0) {
      return defaultSectionIds.map((id) => ({ id, label: id, visible: true }));
    }
    const existingIds = new Set(filtered.map((s) => s.id));
    const merged = [...filtered];
    if (!existingIds.has('highlights')) {
      const heroIdx = merged.findIndex((s) => s.id === 'hero');
      merged.splice(heroIdx >= 0 ? heroIdx + 1 : 0, 0, {
        id: 'highlights',
        label: 'Features & Highlights',
        visible: true,
      });
    }
    for (const id of defaultSectionIds) {
      if (!merged.some((s) => s.id === id)) {
        merged.push({ id, label: id, visible: true });
      }
    }
    return merged;
  })();
  const orderedSectionIds = normalizedSections.filter((s) => s.visible).map((s) => s.id);

  const sectionNodes: Record<string, ReactNode> = {
    hero: (
      <section id="home" className="scroll-mt-20 border-b border-[#E2E8F0] bg-white py-14 sm:py-20">
        <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 lg:col-span-8">
            <AnimatedHeroGreeting name={fullName} />

            <div className="space-y-3">
              <div className="inline-flex max-w-full items-start gap-2.5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/80 px-4 py-2.5 shadow-[0_1px_2px_rgba(37,99,235,0.06)] sm:items-center">
                <span className="mt-2 h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#2563EB] sm:mt-0" />
                <p className="font-display text-lg font-extrabold tracking-tight text-[#172B4D] sm:text-2xl">
                  <AnimatedRoleTitle roles={animatedRoles} />
                </p>
              </div>
              <p className="font-display text-lg font-bold text-[#334155] sm:text-xl">
                {supportingHeadline}
              </p>
              <p className="max-w-2xl text-base leading-relaxed text-[#475569]">{introText}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' })
                }
                className={buttonVariants({ size: 'lg' })}
              >
                View Projects
                <ArrowRight className="h-4 w-4" />
              </button>
              <ResumeDropdown variant="outline" size="lg" align="left" />
              {githubUrl && (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: 'outline', size: 'lg' })}
                >
                  <Github className="h-4 w-4 text-[#172B4D]" />
                  <span>GitHub</span>
                </a>
              )}
            </div>

            {profile?.linkedin_url && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-[#475569]">
                <a
                  href={profile.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 font-medium hover:text-[#2563EB]"
                >
                  <Linkedin className="h-4 w-4 text-[#2563EB]" />
                  LinkedIn
                  <ExternalLink className="h-3 w-3 text-[#64748B]" />
                </a>
              </div>
            )}
          </div>

          <div className="flex justify-start lg:col-span-4 lg:justify-end">
            {profile?.avatar_object_key ? (
              <img
                src={getAssetUrl(profile.avatar_object_key)}
                alt={`${fullName} — ${mainHeadline}`}
                className="h-64 w-64 rounded-3xl border border-[#E2E8F0] object-cover shadow-[0_12px_30px_-12px_rgba(23,43,77,0.18)] ring-4 ring-[#EFF6FF]/70 sm:h-72 sm:w-72"
              />
            ) : (
              <div
                aria-label={`${fullName} profile avatar`}
                className="flex h-64 w-64 flex-col items-center justify-center rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center shadow-[0_10px_28px_-12px_rgba(23,43,77,0.12)] ring-4 ring-[#EFF6FF]/70 sm:h-72 sm:w-72"
              >
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#172B4D] font-display text-3xl font-bold text-white shadow-sm">
                  {fullName.slice(0, 1).toUpperCase()}
                </div>
                <p className="mt-4 font-display text-lg font-extrabold text-[#172B4D]">{fullName}</p>
                <p className="mt-1 text-xs font-medium text-[#64748B]">CSE Graduate (2026)</p>
              </div>
            )}
          </div>
        </div>
      </section>
    ),
    highlights: (
      <section
        id="highlights"
        className="scroll-mt-20 border-b border-[#E5E7EB] bg-[#F5F7FA] py-14"
      >
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-[#172B4D]">
            Professional Highlights
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {highlights.map((item, idx) => {
              const Icon = ICON_MAP[item.icon] || Wrench;
              return (
                <Card key={`${item.title}-${idx}`} className="p-6">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base font-bold text-[#172B4D]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">{item.description}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>
    ),
    about: (
      <section id="about" className="scroll-mt-20 border-b border-[#E5E7EB] bg-white py-14">
        <div className="mx-auto w-full max-w-[1200px] space-y-10 px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-8">
              <h2 className="font-display text-2xl font-bold text-[#172B4D]">About Me</h2>
              <p className="text-base leading-relaxed text-[#475569]">{profile?.about_summary}</p>
              {profile?.career_objectives && (
                <p className="text-sm leading-relaxed text-[#475569]">
                  <strong className="text-[#172B4D]">Career Direction: </strong>
                  {profile.career_objectives}
                </p>
              )}

              {aboutExpanded && (
                <div className="space-y-4 border-t border-[#E5E7EB] pt-4">
                  {profile?.technical_interests && (
                    <p className="text-sm leading-relaxed text-[#475569]">
                      <strong className="text-[#172B4D]">Technical Interests: </strong>
                      {profile.technical_interests}
                    </p>
                  )}
                  {profile?.strengths && profile.strengths.length > 0 && (
                    <ul className="space-y-2">
                      {profile.strengths.map((st) => (
                        <li key={st} className="flex items-start gap-2 text-sm text-[#475569]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{st}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAboutExpanded((prev) => !prev)}
                >
                  {aboutExpanded ? 'Show Less' : 'Read More'}{' '}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <Card className="bg-[#F5F7FA] p-6 lg:col-span-4">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#172B4D]">
                Target Roles
              </h3>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <p className="text-xs font-semibold text-[#64748B]">Primary Career Focus</p>
                  <p className="mt-1 font-medium text-[#172B4D]">
                    Technical Support Engineer · Product Support Engineer · IT / Service Desk Engineer
                  </p>
                </div>
                <div className="border-t border-[#E5E7EB] pt-3">
                  <p className="text-xs font-semibold text-[#64748B]">Secondary Capability</p>
                  <p className="mt-1 font-medium text-[#475569]">
                    Full Stack Developer · React Developer · Web Developer
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {education.length > 0 && (
            <div className="space-y-4 border-t border-[#E5E7EB] pt-8">
              <h3 className="font-display text-xl font-bold text-[#172B4D]">Education</h3>
              <div className="relative space-y-4 border-l-2 border-[#DBEAFE] pl-6">
                {education.map((edu, idx) => {
                  const institutionLine = [edu.college, edu.university]
                    .filter((v) => v && !v.toLowerCase().includes('editable placeholder'))
                    .join(' · ');
                  const genuineAchievements = edu.achievements.filter(
                    (a) => a && !a.toLowerCase().includes('editable placeholder')
                  );
                  return (
                    <div key={edu.ROWID || idx} className="relative">
                      <span className="absolute -left-[31px] top-6 flex h-3.5 w-3.5 rounded-full border-2 border-white bg-[#2563EB]" />
                      <Card className="bg-[#F5F7FA] p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 rounded-lg border border-[#E5E7EB] bg-white p-2 text-[#2563EB]">
                              <GraduationCap className="h-5 w-5" />
                            </div>
                            <div>
                              <h4 className="font-display text-base font-bold text-[#172B4D]">
                                {edu.degree}
                              </h4>
                              <p className="text-sm text-[#475569]">{edu.department}</p>
                              {institutionLine && (
                                <p className="mt-1 text-xs text-[#64748B]">{institutionLine}</p>
                              )}
                            </div>
                          </div>
                          <Badge variant="accent">Graduation: {edu.graduation_year}</Badge>
                        </div>

                        {edu.coursework.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-3">
                            {edu.coursework.map((cw) => (
                              <Badge key={cw}>{cw}</Badge>
                            ))}
                          </div>
                        )}

                        {genuineAchievements.length > 0 && (
                          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#475569]">
                            {genuineAchievements.map((ach) => (
                              <li key={ach}>{ach}</li>
                            ))}
                          </ul>
                        )}
                      </Card>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    ),
    skills:
      categories.length > 0 ? (
        <section
          id="skills"
          className="scroll-mt-20 border-b border-[#E5E7EB] bg-[#F5F7FA] py-14"
        >
          <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#172B4D]">Technical Skills</h2>
              <p className="mt-1 text-sm text-[#475569]">
                Organized across support, infrastructure, Zoho ecosystem, web development, and customer communication.
              </p>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-12">
              {categories.map((cat, idx) => {
                const catSkills = skills.filter((s) => s.category_slug === cat.slug);
                if (catSkills.length === 0) return null;
                const linkedProjectSlugs = Array.from(
                  new Set(catSkills.flatMap((s) => s.project_slugs))
                );
                const colSpanClass =
                  categories.length === 5 && idx >= 3 ? 'lg:col-span-6' : 'lg:col-span-4';

                return (
                  <Card
                    key={cat.slug}
                    className={`flex flex-col justify-between p-5 ${colSpanClass}`}
                  >
                    <div>
                      <h3 className="font-display text-base font-bold text-[#172B4D]">{cat.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                        {cat.description}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {catSkills.map((sk) => (
                          <Badge
                            key={`${cat.slug}-${sk.name}`}
                            variant={sk.is_featured ? 'accent' : 'default'}
                          >
                            {sk.name}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {linkedProjectSlugs.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-3">
                        <span className="text-xs text-[#64748B]">Applied in:</span>
                        {linkedProjectSlugs.map((slug) => (
                          <Link
                            key={slug}
                            to={`/projects/${slug}`}
                            className="inline-flex min-h-[28px] items-center rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-medium text-[#2563EB] hover:bg-[#DBEAFE]"
                          >
                            {projectTitleBySlug.get(slug) || slug}
                          </Link>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      ) : null,
    projects: (
      <section id="projects" className="scroll-mt-20 border-b border-[#E5E7EB] bg-white py-14">
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#172B4D]">Featured Projects</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Two separate systems: external customer product support (TechCare 360) and internal IT help desk operations (ITDesk Pro).
            </p>
          </div>

          {dataLoading ? (
            <LoadingSkeleton rows={2} />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {displayProjects.map((project) => (
                <ProjectCard key={project.slug} project={project} />
              ))}
            </div>
          )}
        </div>
      </section>
    ),
    certifications: (
      <section
        id="certifications"
        className="scroll-mt-20 border-b border-[#E5E7EB] bg-[#F5F7FA] py-14"
      >
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#172B4D]">Certifications</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Verified technical and support credentials. Click any certificate to inspect it directly.
            </p>
          </div>

          {certifications.length === 0 ? (
            <Card className="bg-white p-6 text-sm text-[#475569]">
              No verified certifications have been published yet. Only authentic, verifiable credentials are displayed here.
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {certifications.map((cert, idx) => {
                const showThumb = Boolean(
                  cert.file_object_key && isImageAsset(cert.file_object_key, cert.file_mime)
                );
                return (
                  <Card
                    key={cert.ROWID || idx}
                    className="flex flex-col justify-between overflow-hidden transition-shadow hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCert(cert)}
                      className="flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      {showThumb && (
                        <div className="border-b border-[#E5E7EB] bg-[#F5F7FA] p-3">
                          <img
                            src={getAssetUrl(cert.file_object_key)}
                            alt={`${cert.title} preview`}
                            className="mx-auto h-44 w-full rounded object-contain"
                          />
                        </div>
                      )}
                      <div className="flex items-start gap-3 p-6 pb-4">
                        <div className="rounded-lg bg-[#EFF6FF] p-2 text-[#2563EB]">
                          <Award className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-display text-base font-bold text-[#172B4D] hover:text-[#2563EB]">
                            {cert.title}
                          </h3>
                          <p className="text-sm text-[#475569]">{cert.issuing_org}</p>
                          {cert.issue_date && (
                            <p className="text-xs text-[#64748B]">Issued: {cert.issue_date}</p>
                          )}
                          {cert.credential_id && (
                            <p className="font-mono text-xs text-[#64748B]">
                              ID: {cert.credential_id}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-wrap gap-2 border-t border-[#E5E7EB] px-6 py-4">
                      <Button size="sm" onClick={() => setSelectedCert(cert)}>
                        <Eye className="h-3.5 w-3.5" /> View Certificate
                      </Button>
                      {cert.verification_url && (
                        <a
                          href={cert.verification_url}
                          target="_blank"
                          rel="noreferrer"
                          className={buttonVariants({ variant: 'outline', size: 'sm' })}
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Verify Credential
                        </a>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </section>
    ),
    resumes: (
      <section id="resumes" className="scroll-mt-20 border-b border-[#E5E7EB] bg-white py-14">
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <ResumeCentreSection />
        </div>
      </section>
    ),
    contact: (
      <section id="contact" className="scroll-mt-20 bg-[#F5F7FA] py-14">
        <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#172B4D]">Let&apos;s Connect</h2>
            <p className="mt-1 max-w-2xl text-sm text-[#475569]">
              I&apos;m interested in Technical Support, Product Support and software development opportunities. Feel free to contact me.
            </p>
          </div>
          <ContactFormCard />
        </div>
      </section>
    ),
  };

  return (
    <div>
      {orderedSectionIds.map((id) => (
        <Fragment key={id}>{sectionNodes[id]}</Fragment>
      ))}
      <CertificatePreviewModal cert={selectedCert} onClose={() => setSelectedCert(null)} />
    </div>
  );
}
