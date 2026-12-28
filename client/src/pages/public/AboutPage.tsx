import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, GraduationCap, Target, User } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { ResumeDropdown } from '@/components/shared/ResumeDropdown';
import { Badge, Card, LoadingSkeleton, buttonVariants } from '@/components/ui/primitives';
import { usePortfolio } from '@/context/PortfolioContext';
import { apiRequest } from '@/lib/api';
import type { EducationRecord } from '@/types/portfolio';

export function AboutPage() {
  const { profile, loading } = usePortfolio();
  const [education, setEducation] = useState<EducationRecord[]>([]);

  useEffect(() => {
    apiRequest<EducationRecord[]>('/portfolio/education')
      .then(setEducation)
      .catch(() => setEducation([]));
  }, []);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        icon={User}
        title={`About ${profile?.full_name || 'Hariharan'}`}
        subtitle={profile?.about_summary}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-2 text-[#2563EB]">
            <Target className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold text-[#172B4D]">Career Direction</h2>
          </div>
          <div className="mt-4 space-y-4 text-sm">
            <div>
              <p className="font-semibold text-[#172B4D]">Primary Career Focus</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  'Technical Support Engineer',
                  'Product Support Engineer',
                  'IT Support Engineer',
                  'Help Desk Engineer',
                  'Service Desk Engineer',
                ].map((r) => (
                  <Badge key={r} variant="accent">
                    {r}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-[#172B4D]">Secondary Development Capability</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  'Full Stack Developer',
                  'React Developer',
                  'Web Developer',
                  'MERN Developer',
                  'MEAN Developer',
                ].map((r) => (
                  <Badge key={r}>{r}</Badge>
                ))}
              </div>
            </div>
            {profile?.career_objectives && (
              <p className="pt-1 leading-relaxed text-[#475569]">{profile.career_objectives}</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 text-[#2563EB]">
            <Compass className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold text-[#172B4D]">
              Problem-Solving Approach &amp; Technical Interests
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5">
            {(profile?.strengths || []).map((st) => (
              <li key={st} className="flex items-start gap-2 text-sm text-[#475569]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{st}</span>
              </li>
            ))}
          </ul>
          {profile?.technical_interests && (
            <p className="mt-4 border-t border-[#E5E7EB] pt-3 text-xs leading-relaxed text-[#64748B]">
              <strong className="text-[#172B4D]">Technical Interests: </strong>
              {profile.technical_interests}
            </p>
          )}
        </Card>
      </div>

      {education.length > 0 && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#172B4D]">
            <GraduationCap className="h-5 w-5 text-[#2563EB]" /> Education Background
          </h2>
          {education.map((edu, idx) => {
            const inst = [edu.college, edu.university]
              .filter((v) => v && !v.toLowerCase().includes('editable placeholder'))
              .join(' · ');
            const genuineAchievements = (edu.achievements || []).filter(
              (a) => a && !a.toLowerCase().includes('editable placeholder')
            );
            return (
              <Card key={edu.ROWID || idx} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#172B4D]">{edu.degree}</h3>
                    <p className="text-sm text-[#475569]">{edu.department}</p>
                    {inst && <p className="mt-1 text-xs text-[#64748B]">{inst}</p>}
                  </div>
                  <Badge variant="accent">Graduation: {edu.graduation_year}</Badge>
                </div>
                {edu.coursework.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-3">
                    {edu.coursework.map((cw) => (
                      <Badge key={cw}>{cw}</Badge>
                    ))}
                  </div>
                )}
                {genuineAchievements.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#475569]">
                    {genuineAchievements.map((ach) => (
                      <li key={ach}>{ach}</li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </section>
      )}

      {profile?.learning_journey && profile.learning_journey.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#172B4D]">Learning Journey</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {profile.learning_journey.map((item, idx) => (
              <Card key={`${item.title}-${idx}`} className="p-5">
                <Badge variant="outline">{item.period}</Badge>
                <h3 className="mt-3 font-display text-base font-bold text-[#172B4D]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#2563EB]">{item.focus_area}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">{item.description}</p>
              </Card>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Link to="/projects" className={buttonVariants()}>
          View Projects <ArrowRight className="h-4 w-4" />
        </Link>
        <ResumeDropdown variant="outline" size="md" align="left" />
      </div>
    </div>
  );
}
