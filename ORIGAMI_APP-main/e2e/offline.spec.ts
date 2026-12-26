import { test, expect } from '@playwright/test';
import { setOnboardingCompleted, blockFirebase } from './helpers';

test.describe('Paper Stash & Academy', () => {
  test.beforeEach(async ({ page }) => {
    await blockFirebase(page);
    await page.goto('/');
    await setOnboardingCompleted(page);
  });

  test('navigates Paper Stash and Academy views', async ({ page }) => {
    // Paper Stash
    await page.goto('/#/stash');
    await expect(page.getByRole('heading', { name: 'Paper Stash' })).toBeVisible();

    // Academy
    await page.goto('/#/academy');
    await expect(page.getByText('Oristep Academy')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lessons' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Quizzes' })).toBeVisible();
  });
});

test('opens a bundled fold when IndexedDB cannot be opened', async ({ page }) => {
  await blockFirebase(page);
  await page.addInitScript(() => {
    localStorage.setItem('oristep:onboarding', JSON.stringify({ completed: true }));
    localStorage.setItem('oristep_data_v1', JSON.stringify({ progress: { invalid: null }, favorites: null }));
    localStorage.setItem('oristep:activityDates', JSON.stringify([null, 0]));
    IDBFactory.prototype.open = () => { throw new DOMException('Storage unavailable', 'SecurityError'); };
  });

  await page.goto('/#/fold/paper-crane');
  await expect(page.getByRole('main', { name: 'Folding mode' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-oristep-startup', 'ready');
  await page.getByRole('button', { name: 'Mark Step Done' }).click();
  await expect(page.getByText(/Step 2 of/i)).toBeVisible();
});

test('shows reload recovery when the app module cannot load', async ({ page }) => {
  await page.route('**/assets/App-*.js', route => route.abort());
  await page.goto('/');
  await expect(page.getByText('Oristep could not start. Reload to try again.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-oristep-startup', 'recovery');
});
