import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  FileText,
  History,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  Modal,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { PdfPreviewModal } from '@/components/shared/PdfPreviewModal';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/utils';
import { RESUME_CATEGORIES, type ResumeRecord } from '@/types/portfolio';

export function AdminResumesPage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<ResumeRecord | null>(null);
  const [historyTarget, setHistoryTarget] = useState<ResumeRecord | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ slug: string; title: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResumeRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: RESUME_CATEGORIES[0] as string,
    target_role: 'Technical Support Engineer',
    description: '',
    is_featured: false,
    is_recommended: false,
    is_published: true,
    change_note: 'Initial upload',
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    apiRequest<ResumeRecord[]>('/admin/resumes')
      .then(setResumes)
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load resumes');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUploadNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) {
      toast({ variant: 'error', title: 'Select a PDF file first' });
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('target_role', form.target_role);
      fd.append('description', form.description);
      fd.append('is_featured', String(form.is_featured));
      fd.append('is_recommended', String(form.is_recommended));
      fd.append('is_published', String(form.is_published));
      fd.append('display_order', String(resumes.length + 1));
      fd.append('change_note', form.change_note);
      fd.append('file', pdfFile);

      await apiRequest('/admin/resumes', { method: 'POST', body: fd });
      setUploadOpen(false);
      setPdfFile(null);
      await refresh();
      toast({ variant: 'success', title: 'Resume PDF uploaded to Catalyst Stratus' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Upload failed', description: String(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget?.ROWID) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', replaceTarget.title);
      fd.append('category', replaceTarget.category);
      fd.append('target_role', replaceTarget.target_role);
      fd.append('description', replaceTarget.description);
      fd.append('is_featured', String(replaceTarget.is_featured));
      fd.append('is_recommended', String(replaceTarget.is_recommended));
      fd.append('is_published', String(replaceTarget.is_published));
      fd.append('change_note', form.change_note || 'Updated resume');
      if (pdfFile) fd.append('file', pdfFile);

      await apiRequest(`/admin/resumes/${replaceTarget.ROWID}`, { method: 'PUT', body: fd });
      setReplaceTarget(null);
      setPdfFile(null);
      await refresh();
      toast({ variant: 'success', title: 'Resume updated' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Update failed', description: String(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFlag = async (r: ResumeRecord, field: 'is_published' | 'is_featured' | 'is_recommended') => {
    if (!r.ROWID) return;
    try {
      await apiRequest(`/admin/resumes/${r.ROWID}`, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !r[field] }),
      });
      await refresh();
      toast({ variant: 'success', title: 'Resume status updated' });
      load();
    } catch (err) {
      toast({ variant: 'error', title: 'Update failed', description: String(err) });
    }
  };

  const moveResume = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= resumes.length) return;
    const prev = resumes;
    const copy = [...resumes];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setResumes(copy);
    try {
      await apiRequest('/admin/resumes/reorder', {
        method: 'PUT',
        body: JSON.stringify({
          items: copy.map((r, i) => ({ ROWID: String(r.ROWID), display_order: i + 1 })),
        }),
      });
      await refresh();
    } catch (err) {
      setResumes(prev);
      toast({ variant: 'error', title: 'Reorder failed', description: String(err) });
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-6">
      {errorMsg && <ErrorBanner message={errorMsg} onRetry={load} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Resume Manager</h1>
          <p className="text-sm text-slate-500">
            Upload role-specific PDF resumes to Catalyst Stratus, track versions &amp; downloads.
          </p>
        </div>
        <Button
          onClick={() => {
            setForm({
              title: '',
              category: RESUME_CATEGORIES[0],
              target_role: 'Technical Support Engineer',
              description: '',
              is_featured: false,
              is_recommended: false,
              is_published: true,
              change_note: 'Initial upload',
            });
            setPdfFile(null);
            setUploadOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Upload PDF Resume
        </Button>
      </div>

      {resumes.length === 0 ? (
        <EmptyState
          title="No resumes uploaded yet"
          description="Upload your first role-specific PDF resume (e.g., Technical Support Engineer Resume)."
        />
      ) : (
        <div className="space-y-4">
          {resumes.map((r, idx) => (
            <Card key={r.slug} className="p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">{r.category}</Badge>
                    <Badge variant={r.is_published ? 'success' : 'default'}>
                      {r.is_published ? 'Published' : 'Unpublished'}
                    </Badge>
                    {r.is_featured && <Badge variant="warning">Featured</Badge>}
                    {r.is_recommended && <Badge variant="accent">Recommended</Badge>}
                  </div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                    <FileText className="h-4 w-4 text-[var(--accent)]" />
                    {r.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Role: {r.target_role} · File: {r.file_name} ({formatBytes(r.file_size_bytes)}) ·
                    v{r.version_number} · Downloads: <strong>{r.download_count}</strong> · Updated{' '}
                    {formatDate(r.last_updated_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-label="Move up"
                    onClick={() => void moveResume(idx, -1)}
                    className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    onClick={() => void moveResume(idx, 1)}
                    className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewTarget({ slug: r.slug, title: r.title })}
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setReplaceTarget(r);
                      setPdfFile(null);
                      setForm((f) => ({ ...f, change_note: `v${r.version_number + 1} update` }));
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Edit / Replace PDF
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setHistoryTarget(r)}>
                    <History className="h-3.5 w-3.5" /> Versions ({r.versions?.length || 1})
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void toggleFlag(r, 'is_published')}
                  >
                    {r.is_published ? 'Unpublish' : 'Publish'}
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDeleteTarget(r)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload PDF Resume">
        <form onSubmit={handleUploadNew} className="space-y-4">
          <Input
            required
            label="Resume Title"
            placeholder="Technical Support Engineer Resume"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Select
            label="Resume Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {RESUME_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Input
            required
            label="Target Role"
            value={form.target_role}
            onChange={(e) => setForm({ ...form, target_role: e.target.value })}
          />
          <Textarea
            rows={2}
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <Input
            required
            type="file"
            accept="application/pdf,.pdf"
            label="PDF File (Max 10 MB)"
            onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
          />
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
              />
              Published
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
              />
              Featured
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_recommended}
                onChange={(e) => setForm({ ...form, is_recommended: e.target.checked })}
              />
              Recommended
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Uploading...' : 'Upload Resume'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(replaceTarget)}
        onClose={() => setReplaceTarget(null)}
        title={`Update: ${replaceTarget?.title || ''}`}
      >
        {replaceTarget && (
          <form onSubmit={handleReplace} className="space-y-4">
            <Input
              required
              label="Title"
              value={replaceTarget.title}
              onChange={(e) => setReplaceTarget({ ...replaceTarget, title: e.target.value })}
            />
            <Select
              label="Category"
              value={replaceTarget.category}
              onChange={(e) => setReplaceTarget({ ...replaceTarget, category: e.target.value })}
            >
              {RESUME_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Input
              required
              label="Target Role"
              value={replaceTarget.target_role}
              onChange={(e) => setReplaceTarget({ ...replaceTarget, target_role: e.target.value })}
            />
            <Textarea
              rows={2}
              label="Description"
              value={replaceTarget.description}
              onChange={(e) => setReplaceTarget({ ...replaceTarget, description: e.target.value })}
            />
            <Input
              type="file"
              accept="application/pdf,.pdf"
              label="Replace PDF File (optional)"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
            />
            <Input
              label="Version Change Note"
              value={form.change_note}
              onChange={(e) => setForm({ ...form, change_note: e.target.value })}
            />
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={replaceTarget.is_published}
                  onChange={(e) =>
                    setReplaceTarget({ ...replaceTarget, is_published: e.target.checked })
                  }
                />
                Published
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={replaceTarget.is_featured}
                  onChange={(e) =>
                    setReplaceTarget({ ...replaceTarget, is_featured: e.target.checked })
                  }
                />
                Featured
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={replaceTarget.is_recommended}
                  onChange={(e) =>
                    setReplaceTarget({ ...replaceTarget, is_recommended: e.target.checked })
                  }
                />
                Recommended
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReplaceTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Version History: ${historyTarget?.title || ''}`}
      >
        <div className="space-y-3">
          {(historyTarget?.versions || []).map((v) => (
            <div
              key={v.version_number}
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
            >
              <div>
                <p className="font-semibold">
                  v{v.version_number} — {v.file_name}
                </p>
                <p className="text-slate-500">
                  {v.change_note} · Uploaded by {v.uploaded_by} on {formatDate(v.uploaded_at)}
                </p>
              </div>
              <span>{formatBytes(v.file_size_bytes)}</span>
            </div>
          ))}
        </div>
      </Modal>

      <PdfPreviewModal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        slug={previewTarget?.slug || ''}
        title={previewTarget?.title || ''}
        isAdmin
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Resume"
        message={`Delete "${deleteTarget?.title}" and all version files from Catalyst Stratus?`}
        onConfirm={async () => {
          if (!deleteTarget?.ROWID) return;
          try {
            await apiRequest(`/admin/resumes/${deleteTarget.ROWID}`, { method: 'DELETE' });
            setDeleteTarget(null);
            await refresh();
            toast({ variant: 'success', title: 'Resume deleted' });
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
