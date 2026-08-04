import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './index.css';
import { storage } from './lib/storage';
import { registerSW } from 'virtual:pwa-register';
import { Capacitor } from '@capacitor/core';

// Register Service Worker only on web — avoid conflicts inside Capacitor native WebView
if (!Capacitor.isNativePlatform()) {
  registerSW({ immediate: true });
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element not found. Make sure there is a <div id="root"> in your index.html.');
}

const root = createRoot(rootEl);

// Render initial loading state
root.render(
  <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#F9F7F4' }}>
    <div style={{ width: 40, height: 40, border: '3px solid #EBE6DE', borderTopColor: '#5A5A40', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

// Initialize storage and then render the app
storage.init().catch((err) => {
  if (import.meta.env.DEV) {
    console.error('Storage init failed, rendering app anyway:', err);
  }
}).finally(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
