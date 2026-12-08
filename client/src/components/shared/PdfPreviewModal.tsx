import { Download, ExternalLink } from 'lucide-react';
import { Modal, buttonVariants } from '@/components/ui/primitives';
import { getResumeFileUrl } from '@/lib/api';

export function PdfPreviewModal({
  open,
  onClose,
  slug,
  title,
  isAdmin = false,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  title: string;
  isAdmin?: boolean;
}) {
  if (!open || !slug) return null;
  const previewUrl = getResumeFileUrl(slug, 'preview', isAdmin);
  const downloadUrl = getResumeFileUrl(slug, 'download', isAdmin);

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#64748B]">
            PDF open for preview — click Download PDF to save a copy.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <ExternalLink className="h-4 w-4" />
              Open in New Tab
            </a>
            <a href={downloadUrl} download className={buttonVariants({ size: 'sm' })}>
              <Download className="h-4 w-4" />
              Download PDF
            </a>
          </div>
        </div>
        <div className="h-[70vh] overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F5F7FA]">
          <iframe title={title} src={previewUrl} className="h-full w-full" />
        </div>
      </div>
    </Modal>
  );
}
