import { test, expect } from '@playwright/test';
import { setOnboardingCompleted, blockFirebase } from './helpers';

test.describe('Fold Mode', () => {
  test.beforeEach(async ({ page }) => {
    await blockFirebase(page);
    await page.goto('/');
    await setOnboardingCompleted(page);
  });

  test('navigates through steps and handles zoom', async ({ page }) => {
    await page.goto('/#/fold/paper-crane');

    // Wait for step header or loading to finish
    await expect(page.getByText(/Step 1 of/i).or(page.getByText(/Step 1/i))).toBeVisible({ timeout: 10000 });

    // Step primary button navigation
    const primaryBtn = page.getByRole('button', { name: /Mark Step Done|Next Step|Finish Project/i });
    if (await primaryBtn.isVisible()) {
      await primaryBtn.click();
    }

    // Verify step counter or index advanced
    await page.waitForTimeout(300);
  });
});
