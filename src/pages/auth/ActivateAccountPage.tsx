import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, tokenStorage, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { getApiErrorMessage } from '@/lib/utils';

export const ActivateAccountPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const { toast } = useToast();

  const [token, setToken] = useState(params.get('token') || '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/auth/activate-account', {
        token,
        firstName,
        lastName,
        password,
      });
      const data = unwrap<{ accessToken: string }>(res);
      tokenStorage.set(data.accessToken);
      await refreshProfile();
      toast({ title: 'Account activated!', description: 'Welcome to your workspace.', variant: 'success' });
      navigate('/dashboard');
    } catch (error) {
      toast({ title: 'Activation failed', description: getApiErrorMessage(error), variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC] p-6">
      <div className="erp-card max-w-md w-full p-8">
        <h1 className="text-2xl font-bold text-[#20243A]">Activate your account</h1>
        <p className="mt-1 text-sm text-[#788096]">
          Complete your profile and set a secure password to join your organization.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="erp-label">Invitation Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="erp-input"
              placeholder="Paste invitation token"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">First Name</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="erp-input"
              />
            </div>
            <div>
              <label className="erp-label">Last Name</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="erp-input"
              />
            </div>
          </div>
          <div>
            <label className="erp-label">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="erp-input"
              placeholder="Min 8 chars, upper, lower, number, symbol"
            />
          </div>
          <button type="submit" disabled={submitting} className="erp-btn-primary w-full py-2.5">
            {submitting ? 'Activating...' : 'Activate & Sign In'}
          </button>
          <div className="text-center">
            <Link to="/login" className="text-xs text-[#635BDB] hover:underline">
              Already active? Sign In
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
