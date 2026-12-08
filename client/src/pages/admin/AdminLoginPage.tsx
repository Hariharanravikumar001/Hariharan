import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Input, buttonVariants } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { authenticated, isAdmin, user, loading, checked, refreshAuth, signOut } = useAuth();

  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!checked) {
      void refreshAuth();
    }
  }, [checked, refreshAuth]);

  if (!loading && authenticated && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^\d{6}$/.test(pin.trim())) {
      setErrorMsg('Enter your exact 6-digit PIN.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/login/pin', {
        method: 'POST',
        body: JSON.stringify({
          pin: pin.trim(),
        }),
      });
      await refreshAuth();
      toast({ variant: 'success', title: 'Signed in to Admin CMS' });
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Incorrect 6-digit PIN');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F7FA] px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <Link
          to="/"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Portfolio
        </Link>

        <Card className="p-6 sm:p-8">
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <Badge variant="accent">6-Digit PIN Access</Badge>
            <h1 className="font-display text-2xl font-bold text-[#172B4D]">Admin Sign In</h1>
            <p className="text-xs leading-relaxed text-[#64748B]">
              Enter your 6-digit PIN to verify and sign in to the Admin CMS.
            </p>
          </div>

          {authenticated && !isAdmin ? (
            <div className="space-y-4 rounded-xl border border-rose-200 bg-rose-50/70 p-5 text-center">
              <ShieldAlert className="mx-auto h-8 w-8 text-rose-600" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#172B4D]">
                  Signed in without Administrator Role
                </p>
                <p className="text-xs text-[#475569]">
                  Account <strong>{user?.email_id}</strong> does not have App Administrator privileges.
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={signOut}>
                Sign Out
              </Button>
            </div>
          ) : (
            <form onSubmit={handlePinLogin} noValidate className="space-y-4">
              <Input
                required
                autoFocus
                type="password"
                inputMode="numeric"
                maxLength={6}
                label="6-Digit PIN"
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {errorMsg}
                </p>
              )}

              <Button type="submit" disabled={submitting} className="w-full" size="lg">
                <KeyRound className="h-4 w-4" />
                {submitting ? 'Verifying PIN...' : 'Verify PIN & Login'}
              </Button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <Link to="/admin/forgot-password" className="font-medium text-[#2563EB] hover:underline">
                  Forgot 6-Digit PIN?
                </Link>
                <Link to="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                  Return Home
                </Link>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
