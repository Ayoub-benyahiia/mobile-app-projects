import { test, expect } from '@playwright/test';
import { clearStorage, blockFirebase } from './helpers';

test.describe('Onboarding Flow', () => {
  test.beforeEach(async ({ page }) => {
    await blockFirebase(page);
    await page.goto('/');
    await clearStorage(page);
  });

  test('completes onboarding step-by-step', async ({ page }) => {
    await page.goto('/');
    
    // Step 0: Welcome
    await expect(page.getByText('Welcome to Oristep')).toBeVisible();
    await page.getByRole('button', { name: /Begin/i }).click();

    // Step 1: Level selection
    await expect(page.getByText('What is your experience level?')).toBeVisible();
    await page.getByText('Beginner').click();
    await page.getByRole('button', { name: /Continue/i }).click();

    // Step 2: Interests
    await expect(page.getByText('What do you want to fold?')).toBeVisible();
    await page.getByText('Animals').click();
    await page.getByRole('button', { name: /See Recommendation/i }).click();

    // Step 3: Recommendation
    await expect(page.getByText('Your Recommended Fold')).toBeVisible();
    await page.getByRole('button', { name: /Explore Library/i }).click();

    // "Explore Library" routes to /browse — the Browse header confirms we're past onboarding
    await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();

    // Verify localStorage flag set
    const onboarded = await page.evaluate(() => localStorage.getItem('oristep:onboarding'));
    expect(onboarded).toContain('"completed":true');
  });
});
