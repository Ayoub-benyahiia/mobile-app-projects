import { useEffect } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * Reusable hook to intercept Android hardware back button when a modal/sheet is open.
 * Dismisses the modal via `onClose()` instead of navigating away.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen || !Capacitor.isNativePlatform()) return;

    const listener = CapApp.addListener('backButton', () => {
      onClose();
    });

    return () => {
      listener.then(h => h.remove());
    };
  }, [isOpen, onClose]);
}
