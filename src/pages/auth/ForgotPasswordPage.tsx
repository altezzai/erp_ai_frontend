import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Mail, CheckCircle2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { getApiErrorMessage } from '@/lib/utils';

export const ForgotPasswordPage: React.FC = () => {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [emailSent, setEmailSent] = useState(true);
  const [responseMessage, setResponseMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      const data = unwrap<{ message: string; emailSent?: boolean; devResetToken?: string }>(res);
      const delivered = data.emailSent !== false;
      setSent(true);
      setEmailSent(delivered);
      setResponseMessage(data.message || '');
      if (data.devResetToken) setDevToken(data.devResetToken);
      toast({
        title: delivered ? 'Reset email sent' : 'Reset requested, email not delivered',
        description: data.message,
        variant: delivered ? 'success' : 'warning',
      });
    } catch (error) {
      toast({ title: 'Request failed', description: getApiErrorMessage(error), variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC] p-6">
      <div className="erp-card max-w-md w-full p-8">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#788096] hover:text-[#635BDB]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-[#20243A]">Reset your password</h1>
        <p className="mt-1.5 text-sm text-[#788096]">
          Enter your work email and we will send you a secure password reset link.
        </p>

        {sent ? (
          <div
            className={`mt-6 rounded-xl border p-4 text-sm space-y-2 ${
              emailSent
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {emailSent ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Check your email
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 text-[#F59E0B]" /> Email could not be sent
                </>
              )}
            </div>
            <p className="text-xs">
              {responseMessage ||
                (emailSent
                  ? `If an account exists for ${email}, a password reset link has been sent.`
                  : 'We could not deliver the reset email right now. Please contact your administrator.')}
            </p>
            {devToken && (
              <div className="mt-2 rounded-lg bg-white p-2.5 border border-slate-200 text-xs">
                <p className="font-semibold text-[#20243A]">Dev Mode Reset Link:</p>
                <Link
                  to={`/reset-password?token=${devToken}`}
                  className="text-[#635BDB] underline break-all"
                >
                  Continue to Reset Password
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="erp-label">Work Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788096]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="erp-input pl-10"
                />
              </div>
            </div>
            <button type="submit" disabled={submitting} className="erp-btn-primary w-full py-2.5">
              {submitting ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
