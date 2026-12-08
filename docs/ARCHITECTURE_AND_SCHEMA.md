# Architecture, Database Schema & REST API Design

## 1. Platform Overview
This application is a professional personal portfolio and secure Admin CMS for **Hariharan** (Computer Science and Engineering Graduate, 2026), positioned primarily around **Technical Support / Product Support Engineering** with **Full Stack Web Development** as a secondary capability.

All backend persistence, storage, authentication, caching, and hosting run exclusively on **Zoho Catalyst**:
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS + Shadcn-style UI primitives + Lucide React + Framer Motion (`client/dist` deployed via Catalyst Client Hosting)
- **Backend API**: Zoho Catalyst Advanced I/O Serverless Function (`functions/portfolio_api`, Node 20, Express + Zod + Busboy)
- **Database**: Zoho Catalyst Data Store (17 tables)
- **Object / File Storage**: Zoho Catalyst Stratus (`protected` bucket `hariharan-portfolio-assets` with backend-mediated streaming and validation)
- **Authentication**: Zoho Catalyst Embedded Authentication (`public_signup: false`) + backend `App Administrator` role guard via `@zcatalyst/auth`
- **Caching**: Zoho Catalyst Cache (`@zcatalyst/cache`) for public read endpoints with automatic invalidation on admin mutations
- **Email**: Zoho Catalyst Mail (`@zcatalyst/mail`) or ZeptoMail adapter (configurable, fail-safe: contact messages are always saved first in Data Store before attempting email delivery)

---

## 2. Folder Structure

```text
Hariharan/
├── .catalystrc
├── .gitignore
├── catalyst.json
├── package.json
├── docs/
│   └── ARCHITECTURE_AND_SCHEMA.md
├── functions/
│   └── portfolio_api/
│       ├── catalyst-config.json
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts                 # Catalyst Advanced I/O entrypoint
│           ├── local-server.ts          # Local dev server wrapper
│           ├── app.ts                   # Express app factory (testable + serverless)
│           ├── types.ts                 # Shared domain types
│           ├── config/
│           │   ├── constants.ts         # Table names, bucket name, role names, limits
│           │   └── env.ts               # Runtime env inspection (no hardcoded secrets)
│           ├── middleware/
│           │   ├── auth.ts              # Catalyst auth + App Administrator guard
│           │   ├── errorHandler.ts      # Safe JSON error formatter
│           │   ├── rateLimit.ts         # Sliding-window rate limiter for contact/uploads
│           │   └── validate.ts          # Zod schema validation helpers
│           ├── services/
│           │   ├── datastore.ts         # Catalyst Data Store repository + in-memory test driver
│           │   ├── storage.ts           # Catalyst Stratus upload/stream/delete + magic-byte validation
│           │   ├── cache.ts             # Catalyst Cache wrapper with safe fallback
│           │   ├── email.ts             # Catalyst Mail / ZeptoMail service + template renderer + logs
│           │   ├── analytics.ts         # Privacy-conscious event aggregation
│           │   ├── activity.ts          # Admin audit logger
│           │   └── seed.ts              # Idempotent initial content seeder (real facts only)
│           └── routes/
│               ├── public.ts            # /api/portfolio/* public read + contact + file download
│               ├── auth.ts              # /api/auth/me session & admin role check
│               └── admin.ts             # /api/admin/* protected CMS, inbox, email, SEO, backup
└── client/
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── public/
    │   └── client-package.json
    └── src/
        ├── types/                       # TypeScript interfaces matching backend API
        ├── lib/                         # API client, utils, SEO helpers
        ├── hooks/                       # Auth, theme, reduced-motion, toast
        ├── components/
        │   ├── ui/                      # Shadcn-style accessible primitives
        │   ├── layout/                  # Navbar, Footer, SearchModal, ThemeToggle
        │   └── shared/                  # Motion wrappers, PdfModal, ErrorBoundary
        └── pages/
            ├── public/                  # Home, About, Skills, Projects, CaseStudy, Education,
            │                            # Certifications, Experience, Resumes, Contact, Privacy, 404
            └── admin/                   # AdminLogin, Dashboard, Profile, Skills, Projects, Resumes,
                                         # Education, Certifications, Experience, Inbox, Email,
                                         # SEO, Appearance, Analytics, ActivityLogs, Backup
```

---

## 3. Catalyst Data Store Schema (17 Tables)

All tables inherit Catalyst's system primary key `ROWID` (64-bit integer string), `CREATORID`, `CREATEDTIME`, and `MODIFIEDTIME`.

