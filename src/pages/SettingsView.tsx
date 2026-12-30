import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { api, formatHours } from '../lib/api';
import type { DashboardStats, PlanId, PublicUser } from '../lib/types';

interface SettingsViewProps {
  user: PublicUser;
  stats: DashboardStats;
  onUserUpdated: (user: PublicUser) => void;
  onError: (message: string) => void;
}

const PLAN_CARDS: Array<{
  id: PlanId;
  name: string;
  price: string;
  features: string[];
  popular?: boolean;
}> = [
  { id: 'free', name: 'Free Plan', price: '$0', features: ['Record up to 5 hours', 'Basic transcription', 'Access on web'] },
  {
    id: 'pro',
    name: 'Pro Plan',
    price: '$9.99',
    popular: true,
    features: ['Unlimited recording', 'Advanced transcription', 'Priority support'],
  },
  { id: 'student', name: 'Student Plan', price: '$4.99', features: ['Record up to 20 hours', 'Premium features', 'Student support'] },
];

const GRADE_OPTIONS = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'];

export function SettingsView({ user, stats, onUserUpdated, onError }: SettingsViewProps) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [averageGrade, setAverageGrade] = useState(user.averageGrade);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [updatingPlan, setUpdatingPlan] = useState<PlanId | null>(null);

  const usedHours = Number(formatHours(stats.totalDurationSeconds));
  const limitPct = stats.maxHours ? Math.min(100, Math.round((usedHours / stats.maxHours) * 100)) : 20;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      const payload: Parameters<typeof api.updateAccount>[0] = { name, averageGrade };
      if (!user.isDemo) {
        payload.email = email;
        if (newPassword) {
          payload.currentPassword = currentPassword;
          payload.newPassword = newPassword;
        }
      }
      const { user: updated } = await api.updateAccount(payload);
      onUserUpdated(updated);
      setCurrentPassword('');
      setNewPassword('');
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2500);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSwitchPlan = async (plan: PlanId) => {
    if (plan === user.plan) return;
    setUpdatingPlan(plan);
    try {
      const { user: updated } = await api.updateSubscription(plan);
      onUserUpdated(updated);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to switch plan.');
    } finally {
      setUpdatingPlan(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-extrabold text-[28px] sm:text-[32px] tracking-[-0.03em] text-[#0E0E10]">
          Settings
        </h1>
        <p className="text-[15px] text-[#52525B] mt-1">
          Manage your student profile, account security, and subscription plan.
        </p>
      </div>

      {/* Account form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl border border-neutral-200/80 p-6 sm:p-7 space-y-5 shadow-[0_4px_14px_rgba(12,12,14,0.03)]"
      >
        <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
          <h2 className="font-display font-bold text-lg text-[#0E0E10]">Account Information</h2>
          {user.isDemo && (
            <span className="text-xs font-medium text-[#52525B]">Demo workspace</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-name" className="block text-xs font-semibold text-[#27272A] mb-1.5">
              Display Name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
            />
          </div>

          <div>
            <label htmlFor="settings-email" className="block text-xs font-semibold text-[#27272A] mb-1.5">
              Email Address
            </label>
            <input
              id="settings-email"
              type="email"
              required
              disabled={user.isDemo}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
            />
          </div>

          <div>
            <label htmlFor="settings-grade" className="block text-xs font-semibold text-[#27272A] mb-1.5">
              Current Average Grade
            </label>
            <select
              id="settings-grade"
              value={averageGrade}
              onChange={(e) => setAverageGrade(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
            >
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!user.isDemo && (
          <div className="pt-2 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-cur-pw" className="block text-xs font-semibold text-[#27272A] mb-1.5">
                Current Password (optional)
              </label>
              <input
                id="settings-cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
              />
            </div>
            <div>
              <label htmlFor="settings-new-pw" className="block text-xs font-semibold text-[#27272A] mb-1.5">
                New Password (min. 8 characters)
              </label>
              <input
                id="settings-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Leave blank to keep current"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          {profileSaved && <span className="text-sm font-semibold text-[#0E0E10]">Changes saved.</span>}
          <button
            type="submit"
            disabled={savingProfile}
            className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white text-sm font-bold flex items-center gap-2"
          >
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Profile</span>
          </button>
        </div>
      </form>

      {/* Subscription Plan Management */}
      <section className="space-y-4">
        <div className="bg-white rounded-2xl border border-neutral-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
          <div>
            <h2 className="font-display font-bold text-lg text-[#0E0E10]">Subscription &amp; Storage Usage</h2>
            <p className="text-sm text-[#52525B] mt-0.5 tabular-nums">
              {stats.maxHours === null
                ? `${usedHours} hours recorded · Unlimited plan active`
                : `${usedHours} of ${stats.maxHours} recording hours used`}
            </p>
          </div>
          <div className="w-full sm:w-56 h-2.5 rounded-full bg-neutral-100 overflow-hidden">
            <div className="h-full bg-[#E10D19] rounded-full transition-all" style={{ width: `${limitPct}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PLAN_CARDS.map((plan) => {
            const isActive = user.plan === plan.id;
            return (
              <div
                key={plan.id}
                className={`relative bg-white rounded-2xl p-6 flex flex-col border ${
                  isActive ? 'border-2 border-[#E10D19] shadow-[0_12px_28px_rgba(225,13,25,0.1)]' : 'border-neutral-200'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-6 px-3 py-0.5 rounded-full bg-[#E10D19] text-white text-[11px] font-bold">
                    Most Popular
                  </span>
                )}
                <h3 className="font-display font-bold text-lg text-[#0E0E10]">{plan.name}</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="font-display font-extrabold text-3xl text-[#0E0E10] tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-sm font-medium text-[#52525B]">/month</span>
                </div>
                <ul className="mt-4 mb-6 space-y-2.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-[#27272A]">
                      <Check className="w-4 h-4 text-[#E10D19] shrink-0" strokeWidth={2.6} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={isActive || updatingPlan !== null}
                  onClick={() => handleSwitchPlan(plan.id)}
                  className={`cursor-pointer w-full py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                    isActive
                      ? 'bg-[#0E0E10] text-white cursor-default'
                      : 'bg-[#E10D19] hover:bg-[#C30B16] text-white disabled:opacity-60'
                  }`}
                >
                  {updatingPlan === plan.id && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isActive ? 'Current Plan' : `Switch to ${plan.name.replace(' Plan', '')}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
