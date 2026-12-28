import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAssetUrl } from '@/lib/api';
import { ACCENT_COLORS } from '@/lib/utils';
import type { ResumeRecord, SiteProfile, SiteSettings } from '@/types/portfolio';

interface BootstrapResponse {
  profile: SiteProfile | null;
  settings: SiteSettings | null;
  stats: {
    published_projects: number;
    published_resumes: number;
    published_certifications: number;
  };
}

interface PortfolioContextValue {
  profile: SiteProfile | null;
  settings: SiteSettings | null;
  resumes: ResumeRecord[];
  stats: BootstrapResponse['stats'];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let meta = document.querySelector(`meta[${attr}="${key}"]`);
  if (!content) {
    if (meta) meta.remove();
    return;
  }
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function PortfolioProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<SiteProfile | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [stats, setStats] = useState<BootstrapResponse['stats']>({
    published_projects: 0,
    published_resumes: 0,
    published_certifications: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applySeo = useCallback((nextSettings: SiteSettings | null) => {
    const root = document.documentElement;
    const mode = nextSettings?.theme_mode || 'light';
    const prefersDark =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark);

    root.classList.toggle('dark', isDark);
    root.dataset.themeMode = mode;

    const accent = ACCENT_COLORS[nextSettings?.accent_color || 'blue'] || ACCENT_COLORS.blue;
    root.style.setProperty('--accent', accent.hex);
    root.style.setProperty('--accent-soft', accent.soft);

    if (nextSettings?.seo_title) {
      document.title = nextSettings.seo_title;
    }
    if (nextSettings?.seo_description !== undefined) {
      upsertMetaTag('name', 'description', nextSettings.seo_description);
    }
    upsertMetaTag(
      'name',
      'robots',
      nextSettings?.indexing_enabled === false ? 'noindex, nofollow' : 'index, follow'
    );
    upsertCanonical(nextSettings?.canonical_url || '');
    upsertMetaTag('property', 'og:title', nextSettings?.og_title || nextSettings?.seo_title || '');
    upsertMetaTag(
      'property',
      'og:description',
      nextSettings?.og_description || nextSettings?.seo_description || ''
    );
    upsertMetaTag(
      'property',
      'og:image',
      nextSettings?.og_image_key ? getAssetUrl(nextSettings.og_image_key) : ''
    );
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, resumeList] = await Promise.all([
        apiRequest<BootstrapResponse>('/portfolio/bootstrap'),
        apiRequest<ResumeRecord[]>('/portfolio/resumes').catch(() => [] as ResumeRecord[]),
      ]);
      setProfile(data?.profile ?? null);
      setSettings(data?.settings ?? null);
      setResumes(Array.isArray(resumeList) ? resumeList : []);
      setStats(
        data?.stats ?? {
          published_projects: 0,
          published_resumes: 0,
          published_certifications: 0,
        }
      );
      applySeo(data?.settings ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portfolio configuration.');
    } finally {
      setLoading(false);
    }
  }, [applySeo]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (settings?.theme_mode !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applySeo(settings);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [settings, applySeo]);

  return (
    <PortfolioContext.Provider value={{ profile, settings, resumes, stats, loading, error, refresh }}>
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return ctx;
}
