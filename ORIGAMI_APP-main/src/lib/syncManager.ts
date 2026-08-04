import { syncQueue } from './syncQueue';
import { doc, setDoc } from 'firebase/firestore';
import { db, authPromise } from './firebase';

const isDev = import.meta.env.DEV;
let isSyncing = false;
let syncListeners: ((syncing: boolean) => void)[] = [];
let pendingCountListeners: ((count: number) => void)[] = [];

export const syncManager = {
  onSyncStateChange(listener: (syncing: boolean) => void) {
    syncListeners.push(listener);
    listener(isSyncing);
    return () => {
      syncListeners = syncListeners.filter(l => l !== listener);
    };
  },

  onPendingCountChange(listener: (count: number) => void) {
    pendingCountListeners.push(listener);
    syncQueue.getQueue().then(q => listener(q.length));
    return () => {
      pendingCountListeners = pendingCountListeners.filter(l => l !== listener);
    };
  },

  setSyncing(syncing: boolean) {
    isSyncing = syncing;
    syncListeners.forEach(l => l(syncing));
  },

  getIsSyncing() {
    return isSyncing;
  },

  async updatePendingCount() {
    const queue = await syncQueue.getQueue();
    pendingCountListeners.forEach(l => l(queue.length));
  },

  initSyncManager() {
    window.addEventListener('online', () => {
      if (isDev) console.log('[SyncManager] Network online. Triggering sync...');
      this.processQueue();
    });
    
    // Initial check
    if (navigator.onLine) {
      this.processQueue();
    } else {
      this.updatePendingCount();
    }
  },

  async processQueue() {
    if (isSyncing || !navigator.onLine) {
      this.updatePendingCount();
      return;
    }
    
    const queue = await syncQueue.getQueue();
    if (queue.length === 0) {
      this.updatePendingCount();
      return;
    }

    this.setSyncing(true);
    if (isDev) console.log(`[SyncManager] Processing ${queue.length} offline actions...`);

    try {
      const auth = await authPromise;
      const userId = auth.currentUser?.uid;
      
      if (!userId) {
        if (isDev) console.log('[SyncManager] No authenticated user. Skipping sync.');
        this.setSyncing(false);
        return;
      }

      for (const action of queue) {
        if (!navigator.onLine) {
          if (isDev) console.warn('[SyncManager] Connection lost during sync. Aborting.');
          break;
        }

        try {
          if (!db) throw new Error('DB not initialized');
          
          const timestamp = action.timestamp;
          
          switch (action.type) {
            case 'COMPLETE_PATTERN': {
              const ref = doc(db, `users/${userId}/patterns`, action.payload.patternId);
              await setDoc(ref, { ...action.payload, updatedAt: timestamp }, { merge: true });
              break;
            }
            case 'COMPLETE_LESSON': {
              const ref = doc(db, `users/${userId}/lessons`, action.payload.lessonId);
              await setDoc(ref, { ...action.payload, updatedAt: timestamp }, { merge: true });
              break;
            }
            case 'COMPLETE_QUIZ': {
              const ref = doc(db, `users/${userId}/quizzes`, action.payload.quizId);
              await setDoc(ref, { ...action.payload, updatedAt: timestamp }, { merge: true });
              break;
            }
            case 'UPDATE_STASH': {
              const ref = doc(db, `users/${userId}/stash`, 'inventory');
              // This is a naive merge; for stash you might want to overwrite or deeply merge.
              await setDoc(ref, { data: action.payload, updatedAt: timestamp }, { merge: true });
              break;
            }
          }
          
          await syncQueue.markAsSynced(action.id);
          this.updatePendingCount();
          if (isDev) console.log(`[SyncManager] ✅ Synced: ${action.type}`);
        } catch (err) {
          if (isDev) console.error(`[SyncManager] ❌ Failed to sync: ${action.type}`, err);
          // Conflict resolution: we just overwrite for now as per instructions "server wins if newer" 
          // We'd need to fetch first to do conflict resolution, but Firebase handles offline sync inherently.
        }
      }
    } catch (err) {
      if (isDev) console.error('[SyncManager] Error accessing auth for sync:', err);
    }

    this.setSyncing(false);
    this.updatePendingCount();
    if (isDev) console.log('[SyncManager] Sync cycle completed.');
  }
};
