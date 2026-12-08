import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Github, Linkedin, Mail, Phone, Send } from 'lucide-react';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';
import { ENQUIRY_TYPES } from '@/types/portfolio';

interface FieldErrors {
  full_name?: string;
  email?: string;
  message?: string;
}

export function ContactFormCard() {
  const { profile } = usePortfolio();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<{
    reference_id: string;
    message: string;
  } | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    enquiry_type: ENQUIRY_TYPES[0] as string,
    message: '',
    website_url: '', // honeypot
  });

  const validateForm = (): boolean => {
    const next: FieldErrors = {};
    if (form.full_name.trim().length < 2) {
      next.full_name = 'Please enter your name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.message.trim().length < 10) {
      next.message = 'Please enter a message of at least 10 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        reference_id: string;
        message: string;
      }>('/portfolio/contact', {
        method: 'POST',
        body: JSON.stringify({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          enquiry_type: form.enquiry_type,
          message: form.message.trim(),
          consent_accepted: true,
          website_url: form.website_url,
        }),
      });
      setSubmittedRef({ reference_id: res.reference_id, message: res.message });
      setErrors({});
      toast({
        variant: 'success',
        title: 'Message Sent',
        description: `Reference ID: ${res.reference_id}`,
      });
      setForm({
        full_name: '',
        email: '',
        enquiry_type: ENQUIRY_TYPES[0],
        message: '',
        website_url: '',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message right now.';
      toast({
        variant: 'error',
        title: 'Could not send message',
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-7">
        {submittedRef ? (
          <Card className="border-emerald-200 bg-emerald-50/40 p-6 sm:p-8">
            <CheckCircle2 className="h-9 w-9 text-emerald-600" />
            <h3 className="mt-3 font-display text-xl font-bold text-[#172B4D]">
              Message Received
            </h3>
            <p className="mt-2 text-sm text-[#475569]">{submittedRef.message}</p>
            <div className="mt-4 rounded-lg border border-emerald-200 bg-white px-4 py-3 font-mono text-sm text-[#172B4D]">
              Reference ID: <strong>{submittedRef.reference_id}</strong>
            </div>
            <Button className="mt-5" variant="outline" onClick={() => setSubmittedRef(null)}>
              Send Another Message
            </Button>
          </Card>
        ) : (
          <Card className="p-6 sm:p-8">
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="hidden" aria-hidden="true">
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website_url}
                  onChange={(e) => setForm({ ...form, website_url: e.target.value })}
                  name="website_url"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  required
                  label="Name"
                  placeholder="Your full name"
                  value={form.full_name}
                  error={errors.full_name}
                  onChange={(e) => {
                    setForm({ ...form, full_name: e.target.value });
                    if (errors.full_name) setErrors({ ...errors, full_name: undefined });
                  }}
                />
                <Input
                  required
                  type="email"
                  label="Email"
                  placeholder="you@company.com"
                  value={form.email}
                  error={errors.email}
                  onChange={(e) => {
                    setForm({ ...form, email: e.target.value });
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                />
              </div>

              <Select
                label="Enquiry type"
                value={form.enquiry_type}
                onChange={(e) => setForm({ ...form, enquiry_type: e.target.value })}
              >
                {ENQUIRY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>

              <Textarea
                required
                rows={4}
                label="Message"
                placeholder="Share role details, interview availability, or your enquiry..."
                value={form.message}
                error={errors.message}
                onChange={(e) => {
                  setForm({ ...form, message: e.target.value });
                  if (errors.message) setErrors({ ...errors, message: undefined });
                }}
              />

              <Button type="submit" disabled={submitting} size="lg" className="w-full sm:w-auto">
                <Send className="h-4 w-4" />
                {submitting ? 'Sending...' : 'Send Message'}
              </Button>
            </form>
          </Card>
        )}
      </div>

      <div className="min-w-0 lg:col-span-5">
        <Card className="space-y-3 overflow-hidden p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-[#172B4D]">Contact Details</h3>
          <p className="text-sm text-[#475569]">
            Reach out directly using the details below.
          </p>

          {/* Email ID */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Email ID
            </p>
            {profile?.email ? (
              <a
                href={`mailto:${profile.email}`}
                className="mt-1 flex min-h-[32px] w-full min-w-0 items-center gap-2 text-sm font-medium text-[#172B4D] hover:text-[#2563EB]"
              >
                <Mail className="h-4 w-4 shrink-0 text-[#2563EB]" />
                <span className="min-w-0 flex-1 break-all">{profile.email}</span>
              </a>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#64748B]">
                <Mail className="h-4 w-4 shrink-0" /> Not provided yet
              </p>
            )}
          </div>

          {/* Phone Number */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Phone Number
            </p>
            {profile?.phone ? (
              <a
                href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                className="mt-1 flex min-h-[32px] w-full min-w-0 items-center gap-2 text-sm font-medium text-[#172B4D] hover:text-[#2563EB]"
              >
                <Phone className="h-4 w-4 shrink-0 text-[#2563EB]" />
                <span className="min-w-0 flex-1 break-all">{profile.phone}</span>
              </a>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#64748B]">
                <Phone className="h-4 w-4 shrink-0" /> Not provided yet
              </p>
            )}
          </div>

          {/* GitHub */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              GitHub
            </p>
            {profile?.github_url ? (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 flex min-h-[32px] w-full min-w-0 items-center justify-between gap-2 text-sm font-medium text-[#172B4D] hover:text-[#2563EB]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Github className="h-4 w-4 shrink-0 text-[#172B4D]" />
                  <span className="min-w-0 truncate">{profile.github_url}</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
              </a>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#64748B]">
                <Github className="h-4 w-4 shrink-0" /> Not provided yet
              </p>
            )}
          </div>

          {/* LinkedIn */}
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F5F7FA] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              LinkedIn
            </p>
            {profile?.linkedin_url ? (
              <a
                href={profile.linkedin_url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 flex min-h-[32px] w-full min-w-0 items-center justify-between gap-2 text-sm font-medium text-[#172B4D] hover:text-[#2563EB]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Linkedin className="h-4 w-4 shrink-0 text-[#2563EB]" />
                  <span className="min-w-0 truncate">{profile.linkedin_url}</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
              </a>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#64748B]">
                <Linkedin className="h-4 w-4 shrink-0" /> Not provided yet
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
