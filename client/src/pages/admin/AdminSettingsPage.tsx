import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Globe, KeyRound, Save, Upload } from 'lucide-react';
import { Button, Card, ErrorBanner, Input, LoadingSkeleton, Select, Textarea, buttonVariants } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { API_BASE, apiRequest, getAssetUrl } from '@/lib/api';
import { ACCENT_COLORS } from '@/lib/utils';
import type { SectionConfigItem, SiteSettings, ThemeMode } from '@/types/portfolio';

const DEFAULT_SECTION_ORDER: SectionConfigItem[] = [
  { id: 'hero', label: 'Hero', visible: true },
  { id: 'highlights', label: 'Features & Highlights', visible: true },
  { id: 'about', label: 'About & Education', visible: true },
  { id: 'skills', label: 'Technical Skills', visible: true },
  { id: 'projects', label: 'Featured Projects', visible: true },
  { id: 'certifications', label: 'Certifications', visible: true },
  { id: 'resumes', label: 'Resumes', visible: true },
  { id: 'contact', label: 'Contact', visible: true },
];

function normalizeSectionOrder(items?: SectionConfigItem[]): SectionConfigItem[] {
  const validIds = new Set(DEFAULT_SECTION_ORDER.map((s) => s.id));
  const labelMap = new Map(DEFAULT_SECTION_ORDER.map((s) => [s.id, s.label]));
  const filtered = (items || [])
    .filter((item) => validIds.has(item.id))
    .map((item) => ({
      id: item.id,
      label: labelMap.get(item.id) || item.label,
      visible: item.visible,
    }));
  if (filtered.length === 0) return [...DEFAULT_SECTION_ORDER];
  const merged = [...filtered];
  if (!merged.some((s) => s.id === 'highlights')) {
    const heroIdx = merged.findIndex((s) => s.id === 'hero');
    merged.splice(heroIdx >= 0 ? heroIdx + 1 : 0, 0, DEFAULT_SECTION_ORDER[1]);
  }
  for (const def of DEFAULT_SECTION_ORDER) {
    if (!merged.some((s) => s.id === def.id)) {
      merged.push({ ...def });
    }
  }
  return merged;
}

