import { initializeApp, getApps } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getAuth, signInAnonymously, type Auth } from "firebase/auth";
import { withTimeout } from "./withTimeout";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let database: Firestore | null = null;
let authentication: Auth | null = null;

try {
  if (!firebaseConfig.apiKey?.trim() || !firebaseConfig.projectId?.trim()) {
    console.warn('[Firebase] Configuration missing. Using bundled content.');
  } else {
    const app = getApps().find(candidate => candidate.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);
    authentication = getAuth(app);
    database = getFirestore(app);
  }
} catch (error) {
  console.error('[Firebase] Initialization failed. Using bundled content.', error);
}

export const db = database;
export const auth = authentication;

export const authPromise = (async () => {
  try {
    if (!auth) return;
    await withTimeout(auth.authStateReady(), 'Firebase auth state restore', 4000);
    if (!auth.currentUser) {
      await withTimeout(signInAnonymously(auth), 'Firebase anonymous sign-in', 8000);
    }
  } catch (error) {
    console.warn('[Firebase] Anonymous sign-in failed', error);
  }
})();
