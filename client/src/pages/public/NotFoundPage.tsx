import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, buttonVariants } from '@/components/ui/primitives';

export function NotFoundPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={Compass}
        title="404 — Page Not Found"
        subtitle="The page you requested does not exist or has been moved."
      />
      <Card className="max-w-lg p-6">
        <div className="flex flex-wrap gap-3">
          <Link to="/" className={buttonVariants()}>
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
          <Link to="/projects" className={buttonVariants({ variant: 'outline' })}>
            View Projects
          </Link>
        </div>
      </Card>
    </div>
  );
}
