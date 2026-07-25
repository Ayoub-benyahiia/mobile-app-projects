import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, collection, writeBatch } from "firebase/firestore";
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Import patterns directly from the source code
import { PATTERNS } from '../src/data';

// Load .env file
const envPath = resolve(process.cwd(), '.env');
try {
  const envConfig = dotenv.parse(readFileSync(envPath));
  for (const k in envConfig) {
    process.env[k] = envConfig[k];
  }
} catch (e) {
  console.log("No .env file found or couldn't load it. Using existing env vars if present.");
}

const DEFAULT_PROJECT_ID = "oristep-481bf";

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || "AIzaSyDBw82KYzT2yHdBXkO3Fqd0ZnxLdSxRWWY",
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || `${DEFAULT_PROJECT_ID}.firebaseapp.com`,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || `${DEFAULT_PROJECT_ID}.firebasestorage.app`,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "220946091970",
  appId: process.env.VITE_FIREBASE_APP_ID || "1:220946091970:web:37752e4800f24be60bd05b",
};

console.log(`Connecting migration to Firebase Project ID: ${firebaseConfig.projectId}`);

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function migrateData() {
  console.log(`Starting migration of ${PATTERNS.length} patterns to project '${firebaseConfig.projectId}'...`);
  const batch = writeBatch(db);

  for (const pattern of PATTERNS) {
    // 1. Write the pattern including embedded steps array
    const patternRef = doc(db, 'patterns', pattern.id);
    batch.set(patternRef, {
      ...pattern,
      isPublished: pattern.isPublished ?? true,
      steps: pattern.steps || [],
    });

    // 2. Write individual step documents to pattern_steps collection for backward compatibility
    if (pattern.steps && pattern.steps.length > 0) {
      for (const step of pattern.steps) {
        const stepId = `${pattern.id}_step_${step.stepNumber}`;
        const stepRef = doc(db, 'pattern_steps', stepId);
        batch.set(stepRef, {
          patternId: pattern.id,
          ...step
        });
      }
    }
  }

  try {
    await batch.commit();
    console.log("✅ Successfully migrated all patterns (with embedded steps) to Firestore project " + firebaseConfig.projectId + "!");
  } catch (error) {
    console.error("❌ Error writing to Firestore:", error);
  }
}

migrateData().catch(console.error);
