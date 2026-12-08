export type ThemeMode = 'light' | 'dark' | 'system';
export type ProjectStatus = 'Completed' | 'In Development' | 'Prototype' | 'Planned';
export type FeatureStatus = 'completed' | 'in_progress' | 'planned';

export interface ProjectFeatureItem {
  title: string;
  status: FeatureStatus;
}
export type ExperienceRecordType =
  | 'Employment'
  | 'Internship'
  | 'Training'
  | 'Academic Project'
  | 'Personal Project';
export type ContactStatus = 'New' | 'In Progress' | 'Replied' | 'Closed';
export type EmailDeliveryStatus = 'sent' | 'failed' | 'not_configured' | 'pending';
export type EmailProvider = 'smtp' | 'catalyst_mail' | 'zeptomail' | 'none';

export type HighlightIcon = 'wrench' | 'headphones' | 'server' | 'code' | 'shield' | 'layers';

export interface FeatureHighlightItem {
  title: string;
  description: string;
  icon: HighlightIcon;
}

export interface LearningJourneyItem {
  period: string;
  title: string;
  description: string;
  focus_area: string;
}

export interface SectionConfigItem {
  id: string;
  label: string;
  visible: boolean;
}

export interface SiteProfile {
  ROWID?: string;
  profile_key: string;
  full_name: string;
  headline: string;
  primary_role: string;
  animated_roles: string[];
  intro_text: string;
  about_summary: string;
  career_objectives: string;
  technical_interests: string;
  strengths: string[];
  highlights?: FeatureHighlightItem[];
  learning_journey: LearningJourneyItem[];
  email: string;
  phone: string;
  whatsapp_url: string;
  linkedin_url: string;
  github_url: string;
  location: string;
  avatar_object_key: string;
  is_published: boolean;
}

export interface SiteSettings {
  ROWID?: string;
  setting_key: string;
  theme_mode: ThemeMode;
  accent_color: string;
  section_order: SectionConfigItem[];
  footer_text: string;
  seo_title: string;
  seo_description: string;
  canonical_url: string;
  og_title: string;
  og_description: string;
  og_image_key: string;
  indexing_enabled: boolean;
  email_sender_name: string;
  email_reply_to: string;
  email_provider: EmailProvider;
}

export interface SkillCategory {
  ROWID?: string;
  slug: string;
  name: string;
  description: string;
  display_order: number;
  is_published: boolean;
}

export interface Skill {
  ROWID?: string;
  category_slug: string;
  name: string;
  description: string;
  is_featured: boolean;
  display_order: number;
  project_slugs: string[];
  is_published: boolean;
}

export interface TroubleshootingExample {
  issue: string;
  root_cause: string;
  resolution: string;
}

export interface ProjectImage {
  ROWID?: string;
  project_slug: string;
  object_key: string;
  caption: string;
  alt_text: string;
  display_order: number;
}

export interface Project {
  ROWID?: string;
  slug: string;
  title: string;
  category: string;
  categories: string[];
  summary: string;
  problem_statement: string;
  proposed_solution: string;
  my_contribution: string;
  architecture_notes: string;
  objectives: string[];
  troubleshooting_approach: string;
  tech_stack: string[];
  features: ProjectFeatureItem[];
  challenges: string[];
  troubleshooting_examples: TroubleshootingExample[];
  github_url: string;
  demo_url: string;
  project_status: ProjectStatus;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  images?: ProjectImage[];
}

export interface EducationRecord {
  ROWID?: string;
  degree: string;
  department: string;
  college: string;
  university: string;
  graduation_year: string;
  achievements: string[];
  coursework: string[];
  display_order: number;
  is_published: boolean;
}

export interface CertificationRecord {
  ROWID?: string;
  title: string;
  issuing_org: string;
  issue_date: string;
  expiry_date: string;
  credential_id: string;
  verification_url: string;
  file_object_key: string;
  file_mime: string;
  display_order: number;
  is_published: boolean;
}

export interface ExperienceRecord {
  ROWID?: string;
  record_type: ExperienceRecordType;
  title: string;
  organization: string;
  location: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  description: string;
  highlights: string[];
  display_order: number;
  is_published: boolean;
}

export interface ResumeVersionRecord {
  ROWID?: string;
  resume_slug: string;
  version_number: number;
  object_key: string;
  file_name: string;
  file_size_bytes: number;
  change_note: string;
  uploaded_by: string;
  uploaded_at: string;
}

export interface ResumeRecord {
  ROWID?: string;
  slug: string;
  title: string;
  category: string;
  target_role: string;
  description: string;
  current_object_key: string;
  file_name: string;
  file_size_bytes: number;
  version_number: number;
  download_count: number;
  is_featured: boolean;
  is_recommended: boolean;
  is_published: boolean;
  display_order: number;
  last_updated_at: string;
  versions?: ResumeVersionRecord[];
}

export interface ContactMessageRecord {
  ROWID?: string;
  reference_id: string;
  full_name: string;
  email: string;
  phone: string;
  company: string;
  enquiry_type: string;
  message: string;
  consent_accepted: boolean;
  status: ContactStatus;
  is_read: boolean;
  is_starred: boolean;
  is_archived: boolean;
  private_notes: string;
  follow_up_date: string;
  admin_email_status: EmailDeliveryStatus;
  ack_email_status: EmailDeliveryStatus;
  submitted_at: string;
}

export interface EmailTemplateRecord {
  ROWID?: string;
  template_key: string;
  name: string;
  subject: string;
  body_html: string;
  body_text: string;
  is_enabled: boolean;
}

export interface EmailLogRecord {
  ROWID?: string;
  message_ref_id: string;
  template_key: string;
  recipient_email: string;
  subject: string;
  body_snapshot: string;
  provider: string;
  status: EmailDeliveryStatus;
  provider_response: string;
  error_message: string;
  attempt_count: number;
  sent_at: string;
}

export interface TestimonialRecord {
  ROWID?: string;
  author_name: string;
  author_role: string;
  organization: string;
  quote: string;
  relationship: string;
  is_verified: boolean;
  is_published: boolean;
  display_order: number;
}

export interface ActivityLogRecord {
  ROWID?: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  occurred_at: string;
}

export interface AuthUser {
  user_id: string;
  email_id: string;
  first_name: string;
  last_name: string;
  role_name: string;
}

export const RESUME_CATEGORIES = [
  'Technical Support Engineer Resume',
  'Product Support Engineer Resume',
  'IT Support Engineer Resume',
  'Help Desk / Service Desk Resume',
  'Full Stack Developer Resume',
  'React / Web Developer Resume',
  'MERN / MEAN Developer Resume',
  'General Resume',
] as const;

export const ENQUIRY_TYPES = [
  'Job opportunity',
  'Interview invitation',
  'Technical support',
  'Freelance opportunity',
  'Project collaboration',
  'General enquiry',
] as const;

export const PROJECT_FILTER_CATEGORIES = [
  'All',
  'Technical Support',
  'Product Support',
  'IT Help Desk',
  'Full Stack Development',
  'Web Development',
  'Zoho Ecosystem',
] as const;
