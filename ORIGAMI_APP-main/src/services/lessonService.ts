import { collection, getDocs } from "firebase/firestore";
import { db, authPromise } from '../lib/firebase';
import { Lesson } from '../types';
import { storage } from '../lib/storage';
import { academyLessons } from '../data/academyData';

import { withTimeout } from '../lib/withTimeout';

const CACHE_KEY = 'oristep_cache_lessons';
let refresh: Promise<Lesson[]> | undefined;

export async function getLessons(): Promise<Lesson[]> {
  const rawCache = storage.getItem<unknown>(CACHE_KEY, null);
  const cached = Array.isArray(rawCache)
    ? rawCache.filter((entry): entry is Lesson => entry && typeof entry.id === 'string' && typeof entry.title === 'string')
    : [];
  refresh ??= fetchFreshLessons().catch(error => {
    console.error('[Firestore] Could not refresh lessons', error);
    return academyLessons;
  }).finally(() => { refresh = undefined; });
  return cached.length ? cached : refresh;
}

async function fetchFreshLessons(): Promise<Lesson[]> {
  if (!db) return academyLessons;
  const reference = collection(db, 'lessons');
  const snapshot = await withTimeout((async () => {
    await withTimeout(authPromise, 'Firebase anonymous sign-in', 8500);
    return getDocs(reference);
  })(), 'Firestore lessons query');
  if (snapshot.empty) return academyLessons;

  const mappedLessons: Lesson[] = snapshot.docs.map(doc => {
    const data = doc.data();

    // Image field fallback chain: imageUrl -> thumbnailUrl -> coverImage
    const rawImage = data.imageUrl || data.thumbnailUrl || data.coverImage;
    const image = (typeof rawImage === 'string' && rawImage.trim().length > 0) ? rawImage.trim() : undefined;

    // Duration/readTime fallback
    const duration = data.duration || data.readTime || data.readingTimeMinutes
      ? `${data.readingTimeMinutes || 5} min`
      : '5 min';

    const readingTimeMinutes = parseInt(String(data.readingTimeMinutes ?? data.readTime ?? 5), 10) || 5;

    return {
      id: doc.id,
      title: typeof data.title === 'string' ? data.title : '',
      category: (data.category || 'FOLD_SYMBOLS') as Lesson['category'],
      description: typeof data.description === 'string' ? data.description : undefined,
      readingTimeMinutes: readingTimeMinutes,
      duration: duration,
      imageUrl: image,
      coverImage: typeof data.coverImage === 'string' ? data.coverImage : undefined,
      thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : undefined,
      content: typeof data.content === 'string' ? data.content : '',
      xpReward: Number(data.xpReward || data.xp || 50),
    };
  });

  storage.setItem(CACHE_KEY, mappedLessons);
  return mappedLessons;
}
