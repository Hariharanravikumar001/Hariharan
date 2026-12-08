import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { LoadingSkeleton } from '@/components/ui/primitives';
import { AuthProvider } from '@/context/AuthContext';
import { PortfolioProvider } from '@/context/PortfolioContext';
import { ToastProvider } from '@/context/ToastContext';
import { AboutPage } from '@/pages/public/AboutPage';
import { CertificationsPage } from '@/pages/public/CertificationsPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { ExperiencePage } from '@/pages/public/ExperiencePage';
import { HomePage } from '@/pages/public/HomePage';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { PrivacyPage } from '@/pages/public/PrivacyPage';
import { ProjectDetailPage } from '@/pages/public/ProjectDetailPage';
import { ProjectsPage } from '@/pages/public/ProjectsPage';
import { SkillsPage } from '@/pages/public/SkillsPage';

const AdminLayout = lazy(() =>
  import('@/pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminLoginPage = lazy(() =>
  import('@/pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminForgotPasswordPage = lazy(() =>
  import('@/pages/admin/AdminForgotPasswordPage').then((m) => ({
    default: m.AdminForgotPasswordPage,
  }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminProfilePage = lazy(() =>
  import('@/pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage }))
);
const AdminFeaturesPage = lazy(() =>
  import('@/pages/admin/AdminFeaturesPage').then((m) => ({ default: m.AdminFeaturesPage }))
);
const AdminSkillsPage = lazy(() =>
  import('@/pages/admin/AdminSkillsPage').then((m) => ({ default: m.AdminSkillsPage }))
);
const AdminProjectsPage = lazy(() =>
  import('@/pages/admin/AdminProjectsPage').then((m) => ({ default: m.AdminProjectsPage }))
);
const AdminResumesPage = lazy(() =>
  import('@/pages/admin/AdminResumesPage').then((m) => ({ default: m.AdminResumesPage }))
);
const AdminCredentialsPage = lazy(() =>
  import('@/pages/admin/AdminCredentialsPage').then((m) => ({ default: m.AdminCredentialsPage }))
);
const AdminInboxPage = lazy(() =>
  import('@/pages/admin/AdminInboxPage').then((m) => ({ default: m.AdminInboxPage }))
);
const AdminEmailPage = lazy(() =>
  import('@/pages/admin/AdminEmailPage').then((m) => ({ default: m.AdminEmailPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminChangePasswordPage = lazy(() =>
  import('@/pages/admin/AdminChangePasswordPage').then((m) => ({
    default: m.AdminChangePasswordPage,
  }))
);
const AdminInsightsPage = lazy(() =>
  import('@/pages/admin/AdminInsightsPage').then((m) => ({ default: m.AdminInsightsPage }))
);

function AdminFallback() {
  return (
    <div className="mx-auto max-w-5xl p-8">
      <LoadingSkeleton rows={4} />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <PortfolioProvider>
            <AuthProvider>
              <HashRouter>
                <Suspense fallback={<AdminFallback />}>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
                    <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
                    <Route path="/skills" element={<PublicLayout><SkillsPage /></PublicLayout>} />
                    <Route path="/projects" element={<PublicLayout><ProjectsPage /></PublicLayout>} />
                    <Route path="/projects/:slug" element={<PublicLayout><ProjectDetailPage /></PublicLayout>} />
                    <Route path="/education" element={<Navigate to="/about" replace />} />
                    <Route path="/certifications" element={<PublicLayout><CertificationsPage /></PublicLayout>} />
                    <Route path="/experience" element={<PublicLayout><ExperiencePage /></PublicLayout>} />
                    <Route path="/resumes" element={<Navigate to="/" replace />} />
                    <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
                    <Route path="/privacy" element={<PublicLayout><PrivacyPage /></PublicLayout>} />

                    {/* Admin Auth & Protected CMS */}
                    <Route path="/admin/login" element={<AdminLoginPage />} />
                    <Route path="/admin/forgot-password" element={<AdminForgotPasswordPage />} />
                    <Route path="/admin" element={<AdminLayout><AdminDashboardPage /></AdminLayout>} />
                    <Route path="/admin/profile" element={<AdminLayout><AdminProfilePage /></AdminLayout>} />
                    <Route path="/admin/features" element={<AdminLayout><AdminFeaturesPage /></AdminLayout>} />
                    <Route path="/admin/skills" element={<AdminLayout><AdminSkillsPage /></AdminLayout>} />
                    <Route path="/admin/projects" element={<AdminLayout><AdminProjectsPage /></AdminLayout>} />
                    <Route path="/admin/resumes" element={<AdminLayout><AdminResumesPage /></AdminLayout>} />
                    <Route path="/admin/credentials" element={<AdminLayout><AdminCredentialsPage /></AdminLayout>} />
                    <Route path="/admin/inbox" element={<AdminLayout><AdminInboxPage /></AdminLayout>} />
                    <Route path="/admin/email" element={<AdminLayout><AdminEmailPage /></AdminLayout>} />
                    <Route path="/admin/settings" element={<AdminLayout><AdminSettingsPage /></AdminLayout>} />
                    <Route path="/admin/change-password" element={<AdminLayout><AdminChangePasswordPage /></AdminLayout>} />
                    <Route path="/admin/insights" element={<AdminLayout><AdminInsightsPage /></AdminLayout>} />

                    <Route path="*" element={<PublicLayout><NotFoundPage /></PublicLayout>} />
                  </Routes>
                </Suspense>
              </HashRouter>
            </AuthProvider>
          </PortfolioProvider>
        </ToastProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
