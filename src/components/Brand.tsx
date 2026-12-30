import { useState } from 'react';
import { LogOut, Megaphone, Menu, X } from 'lucide-react';
import { useBranding } from '../lib/BrandingContext';
import type { AppRoute } from '../lib/redstarTypes';
import { PWAInstallButton } from './PWAInstallButton';

interface RedstarMarkProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

/** Brand mark: shows admin-uploaded custom logo when present, otherwise ★ redstar★. */
export function RedstarMark({ variant = 'dark', size = 'md' }: RedstarMarkProps) {
  const { branding } = useBranding();

  if (branding.hasCustomLogo && branding.logoUrl) {
    const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-11' : 'h-9';
    return (
      <span className="inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0 leading-none">
        <img
          src={branding.logoUrl}
          alt="redstar logo"
          className={`${heightClass} max-w-[180px] w-auto object-contain rounded-md`}
        />
      </span>
    );
  }

  const textClass =
    size === 'sm' ? 'text-[19px]' : size === 'lg' ? 'text-[28px]' : 'text-[22px]';
  const starClass =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-[22px]' : 'text-[18px]';
  const wordColor = variant === 'light' ? 'text-white' : 'text-[#0E0E10]';

  return (
    <span className="inline-flex items-center gap-0.5 select-none whitespace-nowrap shrink-0 leading-none">
      <span className={`text-[#E10D19] ${starClass}`} aria-hidden="true">★</span>
      <span className={`font-display font-extrabold tracking-[-0.035em] ${textClass} ${wordColor}`}>
        redstar
      </span>
      <span className={`text-[#E10D19] ${starClass}`} aria-hidden="true">★</span>
    </span>
  );
}

export function AnnouncementBanner() {
  const { branding } = useBranding();
  if (!branding.announcement.trim()) return null;

  return (
    <div className="no-print bg-[#E10D19] text-white text-xs sm:text-[13px] font-semibold px-4 py-2 text-center flex items-center justify-center gap-2">
      <Megaphone className="w-3.5 h-3.5 shrink-0" />
      <span>{branding.announcement}</span>
    </div>
  );
}

interface SiteFooterProps {
  onNavigate?: (route: AppRoute) => void;
}

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  return (
    <footer className="no-print border-t border-neutral-200 bg-white py-7 px-6 md:px-10">
      <div className="max-w-[1180px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <RedstarMark size="sm" />
        </div>
        <p className="text-[13px] font-medium text-[#52525B] text-center">
          © 2026 redstar<span className="text-[#E10D19]">★</span> by Johnson and co
        </p>
        {onNavigate ? (
          <div className="flex items-center gap-5 text-[13px] font-medium text-[#52525B]">
            <button type="button" onClick={() => onNavigate('home')} className="cursor-pointer hover:text-[#E10D19]">
              Home
            </button>
            <button type="button" onClick={() => onNavigate('pricing')} className="cursor-pointer hover:text-[#E10D19]">
              Pricing
            </button>
            <button type="button" onClick={() => onNavigate('auth')} className="cursor-pointer hover:text-[#E10D19]">
              Login
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="cursor-pointer hover:text-[#E10D19]">
              Admin
            </button>
          </div>
        ) : (
          <span className="text-[12px] text-[#71717A]">Made for Nigerian students</span>
        )}
      </div>
    </footer>
  );
}

interface BrandHeaderProps {
  activeRoute: AppRoute;
  isSignedIn: boolean;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onStartFree: () => void;
  onLogout?: () => void;
}

export function BrandHeader({
  activeRoute,
  isSignedIn,
  onNavigate,
  onStartFree,
  onLogout,
}: BrandHeaderProps) {
  const [open, setOpen] = useState(false);

  const go = (route: AppRoute, sectionId?: string) => {
    setOpen(false);
    onNavigate(route, sectionId);
  };

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-neutral-100">
      <div className="max-w-[1180px] mx-auto px-5 md:px-10 h-[72px] flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => go('home')}
          className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E10D19] rounded-md"
          aria-label="redstar home"
        >
          <RedstarMark size="md" />
        </button>

        <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-[#18181B]">
          <button
            type="button"
            onClick={() => go('home', 'how-it-works')}
            className="cursor-pointer whitespace-nowrap py-1 border-b-2 border-transparent hover:text-[#E10D19] transition-colors"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => go('pricing')}
            className={`cursor-pointer whitespace-nowrap py-1 border-b-2 transition-colors ${
              activeRoute === 'pricing'
                ? 'border-[#E10D19] text-[#0E0E10] font-semibold'
                : 'border-transparent hover:text-[#E10D19]'
            }`}
          >
            Pricing
          </button>
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => go('dashboard')}
              className={`cursor-pointer whitespace-nowrap py-1 border-b-2 transition-colors ${
                activeRoute === 'dashboard' || activeRoute === 'record' || activeRoute === 'note'
                  ? 'border-[#E10D19] text-[#0E0E10] font-semibold'
                  : 'border-transparent hover:text-[#E10D19]'
              }`}
            >
              Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go('auth')}
              className={`cursor-pointer whitespace-nowrap py-1 border-b-2 transition-colors ${
                activeRoute === 'auth'
                  ? 'border-[#E10D19] text-[#0E0E10] font-semibold'
                  : 'border-transparent hover:text-[#E10D19]'
              }`}
            >
              Login
            </button>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="header" />
          {isSignedIn ? (
            <>
              <button
                type="button"
                onClick={() => go('record')}
                className="cursor-pointer px-5 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-[14px] font-bold transition-colors whitespace-nowrap shadow-[0_6px_16px_rgba(225,13,25,0.22)]"
              >
                + Record Lecture
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="cursor-pointer px-4 py-2.5 rounded-full bg-white border border-neutral-200 hover:border-[#0E0E10] text-[#0E0E10] text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={onStartFree}
              className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white text-[14px] font-bold transition-colors whitespace-nowrap shadow-[0_6px_16px_rgba(225,13,25,0.22)]"
            >
              Start Free
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="md:hidden cursor-pointer p-2 rounded-lg text-[#0E0E10] hover:bg-neutral-100"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-neutral-100 bg-white px-5 py-4 space-y-2 shadow-lg">
          <button
            type="button"
            onClick={() => go('home', 'how-it-works')}
            className="block w-full text-left py-2.5 text-[15px] font-medium text-[#111113] border-b border-neutral-100"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => go('pricing')}
            className="block w-full text-left py-2.5 text-[15px] font-medium text-[#111113] border-b border-neutral-100"
          >
            Pricing
          </button>
          <button
            type="button"
            onClick={() => go(isSignedIn ? 'dashboard' : 'auth')}
            className="block w-full text-left py-2.5 text-[15px] font-medium text-[#111113]"
          >
            {isSignedIn ? 'Dashboard' : 'Login'}
          </button>
          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                if (isSignedIn) {
                  go('record');
                } else {
                  onStartFree();
                }
              }}
              className="w-full py-3 rounded-full bg-[#E10D19] text-white font-bold text-sm"
            >
              {isSignedIn ? '+ Record Lecture' : 'Start Free'}
            </button>
            {isSignedIn && onLogout && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                className="w-full py-2.5 rounded-full border border-neutral-300 text-[#0E0E10] font-semibold text-sm inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            )}
            <PWAInstallButton variant="mobile-menu" />
          </div>
        </div>
      )}
    </header>
  );
}
