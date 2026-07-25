import { collection, getDocs } from "firebase/firestore";
import { db } from '../lib/firebase';
import { Quiz, QuizQuestion, QuizOption } from '../types';
import { storage } from '../lib/storage';
import { academyQuizzes } from '../data/academyData';

export async function getQuizzes(): Promise<Quiz[]> {
  const CACHE_KEY = 'oristep_cache_quizzes';
  console.log("[Firestore] Starting getQuizzes()");
  
  if (!db) {
    console.error("[Firestore] Database not initialized");
    console.log("[Firestore] Falling back to local mock data");
    return academyQuizzes;
  }

  try {
    console.log("[Firestore] Querying quizzes collection");
    const quizzesRef = collection(db, 'quizzes');
    const querySnapshot = await getDocs(quizzesRef);

    console.log(`[Firestore] Query completed, found ${querySnapshot.docs.length} documents`);

    if (querySnapshot.empty) {
      console.warn("[Firestore] No quizzes found in database");
      console.log("[Firestore] Falling back to local mock data");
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
      const mappedQuestions: QuizQuestion[] = rawQuestions.map((q: any, qIdx: number) => {
        // Convert options array of strings to QuizOption objects
        const rawOptions = Array.isArray(q.options) ? q.options : [];
        const correctIndex = q.correctOptionIndex ?? 0;
        
        const mappedOptions: QuizOption[] = rawOptions.map((optText: any, optIdx: number) => ({
          id: `${doc.id}-q${qIdx}-opt${optIdx}`,
          text: typeof optText === 'string' ? optText : (optText?.text || optText?.label || String(optText)),
          isCorrect: optIdx === correctIndex,
          explanation: q.explanation || undefined,
        }));

        return {
          id: q.id || `${doc.id}-q${qIdx}`,
          question: q.question || q.text || q.title || '',
          text: q.text || undefined,
          options: mappedOptions,
          correctOptionIndex: correctIndex,
          explanation: q.explanation || undefined,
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
    console.log(`[Firestore] Successfully fetched and cached ${mappedQuizzes.length} quizzes`);
    return mappedQuizzes;

  } catch (err: any) {
    console.error("[Firestore] Error fetching quizzes:", err);
    console.error("[Firestore] Error details:", {
      message: err?.message,
      code: err?.code,
      stack: err?.stack
    });
    if (err?.message?.toLowerCase().includes('network') || err?.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const cached = storage.getItem<Quiz[] | null>(CACHE_KEY, null);
      if (cached) {
        console.log("[Firestore] Error fallback - returning cached quizzes");
        return cached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during fallback:", e);
    }
    console.log("[Firestore] Error fallback - returning local mock data");
    return academyQuizzes;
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

