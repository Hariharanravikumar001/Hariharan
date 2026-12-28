import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Input, buttonVariants } from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { apiRequest } from '@/lib/api';

export function AdminForgotPasswordPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState<'email' | 'otp' | 'reset' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [devOtp, setDevOtp] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter your registered Email ID.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        otp_sent: boolean;
        masked_email: string;
        delivery_status?: string;
        smtp_configured: boolean;
        error_message?: string;
        dev_otp?: string;
        message: string;
      }>('/auth/forgot-pin/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
        }),
      });
      if (res.delivery_status !== 'sent' && !res.dev_otp) {
        setErrorMsg(res.message || res.error_message || 'Email delivery is not configured on the server.');
        toast({
          variant: 'error',
          title: 'Email Delivery Not Active',
          description: 'Unable to send Reset OTP email because live email is not configured on the server.',
        });
        return;
      }
      setStatusMessage(res.message);
      setSmtpConfigured(res.smtp_configured);
      setDevOtp(res.dev_otp);
      setStep('otp');
      toast({
        variant: 'info',
        title: res.delivery_status === 'sent' ? 'Reset OTP Sent' : 'Dev Reset OTP Ready',
        description: res.message,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMsg('Enter the 6-digit email OTP.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ verified: boolean; reset_token: string }>(
        '/auth/forgot-pin/verify-otp',
        {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            otp: otp.trim(),
          }),
        }
      );
      setResetToken(res.reset_token);
      setStep('reset');
      toast({ variant: 'success', title: 'Email OTP Verified' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^\d{6}$/.test(newPin.trim())) {
      setErrorMsg('New password/PIN must be exactly 6 digits.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setErrorMsg('New 6-digit PIN and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ reset: boolean; email: string; message: string }>(
        '/auth/forgot-pin/reset',
        {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            reset_token: resetToken,
            new_pin: newPin.trim(),
            confirm_pin: confirmPin.trim(),
          }),
        }
      );
      setStatusMessage(res.message);
      setStep('done');
      toast({ variant: 'success', title: '6-Digit PIN Updated' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset 6-digit PIN');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F7FA] px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <Link
          to="/admin/login"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Admin Login
        </Link>

        <Card className="p-6 sm:p-8">
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <KeyRound className="h-6 w-6" />
            </div>
            <Badge variant="accent">Reset 6-Digit Password / PIN</Badge>
            <h1 className="font-display text-2xl font-bold text-[#172B4D]">
              Forgot PIN / Password
            </h1>
            <p className="text-xs leading-relaxed text-[#64748B]">
              Verify your registered email, confirm the 6-digit email OTP, and set a new 6-digit PIN in the database.
            </p>
          </div>

          {step === 'email' && (
            <form onSubmit={handleSendOtp} noValidate className="space-y-4">
              <Input
                required
                type="email"
                label="Registered Email ID *"
                placeholder="hariharanravikumar2022@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              {errorMsg && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </p>
              )}

              <Button type="submit" disabled={submitting} className="w-full" size="lg">
                <Mail className="h-4 w-4" />
                {submitting ? 'Verifying & Sending OTP...' : 'Verify Email & Send OTP'}
              </Button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
              <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 text-xs text-[#172B4D]">
                <p className="font-semibold">
                  {devOtp && !smtpConfigured ? 'Dev Reset OTP Ready' : 'Reset OTP Sent'}
                </p>
                <p className="mt-1 text-[#475569]">{statusMessage}</p>
                {!smtpConfigured && devOtp && (
                  <p className="mt-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-mono text-xs text-amber-900">
                    Local Dev OTP (SMTP not configured): <strong>{devOtp}</strong>
                  </p>
                )}
              </div>

              <Input
                required
                inputMode="numeric"
                maxLength={6}
                label="6-Digit Email OTP *"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />

              {errorMsg && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </p>
              )}

              <Button type="submit" disabled={submitting} className="w-full" size="lg">
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Verifying...' : 'Verify OTP'}
              </Button>

              <div className="flex justify-between pt-1 text-xs">
                <Button type="button" variant="ghost" size="sm" onClick={() => setStep('email')}>
                  Back
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={(e) => void handleSendOtp(e as unknown as React.FormEvent)}
                >
                  Resend OTP
                </Button>
              </div>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetPin} noValidate className="space-y-4">
              <Input
                required
                type="password"
                inputMode="numeric"
                maxLength={6}
                label="New 6-Digit Password / PIN *"
                placeholder="Enter new 6 digits"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Input
                required
                type="password"
                inputMode="numeric"
                maxLength={6}
                label="Confirm New 6-Digit Password / PIN *"
                placeholder="Re-enter 6 digits"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />

              {errorMsg && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </p>
              )}

              <Button type="submit" disabled={submitting} className="w-full" size="lg">
                {submitting ? 'Updating Database...' : 'Update 6-Digit PIN'}
              </Button>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="font-display text-lg font-bold text-[#172B4D]">
                6-Digit PIN Updated
              </h2>
              <p className="text-sm text-[#475569]">{statusMessage}</p>
              <Button className="w-full" onClick={() => navigate('/admin/login')}>
                Go to Admin Login
              </Button>
              <Link to="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                Return to Portfolio
              </Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
