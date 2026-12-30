import { ArrowDown, ArrowRight, CheckCircle2, FileText, Mic, Printer } from 'lucide-react';
import { LandingWaveBackground } from '../components/WaveBackgrounds';
import type { AppRoute } from '../lib/redstarTypes';

interface HomePageProps {
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

const WAVE_HEIGHTS = [32, 65, 92, 48, 80, 100, 56, 86, 40, 74, 52, 94, 42, 68, 36];

export function HomePage({ onNavigate }: HomePageProps) {
  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-white">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-white pt-10 md:pt-16 pb-20 md:pb-28">
        <LandingWaveBackground />

        <div className="relative z-10 max-w-[1180px] mx-auto px-5 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[14px] font-bold text-[#E10D19] tracking-[-0.01em]">
                Made for Nigerian students
              </p>

              <h1 className="font-display font-extrabold tracking-[-0.035em] leading-[1.04] text-[42px] sm:text-[54px] lg:text-[60px] text-[#0E0E10] text-balance">
                From lecture talk to <span className="text-[#E10D19]">clean notes.</span>
              </h1>

              <p className="text-[17px] sm:text-[18px] leading-[1.6] text-[#3F3F46] max-w-[490px]">
                Record your lecturer, redstar turns the dictation into tidy, print-ready notes in minutes.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('record')}
                  className="cursor-pointer px-7 py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-bold text-[15px] inline-flex items-center gap-2 transition-colors shadow-[0_10px_24px_rgba(225,13,25,0.28)] whitespace-nowrap"
                >
                  <Mic className="w-4.5 h-4.5" />
                  Record Lecture
                </button>
                <button
                  type="button"
                  onClick={scrollToHowItWorks}
                  className="cursor-pointer px-7 py-3.5 rounded-full bg-white hover:bg-neutral-50 text-[#111113] border-[1.5px] border-[#1F1F23] font-semibold text-[15px] transition-colors whitespace-nowrap"
                >
                  See How It Works
                </button>
              </div>
            </div>

