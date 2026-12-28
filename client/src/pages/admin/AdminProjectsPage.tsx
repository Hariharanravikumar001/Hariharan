import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Modal,
  Select,
  Textarea,
  buttonVariants,
} from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest, getAssetUrl } from '@/lib/api';
import {
  PROJECT_FILTER_CATEGORIES,
  type FeatureStatus,
  type Project,
  type ProjectFeatureItem,
  type ProjectStatus,
} from '@/types/portfolio';

const EMPTY_PROJECT: Omit<Project, 'slug'> & { slug: string } = {
  slug: '',
  title: '',
  category: 'Technical Support',
  categories: ['Technical Support'],
  summary: '',
  problem_statement: '',
  proposed_solution: '',
  my_contribution: '',
  architecture_notes: '',
  objectives: [],
  troubleshooting_approach: '',
  tech_stack: [],
  features: [],
  challenges: [],
  troubleshooting_examples: [],
  github_url: '',
  demo_url: '',
  project_status: 'In Development',
  is_featured: false,
  is_published: true,
  display_order: 0,
};

export function AdminProjectsPage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project>(EMPTY_PROJECT);
  const [techInput, setTechInput] = useState('');
  const [objectivesInput, setObjectivesInput] = useState('');
  const [featuresList, setFeaturesList] = useState<ProjectFeatureItem[]>([]);
  const [challengesInput, setChallengesInput] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    apiRequest<Project[]>('/admin/projects')
      .then(setProjects)
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load projects');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openEditor = (p?: Project) => {
    const target = p || { ...EMPTY_PROJECT, display_order: projects.length + 1 };
    setEditing(target);
    setTechInput(target.tech_stack.join(', '));
    setObjectivesInput((target.objectives || []).join('\n'));
    setFeaturesList(
      target.features.length > 0
        ? target.features
        : [{ title: '', status: 'in_progress' }]
    );
    setChallengesInput(target.challenges.join('\n'));
    setModalOpen(true);
  };

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.title.trim()) {
      toast({ variant: 'error', title: 'Project title is required' });
      return;
    }
    setSaving(true);
    const payload = {
      ...editing,
      tech_stack: techInput.split(',').map((s) => s.trim()).filter(Boolean),
      objectives: objectivesInput.split('\n').map((s) => s.trim()).filter(Boolean),
      features: featuresList
        .map((f) => ({ title: f.title.trim(), status: f.status }))
        .filter((f) => f.title.length > 0),
      challenges: challengesInput.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editing.ROWID) {
        await apiRequest(`/admin/projects/${editing.ROWID}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/admin/projects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await refresh();
      toast({ variant: 'success', title: 'Project saved' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Save failed', description: String(err) });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (p: Project) => {
    if (!p.ROWID) return;
    try {
      await apiRequest(`/admin/projects/${p.ROWID}`, {
        method: 'PUT',
        body: JSON.stringify({ is_published: !p.is_published }),
      });
      await refresh();
      toast({
        variant: 'success',
        title: p.is_published ? 'Project unpublished' : 'Project published',
      });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Update failed', description: String(err) });
    }
  };

  const uploadScreenshot = async (project: Project, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('folder', 'projects');
      fd.append('project_slug', project.slug);
      fd.append('file', file);
      const res = await apiRequest<{ object_key: string }>('/admin/upload', {
        method: 'POST',
        body: fd,
      });
      await apiRequest(`/admin/projects/${project.slug}/images`, {
        method: 'POST',
        body: JSON.stringify({
          object_key: res.object_key,
          caption: file.name,
          alt_text: `${project.title} screenshot`,
          display_order: (project.images?.length || 0) + 1,
        }),
      });
      toast({ variant: 'success', title: 'Screenshot uploaded' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Upload failed', description: String(err) });
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-6">
      {errorMsg && <ErrorBanner message={errorMsg} onRetry={load} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B4D]">Project Manager</h1>
          <p className="text-sm text-[#64748B]">
            Manage case studies, objectives, feature statuses (completed / in progress / planned), and screenshots.
          </p>
        </div>
        <Button onClick={() => openEditor()}>
          <Plus className="h-4 w-4" /> New Project
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {projects.map((p) => (
          <Card key={p.slug} className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="accent">{p.category}</Badge>
                <Badge variant={p.is_published ? 'success' : 'default'}>
                  {p.is_published ? 'Published' : 'Unpublished'}
                </Badge>
                {p.is_featured && <Badge variant="warning">Featured</Badge>}
              </div>
              <Badge variant="outline">{p.project_status}</Badge>
            </div>

            <h2 className="font-display text-lg font-bold text-[#172B4D]">{p.title}</h2>
            <p className="line-clamp-3 text-sm text-[#475569]">{p.summary}</p>

            {p.images && p.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {p.images.map((img) => (
                  <div key={img.ROWID} className="relative h-16 w-24 overflow-hidden rounded-lg border border-[#E5E7EB]">
                    <img src={getAssetUrl(img.object_key)} alt={img.alt_text} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      aria-label="Delete screenshot"
                      onClick={async () => {
                        try {
                          await apiRequest(`/admin/projects/images/${img.ROWID}`, { method: 'DELETE' });
                          toast({ variant: 'success', title: 'Screenshot removed' });
                          load();
                        } catch (err) {
                          toast({ variant: 'error', title: 'Delete failed', description: String(err) });
                        }
                      }}
                      className="absolute right-1 top-1 rounded bg-slate-900/75 p-0.5 text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-4">
              <Button variant="outline" size="sm" onClick={() => openEditor(p)}>
                Edit Case Study
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void togglePublish(p)}>
                {p.is_published ? 'Unpublish' : 'Publish'}
              </Button>
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-[#F5F7FA]">
                <Upload className="h-3.5 w-3.5" /> Add Screenshot
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void uploadScreenshot(p, e)}
                />
              </label>
              <a
                href={`#/projects/${p.slug}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
              >
                <ExternalLink className="h-3.5 w-3.5" /> Preview
              </a>
              <Button variant="danger" size="sm" onClick={() => setDeleteTarget(p)}>
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing.ROWID ? 'Edit Project Case Study' : 'Create Project'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={saveProject} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              required
              label="Project Title *"
              placeholder="e.g., TechCare 360 — Customer Support Platform"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
            <Input
              label="URL Slug (auto-generated if blank)"
              placeholder="e.g., techcare-360"
              value={editing.slug}
              disabled={Boolean(editing.ROWID)}
              onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Primary Category"
              value={editing.category}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}
            >
              {PROJECT_FILTER_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              label="Project Status"
              value={editing.project_status}
              onChange={(e) => setEditing({ ...editing, project_status: e.target.value as ProjectStatus })}
            >
              {(['In Development', 'Completed', 'Prototype', 'Planned'] as const).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            rows={2}
            label="Project Overview"
            placeholder="Concise summary of the system and audience..."
            value={editing.summary}
            onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea
              rows={3}
              label="Problem Statement"
              placeholder="What real-world problem does this solve?"
              value={editing.problem_statement}
              onChange={(e) => setEditing({ ...editing, problem_statement: e.target.value })}
            />
            <Textarea
              rows={3}
              label="Solution Summary"
              placeholder="How does the application solve that problem?"
              value={editing.proposed_solution}
              onChange={(e) => setEditing({ ...editing, proposed_solution: e.target.value })}
            />
          </div>

          <Textarea
            rows={3}
            label="Objectives (one per line)"
            placeholder="e.g., Centralize external customer ticket lifecycles"
            value={objectivesInput}
            onChange={(e) => setObjectivesInput(e.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea
              rows={3}
              label="My Contribution"
              placeholder="What you personally designed, built, or configured..."
              value={editing.my_contribution}
              onChange={(e) => setEditing({ ...editing, my_contribution: e.target.value })}
            />
            <Textarea
              rows={3}
              label="Architecture Notes"
              placeholder="Frontend, backend APIs, Data Store, and workers..."
              value={editing.architecture_notes}
              onChange={(e) => setEditing({ ...editing, architecture_notes: e.target.value })}
            />
          </div>

          <Textarea
            rows={2}
            label="Troubleshooting Approach"
            placeholder="How diagnostic logging, retries, and root cause isolation work..."
            value={editing.troubleshooting_approach || ''}
            onChange={(e) => setEditing({ ...editing, troubleshooting_approach: e.target.value })}
          />

          <Input
            label="Technologies (comma separated)"
            placeholder="e.g., React, TypeScript, Zoho Catalyst, Express.js"
            value={techInput}
            onChange={(e) => setTechInput(e.target.value)}
          />

          <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#172B4D]">
                Features &amp; Completion Status
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFeaturesList([...featuresList, { title: '', status: 'in_progress' }])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Feature
              </Button>
            </div>
            <div className="space-y-2">
              {featuresList.map((feat, idx) => (
                <div key={idx} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Feature description..."
                    value={feat.title}
                    onChange={(e) => {
                      const next = [...featuresList];
                      next[idx] = { ...feat, title: e.target.value };
                      setFeaturesList(next);
                    }}
                    className="min-h-[38px] flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-sm text-[#172B4D]"
                  />
                  <select
                    aria-label="Feature status"
                    value={feat.status}
                    onChange={(e) => {
                      const next = [...featuresList];
                      next[idx] = { ...feat, status: e.target.value as FeatureStatus };
                      setFeaturesList(next);
                    }}
                    className="min-h-[38px] rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172B4D]"
                  >
                    <option value="completed">Completed</option>
                    <option value="in_progress">In Progress</option>
                    <option value="planned">Planned</option>
                  </select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setFeaturesList(featuresList.filter((_, i) => i !== idx))}
                    aria-label="Remove feature"
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <Textarea
            rows={3}
            label="Implementation Challenges (one per line)"
            value={challengesInput}
            onChange={(e) => setChallengesInput(e.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="GitHub URL (leave blank if private/unavailable)"
              placeholder="https://github.com/username/repo"
              value={editing.github_url}
              onChange={(e) => setEditing({ ...editing, github_url: e.target.value })}
            />
            <Input
              label="Live Demo URL (leave blank if unavailable)"
              placeholder="https://..."
              value={editing.demo_url}
              onChange={(e) => setEditing({ ...editing, demo_url: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap gap-5 text-sm text-[#172B4D]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editing.is_featured}
                onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
              />
              Featured on Homepage
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editing.is_published}
                onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
              />
              Published
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5E7EB] pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            {editing.slug && (
              <a
                href={`#/projects/${editing.slug}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'outline' })}
              >
                <ExternalLink className="h-4 w-4" /> Preview
              </a>
            )}
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Delete "${deleteTarget?.title}" permanently?`}
        onConfirm={async () => {
          if (!deleteTarget?.ROWID) return;
          try {
            await apiRequest(`/admin/projects/${deleteTarget.ROWID}`, { method: 'DELETE' });
            await refresh();
            toast({ variant: 'success', title: 'Project deleted' });
            setDeleteTarget(null);
            load();
          } catch (err) {
            toast({ variant: 'error', title: 'Delete failed', description: String(err) });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
