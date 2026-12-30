import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileAudio,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { RedstarMark } from '../components/Brand';
import { useBranding, type SiteBranding } from '../lib/BrandingContext';
import type { LectureNote } from '../lib/redstarTypes';

type AdminPlanId = 'free' | 'student' | 'payg' | 'pro';
type AdminUserStatus = 'active' | 'suspended';

interface AdminStatusResponse {
  needsSetup: boolean;
  configuredViaEnv: boolean;
  adminEmailHint: string | null;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  plan: AdminPlanId;
  averageGrade: string;
  school: string;
  department: string;
  level: string;
  status: AdminUserStatus;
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
    activeStudents: number;
    suspendedStudents: number;
    totalRecordings: number;
    totalTranscripts: number;
    totalMinutesRecorded: number;
    planBreakdown: { free: number; student: number; payg: number; pro: number };
    storageMode: 'postgres' | 'local';
    transcriptionConfigured: boolean;
  };
  users: AdminUserRow[];
  recordings: AdminRecordingRow[];
  branding: SiteBranding;
}

interface AdminPageProps {
  localNotes: LectureNote[];
  onOpenNote: (note: LectureNote) => void;
  onBackHome: () => void;
}

function csvSafeCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

const PLAN_LABELS: Record<AdminPlanId, string> = {
  free: 'Free',
  student: 'Student',
  payg: 'Pay-as-you-go',
  pro: 'Pro',
};

