import { useEffect, useState } from 'react';
import { Award, ExternalLink, Eye } from 'lucide-react';
import {
  CertificatePreviewModal,
  isImageAsset,
} from '@/components/shared/CertificatePreviewModal';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, Card, EmptyState, ErrorBanner, LoadingSkeleton, buttonVariants } from '@/components/ui/primitives';
import { apiRequest, getAssetUrl } from '@/lib/api';
import type { CertificationRecord } from '@/types/portfolio';

export function CertificationsPage() {
  const [items, setItems] = useState<CertificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCert, setSelectedCert] = useState<CertificationRecord | null>(null);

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
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={Award}
        title="Certifications"
        subtitle="Verified technical credentials. Click any certificate card to view the certificate."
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
          {items.map((cert, idx) => {
            const showThumb = Boolean(
              cert.file_object_key && isImageAsset(cert.file_object_key, cert.file_mime)
            );
            return (
              <Card
                key={cert.ROWID || idx}
                className="flex flex-col justify-between overflow-hidden transition-shadow hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCert(cert)}
                  className="flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  {showThumb && (
                    <div className="border-b border-[#E5E7EB] bg-[#F5F7FA] p-3">
                      <img
                        src={getAssetUrl(cert.file_object_key)}
                        alt={`${cert.title} preview`}
                        className="mx-auto h-44 w-full rounded object-contain"
                      />
                    </div>
                  )}
                  <div className="space-y-2 p-6 pb-4">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-[#EFF6FF] p-2 text-[#2563EB]">
                        <Award className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-display text-lg font-bold text-[#172B4D] hover:text-[#2563EB]">
                          {cert.title}
                        </h2>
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
                </button>

                <div className="flex flex-wrap gap-2 border-t border-[#E5E7EB] px-6 py-4">
                  <Button size="sm" onClick={() => setSelectedCert(cert)}>
                    <Eye className="h-3.5 w-3.5" /> View Certificate
                  </Button>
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
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CertificatePreviewModal cert={selectedCert} onClose={() => setSelectedCert(null)} />
    </div>
  );
}
