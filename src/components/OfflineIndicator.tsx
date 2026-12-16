import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-offline-indicator"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3B0F4C] text-[#FDF4FF] dark:bg-[#FDF4FF] dark:text-[#160921] shadow-[0_8px_24px_rgba(16,5,27,0.38)] border border-[#F472B6]/40 dark:border-[#BE185D]/30 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline — using cached map data</span>
    </div>
  );
};
