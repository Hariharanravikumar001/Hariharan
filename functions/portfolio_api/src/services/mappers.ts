import { parseBoolean, safeJsonParse } from '../middleware/validate';
import type {
  ActivityLogRecord,
  AnalyticsEventRecord,
  CertificationRecord,
  ContactMessageRecord,
  ContactStatus,
  EducationRecord,
  EmailDeliveryStatus,
  EmailLogRecord,
  EmailProvider,
  EmailTemplateRecord,
  ExperienceRecord,
  ExperienceRecordType,
  FeatureHighlightItem,
  HighlightIcon,
  LearningJourneyItem,
  Project,
  ProjectFeatureItem,
  ProjectImage,
  ProjectStatus,
  ResumeRecord,
  ResumeVersionRecord,
  SectionConfigItem,
  SiteProfile,
  SiteSettings,
  Skill,
  SkillCategory,
  TestimonialRecord,
  ThemeMode,
  TroubleshootingExample,
} from '../types';
import type { RawRow } from './datastore';

export const DEFAULT_HIGHLIGHTS: FeatureHighlightItem[] = [
  {
    icon: 'wrench',
    title: 'Technical Troubleshooting',
    description:
      'Reproducing user-reported defects step by step across browser UI, REST APIs, and server logs to isolate root causes.',
  },
  {
    icon: 'headphones',
    title: 'Product and Application Support',
    description:
      'Managing customer tickets, SLA targets, structured escalations, and clear documentation for web and SaaS products.',
  },
  {
    icon: 'server',
    title: 'IT Infrastructure Support',
    description:
      'Supporting Windows 10/11, Active Directory, Entra ID, MFA, SSO, and TCP/IP, DNS, DHCP, and VPN fundamentals.',
  },
  {
    icon: 'code',
    title: 'Full Stack Development',
    description:
      'Building dependable web applications and support tooling with React, TypeScript, Node.js, Express, and Zoho Catalyst.',
  },
];

function parseStrengthsAndHighlights(raw: unknown): {
  strengths: string[];
  highlights: FeatureHighlightItem[];
} {
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    const obj = safeJsonParse<Record<string, unknown>>(raw, {});
    const strengths = Array.isArray(obj.strengths)
      ? obj.strengths.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
    const highlights = Array.isArray(obj.highlights)
      ? obj.highlights
          .map((h): FeatureHighlightItem | null => {
            if (!h || typeof h !== 'object') return null;
            const rec = h as Record<string, unknown>;
            const title = String(rec.title || '').trim();
            const description = String(rec.description || '').trim();
            const icon = (String(rec.icon || 'wrench') as HighlightIcon);
            if (!title) return null;
            return { title, description, icon };
          })
          .filter((x): x is FeatureHighlightItem => Boolean(x))
      : DEFAULT_HIGHLIGHTS;
    return { strengths, highlights };
  }
  return {
    strengths: safeJsonParse<string[]>(raw, []),
    highlights: DEFAULT_HIGHLIGHTS,
  };
}

export function findDefaultSettingsRow(rows: RawRow[]): RawRow | undefined {
  return rows.find((r) => String(r.setting_key || '') === 'default') ||
    rows.find((r) => String(r.setting_key || '') !== 'admin_auth');
}

export function mapProfile(row: RawRow): SiteProfile {
  const sh = parseStrengthsAndHighlights(row.strengths_json);
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    profile_key: String(row.profile_key || 'primary'),
    full_name: String(row.full_name || ''),
    headline: String(row.headline || ''),
    primary_role: String(row.primary_role || ''),
    animated_roles: safeJsonParse<string[]>(row.animated_roles_json, []),
    intro_text: String(row.intro_text || ''),
    about_summary: String(row.about_summary || ''),
    career_objectives: String(row.career_objectives || ''),
    technical_interests: String(row.technical_interests || ''),
    strengths: sh.strengths,
    highlights: sh.highlights,
    learning_journey: safeJsonParse<LearningJourneyItem[]>(row.learning_journey_json, []),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    whatsapp_url: String(row.whatsapp_url || ''),
    linkedin_url: String(row.linkedin_url || ''),
    github_url: String(row.github_url || ''),
    location: String(row.location || ''),
    avatar_object_key: String(row.avatar_object_key || ''),
    is_published: parseBoolean(row.is_published, true),
  };
}

