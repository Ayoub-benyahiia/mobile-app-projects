import { create } from 'zustand';
import { persist, StateStorage, createJSONStorage } from 'zustand/middleware';
import { storage } from '../lib/storage';
import { UserData, UserProgress, Paper, OrigamiPattern } from '../types';
import { fetchPatterns, syncCompletePattern } from '../services/patternService';
import { syncCompleteLesson } from '../services/lessonService';
import { syncCompleteQuiz } from '../services/quizService';
import { syncQueue } from '../lib/syncQueue';
import { syncManager } from '../lib/syncManager';

import { StatusBar, Style } from '@capacitor/status-bar';

// --- STORAGE ADAPTER ---
// Wraps our IDB `storage.ts` to be compatible with Zustand while maintaining legacy data shapes.
const zustandStorage: StateStorage = {
  getItem: (name) => {
    const raw = storage.getItem(name, null);
    if (!raw) return null;
    return JSON.stringify({ state: raw, version: 0 });
  },
  setItem: (name, value) => {
    try {
      const parsed = JSON.parse(value);
      storage.setItem(name, parsed.state);
    } catch (e) {
      console.error('Zustand persist setItem error:', e);
    }
  },
  removeItem: (name) => {
    storage.removeItem(name);
  }
};

const persistOptions = <T>(name: string) => ({
  name,
  storage: createJSONStorage<T>(() => zustandStorage),
});

// --- PROGRESS & SETTINGS STORE (Legacy 'oristep_data_v1') ---
interface ProgressStore extends UserData {
  toggleFavorite: (patternId: string) => void;
  updateProgress: (patternId: string, currentStepIndex: number, totalSteps: number, markCompleted?: boolean, timeTaken?: number) => void;
  resetProgress: (patternId: string) => void;
  resetAllProgress: () => void;
  resetFavorites: () => void;
  resetStash: () => void;
  resetAllData: () => void;

  setAutoAdvanceInterval: (seconds: number) => void;
  updateSettings: (settings: Partial<UserData['settings']>) => void;
  completeLesson: (lessonId: string, xpReward: number) => void;
  completeQuiz: (quizId: string, score: number, xpReward: number) => void;
}

const defaultUserData: UserData = {
  favorites: [],
  progress: {},
  stash: { squareCount: 10, colors: ['#ffffff'] },
  settings: { 
    autoAdvanceInterval: 0,
    dailyReminders: false,
    reminderTime: { hour: 9, minute: 0 },
    streakWarnings: false
  },
  academy: {
    completedLessons: [],
    quizScores: {},
    totalXP: 0,
  },
};

export const useProgressStore = create<ProgressStore>()(
  persist(
    (set, get) => ({
      ...defaultUserData,
      
      toggleFavorite: (patternId) => set((state) => ({
        favorites: state.favorites.includes(patternId)
          ? state.favorites.filter(id => id !== patternId)
          : [...state.favorites, patternId]
      })),

      updateProgress: (patternId, currentStepIndex, totalSteps, markCompleted = false, timeTaken) => {
        // Use local date string to match streak.ts calculations (fixes H4 timezone mismatch)
        const d = new Date();
        const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const dates = storage.getItem<string[]>('oristep:activityDates', []);
        if (!dates.includes(today)) {
          // Clone array to produce a new reference so React detects the state change (fixes C4)
          const updated = [...dates, today].sort();
          storage.setItem('oristep:activityDates', updated);
          window.dispatchEvent(new Event('oristep-activity'));
        }

        set((state) => {
          const existing = state.progress[patternId];
          const validStepIndex = Math.max(0, Math.min(currentStepIndex, totalSteps - 1));
          const completed = markCompleted || (existing?.completed && !markCompleted);
          const completedDate = (markCompleted && !existing?.completed) ? Date.now() : existing?.completedDate;
          
          const newProgress: UserProgress = {
            patternId,
            currentStepIndex: validStepIndex,
            lastAccessed: Date.now(),
            completed,
          };
          
          if (completedDate !== undefined) newProgress.completedDate = completedDate;
          
          if (completed && timeTaken) {
            newProgress.bestTime = (!existing?.bestTime || timeTaken < existing.bestTime) ? timeTaken : existing.bestTime;
          } else if (existing?.bestTime) {
            newProgress.bestTime = existing.bestTime;
          }

          if (completed) {
            syncCompletePattern(patternId, newProgress).catch(console.error);
          }

          return {
            progress: { ...state.progress, [patternId]: newProgress }
          };
        });
      },

      resetProgress: (patternId) => set((state) => {
        const newProgress = { ...state.progress };
        delete newProgress[patternId];
        return { progress: newProgress };
      }),

      resetAllProgress: () => set({ progress: {} }),
      resetFavorites: () => set({ favorites: [] }),
      resetStash: () => set({ stash: defaultUserData.stash }),
      resetAllData: () => {
        set(defaultUserData);
        const keys = Object.keys(localStorage);
        keys.forEach(k => {
          if (k.startsWith('oristep')) storage.removeItem(k);
        });
        window.location.reload();
      },



      setAutoAdvanceInterval: (seconds) => set((state) => ({
        settings: { ...state.settings, autoAdvanceInterval: seconds }
      })),

      updateSettings: (newSettings) => set((state) => ({
        settings: { ...state.settings, ...newSettings }
      })),

      completeLesson: (lessonId, xpReward) => set((state) => {
        const academy = state.academy || defaultUserData.academy;
        if (academy.completedLessons.includes(lessonId)) return state;
        
        syncCompleteLesson(lessonId, xpReward).catch(console.error);
        
        return {
          academy: {
            ...academy,
            completedLessons: [...academy.completedLessons, lessonId],
            totalXP: academy.totalXP + xpReward,
          }
        };
      }),

      completeQuiz: (quizId, score, xpReward) => set((state) => {
        const academy = state.academy || defaultUserData.academy;
        const previousScore = academy.quizScores?.[quizId] || 0;
        
        let newTotalXP = academy.totalXP;
        // Reward XP if they haven't gotten a perfect score before, and they are improving,
        // or just keep it simple: give XP if previous score was 0 and new score is > 0
        if (previousScore === 0 && score > 0) {
            newTotalXP += xpReward;
        }

        syncCompleteQuiz(quizId, score, xpReward).catch(console.error);

        return {
          academy: {
            ...academy,
            quizScores: {
              ...academy.quizScores,
              [quizId]: Math.max(previousScore, score),
            },
            totalXP: newTotalXP,
          }
        };
      })
    }),
    persistOptions<ProgressStore>('oristep_data_v1')
  )
);

