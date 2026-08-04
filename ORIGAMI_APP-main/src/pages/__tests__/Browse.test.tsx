import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Browse from '../Browse';
import { BrowserRouter } from 'react-router-dom';
import * as patternService from '../../services/patternService';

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
  beforeEach(() => {
    vi.clearAllMocks();
    (patternService.fetchPatterns as any).mockResolvedValue(mockPatterns);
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
    
    expect(await screen.findByText('Jumping Frog')).toBeInTheDocument();
    expect(screen.queryByText('Lotus')).not.toBeInTheDocument();
  });

  it('click "Animals" filter shows only animals', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog'); // wait for load
    
    const btn = screen.getByText('Animals');
    fireEvent.click(btn);
    
    expect(screen.getByText('Jumping Frog')).toBeInTheDocument();
    expect(screen.getByText('Dog')).toBeInTheDocument();
    expect(screen.queryByText('Lotus')).not.toBeInTheDocument();
  });

  it('click "Flowers" filter shows only flowers', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');
    
    fireEvent.click(screen.getByText('Flowers'));
    
    expect(screen.getByText('Lotus')).toBeInTheDocument();
    expect(screen.getByText('Rose')).toBeInTheDocument();
    expect(screen.queryByText('Jumping Frog')).not.toBeInTheDocument();
  });
  
  it('click "Traditional" filter shows only traditional', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');
    
    fireEvent.click(screen.getByText('Traditional'));
    
    expect(screen.getByText('Crane')).toBeInTheDocument();
    expect(screen.queryByText('Dog')).not.toBeInTheDocument();
  });

  it('click "All" shows all patterns', async () => {
    renderBrowse();
    await screen.findByText('Jumping Frog');
    
    fireEvent.click(screen.getByText('Animals'));
    expect(screen.queryByText('Lotus')).not.toBeInTheDocument();
    
    fireEvent.click(screen.getByText('All'));
    expect(screen.getByText('Lotus')).toBeInTheDocument();
    expect(screen.getByText('Jumping Frog')).toBeInTheDocument();
  });
});