export function mapSettings(row: RawRow): SiteSettings {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    setting_key: String(row.setting_key || 'default'),
    theme_mode: (String(row.theme_mode || 'light') as ThemeMode),
    accent_color: String(row.accent_color || 'blue'),
    section_order: safeJsonParse<SectionConfigItem[]>(row.section_order_json, []),
    footer_text: String(row.footer_text || ''),
    seo_title: String(row.seo_title || ''),
    seo_description: String(row.seo_description || ''),
    canonical_url: String(row.canonical_url || ''),
    og_title: String(row.og_title || ''),
    og_description: String(row.og_description || ''),
    og_image_key: String(row.og_image_key || ''),
    indexing_enabled: parseBoolean(row.indexing_enabled, true),
    email_sender_name: String(row.email_sender_name || ''),
    email_reply_to: String(row.email_reply_to || ''),
    email_provider: (String(row.email_provider || 'none') as EmailProvider),
  };
}

export function mapSkillCategory(row: RawRow): SkillCategory {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    slug: String(row.slug || ''),
    name: String(row.name || ''),
    description: String(row.description || ''),
    display_order: Number(row.display_order ?? 0),
    is_published: parseBoolean(row.is_published, true),
  };
}

export function mapSkill(row: RawRow): Skill {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    category_slug: String(row.category_slug || ''),
    name: String(row.name || ''),
    description: String(row.description || ''),
    is_featured: parseBoolean(row.is_featured, false),
    display_order: Number(row.display_order ?? 0),
    project_slugs: safeJsonParse<string[]>(row.project_slugs_json, []),
    is_published: parseBoolean(row.is_published, true),
  };
}

function parseFeatures(raw: unknown, fallbackStatus: ProjectStatus): ProjectFeatureItem[] {
  const parsed = safeJsonParse<unknown[]>(raw, []);
  if (!Array.isArray(parsed)) return [];
  const defaultStatus =
    fallbackStatus === 'Completed'
      ? 'completed'
      : fallbackStatus === 'Planned'
        ? 'planned'
        : 'in_progress';
  return parsed
    .map((item): ProjectFeatureItem | null => {
      if (typeof item === 'string') {
        const title = item.trim();
        return title ? { title, status: defaultStatus } : null;
      }
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const title = String(rec.title || '').trim();
        if (!title) return null;
        const st = String(rec.status || defaultStatus);
        const status =
          st === 'completed' || st === 'in_progress' || st === 'planned' ? st : defaultStatus;
        return { title, status };
      }
      return null;
    })
    .filter((x): x is ProjectFeatureItem => Boolean(x));
}

function parseArchitectureEnvelope(raw: unknown): {
  notes: string;
  objectives: string[];
  troubleshooting_approach: string;
} {
  const str = String(raw || '');
  if (str.trim().startsWith('{')) {
    const parsed = safeJsonParse<Record<string, unknown>>(str, {});
    if ('notes' in parsed || 'objectives' in parsed || 'troubleshooting_approach' in parsed) {
      return {
        notes: String(parsed.notes || ''),
        objectives: Array.isArray(parsed.objectives)
          ? parsed.objectives.map((o) => String(o || '').trim()).filter(Boolean)
          : [],
        troubleshooting_approach: String(parsed.troubleshooting_approach || ''),
      };
    }
  }
  return { notes: str, objectives: [], troubleshooting_approach: '' };
}

