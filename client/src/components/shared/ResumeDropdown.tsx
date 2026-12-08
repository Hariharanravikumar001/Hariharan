import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Eye, FileText } from 'lucide-react';
import { PdfPreviewModal } from '@/components/shared/PdfPreviewModal';
import { buttonVariants } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { getResumeFileUrl } from '@/lib/api';
import { cn, formatBytes } from '@/lib/utils';

export function ResumeDropdown({
  variant = 'outline',
  size = 'lg',
  align = 'left',
}: {
  variant?: 'primary' | 'outline' | 'nav';
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right';
}) {
  const { resumes } = usePortfolio();
  const [open, setOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{ slug: string; title: string } | null>(null);
  const [menuStyle, setMenuStyle] = useState<{ left: number; width: number }>({ left: 0, width: 320 });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const width = Math.max(220, Math.min(320, viewportWidth - 32));
      const idealLeft = align === 'right' ? rect.right - width : rect.left;
      const maxLeft = Math.max(16, viewportWidth - 16 - width);
      const clampedLeft = Math.min(Math.max(16, idealLeft), maxLeft);
      setMenuStyle({
        left: Math.round(clampedLeft - rect.left),
        width,
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={
          variant === 'nav'
            ? cn(
                'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                open
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#475569] hover:bg-[#F5F7FA] hover:text-[#172B4D]'
              )
            : buttonVariants({ variant, size })
        }
      >
        <FileText className="h-4 w-4" />
        <span>Resume</span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 transition-transform duration-150', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          role="menu"
          style={{ left: `${menuStyle.left}px`, width: `${menuStyle.width}px` }}
          className="absolute top-full z-50 mt-2 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xl"
        >
          <div className="border-b border-[#E5E7EB] bg-[#F5F7FA] px-3.5 py-2.5">
            <p className="text-xs font-semibold text-[#172B4D]">
              Click a Resume to Open &amp; Download
            </p>
          </div>

          {resumes.length === 0 ? (
            <div className="p-4 text-xs text-[#64748B]">
              No resumes published yet.
            </div>
          ) : (
            <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto">
              {resumes.map((r) => (
                <div
                  key={r.slug}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-[#F5F7FA]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      setPreviewTarget({ slug: r.slug, title: r.title });
                    }}
                    className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#172B4D]">
                      <Eye className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      <span className="truncate">{r.title}</span>
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      {r.target_role} · {formatBytes(r.file_size_bytes)}
                    </p>
                  </button>

                  <a
                    href={getResumeFileUrl(r.slug, 'download')}
                    download
                    title={`Download ${r.title}`}
                    aria-label={`Download ${r.title}`}
                    onClick={() => setOpen(false)}
                    className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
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
