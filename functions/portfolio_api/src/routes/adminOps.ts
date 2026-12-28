import { Router, type Request } from 'express';
import { z } from 'zod';
import { MAX_PDF_BYTES, RESUME_CATEGORIES, TABLES } from '../config/constants';
import type { RequestWithAdmin } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';
import { parseBoolean, parseWithSchema, sanitizeSlug } from '../middleware/validate';
import { recordActivity } from '../services/activity';
import { buildAnalyticsSummary } from '../services/analytics';
import { dispatchAndLogEmail, getEmailConfigStatus, renderTemplate } from '../services/email';
import {
  ADMIN_AUTH_SETTING_KEY,
  getOrCreateAdminAuth,
  hashSecret,
  saveAdminAuthState,
  verifySecret,
} from '../services/adminAuth';
import {
  findDefaultSettingsRow,
  mapActivityLog,
  mapAnalyticsEvent,
  mapContactMessage,
  mapEducation,
  mapEmailLog,
  mapEmailTemplate,
  mapProfile,
  mapProject,
  mapResume,
  mapResumeVersion,
  mapSettings,
  mapSkill,
} from '../services/mappers';
import { sanitizeFileName, validateFileBuffer } from '../services/storage';
import { parseMultipartUpload } from '../utils/multipart';
import { buildPortfolioPdfBuffer } from '../utils/pdfGenerator';
import type { AdminDeps } from './adminContent';

const resumeMetaSchema = z.object({
  title: z.string().trim().min(1).max(190),
  category: z.enum(RESUME_CATEGORIES),
  target_role: z.string().trim().min(1).max(140),
  description: z.string().trim().max(3000).default(''),
  is_featured: z.boolean().default(false),
  is_recommended: z.boolean().default(false),
  is_published: z.boolean().default(true),
  display_order: z.number().int().min(0).default(0),
  change_note: z.string().trim().max(240).optional().default(''),
});

const messageUpdateSchema = z.object({
  status: z.enum(['New', 'In Progress', 'Replied', 'Closed']).optional(),
  is_read: z.boolean().optional(),
  is_starred: z.boolean().optional(),
  is_archived: z.boolean().optional(),
  private_notes: z.string().max(5000).optional(),
  follow_up_date: z.string().max(30).optional(),
});

const replySchema = z.object({
  subject: z.string().trim().min(1).max(240),
  body: z.string().trim().min(1).max(10000),
  log_only: z.boolean().optional().default(false),
});

const templateUpdateSchema = z.object({
  name: z.string().trim().min(1).max(140).optional(),
  subject: z.string().trim().min(1).max(240),
  body_html: z.string().trim().min(1).max(10000),
  body_text: z.string().trim().min(1).max(10000),
  is_enabled: z.boolean().default(true),
});

