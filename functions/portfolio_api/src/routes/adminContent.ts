import { Router, type Request } from 'express';
import { z } from 'zod';
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, TABLES } from '../config/constants';
import type { RequestWithAdmin } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';
import { parseWithSchema, sanitizeSlug } from '../middleware/validate';
import { recordActivity } from '../services/activity';
import type { CacheDriver } from '../services/cache';
import type { DataStoreDriver } from '../services/datastore';
import {
  findDefaultSettingsRow,
  mapActivityLog,
  mapCertification,
  mapContactMessage,
  mapEducation,
  mapExperience,
  mapProfile,
  mapProject,
  mapProjectImage,
  mapResume,
  mapSettings,
  mapSkill,
  mapSkillCategory,
  mapTestimonial,
} from '../services/mappers';
import { ensureSeedData } from '../services/seed';
import { sanitizeFileName, type StorageDriver, validateFileBuffer } from '../services/storage';
import { parseMultipartUpload } from '../utils/multipart';

export interface AdminDeps {
  getDataStore: (req: Request) => DataStoreDriver;
  getStorage: (req: Request) => StorageDriver;
  getCache: (req: Request) => CacheDriver;
}

const profileSchema = z.object({
  full_name: z.string().trim().min(1).max(140),
  headline: z.string().trim().min(1).max(250),
  primary_role: z.string().trim().min(1).max(140),
  animated_roles: z.array(z.string().trim().min(1).max(120)).min(1),
  intro_text: z.string().trim().max(4000).default(''),
  about_summary: z.string().trim().max(8000).default(''),
  career_objectives: z.string().trim().max(4000).default(''),
  technical_interests: z.string().trim().max(4000).default(''),
  strengths: z.array(z.string().trim().min(1).max(300)).default([]),
  highlights: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        description: z.string().trim().min(1).max(600),
        icon: z.enum(['wrench', 'headphones', 'server', 'code', 'shield', 'layers']).default('wrench'),
      })
    )
    .optional(),
  learning_journey: z
    .array(
      z.object({
        period: z.string().trim().max(80),
        title: z.string().trim().max(200),
        focus_area: z.string().trim().max(150),
        description: z.string().trim().max(1500),
      })
    )
    .default([]),
  email: z.string().trim().max(190).default(''),
  phone: z.string().trim().max(40).default(''),
  whatsapp_url: z.string().trim().max(250).default(''),
  linkedin_url: z.string().trim().max(250).default(''),
  github_url: z.string().trim().max(250).default(''),
  location: z.string().trim().max(140).default(''),
  avatar_object_key: z.string().trim().max(250).default(''),
  is_published: z.boolean().default(true),
});

const settingsSchema = z.object({
  theme_mode: z.enum(['light', 'dark', 'system']).default('light'),
  accent_color: z.string().trim().max(30).default('blue'),
  section_order: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        label: z.string().trim().min(1).max(120),
        visible: z.boolean(),
      })
    )
    .default([]),
  footer_text: z.string().trim().max(1000).default(''),
  seo_title: z.string().trim().max(250).default(''),
  seo_description: z.string().trim().max(1000).default(''),
  canonical_url: z.string().trim().max(250).default(''),
  og_title: z.string().trim().max(250).default(''),
  og_description: z.string().trim().max(1000).default(''),
  og_image_key: z.string().trim().max(250).default(''),
  indexing_enabled: z.boolean().default(true),
  email_sender_name: z.string().trim().max(140).default('Hariharan Portfolio'),
  email_reply_to: z.string().trim().max(190).default(''),
  email_provider: z.enum(['smtp', 'catalyst_mail', 'zeptomail', 'none']).default('none'),
});

const categorySchema = z.object({
  slug: z.string().trim().min(1).max(90).optional(),
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(2000).default(''),
  display_order: z.number().int().min(0).default(0),
  is_published: z.boolean().default(true),
});

