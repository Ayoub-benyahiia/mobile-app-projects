import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchPatterns } from '../patternService';
import { storage } from '../../lib/storage';
import { PATTERNS as LOCAL_FALLBACK } from '../../data';

// Note: Testing Firebase with timeout relies on mocking Firebase getDocs
const mockGetDocs = vi.fn();
vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual('firebase/firestore');
  return {
    ...actual as any,
    getDocs: (...args: any[]) => mockGetDocs(...args),
    collection: vi.fn(),
    query: vi.fn(),
  };
});

// Avoid missing db issues
vi.mock('../../lib/firebase', () => ({
  db: {},
  authPromise: Promise.resolve(),
}));

describe('patternService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.removeItem('oristep_cache_patterns');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Firebase succeeds -> returns patterns', async () => {
    mockGetDocs.mockResolvedValueOnce({
      empty: false,
      docs: [
        { id: '1', data: () => ({ title: 'Mock Pattern', slug: 'mock-pattern' }) }
      ]
    });

    const result = await fetchPatterns();
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Mock Pattern');
  });

  it('Firebase fails + IndexedDB has data -> returns cached data', async () => {
    mockGetDocs.mockRejectedValueOnce(new Error('Network Error'));
    storage.setItem('oristep_cache_patterns', [{ title: 'Cached Pattern' }]);

    const result = await fetchPatterns();
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Cached Pattern');
  });

  it('Firebase fails + IndexedDB empty -> returns LOCAL_FALLBACK data', async () => {
    mockGetDocs.mockRejectedValueOnce(new Error('Network Error'));
    // storage is already empty from beforeEach

    const result = await fetchPatterns();
    expect(result).toEqual(LOCAL_FALLBACK);
  });

  it('withTimeout triggers after 10s if Firebase hangs', async () => {
    vi.useFakeTimers();
    
    // Create a promise that never resolves
    mockGetDocs.mockImplementationOnce(() => new Promise(() => {}));

    const fetchPromise = fetchPatterns();
    
    // Advance timers by 10s
    await vi.advanceTimersByTimeAsync(10000);
    
    const result = await fetchPromise;
    // Should fallback to local since Firebase timed out
    expect(result).toEqual(LOCAL_FALLBACK);
  });
});
