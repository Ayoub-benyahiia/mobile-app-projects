import { getMany, set, del, keys } from 'idb-keyval';
import { withTimeout } from './withTimeout';

const isAppKey = (key: unknown): key is string =>
  typeof key === 'string' && key.startsWith('oristep');

function readMirror(key: string): unknown {
  const raw = localStorage.getItem(key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    // Legacy values can be plain strings.
    return raw;
  }
}

class StorageManager {
  private cache = new Map<string, unknown>();
  private initialized = false;
  private initialization?: Promise<void>;

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialization ??= this.load().finally(() => {
      this.initialized = true;
      this.initialization = undefined;
    });
    await this.initialization;
  }

  private async load(): Promise<void> {
    try {
      const snapshot = await withTimeout((async () => {
        const appKeys = (await keys()).filter(isAppKey);
        const values = await getMany(appKeys);
        return appKeys.map((key, index) => [key, values[index]] as const);
      })(), 'IndexedDB startup read', 800);
      for (const [key, value] of snapshot) {
        if (!this.cache.has(key) && value !== undefined) this.cache.set(key, value);
      }

      for (const key of Object.keys(localStorage).filter(isAppKey)) {
        if (!this.cache.has(key)) {
          const value = readMirror(key);
          if (value !== undefined) {
            this.cache.set(key, value);
            this.writeToDatabase(key, value);
          }
        }
      }
    } catch (error) {
      console.warn('[Storage] Startup read failed. Using the local mirror where available.', error);
    }
  }

  getItem<T>(key: string, defaultValue: T): T {
    if (this.cache.has(key)) return this.cache.get(key) as T;
    try {
      const value = readMirror(key);
      return value === undefined ? defaultValue : value as T;
    } catch (error) {
      console.warn('[Storage] Could not read local mirror', key, error);
      return defaultValue;
    }
  }

  setItem<T>(key: string, value: T): void {
    this.cache.set(key, value);
    this.writeToDatabase(key, value);
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch (error) {
      console.warn('[Storage] Local mirror write failed', key, error);
    }
  }

  private writeToDatabase(key: string, value: unknown): void {
    void (async () => {
      try {
        await withTimeout(set(key, value), 'IndexedDB write', 3000);
      } catch (error) {
        console.error('[Storage] IndexedDB write failed', key, error);
      }
    })();
  }

  async removeItem(key: string): Promise<void> {
    this.cache.delete(key);
    await this.finishDeletion(async () => localStorage.removeItem(key), (async () => del(key))());
  }

  async clearAll(): Promise<void> {
    for (const key of this.cache.keys()) {
      if (isAppKey(key)) this.cache.delete(key);
    }
    const mirrorDeletion = async () => {
      for (const key of Object.keys(localStorage).filter(isAppKey)) localStorage.removeItem(key);
    };
    const databaseDeletion = async () => {
      const appKeys = (await withTimeout(keys(), 'IndexedDB key lookup', 1500)).filter(isAppKey);
      await Promise.all(appKeys.map(key => del(key)));
    };
    await this.finishDeletion(mirrorDeletion, databaseDeletion());
  }

  private async finishDeletion(removeMirror: () => Promise<void>, databaseDeletion: Promise<unknown>) {
    const results = await Promise.allSettled([
      removeMirror(),
      withTimeout(databaseDeletion, 'IndexedDB deletion', 3000),
    ]);
    const failure = results.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
  }
}

export const storage = new StorageManager();
