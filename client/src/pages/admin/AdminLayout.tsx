import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Database,
  ExternalLink,
  FileText,
  FolderKanban,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Palette,
  ShieldAlert,
  Sparkles,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { Button, Card, LoadingSkeleton, buttonVariants } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { cn } from '@/lib/utils';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/profile', label: 'Profile & About', icon: User },
  { to: '/admin/features', label: 'Features & Highlights', icon: Sparkles },
  { to: '/admin/skills', label: 'Skills', icon: Wrench },
  { to: '/admin/projects', label: 'Projects', icon: FolderKanban },
  { to: '/admin/resumes', label: 'Resumes', icon: FileText },
  { to: '/admin/credentials', label: 'Edu / Certs / Exp', icon: Award },
  { to: '/admin/inbox', label: 'Contact Inbox', icon: Inbox },
  { to: '/admin/email', label: 'Email & Logs', icon: Mail },
  { to: '/admin/settings', label: 'Appearance & SEO', icon: Palette },
  { to: '/admin/change-password', label: 'Change Password', icon: KeyRound },
  { to: '/admin/insights', label: 'Analytics & Audit', icon: BarChart3 },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { authenticated, isAdmin, user, loading, checked, refreshAuth, signOut } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!checked) {
      void refreshAuth();
    }
  }, [checked, refreshAuth]);

  const refreshUnread = useCallback(() => {
    if (!authenticated || !isAdmin) return;
    apiRequest<{ counts: { unread_enquiries: number } }>('/admin/dashboard')
      .then((res) => setUnreadCount(res.counts.unread_enquiries || 0))
      .catch(() => {});
  }, [authenticated, isAdmin]);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread, location.pathname]);

  useEffect(() => {
    const onInboxUpdated = () => {
      refreshUnread();
    };
    window.addEventListener('portfolio:inbox-updated', onInboxUpdated);
    return () => window.removeEventListener('portfolio:inbox-updated', onInboxUpdated);
  }, [refreshUnread]);

  if (!checked || loading) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!authenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <Card className="max-w-md p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Signed in as <strong>{user?.email_id}</strong> ({user?.role_name || 'No Role'}). Only
            users assigned the <strong>App Administrator</strong> role can access the CMS.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/" className={buttonVariants({ variant: 'outline' })}>
              Back to Portfolio
            </Link>
            <Button variant="danger" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">
            Portfolio Admin CMS
          </p>
          <p className="truncate text-xs text-slate-500">{user?.email_id}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin sidebar">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  )
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.to === '/admin/inbox' && unreadCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
          <Link
            to="/"
            target="_blank"
            className={buttonVariants({
              variant: 'outline',
              size: 'sm',
              className: 'w-full justify-start',
            })}
          >
            <ExternalLink className="h-4 w-4" /> View Live Portfolio
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="w-full justify-start text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle admin menu"
              className="rounded-lg border border-slate-200 p-1.5 lg:hidden dark:border-slate-700"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Activity className="h-3.5 w-3.5" /> Zoho Catalyst Connected
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/admin/inbox"
              aria-label="Unread enquiries"
              className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              to="/admin/insights"
              className={buttonVariants({
                variant: 'outline',
                size: 'sm',
                className: 'hidden sm:inline-flex',
              })}
            >
              <Database className="h-3.5 w-3.5" /> Backup &amp; Logs
            </Link>
          </div>
        </header>

        {mobileOpen && (
          <nav className="border-b border-slate-200 bg-white p-3 lg:hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-1.5">
              {ADMIN_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium',
                      isActive
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300'
                    )
                  }
                >
                  <span>{item.label}</span>
                  {item.to === '/admin/inbox' && unreadCount > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <Link
                to="/"
                target="_blank"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <ExternalLink className="h-3.5 w-3.5" /> Live Portfolio
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMobileOpen(false);
                  signOut();
                }}
                className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </Button>
            </div>
          </nav>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
