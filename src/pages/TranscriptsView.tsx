import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Loader2, Save, Search } from 'lucide-react';
import { api, formatDuration } from '../lib/api';
import type { TranscriptItem } from '../lib/types';

interface TranscriptsViewProps {
  transcripts: TranscriptItem[];
  initialRecordingId?: string | null;
  onUpdated: (transcript: TranscriptItem) => void;
  onError: (message: string) => void;
}

export function TranscriptsView({
  transcripts,
  initialRecordingId,
  onUpdated,
  onError,
}: TranscriptsViewProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return transcripts;
    return transcripts.filter(
      (t) =>
        t.recordingTitle.toLowerCase().includes(q) ||
        t.course.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q),
    );
  }, [transcripts, query]);

  useEffect(() => {
    if (initialRecordingId) {
      const match = transcripts.find((t) => t.recordingId === initialRecordingId);
      if (match) {
        setSelectedId(match.id);
        return;
      }
    }
    if (!selectedId && transcripts[0]) {
      setSelectedId(transcripts[0].id);
    }
  }, [initialRecordingId, transcripts, selectedId]);

  const active = useMemo(
    () => transcripts.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [transcripts, filtered, selectedId],
  );

  useEffect(() => {
    setDraft(active?.content ?? '');
    setSavedMsg(false);
  }, [active?.id, active?.content]);

  const handleSave = async () => {
    if (!active || !draft.trim()) return;
    setSaving(true);
    setSavedMsg(false);
    try {
      const { transcript } = await api.updateTranscript(active.id, draft);
      onUpdated({ ...active, ...transcript });
      setSavedMsg(true);
      window.setTimeout(() => setSavedMsg(false), 2500);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save transcript.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    if (!active) return;
    try {
      await api.downloadTranscript(active.id, active.recordingTitle);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to download transcript.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-[28px] sm:text-[32px] tracking-[-0.03em] text-[#0E0E10]">
          Transcripts
        </h1>
        <p className="text-[15px] text-[#52525B] mt-1">
          Read, refine, and export transcripts from your recorded lectures.
        </p>
      </div>

      {transcripts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200/80 p-12 text-center space-y-2">
          <FileText className="w-9 h-9 text-[#E10D19] mx-auto" />
          <h2 className="font-display font-bold text-lg text-[#0E0E10]">No transcripts yet</h2>
          <p className="text-sm text-[#52525B]">
            Open My Recordings and click Transcribe on any lecture to create a study transcript.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left list */}
          <div className="lg:col-span-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search transcripts..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
              />
            </div>

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filtered.map((t) => {
                const isSelected = active?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`cursor-pointer w-full text-left p-4 rounded-2xl border transition-colors ${
                      isSelected
                        ? 'bg-[#0E0E10] border-[#0E0E10] text-white'
                        : 'bg-white border-neutral-200/80 hover:border-neutral-300 text-[#0E0E10]'
                    }`}
                  >
                    <p className="font-display font-bold text-[14px] truncate">{t.recordingTitle}</p>
                    <p className={`text-xs mt-1 ${isSelected ? 'text-neutral-300' : 'text-[#52525B]'}`}>
                      {t.course} · {t.wordCount} words
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right editor */}
          {active && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-neutral-200/80 p-6 sm:p-7 space-y-5 shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-100 pb-4">
                <div>
                  <h2 className="font-display font-extrabold text-[22px] text-[#0E0E10]">
                    {active.recordingTitle}
                  </h2>
                  <p className="text-[13px] text-[#52525B] mt-1">
                    {active.course} · {active.recordedDate} · {formatDuration(active.durationSeconds)} · {active.wordCount} words
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="cursor-pointer px-4 py-2 rounded-full border border-neutral-200 hover:border-[#111113] text-xs font-semibold text-[#18181B] flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export TXT
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || draft === active.content}
                    className="cursor-pointer px-4 py-2 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    {savedMsg ? 'Saved' : 'Save Changes'}
                  </button>
                </div>
              </div>

              {active.summary && (
                <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA]/70">
                  <p className="text-xs font-bold text-[#E10D19] mb-1">Key Summary</p>
                  <p className="text-sm text-[#18181B] leading-relaxed">{active.summary}</p>
                </div>
              )}

              <div>
                <label htmlFor="transcript-editor" className="sr-only">
                  Transcript content
                </label>
                <textarea
                  id="transcript-editor"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={14}
                  className="w-full p-4 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-[15px] leading-[1.7] text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19] resize-y"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
