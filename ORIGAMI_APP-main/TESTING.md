# Testing Guide for Oristep

This guide explains how to run the different levels of tests configured in the Oristep app. We use **Vitest** for unit and integration testing and **Playwright** for End-to-End (E2E) testing.

## Unit & Integration Tests: `npm run test`
Runs all `*.test.ts` and `*.test.tsx` files located inside `__tests__` directories.
- **Unit Tests:** Verify individual components, Zustand stores, and utilities (e.g., `src/store/__tests__/useAppStore.test.ts`).
- **Integration Tests:** Verifies entire pages with mocked API services and React Router context (e.g., `src/pages/__tests__/Browse.test.tsx`).
- **To run once:** `npm run test -- --run`
- **To watch for changes:** `npm run test`

## E2E Tests: `npm run test:e2e`
Runs the Playwright specs located in the `e2e/` folder. This boots up a real Chromium instance (and Pixel 5 emulator) and drives the app exactly how a user would.
- **Run Headless:** `npm run test:e2e`
- **Run with UI:** `npm run test:e2e:ui`
- Tests cover: Onboarding flow, Offline mode, Filtering, Folding step interactions, and Settings configuration.

## Coverage: `npm run test:coverage`
Generates a comprehensive coverage report of the `src/` codebase using `v8`.
- Results are printed in terminal and saved as HTML in the `coverage/` directory.

## Adding New Tests
When adding a new feature, always co-locate your tests with your code.
- If creating `src/components/CoolButton.tsx`, create `src/components/__tests__/CoolButton.test.tsx`.
- For full-page E2E flows, add a new spec file directly to the `e2e/` root folder.

## Troubleshooting
**"Playwright browser not found"**
If you see an error about browsers missing, run: `npx playwright install`

**"Vitest not recognized"**
Ensure you have successfully run `npm install`. If npm hangs, try `npm cache clean --force` first.

**"Tests are failing on MSW"**
MSW relies on `setup.ts` intercepting the mock server. Ensure your new mock responses are defined in `src/test/mocks/handlers.ts`.
