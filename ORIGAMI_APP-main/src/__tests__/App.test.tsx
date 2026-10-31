import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';
import { storage } from '../lib/storage';

// Firebase would otherwise attempt real network calls from the test env
vi.mock('../lib/firebase', () => ({
  db: null,
  auth: null,
  authPromise: Promise.resolve(),
}));

// App lazy-loads pages as `import('./pages/Home').then(m => ({ default: m.Home }))`,
// so the mocks must expose *named* exports. Home is a holder so the error
// boundary test can swap in a crashing component.
let HomeImpl: React.ComponentType = () => <div>Mock Home</div>;
vi.mock('../pages/Home', () => ({
  Home: (props: Record<string, unknown>) => {
    const Impl = HomeImpl;
    return <Impl {...props} />;
  },
}));
vi.mock('../pages/Onboarding', () => ({
  Onboarding: () => <div>Mock Onboarding</div>,
}));

describe('App & ErrorBoundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HomeImpl = () => <div>Mock Home</div>;
  });

  it('App renders without crashing', () => {
    // Set onboarding to true to bypass it
    storage.setItem('oristep:onboarding', { completed: true });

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
    storage.setItem('oristep:onboarding', { completed: true });

    // Temporarily make Home throw
    HomeImpl = () => {
      throw new Error('Test crash');
    };

    // Suppress React error boundary console output to keep test output clean
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<App />);

    expect(await screen.findByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/Try Again/i)).toBeInTheDocument();

    consoleError.mockRestore();
  });
});