| # | Table Name | Key Columns & Types | Indexes / Constraints | Purpose |
|---|---|---|---|---|
| 1 | `SiteProfile` | `profile_key` (varchar, unique), `full_name`, `headline`, `primary_role`, `animated_roles_json` (text), `intro_text` (text), `about_summary` (text), `career_objectives` (text), `technical_interests` (text), `strengths_json` (text), `learning_journey_json` (text), `email`, `phone`, `whatsapp_url`, `linkedin_url`, `github_url`, `location`, `avatar_object_key`, `is_published` (boolean) | `profile_key` unique | Core identity, hero, about, learning journey, contact & social links |
| 2 | `SiteSettings` | `setting_key` (varchar, unique), `theme_mode`, `accent_color`, `section_order_json` (text), `footer_text` (text), `seo_title`, `seo_description` (text), `canonical_url`, `og_title`, `og_description` (text), `og_image_key`, `indexing_enabled` (boolean), `email_sender_name`, `email_reply_to`, `email_provider` | `setting_key` unique | Appearance, section order/visibility, SEO metadata, email settings |
| 3 | `SkillCategories` | `slug` (varchar, unique), `name`, `description` (text), `display_order` (int), `is_published` (boolean) | `slug` unique | Editable skill category groupings |
| 4 | `Skills` | `category_slug` (indexed), `name` (indexed), `description` (text), `is_featured` (boolean), `display_order` (int), `project_slugs_json` (text), `is_published` (boolean) | `category_slug`, `name` | Skills linked to categories and evidence projects (no fake percentages) |
| 5 | `Projects` | `slug` (varchar, unique, indexed), `title` (indexed), `category` (indexed), `categories_json` (text), `summary` (text), `problem_statement` (text), `proposed_solution` (text), `my_contribution` (text), `architecture_notes` (text), `tech_stack_json` (text), `features_json` (text), `challenges_json` (text), `troubleshooting_examples_json` (text), `github_url`, `demo_url`, `project_status`, `is_featured` (boolean), `is_published` (boolean), `display_order` (int) | `slug` unique | Portfolio projects & case studies (`TechCare 360`, `ITDesk Pro`, etc.) |
| 6 | `ProjectImages` | `project_slug` (indexed), `object_key`, `caption`, `alt_text`, `display_order` (int) | `project_slug` | Project screenshot gallery metadata (stored in Stratus) |
| 7 | `Education` | `degree`, `department`, `college`, `university`, `graduation_year`, `achievements_json` (text), `coursework_json` (text), `display_order` (int), `is_published` (boolean) | — | Academic qualifications |
| 8 | `Certifications` | `title`, `issuing_org`, `issue_date`, `expiry_date`, `credential_id`, `verification_url`, `file_object_key`, `file_mime`, `display_order` (int), `is_published` (boolean) | — | Verified certifications & certificate files |
| 9 | `Experience` | `record_type`, `title`, `organization`, `location`, `start_date`, `end_date`, `is_current` (boolean), `description` (text), `highlights_json` (text), `display_order` (int), `is_published` (boolean) | — | Clearly typed records (`Employment`, `Internship`, `Training`, `Academic Project`, `Personal Project`) |
| 10 | `Resumes` | `slug` (varchar, unique), `title`, `category`, `target_role`, `description` (text), `current_object_key`, `file_name`, `file_size_bytes` (bigint), `version_number` (int), `download_count` (int), `is_featured` (boolean), `is_recommended` (boolean), `is_published` (boolean), `display_order` (int), `last_updated_at` | `slug` unique | Role-specific PDF resumes |
| 11 | `ResumeVersions` | `resume_slug` (indexed), `version_number` (int), `object_key`, `file_name`, `file_size_bytes` (bigint), `change_note`, `uploaded_by`, `uploaded_at` | `resume_slug` | Immutable upload version history for resumes |
| 12 | `ContactMessages` | `reference_id` (varchar, unique, indexed), `full_name`, `email` (indexed), `phone`, `company`, `enquiry_type` (indexed), `message` (text), `consent_accepted` (boolean), `status` (indexed), `is_read` (boolean), `is_starred` (boolean), `is_archived` (boolean), `private_notes` (text), `follow_up_date`, `admin_email_status`, `ack_email_status`, `submitted_at` | `reference_id` unique | Contact form submissions & admin inbox workflow |
| 13 | `EmailTemplates` | `template_key` (varchar, unique), `name`, `subject`, `body_html` (text), `body_text` (text), `is_enabled` (boolean) | `template_key` unique | Admin notification, visitor acknowledgement, and reply templates |
| 14 | `EmailLogs` | `message_ref_id` (indexed), `template_key`, `recipient_email`, `subject`, `body_snapshot` (text), `provider`, `status`, `provider_response` (text), `error_message` (text), `attempt_count` (int), `sent_at` | `message_ref_id` | Email delivery attempt tracking & safe retry logs |
| 15 | `Testimonials` | `author_name`, `author_role`, `organization`, `quote` (text), `relationship`, `is_verified` (boolean), `is_published` (boolean), `display_order` (int) | — | Genuine testimonials only (empty until real endorsements added) |
| 16 | `AnalyticsEvents` | `event_type` (indexed), `target_path` (indexed), `target_slug` (indexed), `referrer_source`, `occurred_at` (indexed) | `event_type`, `occurred_at` | Privacy-conscious page/project/resume/contact analytics (no PII/IPs) |
| 17 | `ActivityLogs` | `actor_email`, `action` (indexed), `entity_type`, `entity_id`, `summary` (text), `occurred_at` | `action` | Admin audit trail (never logs secrets or passwords) |

