import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import { Button, Card, ErrorBanner, Input, LoadingSkeleton, Textarea, buttonVariants } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest, getAssetUrl } from '@/lib/api';
import type { SiteProfile } from '@/types/portfolio';

export function AdminProfilePage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [initialProfile, setInitialProfile] = useState<SiteProfile | null>(null);
  const [profile, setProfile] = useState<SiteProfile | null>(null);
  const [rolesText, setRolesText] = useState('');
  const [strengthsText, setStrengthsText] = useState('');

  useEffect(() => {
    apiRequest<SiteProfile | null>('/admin/profile')
      .then((data) => {
        if (data) {
          setProfile(data);
          setInitialProfile(data);
          setRolesText(data.animated_roles.join(', '));
          setStrengthsText(data.strengths.join('\n'));
        }
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load profile');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleCancel = () => {
    if (!initialProfile) return;
    setProfile(initialProfile);
    setRolesText(initialProfile.animated_roles.join(', '));
    setStrengthsText(initialProfile.strengths.join('\n'));
    toast({ variant: 'info', title: 'Unsaved changes discarded' });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('folder', 'profile');
      fd.append('file', file);
      const uploaded = await apiRequest<{ object_key: string }>('/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setProfile({ ...profile, avatar_object_key: uploaded.object_key });
      toast({ variant: 'success', title: 'Avatar uploaded to Stratus' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload image',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await apiRequest<SiteProfile>('/admin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...profile,
          animated_roles: rolesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          strengths: strengthsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setProfile(updated);
      setInitialProfile(updated);
      await refresh();
      toast({ variant: 'success', title: 'Profile saved' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Validation failed',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (errorMsg) return <ErrorBanner message={errorMsg} onRetry={() => window.location.reload()} />;
  if (!profile) return <p className="text-sm text-slate-500">Profile record not initialized.</p>;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Profile &amp; About Manager</h1>
          <p className="text-sm text-slate-500">
            Update headline, career positioning, about content, learning journey, and contact links.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'outline' })}
          >
            Preview Site
          </Link>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center gap-4">
          {profile.avatar_object_key ? (
            <img
              src={getAssetUrl(profile.avatar_object_key)}
              alt="Profile preview"
              className="h-20 w-20 rounded-2xl border object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-200 font-display text-2xl font-bold dark:bg-slate-800">
              {profile.full_name.slice(0, 1)}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                <Upload className="h-4 w-4" />
                {uploading ? 'Uploading...' : 'Upload Profile Photo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
              </label>
              {profile.avatar_object_key && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setProfile({ ...profile, avatar_object_key: '' })}
                >
                  Remove Photo
                </Button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">PNG, JPG, or WebP up to 5 MB.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full Name"
            value={profile.full_name}
            onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
            required
          />
          <Input
            label="Primary Role"
            value={profile.primary_role}
            onChange={(e) => setProfile({ ...profile, primary_role: e.target.value })}
            required
          />
        </div>

        <Input
          label="Professional Headline"
          value={profile.headline}
          onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
          required
        />

        <Input
          label="Animated Role Titles (comma separated)"
          value={rolesText}
          onChange={(e) => setRolesText(e.target.value)}
        />

        <Textarea
          rows={3}
          label="Hero Introduction"
          value={profile.intro_text}
          onChange={(e) => setProfile({ ...profile, intro_text: e.target.value })}
        />

        <Textarea
          rows={4}
          label="About Summary"
          value={profile.about_summary}
          onChange={(e) => setProfile({ ...profile, about_summary: e.target.value })}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Textarea
            rows={3}
            label="Career Objectives"
            value={profile.career_objectives}
            onChange={(e) => setProfile({ ...profile, career_objectives: e.target.value })}
          />
          <Textarea
            rows={3}
            label="Technical Interests"
            value={profile.technical_interests}
            onChange={(e) => setProfile({ ...profile, technical_interests: e.target.value })}
          />
        </div>

        <Textarea
          rows={4}
          label="Key Strengths (one per line)"
          value={strengthsText}
          onChange={(e) => setStrengthsText(e.target.value)}
        />
      </Card>

      <Card className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Learning Journey Timeline</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setProfile({
                ...profile,
                learning_journey: [
                  ...profile.learning_journey,
                  { period: '', title: '', focus_area: '', description: '' },
                ],
              })
            }
          >
            <Plus className="h-4 w-4" /> Add Milestone
          </Button>
        </div>
        {profile.learning_journey.map((item, idx) => (
          <div
            key={idx}
            className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-800"
          >
            <Input
              label="Period"
              value={item.period}
              onChange={(e) => {
                const next = [...profile.learning_journey];
                next[idx] = { ...item, period: e.target.value };
                setProfile({ ...profile, learning_journey: next });
              }}
            />
            <Input
              label="Focus Area"
              value={item.focus_area}
              onChange={(e) => {
                const next = [...profile.learning_journey];
                next[idx] = { ...item, focus_area: e.target.value };
                setProfile({ ...profile, learning_journey: next });
              }}
            />
            <Input
              label="Title"
              value={item.title}
              onChange={(e) => {
                const next = [...profile.learning_journey];
                next[idx] = { ...item, title: e.target.value };
                setProfile({ ...profile, learning_journey: next });
              }}
            />
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Description"
                  value={item.description}
                  onChange={(e) => {
                    const next = [...profile.learning_journey];
                    next[idx] = { ...item, description: e.target.value };
                    setProfile({ ...profile, learning_journey: next });
                  }}
                />
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() =>
                  setProfile({
                    ...profile,
                    learning_journey: profile.learning_journey.filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </Card>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <Input
          label="Public Contact Email"
          value={profile.email}
          onChange={(e) => setProfile({ ...profile, email: e.target.value })}
        />
        <Input
          label="Location"
          value={profile.location}
          onChange={(e) => setProfile({ ...profile, location: e.target.value })}
        />
        <Input
          label="Phone"
          value={profile.phone}
          onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
        />
        <Input
          label="WhatsApp URL"
          value={profile.whatsapp_url}
          onChange={(e) => setProfile({ ...profile, whatsapp_url: e.target.value })}
        />
        <Input
          label="LinkedIn URL"
          value={profile.linkedin_url}
          onChange={(e) => setProfile({ ...profile, linkedin_url: e.target.value })}
        />
        <Input
          label="GitHub URL"
          value={profile.github_url}
          onChange={(e) => setProfile({ ...profile, github_url: e.target.value })}
        />
      </Card>
    </form>
  );
}
