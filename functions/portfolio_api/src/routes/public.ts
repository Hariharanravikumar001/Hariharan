import crypto from 'crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { ENQUIRY_TYPES, TABLES } from '../config/constants';
import { ApiError } from '../middleware/errorHandler';
import { createRateLimiter } from '../middleware/rateLimit';
import { escapeHtml, parseWithSchema } from '../middleware/validate';
import { recordAnalyticsEvent } from '../services/analytics';
import type { CacheDriver } from '../services/cache';
import type { DataStoreDriver } from '../services/datastore';
import { processContactEmails } from '../services/email';
import {
  findDefaultSettingsRow,
  mapCertification,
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
import { sanitizeObjectKey, type StorageDriver } from '../services/storage';
import { buildPortfolioPdfBuffer } from '../utils/pdfGenerator';

const contactSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(140),
  email: z.string().trim().email('Valid email address is required').max(180),
  phone: z.string().trim().max(40).optional().default(''),
  company: z.string().trim().max(140).optional().default(''),
  enquiry_type: z.enum(ENQUIRY_TYPES),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  consent_accepted: z.boolean().optional().default(true),
  website_url: z.string().max(200).optional().default(''), // honeypot field
});

const analyticsSchema = z.object({
  event_type: z.enum(['page_view', 'project_view']),
  target_path: z.string().trim().max(240).default('/'),
  target_slug: z.string().trim().max(140).optional().default(''),
  referrer_source: z.string().trim().max(180).optional().default('direct'),
});

export interface PublicDeps {
  getDataStore: (req: Request) => DataStoreDriver;
  getStorage: (req: Request) => StorageDriver;
  getCache: (req: Request) => CacheDriver;
}

