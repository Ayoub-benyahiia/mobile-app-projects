import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const DEFAULT_PROJECT_ID = "oristep-481bf";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDBw82KYzT2yHdBXkO3Fqd0ZnxLdSxRWWY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${DEFAULT_PROJECT_ID}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || `${DEFAULT_PROJECT_ID}.firebasestorage.app`,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "220946091970",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:220946091970:web:37752e4800f24be60bd05b",
};

// Initialize Firebase using project oristep-481bf configuration
const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

if (!isConfigured) {
  console.warn('Firebase configuration incomplete. Using local fallback patterns.');
}

const app = isConfigured 
  ? (getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()) 
  : null;

export const db = app ? getFirestore(app) : null;
