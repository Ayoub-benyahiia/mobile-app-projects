import { collection, getDocs } from "firebase/firestore";
import { db, authPromise } from '../lib/firebase';
import { Quiz, QuizQuestion, QuizOption } from '../types';
import { storage } from '../lib/storage';
import { academyQuizzes } from '../data/academyData';

import { withTimeout } from '../lib/withTimeout';

const CACHE_KEY = 'oristep_cache_quizzes';
let refresh: Promise<Quiz[]> | undefined;

export async function getQuizzes(): Promise<Quiz[]> {
  const rawCache = storage.getItem<unknown>(CACHE_KEY, null);
  const cached = Array.isArray(rawCache)
    ? rawCache.filter((entry): entry is Quiz => entry && typeof entry.id === 'string' && typeof entry.title === 'string')
    : [];
  refresh ??= fetchFreshQuizzes().catch(error => {
    console.error('[Firestore] Could not refresh quizzes', error);
    return academyQuizzes;
  }).finally(() => { refresh = undefined; });
  return cached.length ? cached : refresh;
}

async function fetchFreshQuizzes(): Promise<Quiz[]> {
  if (!db) return academyQuizzes;
  const reference = collection(db, 'quizzes');
  const snapshot = await withTimeout((async () => {
    await withTimeout(authPromise, 'Firebase anonymous sign-in', 8500);
    return getDocs(reference);
  })(), 'Firestore quizzes query');
  if (snapshot.empty) return academyQuizzes;

  const mappedQuizzes: Quiz[] = snapshot.docs.map(doc => {
    const raw = doc.data();

    // Parse XP field (handle both number and string like "10 XP")
    let xpValue = raw.xp || raw.points || 10;
    if (typeof xpValue === 'string') {
      const parsed = parseInt(xpValue.replace(/\D/g, ''));
      xpValue = isNaN(parsed) ? 10 : parsed;
    }

    // Map questions from Firestore structure
    const rawQuestions = Array.isArray(raw.questions)
      ? raw.questions.filter(q => q && typeof q === 'object' && Array.isArray(q.options) && q.options.length > 0)
      : [];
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

  storage.setItem(CACHE_KEY, mappedQuizzes);
  return mappedQuizzes;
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
