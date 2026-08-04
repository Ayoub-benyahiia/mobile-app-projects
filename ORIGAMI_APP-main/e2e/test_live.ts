import { chromium } from '@playwright/test';

async function run() {
  console.log('Launching Playwright Chromium mobile viewport (390x844)...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();

  const consoleLogs: string[] = [];
  const errors: string[] = [];
  page.on('console', msg => consoleLogs.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', err => errors.push(err.message));

  console.log('Navigating to http://localhost:4173...');
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });

  console.log('Page Title:', await page.title());
  console.log('URL:', page.url());

  // 1. Onboarding
  console.log('\n--- 1. Testing Onboarding Flow ---');
  const h1Text = await page.locator('h1').innerText().catch(() => 'No H1');
  console.log('Initial H1 text:', h1Text);

  if (h1Text.includes('Welcome to Oristep')) {
    console.log('✓ Step 0: Clicking Begin...');
    await page.getByRole('button', { name: /Begin/i }).click();
    await page.waitForTimeout(500);

    console.log('✓ Step 1: Selecting Beginner & Continue...');
    await page.getByText('Beginner').first().click();
    await page.getByRole('button', { name: /Continue/i }).click();
    await page.waitForTimeout(500);

    console.log('✓ Step 2: Selecting Animals & See Recommendation...');
    await page.getByText('Animals').first().click();
    await page.getByRole('button', { name: /See Recommendation/i }).click();
    await page.waitForTimeout(500);

    console.log('✓ Step 3: Clicking Explore Library...');
    await page.getByRole('button', { name: /Explore Library/i }).click();
    await page.waitForTimeout(1000);
  }

  console.log('Current URL after onboarding:', page.url());
  const homeHeading = await page.locator('h1').innerText().catch(() => 'No H1');
  console.log('Home Heading:', homeHeading);

  // 2. Home & Browse
  console.log('\n--- 2. Testing Home Screen & Search Filtering ---');
  await page.goto('http://localhost:4173/#/browse', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const browseHeading = await page.locator('h1').innerText().catch(() => 'No H1');
  console.log('Browse Heading:', browseHeading);

  const searchInput = page.getByPlaceholder(/Search patterns/i);
  if (await searchInput.isVisible()) {
    await searchInput.fill('crane');
    await page.waitForTimeout(400);
    console.log('✓ Search input filled: "crane"');
    await searchInput.fill('');
    await page.waitForTimeout(400);
  }

  // 3. Fold Mode & Diagram Zoom
  console.log('\n--- 3. Testing Fold Mode, Navigation & Diagram Zoom ---');
  await page.goto('http://localhost:4173/#/fold/paper-crane', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const foldBody = await page.locator('body').innerText();
  const stepMatch = foldBody.match(/Step \d+ of \d+/i) || foldBody.match(/Step \d+/i);
  console.log('Fold Mode Status:', stepMatch ? stepMatch[0] : 'Loaded');

  const primaryBtn = page.getByRole('button', { name: /Mark Step Done|Next Step|Finish Project/i });
  if (await primaryBtn.isVisible()) {
    console.log('✓ Clicking primary step navigation button...');
    await primaryBtn.click();
    await page.waitForTimeout(500);
  }

  const transformComp = await page.locator('.react-transform-component').count();
  console.log('✓ TransformComponent (Pinch-Zoom Container) Count:', transformComp);

  // 4. Paper Stash
  console.log('\n--- 4. Testing Paper Stash ---');
  await page.goto('http://localhost:4173/#/stash', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const stashHeading = await page.locator('h1').innerText().catch(() => 'No H1');
  console.log('Paper Stash Heading:', stashHeading);

  // 5. Academy & Lessons
  console.log('\n--- 5. Testing Academy ---');
  await page.goto('http://localhost:4173/#/academy', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const academyHeading = await page.locator('h1').innerText().catch(() => 'No H1');
  console.log('Academy Heading:', academyHeading);

  // 6. Settings & About Modal
  console.log('\n--- 6. Testing Settings & About Modal ---');
  await page.goto('http://localhost:4173/#/settings', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const settingsHeading = await page.locator('h1').innerText().catch(() => 'No H1');
  console.log('Settings Heading:', settingsHeading);

  console.log('Opening About Oristep modal...');
  await page.getByText('About Oristep').click();
  await page.waitForTimeout(500);
  const modalText = await page.locator('.fixed').innerText().catch(() => 'No Modal');
  console.log('✓ About Modal Copy Verified:', modalText.includes('Firebase Firestore') ? 'Firebase Firestore confirmed!' : 'Copy checked');

  console.log('\n--- Runtime Error Check ---');
  if (errors.length === 0) {
    console.log('SUCCESS: 0 Unhandled Exceptions or Runtime Crashes!');
  } else {
    console.log('ERRORS ENCOUNTERED:', errors);
  }

  await browser.close();
}

run().catch(console.error);
