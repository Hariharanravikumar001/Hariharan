import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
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
    root.classList.remove('dark');
    root.style.setProperty('--accent', '#2563eb');
    root.style.setProperty('--accent-soft', '#eff6ff');

    if (nextSettings?.seo_title) {
      document.title = nextSettings.seo_title;
    }
    if (nextSettings?.seo_description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', nextSettings.seo_description);
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, resumeList] = await Promise.all([
        apiRequest<BootstrapResponse>('/portfolio/bootstrap'),
        apiRequest<ResumeRecord[]>('/portfolio/resumes').catch(() => [] as ResumeRecord[]),
      ]);
      setProfile(data.profile);
      setSettings(data.settings);
      setResumes(resumeList);
      setStats(data.stats);
      applySeo(data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portfolio configuration.');
    } finally {
      setLoading(false);
    }
  }, [applySeo]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
