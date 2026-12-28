import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { CatalystAuthVerifier, type AuthVerifier } from '../src/middleware/auth';
import { NoopCacheDriver } from '../src/services/cache';
import { MemoryDataStoreDriver } from '../src/services/datastore';
import { MemoryStorageDriver } from '../src/services/storage';
import { TABLES } from '../src/config/constants';
import type { AuthenticatedAdmin } from '../src/types';

function createTestHarness() {
  const ds = new MemoryDataStoreDriver();
  const storage = new MemoryStorageDriver();
  const cache = new NoopCacheDriver();

  const authVerifier: AuthVerifier = {
    async getAuthenticatedUser(req): Promise<AuthenticatedAdmin | null> {
      const testRole = req.headers['x-test-role'];
      if (!testRole) return null;
      return {
        user_id: 'test-user-1',
        email_id: String(req.headers['x-test-email'] || 'hariharanravikumar2022@gmail.com'),
        first_name: 'Hariharan',
        last_name: 'Test',
        role_name: String(testRole),
      };
    },
  };

  const app = createApp({
    authVerifier,
    getDataStore: () => ds,
    getStorage: () => storage,
    getCache: () => cache,
  });

  return { app, ds, storage };
}

describe('portfolio_api security and functional integration tests', () => {
  it('serves seeded public bootstrap, skills, and differentiated TechCare 360 & ITDesk Pro projects', async () => {
    const { app } = createTestHarness();

    const boot = await request(app).get('/api/portfolio/bootstrap');
    assert.equal(boot.status, 200);
    assert.equal(boot.body.data.profile.primary_role, 'Technical Support & Product Support Engineer');

    const projects = await request(app).get('/api/portfolio/projects');
    assert.equal(projects.status, 200);
    const slugs = projects.body.data.map((p: { slug: string }) => p.slug);
    assert.ok(slugs.includes('techcare-360'));
    assert.ok(slugs.includes('itdesk-pro'));
    assert.ok(Array.isArray(projects.body.data[0].objectives));
    assert.ok(projects.body.data[0].features.some((f: { status: string }) => f.status === 'completed'));

    const filtered = await request(app).get('/api/portfolio/projects?category=IT%20Help%20Desk');
    assert.equal(filtered.status, 200);
    assert.equal(
      filtered.body.data.some((p: { slug: string }) => p.slug === 'itdesk-pro'),
      true
    );

    const skills = await request(app).get('/api/portfolio/skills');
    assert.equal(skills.status, 200);
    assert.equal(skills.body.data.categories.length, 5);
    assert.equal(skills.body.data.skills.length, 45);
  });

  it('blocks unauthorized and non-admin callers on all admin routes', async () => {
    const { app } = createTestHarness();

    const unauthDash = await request(app).get('/api/admin/dashboard');
    assert.equal(unauthDash.status, 401);

    const nonAdminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('x-test-role', 'App User');
    assert.equal(nonAdminDash.status, 403);

    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('x-test-role', 'App Administrator');
    assert.equal(adminDash.status, 200);
  });

  it('saves contact enquiries even when email provider is not configured and supports retry without duplicates', async () => {
    const { app } = createTestHarness();

    const res = await request(app).post('/api/portfolio/contact').send({
      full_name: 'Recruiter Jane',
      email: 'jane@example.com',
      phone: '+91 9000000000',
      company: 'Example Tech',
      enquiry_type: 'Interview invitation',
      message: 'We would like to schedule a Technical Support Engineer interview.',
      consent_accepted: true,
    });

    assert.equal(res.status, 201);
    assert.match(res.body.data.reference_id, /^ENQ-/);
    assert.equal(res.body.data.admin_email_status, 'not_configured');

    const inbox = await request(app)
      .get('/api/admin/messages')
      .set('x-test-role', 'App Administrator');
    assert.equal(inbox.status, 200);
    assert.equal(inbox.body.data.length, 1);
    assert.equal(inbox.body.data[0].reference_id, res.body.data.reference_id);

    const logs = await request(app)
      .get('/api/admin/email-logs')
      .set('x-test-role', 'App Administrator');
    assert.equal(logs.status, 200);
    assert.equal(logs.body.data.length, 2);

    const retry = await request(app)
      .post(`/api/admin/email-logs/${logs.body.data[0].ROWID}/retry`)
      .set('x-test-role', 'App Administrator');
    assert.equal(retry.status, 200);
    assert.equal(retry.body.data.log.attempt_count, 2);

    const inboxAfterRetry = await request(app)
      .get('/api/admin/messages')
      .set('x-test-role', 'App Administrator');
    assert.equal(inboxAfterRetry.body.data.length, 1);
  });

  it('validates PDF magic bytes on resume upload, supports preview/download tracking, and rejects fake PDFs', async () => {
    const { app } = createTestHarness();

    const badUpload = await request(app)
      .post('/api/admin/resumes')
      .set('x-test-role', 'App Administrator')
      .field('title', 'Invalid Resume')
      .field('category', 'Technical Support Engineer Resume')
      .field('target_role', 'Technical Support Engineer')
      .attach('file', Buffer.from('NOT_A_PDF_FILE'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(badUpload.status, 400);

    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
    const goodUpload = await request(app)
      .post('/api/admin/resumes')
      .set('x-test-role', 'App Administrator')
      .field('title', 'Technical Support Engineer Resume')
      .field('category', 'Technical Support Engineer Resume')
      .field('target_role', 'Technical Support Engineer')
      .field('is_published', 'true')
      .field('is_featured', 'true')
      .attach('file', validPdf, {
        filename: 'hariharan-tech-support.pdf',
        contentType: 'application/pdf',
      });

    assert.equal(goodUpload.status, 201);
    const slug = goodUpload.body.data.slug;

    const preview = await request(app).get(`/api/portfolio/resumes/${slug}/file?mode=preview`);
    assert.equal(preview.status, 200);
    assert.ok(preview.headers['content-type'].includes('application/pdf'));

    const download = await request(app).get(`/api/portfolio/resumes/${slug}/file?mode=download`);
    assert.equal(download.status, 200);

    const resumes = await request(app).get('/api/portfolio/resumes');
    assert.equal(resumes.body.data[0].download_count, 1);
  });

  it('serves sitemap.xml, robots.txt, and global search results', async () => {
    const { app } = createTestHarness();
    await request(app).get('/api/portfolio/bootstrap');

    const search = await request(app).get('/api/portfolio/search?q=TechCare');
    assert.equal(search.status, 200);
    assert.ok(search.body.data.projects.length >= 1);

    const sitemap = await request(app).get('/api/portfolio/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.ok(sitemap.text.includes('/projects/techcare-360'));

    const robots = await request(app).get('/api/portfolio/robots.txt');
    assert.equal(robots.status, 200);
    assert.ok(robots.text.includes('Disallow: /admin'));
  });

  it('blocks unpublished project screenshots on the public asset endpoint', async () => {
    const { app, storage } = createTestHarness();
    await storage.putObject('projects/secret-proj/shot.png', Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'image/png');
    const res = await request(app).get('/api/portfolio/assets?key=projects/secret-proj/shot.png');
    assert.equal(res.status, 404);
  });

  it('supports 6-digit PIN + OTP login and forgot-pin email OTP reset', async () => {
    const ds = new MemoryDataStoreDriver();
    const app = createApp({
      authVerifier: new CatalystAuthVerifier(),
      getDataStore: () => ds,
      getStorage: () => new MemoryStorageDriver(),
      getCache: () => new NoopCacheDriver(),
    });

    const badPin = await request(app)
      .post('/api/auth/login/request-otp')
      .send({ identifier: '202601', pin: '999999' });
    assert.equal(badPin.status, 401);

    const reqOtp = await request(app)
      .post('/api/auth/login/request-otp')
      .send({ identifier: '202601', pin: '123456' });
    assert.equal(reqOtp.status, 200);
    assert.equal(reqOtp.body.data.otp_sent, true);

    const emailLogs = await ds.listAll(TABLES.EMAIL_LOGS);
    const loginSubject = String(emailLogs[emailLogs.length - 1].subject || '');
    const loginOtp = loginSubject.match(/(\d{6})/)?.[1] || '';
    assert.equal(loginOtp.length, 6);

    const verify = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ identifier: '202601', otp: loginOtp });
    assert.equal(verify.status, 200);
    const cookieHeader = verify.headers['set-cookie'];
    assert.ok(cookieHeader && cookieHeader.length > 0);

    const dash = await request(app).get('/api/admin/dashboard').set('Cookie', cookieHeader);
    assert.equal(dash.status, 200);

    // Forgot PIN reset flow
    const forgotSend = await request(app)
      .post('/api/auth/forgot-pin/send-otp')
      .send({ email: 'hariharanravikumar2022@gmail.com' });
    assert.equal(forgotSend.status, 200);

    const logsAfterForgot = await ds.listAll(TABLES.EMAIL_LOGS);
    const resetSubject = String(logsAfterForgot[logsAfterForgot.length - 1].subject || '');
    const resetOtp = resetSubject.match(/(\d{6})/)?.[1] || '';
    assert.equal(resetOtp.length, 6);

    const forgotVerify = await request(app)
      .post('/api/auth/forgot-pin/verify-otp')
      .send({ email: 'hariharanravikumar2022@gmail.com', otp: resetOtp });
    assert.equal(forgotVerify.status, 200);
    const resetToken = forgotVerify.body.data.reset_token;
    assert.ok(resetToken);

    const forgotReset = await request(app).post('/api/auth/forgot-pin/reset').send({
      email: 'hariharanravikumar2022@gmail.com',
      reset_token: resetToken,
      new_pin: '654321',
      confirm_pin: '654321',
    });
    assert.equal(forgotReset.status, 200);

    const loginNewPin = await request(app)
      .post('/api/auth/login/request-otp')
      .send({ identifier: 'hariharanravikumar2022@gmail.com', pin: '654321' });
    assert.equal(loginNewPin.status, 200);
  });

  it('supports direct 6-digit PIN login and authenticated Change Password PIN update', async () => {
    const ds = new MemoryDataStoreDriver();
    const app = createApp({
      authVerifier: new CatalystAuthVerifier(),
      getDataStore: () => ds,
      getStorage: () => new MemoryStorageDriver(),
      getCache: () => new NoopCacheDriver(),
    });

    const badPin = await request(app).post('/api/auth/login/pin').send({ pin: '999999' });
    assert.equal(badPin.status, 401);

    const goodPin = await request(app).post('/api/auth/login/pin').send({ pin: '123456' });
    assert.equal(goodPin.status, 200);
    assert.equal(goodPin.body.data.authenticated, true);
    const cookieHeader = goodPin.headers['set-cookie'];
    assert.ok(cookieHeader && cookieHeader.length > 0);

    const wrongCurrent = await request(app)
      .post('/api/admin/change-password')
      .set('Cookie', cookieHeader)
      .send({ current_pin: '000000', new_pin: '246810', confirm_pin: '246810' });
    assert.equal(wrongCurrent.status, 400);

    const updated = await request(app)
      .post('/api/admin/change-password')
      .set('Cookie', cookieHeader)
      .send({ current_pin: '123456', new_pin: '246810', confirm_pin: '246810' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.updated, true);

    const oldRejected = await request(app).post('/api/auth/login/pin').send({ pin: '123456' });
    assert.equal(oldRejected.status, 401);

    const newAccepted = await request(app).post('/api/auth/login/pin').send({ pin: '246810' });
    assert.equal(newAccepted.status, 200);
  });

  it('persists Appearance & SEO settings updates and exposes them via bootstrap', async () => {
    const { app } = createTestHarness();
    await request(app).get('/api/portfolio/bootstrap');

    const updateRes = await request(app)
      .put('/api/admin/settings')
      .set('x-test-role', 'App Administrator')
      .send({
        theme_mode: 'dark',
        accent_color: 'emerald',
        section_order: [
          { id: 'hero', label: 'Hero', visible: true },
          { id: 'projects', label: 'Featured Projects', visible: true },
          { id: 'contact', label: 'Contact', visible: true },
          { id: 'highlights', label: 'Features & Highlights', visible: false },
        ],
        footer_text: 'Custom Footer 2026',
        seo_title: 'Hariharan — Technical Support Portfolio',
        seo_description: 'Custom SEO description',
        canonical_url: 'https://hariharan-60091650180.development.catalystserverless.in',
        og_title: 'Hariharan OG Title',
        og_description: 'Hariharan OG Description',
        og_image_key: '',
        indexing_enabled: false,
        email_sender_name: 'Hariharan Portfolio',
        email_reply_to: 'hariharanravikumar2022@gmail.com',
        email_provider: 'none',
      });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.theme_mode, 'dark');
    assert.equal(updateRes.body.data.accent_color, 'emerald');
    assert.equal(updateRes.body.data.footer_text, 'Custom Footer 2026');
    assert.equal(updateRes.body.data.indexing_enabled, false);

    const bootstrapRes = await request(app).get('/api/portfolio/bootstrap');
    assert.equal(bootstrapRes.status, 200);
    const saved = bootstrapRes.body.data.settings;
    assert.equal(saved.theme_mode, 'dark');
    assert.equal(saved.accent_color, 'emerald');
    assert.equal(saved.seo_title, 'Hariharan — Technical Support Portfolio');
    assert.equal(saved.section_order[1].id, 'projects');
  });

  it('auto-activates SMTP email provider when SMTP settings are saved in Data Store', async () => {
    const { app } = createTestHarness();
    await request(app).get('/api/portfolio/bootstrap');

    const saveSmtp = await request(app)
      .put('/api/admin/email-smtp')
      .set('x-test-role', 'App Administrator')
      .send({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        user: 'hariharanravikumar2022@gmail.com',
        pass: 'test-app-password',
        from: 'hariharanravikumar2022@gmail.com',
      });
    assert.equal(saveSmtp.status, 200);
    assert.equal(saveSmtp.body.data.has_password, true);

    const statusRes = await request(app)
      .get('/api/admin/email-status')
      .set('x-test-role', 'App Administrator');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.selected_provider, 'smtp');
    assert.equal(statusRes.body.data.smtp_ready, true);
  });

  it('supports Admin Inbox manual/log reply and project updates cleanly', async () => {
    const { app } = createTestHarness();
    await request(app).get('/api/portfolio/bootstrap');

    const contactRes = await request(app).post('/api/portfolio/contact').send({
      full_name: 'Recruiter QA',
      email: 'recruiter@example.com',
      enquiry_type: 'Job opportunity',
      message: 'Testing admin inbox reply and status update flow.',
      consent_accepted: true,
    });
    assert.equal(contactRes.status, 201);

    const msgsRes = await request(app)
      .get('/api/admin/messages')
      .set('x-test-role', 'App Administrator');
    assert.equal(msgsRes.status, 200);
    const msgId = msgsRes.body.data[0].ROWID;

    const manualReply = await request(app)
      .post(`/api/admin/messages/${msgId}/reply`)
      .set('x-test-role', 'App Administrator')
      .send({
        subject: 'Re: Job opportunity',
        body: 'Thanks for reaching out — replying via external email client.',
        log_only: true,
      });
    assert.equal(manualReply.status, 200);
    assert.equal(manualReply.body.data.status, 'logged');

    const updatedMsgs = await request(app)
      .get('/api/admin/messages')
      .set('x-test-role', 'App Administrator');
    assert.equal(updatedMsgs.body.data[0].status, 'Replied');
    assert.ok(String(updatedMsgs.body.data[0].private_notes).includes('Manual Reply'));

    const projectsRes = await request(app)
      .get('/api/admin/projects')
      .set('x-test-role', 'App Administrator');
    const firstProject = projectsRes.body.data[0];
    const updateProj = await request(app)
      .put(`/api/admin/projects/${firstProject.ROWID}`)
      .set('x-test-role', 'App Administrator')
      .send({
        ...firstProject,
        summary: `${firstProject.summary} Verified.`,
      });
    assert.equal(updateProj.status, 200);
  });
});
