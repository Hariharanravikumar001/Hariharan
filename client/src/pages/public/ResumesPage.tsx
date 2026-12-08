import { ResumeCentreSection } from '@/components/shared/ResumeCentreSection';
import { LoadingSkeleton } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';

export function ResumesPage() {
  const { loading } = usePortfolio();

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
      <ResumeCentreSection headingLevel="h1" />
    </div>
  );
}