export function mapProject(row: RawRow): Project {
  const projectStatus = String(row.project_status || 'In Development') as ProjectStatus;
  const arch = parseArchitectureEnvelope(row.architecture_notes);
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    slug: String(row.slug || ''),
    title: String(row.title || ''),
    category: String(row.category || ''),
    categories: safeJsonParse<string[]>(row.categories_json, []),
    summary: String(row.summary || ''),
    problem_statement: String(row.problem_statement || ''),
    proposed_solution: String(row.proposed_solution || ''),
    my_contribution: String(row.my_contribution || ''),
    architecture_notes: arch.notes,
    objectives: arch.objectives,
    troubleshooting_approach: arch.troubleshooting_approach,
    tech_stack: safeJsonParse<string[]>(row.tech_stack_json, []),
    features: parseFeatures(row.features_json, projectStatus),
    challenges: safeJsonParse<string[]>(row.challenges_json, []),
    troubleshooting_examples: safeJsonParse<TroubleshootingExample[]>(
      row.troubleshooting_examples_json,
      []
    ),
    github_url: String(row.github_url || ''),
    demo_url: String(row.demo_url || ''),
    project_status: projectStatus,
    is_featured: parseBoolean(row.is_featured, false),
    is_published: parseBoolean(row.is_published, true),
    display_order: Number(row.display_order ?? 0),
  };
}

export function mapProjectImage(row: RawRow): ProjectImage {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    project_slug: String(row.project_slug || ''),
    object_key: String(row.object_key || ''),
    caption: String(row.caption || ''),
    alt_text: String(row.alt_text || ''),
    display_order: Number(row.display_order ?? 0),
  };
}

export function mapEducation(row: RawRow): EducationRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    degree: String(row.degree || ''),
    department: String(row.department || ''),
    college: String(row.college || ''),
    university: String(row.university || ''),
    graduation_year: String(row.graduation_year || ''),
    achievements: safeJsonParse<string[]>(row.achievements_json, []),
    coursework: safeJsonParse<string[]>(row.coursework_json, []),
    display_order: Number(row.display_order ?? 0),
    is_published: parseBoolean(row.is_published, true),
  };
}

export function mapCertification(row: RawRow): CertificationRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    title: String(row.title || ''),
    issuing_org: String(row.issuing_org || ''),
    issue_date: String(row.issue_date || ''),
    expiry_date: String(row.expiry_date || ''),
    credential_id: String(row.credential_id || ''),
    verification_url: String(row.verification_url || ''),
    file_object_key: String(row.file_object_key || ''),
    file_mime: String(row.file_mime || ''),
    display_order: Number(row.display_order ?? 0),
    is_published: parseBoolean(row.is_published, true),
  };
}

export function mapExperience(row: RawRow): ExperienceRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    record_type: (String(row.record_type || 'Academic Project') as ExperienceRecordType),
    title: String(row.title || ''),
    organization: String(row.organization || ''),
    location: String(row.location || ''),
    start_date: String(row.start_date || ''),
    end_date: String(row.end_date || ''),
    is_current: parseBoolean(row.is_current, false),
    description: String(row.description || ''),
    highlights: safeJsonParse<string[]>(row.highlights_json, []),
    display_order: Number(row.display_order ?? 0),
    is_published: parseBoolean(row.is_published, true),
  };
}

export function mapResume(row: RawRow): ResumeRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    slug: String(row.slug || ''),
    title: String(row.title || ''),
    category: String(row.category || ''),
    target_role: String(row.target_role || ''),
    description: String(row.description || ''),
    current_object_key: String(row.current_object_key || ''),
    file_name: String(row.file_name || ''),
    file_size_bytes: Number(row.file_size_bytes ?? 0),
    version_number: Number(row.version_number ?? 1),
    download_count: Number(row.download_count ?? 0),
    is_featured: parseBoolean(row.is_featured, false),
    is_recommended: parseBoolean(row.is_recommended, false),
    is_published: parseBoolean(row.is_published, true),
    display_order: Number(row.display_order ?? 0),
    last_updated_at: String(row.last_updated_at || row.MODIFIEDTIME || ''),
  };
}

