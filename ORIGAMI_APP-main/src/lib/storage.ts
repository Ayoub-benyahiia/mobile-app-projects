import { get, set, del, keys } from 'idb-keyval';

class StorageManager {
  private cache = new Map<string, any>();
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;

    // Timeout safety: Never let IndexedDB hang the initial render
    const timeout = new Promise<void>((resolve) => setTimeout(resolve, 800));

    const doInit = async () => {
      // 1. Load all keys from IndexedDB into memory cache
      try {
        const idbKeys = await keys();
      for (const k of idbKeys) {
        if (typeof k === 'string' && k.startsWith('oristep')) {
          const val = await get(k);
          this.cache.set(k, val);
        }
      }

      // 2. Auto-migrate legacy data from localStorage to IndexedDB
      let migrated = false;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('oristep') && !this.cache.has(k)) {
          const val = localStorage.getItem(k);
          if (val) {
            try {
              const parsed = JSON.parse(val);
              this.cache.set(k, parsed);
              await set(k, parsed);
              migrated = true;
            } catch {
              // If not JSON, save as plain string
              this.cache.set(k, val);
              await set(k, val);
              migrated = true;
            }
          }
        }
      }
      
      if (import.meta.env.DEV && migrated) {
        console.log('Successfully migrated legacy data from localStorage to IndexedDB');
      }
    } catch (error) {
      console.error('Failed to initialize IndexedDB storage:', error);
      // Fallback: Populate cache from localStorage if IDB fails entirely
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('oristep')) {
            const val = localStorage.getItem(k);
            if (val) {
              try {
                this.cache.set(k, JSON.parse(val));
              } catch {
                this.cache.set(k, val);
              }
            }
          }
        }
      } catch (lsError) {
        console.error('Failed to fallback to localStorage:', lsError);
      }
    }
  };

  await Promise.race([doInit(), timeout]);
  this.initialized = true;
}

  getItem<T>(key: string, defaultValue: T): T {
    if (!this.initialized) {
      if (import.meta.env.DEV) {
        console.warn(`StorageManager accessed before init() for key: ${key}. Attempting to fallback to localStorage.`);
      }
      try {
        const val = localStorage.getItem(key);
        if (val) {
          try {
            return JSON.parse(val) as T;
          } catch {
            return val as unknown as T;
          }
        }
      } catch {}
      return defaultValue;
    }
    return this.cache.has(key) ? this.cache.get(key) : defaultValue;
  }

  setItem<T>(key: string, value: T): void {
    this.cache.set(key, value);
    if (this.initialized) {
      set(key, value).catch(e => console.error('IDB set error:', e));
    }
    // Maintain localStorage mirror for synchronous early reads during development if needed
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {}
  }

  removeItem(key: string): void {
    this.cache.delete(key);
    if (this.initialized) {
      del(key).catch(e => console.error('IDB del error:', e));
    }
    try {
      localStorage.removeItem(key);
    } catch {}
  }

  /**
   * Wipes every `oristep*` key from the cache, localStorage, AND IndexedDB —
   * including keys that never entered the cache (e.g. the IndexedDB-only sync
   * queue), so "delete all data" really deletes everything.
   */
  clearAll(): void {
    for (const key of Array.from(this.cache.keys())) {
      if (!key.startsWith('oristep')) continue;
      this.cache.delete(key);
      del(key).catch(e => console.error('IDB del error:', e));
      try {
        localStorage.removeItem(key);
      } catch {}
    }
    keys().then(ks => {
      ks.forEach(k => {
        if (typeof k === 'string' && k.startsWith('oristep')) {
          del(k).catch(e => console.error('IDB del error:', e));
        }
      });
    }).catch(() => {});

    // Sweep localStorage too, for keys written directly without this manager
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith('oristep'))
        .forEach(k => localStorage.removeItem(k));
    } catch {}
  }
}

export const storage = new StorageManager();
