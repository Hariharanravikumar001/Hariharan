import { useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import { usePortfolio } from '@/context/PortfolioContext';

export function PageHeader({
  title,
  subtitle,
  icon: Icon,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
}) {
  const { profile } = usePortfolio();
  const fullName = profile?.full_name || 'Hariharan';

  useEffect(() => {
    document.title = `${title} | ${fullName}`;
  }, [title, fullName]);

  return (
    <div className="border-b border-[#E5E7EB] pb-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172B4D] text-white">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            {fullName}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#172B4D] sm:text-3xl">{title}</h1>
        </div>
      </div>
      {subtitle && <p className="mt-3 max-w-2xl text-sm text-[#475569]">{subtitle}</p>}
    </div>
  );
}
