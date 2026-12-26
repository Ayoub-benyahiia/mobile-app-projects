import { describe, it, expect, beforeEach, vi } from 'vitest';
import { storage } from '../storage';
import * as idbKeyval from 'idb-keyval';

// Mock idb-keyval — set/del must resolve like the real API (storage.ts chains .catch on them)
vi.mock('idb-keyval', () => ({
  getMany: vi.fn().mockResolvedValue([]),
  set: vi.fn().mockResolvedValue(undefined),
  del: vi.fn().mockResolvedValue(undefined),
  keys: vi.fn().mockResolvedValue([]),
}));

describe('StorageManager', () => {
  beforeEach(() => {
    // Reset the singleton instance for each test by reaching into private fields (for testing only)
    (storage as any).cache.clear();
    (storage as any).initialized = false;
    
    // Clear localStorage mock
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('initializes correctly with empty storage', async () => {
    await storage.init();
    expect((storage as any).initialized).toBe(true);
    expect(idbKeyval.keys).toHaveBeenCalled();
  });

  it('migrates legacy data from localStorage to IDB', async () => {
    localStorage.setItem('oristep:legacy', JSON.stringify({ migrated: true }));
    
    await storage.init();
    
    expect(idbKeyval.set).toHaveBeenCalledWith('oristep:legacy', { migrated: true });
    expect(storage.getItem('oristep:legacy', null)).toEqual({ migrated: true });
  });

  it('setItem updates cache, IDB, and localStorage', async () => {
    await storage.init();
    storage.setItem('oristep:test', 'hello');
    
    expect(storage.getItem('oristep:test', '')).toBe('hello');
    expect(idbKeyval.set).toHaveBeenCalledWith('oristep:test', 'hello');
    expect(localStorage.getItem('oristep:test')).toBe('hello');
  });

  it('getItem returns defaultValue if key is missing', async () => {
    await storage.init();
    expect(storage.getItem('oristep:missing', 'default')).toBe('default');
  });

  it('falls back to localStorage if accessed before init', () => {
    localStorage.setItem('oristep:early', JSON.stringify({ early: true }));
    // Do not call init()
    const val = storage.getItem('oristep:early', null);
    expect(val).toEqual({ early: true });
  });
});