export function createPublicRouter(deps: PublicDeps) {
  const router = Router();
  const contactLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
    keyPrefix: 'contact',
  });

  let seedCheckDone = false;

  async function ensureSeededIfEmpty(ds: DataStoreDriver) {
    if (seedCheckDone) return;
    const [profileRows, resumeRows] = await Promise.all([
      ds.listAll(TABLES.SITE_PROFILE),
      ds.listAll(TABLES.RESUMES),
    ]);
    if (profileRows.length === 0 || resumeRows.length === 0) {
      await ensureSeedData(ds);
    }
    seedCheckDone = true;
  }

  router.get('/bootstrap', async (req, res, next) => {
    try {
      const cache = deps.getCache(req);
      const cached = await cache.get<Record<string, unknown>>('portfolio:bootstrap');
      if (cached) {
        res.json({ success: true, data: cached });
        return;
      }

      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);

      const [profileRows, settingsRows, projRows, resumeRows, certRows] = await Promise.all([
        ds.listAll(TABLES.SITE_PROFILE),
        ds.listAll(TABLES.SITE_SETTINGS),
        ds.listAll(TABLES.PROJECTS),
        ds.listAll(TABLES.RESUMES),
        ds.listAll(TABLES.CERTIFICATIONS),
      ]);

      const profile = profileRows[0] ? mapProfile(profileRows[0]) : null;
      const defaultSettingsRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultSettingsRow ? mapSettings(defaultSettingsRow) : null;
      const publishedProjects = projRows.map(mapProject).filter((p) => p.is_published);
      const publishedResumes = resumeRows.map(mapResume).filter((r) => r.is_published);
      const publishedCerts = certRows.map(mapCertification).filter((c) => c.is_published);

      const payload = {
        profile: profile?.is_published ? profile : null,
        settings,
        stats: {
          published_projects: publishedProjects.length,
          published_resumes: publishedResumes.length,
          published_certifications: publishedCerts.length,
        },
      };

      await cache.set('portfolio:bootstrap', payload, 1);
      res.json({ success: true, data: payload });
    } catch (err) {
      next(err);
    }
  });

  router.get('/profile', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const rows = await ds.listAll(TABLES.SITE_PROFILE);
      const profile = rows[0] ? mapProfile(rows[0]) : null;
      res.json({ success: true, data: profile?.is_published ? profile : null });
    } catch (err) {
      next(err);
    }
  });

  router.get('/skills', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const [catRows, skillRows] = await Promise.all([
        ds.listAll(TABLES.SKILL_CATEGORIES),
        ds.listAll(TABLES.SKILLS),
      ]);

      const categories = catRows
        .map(mapSkillCategory)
        .filter((c) => c.is_published)
        .sort((a, b) => a.display_order - b.display_order);

      const skills = skillRows
        .map(mapSkill)
        .filter((s) => s.is_published)
        .sort((a, b) => a.display_order - b.display_order);

      res.json({ success: true, data: { categories, skills } });
    } catch (err) {
      next(err);
    }
  });

  router.get('/projects', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const searchFilter =
        typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const [projRows, imgRows] = await Promise.all([
        ds.listAll(TABLES.PROJECTS),
        ds.listAll(TABLES.PROJECT_IMAGES),
      ]);

      const imagesBySlug = new Map<string, ReturnType<typeof mapProjectImage>[]>();
      for (const img of imgRows.map(mapProjectImage).sort((a, b) => a.display_order - b.display_order)) {
        const arr = imagesBySlug.get(img.project_slug) || [];
        arr.push(img);
        imagesBySlug.set(img.project_slug, arr);
      }

      let projects = projRows
        .map(mapProject)
        .filter((p) => p.is_published)
        .map((p) => ({ ...p, images: imagesBySlug.get(p.slug) || [] }))
        .sort((a, b) => a.display_order - b.display_order);

      if (categoryFilter && categoryFilter !== 'All') {
        projects = projects.filter(
          (p) =>
            p.category.toLowerCase() === categoryFilter.toLowerCase() ||
            p.categories.some((c) => c.toLowerCase() === categoryFilter.toLowerCase())
        );
      }

      if (searchFilter) {
        projects = projects.filter(
          (p) =>
            p.title.toLowerCase().includes(searchFilter) ||
            p.summary.toLowerCase().includes(searchFilter) ||
            p.tech_stack.some((t) => t.toLowerCase().includes(searchFilter))
        );
      }

      res.json({ success: true, data: projects });
    } catch (err) {
      next(err);
    }
  });

  router.get('/projects/:slug', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const [projRows, imgRows] = await Promise.all([
        ds.listAll(TABLES.PROJECTS),
        ds.listAll(TABLES.PROJECT_IMAGES),
      ]);

      const project = projRows
        .map(mapProject)
        .find((p) => p.slug === req.params.slug && p.is_published);

      if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found');
      }

      const images = imgRows
        .map(mapProjectImage)
        .filter((i) => i.project_slug === project.slug)
        .sort((a, b) => a.display_order - b.display_order);

      res.json({ success: true, data: { ...project, images } });
    } catch (err) {
      next(err);
    }
  });

  router.get('/education', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const rows = await ds.listAll(TABLES.EDUCATION);
      const data = rows
        .map(mapEducation)
        .filter((e) => e.is_published)
        .sort((a, b) => a.display_order - b.display_order);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/certifications', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const rows = await ds.listAll(TABLES.CERTIFICATIONS);
      const data = rows
        .map(mapCertification)
        .filter((c) => c.is_published)
        .sort((a, b) => a.display_order - b.display_order);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/experience', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const rows = await ds.listAll(TABLES.EXPERIENCE);
      const data = rows
        .map(mapExperience)
        .filter((e) => e.is_published)
        .sort((a, b) => a.display_order - b.display_order);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/resumes', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim().toLowerCase() : '';
      const rows = await ds.listAll(TABLES.RESUMES);
      let resumes = rows
        .map(mapResume)
        .filter((r) => r.is_published)
        .sort((a, b) => a.display_order - b.display_order);

      if (roleFilter) {
        resumes = resumes.filter(
          (r) =>
            r.category.toLowerCase().includes(roleFilter) ||
            r.target_role.toLowerCase().includes(roleFilter)
        );
      }
      res.json({ success: true, data: resumes });
    } catch (err) {
      next(err);
    }
  });

  router.get('/resumes/:slug/file', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const storage = deps.getStorage(req);
      const mode = req.query.mode === 'preview' ? 'preview' : 'download';

      const rows = await ds.listAll(TABLES.RESUMES);
      const resume = rows.map(mapResume).find((r) => r.slug === req.params.slug && r.is_published);
      if (!resume) {
        throw new ApiError(404, 'RESUME_NOT_FOUND', 'Published resume not found');
      }

      if (mode === 'download' && resume.ROWID) {
        await ds.update(TABLES.RESUMES, resume.ROWID, {
          download_count: (resume.download_count || 0) + 1,
        });
        await recordAnalyticsEvent(ds, {
          event_type: 'resume_download',
          target_path: `/resumes/${resume.slug}`,
          target_slug: resume.slug,
          referrer_source: String(req.headers.referer || 'direct').slice(0, 180),
        });
      }

      const safeDownloadName = resume.file_name.replace(/[^a-zA-Z0-9._-]+/g, '_');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'preview' ? 'inline' : 'attachment'}; filename="${safeDownloadName}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');

      if (resume.current_object_key.startsWith('builtin/')) {
        const [profileRows, skillRows, projRows, eduRows] = await Promise.all([
          ds.listAll(TABLES.SITE_PROFILE),
          ds.listAll(TABLES.SKILLS),
          ds.listAll(TABLES.PROJECTS),
          ds.listAll(TABLES.EDUCATION),
        ]);
        const profile = profileRows[0] ? mapProfile(profileRows[0]) : null;
        const edu = eduRows[0] ? mapEducation(eduRows[0]) : null;
        const skills = skillRows
          .map(mapSkill)
          .filter((s) => s.is_published)
          .slice(0, 18)
          .map((s) => s.name);
        const projects = projRows
          .map(mapProject)
          .filter((p) => p.is_published)
          .map((p) => ({ title: p.title, summary: p.summary }));

        const pdfBuffer = buildPortfolioPdfBuffer({
          fullName: profile?.full_name || 'Hariharan',
          targetRole: resume.target_role,
          email: profile?.email || '',
          phone: profile?.phone || '',
          summary: resume.description || profile?.about_summary || '',
          skills,
          projects,
          education: edu
            ? `${edu.degree} — ${edu.department} (Graduation: ${edu.graduation_year})`
            : 'Computer Science and Engineering Graduate (2026)',
        });
        res.send(pdfBuffer);
        return;
      }

      const { stream } = await storage.getObjectStream(resume.current_object_key);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  });

  router.get('/testimonials', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const rows = await ds.listAll(TABLES.TESTIMONIALS);
      const data = rows
        .map(mapTestimonial)
        .filter((t) => t.is_published && t.is_verified)
        .sort((a, b) => a.display_order - b.display_order);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/assets', async (req, res, next) => {
    try {
      const key = typeof req.query.key === 'string' ? req.query.key : '';
      const safeKey = sanitizeObjectKey(key);
      if (safeKey.startsWith('resumes/')) {
        throw new ApiError(403, 'FORBIDDEN', 'Use the resume file endpoint to access resumes');
      }

      const ds = deps.getDataStore(req);
      if (safeKey.startsWith('certificates/')) {
        const certs = (await ds.listAll(TABLES.CERTIFICATIONS)).map(mapCertification);
        const match = certs.find((c) => c.file_object_key === safeKey && c.is_published);
        if (!match) throw new ApiError(404, 'ASSET_NOT_FOUND', 'Published asset not found');
      } else if (safeKey.startsWith('projects/')) {
        const [projRows, imgRows] = await Promise.all([
          ds.listAll(TABLES.PROJECTS),
          ds.listAll(TABLES.PROJECT_IMAGES),
        ]);
        const publishedSlugs = new Set(
          projRows.map(mapProject).filter((p) => p.is_published).map((p) => p.slug)
        );
        const match = imgRows
          .map(mapProjectImage)
          .find((img) => img.object_key === safeKey && publishedSlugs.has(img.project_slug));
        if (!match) throw new ApiError(404, 'ASSET_NOT_FOUND', 'Published project image not found');
      } else if (safeKey.startsWith('profile/')) {
        const profileRows = await ds.listAll(TABLES.SITE_PROFILE);
        const profile = profileRows[0] ? mapProfile(profileRows[0]) : null;
        if (!profile || !profile.is_published || profile.avatar_object_key !== safeKey) {
          throw new ApiError(404, 'ASSET_NOT_FOUND', 'Published profile asset not found');
        }
      } else if (safeKey.startsWith('seo/')) {
        const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
        const defaultSettingsRow = findDefaultSettingsRow(settingsRows);
        const settings = defaultSettingsRow ? mapSettings(defaultSettingsRow) : null;
        if (!settings || settings.og_image_key !== safeKey) {
          throw new ApiError(404, 'ASSET_NOT_FOUND', 'Published SEO asset not found');
        }
      }

      const storage = deps.getStorage(req);
      const { stream, contentType } = await storage.getObjectStream(safeKey);
      res.setHeader('Content-Type', contentType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      if (!q || q.length < 2) {
        res.json({ success: true, data: { projects: [], skills: [], certifications: [], resumes: [], experience: [] } });
        return;
      }

      const ds = deps.getDataStore(req);
      const [projRows, skillRows, certRows, resumeRows, expRows] = await Promise.all([
        ds.listAll(TABLES.PROJECTS),
        ds.listAll(TABLES.SKILLS),
        ds.listAll(TABLES.CERTIFICATIONS),
        ds.listAll(TABLES.RESUMES),
        ds.listAll(TABLES.EXPERIENCE),
      ]);

      const projects = projRows
        .map(mapProject)
        .filter(
          (p) =>
            p.is_published &&
            (p.title.toLowerCase().includes(q) ||
              p.summary.toLowerCase().includes(q) ||
              p.tech_stack.some((t) => t.toLowerCase().includes(q)))
        );

      const skills = skillRows
        .map(mapSkill)
        .filter(
          (s) =>
            s.is_published &&
            (s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q))
        );

      const certifications = certRows
        .map(mapCertification)
        .filter(
          (c) =>
            c.is_published &&
            (c.title.toLowerCase().includes(q) || c.issuing_org.toLowerCase().includes(q))
        );

      const resumes = resumeRows
        .map(mapResume)
        .filter(
          (r) =>
            r.is_published &&
            (r.title.toLowerCase().includes(q) ||
              r.target_role.toLowerCase().includes(q) ||
              r.category.toLowerCase().includes(q))
        );

      const experience = expRows
        .map(mapExperience)
        .filter(
          (e) =>
            e.is_published &&
            (e.title.toLowerCase().includes(q) ||
              e.organization.toLowerCase().includes(q) ||
              e.description.toLowerCase().includes(q))
        );

      res.json({
        success: true,
        data: { projects, skills, certifications, resumes, experience },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/contact', contactLimiter, async (req, res, next) => {
    try {
      const payload = parseWithSchema(contactSchema, req.body);

      // Honeypot check: silently acknowledge bots without storing spam
      if (payload.website_url && payload.website_url.trim().length > 0) {
        res.status(200).json({
          success: true,
          data: { reference_id: 'ENQ-IGNORED', status: 'accepted' },
        });
        return;
      }

      const ds = deps.getDataStore(req);
      await ensureSeededIfEmpty(ds);
      const referenceId = `ENQ-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      const inserted = await ds.insert(TABLES.CONTACT_MESSAGES, {
        reference_id: referenceId,
        full_name: payload.full_name,
        email: payload.email,
        phone: payload.phone,
        company: payload.company,
        enquiry_type: payload.enquiry_type,
        message: payload.message,
        consent_accepted: true,
        status: 'New',
        is_read: false,
        is_starred: false,
        is_archived: false,
        private_notes: '',
        follow_up_date: '',
        admin_email_status: 'pending',
        ack_email_status: 'pending',
        submitted_at: new Date().toISOString(),
      });

      await recordAnalyticsEvent(ds, {
        event_type: 'contact_submit',
        target_path: '/contact',
        target_slug: payload.enquiry_type,
        referrer_source: String(req.headers.referer || 'direct').slice(0, 180),
      });

      const profileRows = await ds.listAll(TABLES.SITE_PROFILE);
      const adminEmail = profileRows[0] ? String(profileRows[0].email || '') : '';

      const emailResult = await processContactEmails(
        ds,
        req,
        String(inserted.ROWID),
        {
          reference_id: referenceId,
          full_name: payload.full_name,
          email: payload.email,
          phone: payload.phone || 'Not provided',
          company: payload.company || 'Not provided',
          enquiry_type: payload.enquiry_type,
          message: payload.message,
        },
        adminEmail
      );

      res.status(201).json({
        success: true,
        data: {
          reference_id: referenceId,
          admin_email_status: emailResult.admin_email_status,
          ack_email_status: emailResult.ack_email_status,
          message:
            emailResult.admin_email_status === 'sent'
              ? 'Thank you! Your message has been sent and saved with reference ID ' +
                referenceId +
                '.'
              : 'Thank you! Your message has been received and saved under reference ID ' +
                referenceId +
                '. Hariharan will review and respond shortly.',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/analytics', async (req, res, next) => {
    try {
      const payload = parseWithSchema(analyticsSchema, req.body);
      const ds = deps.getDataStore(req);
      await recordAnalyticsEvent(ds, {
        event_type: payload.event_type,
        target_path: String(payload.target_path || '/'),
        target_slug: String(payload.target_slug || ''),
        referrer_source: String(payload.referrer_source || 'direct'),
      });
      res.status(202).json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/sitemap.xml', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const [settingsRows, projRows] = await Promise.all([
        ds.listAll(TABLES.SITE_SETTINGS),
        ds.listAll(TABLES.PROJECTS),
      ]);
      const defaultSettingsRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultSettingsRow ? mapSettings(defaultSettingsRow) : null;
      const baseUrl = (settings?.canonical_url || `${req.protocol}://${req.get('host')}`).replace(
        /\/+$/,
        ''
      );
      const staticRoutes = [
        '/#/',
        '/#/about',
        '/#/skills',
        '/#/projects',
        '/#/certifications',
        '/#/resumes',
        '/#/contact',
      ];
      const projectRoutes = projRows
        .map(mapProject)
        .filter((p) => p.is_published)
        .map((p) => `/#/projects/${encodeURIComponent(p.slug)}`);

      const urls = [...staticRoutes, ...projectRoutes]
        .map((p) => `  <url><loc>${escapeHtml(baseUrl + p)}</loc></url>`)
        .join('\n');

      res.setHeader('Content-Type', 'application/xml');
      res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
    } catch (err) {
      next(err);
    }
  });

  router.get('/robots.txt', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultSettingsRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultSettingsRow ? mapSettings(defaultSettingsRow) : null;
      const indexing = settings?.indexing_enabled !== false;
      const baseUrl = (settings?.canonical_url || `${req.protocol}://${req.get('host')}`).replace(
        /\/+$/,
        ''
      );

      res.setHeader('Content-Type', 'text/plain');
      res.send(
        indexing
          ? `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/api/portfolio/sitemap.xml\n`
          : `User-agent: *\nDisallow: /\n`
      );
    } catch (err) {
      next(err);
    }
  });

  return router;
}
