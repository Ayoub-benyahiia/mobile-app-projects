import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, RefreshCw, Check } from 'lucide-react';
import { syncManager } from '../lib/syncManager';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export function SyncIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(syncManager.getIsSyncing());
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const unsubSync = syncManager.onSyncStateChange(setIsSyncing);
    const unsubPending = syncManager.onPendingCountChange(setPendingCount);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubSync();
      unsubPending();
    };
  }, []);

  if (!isOnline && pendingCount > 0) {
    return (
      <div className="fixed top-20 right-4 z-[100] flex items-center space-x-2 bg-paper text-ink px-3 py-1.5 rounded-full shadow-md border border-crease text-xs font-bold">
        <CloudOff className="w-3.5 h-3.5 text-red-500" />
        <span>{pendingCount} pending</span>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {isSyncing && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed top-20 right-4 z-[100] flex items-center space-x-2 bg-paper text-ink px-3 py-1.5 rounded-full shadow-md border border-crease text-xs font-bold"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent" />
          <span>Syncing...</span>
        </motion.div>
      )}
      {!isSyncing && isOnline && pendingCount === 0 && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.3 }}
          // Hide it after a few seconds by unmounting, but here we just render and we could use a timeout.
          // For simplicity, we just keep it short lived or hide it. 
          // Let's just not render it when done unless we specifically want a "Sync complete" toast.
        />
      )}
    </AnimatePresence>
  );
}
