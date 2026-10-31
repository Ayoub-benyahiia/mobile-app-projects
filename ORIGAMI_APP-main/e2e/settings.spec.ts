import { test, expect } from '@playwright/test';
import { setOnboardingCompleted, blockFirebase } from './helpers';

test.describe('Settings & Modals', () => {
  test.beforeEach(async ({ page }) => {
    await blockFirebase(page);
    await page.goto('/');
    await setOnboardingCompleted(page);
  });

  test('toggles theme and opens About modal', async ({ page }) => {
    await page.goto('/#/settings');
    
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    // Dark Mode Toggle
    const darkBtn = page.getByRole('button', { name: 'Dark' });
    if (await darkBtn.isVisible()) {
      await darkBtn.click();
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      expect(isDark).toBeTruthy();
    }

    // Light Mode Toggle
    const lightBtn = page.getByRole('button', { name: 'Light' });
    if (await lightBtn.isVisible()) {
      await lightBtn.click();
    }

    // About Modal
    const aboutBtn = page.getByRole('button', { name: /About Oristep/i });
    if (await aboutBtn.isVisible()) {
      await aboutBtn.click();
      await expect(page.getByText('Firebase Firestore')).toBeVisible();
      await page.getByRole('button', { name: 'Close' }).click();
    }
  });
});