export function mapResumeVersion(row: RawRow): ResumeVersionRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    resume_slug: String(row.resume_slug || ''),
    version_number: Number(row.version_number ?? 1),
    object_key: String(row.object_key || ''),
    file_name: String(row.file_name || ''),
    file_size_bytes: Number(row.file_size_bytes ?? 0),
    change_note: String(row.change_note || ''),
    uploaded_by: String(row.uploaded_by || ''),
    uploaded_at: String(row.uploaded_at || ''),
  };
}

export function mapContactMessage(row: RawRow): ContactMessageRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    reference_id: String(row.reference_id || ''),
    full_name: String(row.full_name || ''),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    company: String(row.company || ''),
    enquiry_type: String(row.enquiry_type || ''),
    message: String(row.message || ''),
    consent_accepted: parseBoolean(row.consent_accepted, false),
    status: (String(row.status || 'New') as ContactStatus),
    is_read: parseBoolean(row.is_read, false),
    is_starred: parseBoolean(row.is_starred, false),
    is_archived: parseBoolean(row.is_archived, false),
    private_notes: String(row.private_notes || ''),
    follow_up_date: String(row.follow_up_date || ''),
    admin_email_status: (String(row.admin_email_status || 'pending') as EmailDeliveryStatus),
    ack_email_status: (String(row.ack_email_status || 'pending') as EmailDeliveryStatus),
    submitted_at: String(row.submitted_at || row.CREATEDTIME || ''),
  };
}

export function mapEmailTemplate(row: RawRow): EmailTemplateRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    template_key: String(row.template_key || ''),
    name: String(row.name || ''),
    subject: String(row.subject || ''),
    body_html: String(row.body_html || ''),
    body_text: String(row.body_text || ''),
    is_enabled: parseBoolean(row.is_enabled, true),
  };
}

export function mapEmailLog(row: RawRow): EmailLogRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    message_ref_id: String(row.message_ref_id || ''),
    template_key: String(row.template_key || ''),
    recipient_email: String(row.recipient_email || ''),
    subject: String(row.subject || ''),
    body_snapshot: String(row.body_snapshot || ''),
    provider: String(row.provider || 'none'),
    status: (String(row.status || 'failed') as EmailDeliveryStatus),
    provider_response: String(row.provider_response || ''),
    error_message: String(row.error_message || ''),
    attempt_count: Number(row.attempt_count ?? 1),
    sent_at: String(row.sent_at || ''),
  };
}

export function mapTestimonial(row: RawRow): TestimonialRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    author_name: String(row.author_name || ''),
    author_role: String(row.author_role || ''),
    organization: String(row.organization || ''),
    quote: String(row.quote || ''),
    relationship: String(row.relationship || ''),
    is_verified: parseBoolean(row.is_verified, false),
    is_published: parseBoolean(row.is_published, false),
    display_order: Number(row.display_order ?? 0),
  };
}

export function mapAnalyticsEvent(row: RawRow): AnalyticsEventRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    event_type: String(row.event_type || 'page_view') as AnalyticsEventRecord['event_type'],
    target_path: String(row.target_path || '/'),
    target_slug: String(row.target_slug || ''),
    referrer_source: String(row.referrer_source || 'direct'),
    occurred_at: String(row.occurred_at || row.CREATEDTIME || ''),
  };
}

export function mapActivityLog(row: RawRow): ActivityLogRecord {
  return {
    ROWID: row.ROWID ? String(row.ROWID) : undefined,
    actor_email: String(row.actor_email || ''),
    action: String(row.action || ''),
    entity_type: String(row.entity_type || ''),
    entity_id: String(row.entity_id || ''),
    summary: String(row.summary || ''),
    occurred_at: String(row.occurred_at || row.CREATEDTIME || ''),
  };
}
