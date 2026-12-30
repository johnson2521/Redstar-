import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileAudio,
  FileText,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { RedstarMark } from '../components/Brand';
import type { LectureNote } from '../lib/redstarTypes';

interface AdminStatusResponse {
  needsSetup: boolean;
  configuredViaEnv: boolean;
  adminEmailHint: string | null;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  plan: 'free' | 'student' | 'pro';
  averageGrade: string;
  isDemo: boolean;
  recordingsCount: number;
  transcriptsCount: number;
  createdAt: string;
}

interface AdminRecordingRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  title: string;
  course: string;
  recordedDate: string;
  durationSeconds: number;
  status: string;
  hasTranscript: boolean;
  createdAt: string;
}

interface AdminOverviewResponse {
  adminEmail: string;
  configuredViaEnv: boolean;
  stats: {
    totalStudents: number;
    totalRecordings: number;
    totalTranscripts: number;
    totalMinutesRecorded: number;
    planBreakdown: { free: number; student: number; pro: number };
    storageMode: 'postgres' | 'local';
    transcriptionConfigured: boolean;
  };
  users: AdminUserRow[];
  recordings: AdminRecordingRow[];
}

interface AdminPageProps {
  localNotes: LectureNote[];
  onOpenNote: (note: LectureNote) => void;
  onBackHome: () => void;
}

