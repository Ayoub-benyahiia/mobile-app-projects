import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useProgressStore, usePaperStashStore, useThemeStore } from '../useAppStore';

// Mock storage
vi.mock('../../lib/storage', () => ({
  storage: {
    getItem: vi.fn((key, def) => def),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clearAll: vi.fn(),
  }
}));

// Mock pattern service
vi.mock('../../services/patternService', () => ({
  fetchPatterns: vi.fn().mockResolvedValue([]),
}));

// Mock academy services
vi.mock('../../services/lessonService', () => ({
  getLessons: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../services/quizService', () => ({
  getQuizzes: vi.fn().mockResolvedValue([]),
}));

describe('Zustand Stores', () => {
  beforeEach(() => {
    useProgressStore.getState().resetAllData();
    usePaperStashStore.getState().resetPaperStash();
    vi.clearAllMocks();
  });

  describe('useProgressStore', () => {
    it('toggles favorites correctly', () => {
      const store = useProgressStore.getState();
      expect(store.favorites).toEqual([]);
      
      store.toggleFavorite('pattern-1');
      expect(useProgressStore.getState().favorites).toContain('pattern-1');
      
      useProgressStore.getState().toggleFavorite('pattern-1');
      expect(useProgressStore.getState().favorites).not.toContain('pattern-1');
    });

    it('completes lesson and adds XP', () => {
      const store = useProgressStore.getState();
      expect(store.academy.totalXP).toBe(0);
      expect(store.academy.completedLessons).toEqual([]);
      
      store.completeLesson('lesson-1', 50);
      
      const updated = useProgressStore.getState();
      expect(updated.academy.totalXP).toBe(50);
      expect(updated.academy.completedLessons).toContain('lesson-1');
      
      // Should not add XP again if lesson is already completed
      updated.completeLesson('lesson-1', 50);
      expect(useProgressStore.getState().academy.totalXP).toBe(50);
    });
  });

  describe('useThemeStore', () => {
    it('toggles between light and dark themes', () => {
      // Setup initial state
      const store = useThemeStore.getState();
      
      store.setTheme('dark');
      expect(useThemeStore.getState().theme).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      
      useThemeStore.getState().setTheme('light');
      expect(useThemeStore.getState().theme).toBe('light');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
  });

  describe('usePaperStashStore', () => {
    it('adds and removes paper', () => {
      const store = usePaperStashStore.getState();
      expect(store.papers).toEqual([]);
      
      store.addPaper({ color: '#ff0000', size: '15x15', type: 'kami', quantity: 10 });
      
      const afterAdd = usePaperStashStore.getState();
      expect(afterAdd.papers).toHaveLength(1);
      expect(afterAdd.papers[0].color).toBe('#ff0000');
      
      const paperId = afterAdd.papers[0].id;
      
      afterAdd.updatePaper(paperId, { quantity: 8 });
      expect(usePaperStashStore.getState().papers[0].quantity).toBe(8);
      
      usePaperStashStore.getState().deletePaper(paperId);
      expect(usePaperStashStore.getState().papers).toHaveLength(0);
    });
  });
});