            {/* Right Visual Card: Recording Lecture → Clean Notes */}
            <div className="lg:col-span-6">
              <div className="bg-white rounded-3xl border border-neutral-200 shadow-[0_24px_60px_rgba(12,12,14,0.12)] p-5 sm:p-7 space-y-5 max-w-[540px] lg:ml-auto">
                {/* Top state: Recording Lecture with live sound waves */}
                <div className="rounded-2xl bg-[#0E0E10] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-[#E10D19] flex items-center justify-center shrink-0">
                      <Mic className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-[15px]">Recording Lecture</p>
                      <p className="text-xs text-neutral-400">BIO 101 · Cell Biology · 14:22</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 h-9" aria-hidden="true">
                    {WAVE_HEIGHTS.map((h, i) => (
                      <span
                        key={i}
                        className="wave-bar w-1 rounded-full bg-[#E10D19]"
                        style={{
                          height: `${h}%`,
                          animationDelay: `${(i % 6) * 0.14}s`,
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Transformation Arrow */}
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#E10D19]">
                  <span className="h-px flex-1 bg-neutral-200" />
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2]">
                    <ArrowDown className="w-3.5 h-3.5" />
                    Turning into Clean Notes
                  </span>
                  <span className="h-px flex-1 bg-neutral-200" />
                </div>

                {/* Bottom state: Clean Notes with headings & bullet points */}
                <div className="rounded-2xl bg-[#FAFAFB] border border-neutral-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-extrabold text-[16px] text-[#0E0E10]">
                      Cellular Respiration &amp; ATP
                    </h3>
                    <span className="text-xs font-bold text-[#E10D19]">Clean Notes</span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[12px] font-bold text-[#18181B]">1. Main Organelle</p>
                    <ul className="space-y-1 text-[13px] text-[#3F3F46] pl-4 list-disc">
                      <li>Mitochondria synthesize ATP using aerobic respiration.</li>
                      <li>Double membrane supports the electron transport chain.</li>
                    </ul>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[12px] font-bold text-[#18181B]">2. Exam Key Point</p>
                    <div className="flex items-start gap-2 text-[13px] text-[#3F3F46]">
                      <CheckCircle2 className="w-4 h-4 text-[#E10D19] shrink-0 mt-0.5" />
                      <span>Three stages: Glycolysis, Krebs Cycle, Oxidative Phosphorylation.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS SECTION */}
      <section id="how-it-works" className="bg-[#FAFAFB] border-t border-neutral-200 py-20 md:py-24 px-5 md:px-10 scroll-mt-16">
        <div className="max-w-[1180px] mx-auto space-y-14">
          <div className="text-center max-w-[660px] mx-auto space-y-3">
            <h2 className="font-display font-extrabold tracking-[-0.03em] text-[34px] sm:text-[42px] text-[#0E0E10] leading-[1.1]">
              Dictation in. <span className="text-[#E10D19]">Print-ready notes out.</span>
            </h2>
            <p className="text-[16px] text-[#52525B]">
              Built around how lecturers actually dictate in Nigerian classrooms.
            </p>
          </div>

          {/* 3 Steps */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-neutral-200 p-7 space-y-4 shadow-[0_4px_16px_rgba(12,12,14,0.03)]">
              <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center">
                <Mic className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#E10D19]">Step 1</p>
                <h3 className="font-display font-bold text-[20px] text-[#0E0E10]">Record</h3>
                <p className="text-[15px] text-[#52525B] leading-relaxed">
                  Tap record in class or upload audio
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 p-7 space-y-4 shadow-[0_4px_16px_rgba(12,12,14,0.03)]">
              <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#E10D19]">Step 2</p>
                <h3 className="font-display font-bold text-[20px] text-[#0E0E10]">We transcribe &amp; tidy</h3>
                <p className="text-[15px] text-[#52525B] leading-relaxed">
                  AI converts voice to text and arranges headings, bullets, definitions and summary
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 p-7 space-y-4 shadow-[0_4px_16px_rgba(12,12,14,0.03)]">
              <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#E10D19] flex items-center justify-center">
                <Printer className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#E10D19]">Step 3</p>
                <h3 className="font-display font-bold text-[20px] text-[#0E0E10]">Download or print</h3>
                <p className="text-[15px] text-[#52525B] leading-relaxed">
                  Get PDF, share on WhatsApp, or print
                </p>
              </div>
            </div>
          </div>

          {/* Raw Transcript → Clean Notes side-by-side box */}
          <div className="grid grid-cols-1 lg:grid-cols-11 gap-5 items-stretch">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-6 sm:p-7 space-y-3">
              <p className="text-xs font-bold text-[#52525B]">Raw Transcript</p>
              <p className="text-[14px] leading-[1.75] text-[#52525B] italic">
                &ldquo;Alright class settle down please... today MTH 102 is integration by parts.
                Write this down: integral of u dv equals u v minus integral of v du. Remember
                LIATE when picking u — Log, Inverse, Algebraic, Trig, Exponential. Take note
                because this comes out in tests every single semester.&rdquo;
              </p>
            </div>

            <div className="lg:col-span-1 flex items-center justify-center py-1 lg:py-0">
              <div className="w-12 h-12 rounded-full bg-[#E10D19] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(225,13,25,0.28)]">
                <ArrowRight className="w-5 h-5 hidden lg:block" />
                <ArrowDown className="w-5 h-5 lg:hidden" />
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border-2 border-[#E10D19] p-6 sm:p-7 space-y-3 shadow-[0_12px_32px_rgba(225,13,25,0.08)]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#E10D19]">Clean Notes</p>
                <span className="text-xs font-semibold text-[#18181B]">MTH 102</span>
              </div>
              <h3 className="font-display font-extrabold text-[17px] text-[#0E0E10]">
                Integration by Parts
              </h3>
              <ul className="space-y-1.5 text-[14px] text-[#27272A] pl-4 list-disc">
                <li><strong>Formula:</strong> ∫u dv = uv − ∫v du</li>
                <li><strong>LIATE Rule:</strong> Logarithmic, Inverse, Algebraic, Trig, Exponential</li>
                <li><strong>Exam Tip:</strong> Frequently tested in semester mid-terms.</li>
              </ul>
            </div>
          </div>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => onNavigate('record')}
              className="cursor-pointer px-8 py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-bold text-[15px] transition-colors shadow-[0_10px_24px_rgba(225,13,25,0.26)]"
            >
              Start Recording Free
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
