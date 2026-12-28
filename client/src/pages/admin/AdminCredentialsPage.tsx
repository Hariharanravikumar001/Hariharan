import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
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
import type {
  CertificationRecord,
  EducationRecord,
  ExperienceRecord,
  ExperienceRecordType,
  TestimonialRecord,
} from '@/types/portfolio';

type Tab = 'education' | 'certifications' | 'experience' | 'testimonials';

export function AdminCredentialsPage() {
  const { toast } = useToast();
  const { refresh } = usePortfolio();
  const [tab, setTab] = useState<Tab>('education');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [education, setEducation] = useState<EducationRecord[]>([]);
  const [certs, setCerts] = useState<CertificationRecord[]>([]);
  const [experience, setExperience] = useState<ExperienceRecord[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ endpoint: string; name: string } | null>(null);

  const [eduModal, setEduModal] = useState<Partial<EducationRecord> | null>(null);
  const [courseworkText, setCourseworkText] = useState('');
  const [achievementsText, setAchievementsText] = useState('');

  const [certModal, setCertModal] = useState<Partial<CertificationRecord> | null>(null);

  const [expModal, setExpModal] = useState<Partial<ExperienceRecord> | null>(null);
  const [highlightsText, setHighlightsText] = useState('');

  const [testModal, setTestModal] = useState<Partial<TestimonialRecord> | null>(null);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    Promise.all([
      apiRequest<EducationRecord[]>('/admin/education'),
      apiRequest<CertificationRecord[]>('/admin/certifications'),
      apiRequest<ExperienceRecord[]>('/admin/experience'),
      apiRequest<TestimonialRecord[]>('/admin/testimonials'),
    ])
      .then(([ed, ce, ex, te]) => {
        setEducation(ed);
        setCerts(ce);
        setExperience(ex);
        setTestimonials(te);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load credentials');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openEduModal = (ed?: EducationRecord) => {
    const target = ed || {
      degree: '',
      department: '',
      college: '',
      university: '',
      graduation_year: '2026',
      achievements: [],
      coursework: [],
      display_order: education.length + 1,
      is_published: true,
    };
    setEduModal(target);
    setCourseworkText((target.coursework || []).join(', '));
    setAchievementsText((target.achievements || []).join('\n'));
  };

  const openExpModal = (ex?: ExperienceRecord) => {
    const target = ex || {
      record_type: 'Academic Project' as ExperienceRecordType,
      title: '',
      organization: '',
      location: '',
      start_date: '',
      end_date: '',
      is_current: false,
      description: '',
      highlights: [],
      display_order: experience.length + 1,
      is_published: true,
    };
    setExpModal(target);
    setHighlightsText((target.highlights || []).join('\n'));
  };

  const uploadCertFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !certModal) return;
    try {
      const fd = new FormData();
      fd.append('folder', 'certificates');
      fd.append('file', file);
      const res = await apiRequest<{ object_key: string; content_type: string }>('/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setCertModal({ ...certModal, file_object_key: res.object_key, file_mime: res.content_type });
      toast({ variant: 'success', title: 'Certificate uploaded' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B4D]">
            Education, Certifications, Experience &amp; Testimonials
          </h1>
          <p className="text-sm text-[#64748B]">
            Manage verified credentials cleanly without fabricating records.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['education', 'Education'],
              ['certifications', 'Certifications'],
              ['experience', 'Experience'],
              ['testimonials', 'Testimonials'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === id
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F5F7FA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} onRetry={load} />}

      {tab === 'education' && (
        <div className="space-y-4">
          <Button onClick={() => openEduModal()}>
            <Plus className="h-4 w-4" /> Add Education
          </Button>
          {education.map((ed) => (
            <Card key={ed.ROWID} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-[#172B4D]">{ed.degree}</h2>
                  <Badge variant={ed.is_published ? 'success' : 'default'}>
                    {ed.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B]">
                  {ed.department} · Class of {ed.graduation_year}
                  {ed.college ? ` · ${ed.college}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openEduModal(ed)}>
                  Edit
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setDeleteTarget({ endpoint: `/admin/education/${ed.ROWID}`, name: ed.degree })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'certifications' && (
        <div className="space-y-4">
          <Button
            onClick={() =>
              setCertModal({
                title: '',
                issuing_org: '',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                verification_url: '',
                file_object_key: '',
                file_mime: '',
                display_order: certs.length + 1,
                is_published: true,
              })
            }
          >
            <Plus className="h-4 w-4" /> Add Certification
          </Button>
          {certs.map((c) => (
            <Card key={c.ROWID} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-[#172B4D]">{c.title}</h2>
                  <Badge variant={c.is_published ? 'success' : 'default'}>
                    {c.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B]">
                  {c.issuing_org} · ID: {c.credential_id || '—'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setCertModal(c)}>
                  Edit
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setDeleteTarget({
                      endpoint: `/admin/certifications/${c.ROWID}`,
                      name: c.title,
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'experience' && (
        <div className="space-y-4">
          <Button onClick={() => openExpModal()}>
            <Plus className="h-4 w-4" /> Add Experience
          </Button>
          {experience.map((ex) => (
            <Card key={ex.ROWID} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">{ex.record_type}</Badge>
                  <Badge variant={ex.is_published ? 'success' : 'default'}>
                    {ex.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <h2 className="mt-1 font-display font-bold text-[#172B4D]">{ex.title}</h2>
                <p className="text-xs text-[#64748B]">{ex.organization}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openExpModal(ex)}>
                  Edit
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setDeleteTarget({ endpoint: `/admin/experience/${ex.ROWID}`, name: ex.title })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'testimonials' && (
        <div className="space-y-4">
          <Button
            onClick={() =>
              setTestModal({
                author_name: '',
                author_role: '',
                organization: '',
                quote: '',
                relationship: '',
                is_verified: false,
                is_published: false,
                display_order: testimonials.length + 1,
              })
            }
          >
            <Plus className="h-4 w-4" /> Add Genuine Testimonial
          </Button>
          {testimonials.map((t) => (
            <Card key={t.ROWID} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-[#172B4D]">{t.author_name}</h2>
                  <Badge variant={t.is_published ? 'success' : 'default'}>
                    {t.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B]">{t.quote}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setTestModal(t)}>
                  Edit
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setDeleteTarget({
                      endpoint: `/admin/testimonials/${t.ROWID}`,
                      name: t.author_name,
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Education Modal */}
      <Modal open={Boolean(eduModal)} onClose={() => setEduModal(null)} title="Education Record">
        {eduModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                const payload = {
                  ...eduModal,
                  coursework: courseworkText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  achievements: achievementsText
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                };
                if (eduModal.ROWID) {
                  await apiRequest(`/admin/education/${eduModal.ROWID}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                  });
                } else {
                  await apiRequest('/admin/education', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                }
                toast({ variant: 'success', title: 'Education record saved' });
                setEduModal(null);
                load();
              } catch (err) {
                toast({
                  variant: 'error',
                  title: 'Save failed',
                  description: err instanceof Error ? err.message : String(err),
                });
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-3"
          >
            <Input
              required
              label="Degree"
              value={eduModal.degree || ''}
              onChange={(e) => setEduModal({ ...eduModal, degree: e.target.value })}
            />
            <Input
              required
              label="Department"
              value={eduModal.department || ''}
              onChange={(e) => setEduModal({ ...eduModal, department: e.target.value })}
            />
            <Input
              label="College (Optional)"
              placeholder="e.g., XYZ College of Engineering"
              value={eduModal.college || ''}
              onChange={(e) => setEduModal({ ...eduModal, college: e.target.value })}
            />
            <Input
              label="University (Optional)"
              placeholder="e.g., Anna University"
              value={eduModal.university || ''}
              onChange={(e) => setEduModal({ ...eduModal, university: e.target.value })}
            />
            <Input
              required
              label="Graduation Year"
              placeholder="e.g., 2026"
              value={eduModal.graduation_year || ''}
              onChange={(e) => setEduModal({ ...eduModal, graduation_year: e.target.value })}
            />
            <Textarea
              label="Coursework (comma separated)"
              placeholder="Operating Systems, Computer Networks, DBMS"
              value={courseworkText}
              onChange={(e) => setCourseworkText(e.target.value)}
            />
            <Textarea
              label="Achievements (one per line)"
              value={achievementsText}
              onChange={(e) => setAchievementsText(e.target.value)}
            />
            <label className="flex items-center gap-2 text-sm text-[#172B4D]">
              <input
                type="checkbox"
                checked={eduModal.is_published !== false}
                onChange={(e) => setEduModal({ ...eduModal, is_published: e.target.checked })}
              />
              Published
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEduModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Education'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Certification Modal */}
      <Modal
        open={Boolean(certModal)}
        onClose={() => setCertModal(null)}
        title="Certification Record"
      >
        {certModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                if (certModal.ROWID) {
                  await apiRequest(`/admin/certifications/${certModal.ROWID}`, {
                    method: 'PUT',
                    body: JSON.stringify(certModal),
                  });
                } else {
                  await apiRequest('/admin/certifications', {
                    method: 'POST',
                    body: JSON.stringify(certModal),
                  });
                }
                await refresh();
                toast({ variant: 'success', title: 'Certification saved' });
                setCertModal(null);
                load();
              } catch (err) {
                toast({
                  variant: 'error',
                  title: 'Save failed',
                  description: err instanceof Error ? err.message : String(err),
                });
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-3"
          >
            <Input
              required
              label="Title"
              value={certModal.title || ''}
              onChange={(e) => setCertModal({ ...certModal, title: e.target.value })}
            />
            <Input
              required
              label="Issuing Organization"
              value={certModal.issuing_org || ''}
              onChange={(e) => setCertModal({ ...certModal, issuing_org: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Issue Date"
                value={certModal.issue_date || ''}
                onChange={(e) => setCertModal({ ...certModal, issue_date: e.target.value })}
              />
              <Input
                label="Expiry Date"
                value={certModal.expiry_date || ''}
                onChange={(e) => setCertModal({ ...certModal, expiry_date: e.target.value })}
              />
            </div>
            <Input
              label="Credential ID"
              value={certModal.credential_id || ''}
              onChange={(e) => setCertModal({ ...certModal, credential_id: e.target.value })}
            />
            <Input
              label="Verification URL"
              value={certModal.verification_url || ''}
              onChange={(e) => setCertModal({ ...certModal, verification_url: e.target.value })}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs text-[#172B4D] hover:bg-[#F5F7FA]">
              <Upload className="h-4 w-4" /> Upload Certificate (PDF/Image)
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={uploadCertFile}
              />
            </label>
            {certModal.file_object_key && (
              <p className="text-xs text-emerald-600">Attached: {certModal.file_object_key}</p>
            )}
            <label className="flex items-center gap-2 text-sm text-[#172B4D]">
              <input
                type="checkbox"
                checked={certModal.is_published !== false}
                onChange={(e) => setCertModal({ ...certModal, is_published: e.target.checked })}
              />
              Published
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCertModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Certification'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Experience Modal */}
      <Modal open={Boolean(expModal)} onClose={() => setExpModal(null)} title="Experience Record">
        {expModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                const payload = {
                  ...expModal,
                  highlights: highlightsText
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                };
                if (expModal.ROWID) {
                  await apiRequest(`/admin/experience/${expModal.ROWID}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                  });
                } else {
                  await apiRequest('/admin/experience', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                }
                toast({ variant: 'success', title: 'Experience record saved' });
                setExpModal(null);
                load();
              } catch (err) {
                toast({
                  variant: 'error',
                  title: 'Save failed',
                  description: err instanceof Error ? err.message : String(err),
                });
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-3"
          >
            <Select
              label="Record Type"
              value={expModal.record_type || 'Academic Project'}
              onChange={(e) =>
                setExpModal({ ...expModal, record_type: e.target.value as ExperienceRecordType })
              }
            >
              {(
                ['Employment', 'Internship', 'Training', 'Academic Project', 'Personal Project'] as const
              ).map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </Select>
            <Input
              required
              label="Role / Title"
              value={expModal.title || ''}
              onChange={(e) => setExpModal({ ...expModal, title: e.target.value })}
            />
            <Input
              required
              label="Organization / Context"
              value={expModal.organization || ''}
              onChange={(e) => setExpModal({ ...expModal, organization: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Start Date"
                value={expModal.start_date || ''}
                onChange={(e) => setExpModal({ ...expModal, start_date: e.target.value })}
              />
              <Input
                label="End Date"
                value={expModal.end_date || ''}
                onChange={(e) => setExpModal({ ...expModal, end_date: e.target.value })}
              />
            </div>
            <Textarea
              rows={3}
              label="Description"
              value={expModal.description || ''}
              onChange={(e) => setExpModal({ ...expModal, description: e.target.value })}
            />
            <Textarea
              rows={3}
              label="Highlights (one per line)"
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
            />
            <label className="flex items-center gap-2 text-sm text-[#172B4D]">
              <input
                type="checkbox"
                checked={expModal.is_published !== false}
                onChange={(e) => setExpModal({ ...expModal, is_published: e.target.checked })}
              />
              Published
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setExpModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Record'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Testimonial Modal */}
      <Modal
        open={Boolean(testModal)}
        onClose={() => setTestModal(null)}
        title="Testimonial Record"
      >
        {testModal && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if ((testModal.quote || '').trim().length < 10) {
                toast({ variant: 'error', title: 'Quote must be at least 10 characters.' });
                return;
              }
              setSaving(true);
              try {
                if (testModal.ROWID) {
                  await apiRequest(`/admin/testimonials/${testModal.ROWID}`, {
                    method: 'PUT',
                    body: JSON.stringify(testModal),
                  });
                } else {
                  await apiRequest('/admin/testimonials', {
                    method: 'POST',
                    body: JSON.stringify(testModal),
                  });
                }
                toast({ variant: 'success', title: 'Testimonial saved' });
                setTestModal(null);
                load();
              } catch (err) {
                toast({
                  variant: 'error',
                  title: 'Save failed',
                  description: err instanceof Error ? err.message : String(err),
                });
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-3"
          >
            <Input
              required
              label="Author Name"
              value={testModal.author_name || ''}
              onChange={(e) => setTestModal({ ...testModal, author_name: e.target.value })}
            />
            <Input
              label="Role & Organization"
              value={testModal.author_role || ''}
              onChange={(e) => setTestModal({ ...testModal, author_role: e.target.value })}
            />
            <Textarea
              required
              rows={3}
              label="Genuine Endorsement Quote (min 10 characters)"
              value={testModal.quote || ''}
              onChange={(e) => setTestModal({ ...testModal, quote: e.target.value })}
            />
            <div className="flex gap-4 text-sm text-[#172B4D]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(testModal.is_verified)}
                  onChange={(e) => setTestModal({ ...testModal, is_verified: e.target.checked })}
                />
                Verified Authentic
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(testModal.is_published)}
                  onChange={(e) => setTestModal({ ...testModal, is_published: e.target.checked })}
                />
                Published
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setTestModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Testimonial'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Record"
        message={`Delete "${deleteTarget?.name}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await apiRequest(deleteTarget.endpoint, { method: 'DELETE' });
            await refresh();
            toast({ variant: 'success', title: 'Record deleted' });
            setDeleteTarget(null);
            load();
          } catch (err) {
            toast({
              variant: 'error',
              title: 'Delete failed',
              description: err instanceof Error ? err.message : String(err),
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
