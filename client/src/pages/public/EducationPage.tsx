import { useEffect, useState } from 'react';
import { Award, BookOpen, GraduationCap } from 'lucide-react';
import { Badge, Card, EmptyState, LoadingSkeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api';
import type { EducationRecord } from '@/types/portfolio';

export function EducationPage() {
  const [items, setItems] = useState<EducationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<EducationRecord[]>('/portfolio/education')
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#172B4D]">Education</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#475569]">
          Academic degree, core Computer Science coursework, and verified achievements.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No education records published"
          description="Academic qualification records will appear here once published."
        />
      ) : (
        <div className="relative space-y-6 border-l-2 border-[#DBEAFE] pl-6">
          {items.map((edu, idx) => {
            const inst = [edu.college, edu.university]
              .filter((v) => v && !v.toLowerCase().includes('editable placeholder'))
              .join(' · ');
            const achievements = edu.achievements.filter(
              (a) => a && !a.toLowerCase().includes('editable placeholder')
            );
            return (
              <div key={edu.ROWID || idx} className="relative">
                <span className="absolute -left-[31px] top-6 flex h-3.5 w-3.5 rounded-full border-2 border-white bg-[#2563EB]" />
                <Card className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="mt-1 rounded-lg bg-[#EFF6FF] p-2.5 text-[#2563EB]">
                        <GraduationCap className="h-6 w-6" />
                      </div>
                      <div>
                        <h2 className="font-display text-xl font-bold text-[#172B4D]">
                          {edu.degree}
                        </h2>
                        <p className="text-sm font-medium text-[#475569]">{edu.department}</p>
                        {inst && <p className="mt-1 text-sm text-[#64748B]">{inst}</p>}
                      </div>
                    </div>
                    <Badge variant="accent">Graduation: {edu.graduation_year}</Badge>
                  </div>

                  {edu.coursework.length > 0 && (
                    <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        <BookOpen className="h-3.5 w-3.5" /> Relevant Coursework
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {edu.coursework.map((cw) => (
                          <Badge key={cw}>{cw}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {achievements.length > 0 && (
                    <div className="mt-4 border-t border-[#E5E7EB] pt-4">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        <Award className="h-3.5 w-3.5" /> Achievements
                      </p>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-[#475569]">
                        {achievements.map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
