import { useMemo, useState } from 'react';
import { Clock, CreditCard, Download, FileText, FolderOpen, LogOut, Plus } from 'lucide-react';
import { COURSE_FOLDERS, type LectureNote, type StudentProfile } from '../lib/redstarTypes';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface StudentDashboardPageProps {
  profile: StudentProfile;
  notes: LectureNote[];
  onRecordNew: () => void;
  onOpenNote: (note: LectureNote) => void;
  onDownloadPdf: (note: LectureNote) => void;
  onUpgradePlan: () => void;
  onLogout: () => void;
}

export function StudentDashboardPage({
  profile,
  notes,
  onRecordNew,
  onOpenNote,
  onDownloadPdf,
  onUpgradePlan,
  onLogout,
}: StudentDashboardPageProps) {
  const [activeFolder, setActiveFolder] = useState<string | null>(null);

  const firstName = profile.fullName.trim().split(/\s+/)[0] || 'Student';
  const totalMinutes = useMemo(
    () => notes.reduce((sum, n) => sum + (n.durationMinutes || 0), 0),
    [notes],
  );

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of COURSE_FOLDERS) map[f] = 0;
    for (const n of notes) {
      map[n.courseCode] = (map[n.courseCode] || 0) + 1;
    }
    return map;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    if (!activeFolder) return notes;
    return notes.filter((n) => n.courseCode === activeFolder);
  }, [notes, activeFolder]);

  return (
    <div className="bg-[#FAFAFB] min-h-[calc(100vh-140px)] py-8 md:py-12 px-5 md:px-10">
      <div className="max-w-[1180px] mx-auto space-y-9">
        {/* Top Greeting Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-[30px] sm:text-[36px] tracking-[-0.03em] text-[#0E0E10]">
              Welcome, {firstName}
            </h1>
            <p className="text-[14px] text-[#52525B] mt-1">
              {[
                profile.username ? `@${profile.username}` : null,
                profile.school || null,
                profile.department || null,
                profile.level || null,
              ]
                .filter(Boolean)
                .join(' · ') || profile.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="dashboard" />
            <button
              type="button"
              onClick={onRecordNew}
              className="cursor-pointer px-6 py-3 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-bold text-[14px] inline-flex items-center gap-2 shadow-[0_8px_20px_rgba(225,13,25,0.24)] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4.5 h-4.5" strokeWidth={2.8} />
              Record New Lecture
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer px-5 py-3 rounded-full bg-white border border-neutral-300 hover:border-[#0E0E10] text-[#0E0E10] font-bold text-[14px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        {/* 3 Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 flex items-center gap-4 shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
            <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[13px] font-medium text-[#52525B]">Notes Created</p>
              <p className="font-display font-extrabold text-[30px] leading-tight text-[#0E0E10] tabular-nums">
                {notes.length}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 flex items-center gap-4 shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
            <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[13px] font-medium text-[#52525B]">Minutes Recorded</p>
              <p className="font-display font-extrabold text-[30px] leading-tight text-[#0E0E10] tabular-nums">
                {totalMinutes}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 flex items-center justify-between gap-3 shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#0E0E10] text-white flex items-center justify-center shrink-0">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[13px] font-medium text-[#52525B]">Plan</p>
                <p className="font-display font-extrabold text-[22px] leading-tight text-[#0E0E10]">
                  Plan: {profile.plan}
                </p>
              </div>
            </div>
            {profile.plan === 'Free' && (
              <button
                type="button"
                onClick={onUpgradePlan}
                className="cursor-pointer text-xs font-bold text-[#E10D19] hover:underline whitespace-nowrap"
              >
                Upgrade
              </button>
            )}
          </div>
        </div>

        {/* My Course Folders */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-[20px] text-[#0E0E10]">
              My Course Folders
            </h2>
            {activeFolder && (
              <button
                type="button"
                onClick={() => setActiveFolder(null)}
                className="cursor-pointer text-sm font-semibold text-[#E10D19] hover:underline"
              >
                Show All Courses
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {COURSE_FOLDERS.map((code) => {
              const selected = activeFolder === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setActiveFolder(selected ? null : code)}
                  className={`cursor-pointer text-left p-5 rounded-2xl border transition-all flex items-center gap-3.5 ${
                    selected
                      ? 'bg-[#0E0E10] border-[#0E0E10] text-white shadow-[0_10px_24px_rgba(12,12,14,0.16)]'
                      : 'bg-white border-neutral-200 hover:border-[#E10D19] text-[#0E0E10]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      selected ? 'bg-[#E10D19] text-white' : 'bg-[#FEF2F2] text-[#E10D19]'
                    }`}
                  >
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-[16px] truncate">{code}</p>
                    <p className={`text-xs mt-0.5 tabular-nums ${selected ? 'text-neutral-300' : 'text-[#52525B]'}`}>
                      {folderCounts[code] || 0} {folderCounts[code] === 1 ? 'note' : 'notes'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Notes List */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-[20px] text-[#0E0E10]">
              {activeFolder ? `${activeFolder} Notes` : 'Recent Notes'}
            </h2>
            <span className="text-sm text-[#52525B] tabular-nums">{filteredNotes.length} saved</span>
          </div>

          {filteredNotes.length === 0 ? (
            <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center space-y-3">
              <p className="text-sm text-[#52525B]">No notes in this folder yet.</p>
              <button
                type="button"
                onClick={onRecordNew}
                className="cursor-pointer px-5 py-2.5 rounded-full bg-[#E10D19] text-white text-sm font-bold"
              >
                + Record New Lecture
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotes.map((note) => (
                <div
                  key={note.id}
                  className="bg-white rounded-2xl border border-neutral-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-neutral-300 transition-colors shadow-[0_2px_10px_rgba(12,12,14,0.02)]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenNote(note)}
                    className="cursor-pointer text-left min-w-0 flex-1 space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                      <span className="font-bold text-[#E10D19]">{note.courseCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{note.date}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{note.durationMinutes} min</span>
                    </div>
                    <h3 className="font-display font-bold text-[16px] text-[#0E0E10] truncate hover:text-[#E10D19] transition-colors">
                      {note.title}
                    </h3>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenNote(note)}
                      className="cursor-pointer px-4 py-2 rounded-full border border-neutral-200 hover:border-[#111113] text-xs font-semibold text-[#18181B] whitespace-nowrap"
                    >
                      Open Notes
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(note)}
                      className="cursor-pointer px-4 py-2 rounded-full bg-[#0E0E10] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
