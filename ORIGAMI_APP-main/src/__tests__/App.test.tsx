import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';
import { storage } from '../lib/storage';
import { useProgressStore } from '../store/useAppStore';

// Mock the child components to avoid deep rendering issues in App tests
vi.mock('../pages/Home', () => ({ default: () => <div>Mock Home</div> }));
vi.mock('../pages/Onboarding', () => ({ default: () => <div>Mock Onboarding</div> }));

describe('App & ErrorBoundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('App renders without crashing', () => {
    // Set onboarding to true to bypass it
    storage.setItem('oristep:onboarding', true);
    
    render(<App />);
    // Because routes are lazy loaded, we might just see a suspense fallback or BottomNav initially
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('Onboarding shows for first-time user', async () => {
    storage.removeItem('oristep:onboarding');
    
    render(<App />);
    expect(await screen.findByText('Mock Onboarding')).toBeInTheDocument();
  });

  it('Error Boundary catches crash -> shows fallback UI', async () => {
    storage.setItem('oristep:onboarding', true);
    
    // Create a bad component that throws
    const BadComponent = () => {
      throw new Error('Test crash');
      return null;
    };

    // Temporarily mock Home to throw
    vi.mocked(await import('../pages/Home')).default = BadComponent;

    // Suppress React error boundary console output to keep test output clean
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<App />);
    
    expect(await screen.findByText(/Oops! Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/Try Again/i)).toBeInTheDocument();
    
    consoleError.mockRestore();
  });
});
