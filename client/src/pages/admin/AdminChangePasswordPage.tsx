import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Save, ShieldCheck } from 'lucide-react';
import { Button, Card, Input, buttonVariants } from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';

export function AdminChangePasswordPage() {
  const { toast } = useToast();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!/^\d{6}$/.test(currentPin.trim())) {
      setErrorMsg('Enter your current 6-digit PIN.');
      return;
    }
    if (!/^\d{6}$/.test(newPin.trim())) {
      setErrorMsg('New PIN must be exactly 6 digits.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setErrorMsg('New 6-digit PIN and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/admin/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_pin: currentPin.trim(),
          new_pin: newPin.trim(),
          confirm_pin: confirmPin.trim(),
        }),
      });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setSuccessMsg('Your 6-digit Admin PIN has been updated in Zoho Catalyst Data Store.');
      toast({ variant: 'success', title: '6-digit Admin PIN updated' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update 6-digit PIN';
      setErrorMsg(msg);
      toast({ variant: 'error', title: 'Update failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172B4D]">
          Change Password / 6-Digit PIN
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Update the 6-digit PIN used to verify and sign in to your Admin CMS.
        </p>
      </div>

      <Card className="p-6">
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/70 p-3.5 text-xs text-[#172B4D]">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#2563EB]" />
          <p>
            PIN changes take effect immediately for your next login and are stored securely using salted scrypt hashing.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            required
            type="password"
            inputMode="numeric"
            maxLength={6}
            label="Current 6-Digit PIN"
            placeholder="••••••"
            value={currentPin}
            onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />

          <Input
            required
            type="password"
            inputMode="numeric"
            maxLength={6}
            label="New 6-Digit PIN"
            placeholder="••••••"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />

          <Input
            required
            type="password"
            inputMode="numeric"
            maxLength={6}
            label="Confirm New 6-Digit PIN"
            placeholder="••••••"
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {successMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={submitting}>
              <Save className="h-4 w-4" />
              {submitting ? 'Updating PIN...' : 'Update 6-Digit PIN'}
            </Button>
            <Link to="/admin/settings" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              <KeyRound className="h-3.5 w-3.5" />
              Manage Recovery Email
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
