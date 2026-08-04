import { collection, getDocs } from "firebase/firestore";
import { db } from '../lib/firebase';
import { Lesson } from '../types';
import { storage } from '../lib/storage';
import { academyLessons } from '../data/academyData';
import { syncQueue } from '../lib/syncQueue';
import { syncManager } from '../lib/syncManager';

const isDev = import.meta.env.DEV;

export async function getLessons(): Promise<Lesson[]> {
  const CACHE_KEY = 'oristep_cache_lessons';

  // Stale-while-revalidate: return cached data immediately for fast UI,
  // then refresh cache in the background for next load (fixes H1 permanent cache-lock)
  const cached = storage.getItem<Lesson[] | null>(CACHE_KEY, null);
  if (cached && cached.length > 0) {
    if (isDev) console.log("[Firestore] Cache hit - returning cached lessons, refreshing in background");
    // Fire background refresh (non-blocking)
    fetchFreshLessons(CACHE_KEY).catch(err => {
      if (isDev) console.warn("[Firestore] Background lesson refresh failed:", err);
    });
    return cached;
  }

  if (isDev) console.log("[Firestore] Starting getLessons()");
  
  if (!db) {
    if (isDev) console.log("[Firestore] Database not initialized, falling back to local mock data");
    return academyLessons;
  }

  try {
    if (isDev) console.log("[Firestore] Querying lessons collection");
    const lessonsRef = collection(db, 'lessons');
    const querySnapshot = await getDocs(lessonsRef);

    if (isDev) console.log(`[Firestore] Query completed, found ${querySnapshot.docs.length} documents`);

    if (querySnapshot.empty) {
      if (isDev) console.warn("[Firestore] No lessons found in database, falling back to local mock data");
      return academyLessons;
    }

    const mappedLessons: Lesson[] = querySnapshot.docs.map(doc => {
      const data = doc.data();
      
      // Image field fallback chain: imageUrl -> thumbnailUrl -> coverImage
      const rawImage = data.imageUrl || data.thumbnailUrl || data.coverImage;
      const image = (typeof rawImage === 'string' && rawImage.trim().length > 0) ? rawImage.trim() : undefined;

      // Duration/readTime fallback
      const duration = data.duration || data.readTime || data.readingTimeMinutes 
        ? `${data.readingTimeMinutes || 5} min` 
        : '5 min';

      const readingTimeMinutes = data.readingTimeMinutes || data.readTime 
        ? (typeof data.readTime === 'string' ? parseInt(data.readTime) || 5 : data.readTime)
        : 5;

      return {
        id: doc.id,
        title: data.title || '',
        category: (data.category || 'FOLD_SYMBOLS') as Lesson['category'],
        description: data.description || undefined,
        readingTimeMinutes: readingTimeMinutes,
        duration: duration,
        imageUrl: image,
        coverImage: data.coverImage || undefined,
        thumbnailUrl: data.thumbnailUrl || undefined,
        content: data.content || '',
        xpReward: Number(data.xpReward || data.xp || 50),
      };
    });

    // Cache the fresh data
    storage.setItem(CACHE_KEY, mappedLessons);
    if (isDev) console.log(`[Firestore] Successfully fetched and cached ${mappedLessons.length} lessons`);
    return mappedLessons;

  } catch (err: unknown) {
    const error = err as Error & { code?: string };
    console.error("[Firestore] Error fetching lessons:", error.message);
    if (isDev) {
      console.error("[Firestore] Error details:", {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
    }
    if (error.message?.toLowerCase().includes('network') || error.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const fallbackCached = storage.getItem<Lesson[] | null>(CACHE_KEY, null);
      if (fallbackCached) {
        if (isDev) console.log("[Firestore] Error fallback - returning cached lessons");
        return fallbackCached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during fallback:", e);
    }
    if (isDev) console.log("[Firestore] Error fallback - returning local mock data");
    return academyLessons;
  }
}

// Background refresh helper for stale-while-revalidate pattern
async function fetchFreshLessons(CACHE_KEY: string): Promise<void> {
  if (!db) return;
  try {
    const lessonsRef = collection(db, 'lessons');
    const querySnapshot = await getDocs(lessonsRef);
    if (!querySnapshot.empty) {
      const mappedLessons: Lesson[] = querySnapshot.docs.map(doc => {
        const data = doc.data();
        const rawImage = data.imageUrl || data.thumbnailUrl || data.coverImage;
        const image = (typeof rawImage === 'string' && rawImage.trim().length > 0) ? rawImage.trim() : undefined;
        const duration = data.duration || data.readTime || data.readingTimeMinutes
          ? `${data.readingTimeMinutes || 5} min`
          : '5 min';
        const readingTimeMinutes = data.readingTimeMinutes || data.readTime
          ? (typeof data.readTime === 'string' ? parseInt(data.readTime) || 5 : data.readTime)
          : 5;
        return {
          id: doc.id,
          title: data.title || '',
          category: (data.category || 'FOLD_SYMBOLS') as Lesson['category'],
          description: data.description || undefined,
          readingTimeMinutes,
          duration,
          imageUrl: image,
          coverImage: data.coverImage || undefined,
          thumbnailUrl: data.thumbnailUrl || undefined,
          content: data.content || '',
          xpReward: Number(data.xpReward || data.xp || 50),
        };
      });
      storage.setItem(CACHE_KEY, mappedLessons);
      if (isDev) console.log(`[Firestore] Background refresh: cached ${mappedLessons.length} lessons`);
    }
  } catch (err) {
    if (isDev) console.warn("[Firestore] Background lesson refresh error:", err);
  }
}

export async function syncCompleteLesson(lessonId: string, xpReward: number) {
  const action = {
    id: `lesson_${lessonId}_${Date.now()}`,
    type: 'COMPLETE_LESSON' as const,
    payload: { lessonId, xpReward },
    timestamp: Date.now(),
    synced: false
  };
  await syncQueue.addToQueue(action);
  syncManager.processQueue();
}
