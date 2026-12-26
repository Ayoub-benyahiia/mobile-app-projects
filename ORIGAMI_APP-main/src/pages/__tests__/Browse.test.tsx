import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Browse } from '../Browse';
import { BrowserRouter } from 'react-router-dom';
import * as patternService from '../../services/patternService';
import { usePatternStore } from '../../store/useAppStore';

vi.mock('../../services/patternService', () => ({
  fetchPatterns: vi.fn(),
}));

const mockPatterns = [
  { id: '1', slug: 'jumping-frog', title: 'Jumping Frog', category: 'Animals', difficulty: 'Beginner' },
  { id: '2', slug: 'lotus', title: 'Lotus', category: 'Flowers', difficulty: 'Intermediate' },
  { id: '3', slug: 'crane', title: 'Crane', category: 'Traditional', difficulty: 'Intermediate' },
  { id: '4', slug: 'dog', title: 'Dog', category: 'Animals', difficulty: 'Beginner' },
  { id: '5', slug: 'rose', title: 'Rose', category: 'Flowers', difficulty: 'Advanced' },
];

describe('Browse Page', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (patternService.fetchPatterns as any).mockResolvedValue(mockPatterns);
    // Browse reads patterns from the store; App normally triggers the fetch on mount
    await usePatternStore.getState().fetchPatterns();
  });

  const renderBrowse = () => {
    return render(
      <BrowserRouter>
        <Browse />
      </BrowserRouter>
    );
  };

  it('renders correctly and fetches patterns', async () => {
    renderBrowse();
    expect(await screen.findByText('Jumping Frog')).toBeInTheDocument();
  });

  it('search "frog" shows Jumping Frog', async () => {
    renderBrowse();
    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: 'frog' } });

    // Search is debounced (300ms) — wait for the filter to apply
    await waitFor(() => expect(screen.queryByText('Lotus')).not.toBeInTheDocument(), { timeout: 1500 });
    expect(screen.getByText('Jumping Frog')).toBeInTheDocument();
  });

  it('click "Animals" filter shows only animals', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog'); // wait for load

    // Category names also appear as card badges (spans) — query the filter chips by role
    fireEvent.click(screen.getByRole('button', { name: 'Animals' }));

    expect(screen.getByText('Jumping Frog')).toBeInTheDocument();
    expect(screen.getByText('Dog')).toBeInTheDocument();
    expect(screen.queryByText('Lotus')).not.toBeInTheDocument();
  });

  it('click "Flowers" filter shows only flowers', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');

    fireEvent.click(screen.getByRole('button', { name: 'Flowers' }));

    expect(screen.getByText('Lotus')).toBeInTheDocument();
    expect(screen.getByText('Rose')).toBeInTheDocument();
    expect(screen.queryByText('Jumping Frog')).not.toBeInTheDocument();
  });

  it('click "Traditional" filter shows only traditional', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');

    fireEvent.click(screen.getByRole('button', { name: 'Traditional' }));

    expect(screen.getByText('Crane')).toBeInTheDocument();
    expect(screen.queryByText('Dog')).not.toBeInTheDocument();
  });

  it('click "All" shows all patterns', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');

    fireEvent.click(screen.getByRole('button', { name: 'Animals' }));
    expect(screen.queryByText('Lotus')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByText('Lotus')).toBeInTheDocument();
    expect(screen.getByText('Jumping Frog')).toBeInTheDocument();
  });

  it('omits empty phantom category chips and combines difficulty filter with Clear Filters', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');

    expect(screen.queryByRole('button', { name: 'Useful' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Beginner' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(screen.getByText('Rose')).toBeInTheDocument();
    expect(screen.queryByText('Jumping Frog')).not.toBeInTheDocument();

    // Combine with Animals -> 0 results -> Clear Filters restores all
    fireEvent.click(screen.getByRole('button', { name: 'Animals' }));
    expect(screen.getByText('No patterns found')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(screen.getByText('Jumping Frog')).toBeInTheDocument();
    expect(screen.getByText('Rose')).toBeInTheDocument();
  });
});