// --- PAPER STASH STORE ---
const createPaperId = () => globalThis.crypto?.randomUUID?.() ?? `paper-${Date.now()}`;

interface PaperStashStore {
  papers: Paper[];
  addPaper: (paper: Omit<Paper, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updatePaper: (id: string, updates: Partial<Paper>) => void;
  deletePaper: (id: string) => void;
  resetPaperStash: () => void;
}

export const usePaperStashStore = create<PaperStashStore>()(
  persist(
    (set) => ({
      papers: [],
      addPaper: (paperData) => set((state) => {
        const now = Date.now();
        const newPapers = [{ ...paperData, id: createPaperId(), createdAt: now, updatedAt: now }, ...state.papers];
        
        const action = {
          id: `stash_add_${now}`,
          type: 'UPDATE_STASH' as const,
          payload: newPapers,
          timestamp: now,
          synced: false
        };
        syncQueue.addToQueue(action).then(() => syncManager.processQueue()).catch(console.error);
        
        return { papers: newPapers };
      }),
      updatePaper: (id, updates) => set((state) => {
        const newPapers = state.papers.map(p => p.id === id ? { ...p, ...updates, updatedAt: Date.now() } : p);
        
        const action = {
          id: `stash_update_${Date.now()}`,
          type: 'UPDATE_STASH' as const,
          payload: newPapers,
          timestamp: Date.now(),
          synced: false
        };
        syncQueue.addToQueue(action).then(() => syncManager.processQueue()).catch(console.error);
        
        return { papers: newPapers };
      }),
      deletePaper: (id) => set((state) => {
        const newPapers = state.papers.filter(p => p.id !== id);
        
        const action = {
          id: `stash_del_${Date.now()}`,
          type: 'UPDATE_STASH' as const,
          payload: newPapers,
          timestamp: Date.now(),
          synced: false
        };
        syncQueue.addToQueue(action).then(() => syncManager.processQueue()).catch(console.error);
        
        return { papers: newPapers };
      }),
      resetPaperStash: () => set({ papers: [] })
    }),
    persistOptions<PaperStashStore>('oristep:paperStash')
  )
);

// --- THEME STORE ---
type Theme = 'light' | 'dark';
interface ThemeStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

function applyTheme(theme: Theme) {
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
    try {
      StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#09090b' }).catch(() => {});
    } catch {}
  } else {
    document.documentElement.classList.remove('dark');
    try {
      StatusBar.setStyle({ style: Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#F9F7F4' }).catch(() => {});
    } catch {}
  }
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      theme: 'light',
      setTheme: (newTheme) => {
        applyTheme(newTheme);
        set({ theme: newTheme });
      }
    }),
    persistOptions<ThemeStore>('oristep:theme')
  )
);

// Initial theme application on app load
applyTheme(useThemeStore.getState().theme);

// --- PATTERN STORE ---
interface PatternStore {
  patterns: OrigamiPattern[];
  isLoading: boolean;
  error: string | null;
  fetchPatterns: () => Promise<void>;
  getPatternById: (id: string) => OrigamiPattern | undefined;
  getPatternBySlug: (slug: string) => OrigamiPattern | undefined;
}

export const usePatternStore = create<PatternStore>((set, get) => ({
  patterns: [],
  isLoading: false,
  error: null,
  fetchPatterns: async () => {
    if (get().patterns.length > 0) return;
    set({ isLoading: true, error: null });
    try {
      const patterns = await fetchPatterns();
      set({ patterns, isLoading: false });
    } catch (err: any) {
      set({ error: err.message || 'Failed to fetch patterns', isLoading: false });
    }
  },
  getPatternById: (id: string) => get().patterns.find(p => p.id === id),
  getPatternBySlug: (slug: string) => get().patterns.find(p => p.slug === slug),
}));
