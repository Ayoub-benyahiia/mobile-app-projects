import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { storage } from './lib/storage';
import { withTimeout } from './lib/withTimeout';
import './index.css';

function StartupComplete() {
  useEffect(() => {
    document.getElementById('startup-status')?.remove();
    document.documentElement.setAttribute('data-oristep-startup', 'ready');
  }, []);
  return null;
}

async function start() {
  const rootElement = document.getElementById('root');
  if (!rootElement) throw new Error('Missing React mount point');

  await storage.init();
  // Zustand creates and hydrates its stores while App's modules evaluate.
  const { default: App } = await withTimeout(import('./App'), 'App module load');
  createRoot(rootElement).render(
    <StrictMode>
      <App />
      <StartupComplete />
    </StrictMode>,
  );

  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) {
      const { registerSW } = await import('virtual:pwa-register');
      registerSW({ immediate: true, onRegisterError: error => console.warn('[PWA] Registration failed', error) });
    }
  } catch (error) {
    console.warn('[PWA] Setup failed', error);
  }
}

void start().catch(error => {
  console.error('[Startup] Could not mount Oristep', error);
  const message = document.getElementById('startup-message');
  if (message) {
    message.textContent = 'Oristep could not start. Reload to try again.';
    document.documentElement.setAttribute('data-oristep-startup', 'recovery');
  }
});
