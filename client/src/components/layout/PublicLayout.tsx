import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Download, Eye, Github, Linkedin, Mail, Menu, Phone, ShieldCheck } from 'lucide-react';
import { PdfPreviewModal } from '@/components/shared/PdfPreviewModal';
import { ResumeDropdown } from '@/components/shared/ResumeDropdown';
import { Sheet } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { apiRequest, getResumeFileUrl } from '@/lib/api';
import { cn } from '@/lib/utils';

export const PRIMARY_NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/skills', label: 'Skills' },
  { to: '/projects', label: 'Projects' },
  { to: '/certifications', label: 'Certifications' },
  { to: '/contact', label: 'Contact' },
] as const;

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { profile, settings, resumes } = usePortfolio();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileResumeTarget, setMobileResumeTarget] = useState<{
    slug: string;
    title: string;
  } | null>(null);
  const location = useLocation();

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

  const fullName = profile?.full_name || 'Hariharan';
  const primaryTitle = profile?.primary_role || 'Technical Support & Product Support Engineer';

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#475569]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      {/* Sticky Top Navigation: Left-Aligned Container, Page Title Logo, Clean Links, Resume Dropdown Button */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
        <div className="flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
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
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {PRIMARY_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]',
                    isActive
                      ? 'bg-[#EFF6FF] text-[#2563EB]'
                      : 'text-[#475569] hover:bg-[#F5F7FA] hover:text-[#172B4D]'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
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
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[46px] items-center rounded-lg px-3.5 text-base font-medium transition-colors',
                  isActive
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-[#172B4D] hover:bg-[#F5F7FA]'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}

          {resumes.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-[#E5E7EB] pt-3">
              <p className="px-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Resumes (Click to Open)
              </p>
              {resumes.map((r) => (
                <div key={r.slug} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setMobileResumeTarget({ slug: r.slug, title: r.title });
                    }}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-[#172B4D] hover:bg-[#F5F7FA]"
                  >
                    <Eye className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span className="truncate">{r.title}</span>
                  </button>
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

      <PdfPreviewModal
        open={Boolean(mobileResumeTarget)}
        onClose={() => setMobileResumeTarget(null)}
        slug={mobileResumeTarget?.slug || ''}
        title={mobileResumeTarget?.title || 'Resume Preview'}
      />

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[#E5E7EB] bg-[#F5F7FA] py-12">
        <div className="w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="space-y-2 md:col-span-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#172B4D] font-display text-xs font-bold text-white">
                  {fullName.slice(0, 1).toUpperCase()}
                </span>
                <span className="font-display text-base font-bold text-[#172B4D]">{fullName}</span>
              </div>
              <p className="text-sm font-medium text-[#172B4D]">{primaryTitle}</p>
              <p className="max-w-sm text-xs leading-relaxed text-[#64748B]">
                Solving Technical Problems. Building Reliable Digital Experiences.
              </p>
            </div>

            <div className="space-y-2.5 md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Navigation
              </p>
              <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-y-2 text-sm">
                {PRIMARY_NAV_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="text-[#475569] transition-colors hover:text-[#2563EB]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className="space-y-2.5 md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Connect
              </p>
              <div className="space-y-1.5 text-sm text-[#475569]">
                {profile?.email && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="flex items-center gap-2 break-all hover:text-[#2563EB]"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span>{profile.email}</span>
                  </a>
                )}
                {profile?.phone && (
                  <a
                    href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-2 hover:text-[#2563EB]"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span>{profile.phone}</span>
                  </a>
                )}
                <div className="flex flex-wrap gap-3 pt-1">
                  {profile?.linkedin_url && (
                    <a
                      href={profile.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                    </a>
                  )}
                  {profile?.github_url && (
                    <a
                      href={profile.github_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      <Github className="h-3.5 w-3.5" /> GitHub
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2 border-t border-[#E5E7EB] pt-5 text-xs text-[#64748B] sm:flex-row sm:items-center">
            <p>
              {settings?.footer_text || `© ${new Date().getFullYear()} ${fullName}. Built on Zoho Catalyst.`}
            </p>
            <div className="flex items-center gap-4">
              <Link to="/privacy" className="py-1 hover:text-[#172B4D]">
                Privacy
              </Link>
              <Link to="/admin/login" className="inline-flex items-center gap-1 py-1 hover:text-[#172B4D]">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