export function AdminSettingsPage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);
  const [secEmail, setSecEmail] = useState('');
  const [secRegNo, setSecRegNo] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [savingSec, setSavingSec] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<SiteSettings>('/admin/settings'),
      apiRequest<{ email: string; registered_number: string }>('/admin/security').catch(() => null),
    ])
      .then(([s, sec]) => {
        if (s) {
          setSettings({
            ...s,
            section_order: normalizeSectionOrder(s.section_order),
          });
        }
        if (sec) {
          setSecEmail(sec.email);
          setSecRegNo(sec.registered_number);
        }
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load settings');
      })
      .finally(() => setLoading(false));
  }, []);

  const saveSecurity = async () => {
    if (!secEmail.trim() || !secRegNo.trim()) {
      toast({ variant: 'error', title: 'Email ID and Registered Number are required' });
      return;
    }
    if (newPin && !/^\d{6}$/.test(newPin)) {
      toast({ variant: 'error', title: 'New PIN must be exactly 6 digits' });
      return;
    }
    setSavingSec(true);
    try {
      await apiRequest('/admin/security', {
        method: 'PUT',
        body: JSON.stringify({
          email: secEmail.trim(),
          registered_number: secRegNo.trim(),
          current_pin: currentPin.trim() || undefined,
          new_pin: newPin.trim() || undefined,
        }),
      });
      setCurrentPin('');
      setNewPin('');
      toast({ variant: 'success', title: 'Admin PIN & login credentials updated' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Security update failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSavingSec(false);
    }
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    if (!settings) return;
    const target = idx + dir;
    if (target < 0 || target >= settings.section_order.length) return;
    const copy = [...settings.section_order];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSettings({ ...settings, section_order: copy });
  };

  const uploadOgImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !settings) return;
    setUploadingOg(true);
    try {
      const fd = new FormData();
      fd.append('folder', 'seo');
      fd.append('file', file);
      const res = await apiRequest<{ object_key: string }>('/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setSettings({ ...settings, og_image_key: res.object_key });
      toast({ variant: 'success', title: 'OG social image uploaded — click Save Settings to publish' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'OG image upload failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setUploadingOg(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const updated = await apiRequest<SiteSettings>('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings({
        ...updated,
        section_order: normalizeSectionOrder(updated.section_order),
      });
      await refresh();
      toast({ variant: 'success', title: 'Appearance & SEO settings saved' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (errorMsg) return <ErrorBanner message={errorMsg} onRetry={() => window.location.reload()} />;
  if (!settings) return null;

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Appearance &amp; SEO Manager</h1>
          <p className="text-sm text-slate-500">
            Configure theme, accent color, homepage section order/visibility, and SEO metadata.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'outline' })}
          >
            <ExternalLink className="h-4 w-4" /> Preview Site
          </Link>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-base font-bold">Website Appearance</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Default Theme Mode"
              value={settings.theme_mode}
              onChange={(e) =>
                setSettings({ ...settings, theme_mode: e.target.value as ThemeMode })
              }
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </Select>
            <Select
              label="Accent Color"
              value={settings.accent_color}
              onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
            >
              {Object.keys(ACCENT_COLORS).map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </Select>
          </div>
          <Textarea
            rows={2}
            label="Footer Text"
            value={settings.footer_text}
            onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
          />

          <div className="space-y-2 pt-2">
            <p className="text-sm font-medium">Homepage Section Visibility &amp; Ordering</p>
            {settings.section_order.map((sec, idx) => (
              <div
                key={sec.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800"
              >
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={sec.visible}
                    onChange={(e) => {
                      const copy = [...settings.section_order];
                      copy[idx] = { ...sec, visible: e.target.checked };
                      setSettings({ ...settings, section_order: copy });
                    }}
                  />
                  <span>{sec.label}</span>
                </label>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveSection(idx, -1)}
                    className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, 1)}
                    className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <Globe className="h-4 w-4 text-[var(--accent)]" /> SEO &amp; Social Sharing
          </h2>
          <Input
            label="Page Title"
            value={settings.seo_title}
            onChange={(e) => setSettings({ ...settings, seo_title: e.target.value })}
          />
          <Textarea
            rows={2}
            label="Meta Description"
            value={settings.seo_description}
            onChange={(e) => setSettings({ ...settings, seo_description: e.target.value })}
          />
          <Input
            label="Canonical URL"
            placeholder="https://hariharan-60091650180.development.catalystserverless.in"
            value={settings.canonical_url}
            onChange={(e) => setSettings({ ...settings, canonical_url: e.target.value })}
          />
          <Input
            label="Open Graph Title"
            value={settings.og_title}
            onChange={(e) => setSettings({ ...settings, og_title: e.target.value })}
          />
          <Textarea
            rows={2}
            label="Open Graph Description"
            value={settings.og_description}
            onChange={(e) => setSettings({ ...settings, og_description: e.target.value })}
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50">
              <Upload className="h-4 w-4" /> {uploadingOg ? 'Uploading...' : 'Upload Social OG Image'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingOg}
                className="hidden"
                onChange={uploadOgImage}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.indexing_enabled}
                onChange={(e) => setSettings({ ...settings, indexing_enabled: e.target.checked })}
              />
              Allow Search Engine Indexing
            </label>
          </div>

          {/* Live Social Share Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Social Sharing Preview
            </p>
            {settings.og_image_key && (
              <img
                src={getAssetUrl(settings.og_image_key)}
                alt="OG preview"
                className="mb-2 h-32 w-full rounded-lg object-cover"
              />
            )}
            <p className="font-display text-sm font-bold text-blue-700 dark:text-blue-400">
              {settings.og_title || settings.seo_title}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {settings.og_description || settings.seo_description}
            </p>
          </div>

          <div className="flex gap-3 text-xs">
            <a
              href={`${API_BASE}/portfolio/sitemap.xml`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent)] hover:underline"
            >
              View sitemap.xml
            </a>
            <a
              href={`${API_BASE}/portfolio/robots.txt`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent)] hover:underline"
            >
              View robots.txt
            </a>
          </div>
        </Card>
      </div>

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#172B4D]">
              <KeyRound className="h-4 w-4 text-[#2563EB]" /> Admin Login Security (6-Digit PIN &amp; Registered Number)
            </h2>
            <p className="text-xs text-[#64748B]">
              Manage the Registered Number, Email ID (used for SMTP OTP), and 6-digit login PIN stored in Catalyst Data Store.
            </p>
          </div>
          <Button type="button" variant="outline" disabled={savingSec} onClick={() => void saveSecurity()}>
            <Save className="h-4 w-4" /> {savingSec ? 'Updating...' : 'Update Credentials'}
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Admin Email ID (for SMTP OTP)"
            type="email"
            value={secEmail}
            onChange={(e) => setSecEmail(e.target.value)}
          />
          <Input
            label="Registered Number"
            value={secRegNo}
            onChange={(e) => setSecRegNo(e.target.value)}
          />
          <Input
            label="Current 6-Digit PIN (if changing PIN)"
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={currentPin}
            onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <Input
            label="New 6-Digit PIN (optional)"
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </div>
      </Card>
    </form>
  );
}
