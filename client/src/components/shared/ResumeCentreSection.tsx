import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { PdfPreviewModal } from '@/components/shared/PdfPreviewModal';
import { Badge, Card, buttonVariants } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { getResumeFileUrl } from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/utils';

export function ResumeCentreSection({ headingLevel = 'h2' }: { headingLevel?: 'h1' | 'h2' }) {
  const { resumes } = usePortfolio();
  const [previewTarget, setPreviewTarget] = useState<{ slug: string; title: string } | null>(null);
  const HeadingTag = headingLevel;

  return (
    <div className="space-y-6">
      <div>
        <HeadingTag
          className={
            headingLevel === 'h1'
              ? 'font-display text-3xl font-bold text-[#172B4D]'
              : 'font-display text-2xl font-bold text-[#172B4D]'
          }
        >
          Resumes
        </HeadingTag>
        <p className="mt-1 text-sm text-[#475569]">
          Click any resume below to open it automatically or download the PDF.
        </p>
      </div>

      {resumes.length > 0 && (
        <Card className="divide-y divide-[#E5E7EB] overflow-hidden">
          {resumes.map((resume) => (
            <div
              key={resume.slug}
              className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-[#F5F7FA]/70 sm:flex-row sm:items-center"
            >
              <button
                type="button"
                onClick={() => setPreviewTarget({ slug: resume.slug, title: resume.title })}
                className="min-w-0 flex-1 space-y-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-[#2563EB]" />
                  <span className="font-display text-base font-bold text-[#172B4D] hover:text-[#2563EB]">
                    {resume.title}
                  </span>
                  <Badge variant="accent">{resume.target_role}</Badge>
                </div>

                {resume.description && (
                  <p className="text-sm leading-relaxed text-[#475569]">{resume.description}</p>
                )}

                <p className="text-xs text-[#64748B]">
                  {resume.file_name} ({formatBytes(resume.file_size_bytes)}) · Updated{' '}
                  {formatDate(resume.last_updated_at)}
                </p>
              </button>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={getResumeFileUrl(resume.slug, 'download')}
                  download
                  className={buttonVariants({ size: 'sm' })}
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </a>
              </div>
            </div>
          ))}
        </Card>
      )}

      <PdfPreviewModal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        slug={previewTarget?.slug || ''}
        title={previewTarget?.title || 'Resume Preview'}
      />
    </div>
  );
}
