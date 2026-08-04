import { collection, getDocs } from "firebase/firestore";
import { db } from '../lib/firebase';
import { Quiz, QuizQuestion, QuizOption } from '../types';
import { storage } from '../lib/storage';
import { academyQuizzes } from '../data/academyData';
import { syncQueue } from '../lib/syncQueue';
import { syncManager } from '../lib/syncManager';

const isDev = import.meta.env.DEV;

export async function getQuizzes(): Promise<Quiz[]> {
  const CACHE_KEY = 'oristep_cache_quizzes';

  // Stale-while-revalidate: return cached data immediately for fast UI,
  // then refresh cache in the background for next load (fixes H1 permanent cache-lock)
  const cached = storage.getItem<Quiz[] | null>(CACHE_KEY, null);
  if (cached && cached.length > 0) {
    if (isDev) console.log("[Firestore] Cache hit - returning cached quizzes, refreshing in background");
    // Fire background refresh (non-blocking)
    fetchFreshQuizzes(CACHE_KEY).catch(err => {
      if (isDev) console.warn("[Firestore] Background quiz refresh failed:", err);
    });
    return cached;
  }

  if (isDev) console.log("[Firestore] Starting getQuizzes()");
  
  if (!db) {
    if (isDev) console.log("[Firestore] Database not initialized, falling back to local mock data");
    return academyQuizzes;
  }

  try {
    if (isDev) console.log("[Firestore] Querying quizzes collection");
    const quizzesRef = collection(db, 'quizzes');
    const querySnapshot = await getDocs(quizzesRef);

    if (isDev) console.log(`[Firestore] Query completed, found ${querySnapshot.docs.length} documents`);

    if (querySnapshot.empty) {
      if (isDev) console.warn("[Firestore] No quizzes found in database, falling back to local mock data");
      return academyQuizzes;
    }

    const mappedQuizzes: Quiz[] = querySnapshot.docs.map(doc => {
      const raw = doc.data();
      
      // Parse XP field (handle both number and string like "10 XP")
      let xpValue = raw.xp || raw.points || 10;
      if (typeof xpValue === 'string') {
        const parsed = parseInt(xpValue.replace(/\D/g, ''));
        xpValue = isNaN(parsed) ? 10 : parsed;
      }

      // Map questions from Firestore structure
      const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
      const mappedQuestions: QuizQuestion[] = rawQuestions.map((q: Record<string, unknown>, qIdx: number) => {
        // Convert options array of strings to QuizOption objects
        const rawOptions = Array.isArray(q.options) ? q.options : [];
        const correctIndex = (q.correctOptionIndex as number) ?? 0;
        
        const mappedOptions: QuizOption[] = rawOptions.map((optText: unknown, optIdx: number) => ({
          id: `${doc.id}-q${qIdx}-opt${optIdx}`,
          text: typeof optText === 'string' ? optText : ((optText as Record<string, string>)?.text || (optText as Record<string, string>)?.label || String(optText)),
          isCorrect: optIdx === correctIndex,
          explanation: (q.explanation as string) || undefined,
        }));

        return {
          id: (q.id as string) || `${doc.id}-q${qIdx}`,
          question: (q.question as string) || (q.text as string) || (q.title as string) || '',
          text: (q.text as string) || undefined,
          options: mappedOptions,
          correctOptionIndex: correctIndex,
          explanation: (q.explanation as string) || undefined,
        };
      });

      return {
        id: doc.id,
        title: raw.title || raw.question || raw.text || "Quiz Origami",
        question: raw.question || raw.text || raw.title || "",
        description: raw.description || raw.question || raw.text || "",
        options: Array.isArray(raw.options) ? raw.options : [],
        correctOptionIndex: raw.correctOptionIndex ?? 0,
        explanation: raw.explanation || "",
        category: raw.category || undefined,
        xp: xpValue,
        xpReward: raw.xpReward || undefined,
        questions: mappedQuestions,
      };
    });

    // Cache the fresh data
    storage.setItem(CACHE_KEY, mappedQuizzes);
    if (isDev) console.log(`[Firestore] Successfully fetched and cached ${mappedQuizzes.length} quizzes`);
    return mappedQuizzes;

  } catch (err: unknown) {
    const error = err as Error & { code?: string };
    console.error("[Firestore] Error fetching quizzes:", error.message);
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
      const fallbackCached = storage.getItem<Quiz[] | null>(CACHE_KEY, null);
      if (fallbackCached) {
        if (isDev) console.log("[Firestore] Error fallback - returning cached quizzes");
        return fallbackCached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during fallback:", e);
    }
    if (isDev) console.log("[Firestore] Error fallback - returning local mock data");
    return academyQuizzes;
  }
}

