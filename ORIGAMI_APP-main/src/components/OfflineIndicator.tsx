import React, { useState, useEffect } from 'react';
import { WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => {
      setIsOffline(true);
      setDismissed(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Listen for custom network events from Firebase (e.g. firestore failing or recovering)
    const handleNetworkError = () => {
      setIsOffline(true);
      setDismissed(false);
    };
    const handleNetworkOk = () => setIsOffline(false);
    window.addEventListener('oristep-network-error', handleNetworkError);
    window.addEventListener('oristep-network-ok', handleNetworkOk);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('oristep-network-error', handleNetworkError);
      window.removeEventListener('oristep-network-ok', handleNetworkOk);
    };
  }, []);

  if (!isOffline || dismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-4 right-4 md:left-auto md:right-4 md:w-80 bg-red-500 text-white p-3 rounded-xl shadow-lg flex items-center justify-between z-[60] border border-red-600"
      >
        <div className="flex items-center gap-3">
          <WifiOff size={20} />
          <span className="text-sm font-medium leading-tight">
            You are offline. Some features may be unavailable.
          </span>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="p-1.5 hover:bg-red-600 rounded-lg transition-colors"
          aria-label="Dismiss offline warning"
        >
          <X size={16} />
        </button>
      </motion.div>
    </AnimatePresence>
  );
}
