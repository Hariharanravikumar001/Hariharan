import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  Github,
  Linkedin,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { ResumeDropdown } from '@/components/shared/ResumeDropdown';
import { Sheet } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { apiRequest, getResumeFileUrl } from '@/lib/api';
import { cn } from '@/lib/utils';

export const PRIMARY_NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'contact', label: 'Contact' },
] as const;

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { profile, settings, resumes } = usePortfolio();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('home');
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    void apiRequest('/portfolio/analytics', {
      method: 'POST',
      body: JSON.stringify({
        event_type: 'page_view',
        target_path: location.pathname,
        referrer_source: document.referrer || 'direct',
      }),
    }).catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname !== '/') {
      setActiveSection('');
      return;
    }

    const onScroll = () => {
      if (window.scrollY < 140) {
        setActiveSection('home');
        return;
      }
      let current = 'home';
      for (const item of PRIMARY_NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 160) {
          current = item.id;
        }
      }
      setActiveSection(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  const scrollToSection = (sectionId: string) => {
    setMobileOpen(false);
    const performScroll = () => {
      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setActiveSection('home');
        return;
      }
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveSection(sectionId);
      }
    };

    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(performScroll, 120);
      return;
    }
    performScroll();
  };

  const fullName = profile?.full_name || 'Hariharan';
  const primaryTitle = profile?.primary_role || 'Technical Support & Product Support Engineer';
  const githubUrl = profile?.github_url || 'https://github.com/Hariharanravikumar001';

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#475569]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="flex shrink-0 items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B4D] font-display text-sm font-bold text-white">
              {fullName.slice(0, 1).toUpperCase()}
            </span>
            <div className="leading-tight">
              <span className="block font-display text-base font-bold tracking-tight text-[#172B4D]">
                {fullName}
              </span>
              <span className="hidden text-[11px] font-medium text-[#64748B] sm:block">
                Support &amp; Web Engineer
              </span>
            </div>
          </button>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const isActive = location.pathname === '/' && activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className={cn(
                      'whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]',
                      isActive
                        ? 'bg-[#EFF6FF] text-[#2563EB]'
                        : 'text-[#475569] hover:bg-[#F5F7FA] hover:text-[#172B4D]'
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <ResumeDropdown variant="primary" size="sm" align="right" />

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#172B4D] hover:bg-[#F5F7FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <Sheet open={mobileOpen} onClose={() => setMobileOpen(false)} title={fullName}>
        <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = location.pathname === '/' && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={cn(
                  'flex min-h-[46px] items-center rounded-lg px-3.5 text-left text-base font-medium transition-colors',
                  isActive
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-[#172B4D] hover:bg-[#F5F7FA]'
                )}
              >
                {item.label}
              </button>
            );
          })}

          {resumes.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-[#E5E7EB] pt-3">
              <p className="px-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Resumes (Click to Open)
              </p>
              {resumes.map((r) => (
                <div key={r.slug} className="flex items-center gap-1.5">
                  <a
                    href={getResumeFileUrl(r.slug, 'preview')}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-[#172B4D] hover:bg-[#F5F7FA]"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span className="truncate">{r.title}</span>
                  </a>
                  <a
                    href={getResumeFileUrl(r.slug, 'download')}
                    download
                    aria-label={`Download ${r.title}`}
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 border-t border-[#E5E7EB] pt-3">
            <Link
              to="/admin/login"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[46px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium text-[#475569] hover:bg-[#F5F7FA] hover:text-[#172B4D]"
            >
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" /> Admin Login
            </Link>
          </div>
        </nav>
      </Sheet>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[#1E3A5F] bg-[#172B4D] py-14 text-white">
        <div className="mx-auto w-full max-w-[1200px] space-y-10 px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-12">
            <div className="space-y-3.5 lg:col-span-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] font-display text-sm font-extrabold text-white shadow-sm">
                  {fullName.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <p className="font-display text-lg font-extrabold tracking-tight text-white">
                    {fullName}
                  </p>
                  <p className="text-xs font-semibold text-[#93C5FD]">{primaryTitle}</p>
                </div>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-[#CBD5E1]">
                Computer Science and Engineering Graduate (2026) focused on structured technical
                troubleshooting, SLA-driven application &amp; IT support, Zoho Catalyst systems,
                and full-stack web engineering.
              </p>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#E2E8F0]">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Open to Support &amp; Engineering Roles</span>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Navigation
              </p>
              <nav aria-label="Footer navigation" className="flex flex-col gap-2 text-sm">
                {PRIMARY_NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="w-fit text-left text-[#CBD5E1] transition-colors hover:text-white"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="space-y-3 lg:col-span-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Featured Work &amp; Resumes
              </p>
              <div className="flex flex-col gap-2 text-sm text-[#CBD5E1]">
                <Link
                  to="/projects/techcare-360"
                  className="inline-flex w-fit items-center gap-2 transition-colors hover:text-white"
                >
                  <FolderGit2 className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                  <span>TechCare 360 Case Study</span>
                </Link>
                <Link
                  to="/projects/itdesk-pro"
                  className="inline-flex w-fit items-center gap-2 transition-colors hover:text-white"
                >
                  <FolderGit2 className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                  <span>ITDesk Pro Case Study</span>
                </Link>
                {resumes.slice(0, 3).map((r) => (
                  <a
                    key={r.slug}
                    href={getResumeFileUrl(r.slug, 'preview')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-2 transition-colors hover:text-white"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                    <span className="truncate">{r.title}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Direct Contact
              </p>
              <div className="space-y-2.5 text-[13px] text-[#CBD5E1]">
                {profile?.email && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="flex items-center gap-2 break-words transition-colors hover:text-white"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                    <span>{profile.email}</span>
                  </a>
                )}
                {profile?.phone && (
                  <a
                    href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-2 transition-colors hover:text-white"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                    <span>{profile.phone}</span>
                  </a>
                )}
                {profile?.location && (
                  <p className="flex items-center gap-2 text-[#CBD5E1]">
                    <MapPin className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                    <span>{profile.location}</span>
                  </p>
                )}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/10"
                    >
                      <Github className="h-3.5 w-3.5" /> GitHub
                    </a>
                  )}
                  {profile?.linkedin_url && (
                    <a
                      href={profile.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/10"
                    >
                      <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
            <p>
              {settings?.footer_text || `© ${new Date().getFullYear()} ${fullName}. Built on Zoho Catalyst.`}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollToSection('home')}
                className="inline-flex items-center gap-1 py-1 text-[#CBD5E1] transition-colors hover:text-white"
              >
                <ArrowUp className="h-3.5 w-3.5" /> Top
              </button>
              <Link to="/privacy" className="py-1 text-[#CBD5E1] transition-colors hover:text-white">
                Privacy
              </Link>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1 py-1 text-[#CBD5E1] transition-colors hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Admin
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
