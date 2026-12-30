import { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Home,
  Loader2,
  LogOut,
  Menu,
  Mic,
  Settings,
  User,
  X,
} from 'lucide-react';
import { AudioPlayerBar } from '../components/AudioPlayerBar';
import { LectureRecorderModal } from '../components/LectureRecorderModal';
import { RedstarLogo } from '../components/RedstarLogo';
import { api } from '../lib/api';
import type {
  DashboardStats,
  DashboardTab,
  PublicUser,
  RecordingItem,
  TranscriptItem,
} from '../lib/types';
import { DashboardOverview } from './DashboardOverview';
import { RecordingsView } from './RecordingsView';
import { SettingsView } from './SettingsView';
import { TranscriptsView } from './TranscriptsView';

interface DashboardShellProps {
  user: PublicUser;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
}

const SIDEBAR_ITEMS: Array<{ id: DashboardTab; label: string; Icon: typeof Home }> = [
  { id: 'dashboard', label: 'Dashboard', Icon: Home },
  { id: 'recordings', label: 'My Recordings', Icon: Mic },
  { id: 'transcripts', label: 'Transcripts', Icon: FileText },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function DashboardShell({ user, onUserUpdated, onLogout }: DashboardShellProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [stats, setStats] = useState<DashboardStats>({
    recordings: 0,
    transcripts: 0,
    studyProgress: 0,
    averageGrade: user.averageGrade,
    totalDurationSeconds: 0,
    maxHours: user.maxHours,
    plan: user.plan,
  });
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [playingRecording, setPlayingRecording] = useState<RecordingItem | null>(null);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [recorderTab, setRecorderTab] = useState<'record' | 'upload'>('record');
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [targetTranscriptRecId, setTargetTranscriptRecId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [dash, recRes, trRes] = await Promise.all([
        api.getDashboard(),
        api.getRecordings(),
        api.getTranscripts(),
      ]);
      setStats(dash.stats);
      setRecordings(recRes.recordings);
      setTranscripts(trRes.transcripts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleOpenRecorder = (tab: 'record' | 'upload') => {
    setRecorderTab(tab);
    setRecorderOpen(true);
  };

  const handleTranscribe = async (rec: RecordingItem) => {
    setError(null);
    setTranscribingId(rec.id);
    try {
      await api.transcribeRecording(rec.id);
      await loadAll();
      showNotice(`Transcribed "${rec.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed.');
      await loadAll();
    } finally {
      setTranscribingId(null);
    }
  };

  const handleRecordingSaved = async (rec: RecordingItem, shouldTranscribe: boolean) => {
    await loadAll();
    showNotice(`Saved "${rec.title}".`);
    if (shouldTranscribe) {
      await handleTranscribe(rec);
    }
  };

  const handleDownload = async (rec: RecordingItem) => {
    setError(null);
    try {
      await api.downloadAudio(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleToggleStudied = async (rec: RecordingItem) => {
    try {
      await api.updateRecording(rec.id, { studied: !rec.studied });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update study status.');
    }
  };

  const handleRename = async (rec: RecordingItem, newTitle: string) => {
    try {
      await api.updateRecording(rec.id, { title: newTitle });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rename recording.');
    }
  };

  const handleDelete = async (rec: RecordingItem) => {
    try {
      if (playingRecording?.id === rec.id) setPlayingRecording(null);
      await api.deleteRecording(rec.id);
      await loadAll();
      showNotice(`Deleted "${rec.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete recording.');
    }
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    try {
      await api.seedSamples();
      await loadAll();
      showNotice('Sample lectures loaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sample lectures.');
    } finally {
      setSeeding(false);
    }
  };

  const firstName = user.name.trim().split(/\s+/)[0] || 'Student';

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    if (tab !== 'transcripts') setTargetTranscriptRecId(null);
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#111114] text-white">
      <div className="px-6 py-7 flex items-center justify-between">
        <RedstarLogo variant="light" size="md" />
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden cursor-pointer p-1.5 rounded-lg text-neutral-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 px-0 mt-1" aria-label="Dashboard navigation">
        {SIDEBAR_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectTab(id)}
              className={`cursor-pointer w-full flex items-center gap-3.5 px-6 py-3.5 text-[15px] font-semibold transition-colors text-left ${
                isActive
                  ? 'bg-[#E10D19] text-white'
                  : 'text-neutral-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onLogout}
          className="cursor-pointer w-full flex items-center gap-3.5 px-6 py-3.5 text-[15px] font-semibold text-neutral-300 hover:text-white hover:bg-white/5 transition-colors text-left"
        >
          <LogOut className="w-5 h-5 shrink-0" />
          <span>Log Out</span>
        </button>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F6F7] flex">
      {/* Desktop black sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-[240px] h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/45"
            aria-label="Close navigation backdrop"
          />
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean top greeting bar matching reference */}
        <header className="h-[68px] bg-white border-b border-neutral-200/80 px-5 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="cursor-pointer p-2 rounded-lg text-[#111113] hover:bg-neutral-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <RedstarLogo variant="dark" size="sm" />
          </div>

          <div className="hidden lg:block" />

          <button
            type="button"
            onClick={() => selectTab('settings')}
            className="cursor-pointer flex items-center gap-2.5 text-[14px] font-semibold text-[#18181B] hover:text-[#E10D19] transition-colors"
          >
            <span className="w-8 h-8 rounded-full bg-neutral-200 border border-neutral-300 flex items-center justify-center text-[#27272A]">
              <User className="w-4 h-4" />
            </span>
            <span>Hello, {firstName}</span>
          </button>
        </header>

        {/* Main Viewport */}
        <main className={`flex-1 max-w-[1120px] w-full mx-auto px-5 sm:px-8 py-8 ${playingRecording ? 'pb-28' : 'pb-12'}`}>
          {error && (
            <div
              role="alert"
              className="mb-6 px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm font-medium text-[#B91C1C] flex items-center justify-between gap-4"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="cursor-pointer text-[#B91C1C] hover:opacity-75"
                aria-label="Dismiss error"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {notice && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-[#0E0E10] text-white text-sm font-medium flex items-center justify-between gap-4">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="cursor-pointer text-neutral-300 hover:text-white"
                aria-label="Dismiss message"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#52525B]">
              <Loader2 className="w-7 h-7 animate-spin text-[#E10D19]" />
              <p className="text-sm font-medium">Loading your dashboard...</p>
            </div>
          ) : activeTab === 'dashboard' ? (
            <DashboardOverview
              stats={stats}
              recentRecordings={recordings.slice(0, 5)}
              onPlay={setPlayingRecording}
              onDownload={handleDownload}
              onViewAll={() => selectTab('recordings')}
              onOpenRecorder={handleOpenRecorder}
              onSeedSamples={handleSeedSamples}
              seeding={seeding}
            />
          ) : activeTab === 'recordings' ? (
            <RecordingsView
              recordings={recordings}
              transcribingId={transcribingId}
              onPlay={setPlayingRecording}
              onDownload={handleDownload}
              onTranscribe={handleTranscribe}
              onOpenTranscript={(recId) => {
                setTargetTranscriptRecId(recId);
                setActiveTab('transcripts');
              }}
              onToggleStudied={handleToggleStudied}
              onRename={handleRename}
              onDelete={handleDelete}
              onOpenRecorder={handleOpenRecorder}
            />
          ) : activeTab === 'transcripts' ? (
            <TranscriptsView
              transcripts={transcripts}
              initialRecordingId={targetTranscriptRecId}
              onUpdated={(updated) => {
                setTranscripts((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
              }}
              onError={setError}
            />
          ) : (
            <SettingsView
              user={user}
              stats={stats}
              onUserUpdated={(updated) => {
                onUserUpdated(updated);
                loadAll();
              }}
              onError={setError}
            />
          )}
        </main>
      </div>

      <LectureRecorderModal
        open={recorderOpen}
        initialTab={recorderTab}
        onClose={() => setRecorderOpen(false)}
        onSaved={handleRecordingSaved}
      />

      <AudioPlayerBar
        recording={playingRecording}
        onClose={() => setPlayingRecording(null)}
        onDownload={handleDownload}
      />
    </div>
  );
}
