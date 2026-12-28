import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Star, Trash2 } from 'lucide-react';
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
} from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import type { Skill, SkillCategory } from '@/types/portfolio';

export function AdminSkillsPage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'cat' | 'skill'; id: string; name: string } | null>(null);

  const [editingSkill, setEditingSkill] = useState<Partial<Skill>>({
    category_slug: '',
    name: '',
    description: '',
    is_featured: false,
    is_published: true,
    project_slugs: [],
  });
  const [projectSlugsInput, setProjectSlugsInput] = useState('');

  const [newCat, setNewCat] = useState({ name: '', description: '', display_order: 0 });

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    Promise.all([
      apiRequest<SkillCategory[]>('/admin/skill-categories'),
      apiRequest<Skill[]>('/admin/skills'),
    ])
      .then(([cats, sks]) => {
        setCategories(cats);
        setSkills(sks);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load skills');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/skill-categories', {
        method: 'POST',
        body: JSON.stringify(newCat),
      });
      setCatModalOpen(false);
      setNewCat({ name: '', description: '', display_order: categories.length + 1 });
      toast({ variant: 'success', title: 'Skill category added' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Error', description: String(err) });
    }
  };

  const openSkillEditor = (skill?: Skill) => {
    if (skill) {
      setEditingSkill(skill);
      setProjectSlugsInput(skill.project_slugs.join(', '));
    } else {
      setEditingSkill({
        category_slug: categories[0]?.slug || '',
        name: '',
        description: '',
        is_featured: false,
        display_order: skills.length + 1,
        is_published: true,
      });
      setProjectSlugsInput('');
    }
    setSkillModalOpen(true);
  };

  const saveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...editingSkill,
      project_slugs: projectSlugsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingSkill.ROWID) {
        await apiRequest(`/admin/skills/${editingSkill.ROWID}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/admin/skills', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setSkillModalOpen(false);
      await refresh();
      toast({ variant: 'success', title: 'Skill saved' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Error', description: String(err) });
    }
  };

  const moveSkill = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= skills.length) return;
    const prev = skills;
    const copy = [...skills];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const items = copy.map((s, i) => ({ ROWID: String(s.ROWID), display_order: i + 1 }));
    setSkills(copy);
    try {
      await apiRequest('/admin/skills/reorder', {
        method: 'PUT',
        body: JSON.stringify({ items }),
      });
    } catch (err) {
      setSkills(prev);
      toast({ variant: 'error', title: 'Reorder failed', description: String(err) });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const path =
      deleteTarget.type === 'cat'
        ? `/admin/skill-categories/${deleteTarget.id}`
        : `/admin/skills/${deleteTarget.id}`;
    try {
      await apiRequest(path, { method: 'DELETE' });
      setDeleteTarget(null);
      await refresh();
      toast({ variant: 'success', title: 'Deleted' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Delete failed', description: String(err) });
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      {errorMsg && <ErrorBanner message={errorMsg} onRetry={load} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Skills Manager</h1>
          <p className="text-sm text-slate-500">
            Manage skill categories, reorder skills, feature top competencies, and link projects.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setCatModalOpen(true)}>
            <Plus className="h-4 w-4" /> New Category
          </Button>
          <Button onClick={() => openSkillEditor()}>
            <Plus className="h-4 w-4" /> New Skill
          </Button>
        </div>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 font-display text-base font-bold">Categories ({categories.length})</h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <div
              key={c.slug}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800"
            >
              <span className="font-medium">{c.name}</span>
              <button
                type="button"
                aria-label={`Delete ${c.name}`}
                onClick={() => setDeleteTarget({ type: 'cat', id: String(c.ROWID), name: c.name })}
                className="text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Skill</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Projects</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {skills.map((s, idx) => (
                <tr key={s.ROWID || idx}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void moveSkill(idx, -1)}
                        className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void moveSkill(idx, 1)}
                        className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-1.5">
                      {s.name}
                      {s.is_featured && <Star className="h-3.5 w-3.5 text-amber-500" />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.category_slug}</td>
                  <td className="px-4 py-3 text-xs">{s.project_slugs.join(', ') || '—'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.is_published ? 'success' : 'default'}>
                      {s.is_published ? 'Published' : 'Draft'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => openSkillEditor(s)}>
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          setDeleteTarget({ type: 'skill', id: String(s.ROWID), name: s.name })
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Create Skill Category">
        <form onSubmit={saveCategory} className="space-y-4">
          <Input
            required
            label="Category Name"
            value={newCat.name}
            onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
          />
          <Textarea
            label="Description"
            value={newCat.description}
            onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Category</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title={editingSkill.ROWID ? 'Edit Skill' : 'Add Skill'}
      >
        <form onSubmit={saveSkill} className="space-y-4">
          <Select
            label="Category"
            value={editingSkill.category_slug || ''}
            onChange={(e) => setEditingSkill({ ...editingSkill, category_slug: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input
            required
            label="Skill Name"
            value={editingSkill.name || ''}
            onChange={(e) => setEditingSkill({ ...editingSkill, name: e.target.value })}
          />
          <Textarea
            label="Practical Description"
            value={editingSkill.description || ''}
            onChange={(e) => setEditingSkill({ ...editingSkill, description: e.target.value })}
          />
          <Input
            label="Linked Project Slugs (comma separated, e.g. techcare-360, itdesk-pro)"
            value={projectSlugsInput}
            onChange={(e) => setProjectSlugsInput(e.target.value)}
          />
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(editingSkill.is_featured)}
                onChange={(e) => setEditingSkill({ ...editingSkill, is_featured: e.target.checked })}
              />
              Featured Skill
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editingSkill.is_published !== false}
                onChange={(e) => setEditingSkill({ ...editingSkill, is_published: e.target.checked })}
              />
              Published
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSkillModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Skill</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Item"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
