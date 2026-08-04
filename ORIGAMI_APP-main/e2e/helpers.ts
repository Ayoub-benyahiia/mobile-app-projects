import { Page } from '@playwright/test';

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
}