export function registerAdminOpsRoutes(router: Router, deps: AdminDeps) {
  const actor = (req: Request) => (req as RequestWithAdmin).adminUser?.email_id || 'admin';

  // --- Resume Manager ---
  router.get('/resumes', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const [resumeRows, versionRows] = await Promise.all([
        ds.listAll(TABLES.RESUMES),
        ds.listAll(TABLES.RESUME_VERSIONS),
      ]);
      const versionsBySlug = new Map<string, ReturnType<typeof mapResumeVersion>[]>();
      for (const v of versionRows
        .map(mapResumeVersion)
        .sort((a, b) => b.version_number - a.version_number)) {
        const arr = versionsBySlug.get(v.resume_slug) || [];
        arr.push(v);
        versionsBySlug.set(v.resume_slug, arr);
      }
      const data = resumeRows
        .map(mapResume)
        .sort((a, b) => a.display_order - b.display_order)
        .map((r) => ({ ...r, versions: versionsBySlug.get(r.slug) || [] }));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.post('/resumes', async (req, res, next) => {
    try {
      const parsed = await parseMultipartUpload(req, MAX_PDF_BYTES);
      if (!parsed.file) {
        throw new ApiError(400, 'PDF_REQUIRED', 'Resume PDF file is required');
      }

      const meta = parseWithSchema(resumeMetaSchema, {
        title: parsed.fields.title,
        category: parsed.fields.category,
        target_role: parsed.fields.target_role,
        description: parsed.fields.description || '',
        is_featured: parseBoolean(parsed.fields.is_featured, false),
        is_recommended: parseBoolean(parsed.fields.is_recommended, false),
        is_published: parseBoolean(parsed.fields.is_published, true),
        display_order: Number(parsed.fields.display_order || 0),
        change_note: parsed.fields.change_note || 'Initial upload',
      });

      const validated = validateFileBuffer(
        parsed.file.buffer,
        parsed.file.mimeType,
        parsed.file.fileName,
        'pdf'
      );

      const ds = deps.getDataStore(req);
      const storage = deps.getStorage(req);
      const baseSlug = sanitizeSlug(parsed.fields.slug || meta.title);
      const existing = (await ds.listAll(TABLES.RESUMES)).map(mapResume);
      const slug = existing.some((r) => r.slug === baseSlug)
        ? `${baseSlug}-${Date.now().toString().slice(-4)}`
        : baseSlug;

      const safeFile = sanitizeFileName(parsed.file.fileName);
      const objectKey = `resumes/${slug}/v1_${safeFile.endsWith('.pdf') ? safeFile : `${safeFile}.pdf`}`;
      const now = new Date().toISOString();

      await storage.putObject(objectKey, parsed.file.buffer, validated.contentType);

      const saved = await ds.insert(TABLES.RESUMES, {
        slug,
        title: meta.title,
        category: meta.category,
        target_role: meta.target_role,
        description: meta.description,
        current_object_key: objectKey,
        file_name: safeFile.endsWith('.pdf') ? safeFile : `${safeFile}.pdf`,
        file_size_bytes: parsed.file.buffer.length,
        version_number: 1,
        download_count: 0,
        is_featured: meta.is_featured,
        is_recommended: meta.is_recommended,
        is_published: meta.is_published,
        display_order: meta.display_order,
        last_updated_at: now,
      });

      await ds.insert(TABLES.RESUME_VERSIONS, {
        resume_slug: slug,
        version_number: 1,
        object_key: objectKey,
        file_name: safeFile.endsWith('.pdf') ? safeFile : `${safeFile}.pdf`,
        file_size_bytes: parsed.file.buffer.length,
        change_note: meta.change_note || 'Initial upload',
        uploaded_by: actor(req),
        uploaded_at: now,
      });

      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPLOAD_RESUME',
        entity_type: 'Resumes',
        entity_id: String(saved.ROWID),
        summary: `Uploaded resume "${meta.title}" (v1)`,
      });

      res.status(201).json({ success: true, data: mapResume(saved) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/resumes/reorder', async (req, res, next) => {
    try {
      const schema = z.object({
        items: z.array(z.object({ ROWID: z.string(), display_order: z.number().int().min(0) })),
      });
      const { items } = parseWithSchema(schema, req.body);
      const ds = deps.getDataStore(req);
      await Promise.all(
        items.map((item) => ds.update(TABLES.RESUMES, item.ROWID, { display_order: item.display_order }))
      );
      await deps.getCache(req).invalidate();
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.put('/resumes/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const existingRow = await ds.findById(TABLES.RESUMES, req.params.id);
      if (!existingRow) {
        throw new ApiError(404, 'RESUME_NOT_FOUND', 'Resume not found');
      }
      const existing = mapResume(existingRow);

      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('multipart/form-data')) {
        const parsed = await parseMultipartUpload(req, MAX_PDF_BYTES);
        const patch: Record<string, unknown> = {
          last_updated_at: new Date().toISOString(),
        };
        if (parsed.fields.title) patch.title = parsed.fields.title.trim();
        if (parsed.fields.category) patch.category = parsed.fields.category.trim();
        if (parsed.fields.target_role) patch.target_role = parsed.fields.target_role.trim();
        if (parsed.fields.description !== undefined) patch.description = parsed.fields.description.trim();
        if (parsed.fields.is_featured !== undefined)
          patch.is_featured = parseBoolean(parsed.fields.is_featured, existing.is_featured);
        if (parsed.fields.is_recommended !== undefined)
          patch.is_recommended = parseBoolean(parsed.fields.is_recommended, existing.is_recommended);
        if (parsed.fields.is_published !== undefined)
          patch.is_published = parseBoolean(parsed.fields.is_published, existing.is_published);
        if (parsed.fields.display_order !== undefined)
          patch.display_order = Number(parsed.fields.display_order);

        if (parsed.file) {
          const validated = validateFileBuffer(
            parsed.file.buffer,
            parsed.file.mimeType,
            parsed.file.fileName,
            'pdf'
          );
          const nextVersion = (existing.version_number || 1) + 1;
          const safeFile = sanitizeFileName(parsed.file.fileName);
          const finalFile = safeFile.endsWith('.pdf') ? safeFile : `${safeFile}.pdf`;
          const objectKey = `resumes/${existing.slug}/v${nextVersion}_${finalFile}`;

          await deps.getStorage(req).putObject(objectKey, parsed.file.buffer, validated.contentType);

          patch.current_object_key = objectKey;
          patch.file_name = finalFile;
          patch.file_size_bytes = parsed.file.buffer.length;
          patch.version_number = nextVersion;

          await ds.insert(TABLES.RESUME_VERSIONS, {
            resume_slug: existing.slug,
            version_number: nextVersion,
            object_key: objectKey,
            file_name: finalFile,
            file_size_bytes: parsed.file.buffer.length,
            change_note: parsed.fields.change_note || `Replaced PDF (v${nextVersion})`,
            uploaded_by: actor(req),
            uploaded_at: String(patch.last_updated_at),
          });
        }

        const updated = await ds.update(TABLES.RESUMES, req.params.id, patch);
        await deps.getCache(req).invalidate();
        await recordActivity(ds, {
          actor_email: actor(req),
          action: parsed.file ? 'REPLACE_RESUME_PDF' : 'UPDATE_RESUME',
          entity_type: 'Resumes',
          entity_id: req.params.id,
          summary: `${parsed.file ? 'Replaced PDF for' : 'Updated'} resume "${existing.title}"`,
        });
        res.json({ success: true, data: mapResume(updated) });
        return;
      }

      const data = parseWithSchema(resumeMetaSchema.partial(), req.body);
      const { change_note: _ignored, ...cleanPatch } = data;
      const updated = await ds.update(TABLES.RESUMES, req.params.id, {
        ...cleanPatch,
        last_updated_at: new Date().toISOString(),
      });
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_RESUME',
        entity_type: 'Resumes',
        entity_id: req.params.id,
        summary: `Updated resume metadata for "${existing.title}"`,
      });
      res.json({ success: true, data: mapResume(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/resumes/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const existingRow = await ds.findById(TABLES.RESUMES, req.params.id);
      if (!existingRow) {
        throw new ApiError(404, 'RESUME_NOT_FOUND', 'Resume not found');
      }
      const existing = mapResume(existingRow);
      const versions = (await ds.listAll(TABLES.RESUME_VERSIONS))
        .map(mapResumeVersion)
        .filter((v) => v.resume_slug === existing.slug);

      const storage = deps.getStorage(req);
      for (const v of versions) {
        if (!v.object_key.startsWith('builtin/')) {
          await storage.deleteObject(v.object_key).catch(() => {});
        }
        if (v.ROWID) await ds.remove(TABLES.RESUME_VERSIONS, v.ROWID);
      }
      if (!existing.current_object_key.startsWith('builtin/')) {
        await storage.deleteObject(existing.current_object_key).catch(() => {});
      }
      await ds.remove(TABLES.RESUMES, req.params.id);
      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'DELETE_RESUME',
        entity_type: 'Resumes',
        entity_id: req.params.id,
        summary: `Deleted resume "${existing.title}"`,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/resumes/:slug/file', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const rows = await ds.listAll(TABLES.RESUMES);
      const resume = rows.map(mapResume).find((r) => r.slug === req.params.slug);
      if (!resume) {
        throw new ApiError(404, 'RESUME_NOT_FOUND', 'Resume not found');
      }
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
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${resume.file_name}"`);
        res.send(pdfBuffer);
        return;
      }
      const { stream } = await deps.getStorage(req).getObjectStream(resume.current_object_key);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${resume.file_name}"`);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  });

  // --- Contact Inbox ---
  router.get('/messages', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
      const typeFilter = typeof req.query.enquiry_type === 'string' ? req.query.enquiry_type : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const archived = req.query.archived === 'true';

      let list = (await ds.listAll(TABLES.CONTACT_MESSAGES))
        .map(mapContactMessage)
        .filter((m) => m.is_archived === archived)
        .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

      if (statusFilter && statusFilter !== 'All') {
        list = list.filter((m) => m.status === statusFilter);
      }
      if (typeFilter && typeFilter !== 'All') {
        list = list.filter((m) => m.enquiry_type === typeFilter);
      }
      if (search) {
        list = list.filter(
          (m) =>
            m.full_name.toLowerCase().includes(search) ||
            m.email.toLowerCase().includes(search) ||
            m.reference_id.toLowerCase().includes(search) ||
            m.message.toLowerCase().includes(search)
        );
      }

      res.json({ success: true, data: list });
    } catch (err) {
      next(err);
    }
  });

  router.get('/messages/export.csv', async (req, res, next) => {
    try {
      const rows = (await deps.getDataStore(req).listAll(TABLES.CONTACT_MESSAGES))
        .map(mapContactMessage)
        .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

      const escapeCsv = (val: string) => {
        const str = String(val ?? '');
        const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const header = [
        'Reference ID',
        'Full Name',
        'Email',
        'Phone',
        'Company',
        'Enquiry Type',
        'Status',
        'Submitted At',
        'Follow-Up Date',
        'Message',
      ].join(',');

      const lines = rows.map((m) =>
        [
          escapeCsv(m.reference_id),
          escapeCsv(m.full_name),
          escapeCsv(m.email),
          escapeCsv(m.phone),
          escapeCsv(m.company),
          escapeCsv(m.enquiry_type),
          escapeCsv(m.status),
          escapeCsv(m.submitted_at),
          escapeCsv(m.follow_up_date),
          escapeCsv(m.message),
        ].join(',')
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="portfolio-enquiries.csv"');
      res.send([header, ...lines].join('\n'));
    } catch (err) {
      next(err);
    }
  });

  router.put('/messages/:id', async (req, res, next) => {
    try {
      const patch = parseWithSchema(messageUpdateSchema, req.body);
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.CONTACT_MESSAGES, req.params.id, patch);
      if (patch.status) {
        await recordActivity(ds, {
          actor_email: actor(req),
          action: 'UPDATE_MESSAGE_STATUS',
          entity_type: 'ContactMessages',
          entity_id: req.params.id,
          summary: `Changed enquiry ${updated.reference_id || req.params.id} status to ${patch.status}`,
        });
      }
      res.json({ success: true, data: mapContactMessage(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/messages/:id', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      await ds.remove(TABLES.CONTACT_MESSAGES, req.params.id);
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'DELETE_MESSAGE',
        entity_type: 'ContactMessages',
        entity_id: req.params.id,
        summary: `Deleted contact message ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/messages/:id/reply', async (req, res, next) => {
    try {
      const payload = parseWithSchema(replySchema, req.body);
      const ds = deps.getDataStore(req);
      const msgRow = await ds.findById(TABLES.CONTACT_MESSAGES, req.params.id);
      if (!msgRow) {
        throw new ApiError(404, 'MESSAGE_NOT_FOUND', 'Contact enquiry not found');
      }
      const msg = mapContactMessage(msgRow);
      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultRow ? mapSettings(defaultRow) : undefined;
      const templates = (await ds.listAll(TABLES.EMAIL_TEMPLATES)).map(mapEmailTemplate);
      const replyTpl = templates.find((t) => t.template_key === 'admin_reply');

      const vars = {
        full_name: msg.full_name,
        enquiry_type: msg.enquiry_type,
        reference_id: msg.reference_id,
        reply_body: payload.body,
      };

      const htmlBody = renderTemplate(
        replyTpl?.body_html || '<p>Hello {{full_name}},</p><p>{{reply_body}}</p>',
        vars,
        true
      );
      const textBody = renderTemplate(
        replyTpl?.body_text || 'Hello {{full_name}},\n\n{{reply_body}}',
        vars
      );

      if (payload.log_only) {
        const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const noteEntry = `[${stamp} Manual Reply] Subject: ${payload.subject}\n${payload.body}`;
        const combinedNotes = msg.private_notes
          ? `${msg.private_notes}\n\n${noteEntry}`
          : noteEntry;

        await ds.update(TABLES.CONTACT_MESSAGES, req.params.id, {
          status: 'Replied',
          is_read: true,
          private_notes: combinedNotes.slice(0, 5000),
        });

        await recordActivity(ds, {
          actor_email: actor(req),
          action: 'MANUAL_REPLY_MESSAGE',
          entity_type: 'ContactMessages',
          entity_id: req.params.id,
          summary: `Logged manual/external reply to ${msg.email} (${msg.reference_id})`,
        });

        res.json({
          success: true,
          data: {
            status: 'logged',
            effectiveProvider: 'manual',
            log: null,
          },
        });
        return;
      }

      const result = await dispatchAndLogEmail(
        ds,
        {
          req,
          messageRefId: msg.reference_id,
          templateKey: 'admin_reply',
          toEmail: msg.email,
          subject: payload.subject,
          htmlBody,
          textBody,
        },
        settings
      );

      if (result.status === 'sent') {
        const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const noteEntry = `[${stamp} Email Reply Sent] Subject: ${payload.subject}\n${payload.body}`;
        const combinedNotes = msg.private_notes
          ? `${msg.private_notes}\n\n${noteEntry}`
          : noteEntry;
        await ds.update(TABLES.CONTACT_MESSAGES, req.params.id, {
          status: 'Replied',
          is_read: true,
          private_notes: combinedNotes.slice(0, 5000),
        });
      }

      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'REPLY_MESSAGE',
        entity_type: 'ContactMessages',
        entity_id: req.params.id,
        summary: `Attempted reply to ${msg.email} (${msg.reference_id}) — status: ${result.status}`,
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  // --- Email Templates & Logs ---
  router.get('/email-status', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultRow ? mapSettings(defaultRow) : undefined;
      const { state } = await getOrCreateAdminAuth(ds);
      const base = getEmailConfigStatus(settings);
      const storedSmtpReady = Boolean(state.smtp?.host && state.smtp?.user && state.smtp?.pass);
      const smtpReady = base.smtp_ready || storedSmtpReady;
      const effectiveProvider =
        base.selected_provider === 'none' && smtpReady ? 'smtp' : base.selected_provider;
      res.json({
        success: true,
        data: {
          ...base,
          selected_provider: effectiveProvider,
          smtp_ready: smtpReady,
          smtp_host: base.smtp_host || state.smtp?.host || '',
          note: smtpReady
            ? `SMTP configured (${base.smtp_host || state.smtp?.host}).`
            : effectiveProvider === 'catalyst_mail' && base.catalyst_mail_ready
              ? `Catalyst Mail selected (sender: ${base.reply_to}). Ensure this sender address is verified in Zoho Catalyst Console → Mail.`
              : base.note,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/email-smtp', async (req, res, next) => {
    try {
      const { state } = await getOrCreateAdminAuth(deps.getDataStore(req));
      res.json({
        success: true,
        data: {
          host: state.smtp?.host || '',
          port: state.smtp?.port || 465,
          secure: state.smtp?.secure ?? true,
          user: state.smtp?.user || '',
          from: state.smtp?.from || '',
          has_password: Boolean(state.smtp?.pass),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/email-smtp', async (req, res, next) => {
    try {
      const schema = z.object({
        host: z.string().trim().min(2, 'SMTP Host is required').max(190),
        port: z.number().int().min(1).max(65535).default(465),
        secure: z.boolean().default(true),
        user: z.string().trim().min(2, 'SMTP Username / Email is required').max(190),
        pass: z.string().max(250).optional().default(''),
        from: z.string().trim().max(190).optional().default(''),
      });
      const payload = parseWithSchema(schema, req.body);
      const ds = deps.getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      const port = payload.port ?? 465;
      const secure = payload.secure ?? port === 465;
      const nextPass = (payload.pass ?? '').trim() || state.smtp?.pass || '';
      if (!nextPass) {
        throw new ApiError(400, 'SMTP_PASSWORD_REQUIRED', 'SMTP Password / App Password is required.');
      }

      await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        smtp: {
          host: payload.host,
          port,
          secure,
          user: payload.user,
          pass: nextPass,
          from: (payload.from ?? '').trim() || payload.user,
        },
      });

      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(settingsRows);
      if (defaultRow?.ROWID) {
        const curSettings = mapSettings(defaultRow);
        const patch: Record<string, unknown> = {
          email_provider: 'smtp',
        };
        if (!curSettings.email_reply_to) {
          patch.email_reply_to = (payload.from ?? '').trim() || payload.user;
        }
        await ds.update(TABLES.SITE_SETTINGS, String(defaultRow.ROWID), patch);
        await deps.getCache(req).invalidate();
      }

      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_SMTP_SETTINGS',
        entity_type: 'AdminAuth',
        entity_id: payload.host,
        summary: `Updated SMTP configuration (${payload.host}:${payload.port})`,
      });

      res.json({
        success: true,
        data: {
          host: payload.host,
          port: payload.port,
          secure: payload.secure,
          user: payload.user,
          from: payload.from || payload.user,
          has_password: true,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/email-smtp/test', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const { state } = await getOrCreateAdminAuth(ds);
      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultRow ? mapSettings(defaultRow) : undefined;
      const toEmail =
        typeof req.body?.to_email === 'string' && req.body.to_email.includes('@')
          ? req.body.to_email.trim()
          : state.email;

      const result = await dispatchAndLogEmail(
        ds,
        {
          req,
          messageRefId: `TEST-${Date.now()}`,
          templateKey: 'smtp_test',
          toEmail,
          subject: 'Portfolio SMTP Test Message',
          htmlBody: '<p>SMTP email delivery is configured and working properly for your portfolio.</p>',
          textBody: 'SMTP email delivery is configured and working properly for your portfolio.',
          forceSmtpFirst: true,
        },
        settings
      );

      res.json({
        success: true,
        data: {
          status: result.status,
          error_message: result.log.error_message,
          to_email: toEmail,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/email-test', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const { state } = await getOrCreateAdminAuth(ds);
      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultRow ? mapSettings(defaultRow) : undefined;
      const toEmail =
        typeof req.body?.to_email === 'string' && req.body.to_email.includes('@')
          ? req.body.to_email.trim()
          : settings?.email_reply_to || state.email;

      const result = await dispatchAndLogEmail(
        ds,
        {
          req,
          messageRefId: `TEST-${Date.now()}`,
          templateKey: 'provider_test',
          toEmail,
          subject: 'Portfolio Email Provider Test',
          htmlBody: '<p>Email delivery is configured and working properly for your portfolio.</p>',
          textBody: 'Email delivery is configured and working properly for your portfolio.',
        },
        settings
      );

      res.json({
        success: true,
        data: {
          status: result.status,
          provider: result.effectiveProvider,
          error_message: result.log.error_message,
          to_email: toEmail,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/email-templates', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.EMAIL_TEMPLATES);
      res.json({ success: true, data: rows.map(mapEmailTemplate) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/email-templates/:id', async (req, res, next) => {
    try {
      const data = parseWithSchema(templateUpdateSchema, req.body);
      const ds = deps.getDataStore(req);
      const updated = await ds.update(TABLES.EMAIL_TEMPLATES, req.params.id, data);
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_EMAIL_TEMPLATE',
        entity_type: 'EmailTemplates',
        entity_id: req.params.id,
        summary: `Updated email template ${updated.template_key || req.params.id}`,
      });
      res.json({ success: true, data: mapEmailTemplate(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/email-logs', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.EMAIL_LOGS);
      res.json({
        success: true,
        data: rows.map(mapEmailLog).sort((a, b) => b.sent_at.localeCompare(a.sent_at)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/email-logs/:id/retry', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const row = await ds.findById(TABLES.EMAIL_LOGS, req.params.id);
      if (!row) {
        throw new ApiError(404, 'EMAIL_LOG_NOT_FOUND', 'Email log not found');
      }
      const existingLog = mapEmailLog(row);
      const settingsRows = await ds.listAll(TABLES.SITE_SETTINGS);
      const defaultRow = findDefaultSettingsRow(settingsRows);
      const settings = defaultRow ? mapSettings(defaultRow) : undefined;

      const result = await dispatchAndLogEmail(
        ds,
        {
          req,
          messageRefId: existingLog.message_ref_id,
          templateKey: existingLog.template_key,
          toEmail: existingLog.recipient_email,
          subject: existingLog.subject,
          htmlBody: existingLog.body_snapshot,
          textBody: existingLog.body_snapshot.replace(/<[^>]+>/g, ''),
        },
        settings,
        existingLog
      );

      if (existingLog.message_ref_id) {
        const msgMatch = (await ds.listAll(TABLES.CONTACT_MESSAGES))
          .map(mapContactMessage)
          .find((m) => m.reference_id === existingLog.message_ref_id);
        if (msgMatch?.ROWID) {
          const patch =
            existingLog.template_key === 'admin_notification'
              ? { admin_email_status: result.status }
              : existingLog.template_key === 'visitor_acknowledgement'
                ? { ack_email_status: result.status }
                : {};
          if (Object.keys(patch).length > 0) {
            await ds.update(TABLES.CONTACT_MESSAGES, msgMatch.ROWID, patch);
          }
        }
      }

      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'RETRY_EMAIL',
        entity_type: 'EmailLogs',
        entity_id: req.params.id,
        summary: `Retried email log ${req.params.id} (${existingLog.recipient_email}) — status: ${result.status}`,
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  // --- Analytics & Activity Logs ---
  router.get('/analytics', async (req, res, next) => {
    try {
      const rows = await deps.getDataStore(req).listAll(TABLES.ANALYTICS_EVENTS);
      const events = rows.map(mapAnalyticsEvent);
      res.json({ success: true, data: buildAnalyticsSummary(events) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/activity-logs', async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const rows = (await deps.getDataStore(req).listAll(TABLES.ACTIVITY_LOGS))
        .map(mapActivityLog)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

      const start = (page - 1) * limit;
      res.json({
        success: true,
        data: {
          items: rows.slice(start, start + limit),
          total: rows.length,
          page,
          limit,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Backup & Restore ---
  router.get('/backup', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const backupTables = [
        TABLES.SITE_PROFILE,
        TABLES.SITE_SETTINGS,
        TABLES.SKILL_CATEGORIES,
        TABLES.SKILLS,
        TABLES.PROJECTS,
        TABLES.PROJECT_IMAGES,
        TABLES.EDUCATION,
        TABLES.CERTIFICATIONS,
        TABLES.EXPERIENCE,
        TABLES.RESUMES,
        TABLES.RESUME_VERSIONS,
        TABLES.CONTACT_MESSAGES,
        TABLES.EMAIL_TEMPLATES,
        TABLES.TESTIMONIALS,
      ];
      const snapshot: Record<string, unknown[]> = {};
      for (const table of backupTables) {
        const rows = await ds.listAll(table);
        snapshot[table] =
          table === TABLES.SITE_SETTINGS
            ? rows.filter((r) => String(r.setting_key || '') !== ADMIN_AUTH_SETTING_KEY)
            : rows;
      }

      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'EXPORT_BACKUP',
        entity_type: 'Backup',
        entity_id: 'json',
        summary: 'Exported full portfolio CMS JSON backup',
      });

      res.json({
        success: true,
        data: {
          exported_at: new Date().toISOString(),
          version: '1.0',
          tables: snapshot,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/backup', async (req, res, next) => {
    try {
      const schema = z.object({
        tables: z.record(z.array(z.record(z.unknown()))),
      });
      const payload = parseWithSchema(schema, req.body);
      const allowedTables = new Set<string>([
        TABLES.SITE_PROFILE,
        TABLES.SITE_SETTINGS,
        TABLES.SKILL_CATEGORIES,
        TABLES.SKILLS,
        TABLES.PROJECTS,
        TABLES.PROJECT_IMAGES,
        TABLES.EDUCATION,
        TABLES.CERTIFICATIONS,
        TABLES.EXPERIENCE,
        TABLES.EMAIL_TEMPLATES,
      ]);
      const ds = deps.getDataStore(req);
      let restoredCount = 0;

      for (const [tableName, rows] of Object.entries(payload.tables)) {
        if (!allowedTables.has(tableName) || !Array.isArray(rows)) continue;
        const existing = await ds.listAll(tableName);
        if (existing.length > 0) continue; // safe non-destructive restore for empty tables
        for (const row of rows) {
          if (tableName === TABLES.SITE_SETTINGS && String(row.setting_key || '') === ADMIN_AUTH_SETTING_KEY) {
            continue;
          }
          const cleanRow = { ...row };
          delete cleanRow.ROWID;
          delete cleanRow.CREATEDTIME;
          delete cleanRow.MODIFIEDTIME;
          delete cleanRow.CREATORID;
          await ds.insert(tableName, cleanRow);
          restoredCount++;
        }
      }

      await deps.getCache(req).invalidate();
      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'RESTORE_BACKUP',
        entity_type: 'Backup',
        entity_id: 'json',
        summary: `Restored ${restoredCount} records from JSON backup`,
      });

      res.json({ success: true, data: { restored_records: restoredCount } });
    } catch (err) {
      next(err);
    }
  });

  // --- Admin Security (6-digit PIN, Registered Number & Email) ---
  router.get('/security', async (req, res, next) => {
    try {
      const ds = deps.getDataStore(req);
      const { state } = await getOrCreateAdminAuth(ds);
      res.json({
        success: true,
        data: {
          email: state.email,
          registered_number: state.registered_number,
          updated_at: state.updated_at,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/security', async (req, res, next) => {
    try {
      const schema = z.object({
        email: z.string().trim().email('Valid email ID required').max(180),
        registered_number: z.string().trim().min(2, 'Registered number is required').max(60),
        current_pin: z.string().trim().regex(/^\d{6}$/).optional().or(z.literal('')),
        new_pin: z.string().trim().regex(/^\d{6}$/, 'New PIN must be exactly 6 digits').optional().or(z.literal('')),
      });
      const payload = parseWithSchema(schema, req.body);
      const ds = deps.getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      let nextPinHash = state.pin_hash;
      if (payload.new_pin) {
        if (!payload.current_pin || !verifySecret(payload.current_pin, state.pin_hash)) {
          throw new ApiError(400, 'INVALID_CURRENT_PIN', 'Enter your current 6-digit PIN to set a new PIN.');
        }
        nextPinHash = hashSecret(payload.new_pin);
      }

      const saved = await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        email: payload.email,
        registered_number: payload.registered_number,
        pin_hash: nextPinHash,
      });

      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'UPDATE_ADMIN_SECURITY',
        entity_type: 'AdminAuth',
        entity_id: saved.registered_number,
        summary: `Updated admin login credentials (${saved.email} / ${saved.registered_number})`,
      });

      res.json({
        success: true,
        data: {
          email: saved.email,
          registered_number: saved.registered_number,
          updated_at: saved.updated_at,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/change-password', async (req, res, next) => {
    try {
      const schema = z
        .object({
          current_pin: z.string().trim().regex(/^\d{6}$/, 'Current PIN must be exactly 6 digits'),
          new_pin: z.string().trim().regex(/^\d{6}$/, 'New PIN must be exactly 6 digits'),
          confirm_pin: z.string().trim().regex(/^\d{6}$/, 'Confirm PIN must be exactly 6 digits'),
        })
        .refine((d) => d.new_pin === d.confirm_pin, {
          message: 'New 6-digit PIN and confirmation do not match',
          path: ['confirm_pin'],
        });

      const payload = parseWithSchema(schema, req.body);
      const ds = deps.getDataStore(req);
      const { row, state } = await getOrCreateAdminAuth(ds);

      if (!verifySecret(payload.current_pin, state.pin_hash)) {
        throw new ApiError(400, 'INVALID_CURRENT_PIN', 'Current 6-digit PIN is incorrect.');
      }

      const saved = await saveAdminAuthState(ds, String(row.ROWID), {
        ...state,
        pin_hash: hashSecret(payload.new_pin),
      });

      await recordActivity(ds, {
        actor_email: actor(req),
        action: 'CHANGE_ADMIN_PIN',
        entity_type: 'AdminAuth',
        entity_id: saved.registered_number,
        summary: 'Updated 6-digit Admin PIN from Change Password page',
      });

      res.json({
        success: true,
        data: {
          updated: true,
          updated_at: saved.updated_at,
        },
      });
    } catch (err) {
      next(err);
    }
  });
}