// Background refresh helper for stale-while-revalidate pattern
async function fetchFreshQuizzes(CACHE_KEY: string): Promise<void> {
  if (!db) return;
  try {
    const quizzesRef = collection(db, 'quizzes');
    const querySnapshot = await getDocs(quizzesRef);
    if (!querySnapshot.empty) {
      const mappedQuizzes: Quiz[] = querySnapshot.docs.map(doc => {
        const raw = doc.data();
        let xpValue = raw.xp || raw.points || 10;
        if (typeof xpValue === 'string') {
          const parsed = parseInt(xpValue.replace(/\D/g, ''));
          xpValue = isNaN(parsed) ? 10 : parsed;
        }
        const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
        const mappedQuestions: QuizQuestion[] = rawQuestions.map((q: Record<string, unknown>, qIdx: number) => {
          const rawOptions = Array.isArray(q.options) ? q.options : [];
          const correctIndex = (q.correctOptionIndex as number) ?? 0;
          const mappedOptions: QuizOption[] = rawOptions.map((optText: unknown, optIdx: number) => ({
            id: `${doc.id}-q${qIdx}-opt${optIdx}`,
            text: typeof optText === 'string' ? optText : ((optText as Record<string, string>)?.text || (optText as Record<string, string>)?.label || String(optText)),
            isCorrect: optIdx === correctIndex,
            explanation: (q.explanation as string) || undefined,
          }));
          return {
            id: (q.id as string) || `${doc.id}-q${qIdx}`,
            question: (q.question as string) || (q.text as string) || (q.title as string) || '',
            text: (q.text as string) || undefined,
            options: mappedOptions,
            correctOptionIndex: correctIndex,
            explanation: (q.explanation as string) || undefined,
          };
        });
        return {
          id: doc.id,
          title: raw.title || raw.question || raw.text || "Quiz Origami",
          question: raw.question || raw.text || raw.title || "",
          description: raw.description || raw.question || raw.text || "",
          options: Array.isArray(raw.options) ? raw.options : [],
          correctOptionIndex: raw.correctOptionIndex ?? 0,
          explanation: raw.explanation || "",
          category: raw.category || undefined,
          xp: xpValue,
          xpReward: raw.xpReward || undefined,
          questions: mappedQuestions,
        };
      });
      storage.setItem(CACHE_KEY, mappedQuizzes);
      if (isDev) console.log(`[Firestore] Background refresh: cached ${mappedQuizzes.length} quizzes`);
    }
  } catch (err) {
    if (isDev) console.warn("[Firestore] Background quiz refresh error:", err);
  }
}

export async function getQuizById(id: string): Promise<Quiz | null> {
  try {
    const quizzes = await getQuizzes();
    return quizzes.find(q => q.id === id) || null;
  } catch (err) {
    console.error("[Firestore] Error fetching quiz by id:", err);
    return null;
  }
}

export async function syncCompleteQuiz(quizId: string, score: number, xpReward: number) {
  const action = {
    id: `quiz_${quizId}_${Date.now()}`,
    type: 'COMPLETE_QUIZ' as const,
    payload: { quizId, score, xpReward },
    timestamp: Date.now(),
    synced: false
  };
  await syncQueue.addToQueue(action);
  syncManager.processQueue();
}