export function AdminPage({ localNotes, onOpenNote, onBackHome }: AdminPageProps) {
  const { branding, setBranding } = useBranding();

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
  const [activeTab, setActiveTab] = useState<'students' | 'recordings' | 'branding' | 'notes'>(
    'students',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [studentFilter, setStudentFilter] = useState<'all' | 'active' | 'suspended' | AdminPlanId>(
    'all',
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Edit / Create Student modal state
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [creatingStudent, setCreatingStudent] = useState(false);
  const [modalName, setModalName] = useState('');
  const [modalEmail, setModalEmail] = useState('');
  const [modalSchool, setModalSchool] = useState('');
  const [modalDepartment, setModalDepartment] = useState('');
  const [modalLevel, setModalLevel] = useState('200 Level');
  const [modalPlan, setModalPlan] = useState<AdminPlanId>('free');
  const [modalStatus, setModalStatus] = useState<AdminUserStatus>('active');
  const [modalGrade, setModalGrade] = useState('A+');
  const [modalPassword, setModalPassword] = useState('');
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Branding & Logo upload state
  const [logoUploading, setLogoUploading] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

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

  const loadOverview = useCallback(
    async (token: string) => {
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
        if (data.branding) {
          setBranding(data.branding);
          setAnnouncementDraft(data.branding.announcement || '');
        }
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Unable to load admin dashboard.');
      } finally {
        setLoadingData(false);
      }
    },
    [setBranding],
  );

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const showNotice = (msg: string) => {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg(null), 2800);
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

  const openEditModal = (u: AdminUserRow) => {
    setCreatingStudent(false);
    setEditingUser(u);
    setModalName(u.name);
    setModalEmail(u.email);
    setModalSchool(u.school || '');
    setModalDepartment(u.department || '');
    setModalLevel(u.level || '200 Level');
    setModalPlan(u.plan);
    setModalStatus(u.status);
    setModalGrade(u.averageGrade || 'A+');
    setModalPassword('');
    setModalError(null);
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setCreatingStudent(true);
    setModalName('');
    setModalEmail('');
    setModalSchool('University of Lagos');
    setModalDepartment('Computer Science');
    setModalLevel('200 Level');
    setModalPlan('free');
    setModalStatus('active');
    setModalGrade('A+');
    setModalPassword('');
    setModalError(null);
  };

  const closeStudentModal = () => {
    setEditingUser(null);
    setCreatingStudent(false);
    setModalError(null);
    setModalPassword('');
  };

  const handleSaveStudentModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setModalError(null);

    if (modalName.trim().length < 2) {
      setModalError('Student full name is required.');
      return;
    }
    if (!modalEmail.trim().includes('@')) {
      setModalError('Please enter a valid email address.');
      return;
    }
    if (creatingStudent && modalPassword.length < 8) {
      setModalError('Set a temporary password with at least 8 characters.');
      return;
    }
    if (!creatingStudent && modalPassword.length > 0 && modalPassword.length < 8) {
      setModalError('New password must be at least 8 characters.');
      return;
    }

    setModalSaving(true);
    try {
      const url = creatingStudent
        ? '/api/admin/users'
        : `/api/admin/users/${encodeURIComponent(editingUser!.id)}`;
      const method = creatingStudent ? 'POST' : 'PATCH';
      const body = creatingStudent
        ? {
            name: modalName.trim(),
            email: modalEmail.trim().toLowerCase(),
            school: modalSchool.trim(),
            department: modalDepartment.trim(),
            level: modalLevel.trim(),
            plan: modalPlan,
            password: modalPassword,
          }
        : {
            name: modalName.trim(),
            email: modalEmail.trim().toLowerCase(),
            school: modalSchool.trim(),
            department: modalDepartment.trim(),
            level: modalLevel.trim(),
            plan: modalPlan,
            status: modalStatus,
            averageGrade: modalGrade,
            ...(modalPassword ? { newPassword: modalPassword } : {}),
          };

      const resp = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(body),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not save student account.');
      }
      closeStudentModal();
      showNotice(creatingStudent ? 'Student account created.' : 'Student account updated.');
      await loadOverview(adminToken);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setModalSaving(false);
    }
  };

  const handleQuickPatchUser = async (
    userId: string,
    updates: { plan?: AdminPlanId; status?: AdminUserStatus },
    successText: string,
  ) => {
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
        body: JSON.stringify(updates),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not update student account.');
      }
      showNotice(successText);
      await loadOverview(adminToken);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Update failed.');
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
      showNotice('Student account deleted.');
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !adminToken) return;

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      setDataError('Please upload a PNG, JPG, WebP, or GIF logo image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setDataError('Logo image must be 2 MB or smaller.');
      return;
    }

    setLogoUploading(true);
    setDataError(null);
    try {
      const imageBase64 = await fileToBase64(file);
      const resp = await fetch('/api/admin/branding/logo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ imageBase64, mimeType: file.type }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        branding?: SiteBranding;
        error?: string;
      };
      if (!resp.ok || !data.branding) {
        throw new Error(data.error || 'Could not upload logo.');
      }
      setBranding(data.branding);
      setOverview((prev) => (prev ? { ...prev, branding: data.branding! } : prev));
      showNotice('Custom logo uploaded and applied across the website!');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleResetLogo = async () => {
    if (!adminToken) return;
    setLogoUploading(true);
    setDataError(null);
    try {
      const resp = await fetch('/api/admin/branding/logo', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await resp.json().catch(() => ({}))) as {
        branding?: SiteBranding;
        error?: string;
      };
      if (!resp.ok || !data.branding) {
        throw new Error(data.error || 'Could not reset logo.');
      }
      setBranding(data.branding);
      setOverview((prev) => (prev ? { ...prev, branding: data.branding! } : prev));
      showNotice('Logo reset to default ★ redstar★ mark.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Logo reset failed.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent, clear = false) => {
    e.preventDefault();
    if (!adminToken) return;
    setAnnouncementSaving(true);
    setDataError(null);
    try {
      const resp = await fetch('/api/admin/branding/announcement', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ announcement: clear ? '' : announcementDraft.trim() }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        branding?: SiteBranding;
        error?: string;
      };
      if (!resp.ok || !data.branding) {
        throw new Error(data.error || 'Could not update announcement.');
      }
      setBranding(data.branding);
      setAnnouncementDraft(data.branding.announcement || '');
      showNotice(clear ? 'Announcement cleared.' : 'Announcement updated for all visitors.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Announcement update failed.');
    } finally {
      setAnnouncementSaving(false);
    }
  };

  const handleExportStudentsCsv = () => {
    if (!overview || overview.users.length === 0) return;
    const headers = [
      'Name',
      'Email',
      'School',
      'Department',
      'Level',
      'Plan',
      'Status',
      'Recordings',
      'Transcripts',
      'Joined',
    ];
    const rows = overview.users.map((u) =>
      [
        u.name,
        u.email,
        u.school,
        u.department,
        u.level,
        PLAN_LABELS[u.plan] || u.plan,
        u.status,
        u.recordingsCount,
        u.transcriptsCount,
        new Date(u.createdAt).toISOString().slice(0, 10),
      ]
        .map(csvSafeCell)
        .join(','),
    );
    const csvContent = [headers.map(csvSafeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `redstar-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Students list exported as CSV.');
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.users.filter((u) => {
      if (studentFilter === 'active' && u.status !== 'active') return false;
      if (studentFilter === 'suspended' && u.status !== 'suspended') return false;
      if (
        (studentFilter === 'free' ||
          studentFilter === 'student' ||
          studentFilter === 'payg' ||
          studentFilter === 'pro') &&
        u.plan !== studentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.school.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        u.plan.toLowerCase().includes(q)
      );
    });
  }, [overview, searchQuery, studentFilter]);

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
                : 'Sign in with your administrator email and password to manage students, plans, branding, and recordings.'}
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
      <div className="max-w-[1220px] mx-auto space-y-7">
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
              Signed in as{' '}
              <span className="font-semibold text-[#0E0E10]">{overview?.adminEmail || email}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openCreateModal}
              className="cursor-pointer px-4 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              Add Student
            </button>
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

        {/* Plan & System Strip */}
        {stats && (
          <div className="bg-white rounded-2xl border border-neutral-200 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[#18181B]">
              <span>
                Active: <strong className="tabular-nums">{stats.activeStudents}</strong>
              </span>
              <span className={stats.suspendedStudents > 0 ? 'text-[#E10D19]' : ''}>
                Suspended: <strong className="tabular-nums">{stats.suspendedStudents}</strong>
              </span>
              <span>
                Free: <strong className="tabular-nums">{stats.planBreakdown.free}</strong>
              </span>
              <span>
                Student: <strong className="tabular-nums">{stats.planBreakdown.student}</strong>
              </span>
              <span>
                PAYG: <strong className="tabular-nums">{stats.planBreakdown.payg}</strong>
              </span>
              <span>
                Pro: <strong className="tabular-nums">{stats.planBreakdown.pro}</strong>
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
                Transcription:{' '}
                <strong className={stats.transcriptionConfigured ? 'text-[#0E0E10]' : 'text-[#E10D19]'}>
                  {stats.transcriptionConfigured ? 'Ready' : 'Key not set'}
                </strong>
              </span>
            </div>
          </div>
        )}

        {/* Main Tabbed Workspace */}
        <div className="bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-[0_6px_24px_rgba(12,12,14,0.04)]">
          <div className="p-4 sm:p-5 border-b border-neutral-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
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
                  setActiveTab('branding');
                  setConfirmDeleteId(null);
                }}
                className={`cursor-pointer px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                  activeTab === 'branding'
                    ? 'bg-[#E10D19] text-white'
                    : 'bg-neutral-100 text-[#52525B] hover:text-[#0E0E10]'
                }`}
              >
                <ImagePlus className="w-4 h-4" />
                Logo &amp; Branding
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

            {(activeTab === 'students' || activeTab === 'recordings') && (
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:flex-none sm:w-64">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${activeTab}...`}
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                  />
                </div>
                {activeTab === 'students' && (
                  <button
                    type="button"
                    onClick={handleExportStudentsCsv}
                    disabled={!overview || overview.users.length === 0}
                    className="cursor-pointer px-4 py-2 rounded-full bg-white border border-neutral-200 hover:border-[#0E0E10] disabled:opacity-50 text-xs font-bold text-[#0E0E10] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                )}
              </div>
            )}
          </div>

          {/* STUDENTS TAB */}
          {activeTab === 'students' && (
            <div>
              <div className="px-5 py-3 bg-[#FAFAFB] border-b border-neutral-200 flex flex-wrap items-center gap-2">
                {(
                  [
                    ['all', 'All'],
                    ['active', 'Active'],
                    ['suspended', 'Suspended'],
                    ['free', 'Free'],
                    ['student', 'Student'],
                    ['payg', 'Pay-as-you-go'],
                    ['pro', 'Pro'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStudentFilter(key)}
                    className={`cursor-pointer px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                      studentFilter === key
                        ? 'bg-[#0E0E10] text-white'
                        : 'bg-white border border-neutral-200 text-[#52525B] hover:text-[#0E0E10]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                {filteredUsers.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#52525B]">
                    {loadingData
                      ? 'Loading student accounts...'
                      : 'No student accounts match this view yet.'}
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#FAFAFB] text-xs uppercase tracking-wider text-[#52525B] border-b border-neutral-200">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Student</th>
                        <th className="px-5 py-3.5 font-semibold">School / Level</th>
                        <th className="px-5 py-3.5 font-semibold">Plan</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold">Activity</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredUsers.map((u) => {
                        const isSuspended = u.status === 'suspended';
                        return (
                          <tr
                            key={u.id}
                            className={`hover:bg-[#FAFAFB] ${isSuspended ? 'bg-[#FEF2F2]/40' : ''}`}
                          >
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
                            <td className="px-5 py-4 text-xs text-[#18181B]">
                              <div className="font-medium">{u.school || '—'}</div>
                              <div className="text-[#71717A]">
                                {[u.department, u.level].filter(Boolean).join(' · ') || '—'}
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <select
                                aria-label={`Change plan for ${u.name}`}
                                disabled={updatingUserId === u.id}
                                value={u.plan}
                                onChange={(e) =>
                                  handleQuickPatchUser(
                                    u.id,
                                    { plan: e.target.value as AdminPlanId },
                                    `Updated ${u.name} to ${PLAN_LABELS[e.target.value as AdminPlanId]}.`,
                                  )
                                }
                                className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#FAFAFB] border border-neutral-200 text-xs font-semibold text-[#0E0E10] focus:outline-none focus:border-[#E10D19]"
                              >
                                <option value="free">Free</option>
                                <option value="student">Student</option>
                                <option value="payg">Pay-as-you-go</option>
                                <option value="pro">Pro</option>
                              </select>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  isSuspended
                                    ? 'bg-[#FEF2F2] text-[#E10D19] border border-[#FECACA]'
                                    : 'bg-neutral-100 text-[#0E0E10]'
                                }`}
                              >
                                {isSuspended ? 'Suspended' : 'Active'}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-xs text-[#52525B] whitespace-nowrap">
                              <span className="tabular-nums font-semibold text-[#0E0E10]">
                                {u.recordingsCount}
                              </span>{' '}
                              rec ·{' '}
                              <span className="tabular-nums font-semibold text-[#0E0E10]">
                                {u.transcriptsCount}
                              </span>{' '}
                              tr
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
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(u)}
                                    className="cursor-pointer p-2 rounded-lg text-neutral-600 hover:text-[#0E0E10] hover:bg-neutral-100"
                                    title="Edit student"
                                    aria-label={`Edit ${u.name}`}
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={updatingUserId === u.id}
                                    onClick={() =>
                                      handleQuickPatchUser(
                                        u.id,
                                        { status: isSuspended ? 'active' : 'suspended' },
                                        isSuspended
                                          ? `${u.name} has been reactivated.`
                                          : `${u.name} has been suspended.`,
                                      )
                                    }
                                    className={`cursor-pointer p-2 rounded-lg ${
                                      isSuspended
                                        ? 'text-[#0E0E10] hover:bg-neutral-100'
                                        : 'text-neutral-600 hover:text-[#E10D19] hover:bg-[#FEF2F2]'
                                    }`}
                                    title={isSuspended ? 'Reactivate account' : 'Suspend account'}
                                    aria-label={
                                      isSuspended ? `Reactivate ${u.name}` : `Suspend ${u.name}`
                                    }
                                  >
                                    {isSuspended ? (
                                      <UserCheck className="w-4 h-4" />
                                    ) : (
                                      <Ban className="w-4 h-4" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(u.id)}
                                    className="cursor-pointer p-2 rounded-lg text-neutral-500 hover:text-[#E10D19] hover:bg-[#FEF2F2]"
                                    title="Delete student"
                                    aria-label={`Delete ${u.name}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* BRANDING & LOGO TAB */}
          {activeTab === 'branding' && (
            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Upload Logo Slot */}
              <div className="space-y-5">
                <div>
                  <h2 className="font-display font-extrabold text-[20px] text-[#0E0E10]">
                    Website Logo Upload
                  </h2>
                  <p className="text-sm text-[#52525B] mt-1">
                    Upload your custom PNG, JPG, WebP, or GIF logo (max 2 MB). It will appear
                    immediately in the navigation bar, footer, login page, and printable notes.
                  </p>
                </div>

                {/* Light & Dark Preview Boxes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-neutral-200 bg-white p-5 flex flex-col items-center justify-center gap-2 min-h-[110px]">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                      Light Header Preview
                    </span>
                    <RedstarMark variant="dark" size="md" />
                  </div>
                  <div className="rounded-2xl border border-[#0E0E10] bg-[#0E0E10] p-5 flex flex-col items-center justify-center gap-2 min-h-[110px]">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Dark Surface Preview
                    </span>
                    <RedstarMark variant="light" size="md" />
                  </div>
                </div>

                <label className="cursor-pointer flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 hover:border-[#E10D19] bg-[#FAFAFB] p-7 text-center transition-colors">
                  {logoUploading ? (
                    <Loader2 className="w-7 h-7 text-[#E10D19] animate-spin" />
                  ) : (
                    <ImagePlus className="w-7 h-7 text-[#E10D19]" />
                  )}
                  <span className="text-sm font-bold text-[#0E0E10]">
                    {logoUploading
                      ? 'Uploading logo...'
                      : branding.hasCustomLogo
                        ? 'Click to replace your logo'
                        : 'Click to upload your logo'}
                  </span>
                  <span className="text-xs text-[#71717A]">PNG, JPG, WebP, or GIF · Max 2 MB</span>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleLogoUpload}
                    disabled={logoUploading}
                    className="sr-only"
                  />
                </label>

                {branding.hasCustomLogo && (
                  <button
                    type="button"
                    onClick={handleResetLogo}
                    disabled={logoUploading}
                    className="cursor-pointer px-4 py-2.5 rounded-full border border-neutral-300 hover:border-[#0E0E10] text-xs font-bold text-[#18181B] inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to Default ★ redstar★ Wordmark
                  </button>
                )}
              </div>

              {/* Site-Wide Announcement Banner */}
              <div className="space-y-5 lg:border-l lg:border-neutral-200 lg:pl-8">
                <div>
                  <h2 className="font-display font-extrabold text-[20px] text-[#0E0E10] flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-[#E10D19]" />
                    Site-Wide Announcement
                  </h2>
                  <p className="text-sm text-[#52525B] mt-1">
                    Show a short notice bar at the top of the app for all students (for example,
                    exam season reminders or maintenance updates).
                  </p>
                </div>

                <form onSubmit={(e) => handleSaveAnnouncement(e, false)} className="space-y-3">
                  <textarea
                    rows={4}
                    maxLength={240}
                    value={announcementDraft}
                    onChange={(e) => setAnnouncementDraft(e.target.value)}
                    placeholder="e.g. Second semester exams start next week! Upgrade to Student Plan for watermark-free PDFs."
                    className="w-full p-4 rounded-2xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#0E0E10] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#71717A] tabular-nums">
                      {announcementDraft.length}/240 characters
                    </span>
                    <div className="flex items-center gap-2">
                      {branding.announcement && (
                        <button
                          type="button"
                          disabled={announcementSaving}
                          onClick={(e) => handleSaveAnnouncement(e, true)}
                          className="cursor-pointer px-4 py-2.5 rounded-full border border-neutral-300 hover:border-[#0E0E10] text-xs font-bold text-[#18181B]"
                        >
                          Clear Banner
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={announcementSaving}
                        className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        {announcementSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Save Announcement
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* RECORDINGS TAB */}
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
                            {r.course}{' '}
                            <span className="text-[#71717A] font-normal">· {r.recordedDate}</span>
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

          {/* BROWSER NOTES TAB */}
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

      {/* Create / Edit Student Modal */}
      {(editingUser || creatingStudent) && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeStudentModal}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-neutral-200 space-y-5 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display font-extrabold text-[22px] text-[#0E0E10]">
                  {creatingStudent ? 'Add New Student' : 'Edit Student Account'}
                </h2>
                <p className="text-xs text-[#52525B] mt-0.5">
                  {creatingStudent
                    ? 'Manually register a student account into the platform.'
                    : 'Update profile details, subscription plan, account status, or reset password.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeStudentModal}
                className="cursor-pointer p-1.5 rounded-lg text-neutral-500 hover:text-[#0E0E10] hover:bg-neutral-100"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
              >
                <AlertCircle className="w-4 h-4 text-[#E10D19] shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveStudentModal} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">Full Name</label>
                  <input
                    type="text"
                    required
                    value={modalName}
                    onChange={(e) => setModalName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">Email</label>
                  <input
                    type="email"
                    required
                    value={modalEmail}
                    onChange={(e) => setModalEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">School</label>
                  <input
                    type="text"
                    value={modalSchool}
                    onChange={(e) => setModalSchool(e.target.value)}
                    placeholder="e.g. UNILAG"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">Department</label>
                  <input
                    type="text"
                    value={modalDepartment}
                    onChange={(e) => setModalDepartment(e.target.value)}
                    placeholder="e.g. Computer Science"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">Level</label>
                  <select
                    value={modalLevel}
                    onChange={(e) => setModalLevel(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  >
                    <option>100 Level</option>
                    <option>200 Level</option>
                    <option>300 Level</option>
                    <option>400 Level</option>
                    <option>500 Level</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">Plan</label>
                  <select
                    value={modalPlan}
                    onChange={(e) => setModalPlan(e.target.value as AdminPlanId)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  >
                    <option value="free">Free</option>
                    <option value="student">Student</option>
                    <option value="payg">Pay-as-you-go</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
                {!creatingStudent && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#18181B]">Account Status</label>
                    <select
                      value={modalStatus}
                      onChange={(e) => setModalStatus(e.target.value as AdminUserStatus)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                )}
              </div>

              {!creatingStudent && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#18181B]">Average Grade</label>
                  <select
                    value={modalGrade}
                    onChange={(e) => setModalGrade(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                  >
                    {['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F'].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#18181B]">
                  {creatingStudent ? 'Temporary Password (min 8 chars)' : 'Reset Password (leave blank to keep current)'}
                </label>
                <input
                  type="password"
                  required={creatingStudent}
                  value={modalPassword}
                  onChange={(e) => setModalPassword(e.target.value)}
                  placeholder={creatingStudent ? 'Min 8 characters' : 'Optional new password'}
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none focus:border-[#E10D19]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeStudentModal}
                  className="cursor-pointer px-5 py-2.5 rounded-full border border-neutral-200 text-sm font-semibold text-[#18181B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-1.5"
                >
                  {modalSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {creatingStudent ? 'Create Student' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
