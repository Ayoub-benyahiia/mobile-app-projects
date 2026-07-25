import { collection, getDocs } from "firebase/firestore";
import { db } from '../lib/firebase';
import { Lesson } from '../types';
import { storage } from '../lib/storage';
import { academyLessons } from '../data/academyData';

export async function getLessons(): Promise<Lesson[]> {
  const CACHE_KEY = 'oristep_cache_lessons';
  console.log("[Firestore] Starting getLessons()");
  
  if (!db) {
    console.error("[Firestore] Database not initialized");
    console.log("[Firestore] Falling back to local mock data");
    return academyLessons;
  }

  try {
    console.log("[Firestore] Querying lessons collection");
    const lessonsRef = collection(db, 'lessons');
    const querySnapshot = await getDocs(lessonsRef);

    console.log(`[Firestore] Query completed, found ${querySnapshot.docs.length} documents`);

    if (querySnapshot.empty) {
      console.warn("[Firestore] No lessons found in database");
      console.log("[Firestore] Falling back to local mock data");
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
    console.log(`[Firestore] Successfully fetched and cached ${mappedLessons.length} lessons`);
    return mappedLessons;

  } catch (err: any) {
    console.error("[Firestore] Error fetching lessons:", err);
    console.error("[Firestore] Error details:", {
      message: err?.message,
      code: err?.code,
      stack: err?.stack
    });
    if (err?.message?.toLowerCase().includes('network') || err?.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const cached = storage.getItem<Lesson[] | null>(CACHE_KEY, null);
      if (cached) {
        console.log("[Firestore] Error fallback - returning cached lessons");
        return cached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during fallback:", e);
    }
    console.log("[Firestore] Error fallback - returning local mock data");
    return academyLessons;
  }
}
