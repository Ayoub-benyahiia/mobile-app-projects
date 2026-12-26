import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Settings } from '../Settings';
import { BrowserRouter } from 'react-router-dom';
import { useThemeStore } from '../../store/useAppStore';
import { AchievementProvider } from '../../context/AchievementContext';

describe('Settings Page', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('light');
  });

  const renderSettings = () => {
    return render(
      <AchievementProvider>
        <BrowserRouter>
          <Settings />
        </BrowserRouter>
      </AchievementProvider>
    );
  };

  it('click "Dark" -> theme changes to dark', () => {
    renderSettings();
    const darkBtn = screen.getByText('Dark');
    fireEvent.click(darkBtn);
    expect(useThemeStore.getState().theme).toBe('dark');
  });

  it('click "Light" -> theme changes to light', () => {
    useThemeStore.getState().setTheme('dark');
    renderSettings();
    const lightBtn = screen.getByText('Light');
    fireEvent.click(lightBtn);
    expect(useThemeStore.getState().theme).toBe('light');
  });

  it('Auto-Advance buttons are clickable', () => {
    renderSettings();
    // Settings offers Off / 15s / 30s / 45s / 1m
    const btn15 = screen.getByText('15s');
    const btn30 = screen.getByText('30s');
    const btnOff = screen.getByText('Off');

    expect(btn15).toBeInTheDocument();
    expect(btn30).toBeInTheDocument();
    expect(btnOff).toBeInTheDocument();

    fireEvent.click(btn15);
    // You could verify the store updated via useProgressStore
  });

  it('Reset Onboarding button exists', () => {
    renderSettings();
    expect(screen.getByText(/Reset Onboarding/i)).toBeInTheDocument();
  });

  it('renders About, Privacy Policy link, and Contact modal with email & copy action', () => {
    renderSettings();
    expect(screen.getByText('Version 1.0.1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute('href', '/privacy-policy');

    fireEvent.click(screen.getByRole('button', { name: /About Oristep/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: /Contact \/ Feedback/i }));
    expect(screen.getByRole('link', { name: 'ouhsineabdelali@gmail.com' })).toHaveAttribute('href', 'mailto:ouhsineabdelali@gmail.com');
    expect(screen.getByRole('button', { name: /Copy Email/i })).toBeInTheDocument();
  });
});
