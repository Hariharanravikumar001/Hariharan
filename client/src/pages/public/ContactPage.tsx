import { Mail } from 'lucide-react';
import { ContactFormCard } from '@/components/shared/ContactFormCard';
import { PageHeader } from '@/components/shared/PageHeader';

export function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={Mail}
        title="Let's Connect"
        subtitle="I'm interested in Technical Support, Product Support and software development opportunities. Feel free to contact me."
      />
      <ContactFormCard />
    </div>
  );
}
