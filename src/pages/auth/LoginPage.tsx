import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail, ArrowRight, ShieldCheck, Users, Building2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { getApiErrorMessage } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid work email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginValues) => {
    try {
      await login(values.email, values.password, values.rememberMe);
      toast({ title: 'Welcome back!', description: 'Signed in to your workspace.', variant: 'success' });
      navigate('/dashboard');
    } catch (error) {
      toast({
        title: 'Sign in failed',
        description: getApiErrorMessage(error, 'Invalid email or password'),
        variant: 'error',
      });
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F7F8FC]">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-[#635BDB] via-[#5148C8] to-[#3985E8] text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#14B8A6]/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm">
            <img src="/logo.PNG" alt="Altezzai" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Altezzai</p>
            <p className="text-xs text-white/75">Modern Organization Workspace</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Organize your company, teams, and people in one calm workspace.
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">
            Built with enterprise-grade multi-organization isolation, dynamic RBAC permissions, and
            a clean Jira-inspired experience designed for every employee.
          </p>

          <div className="grid gap-3 pt-2">
            {[
              { icon: Building2, title: 'Multi-Org Ready', desc: 'Complete organization settings, holidays & schedules' },
              { icon: Users, title: 'People & Teams', desc: 'Employee directory, department trees, and team rosters' },
              { icon: ShieldCheck, title: 'Dynamic RBAC', desc: 'Fine-grained module permissions enforced on every API' },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5"
              >
                <item.icon className="h-5 w-5 text-[#14B8A6] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-white/75">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/65">
          Simple Employee, Attendance, Task &amp; Finance Management
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 border border-slate-200 shadow-xs">
              <img src="/logo.PNG" alt="Altezzai" className="h-full w-full object-contain" />
            </div>
            <span className="text-lg font-bold text-[#20243A]">Altezzai</span>
          </div>

          <div className="erp-card p-8 sm:p-9">
            <h2 className="text-2xl font-bold text-[#20243A]">Welcome back</h2>
            <p className="mt-1.5 text-sm text-[#788096]">
              Sign in with your organization account to continue.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
              <div>
                <label htmlFor="email" className="erp-label">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788096]" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.com"
                    className="erp-input pl-10"
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1.5 text-xs text-[#EF4444]">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="password" className="erp-label mb-0">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-[#635BDB] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788096]" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="erp-input pl-10 pr-10"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#788096] hover:text-[#20243A]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1.5 text-xs text-[#EF4444]">{errors.password.message}</p>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm text-[#788096] cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-[#635BDB] focus:ring-[#635BDB]"
                  {...register('rememberMe')}
                />
                Remember me for 7 days
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="erp-btn-primary w-full py-2.5 text-sm"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-xs text-[#788096]">
              <p className="font-semibold text-[#20243A]">Invited to a workspace?</p>
              <p className="mt-0.5">
                Use your invitation link or{' '}
                <Link to="/activate-account" className="text-[#635BDB] font-medium hover:underline">
                  activate your account here
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
