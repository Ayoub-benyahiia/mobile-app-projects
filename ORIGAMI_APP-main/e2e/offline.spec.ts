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
