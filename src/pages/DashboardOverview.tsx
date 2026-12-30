import { ArrowRight, Download, FileText, Mic, Play, Star, TrendingUp, Upload } from 'lucide-react';
import { formatDuration } from '../lib/api';
import type { DashboardStats, RecordingItem } from '../lib/types';

interface DashboardOverviewProps {
  stats: DashboardStats;
  recentRecordings: RecordingItem[];
  onPlay: (recording: RecordingItem) => void;
  onDownload: (recording: RecordingItem) => void;
  onViewAll: () => void;
  onOpenRecorder: (tab: 'record' | 'upload') => void;
  onSeedSamples: () => void;
  seeding: boolean;
}

function statusLabel(status: RecordingItem['status']): string {
  if (status === 'transcribed') return 'Transcribed';
  if (status === 'processing') return 'Transcribing';
  if (status === 'failed') return 'Retry needed';
  return 'Pending';
}

export function DashboardOverview({
  stats,
  recentRecordings,
  onPlay,
  onDownload,
  onViewAll,
  onOpenRecorder,
  onSeedSamples,
  seeding,
}: DashboardOverviewProps) {
  return (
    <div className="space-y-8">
      {/* Header matching reference */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-[-0.03em] text-[#0E0E10] leading-tight">
            Student Dashboard
          </h1>
          <p className="text-[15px] text-[#52525B] mt-1">Your learning hub</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenRecorder('upload')}
            className="cursor-pointer px-4 py-2 rounded-full bg-white border border-neutral-200 hover:border-[#111113] text-[13px] font-semibold text-[#18181B] flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[#E10D19]" />
            Upload Audio
          </button>
          <button
            type="button"
            onClick={() => onOpenRecorder('record')}
            className="cursor-pointer px-5 py-2 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-[13px] font-bold flex items-center gap-2 shadow-[0_6px_16px_rgba(225,13,25,0.24)] transition-colors whitespace-nowrap"
          >
            <Mic className="w-4 h-4" />
            Record Lecture
          </button>
        </div>
      </div>

      {/* 4 STAT CARDS MATCHING REFERENCE IMAGE EXACTLY */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        <div className="bg-white rounded-2xl border border-neutral-200/80 px-5 py-6 flex flex-col items-center text-center shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
          <Mic className="w-7 h-7 text-[#E10D19] mb-2.5" strokeWidth={2.2} />
          <div className="font-display font-extrabold text-[34px] leading-none text-[#0E0E10] tabular-nums">
            {stats.recordings}
          </div>
          <div className="text-[13px] font-medium text-[#52525B] mt-2">Recordings</div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 px-5 py-6 flex flex-col items-center text-center shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
          <FileText className="w-7 h-7 text-[#3F3F46] mb-2.5" strokeWidth={2.1} />
          <div className="font-display font-extrabold text-[34px] leading-none text-[#0E0E10] tabular-nums">
            {stats.transcripts}
          </div>
          <div className="text-[13px] font-medium text-[#52525B] mt-2">Transcripts</div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 px-5 py-6 flex flex-col items-center text-center shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
          <TrendingUp className="w-7 h-7 text-[#E10D19] mb-2.5" strokeWidth={2.3} />
          <div className="font-display font-extrabold text-[34px] leading-none text-[#0E0E10] tabular-nums">
            {stats.studyProgress}%
          </div>
          <div className="text-[13px] font-medium text-[#52525B] mt-2">Study Progress</div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 px-5 py-6 flex flex-col items-center text-center shadow-[0_4px_14px_rgba(12,12,14,0.03)]">
          <Star className="w-7 h-7 text-[#F59E0B] fill-[#F59E0B] mb-2.5" strokeWidth={1.8} />
          <div className="font-display font-extrabold text-[34px] leading-none text-[#0E0E10]">
            {stats.averageGrade}
          </div>
          <div className="text-[13px] font-medium text-[#52525B] mt-2">Average Grade</div>
        </div>
      </div>

      {/* RECENT RECORDINGS SECTION MATCHING REFERENCE IMAGE */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-extrabold text-[20px] text-[#0E0E10]">Recent Recordings</h2>
          <button
            type="button"
            onClick={onViewAll}
            className="cursor-pointer inline-flex items-center gap-1 text-[14px] font-bold text-[#E10D19] hover:underline whitespace-nowrap"
          >
            View All <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {recentRecordings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-neutral-200/80 p-10 text-center space-y-4">
            <Mic className="w-9 h-9 text-[#E10D19] mx-auto" />
            <div>
              <h3 className="font-display font-bold text-lg text-[#0E0E10]">No lectures recorded yet</h3>
              <p className="text-sm text-[#52525B] mt-1 max-w-md mx-auto">
                Record your first lecture live, upload an existing audio file, or load sample study lectures to explore your dashboard.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenRecorder('record')}
                className="cursor-pointer px-5 py-2.5 rounded-full bg-[#E10D19] text-white text-sm font-bold"
              >
                Record Lecture
              </button>
              <button
                type="button"
                onClick={onSeedSamples}
                disabled={seeding}
                className="cursor-pointer px-5 py-2.5 rounded-full border border-neutral-300 text-sm font-semibold text-[#18181B] hover:border-[#111113]"
              >
                {seeding ? 'Loading samples...' : 'Load Sample Lectures'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {recentRecordings.map((rec) => (
              <div
                key={rec.id}
                className="bg-white rounded-2xl border border-neutral-200/80 px-5 py-4 flex items-center justify-between gap-4 shadow-[0_2px_10px_rgba(12,12,14,0.025)] hover:border-neutral-300 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => onPlay(rec)}
                    className="cursor-pointer w-10 h-10 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white flex items-center justify-center shrink-0 transition-colors"
                    aria-label={`Play ${rec.title}`}
                  >
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </button>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-[15px] sm:text-[16px] text-[#0E0E10] truncate">
                      {rec.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#52525B] mt-0.5">
                      <span className="tabular-nums">{formatDuration(rec.durationSeconds)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{statusLabel(rec.status)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPlay(rec)}
                    className="cursor-pointer w-9 h-9 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white flex items-center justify-center transition-colors"
                    aria-label={`Play ${rec.title}`}
                    title="Play audio"
                  >
                    <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(rec)}
                    className="cursor-pointer w-9 h-9 rounded-xl bg-white border border-neutral-200 hover:border-[#111113] text-[#18181B] flex items-center justify-center transition-colors"
                    aria-label={`Download ${rec.title}`}
                    title="Download audio"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
