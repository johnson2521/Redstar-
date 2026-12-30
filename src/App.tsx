import { useEffect, useState } from 'react';
import { AnnouncementBanner, BrandHeader, SiteFooter } from './components/Brand';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BrandingProvider } from './lib/BrandingContext';
import { DEFAULT_STUDENT_PROFILE, INITIAL_NOTES } from './lib/mockNotes';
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

const NOTES_KEY = 'redstar_notes_v1';
const PROFILE_KEY = 'redstar_profile_v1';

function loadNotes(): LectureNote[] {
  try {
    const raw = window.localStorage.getItem(NOTES_KEY);
    if (!raw) return INITIAL_NOTES;
    const parsed = JSON.parse(raw) as LectureNote[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_NOTES;
  } catch {
    return INITIAL_NOTES;
  }
}

function loadProfile(): StudentProfile | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StudentProfile;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin') {
      return 'admin';
    }
    return 'home';
  });
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [profile, setProfile] = useState<StudentProfile | null>(() => loadProfile());
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionTier>(
    () => loadProfile()?.plan || 'Free',
  );
  const [notes, setNotes] = useState<LectureNote[]>(() => loadNotes());
  const [activeNoteId, setActiveNoteId] = useState<string>(INITIAL_NOTES[0]!.id);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // ignore storage quota errors
    }
  }, [notes]);

  useEffect(() => {
    try {
      if (profile) {
        window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      } else {
        window.localStorage.removeItem(PROFILE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [profile]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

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
    if (nextRoute === 'auth') {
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
    if (profile) {
      handleNavigate('dashboard');
    } else {
      setAuthMode('signup');
      setRoute('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectPlan = (plan: SubscriptionTier) => {
    setSelectedPlan(plan);
    if (profile) {
      setProfile({ ...profile, plan });
      showToast(`Switched to ${plan} plan.`);
      handleNavigate('dashboard');
    } else {
      setAuthMode('signup');
      setRoute('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAuthenticated = (nextProfile: StudentProfile) => {
    setProfile(nextProfile);
    setSelectedPlan(nextProfile.plan);
    setRoute('dashboard');
    window.scrollTo({ top: 0 });
  };

  const handleLogout = () => {
    setProfile(null);
    setRoute('home');
    window.scrollTo({ top: 0 });
  };

  const handleOpenNote = (note: LectureNote) => {
    setActiveNoteId(note.id);
    setRoute('note');
    window.scrollTo({ top: 0 });
  };

  const handleDownloadPdfFromList = (note: LectureNote) => {
    setActiveNoteId(note.id);
    setRoute('note');
    window.setTimeout(() => {
      window.print();
    }, 220);
  };

  const handleNoteConverted = (newNote: LectureNote) => {
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
    setRoute('note');
    showToast('Converted lecture to clean notes!');
    window.scrollTo({ top: 0 });
  };

  const handleSaveNote = (updated: LectureNote) => {
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    showToast('Note changes saved.');
  };

  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0] ?? INITIAL_NOTES[0]!;
  const activeProfile = profile ?? DEFAULT_STUDENT_PROFILE;

  return (
    <BrandingProvider>
      <div className="min-h-screen flex flex-col bg-white">
        <OfflineIndicator />
        <AnnouncementBanner />
        <BrandHeader
          activeRoute={route}
          isSignedIn={Boolean(profile)}
          onNavigate={handleNavigate}
          onStartFree={handleStartFree}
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

        {route === 'auth' && (
          <LoginSignupPage
            key={authMode}
            initialMode={authMode}
            selectedPlan={selectedPlan}
            onAuthenticated={handleAuthenticated}
            onBackHome={() => handleNavigate('home')}
          />
        )}

        {route === 'dashboard' && (
          <StudentDashboardPage
            profile={activeProfile}
            notes={notes}
            onRecordNew={() => handleNavigate('record')}
            onOpenNote={handleOpenNote}
            onDownloadPdf={handleDownloadPdfFromList}
            onUpgradePlan={() => handleNavigate('pricing')}
            onLogout={handleLogout}
          />
        )}

        {route === 'record' && (
          <RecordLecturePage
            onBack={() => handleNavigate(profile ? 'dashboard' : 'home')}
            onConverted={handleNoteConverted}
          />
        )}

        {route === 'note' && (
          <NoteDetailPage
            key={activeNote.id}
            note={activeNote}
            plan={activeProfile.plan}
            onBack={() => handleNavigate('dashboard')}
            onSave={handleSaveNote}
          />
        )}

        {route === 'admin' && (
          <AdminPage
            localNotes={notes}
            onOpenNote={handleOpenNote}
            onBackHome={() => handleNavigate('home')}
          />
        )}
      </main>

        <SiteFooter onNavigate={handleNavigate} />
      </div>
    </BrandingProvider>
  );
}
