import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Edit3,
  MessageCircle,
  Printer,
  Save,
} from 'lucide-react';
import { RedstarMark } from '../components/Brand';
import type { LectureNote, SubscriptionTier } from '../lib/redstarTypes';

interface NoteDetailPageProps {
  note: LectureNote;
  plan: SubscriptionTier;
  onBack: () => void;
  onSave: (updated: LectureNote) => void;
}

export function NoteDetailPage({ note, plan, onBack, onSave }: NoteDetailPageProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftSummary, setDraftSummary] = useState(note.summary);
  const [draftSections, setDraftSections] = useState(
    note.sections.map((s) => ({ heading: s.heading, bulletsText: s.bullets.join('\n') })),
  );
  const [draftQuestions, setDraftQuestions] = useState(note.examQuestions.join('\n'));
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleSaveEdits = () => {
    const updated: LectureNote = {
      ...note,
      title: draftTitle.trim() || note.title,
      summary: draftSummary.trim() || note.summary,
      sections: draftSections.map((s) => ({
        heading: s.heading.trim() || 'Section',
        bullets: s.bulletsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      })),
      examQuestions: draftQuestions
        .split('\n')
        .map((q) => q.trim())
        .filter(Boolean),
    };
    onSave(updated);
    setEditing(false);
  };

  const whatsappText = encodeURIComponent(
    `★ redstar★ Notes — ${note.courseCode}: ${note.title}\n\nSummary:\n${note.summary}\n\nKey Exam Questions:\n${note.examQuestions
      .map((q, i) => `${i + 1}. ${q}`)
      .join('\n')}`,
  );

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(`${note.courseCode}: ${note.title}\n\n${note.summary}`);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Clipboard blocked in some sandboxes
    }
  };

  return (
    <div className="bg-[#FAFAFB] min-h-[calc(100vh-140px)] py-8 md:py-12 px-5 md:px-10">
      {/* Watermark shown only when printing on Free Plan */}
      {plan === 'Free' && (
        <div className="hidden print-watermark" aria-hidden="true">
          ★ redstar★ Free Plan
        </div>
      )}

      <div className="max-w-[900px] mx-auto space-y-6">
        {/* Top Action Bar (hidden during PDF print) */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-[#52525B] hover:text-[#0E0E10]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="cursor-pointer px-4 py-2 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="cursor-pointer px-4 py-2 rounded-full bg-white border border-neutral-200 hover:border-[#111113] text-[#111113] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Notes
            </button>
            <a
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCopySummary}
              className="px-4 py-2 rounded-full bg-[#0E0E10] hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedNotice ? <Check className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
              {copiedNotice ? 'Copied!' : 'Share on WhatsApp'}
            </a>
            {editing ? (
              <button
                type="button"
                onClick={handleSaveEdits}
                className="cursor-pointer px-4 py-2 rounded-full bg-[#E10D19] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Save Changes
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="cursor-pointer px-4 py-2 rounded-full bg-white border border-neutral-200 hover:border-[#111113] text-[#111113] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Notes
              </button>
            )}
          </div>
        </div>

        {/* Print-Ready Clean Notes Sheet */}
        <article className="print-sheet bg-white rounded-3xl border border-neutral-200 shadow-[0_12px_36px_rgba(12,12,14,0.06)] p-7 sm:p-11 space-y-8">
          {/* Header */}
          <header className="border-b-2 border-[#0E0E10] pb-5 space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="text-[#E10D19]">{note.courseCode}</span>
                <span className="text-neutral-300" aria-hidden="true">·</span>
                <span className="text-[#52525B] font-medium">{note.date}</span>
              </div>
              <div className="hidden print-only">
                <RedstarMark size="sm" />
              </div>
            </div>

            {editing ? (
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full font-display font-extrabold text-[28px] text-[#0E0E10] border-b border-[#E10D19] focus:outline-none py-1"
              />
            ) : (
              <h1 className="font-display font-extrabold text-[28px] sm:text-[34px] tracking-[-0.03em] text-[#0E0E10] leading-tight">
                {note.title}
              </h1>
            )}
          </header>

          {/* Summary */}
          <section className="space-y-2 bg-[#FEF2F2] border border-[#FECACA]/70 rounded-2xl p-5">
            <h2 className="font-display font-bold text-[14px] text-[#E10D19]">Summary</h2>
            {editing ? (
              <textarea
                rows={3}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-white border border-neutral-200 text-sm focus:outline-none"
              />
            ) : (
              <p className="text-[15px] leading-[1.7] text-[#18181B]">{note.summary}</p>
            )}
          </section>

          {/* Headings & Bullet Points */}
          <div className="space-y-6">
            {editing
              ? draftSections.map((sec, i) => (
                  <section key={i} className="space-y-2">
                    <input
                      type="text"
                      value={sec.heading}
                      onChange={(e) =>
                        setDraftSections((prev) =>
                          prev.map((item, idx) =>
                            idx === i ? { ...item, heading: e.target.value } : item,
                          ),
                        )
                      }
                      className="w-full font-display font-bold text-[18px] text-[#0E0E10] border-b border-neutral-300 py-1 focus:outline-none"
                    />
                    <textarea
                      rows={4}
                      value={sec.bulletsText}
                      onChange={(e) =>
                        setDraftSections((prev) =>
                          prev.map((item, idx) =>
                            idx === i ? { ...item, bulletsText: e.target.value } : item,
                          ),
                        )
                      }
                      className="w-full p-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm leading-relaxed focus:outline-none"
                    />
                  </section>
                ))
              : note.sections.map((sec, i) => (
                  <section key={i} className="space-y-2.5">
                    <h2 className="font-display font-extrabold text-[19px] text-[#0E0E10]">
                      {i + 1}. {sec.heading}
                    </h2>
                    <ul className="space-y-2 pl-5 list-disc text-[15px] leading-[1.65] text-[#27272A]">
                      {sec.bullets.map((b, j) => (
                        <li key={j}>{b}</li>
                      ))}
                    </ul>
                  </section>
                ))}
          </div>

          {/* Key Definitions */}
          {note.definitions.length > 0 && (
            <section className="space-y-3 pt-2 border-t border-neutral-200">
              <h2 className="font-display font-extrabold text-[19px] text-[#0E0E10]">
                Key Definitions
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {note.definitions.map((def, i) => (
                  <div key={i} className="p-4 rounded-xl bg-[#FAFAFB] border border-neutral-200">
                    <dt className="font-display font-bold text-[15px] text-[#E10D19]">{def.term}</dt>
                    <dd className="text-[14px] leading-relaxed text-[#27272A] mt-1">{def.meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Possible Exam Questions */}
          {(editing || note.examQuestions.length > 0) && (
            <section className="space-y-3 pt-2 border-t border-neutral-200">
              <h2 className="font-display font-extrabold text-[19px] text-[#0E0E10]">
                Possible Exam Questions
              </h2>
              {editing ? (
                <textarea
                  rows={4}
                  value={draftQuestions}
                  onChange={(e) => setDraftQuestions(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm focus:outline-none"
                />
              ) : (
                <ol className="space-y-2.5 pl-5 list-decimal text-[15px] leading-[1.65] text-[#18181B]">
                  {note.examQuestions.map((q, i) => (
                    <li key={i} className="font-medium">
                      {q}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}

          {/* Original Recorded Transcript / Typed Input */}
          {note.rawTranscript && (
            <section className="no-print space-y-2 pt-3 border-t border-neutral-200">
              <h2 className="font-display font-bold text-[14px] text-[#52525B]">
                Original Transcript / Input
              </h2>
              <p className="text-[13px] leading-[1.7] text-[#52525B] bg-[#FAFAFB] border border-neutral-200 rounded-xl p-4 whitespace-pre-wrap">
                {note.rawTranscript}
              </p>
            </section>
          )}

          <footer className="pt-5 border-t border-neutral-200 flex items-center justify-between text-xs text-[#71717A]">
            <span>© 2026 redstar★ by Johnson and co</span>
            <span>{plan === 'Free' ? 'Free Plan PDF (with watermark)' : `${plan} Plan · Clean PDF`}</span>
          </footer>
        </article>
      </div>
    </div>
  );
}