---

## 4. Stratus Object Storage Layout
Bucket: `hariharan-portfolio-assets` (`type: "protected"`, encryption enabled)
- `resumes/<slug>/v<version>_<sanitized_filename>.pdf`
- `projects/<slug>/<timestamp>_<sanitized_filename>`
- `certificates/<timestamp>_<sanitized_filename>`
- `profile/<timestamp>_<sanitized_filename>`
- `seo/<timestamp>_<sanitized_filename>`

Public visitors access published assets exclusively through backend endpoints that verify `is_published` status and prevent path traversal.

---

## 5. REST API Contract (`/server/portfolio_api/api/*` and `/api/*`)

### Public Endpoints
- `GET /api/portfolio/bootstrap` — Combined published profile, settings, section order, and counts
- `GET /api/portfolio/profile` — Published profile & about data
- `GET /api/portfolio/skills` — Published skill categories & skills
- `GET /api/portfolio/projects` — Published projects + images (supports `?category=&search=`)
- `GET /api/portfolio/projects/:slug` — Single published project case study + images
- `GET /api/portfolio/education` — Published education records
- `GET /api/portfolio/certifications` — Published certifications
- `GET /api/portfolio/experience` — Published experience records
- `GET /api/portfolio/resumes` — Published resumes (supports `?role=`)
- `GET /api/portfolio/resumes/:slug/file` — Stream published PDF (`?mode=preview|download`; increments download count on `download`)
- `GET /api/portfolio/testimonials` — Published verified testimonials
- `GET /api/portfolio/search?q=` — Global search across published projects, skills, certifications, experience, resumes
- `GET /api/portfolio/assets?key=` — Stream published non-resume assets (profile avatar, project screenshots, certificate previews)
- `POST /api/portfolio/contact` — Validate, rate-limit, store message in Data Store, trigger notification & acknowledgement emails safely
- `POST /api/portfolio/analytics` — Record privacy-conscious `page_view` / `project_view` event
- `GET /api/portfolio/sitemap.xml` & `GET /api/portfolio/robots.txt` — Dynamic SEO endpoints

### Auth Endpoints
- `GET /api/auth/me` — Verify Catalyst session and return `{ authenticated, isAdmin, user }`

### Protected Admin Endpoints (`requireAdmin`: Catalyst Auth + `App Administrator` role)
- `GET /api/admin/dashboard` — Real counts (enquiries, unread, projects, resumes, downloads, follow-ups, recent activity)
- `PUT /api/admin/profile` — Update profile & about content
- `GET / PUT /api/admin/settings` — Update appearance, section ordering, SEO, and email settings
- `POST /api/admin/upload` — Upload validated image/PDF asset to Stratus (`profile`, `projects`, `certificates`, `seo`)
- `POST / PUT / DELETE /api/admin/skill-categories` & `/api/admin/skills`
- `GET / POST / PUT / DELETE /api/admin/projects` & `/api/admin/projects/:slug/images`
- `GET / POST / PUT / DELETE /api/admin/resumes` (+ PDF upload, version history, delete)
- `POST / PUT / DELETE /api/admin/education`
- `POST / PUT / DELETE /api/admin/certifications`
- `POST / PUT / DELETE /api/admin/experience`
- `POST / PUT / DELETE /api/admin/testimonials`
- `GET / PUT / DELETE /api/admin/messages` (+ `POST /api/admin/messages/:id/reply`, `GET /api/admin/messages/export.csv`)
- `GET / PUT /api/admin/email-templates`, `GET /api/admin/email-logs`, `POST /api/admin/email-logs/:id/retry`
- `GET /api/admin/analytics` — Real aggregated page views, project views, resume downloads, contact submissions, referrers
- `GET /api/admin/activity-logs` — Paginated audit trail
- `GET / POST /api/admin/backup` — Export full JSON snapshot / restore validated JSON backup
- `POST /api/admin/seed` — Idempotently populate initial baseline records if tables are empty
