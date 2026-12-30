import { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'mobile-menu' | 'dashboard';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstalled, canInstallDirectly, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (canInstallDirectly) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'mobile-menu'
      ? 'cursor-pointer w-full py-3 rounded-full border border-neutral-200 hover:border-[#0E0E10] text-[#0E0E10] font-bold text-sm inline-flex items-center justify-center gap-2'
      : variant === 'dashboard'
        ? 'cursor-pointer px-4 py-2.5 rounded-full bg-white border border-neutral-200 hover:border-[#0E0E10] text-[#0E0E10] font-semibold text-[13px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors'
        : 'cursor-pointer px-4 py-2 rounded-full border border-neutral-200 hover:border-[#0E0E10] text-[#0E0E10] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClass}
        title="Download and install redstar as an app"
      >
        <Download className="w-4 h-4 text-[#E10D19]" />
        Install App
      </button>

      {showGuide && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-neutral-200 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="install-guide-title"
                  className="font-display font-extrabold text-[20px] text-[#0E0E10]"
                >
                  Install ★ redstar<span className="text-[#E10D19]">★</span>
                </h2>
                <p className="text-sm text-[#52525B] mt-1">
                  Add redstar to your phone or computer so it opens like a native app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="cursor-pointer p-1.5 rounded-lg text-neutral-500 hover:text-[#0E0E10] hover:bg-neutral-100"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#18181B]">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#E10D19] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    In Safari, tap the <Share className="inline w-4 h-4 mx-0.5 text-[#0E0E10]" />{' '}
                    <strong>Share</strong> button at the bottom of your screen.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#E10D19] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scroll down and tap{' '}
                    <PlusSquare className="inline w-4 h-4 mx-0.5 text-[#0E0E10]" />{' '}
                    <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#E10D19] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> in the top corner to download the app icon.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-[#18181B]">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#E10D19] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Open your browser menu (three dots <strong>⋮</strong> on Chrome/Edge).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#E10D19] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#E10D19] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>Confirm to place redstar on your home screen or desktop.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="cursor-pointer w-full py-3 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-bold text-sm"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
