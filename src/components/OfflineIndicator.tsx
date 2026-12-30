import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print bg-[#0E0E10] text-white text-xs font-semibold px-4 py-2 text-center flex items-center justify-center gap-2">
      <WifiOff className="w-3.5 h-3.5 text-[#E10D19]" />
      <span>You&apos;re offline. Saved notes remain available; transcription needs internet.</span>
    </div>
  );
}
