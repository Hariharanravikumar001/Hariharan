import { Award, Download, ExternalLink } from 'lucide-react';
import { Modal, buttonVariants } from '@/components/ui/primitives';
import { getAssetUrl } from '@/lib/api';
import type { CertificationRecord } from '@/types/portfolio';

export function isPdfAsset(objectKey?: string, mime?: string): boolean {
  if (mime?.toLowerCase().includes('pdf')) return true;
  return Boolean(objectKey && objectKey.toLowerCase().endsWith('.pdf'));
}

export function isImageAsset(objectKey?: string, mime?: string): boolean {
  if (mime?.toLowerCase().startsWith('image/')) return true;
  if (!objectKey) return false;
  return /\.(png|jpe?g|webp|gif)$/i.test(objectKey);
}

export function CertificatePreviewModal({
  cert,
  onClose,
}: {
  cert: CertificationRecord | null;
  onClose: () => void;
}) {
  if (!cert) return null;

  const assetUrl = cert.file_object_key ? getAssetUrl(cert.file_object_key) : '';
  const showPdf = Boolean(assetUrl && isPdfAsset(cert.file_object_key, cert.file_mime));
  const showImage = Boolean(assetUrl && !showPdf);

  return (
    <Modal open={Boolean(cert)} onClose={onClose} title={cert.title} maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#172B4D]">{cert.issuing_org}</p>
            <div className="flex flex-wrap gap-3 text-xs text-[#64748B]">
              {cert.issue_date && <span>Issued: {cert.issue_date}</span>}
              {cert.expiry_date && <span>Expires: {cert.expiry_date}</span>}
              {cert.credential_id && <span className="font-mono">ID: {cert.credential_id}</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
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
            {assetUrl && (
              <>
                <a
                  href={assetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open in New Tab
                </a>
                <a href={assetUrl} download className={buttonVariants({ size: 'sm' })}>
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              </>
            )}
          </div>
        </div>

        {showImage && (
          <div className="flex justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F5F7FA] p-3">
            <img
              src={assetUrl}
              alt={`${cert.title} certificate`}
              className="max-h-[70vh] w-auto rounded-lg object-contain"
            />
          </div>
        )}

        {showPdf && (
          <div className="h-[70vh] overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F5F7FA]">
            <iframe title={cert.title} src={assetUrl} className="h-full w-full" />
          </div>
        )}

        {!assetUrl && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F5F7FA] p-8 text-center">
            <div className="mb-3 rounded-full border border-[#E5E7EB] bg-white p-3 text-[#2563EB]">
              <Award className="h-6 w-6" />
            </div>
            <p className="font-display text-base font-bold text-[#172B4D]">{cert.title}</p>
            <p className="mt-1 text-sm text-[#475569]">Issued by {cert.issuing_org}</p>
            {cert.verification_url ? (
              <p className="mt-2 text-xs text-[#64748B]">
                Use the &ldquo;Verify Credential&rdquo; button above to view the official issuer verification record.
              </p>
            ) : (
              <p className="mt-2 text-xs text-[#64748B]">
                No certificate image or PDF has been attached yet in Admin CMS.
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
