import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Settings from '../Settings';
import { BrowserRouter } from 'react-router-dom';
import { useThemeStore } from '../../store/useAppStore';

describe('Settings Page', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('light');
  });

  const renderSettings = () => {
    return render(
      <BrowserRouter>
        <Settings />
      </BrowserRouter>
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
    const btn10 = screen.getByText('10s');
    const btn15 = screen.getByText('15s');
    const btn30 = screen.getByText('30s');
    
    expect(btn10).toBeInTheDocument();
    expect(btn15).toBeInTheDocument();
    expect(btn30).toBeInTheDocument();
    
    fireEvent.click(btn10);
    // You could verify the store updated via useProgressStore
  });

  it('Reset Onboarding button exists', () => {
    renderSettings();
    expect(screen.getByText(/Reset Onboarding/i)).toBeInTheDocument();
  });
});
