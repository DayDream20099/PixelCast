import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-amber-600 px-4 py-2 text-xs font-medium text-white shadow-lg md:bottom-5 md:left-5 md:translate-x-0"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Offline — showing last cached forecast</span>
    </div>
  );
};
