import { useCallback, useEffect, useState } from 'react';
import { AnnouncementBanner, BrandHeader, SiteFooter } from './components/Brand';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BrandingProvider } from './lib/BrandingContext';
import type {
  AppRoute,
  LectureNote,
  StudentProfile,
  SubscriptionTier,
} from './lib/redstarTypes';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { LoginSignupPage } from './pages/LoginSignupPage';
import { NoteDetailPage } from './pages/NoteDetailPage';
import { PricingNairaPage } from './pages/PricingNairaPage';
import { RecordLecturePage } from './pages/RecordLecturePage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';

const PROTECTED_ROUTES = new Set<AppRoute>(['dashboard', 'record', 'note']);

function tierToPlanId(tier: SubscriptionTier): 'free' | 'student' | 'payg' {
  if (tier === 'Student') return 'student';
  if (tier === 'Pay-as-you-go') return 'payg';
  return 'free';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin') {
      return 'admin';
    }
    return 'home';
  });
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Strict real authentication: keep token and profile in memory only (no localStorage account fallback)
  const [studentToken, setStudentToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionTier>('Free');
  const [notes, setNotes] = useState<LectureNote[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isAuthenticated = Boolean(studentToken && profile);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  const clearSessionState = useCallback((notice?: string) => {
    setStudentToken(null);
    setProfile(null);
    setNotes([]);
    setActiveNoteId(null);
    setSelectedPlan('Free');
    if (notice) {
      setAuthNotice(notice);
    }
  }, []);

  // Remove any legacy browser-stored profile/notes from earlier prototype versions
  useEffect(() => {
    try {
      window.localStorage.removeItem('redstar_profile_v1');
      window.localStorage.removeItem('redstar_notes_v1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadUserNotes = useCallback(
    async (token: string) => {
      try {
        const resp = await fetch('/api/notes', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.status === 401 || resp.status === 403) {
          const errData = (await resp.json().catch(() => ({}))) as { error?: string };
          clearSessionState(errData.error || 'Your session ended. Please sign in again.');
          setAuthMode('login');
          setRoute('auth');
          return;
        }
        if (!resp.ok) return;
        const data = (await resp.json()) as { notes?: LectureNote[] };
        if (Array.isArray(data.notes)) {
          setNotes(data.notes);
          setActiveNoteId((prev) =>
            prev && data.notes!.some((n) => n.id === prev) ? prev : data.notes![0]?.id ?? null,
          );
        }
      } catch {
        // leave current notes list unchanged on transient network error
      }
    },
    [clearSessionState],
  );

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.replace(/\/+$/, '') === '/admin') {
        setRoute('admin');
      } else {
        setRoute((curr) => (curr === 'admin' ? 'home' : curr));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = (nextRoute: AppRoute, sectionId?: string) => {
    if (PROTECTED_ROUTES.has(nextRoute) && !isAuthenticated) {
      setAuthNotice('Please sign in to access your student account.');
      setAuthMode('login');
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
      setRoute('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextRoute === 'auth') {
      setAuthNotice(null);
      setAuthMode('login');
    }
    if (typeof window !== 'undefined') {
      const targetPath = nextRoute === 'admin' ? '/admin' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
    setRoute(nextRoute);
    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartFree = () => {
    setSelectedPlan('Free');
    if (isAuthenticated) {
      handleNavigate('dashboard');
    } else {
      setAuthNotice(null);
      setAuthMode('signup');
      setRoute('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectPlan = async (plan: SubscriptionTier) => {
    setSelectedPlan(plan);
    if (isAuthenticated && studentToken && profile) {
      try {
        const resp = await fetch('/api/subscription', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${studentToken}`,
          },
          body: JSON.stringify({ plan: tierToPlanId(plan) }),
        });
        if (resp.status === 401 || resp.status === 403) {
          const errData = (await resp.json().catch(() => ({}))) as { error?: string };
          clearSessionState(errData.error || 'Please sign in again.');
          setAuthMode('login');
          setRoute('auth');
          return;
        }
        if (!resp.ok) {
          const errData = (await resp.json().catch(() => ({}))) as { error?: string };
          showToast(errData.error || 'Could not update your plan.');
          return;
        }
        setProfile({ ...profile, plan });
        showToast(`Switched to ${plan} plan.`);
        handleNavigate('dashboard');
      } catch {
        showToast('Could not reach the server to switch plan.');
      }
    } else {
      setAuthNotice(null);
      setAuthMode('signup');
      setRoute('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAuthenticated = async (nextProfile: StudentProfile, authToken: string) => {
    setAuthNotice(null);
    setStudentToken(authToken);
    setProfile(nextProfile);
    setSelectedPlan(nextProfile.plan);
    setNotes([]);
    setActiveNoteId(null);
    setRoute('dashboard');
    window.scrollTo({ top: 0 });
    await loadUserNotes(authToken);
  };

  const handleLogout = async () => {
    const token = studentToken;
    clearSessionState('You have been logged out safely.');
    setAuthMode('login');
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute('auth');
    window.scrollTo({ top: 0 });

    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  };

  const handleOpenNote = (note: LectureNote) => {
    if (!isAuthenticated) {
      setAuthNotice('Please sign in to view your saved notes.');
      setAuthMode('login');
      setRoute('auth');
      return;
    }
    setActiveNoteId(note.id);
    setRoute('note');
    window.scrollTo({ top: 0 });
  };

  const handleDownloadPdfFromList = (note: LectureNote) => {
    handleOpenNote(note);
    window.setTimeout(() => {
      window.print();
    }, 220);
  };

  const handleNoteConverted = async (newNote: LectureNote) => {
    if (!studentToken) {
      setAuthNotice('Please sign in to save your converted notes.');
      setAuthMode('login');
      setRoute('auth');
      return;
    }

    try {
      const resp = await fetch('/api/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify(newNote),
      });
      if (resp.status === 401 || resp.status === 403) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        clearSessionState(errData.error || 'Please sign in again.');
        setAuthMode('login');
        setRoute('auth');
        return;
      }
      const data = (await resp.json().catch(() => ({}))) as { note?: LectureNote; error?: string };
      if (!resp.ok || !data.note) {
        showToast(data.error || 'Could not save your note to your account.');
        return;
      }
      setNotes((prev) => [data.note!, ...prev]);
      setActiveNoteId(data.note.id);
      setRoute('note');
      showToast('Converted and saved to your account!');
      window.scrollTo({ top: 0 });
    } catch {
      showToast('Network error while saving your note. Please try again.');
    }
  };

  const handleSaveNote = async (updated: LectureNote) => {
    if (!studentToken) return;
    try {
      const resp = await fetch(`/api/notes/${encodeURIComponent(updated.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify(updated),
      });
      if (resp.status === 401 || resp.status === 403) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        clearSessionState(errData.error || 'Please sign in again.');
        setAuthMode('login');
        setRoute('auth');
        return;
      }
      const data = (await resp.json().catch(() => ({}))) as { note?: LectureNote; error?: string };
      if (!resp.ok || !data.note) {
        showToast(data.error || 'Could not save note changes.');
        return;
      }
      setNotes((prev) => prev.map((n) => (n.id === data.note!.id ? data.note! : n)));
      showToast('Note changes saved.');
    } catch {
      showToast('Could not reach the server to save changes.');
    }
  };

  const activeNote =
    activeNoteId ? notes.find((n) => n.id === activeNoteId) ?? null : notes[0] ?? null;

  return (
    <BrandingProvider>
      <div className="min-h-screen flex flex-col bg-white">
        <OfflineIndicator />
        <AnnouncementBanner />
        <BrandHeader
          activeRoute={route}
          isSignedIn={isAuthenticated}
          onNavigate={handleNavigate}
          onStartFree={handleStartFree}
          onLogout={handleLogout}
        />

        {toast && (
          <div className="no-print fixed bottom-6 right-6 z-50 px-5 py-3 rounded-full bg-[#0E0E10] text-white text-sm font-semibold shadow-xl">
            {toast}
          </div>
        )}

        <main className="flex-1">
          {route === 'home' && <HomePage onNavigate={handleNavigate} />}

          {route === 'pricing' && (
            <PricingNairaPage currentPlan={profile?.plan} onSelectPlan={handleSelectPlan} />
          )}

          {(route === 'auth' || (PROTECTED_ROUTES.has(route) && !isAuthenticated)) && (
            <LoginSignupPage
              key={`${authMode}-${authNotice || ''}`}
              initialMode={route === 'auth' ? authMode : 'login'}
              selectedPlan={selectedPlan}
              notice={
                authNotice ||
                (PROTECTED_ROUTES.has(route) && !isAuthenticated
                  ? 'Please sign in to access your student account.'
                  : null)
              }
              onAuthenticated={handleAuthenticated}
              onBackHome={() => handleNavigate('home')}
            />
          )}

          {route === 'dashboard' && isAuthenticated && profile && (
            <StudentDashboardPage
              profile={profile}
              notes={notes}
              onRecordNew={() => handleNavigate('record')}
              onOpenNote={handleOpenNote}
              onDownloadPdf={handleDownloadPdfFromList}
              onUpgradePlan={() => handleNavigate('pricing')}
              onLogout={handleLogout}
            />
          )}

          {route === 'record' && isAuthenticated && (
            <RecordLecturePage
              onBack={() => handleNavigate('dashboard')}
              onConverted={handleNoteConverted}
            />
          )}

          {route === 'note' && isAuthenticated && profile && (
            activeNote ? (
              <NoteDetailPage
                key={activeNote.id}
                note={activeNote}
                plan={profile.plan}
                onBack={() => handleNavigate('dashboard')}
                onSave={handleSaveNote}
              />
            ) : (
              <div className="max-w-lg mx-auto py-20 px-5 text-center space-y-4">
                <h2 className="font-display font-extrabold text-2xl text-[#0E0E10]">
                  No note selected
                </h2>
                <p className="text-sm text-[#52525B]">
                  Record a lecture or select one of your saved notes from your dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate('dashboard')}
                  className="cursor-pointer px-6 py-3 rounded-full bg-[#E10D19] text-white font-bold text-sm"
                >
                  Back to Dashboard
                </button>
              </div>
            )
          )}

          {route === 'admin' && <AdminPage onBackHome={() => handleNavigate('home')} />}
        </main>

        <SiteFooter onNavigate={handleNavigate} />
      </div>
    </BrandingProvider>
  );
}
