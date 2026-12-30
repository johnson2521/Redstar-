import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Mic,
  Pencil,
  Play,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatDuration } from '../lib/api';
import type { RecordingItem } from '../lib/types';

interface RecordingsViewProps {
  recordings: RecordingItem[];
  transcribingId: string | null;
  onPlay: (recording: RecordingItem) => void;
  onDownload: (recording: RecordingItem) => void;
  onTranscribe: (recording: RecordingItem) => void;
  onOpenTranscript: (recordingId: string) => void;
  onToggleStudied: (recording: RecordingItem) => void;
  onRename: (recording: RecordingItem, newTitle: string) => Promise<void>;
  onDelete: (recording: RecordingItem) => void;
  onOpenRecorder: (tab: 'record' | 'upload') => void;
}

export function RecordingsView({
  recordings,
  transcribingId,
  onPlay,
  onDownload,
  onTranscribe,
  onOpenTranscript,
  onToggleStudied,
  onRename,
  onDelete,
  onOpenRecorder,
}: RecordingsViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'transcribed' | 'pending'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recordings.filter((r) => {
      if (filter === 'transcribed' && r.status !== 'transcribed') return false;
      if (filter === 'pending' && r.status === 'transcribed') return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.recordedDate.toLowerCase().includes(q)
      );
    });
  }, [recordings, query, filter]);

  const commitRename = async (rec: RecordingItem) => {
    if (!editingTitle.trim()) return;
    await onRename(rec, editingTitle.trim());
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[28px] sm:text-[32px] tracking-[-0.03em] text-[#0E0E10]">
            My Recordings
          </h1>
          <p className="text-[15px] text-[#52525B] mt-1">
            Manage your captured lectures, generate transcripts, and review audio anytime.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenRecorder('upload')}
            className="cursor-pointer px-4 py-2 rounded-full bg-white border border-neutral-200 hover:border-[#111113] text-[13px] font-semibold text-[#18181B] flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[#E10D19]" />
            Upload Audio
          </button>
          <button
            type="button"
            onClick={() => onOpenRecorder('record')}
            className="cursor-pointer px-5 py-2 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-[13px] font-bold flex items-center gap-2 whitespace-nowrap"
          >
            <Mic className="w-4 h-4" />
            Record Lecture
          </button>
        </div>
      </div>

      {/* Search + segmented filter bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search recordings by title, course, or date..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 shrink-0">
          {(['all', 'transcribed', 'pending'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`cursor-pointer px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                filter === tab ? 'bg-white text-[#0E0E10] shadow-sm' : 'text-neutral-600 hover:text-[#0E0E10]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200/80 p-10 text-center">
          <p className="text-sm font-medium text-[#52525B]">
            {recordings.length === 0
              ? 'No recordings yet. Click Record Lecture or Upload Audio to get started.'
              : 'No recordings match your search.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => {
            const isTranscribing = transcribingId === rec.id || rec.status === 'processing';
            const isEditing = editingId === rec.id;

            return (
              <div
                key={rec.id}
                className="bg-white rounded-2xl border border-neutral-200/80 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_2px_10px_rgba(12,12,14,0.025)]"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onPlay(rec)}
                    className="cursor-pointer w-10 h-10 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white flex items-center justify-center shrink-0 transition-colors"
                    aria-label={`Play ${rec.title}`}
                  >
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </button>

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(rec);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="flex-1 px-2.5 py-1 rounded-lg border border-[#E10D19] text-sm font-semibold focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(rec)}
                          className="cursor-pointer p-1.5 rounded-lg bg-[#E10D19] text-white"
                          aria-label="Save title"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="cursor-pointer p-1.5 rounded-lg bg-neutral-100 text-neutral-600"
                          aria-label="Cancel rename"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <h3 className="font-display font-bold text-[16px] text-[#0E0E10] truncate">{rec.title}</h3>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#52525B] mt-0.5">
                      <span>{rec.course}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.recordedDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDuration(rec.durationSeconds)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={rec.status === 'transcribed' ? 'font-semibold text-[#0E0E10]' : rec.status === 'failed' ? 'font-semibold text-[#E10D19]' : ''}>
                        {rec.status === 'transcribed'
                          ? 'Transcribed'
                          : isTranscribing
                            ? 'Transcribing...'
                            : rec.status === 'failed'
                              ? 'Transcription failed'
                              : 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rec.hasTranscript ? (
                    <button
                      type="button"
                      onClick={() => onOpenTranscript(rec.id)}
                      className="cursor-pointer px-3.5 py-2 rounded-xl border border-neutral-200 hover:border-[#111113] text-xs font-semibold text-[#18181B] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#E10D19]" />
                      Transcript
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTranscribe(rec)}
                      disabled={isTranscribing}
                      className="cursor-pointer px-3.5 py-2 rounded-xl bg-[#0E0E10] hover:bg-neutral-800 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {isTranscribing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      {isTranscribing ? 'Transcribing' : 'Transcribe'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleStudied(rec)}
                    className={`cursor-pointer p-2 rounded-xl border transition-colors ${
                      rec.studied
                        ? 'border-[#111113] bg-[#111113] text-white'
                        : 'border-neutral-200 bg-white text-neutral-500 hover:border-[#111113] hover:text-[#111113]'
                    }`}
                    title={rec.studied ? 'Marked as studied' : 'Mark as studied'}
                    aria-label={rec.studied ? 'Unmark as studied' : 'Mark as studied'}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(rec.id);
                      setEditingTitle(rec.title);
                    }}
                    className="cursor-pointer p-2 rounded-xl border border-neutral-200 hover:border-[#111113] text-neutral-600 hover:text-[#0E0E10]"
                    title="Rename recording"
                    aria-label={`Rename ${rec.title}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDownload(rec)}
                    className="cursor-pointer p-2 rounded-xl border border-neutral-200 hover:border-[#111113] text-neutral-600 hover:text-[#0E0E10]"
                    title="Download audio"
                    aria-label={`Download ${rec.title}`}
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(rec)}
                    className="cursor-pointer p-2 rounded-xl border border-neutral-200 hover:border-[#E10D19] text-neutral-500 hover:text-[#E10D19]"
                    title="Delete recording"
                    aria-label={`Delete ${rec.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