export function AdminPage({ localNotes, onOpenNote, onBackHome }: AdminPageProps) {
  // Keep admin token strictly in React memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [configuredViaEnv, setConfiguredViaEnv] = useState(false);

  // Login / Setup form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard data
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'students' | 'recordings' | 'notes'>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const resp = await fetch('/api/admin/status');
      const data = (await resp.json()) as AdminStatusResponse;
      if (resp.ok) {
        setNeedsSetup(Boolean(data.needsSetup));
        setConfiguredViaEnv(Boolean(data.configuredViaEnv));
        if (data.adminEmailHint && !email) {
          setEmail(data.adminEmailHint);
        }
      }
    } catch {
      setAuthError('Could not reach the server to verify admin status.');
    } finally {
      setStatusLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const loadOverview = useCallback(async (token: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const resp = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json().catch(() => ({}))) as AdminOverviewResponse & {
        error?: string;
      };
      if (resp.status === 401 || resp.status === 403) {
        setAdminToken(null);
        setOverview(null);
        setAuthError('Your admin session expired. Please sign in again.');
        return;
      }
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to load admin dashboard.');
      }
      setOverview(data);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load admin dashboard.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const showNotice = (msg: string) => {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg(null), 2600);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError('Please enter a valid admin email address.');
      return;
    }
    if (needsSetup) {
      if (password.length < 8) {
        setAuthError('Choose an admin password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setAuthError('Please enter your admin password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!resp.ok || !data.token) {
        throw new Error(data.error || 'Unable to authenticate as admin.');
      }
      setPassword('');
      setConfirmPassword('');
      setNeedsSetup(false);
      setAdminToken(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = () => {
    setAdminToken(null);
    setOverview(null);
    setPassword('');
    setConfirmPassword('');
    setAuthError(null);
    setConfirmDeleteId(null);
  };

  const handleChangePlan = async (userId: string, nextPlan: 'free' | 'student' | 'pro') => {
    if (!adminToken) return;
    setUpdatingUserId(userId);
    setDataError(null);
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ plan: nextPlan }),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not update student plan.');
      }
      showNotice(`Updated plan to ${nextPlan.toUpperCase()}.`);
      await loadOverview(adminToken);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not update plan.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!adminToken) return;
    setDataError(null);
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not delete student account.');
      }
      setConfirmDeleteId(null);
      showNotice('Student account removed.');
      await loadOverview(adminToken);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not delete student.');
    }
  };

  const handleDeleteRecording = async (recordingId: string) => {
    if (!adminToken) return;
    setDataError(null);
    try {
      const resp = await fetch(`/api/admin/recordings/${encodeURIComponent(recordingId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not delete recording.');
      }
      setConfirmDeleteId(null);
      showNotice('Recording deleted.');
      await loadOverview(adminToken);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not delete recording.');
    }
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.plan.toLowerCase().includes(q),
    );
  }, [overview, searchQuery]);

  const filteredRecordings = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return overview.recordings;
    return overview.recordings.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.userName.toLowerCase().includes(q) ||
        r.userEmail.toLowerCase().includes(q),
    );
  }, [overview, searchQuery]);

  if (!adminToken) {
    return (
      <div className="min-h-[calc(100vh-140px)] bg-[#FAFAFB] flex flex-col justify-center px-5 py-12">
        <div className="w-full max-w-[460px] mx-auto bg-white rounded-3xl border border-neutral-200 shadow-[0_20px_50px_rgba(12,12,14,0.08)] p-7 sm:p-10 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <button type="button" onClick={onBackHome} className="cursor-pointer focus:outline-none">
              <RedstarMark size="lg" />
            </button>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E10D19]">
              <ShieldCheck className="w-4 h-4" />
              Admin Portal
            </div>
            <h1 className="font-display font-extrabold text-[26px] tracking-[-0.025em] text-[#0E0E10]">
              {needsSetup ? 'Set up admin access' : 'Admin sign in'}
            </h1>
            <p className="text-[14px] text-[#52525B]">
              {needsSetup
                ? 'Create your admin email and strong password to lock and manage the admin panel.'
                : 'Sign in with your administrator email and password to manage students, plans, and recordings.'}
            </p>
          </div>

          {statusLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#52525B]">
              <Loader2 className="w-4 h-4 animate-spin text-[#E10D19]" />
              Checking admin setup...
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 text-[#E10D19] shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Admin email"
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#0E0E10] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={needsSetup ? 'Create password (min 8 characters)' : 'Admin password'}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#0E0E10] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                />
              </div>

              {needsSetup && (
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm admin password"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#0E0E10] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="cursor-pointer w-full py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(225,13,25,0.24)]"
              >
                {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {needsSetup ? 'Claim Admin Access' : 'Sign In to Admin Panel'}
              </button>

              {needsSetup && (
                <p className="text-xs text-center text-[#71717A]">
                  This setup form locks permanently once claimed. You can also configure{' '}
                  <span className="font-semibold text-[#18181B]">ADMIN_EMAIL</span> and{' '}
                  <span className="font-semibold text-[#18181B]">ADMIN_PASSWORD</span> on Render.
                </p>
              )}

              {!needsSetup && configuredViaEnv && (
                <p className="text-xs text-center text-[#71717A]">
                  Protected by server environment credentials.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  const stats = overview?.stats;

  return (
    <div className="bg-[#FAFAFB] min-h-[calc(100vh-140px)] py-8 md:py-12 px-5 md:px-10">
      <div className="max-w-[1180px] mx-auto space-y-7">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E10D19] mb-1">
              <ShieldCheck className="w-4 h-4" />
              Admin Control Panel
            </div>
            <h1 className="font-display font-extrabold text-[30px] sm:text-[36px] tracking-[-0.03em] text-[#0E0E10]">
              Platform Overview
            </h1>
            <p className="text-sm text-[#52525B] mt-0.5">
              Signed in as <span className="font-semibold text-[#0E0E10]">{overview?.adminEmail || email}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadOverview(adminToken)}
              disabled={loadingData}
              className="cursor-pointer px-4 py-2.5 rounded-full bg-white border border-neutral-200 hover:border-[#0E0E10] text-sm font-semibold text-[#0E0E10] inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="cursor-pointer px-4 py-2.5 rounded-full bg-[#0E0E10] hover:bg-neutral-800 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Notices */}
        {actionMsg && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#0E0E10] text-white text-sm font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#E10D19]" />
            <span>{actionMsg}</span>
          </div>
        )}
        {dataError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm"
          >
            <AlertCircle className="w-4 h-4 text-[#E10D19] shrink-0 mt-0.5" />
            <span>{dataError}</span>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#52525B]">Students</p>
              <p className="font-display font-extrabold text-[28px] leading-tight text-[#0E0E10] tabular-nums">
                {stats?.totalStudents ?? 0}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center shrink-0">
              <FileAudio className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#52525B]">Recordings</p>
              <p className="font-display font-extrabold text-[28px] leading-tight text-[#0E0E10] tabular-nums">
                {stats?.totalRecordings ?? 0}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#52525B]">Transcripts</p>
              <p className="font-display font-extrabold text-[28px] leading-tight text-[#0E0E10] tabular-nums">
                {stats?.totalTranscripts ?? 0}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#0E0E10] text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#52525B]">Minutes Recorded</p>
              <p className="font-display font-extrabold text-[28px] leading-tight text-[#0E0E10] tabular-nums">
                {stats?.totalMinutesRecorded ?? 0}
              </p>
            </div>
          </div>
        </div>

        {/* Summary strip */}
        {stats && (
          <div className="bg-white rounded-2xl border border-neutral-200 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="flex flex-wrap items-center gap-5 text-[#18181B]">
              <span>
                Free Plan: <strong className="tabular-nums">{stats.planBreakdown.free}</strong>
              </span>
              <span>
                Student Plan: <strong className="tabular-nums">{stats.planBreakdown.student}</strong>
              </span>
              <span>
                Pro Plan: <strong className="tabular-nums">{stats.planBreakdown.pro}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#52525B]">
              <span>
                Storage:{' '}
                <strong className="text-[#0E0E10]">
                  {stats.storageMode === 'postgres' ? 'PostgreSQL' : 'Local store'}
                </strong>
              </span>
              <span>
                Audio Transcription:{' '}
                <strong className={stats.transcriptionConfigured ? 'text-[#0E0E10]' : 'text-[#E10D19]'}>
                  {stats.transcriptionConfigured ? 'Ready' : 'Key not set'}
                </strong>
              </span>
            </div>
          </div>
        )}

        {/* Tabs + Search */}
        <div className="bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-[0_6px_24px_rgba(12,12,14,0.04)]">
          <div className="p-4 sm:p-5 border-b border-neutral-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('students');
                  setConfirmDeleteId(null);
                }}
                className={`cursor-pointer px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${
                  activeTab === 'students'
                    ? 'bg-[#E10D19] text-white'
                    : 'bg-neutral-100 text-[#52525B] hover:text-[#0E0E10]'
                }`}
              >
                Students ({overview?.users.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('recordings');
                  setConfirmDeleteId(null);
                }}
                className={`cursor-pointer px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${
                  activeTab === 'recordings'
                    ? 'bg-[#E10D19] text-white'
                    : 'bg-neutral-100 text-[#52525B] hover:text-[#0E0E10]'
                }`}
              >
                Recordings ({overview?.recordings.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('notes');
                  setConfirmDeleteId(null);
                }}
                className={`cursor-pointer px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${
                  activeTab === 'notes'
                    ? 'bg-[#0E0E10] text-white'
                    : 'bg-neutral-100 text-[#52525B] hover:text-[#0E0E10]'
                }`}
              >
                Browser Notes ({localNotes.length})
              </button>
            </div>

            {activeTab !== 'notes' && (
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeTab}...`}
                  className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                />
              </div>
            )}
          </div>

          {activeTab === 'students' && (
            <div className="overflow-x-auto">
              {filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#52525B]">
                  {loadingData ? 'Loading student accounts...' : 'No registered student accounts yet.'}
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAFAFB] text-xs uppercase tracking-wider text-[#52525B] border-b border-neutral-200">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Student</th>
                      <th className="px-5 py-3.5 font-semibold">Plan</th>
                      <th className="px-5 py-3.5 font-semibold">Recordings</th>
                      <th className="px-5 py-3.5 font-semibold">Transcripts</th>
                      <th className="px-5 py-3.5 font-semibold">Joined</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-[#FAFAFB]">
                        <td className="px-5 py-4">
                          <div className="font-bold text-[#0E0E10]">
                            {u.name}{' '}
                            {u.isDemo && (
                              <span className="ml-1 text-[11px] font-semibold text-[#71717A]">
                                (Demo)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#52525B]">{u.email}</div>
                        </td>
                        <td className="px-5 py-4">
                          <select
                            aria-label={`Change plan for ${u.name}`}
                            disabled={updatingUserId === u.id}
                            value={u.plan}
                            onChange={(e) =>
                              handleChangePlan(u.id, e.target.value as 'free' | 'student' | 'pro')
                            }
                            className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#FAFAFB] border border-neutral-200 text-xs font-semibold text-[#0E0E10] focus:outline-none focus:border-[#E10D19]"
                          >
                            <option value="free">Free</option>
                            <option value="student">Student</option>
                            <option value="pro">Pro</option>
                          </select>
                        </td>
                        <td className="px-5 py-4 tabular-nums font-medium">{u.recordingsCount}</td>
                        <td className="px-5 py-4 tabular-nums font-medium">{u.transcriptsCount}</td>
                        <td className="px-5 py-4 text-xs text-[#52525B] whitespace-nowrap">
                          {new Date(u.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {confirmDeleteId === u.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id)}
                                className="cursor-pointer px-3 py-1.5 rounded-full bg-[#E10D19] text-white text-xs font-bold"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer px-2.5 py-1.5 rounded-full border border-neutral-200 text-xs font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(u.id)}
                              className="cursor-pointer p-2 rounded-lg text-neutral-500 hover:text-[#E10D19] hover:bg-[#FEF2F2]"
                              aria-label={`Delete ${u.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'recordings' && (
            <div className="overflow-x-auto">
              {filteredRecordings.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#52525B]">
                  {loadingData ? 'Loading recordings...' : 'No server recordings yet.'}
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAFAFB] text-xs uppercase tracking-wider text-[#52525B] border-b border-neutral-200">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Lecture</th>
                      <th className="px-5 py-3.5 font-semibold">Student</th>
                      <th className="px-5 py-3.5 font-semibold">Duration</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredRecordings.map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAFAFB]">
                        <td className="px-5 py-4">
                          <div className="font-bold text-[#0E0E10]">{r.title}</div>
                          <div className="text-xs text-[#E10D19] font-semibold">
                            {r.course} <span className="text-[#71717A] font-normal">· {r.recordedDate}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="font-medium text-[#18181B]">{r.userName}</div>
                          <div className="text-xs text-[#52525B]">{r.userEmail}</div>
                        </td>
                        <td className="px-5 py-4 tabular-nums text-[#18181B]">
                          {Math.max(1, Math.round(r.durationSeconds / 60))} min
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold capitalize text-[#18181B]">
                          {r.hasTranscript ? 'Transcribed' : r.status}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {confirmDeleteId === r.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteRecording(r.id)}
                                className="cursor-pointer px-3 py-1.5 rounded-full bg-[#E10D19] text-white text-xs font-bold"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer px-2.5 py-1.5 rounded-full border border-neutral-200 text-xs font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(r.id)}
                              className="cursor-pointer p-2 rounded-lg text-neutral-500 hover:text-[#E10D19] hover:bg-[#FEF2F2]"
                              aria-label={`Delete ${r.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="divide-y divide-neutral-100">
              {localNotes.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#52525B]">
                  No study notes saved in this browser.
                </div>
              ) : (
                localNotes.map((note) => (
                  <div
                    key={note.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFAFB]"
                  >
                    <div>
                      <div className="text-xs text-[#52525B]">
                        <span className="font-bold text-[#E10D19]">{note.courseCode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{note.date}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{note.durationMinutes} min</span>
                      </div>
                      <p className="font-bold text-[#0E0E10] text-sm mt-0.5">{note.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenNote(note)}
                      className="cursor-pointer px-4 py-2 rounded-full border border-neutral-200 hover:border-[#0E0E10] text-xs font-semibold text-[#0E0E10] self-start sm:self-center"
                    >
                      Open Note
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
