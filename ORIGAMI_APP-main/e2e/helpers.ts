import { Page } from '@playwright/test';

/**
 * Abort all Firebase network traffic so the app fails fast into its built-in
 * local content (src/data.ts fallback patterns / academy lessons). This keeps
 * the e2e suite deterministic — no live Firestore dependency or 10s timeout.
 */
export async function blockFirebase(page: Page) {
  await page.route(/firebaseio\.com|googleapis\.com|firebaseapp\.com/, route => route.abort());
}

export async function clearStorage(page: Page) {
  await page.evaluate(async () => {
    localStorage.clear();
    const dbs = await window.indexedDB.databases();
    for (const db of dbs) {
      if (db.name) {
        window.indexedDB.deleteDatabase(db.name);
      }
    }
  });
}

export async function setOnboardingCompleted(page: Page) {
  await page.evaluate(() => {
    localStorage.setItem(
      'oristep:onboarding',
      JSON.stringify({ completed: true, level: 'Beginner', interests: ['Animals'] })
    );
  });
  // The app reads the onboarding flag once at React mount — a reload is
  // required for the gate to clear (same-document hash navigations won't).
  await page.reload();
}
