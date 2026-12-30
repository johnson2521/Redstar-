import { useState } from 'react';
import { Loader2, Lock, Mail, User } from 'lucide-react';
import { RedstarLogo } from '../components/RedstarLogo';
import { AuthWaveBackground } from '../components/WaveBackgrounds';
import { api } from '../lib/api';
import type { PlanId, PublicPage, PublicUser } from '../lib/types';

interface AuthPageProps {
  mode: 'login' | 'signup';
  selectedPlan: PlanId;
  onModeChange: (mode: 'login' | 'signup') => void;
  onNavigateHome: (page: PublicPage) => void;
  onAuthenticated: (user: PublicUser) => void;
}

const PLAN_LABELS: Record<PlanId, string> = {
  free: 'Free Plan ($0/month)',
  student: 'Student Plan ($4.99/month)',
  pro: 'Pro Plan ($9.99/month)',
};

export function AuthPage({
  mode,
  selectedPlan,
  onModeChange,
  onNavigateHome,
  onAuthenticated,
}: AuthPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password, plan: selectedPlan });
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const user = await api.demoLogin();
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open demo dashboard.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#FAFAFB] flex flex-col">
      <AuthWaveBackground />

      {/* Top-left Redstar logo matching reference */}
      <header className="relative z-10 max-w-[1200px] w-full mx-auto px-6 md:px-10 py-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigateHome('home')}
          className="cursor-pointer focus:outline-none"
          aria-label="Back to Redstar home"
        >
          <RedstarLogo variant="dark" size="md" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateHome('pricing')}
          className="cursor-pointer text-sm font-semibold text-[#27272A] hover:text-[#E10D19] transition-colors"
        >
          Pricing
        </button>
      </header>

      {/* Centered white Auth card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 pb-20 pt-4">
        <div className="w-full max-w-[440px] bg-white rounded-3xl border border-neutral-200/80 shadow-[0_22px_60px_rgba(12,12,14,0.1)] px-8 sm:px-10 py-10">
          <div className="text-center mb-7">
            <h1 className="font-display font-extrabold text-[28px] tracking-[-0.025em] text-[#0E0E10]">
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className="mt-1.5 text-[15px] text-[#52525B]">
              {mode === 'login'
                ? 'Sign in to your Redstar account'
                : `Start learning on the ${PLAN_LABELS[selectedPlan]}`}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[13px] font-medium text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="sr-only">
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4.5 h-4.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    autoComplete="name"
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-[15px] text-[#111113] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19] transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="sr-only">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4.5 h-4.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  autoComplete="email"
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-[15px] text-[#111113] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19] transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="sr-only">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4.5 h-4.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Password (min. 8 characters)' : 'Password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-[15px] text-[#111113] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || demoLoading}
              className="cursor-pointer w-full py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white font-bold text-[15px] transition-colors shadow-[0_10px_22px_rgba(225,13,25,0.24)] flex items-center justify-center gap-2 mt-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In' : 'Sign Up'}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-[14px] text-[#52525B]">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    onModeChange('signup');
                  }}
                  className="cursor-pointer font-bold text-[#E10D19] hover:underline"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    onModeChange('login');
                  }}
                  className="cursor-pointer font-bold text-[#E10D19] hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>

          <div className="mt-6 pt-5 border-t border-neutral-100">
            <button
              type="button"
              onClick={handleDemo}
              disabled={loading || demoLoading}
              className="cursor-pointer w-full py-2.5 rounded-full border border-neutral-300 hover:border-[#111113] text-[14px] font-semibold text-[#18181B] transition-colors flex items-center justify-center gap-2"
            >
              {demoLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Try Student Demo Dashboard</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
