import { Shield } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/primitives';

export function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={Shield}
        title="Data Handling & Privacy Notice"
        subtitle="Privacy-conscious data minimization on Zoho Catalyst."
      />
      <Card className="max-w-3xl space-y-4 p-6 text-sm leading-relaxed text-[#475569]">
        <p>
          This portfolio operates on Zoho Catalyst and follows privacy-conscious data minimization:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Analytics:</strong> Only aggregate page views, project views, resume download
            counts, and referral paths are logged—without storing visitor IP addresses, device
            fingerprints, or personal tracking cookies.
          </li>
          <li>
            <strong>Contact Enquiries:</strong> Details submitted through the contact form (name,
            email, enquiry type, message) are saved in Zoho Catalyst Data Store solely to respond to
            your enquiry.
          </li>
          <li>
            <strong>Admin Access:</strong> Administrative modules are protected by 6-digit PIN verification, HTTP-only signed sessions, and server-side authorization.
          </li>
        </ul>
      </Card>
    </div>
  );
}
