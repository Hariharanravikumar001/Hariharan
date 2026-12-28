import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FolderKanban, Plus, Save, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Select,
  Textarea,
  buttonVariants,
} from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import type { FeatureHighlightItem, HighlightIcon, Project, SiteProfile } from '@/types/portfolio';

const ICON_OPTIONS: Array<{ value: HighlightIcon; label: string }> = [
  { value: 'wrench', label: 'Wrench (Troubleshooting)' },
  { value: 'headphones', label: 'Headphones (Support)' },
  { value: 'server', label: 'Server (Infrastructure)' },
  { value: 'code', label: 'Code (Development)' },
  { value: 'shield', label: 'Shield (Security / RBAC)' },
  { value: 'layers', label: 'Layers (Architecture)' },
];

export function AdminFeaturesPage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<SiteProfile | null>(null);
  const [highlights, setHighlights] = useState<FeatureHighlightItem[]>([]);
  const [initialHighlights, setInitialHighlights] = useState<FeatureHighlightItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    Promise.all([
      apiRequest<SiteProfile | null>('/admin/profile'),
      apiRequest<Project[]>('/admin/projects'),
    ])
      .then(([prof, projs]) => {
        if (prof) {
          setProfile(prof);
          const list = prof.highlights || [];
          setHighlights(list);
          setInitialHighlights(list);
        }
        setProjects(projs);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load features');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const cleaned = highlights
      .map((h) => ({ ...h, title: h.title.trim(), description: h.description.trim() }))
      .filter((h) => h.title && h.description);

    if (cleaned.length === 0) {
      toast({ variant: 'error', title: 'Add at least one feature highlight with title and description.' });
      return;
    }

    setSaving(true);
    try {
      const updated = await apiRequest<SiteProfile>('/admin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...profile,
          highlights: cleaned,
        }),
      });
      setProfile(updated);
      setHighlights(updated.highlights || cleaned);
      setInitialHighlights(updated.highlights || cleaned);
      await refresh();
      toast({ variant: 'success', title: 'Homepage features saved' });
    } catch (err) {
      toast({ variant: 'error', title: 'Save failed', description: String(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setHighlights(initialHighlights);
    toast({ variant: 'info', title: 'Unsaved feature changes discarded' });
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (errorMsg) return <ErrorBanner message={errorMsg} onRetry={() => window.location.reload()} />;

  return (
    <div className="space-y-8">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B4D]">
              Features &amp; Highlights Manager
            </h1>
            <p className="text-sm text-[#64748B]">
              Edit the Professional Highlights cards shown on the Homepage and review project feature statuses.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Link to="/" target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}>
              <ExternalLink className="h-4 w-4" /> Preview Homepage
            </Link>
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Features'}
            </Button>
          </div>
        </div>

        <Card className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#172B4D]">
              Homepage Professional Highlights
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setHighlights([
                  ...highlights,
                  { icon: 'wrench', title: '', description: '' },
                ])
              }
            >
              <Plus className="h-4 w-4" /> Add Highlight
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {highlights.map((item, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F5F7FA] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="accent">Card #{idx + 1}</Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setHighlights(highlights.filter((_, i) => i !== idx))}
                    aria-label="Remove highlight"
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>

                <Select
                  label="Icon"
                  value={item.icon}
                  onChange={(e) => {
                    const next = [...highlights];
                    next[idx] = { ...item, icon: e.target.value as HighlightIcon };
                    setHighlights(next);
                  }}
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>

                <Input
                  required
                  label="Feature Title"
                  placeholder="e.g., Technical Troubleshooting"
                  value={item.title}
                  onChange={(e) => {
                    const next = [...highlights];
                    next[idx] = { ...item, title: e.target.value };
                    setHighlights(next);
                  }}
                />

                <Textarea
                  required
                  rows={3}
                  label="Description"
                  placeholder="Short explanation for recruiters..."
                  value={item.description}
                  onChange={(e) => {
                    const next = [...highlights];
                    next[idx] = { ...item, description: e.target.value };
                    setHighlights(next);
                  }}
                />
              </div>
            ))}
          </div>
        </Card>
      </form>

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B4D]">
              <FolderKanban className="h-5 w-5 text-[#2563EB]" /> Project Features Overview
            </h2>
            <p className="text-xs text-[#64748B]">
              Edit individual project feature items and completion statuses (`Completed`, `In Progress`, `Planned`) in Project Manager.
            </p>
          </div>
          <Link to="/admin/projects" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            Edit Project Features
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <div key={p.slug} className="rounded-xl border border-[#E5E7EB] p-4">
              <p className="font-display text-sm font-bold text-[#172B4D]">{p.title}</p>
              <ul className="mt-3 space-y-1.5 text-xs">
                {p.features.map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[#475569]">{f.title}</span>
                    <Badge
                      variant={
                        f.status === 'completed'
                          ? 'success'
                          : f.status === 'in_progress'
                            ? 'warning'
                            : 'outline'
                      }
                    >
                      {f.status.replace('_', ' ')}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
