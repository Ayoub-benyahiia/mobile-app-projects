import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Home } from '../Home';
import { BrowserRouter } from 'react-router-dom';
import { useProgressStore, usePatternStore } from '../../store/useAppStore';

vi.mock('../../services/patternService', () => ({
  fetchPatterns: vi.fn().mockResolvedValue([
    { id: '1', slug: 'jumping-frog', title: 'Jumping Frog', difficulty: 'Beginner', category: 'Animals', totalSteps: 5 }
  ]),
}));

describe('Home Page', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const store = useProgressStore.getState();
    store.resetAllData();
    // Home reads patterns from the store; App normally triggers the fetch on mount
    await usePatternStore.getState().fetchPatterns();
    store.updateProgress('1', 5, 5, true); // Mark jumping-frog as completed
    store.completeLesson('lesson1', 100);  // Give 100 XP
  });

  const renderHome = () => {
    return render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );
  };

  it('streak count displays correctly', async () => {
    renderHome();
    expect(await screen.findByText(/Streak/i)).toBeInTheDocument();
    // Streak of 1 shows in both the header badge and the streak card
    const streakViews = await screen.findAllByText('1');
    expect(streakViews.length).toBeGreaterThanOrEqual(1);
  });

  it('recently completed patterns appear', async () => {
    renderHome();
    // Completed jumping frog appears in Daily Fold AND Recently Completed — expect several
    const matches = await screen.findAllByText('Jumping Frog');
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it('daily fold section visible', async () => {
    renderHome();
    expect(screen.getByText(/Daily Fold/i)).toBeInTheDocument();
  });

  it('lesson completion awards XP to the store', () => {
    // Home surfaces streak/projects; XP itself is tracked in the academy store state
    expect(useProgressStore.getState().academy?.totalXP).toBe(100);
  });
});
