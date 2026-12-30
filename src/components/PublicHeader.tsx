import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { PublicPage } from '../lib/types';
import { RedstarLogo } from './RedstarLogo';

interface PublicHeaderProps {
  currentPage: PublicPage;
  onNavigate: (page: PublicPage, sectionId?: string) => void;
  isAuthenticated: boolean;
  onOpenDashboard: () => void;
}

export function PublicHeader({
  currentPage,
  onNavigate,
  isAuthenticated,
  onOpenDashboard,
}: PublicHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (page: PublicPage, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(page, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-neutral-100">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 h-[76px] flex items-center justify-between gap-8">
        {/* Zone 1: Brand logo */}
        <button
          type="button"
          onClick={() => go('home')}
          className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E10D19] rounded-md"
          aria-label="Redstar home"
        >
          <RedstarLogo variant="dark" size="md" />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-[#18181B]">
          <button
            type="button"
            onClick={() => go('home')}
            className={`cursor-pointer whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              currentPage === 'home'
                ? 'border-transparent text-[#0E0E10] hover:text-[#E10D19]'
                : 'border-transparent text-[#27272A] hover:text-[#E10D19]'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go('home', 'features')}
            className="cursor-pointer whitespace-nowrap shrink-0 py-1 text-[#27272A] hover:text-[#E10D19] transition-colors border-b-2 border-transparent"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => go('pricing')}
            className={`cursor-pointer whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              currentPage === 'pricing'
                ? 'border-[#E10D19] text-[#0E0E10] font-semibold'
                : 'border-transparent text-[#27272A] hover:text-[#E10D19]'
            }`}
          >
            Pricing
          </button>
          <button
            type="button"
            onClick={() => go('home', 'about')}
            className="cursor-pointer whitespace-nowrap shrink-0 py-1 text-[#27272A] hover:text-[#E10D19] transition-colors border-b-2 border-transparent"
          >
            About
          </button>
        </nav>

        {/* Zone 3: Login & Get Started buttons */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="cursor-pointer px-5 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 shadow-[0_6px_16px_rgba(225,13,25,0.22)]"
            >
              Dashboard
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go('login')}
                className="cursor-pointer px-6 py-2 rounded-full border border-[#E10D19] text-[#E10D19] hover:bg-[#FEF2F2] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => go('signup')}
                className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 shadow-[0_6px_16px_rgba(225,13,25,0.22)]"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden cursor-pointer p-2 rounded-lg text-[#0E0E10] hover:bg-neutral-100 transition-colors"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-100 bg-white px-6 py-5 space-y-4 shadow-lg">
          <div className="flex flex-col space-y-2 text-[15px] font-medium">
            <button
              type="button"
              onClick={() => go('home')}
              className="text-left py-2.5 text-[#111113] hover:text-[#E10D19] border-b border-neutral-100"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => go('home', 'features')}
              className="text-left py-2.5 text-[#111113] hover:text-[#E10D19] border-b border-neutral-100"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => go('pricing')}
              className={`text-left py-2.5 border-b border-neutral-100 ${
                currentPage === 'pricing' ? 'text-[#E10D19] font-semibold' : 'text-[#111113]'
              }`}
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => go('home', 'about')}
              className="text-left py-2.5 text-[#111113] hover:text-[#E10D19]"
            >
              About
            </button>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenDashboard();
                }}
                className="w-full py-3 rounded-full bg-[#E10D19] text-white font-semibold text-sm"
              >
                Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => go('login')}
                  className="w-full py-2.5 rounded-full border border-[#E10D19] text-[#E10D19] font-semibold text-sm"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => go('signup')}
                  className="w-full py-3 rounded-full bg-[#E10D19] text-white font-semibold text-sm"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