const skillSchema = z.object({
  category_slug: z.string().trim().min(1).max(90),
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(2000).default(''),
  is_featured: z.boolean().default(false),
  display_order: z.number().int().min(0).default(0),
  project_slugs: z.array(z.string().trim()).default([]),
  is_published: z.boolean().default(true),
});

const featureInputSchema = z.union([
  z.string().trim().min(1),
  z.object({
    title: z.string().trim().min(1).max(300),
    status: z.enum(['completed', 'in_progress', 'planned']).default('in_progress'),
  }),
]);

const projectSchema = z.object({
  slug: z.string().trim().min(1).max(110).optional(),
  title: z.string().trim().min(1).max(190),
  category: z.string().trim().min(1).max(90),
  categories: z.array(z.string().trim()).default([]),
  summary: z.string().trim().max(3000).default(''),
  problem_statement: z.string().trim().max(5000).default(''),
  proposed_solution: z.string().trim().max(5000).default(''),
  my_contribution: z.string().trim().max(5000).default(''),
  architecture_notes: z.string().trim().max(5000).default(''),
  objectives: z.array(z.string().trim()).default([]),
  troubleshooting_approach: z.string().trim().max(3000).default(''),
  tech_stack: z.array(z.string().trim()).default([]),
  features: z.array(featureInputSchema).default([]),
  challenges: z.array(z.string().trim()).default([]),
  troubleshooting_examples: z
    .array(
      z.object({
        issue: z.string().trim().max(500),
        root_cause: z.string().trim().max(1000),
        resolution: z.string().trim().max(1000),
      })
    )
    .default([]),
  github_url: z.string().trim().max(250).default(''),
  demo_url: z.string().trim().max(250).default(''),
  project_status: z.enum(['Completed', 'In Development', 'Prototype', 'Planned']).default('Completed'),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(true),
  display_order: z.number().int().min(0).default(0),
});

const educationSchema = z.object({
  degree: z.string().trim().min(1).max(170),
  department: z.string().trim().min(1).max(170),
  college: z.string().trim().max(190).default(''),
  university: z.string().trim().max(190).default(''),
  graduation_year: z.string().trim().min(1).max(30),
  achievements: z.array(z.string().trim()).default([]),
  coursework: z.array(z.string().trim()).default([]),
  display_order: z.number().int().min(0).default(0),
  is_published: z.boolean().default(true),
});

const certSchema = z.object({
  title: z.string().trim().min(1).max(190),
  issuing_org: z.string().trim().min(1).max(190),
  issue_date: z.string().trim().max(30).default(''),
  expiry_date: z.string().trim().max(30).default(''),
  credential_id: z.string().trim().max(110).default(''),
  verification_url: z.string().trim().max(250).default(''),
  file_object_key: z.string().trim().max(250).default(''),
  file_mime: z.string().trim().max(90).default(''),
  display_order: z.number().int().min(0).default(0),
  is_published: z.boolean().default(true),
});

const experienceSchema = z.object({
  record_type: z.enum([
    'Employment',
    'Internship',
    'Training',
    'Academic Project',
    'Personal Project',
  ]),
  title: z.string().trim().min(1).max(190),
  organization: z.string().trim().min(1).max(190),
  location: z.string().trim().max(140).default(''),
  start_date: z.string().trim().max(30).default(''),
  end_date: z.string().trim().max(30).default(''),
  is_current: z.boolean().default(false),
  description: z.string().trim().max(4000).default(''),
  highlights: z.array(z.string().trim()).default([]),
  display_order: z.number().int().min(0).default(0),
  is_published: z.boolean().default(true),
});

const testimonialSchema = z.object({
  author_name: z.string().trim().min(1).max(140),
  author_role: z.string().trim().max(140).default(''),
  organization: z.string().trim().max(140).default(''),
  quote: z.string().trim().min(10).max(3000),
  relationship: z.string().trim().max(110).default(''),
  is_verified: z.boolean().default(false),
  is_published: z.boolean().default(false),
  display_order: z.number().int().min(0).default(0),
});

