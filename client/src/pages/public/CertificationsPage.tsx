import { useEffect, useState } from 'react';
import { Award, ExternalLink, FileText } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, EmptyState, ErrorBanner, LoadingSkeleton, buttonVariants } from '@/components/ui/primitives';
import { apiRequest, getAssetUrl } from '@/lib/api';
import type { CertificationRecord } from '@/types/portfolio';

export function CertificationsPage() {
  const [items, setItems] = useState<CertificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setErrorMsg(null);
    apiRequest<CertificationRecord[]>('/portfolio/certifications')
      .then(setItems)
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load certifications');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="w-full max-w-[1280px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={Award}
        title="Certifications"
        subtitle="Only authentic, verified certifications with issuing organization, issue date, and credential verification or uploaded certificate files are displayed here."
      />

      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : errorMsg ? (
        <ErrorBanner message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No certifications published yet"
          description="Verified certifications with issuing organization and verification links will appear here once published."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((cert, idx) => (
            <Card key={cert.ROWID || idx} className="flex flex-col justify-between p-6">
              <div className="space-y-2">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-[#EFF6FF] p-2 text-[#2563EB]">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#172B4D]">{cert.title}</h2>
                    <p className="text-sm text-[#475569]">{cert.issuing_org}</p>
                  </div>
                </div>
                <div className="space-y-1 pt-2 text-xs text-[#64748B]">
                  {cert.issue_date && <p>Issue date: {cert.issue_date}</p>}
                  {cert.expiry_date && <p>Expiry date: {cert.expiry_date}</p>}
                  {cert.credential_id && (
                    <p className="font-mono">Credential ID: {cert.credential_id}</p>
                  )}
                </div>
              </div>

              {(cert.verification_url || cert.file_object_key) && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E5E7EB] pt-4">
                  {cert.verification_url && (
                    <a
                      href={cert.verification_url}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Verify Credential
                    </a>
                  )}
                  {cert.file_object_key && (
                    <a
                      href={getAssetUrl(cert.file_object_key)}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonVariants({ size: 'sm' })}
                    >
                      <FileText className="h-3.5 w-3.5" /> View Certificate
                    </a>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
