import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { getApiErrorMessage } from '@/lib/utils';

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast({ title: 'Password updated', description: 'You can now sign in with your new password.', variant: 'success' });
      navigate('/login');
    } catch (error) {
      toast({ title: 'Reset failed', description: getApiErrorMessage(error), variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC] p-6">
      <div className="erp-card max-w-md w-full p-8">
        <h1 className="text-2xl font-bold text-[#20243A]">Choose a new password</h1>
        <p className="mt-1 text-sm text-[#788096]">
          Use at least 8 characters with uppercase, lowercase, number, and symbol.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="erp-label">Reset Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="erp-input"
              placeholder="Paste your reset token"
            />
          </div>
          <div>
            <label className="erp-label">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="erp-input"
              placeholder="Strong password"
            />
          </div>
          <button type="submit" disabled={submitting} className="erp-btn-primary w-full py-2.5">
            {submitting ? 'Updating...' : 'Reset Password'}
          </button>
          <div className="text-center">
            <Link to="/login" className="text-xs text-[#635BDB] hover:underline">
              Back to Sign In
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
