import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Home from '../Home';
import { BrowserRouter } from 'react-router-dom';
import { useProgressStore } from '../../store/useAppStore';

vi.mock('../../services/patternService', () => ({
  fetchPatterns: vi.fn().mockResolvedValue([
    { id: '1', slug: 'jumping-frog', title: 'Jumping Frog', difficulty: 'Beginner' }
  ]),
}));

describe('Home Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const store = useProgressStore.getState();
    store.resetAllData();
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
    // Assuming "1" for streak since we updated progress today
    expect(await screen.findByText('1')).toBeInTheDocument();
  });

  it('recently completed patterns appear', async () => {
    renderHome();
    // Since we completed jumping frog, it should appear in recent
    expect(await screen.findByText('Jumping Frog')).toBeInTheDocument();
  });

  it('daily fold section visible', async () => {
    renderHome();
    expect(screen.getByText(/Daily Fold/i)).toBeInTheDocument();
  });

  it('XP level displays', async () => {
    renderHome();
    expect(screen.getByText(/XP/)).toBeInTheDocument();
    expect(screen.getByText(/100/)).toBeInTheDocument();
  });
});
