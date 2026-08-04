import { get, set, del } from 'idb-keyval';

export type SyncActionType = 'COMPLETE_PATTERN' | 'UPDATE_STASH' | 'COMPLETE_LESSON' | 'COMPLETE_QUIZ';

export interface SyncAction {
  id: string;
  type: SyncActionType;
  payload: any;
  timestamp: number;
  synced: boolean;
}

const QUEUE_KEY = 'oristep_sync_queue';

// Mutex lock to serialize all async queue mutations and prevent race conditions
let queueLock: Promise<void> = Promise.resolve();

export const syncQueue = {
  async addToQueue(action: SyncAction) {
    await (queueLock = queueLock.then(async () => {
      const queue = await get<SyncAction[]>(QUEUE_KEY) || [];
      queue.push(action);
      await set(QUEUE_KEY, queue);
    }));
  },

  async getQueue(): Promise<SyncAction[]> {
    const queue = await get<SyncAction[]>(QUEUE_KEY);
    return queue || [];
  },

  async markAsSynced(id: string) {
    await (queueLock = queueLock.then(async () => {
      const queue = await get<SyncAction[]>(QUEUE_KEY) || [];
      const updated = queue.filter(item => item.id !== id);
      await set(QUEUE_KEY, updated);
    }));
  },

  async clearQueue() {
    await del(QUEUE_KEY);
  }
};
