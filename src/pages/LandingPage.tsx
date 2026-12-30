import { FileText, Mic, Play, TrendingUp } from 'lucide-react';
import { HeroIllustration } from '../components/HeroIllustration';
import { LandingWaveBackground } from '../components/WaveBackgrounds';
import { RedstarLogo } from '../components/RedstarLogo';
import type { PublicPage } from '../lib/types';

interface LandingPageProps {
  onNavigate: (page: PublicPage, sectionId?: string) => void;
  onDemoLogin: () => void;
}

const FEATURES = [
  {
    title: 'Record Lectures',
    description: 'Capture crystal-clear classroom audio directly from your browser or upload recordings.',
    Icon: Mic,
    fill: true,
  },
  {
    title: 'Get Transcripts',
    description: 'Convert every lecture into organized, searchable study transcripts ready to edit.',
    Icon: FileText,
    fill: false,
  },
  {
    title: 'Study Anywhere',
    description: 'Replay audio at your pace on desktop, tablet, or mobile with full download access.',
    Icon: Play,
    fill: true,
  },
  {
    title: 'Boost Your Grades',
    description: 'Track completed lectures, review key summaries, and stay prepared for every exam.',
    Icon: TrendingUp,
    fill: false,
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-white">
      {/* HERO + FEATURE STRIP MATCHING REFERENCE IMAGE */}
      <section className="relative overflow-hidden bg-white min-h-[calc(100vh-76px)] flex flex-col justify-between">
        <LandingWaveBackground />

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 md:px-10 pt-10 md:pt-14 pb-8 md:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <h1 className="font-display font-extrabold tracking-[-0.035em] leading-[1.03] text-[46px] sm:text-[58px] lg:text-[64px] text-[#0E0E10]">
                Record. Transcribe.
                <br />
                <span className="text-[#E10D19]">Learn.</span>
              </h1>

              <p className="text-[17px] sm:text-[19px] leading-[1.55] text-[#27272A] max-w-[440px]">
                Redstar helps students capture lectures, get accurate transcriptions, and study smarter.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('signup')}
                  className="cursor-pointer px-8 py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-semibold text-[15px] transition-all shadow-[0_10px_22px_rgba(225,13,25,0.28)] whitespace-nowrap"
                >
                  Get Started
                </button>
                <button
                  type="button"
                  onClick={scrollToFeatures}
                  className="cursor-pointer px-8 py-3.5 rounded-full bg-white hover:bg-neutral-50 text-[#111113] border-[1.5px] border-[#1F1F23] font-semibold text-[15px] transition-colors whitespace-nowrap"
                >
                  Learn More
                </button>
              </div>
            </div>

            {/* Right Illustration Column */}
            <div className="lg:col-span-6 flex items-center justify-center lg:justify-end">
              <HeroIllustration />
            </div>
          </div>
        </div>

        {/* 4-COLUMN FEATURE STRIP OVER BOTTOM WAVES (EXACT REFERENCE ARRANGEMENT) */}
        <div id="features" className="relative z-10 max-w-[1160px] w-full mx-auto px-6 md:px-10 pb-8 md:pb-12 scroll-mt-24">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {FEATURES.map(({ title, Icon, fill }) => (
              <button
                key={title}
                type="button"
                onClick={() => onNavigate('signup')}
                className="group cursor-pointer flex flex-col items-center justify-center gap-3 px-4 py-6 rounded-2xl bg-white/88 backdrop-blur-md border border-white/70 shadow-[0_10px_28px_rgba(12,12,14,0.08)] hover:bg-white transition-all text-center"
              >
                <div className="w-11 h-11 flex items-center justify-center text-[#E10D19] transition-transform group-hover:-translate-y-0.5">
                  <Icon
                    className={`w-8 h-8 ${fill ? 'fill-[#E10D19]/15' : ''}`}
                    strokeWidth={2.2}
                  />
                </div>
                <span className="font-display font-bold text-[15px] md:text-[16px] text-[#111113] whitespace-nowrap">
                  {title}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* CONCISE ABOUT SECTION FOR NAVIGATION ANCHOR */}
      <section id="about" className="bg-[#0E0E10] text-white py-20 px-6 md:px-10 scroll-mt-20">
        <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display font-extrabold text-[34px] md:text-[40px] tracking-[-0.03em] leading-[1.1]">
              Built for focused <span className="text-[#E10D19]">student learning.</span>
            </h2>
            <p className="text-neutral-300 text-[16px] leading-[1.65]">
              Instead of scrambling to copy every slide, Redstar keeps your lecture audio, transcripts, and study progress organized inside one distraction-free hub.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('pricing')}
                className="cursor-pointer px-7 py-3 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-semibold text-sm transition-colors"
              >
                View Pricing Plans
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {FEATURES.map(({ title, description }) => (
              <div key={title} className="p-6 rounded-2xl bg-[#18181C] border border-white/10">
                <h3 className="font-display font-bold text-[17px] text-white mb-2">{title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>

        <footer className="max-w-[1160px] mx-auto mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <RedstarLogo variant="light" size="sm" />
          <div className="flex items-center gap-6 text-sm text-neutral-400">
            <button type="button" onClick={() => onNavigate('home')} className="cursor-pointer hover:text-white transition-colors">
              Home
            </button>
            <button type="button" onClick={() => onNavigate('pricing')} className="cursor-pointer hover:text-white transition-colors">
              Pricing
            </button>
            <button type="button" onClick={() => onNavigate('login')} className="cursor-pointer hover:text-white transition-colors">
              Login
            </button>
          </div>
          <p className="text-xs text-neutral-500">© {new Date().getFullYear()} Redstar. All rights reserved.</p>
        </footer>
      </section>
    </div>
  );
}
