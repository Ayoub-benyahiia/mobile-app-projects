import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase using project oristep-481bf configuration
const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

if (!isConfigured) {
  console.warn('Firebase configuration incomplete. Using local fallback patterns.');
}

const app = isConfigured 
  ? (getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()) 
  : null;

if (import.meta.env.DEV && isConfigured) {
  console.log('[Firebase Init] Project ID from env:', import.meta.env.VITE_FIREBASE_PROJECT_ID);
}

export const db = app ? getFirestore(app) : null;
export const auth = app ? getAuth(app) : null;

export const authPromise = new Promise<void>((resolve, reject) => {
  if (!auth) {
    resolve();
    return;
  }
  signInAnonymously(auth)
    .then(() => {
      if (import.meta.env.DEV) {
        console.log('[Firebase Auth] Signed in anonymously');
      }
      resolve();
    })
    .catch((error) => {
      console.error('[Firebase Auth] Error signing in anonymously:', error);
      // We resolve anyway so that offline fallback or other systems aren't permanently broken,
      // but we log the error for visibility.
      resolve();
    });
});
