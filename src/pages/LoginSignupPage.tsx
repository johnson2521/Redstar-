import { useState } from 'react';
import { GraduationCap, Layers, Loader2, Lock, Mail, School, User } from 'lucide-react';
import { RedstarMark } from '../components/Brand';
import { AuthWaveBackground } from '../components/WaveBackgrounds';
import { DEFAULT_STUDENT_PROFILE } from '../lib/mockNotes';
import type { StudentProfile, SubscriptionTier } from '../lib/redstarTypes';

interface LoginSignupPageProps {
  initialMode?: 'signup' | 'login';
  selectedPlan: SubscriptionTier;
  onAuthenticated: (profile: StudentProfile, authToken?: string) => void;
  onBackHome: () => void;
}

function tierToPlanId(tier: SubscriptionTier): 'free' | 'student' | 'payg' {
  if (tier === 'Student') return 'student';
  if (tier === 'Pay-as-you-go') return 'payg';
  return 'free';
}

function planIdToTier(plan?: string): SubscriptionTier {
  if (plan === 'student' || plan === 'pro') return 'Student';
  if (plan === 'payg') return 'Pay-as-you-go';
  return 'Free';
}

export function LoginSignupPage({
  initialMode = 'signup',
  selectedPlan,
  onAuthenticated,
  onBackHome,
}: LoginSignupPageProps) {
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [school, setSchool] = useState('');
  const [department, setDepartment] = useState('');
  const [level, setLevel] = useState('200 Level');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'signup'
          ? {
              name: fullName.trim(),
              email: cleanEmail,
              password,
              school: school.trim() || 'University of Lagos',
              department: department.trim() || 'Computer Science',
              level: level.trim() || '200 Level',
              plan: tierToPlanId(selectedPlan),
            }
          : {
              email: cleanEmail,
              password,
            };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        token?: string;
        user?: {
          name?: string;
          email?: string;
          school?: string;
          department?: string;
          level?: string;
          plan?: string;
        };
        error?: string;
      };

      if (!resp.ok || !data.user) {
        throw new Error(data.error || 'Could not sign in right now. Please try again.');
      }

      onAuthenticated(
        {
          fullName: data.user.name || fullName.trim() || 'Student',
          email: data.user.email || cleanEmail,
          school: data.user.school || school.trim() || DEFAULT_STUDENT_PROFILE.school,
          department: data.user.department || department.trim() || DEFAULT_STUDENT_PROFILE.department,
          level: data.user.level || level.trim() || DEFAULT_STUDENT_PROFILE.level,
          plan: planIdToTier(data.user.plan),
        },
        data.token,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to the server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const resp = await fetch('/api/auth/demo', { method: 'POST' });
      const data = (await resp.json().catch(() => ({}))) as {
        token?: string;
        user?: {
          name?: string;
          email?: string;
          school?: string;
          department?: string;
          level?: string;
          plan?: string;
        };
        error?: string;
      };
      if (!resp.ok || !data.user) {
        throw new Error(data.error || 'Could not open demo account.');
      }
      onAuthenticated(
        {
          fullName: data.user.name || DEFAULT_STUDENT_PROFILE.fullName,
          email: data.user.email || DEFAULT_STUDENT_PROFILE.email,
          school: data.user.school || DEFAULT_STUDENT_PROFILE.school,
          department: data.user.department || DEFAULT_STUDENT_PROFILE.department,
          level: data.user.level || DEFAULT_STUDENT_PROFILE.level,
          plan: selectedPlan,
        },
        data.token,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to the server.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-88px)] bg-[#FAFAFB] flex flex-col justify-center px-5 py-12">
      <AuthWaveBackground />

      <div className="relative z-10 w-full max-w-[480px] mx-auto bg-white rounded-3xl border border-neutral-200 shadow-[0_22px_58px_rgba(12,12,14,0.1)] p-7 sm:p-10">
        <div className="flex flex-col items-center text-center mb-7">
          <button
            type="button"
            onClick={onBackHome}
            className="cursor-pointer mb-4 focus:outline-none"
            aria-label="redstar home"
          >
            <RedstarMark size="lg" />
          </button>
          <h1 className="font-display font-extrabold text-[26px] tracking-[-0.025em] text-[#0E0E10]">
            {mode === 'signup' ? 'Create your student account' : 'Welcome back'}
          </h1>
          <p className="text-[14px] text-[#52525B] mt-1">
            {mode === 'signup'
              ? `Turn lecture dictation into clean PDF notes · ${selectedPlan} plan`
              : 'Sign in to access your course folders and saved notes'}
          </p>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 mb-6">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode('signup');
            }}
            className={`cursor-pointer py-2 rounded-lg text-sm font-semibold transition-colors ${
              mode === 'signup' ? 'bg-white text-[#0E0E10] shadow-sm' : 'text-[#52525B] hover:text-[#0E0E10]'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode('login');
            }}
            className={`cursor-pointer py-2 rounded-lg text-sm font-semibold transition-colors ${
              mode === 'login' ? 'bg-white text-[#0E0E10] shadow-sm' : 'text-[#52525B] hover:text-[#0E0E10]'
            }`}
          >
            Login
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div className="relative">
              <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              autoComplete="email"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Password (min 8 characters)' : 'Password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
            />
          </div>

          {mode === 'signup' && (
            <>
              <div className="relative">
                <School className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="School (e.g. UNILAG, OAU, UI, ABU)"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="relative">
                  <GraduationCap className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Department"
                    className="w-full pl-10 pr-3 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                  />
                </div>
                <div className="relative">
                  <Layers className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full pl-10 pr-3 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                  >
                    <option>100 Level</option>
                    <option>200 Level</option>
                    <option>300 Level</option>
                    <option>400 Level</option>
                    <option>500 Level</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting || demoLoading}
            className="cursor-pointer w-full py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 transition-colors shadow-[0_10px_22px_rgba(225,13,25,0.24)] mt-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'signup' ? 'Create Free Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-neutral-100">
          <button
            type="button"
            disabled={submitting || demoLoading}
            onClick={handleDemoLogin}
            className="cursor-pointer w-full py-2.5 rounded-full border border-neutral-300 hover:border-[#111113] disabled:opacity-60 text-[14px] font-semibold text-[#18181B] inline-flex items-center justify-center gap-2 transition-colors"
          >
            {demoLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            Continue as Daniel (Demo)
          </button>
        </div>
      </div>
    </div>
  );
}
