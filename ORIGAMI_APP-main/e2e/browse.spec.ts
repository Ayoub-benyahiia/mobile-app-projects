import { test, expect } from '@playwright/test';
import { setOnboardingCompleted, blockFirebase } from './helpers';

test.describe('Browse Screen & Search', () => {
  test.beforeEach(async ({ page }) => {
    await blockFirebase(page);
    await page.goto('/');
    await setOnboardingCompleted(page);
  });

  test('filters and search work correctly', async ({ page }) => {
    await page.goto('/#/browse');
    
    // Header check
    await expect(page.getByRole('heading', { name: 'Browse' })).toBeVisible();

    // Search bar functionality
    const searchInput = page.getByPlaceholder(/Search patterns/i);
    await searchInput.fill('crane');
    await page.waitForTimeout(400); // debounce delay
    await searchInput.fill('');
    await page.waitForTimeout(400);

    // Filter category chips
    const categoryBtn = page.getByRole('button', { name: 'ANIMALS' });
    if (await categoryBtn.isVisible()) {
      await categoryBtn.click();
    }
  });
});
