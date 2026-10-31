import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * Stack of ids for currently open modals that handle the Android back button themselves.
 *
 * Capacitor broadcasts `backButton` to ALL registered listeners, so without coordination
 * an open modal would close AND the global handler in App.tsx would navigate back at the
 * same time. While this stack is non-empty:
 *  - the global handler skips navigation entirely (see `isModalHandlingBack`),
 *  - only the top-most modal on the stack responds and closes.
 */
let openModalStack: symbol[] = [];

/** Returns true while any open modal is intercepting the Android back button. */
export function isModalHandlingBack(): boolean {
  return openModalStack.length > 0;
}

/**
 * Reusable hook to intercept Android hardware back button when a modal/sheet is open.
 * Dismisses the modal via `onClose()` instead of navigating away.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void) {
  // Keep onClose in a ref so the listener is registered once per open/close cycle
  // instead of being torn down and re-added on every parent re-render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen || !Capacitor.isNativePlatform()) return;

    const id = Symbol('modal-back');
    openModalStack.push(id);

    const listener = CapApp.addListener('backButton', () => {
      // Only the top-most open modal consumes the back press
      if (openModalStack[openModalStack.length - 1] === id) {
        onCloseRef.current();
      }
    });

    return () => {
      listener.then(h => h.remove());
      openModalStack = openModalStack.filter(entry => entry !== id);
    };
  }, [isOpen]);
}
