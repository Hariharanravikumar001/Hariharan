export const TABLES = {
  SITE_PROFILE: 'SiteProfile',
  SITE_SETTINGS: 'SiteSettings',
  SKILL_CATEGORIES: 'SkillCategories',
  SKILLS: 'Skills',
  PROJECTS: 'Projects',
  PROJECT_IMAGES: 'ProjectImages',
  EDUCATION: 'Education',
  CERTIFICATIONS: 'Certifications',
  EXPERIENCE: 'Experience',
  RESUMES: 'Resumes',
  RESUME_VERSIONS: 'ResumeVersions',
  CONTACT_MESSAGES: 'ContactMessages',
  EMAIL_TEMPLATES: 'EmailTemplates',
  EMAIL_LOGS: 'EmailLogs',
  TESTIMONIALS: 'Testimonials',
  ANALYTICS_EVENTS: 'AnalyticsEvents',
  ACTIVITY_LOGS: 'ActivityLogs',
} as const;

export const STRATUS_BUCKET = process.env.CATALYST_STRATUS_BUCKET || 'hariharan-portfolio-assets';
export const ADMIN_ROLE_NAME = 'App Administrator';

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
  'Technical Support',
  'Product Support',
  'IT Help Desk',
  'Full Stack Development',
  'Web Development',
  'Zoho Ecosystem',
] as const;

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ASSET_PREFIXES = [
  'resumes/',
  'projects/',
  'certificates/',
  'profile/',
  'seo/',
] as const;