export function registerAdminContentRoutes(router: Router, deps: AdminDeps) {
  const actor = (req: Request) => (req as RequestWithAdmin).adminUser?.email_id || 'admin';

  router.get('/dashboard', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const [messages, projects, resumes, activity, analytics] = await Promise.all([
        ds.listAll(TABLES.CONTACT_MESSAGES),
        ds.listAll(TABLES.PROJECTS),
        ds.listAll(TABLES.RESUMES),
        ds.listAll(TABLES.ACTIVITY_LOGS),
        ds.listAll(TABLES.ANALYTICS_EVENTS),
      ]);

      const mappedMsgs = messages.map(mapContactMessage);
      const mappedProjs = projects.map(mapProject);
      const mappedResumes = resumes.map(mapResume);
      const mappedLogs = activity
        .map(mapActivityLog)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
        .slice(0, 12);

      const pendingFollowUps = mappedMsgs
        .filter((m) => m.follow_up_date && m.status !== 'Closed' && !m.is_archived)
        .sort((a, b) => a.follow_up_date.localeCompare(b.follow_up_date))
        .slice(0, 10);

      res.json({
        success: true,
        data: {
          counts: {
            total_enquiries: mappedMsgs.length,
            new_enquiries: mappedMsgs.filter((m) => m.status === 'New').length,
            unread_enquiries: mappedMsgs.filter((m) => !m.is_read && !m.is_archived).length,
            published_projects: mappedProjs.filter((p) => p.is_published).length,
            total_projects: mappedProjs.length,
            published_resumes: mappedResumes.filter((r) => r.is_published).length,
            resume_downloads: mappedResumes.reduce((sum, r) => sum + (r.download_count || 0), 0),
            total_page_views: analytics.filter((a) => a.event_type === 'page_view').length,
          },
          recent_activity: mappedLogs,
          pending_follow_ups: pendingFollowUps,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/profile', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const rows = await ds.listAll(TABLES.SITE_PROFILE);
      res.json({ success: true, data: rows[0] ? mapProfile(rows[0]) : null });
    } catch (err) {
      next(err);
    }
  });

  router.put('/profile', async (req, res, next) => {
    try {
      const data = parseWithSchema(profileSchema, req.body);
      const ds = deps.getDataStore(req);
      const rows = await ds.listAll(TABLES.SITE_PROFILE);

      const existingProfile = rows[0] ? mapProfile(rows[0]) : null;
      const nextHighlights = data.highlights ?? existingProfile?.highlights ?? [];
      const rowPayload = {
        profile_key: 'primary',
        full_name: data.full_name,
        headline: data.headline,
        primary_role: data.primary_role,
        animated_roles_json: JSON.stringify(data.animated_roles),
        intro_text: data.intro_text,
        about_summary: data.about_summary,
        career_objectives: data.career_objectives,
        technical_interests: data.technical_interests,
        strengths_json: JSON.stringify({
          strengths: data.strengths,
          highlights: nextHighlights,
        }),
        learning_journey_json: JSON.stringify(data.learning_journey),
        email: data.email,
        phone: data.phone,
        whatsapp_url: data.whatsapp_url,
        linkedin_url: data.linkedin_url,
        github_url: data.github_url,
        location: data.location,
        avatar_object_key: data.avatar_object_key,
        is_published: data.is_published,
      };

      const saved = rows[0]?.ROWID
        ? await ds.update(TABLES.SITE_PROFILE, String(rows[0].ROWID), rowPayload)
        : await ds.insert(TABLES.SITE_PROFILE, rowPayload);

      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_PROFILE',
        entity_type: 'SiteProfile',
        entity_id: String(saved.ROWID || 'primary'),
        summary: `Updated portfolio profile (${data.full_name})`,
      });
      res.json({ success: true, data: mapProfile(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      let rows = await ds.listAll(TABLES.SITE_SETTINGS);
      let defaultRow = findDefaultSettingsRow(rows);
      if (!defaultRow) {
        await ensureSeedData(ds);
        rows = await ds.listAll(TABLES.SITE_SETTINGS);
        defaultRow = findDefaultSettingsRow(rows);
      }
      res.json({ success: true, data: defaultRow ? mapSettings(defaultRow) : null });
    } catch (err) {
      next(err);
    }
  });

  router.put('/settings', async (req, res, next) => {
    try {
      const data = parseWithSchema(settingsSchema, req.body);
      const ds = deps.getDataStore(req);
      const rows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(rows);

      const rowPayload = {
        setting_key: 'default',
        theme_mode: data.theme_mode,
        accent_color: data.accent_color,
        section_order_json: JSON.stringify(data.section_order),
        footer_text: data.footer_text,
        seo_title: data.seo_title,
        seo_description: data.seo_description,
        canonical_url: data.canonical_url,
        og_title: data.og_title,
        og_description: data.og_description,
        og_image_key: data.og_image_key,
        indexing_enabled: data.indexing_enabled,
        email_sender_name: data.email_sender_name,
        email_reply_to: data.email_reply_to,
        email_provider: data.email_provider,
      };

      const saved = defaultRow?.ROWID
        ? await ds.update(TABLES.SITE_SETTINGS, String(defaultRow.ROWID), rowPayload)
        : await ds.insert(TABLES.SITE_SETTINGS, rowPayload);

      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_SETTINGS',
        entity_type: 'SiteSettings',
        entity_id: String(saved.ROWID || 'default'),
        summary: 'Updated appearance, SEO, and email settings',
      });
      res.json({ success: true, data: mapSettings(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/upload', async (req, res, next) => {
    try {
      const parsed = await parseMultipartUpload(req, MAX_PDF_BYTES);
      if (!parsed.file) {
        throw new ApiError(400, 'FILE_REQUIRED', 'No file provided');
      }
      const folder = parsed.fields.folder || 'profile';
      const allowedFolders = ['profile', 'projects', 'certificates', 'seo'];
      if (!allowedFolders.includes(folder)) {
        throw new ApiError(400, 'INVALID_FOLDER', 'Invalid upload folder');
      }
      const kind = folder === 'certificates' ? 'certificate' : 'image';
      const maxCheck = kind === 'image' ? MAX_IMAGE_BYTES : MAX_PDF_BYTES;
      if (parsed.file.buffer.length > maxCheck) {
        throw new ApiError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds maximum allowed size');
      }

      const validated = validateFileBuffer(
        parsed.file.buffer,
        parsed.file.mimeType,
        parsed.file.fileName,
        kind
      );

      const safeBase = sanitizeFileName(parsed.file.fileName.replace(/\.[^.]+$/, ''));
      const subPrefix =
        folder === 'projects' && parsed.fields.project_slug
          ? `projects/${sanitizeSlug(parsed.fields.project_slug)}/`
          : `${folder}/`;
      const objectKey = `${subPrefix}${Date.now()}_${safeBase}${validated.ext}`;

      await deps.getStorage(req).putObject(objectKey, parsed.file.buffer, validated.contentType);
      await recordActivity(deps.getDataStore(req), {
        actor_email: actor(req),
        action: 'UPLOAD_ASSET',
        entity_type: 'StorageObject',
        entity_id: objectKey,
        summary: `Uploaded ${objectKey} (${validated.contentType})`,
      });

      res.status(201).json({
        success: true,
        data: {
          object_key: objectKey,
          content_type: validated.contentType,
          size_bytes: parsed.file.buffer.length,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Skill Categories & Skills ---
  router.get('/skill-categories', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.SKILL_CATEGORIES);
      res.json({
        success: true,
        data: rows.map(mapSkillCategory).sort((a, b) => a.display_order - b.display_order),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/skill-categories', async (req, res, next) => {
    try {
      const data = parseWithSchema(categorySchema, req.body);
      const slug = sanitizeSlug(data.slug || data.name);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.SKILL_CATEGORIES, { ...data, slug });
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CREATE_SKILL_CATEGORY',
        entity_type: 'SkillCategories',
        entity_id: String(saved.ROWID),
        summary: `Created skill category ${data.name}`,
      });
      res.status(201).json({ success: true, data: mapSkillCategory(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/skill-categories/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(categorySchema.partial(), req.body);
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.SKILL_CATEGORIES, req.params.id, data);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: mapSkillCategory(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/skill-categories/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.SKILL_CATEGORIES, req.params.id);
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'DELETE_SKILL_CATEGORY',
        entity_type: 'SkillCategories',
        entity_id: req.params.id,
        summary: `Deleted skill category ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/skills', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.SKILLS);
      res.json({
        success: true,
        data: rows.map(mapSkill).sort((a, b) => a.display_order - b.display_order),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/skills', async (req, res, next) => {
    try {
      const data = parseWithSchema(skillSchema, req.body);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.SKILLS, {
        category_slug: data.category_slug,
        name: data.name,
        description: data.description,
        is_featured: data.is_featured,
        display_order: data.display_order,
        project_slugs_json: JSON.stringify(data.project_slugs),
        is_published: data.is_published,
      });
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CREATE_SKILL',
        entity_type: 'Skills',
        entity_id: String(saved.ROWID),
        summary: `Created skill ${data.name}`,
      });
      res.status(201).json({ success: true, data: mapSkill(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/skills/reorder', async (req, res, next) => {
    try {
      const schema = z.object({
        items: z.array(z.object({ ROWID: z.string(), display_order: z.number().int().min(0) })),
      });
      const { items } = parseWithSchema(schema, req.body);
      const ds = deps.getDataStore(req);
      await Promise.all(
        items.map((item) => ds.update(TABLES.SKILLS, item.ROWID, { display_order: item.display_order }))
      );
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.put('/skills/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(skillSchema.partial(), req.body);
      const patch: Record<string, unknown> = { ...data };
      if (data.project_slugs !== undefined) {
        patch.project_slugs_json = JSON.stringify(data.project_slugs);
        delete patch.project_slugs;
      }
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.SKILLS, req.params.id, patch);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: mapSkill(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/skills/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.SKILLS, req.params.id);
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'DELETE_SKILL',
        entity_type: 'Skills',
        entity_id: req.params.id,
        summary: `Deleted skill ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Projects & Project Images ---
  router.get('/projects', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const [projRows, imgRows] = await Promise.all([
        ds.listAll(TABLES.PROJECTS),
        ds.listAll(TABLES.PROJECT_IMAGES),
      ]);
      const imagesBySlug = new Map<string, ReturnType<typeof mapProjectImage>[]>();
      for (const img of imgRows.map(mapProjectImage).sort((a, b) => a.display_order - b.display_order)) {
        const list = imagesBySlug.get(img.project_slug) || [];
        list.push(img);
        imagesBySlug.set(img.project_slug, list);
      }
      const data = projRows
        .map(mapProject)
        .map((p) => ({ ...p, images: imagesBySlug.get(p.slug) || [] }))
        .sort((a, b) => a.display_order - b.display_order);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects', async (req, res, next) => {
    try {
      const data = parseWithSchema(projectSchema, req.body);
      const slug = sanitizeSlug(data.slug || data.title);
      const ds = deps.getDataStore(req);
      const objectives = data.objectives ?? [];
      const features = data.features ?? [];
      const serializedArchitecture =
        objectives.length > 0 || data.troubleshooting_approach
          ? JSON.stringify({
              notes: data.architecture_notes,
              objectives,
              troubleshooting_approach: data.troubleshooting_approach,
            })
          : data.architecture_notes;
      const saved = await ds.insert(TABLES.PROJECTS, {
        slug,
        title: data.title,
        category: data.category,
        categories_json: JSON.stringify(data.categories),
        summary: data.summary,
        problem_statement: data.problem_statement,
        proposed_solution: data.proposed_solution,
        my_contribution: data.my_contribution,
        architecture_notes: serializedArchitecture,
        tech_stack_json: JSON.stringify(data.tech_stack),
        features_json: JSON.stringify(
          features.map((f) =>
            typeof f === 'string' ? { title: f, status: 'in_progress' } : f
          )
        ),
        challenges_json: JSON.stringify(data.challenges),
        troubleshooting_examples_json: JSON.stringify(data.troubleshooting_examples),
        github_url: data.github_url,
        demo_url: data.demo_url,
        project_status: data.project_status,
        is_featured: data.is_featured,
        is_published: data.is_published,
        display_order: data.display_order,
      });
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CREATE_PROJECT',
        entity_type: 'Projects',
        entity_id: String(saved.ROWID),
        summary: `Created project ${data.title}`,
      });
      res.status(201).json({ success: true, data: mapProject(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/projects/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(projectSchema.partial(), req.body);
      const ds = deps.getDataStore(req);
      const existingRow = await ds.findById(TABLES.PROJECTS, req.params.id);
      const existing = existingRow ? mapProject(existingRow) : null;
      const patch: Record<string, unknown> = { ...data };
      delete patch.slug;
      if (data.categories !== undefined) {
        patch.categories_json = JSON.stringify(data.categories);
        delete patch.categories;
      }
      if (data.tech_stack !== undefined) {
        patch.tech_stack_json = JSON.stringify(data.tech_stack);
        delete patch.tech_stack;
      }
      if (data.features !== undefined) {
        patch.features_json = JSON.stringify(
          data.features.map((f) =>
            typeof f === 'string' ? { title: f, status: 'in_progress' } : f
          )
        );
        delete patch.features;
      }
      if (data.challenges !== undefined) {
        patch.challenges_json = JSON.stringify(data.challenges);
        delete patch.challenges;
      }
      if (data.troubleshooting_examples !== undefined) {
        patch.troubleshooting_examples_json = JSON.stringify(data.troubleshooting_examples);
        delete patch.troubleshooting_examples;
      }
      if (
        data.architecture_notes !== undefined ||
        data.objectives !== undefined ||
        data.troubleshooting_approach !== undefined
      ) {
        const nextNotes = data.architecture_notes ?? existing?.architecture_notes ?? '';
        const nextObjectives = data.objectives ?? existing?.objectives ?? [];
        const nextApproach =
          data.troubleshooting_approach ?? existing?.troubleshooting_approach ?? '';
        patch.architecture_notes =
          nextObjectives.length > 0 || nextApproach
            ? JSON.stringify({
                notes: nextNotes,
                objectives: nextObjectives,
                troubleshooting_approach: nextApproach,
              })
            : nextNotes;
        delete patch.objectives;
        delete patch.troubleshooting_approach;
      }
      const updated = await ds.update(TABLES.PROJECTS, req.params.id, patch);
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_PROJECT',
        entity_type: 'Projects',
        entity_id: req.params.id,
        summary: `Updated project ${updated.title || req.params.id}`,
      });
      res.json({ success: true, data: mapProject(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/projects/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.PROJECTS, req.params.id);
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'DELETE_PROJECT',
        entity_type: 'Projects',
        entity_id: req.params.id,
        summary: `Deleted project ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/:slug/images', async (req, res, next) => {
    try {
      const schema = z.object({
        object_key: z.string().trim().min(1).max(250),
        caption: z.string().trim().max(250).default(''),
        alt_text: z.string().trim().max(250).default(''),
        display_order: z.number().int().min(0).default(0),
      });
      const data = parseWithSchema(schema, req.body);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.PROJECT_IMAGES, {
        project_slug: req.params.slug,
        ...data,
      });
      await deps.getCache(req).invalidate();
      res.status(201).json({ success: true, data: mapProjectImage(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/projects/images/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const existing = await ds.findById(TABLES.PROJECT_IMAGES, req.params.id);
      if (existing?.object_key) {
        await deps
          .getStorage(req)
          .deleteObject(String(existing.object_key))
          .catch(() => {});
      }
      await ds.remove(TABLES.PROJECT_IMAGES, req.params.id);
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Education ---
  router.get('/education', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.EDUCATION);
      res.json({
        success: true,
        data: rows.map(mapEducation).sort((a, b) => a.display_order - b.display_order),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/education', async (req, res, next) => {
    try {
      const data = parseWithSchema(educationSchema, req.body);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.EDUCATION, {
        degree: data.degree,
        department: data.department,
        college: data.college,
        university: data.university,
        graduation_year: data.graduation_year,
        achievements_json: JSON.stringify(data.achievements),
        coursework_json: JSON.stringify(data.coursework),
        display_order: data.display_order,
        is_published: data.is_published,
      });
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CREATE_EDUCATION',
        entity_type: 'Education',
        entity_id: String(saved.ROWID),
        summary: `Added education ${data.degree}`,
      });
      res.status(201).json({ success: true, data: mapEducation(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/education/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(educationSchema.partial(), req.body);
      const patch: Record<string, unknown> = { ...data };
      if (data.achievements !== undefined) {
        patch.achievements_json = JSON.stringify(data.achievements);
        delete patch.achievements;
      }
      if (data.coursework !== undefined) {
        patch.coursework_json = JSON.stringify(data.coursework);
        delete patch.coursework;
      }
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.EDUCATION, req.params.id, patch);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: mapEducation(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/education/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.EDUCATION, req.params.id);
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Certifications ---
  router.get('/certifications', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.CERTIFICATIONS);
      res.json({
        success: true,
        data: rows.map(mapCertification).sort((a, b) => a.display_order - b.display_order),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/certifications', async (req, res, next) => {
    try {
      const data = parseWithSchema(certSchema, req.body);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.CERTIFICATIONS, data);
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CREATE_CERTIFICATION',
        entity_type: 'Certifications',
        entity_id: String(saved.ROWID),
        summary: `Added certification ${data.title}`,
      });
      res.status(201).json({ success: true, data: mapCertification(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/certifications/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(certSchema.partial(), req.body);
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.CERTIFICATIONS, req.params.id, data);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: mapCertification(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/certifications/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.CERTIFICATIONS, req.params.id);
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Experience ---
  router.get('/experience', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.EXPERIENCE);
      res.json({
        success: true,
        data: rows.map(mapExperience).sort((a, b) => a.display_order - b.display_order),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/experience', async (req, res, next) => {
    try {
      const data = parseWithSchema(experienceSchema, req.body);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.EXPERIENCE, {
        record_type: data.record_type,
        title: data.title,
        organization: data.organization,
        location: data.location,
        start_date: data.start_date,
        end_date: data.end_date,
        is_current: data.is_current,
        description: data.description,
        highlights_json: JSON.stringify(data.highlights),
        display_order: data.display_order,
        is_published: data.is_published,
      });
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CREATE_EXPERIENCE',
        entity_type: 'Experience',
        entity_id: String(saved.ROWID),
        summary: `Added ${data.record_type}: ${data.title}`,
      });
      res.status(201).json({ success: true, data: mapExperience(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/experience/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(experienceSchema.partial(), req.body);
      const patch: Record<string, unknown> = { ...data };
      if (data.highlights !== undefined) {
        patch.highlights_json = JSON.stringify(data.highlights);
        delete patch.highlights;
      }
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.EXPERIENCE, req.params.id, patch);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: mapExperience(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/experience/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.EXPERIENCE, req.params.id);
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Testimonials ---
  router.get('/testimonials', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.TESTIMONIALS);
      res.json({
        success: true,
        data: rows.map(mapTestimonial).sort((a, b) => a.display_order - b.display_order),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/testimonials', async (req, res, next) => {
    try {
      const data = parseWithSchema(testimonialSchema, req.body);
      const ds = deps.getDataStore(req);
      const saved = await ds.insert(TABLES.TESTIMONIALS, data);
      await deps.getCache(req).invalidate();
      res.status(201).json({ success: true, data: mapTestimonial(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/testimonials/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(testimonialSchema.partial(), req.body);
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.TESTIMONIALS, req.params.id, data);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: mapTestimonial(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/testimonials/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.TESTIMONIALS, req.params.id);
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/seed', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const result = await ensureSeedData(ds);
      await deps.getCache(req).invalidate();
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  });
}
