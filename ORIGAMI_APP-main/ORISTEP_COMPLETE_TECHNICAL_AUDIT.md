# ORISTEP — Complete A-to-Z Technical Audit

| | |
|---|---|
| **Application** | Oristep (`com.oristep.app`) — mobile-first origami learning app |
| **Stack** | React 19.2.6 + TypeScript 5.8.3 + Vite 6.4.2 + Tailwind CSS 4.3.0, Capacitor 8.3.4 (Android), Firebase 12.15.0 (Firestore + Anonymous Auth), Zustand 5, IndexedDB (`idb-keyval`) |
| **Audit date** | October 31, 2026 |
| **Code state audited** | Working tree at commit `8f0d0a2` plus uncommitted Phase-2 bug-fix changes (documented in §3.0 — verified, not assumed) |
| **Method** | Full source inspection (every page, component, hook, store, service, native config), static analysis, fresh execution of the test suites and production build, `npm audit`/`npm outdated`, git-history and tracked-file scans, and verification of current Google Play policy against official documentation |
| **Scope** | Audit only. No source, configuration, Firebase, or Android files were modified. The only artifact created is this report. |

---

## 1. Executive Summary

Oristep is a **well-architected, genuinely useful app with a solid technical base and serious publishing-compliance gaps**. The architecture is cleanly layered (pages → components → hooks/contexts → services → lib/stores), routing is code-split, offline behavior is layered and resilient, the native shell is modern (target API 36, R8 enabled, one permission, adaptive icons), and the content (8 patterns, 2 lessons, 1 quiz) is real and correctly written.

**Major strengths**

- Modern, compliant Android build: target/compile SDK 36, minSdk 24, only `INTERNET` permission, R8 minify + resource shrinking with correct keep rules, baseline profile, adaptive launcher icons and splash screen.
- Resilient data layer: IndexedDB with localStorage mirror and fallback, cache → local-data fallback chains for every Firestore read, DOMPurify on both `dangerouslySetInnerHTML` sites, error boundary at the root, working Android hardware-back coordination and onboarding gate.
- No secrets are tracked in git (`.env`, `.env.local`, `*.jks`, `keystore.properties` all correctly ignored — verified via `git ls-files`).

**Critical weaknesses**

1. **The privacy policy is factually contradicted by the code** (ORI-SEC-01). Both the in-app policy and the standalone `public/privacy-policy.html` claim zero data collection and "never leaves your device," while the app creates an anonymous Firebase account on every launch (`firebase.ts:37`) and its sync architecture uploads progress, quiz scores, and the paper stash to Firestore (`syncManager.ts:92-111`). This is a Google Play Data Safety integrity issue and the single biggest publishing blocker.
2. **A real latent bug silently breaks the entire cloud-sync feature** (ORI-BUG-01): `syncManager.ts:71-72` awaits a promise that resolves `void` and then reads `.currentUser` off it — a guaranteed runtime `TypeError` (also visible as a standing TypeScript error). Every queued sync action fails silently.
3. **A critical dependency advisory is open in the XSS-sanitizing library** (ORI-SEC-03): `dompurify 3.4.12` has 1 critical + 2 moderate advisories, fixed in 3.4.17 — and DOMPurify is the app's only HTML-sanitization defense.
4. **A hardcoded Firebase web API key fallback is committed and pushed** (ORI-SEC-02) in `scripts/migrateToFirebase.ts` (commit `890096a`, present on `origin/main`).
5. **"Delete All Local Data" is incomplete** (ORI-BUG-03): the IndexedDB-only sync queue survives the wipe, so deleted progress can be re-uploaded — a data-deletion guarantee failure with direct Play-policy implications.
6. **Dark mode is only partially real** (ORI-BUG-09 / ORI-UI-04): the Tailwind v4 `dark:` variant follows the OS, not the in-app toggle, and ~20 hardcoded light-palette color spots break in dark theme.
7. **Quality gates are broken or absent** (ORI-TEST-01…04): the vitest runner collects the Playwright specs (breaking `test`, `test:all`, and `coverage`), 18 unit-test failures are pre-existing, E2E seeding is structurally ineffective, there is no lint or typecheck script, and the TypeScript build check is skipped (`9` standing errors).

**Publishing readiness:** **NOT READY FOR RELEASE today.** The technical foundation (build, signing config, SDK levels, permissions) is ready; the blockers are compliance (privacy policy ↔ Data Safety accuracy), one data-deletion guarantee, one critical advisory, and missing store assets. With the P0/P1 items of §9 completed, the app is realistically **READY FOR CLOSED TESTING** (which, for a personal developer account, is in any case the mandatory first step — 12 testers opted in for 14 days before production access can be requested).

Overall quality: **≈ 6/10** — detailed scores in §10.

---

## 2. Architecture Analysis

### 2.1 Project structure

```
ORIGAMI_APP-main/
├── index.html                  # entry, FOUC theme script, fetch shim
├── capacitor.config.ts         # appId com.oristep.app, webDir dist
├── vite.config.ts              # PWA plugin, manualChunks vendor split
├── src/
│   ├── App.tsx                 # HashRouter, onboarding gate, error boundary, back-button
│   ├── main.tsx                # storage.init gate, SW registration (web only)
│   ├── pages/ (12)             # Home, Browse, PatternDetail, FoldMode, Academy,
│   │                           # LessonPage, QuizPage, Projects, PaperStash,
│   │                           # Settings, Onboarding, PrivacyPolicy
│   ├── components/ (14)        # PatternCard, BottomNav, OptimizedImage, home/*, academy/*, …
│   ├── context/                # AchievementContext (achievements + streak provider)
│   ├── hooks/                  # useDebounce, useModalBackHandler
│   ├── store/useAppStore.ts    # 4 Zustand stores (progress, paper stash, theme, patterns)
│   ├── services/               # patternService, lessonService, quizService, notificationService
│   ├── lib/                    # storage (IndexedDB manager), firebase, syncManager,
│   │                           # syncQueue, streak, paperMatcher, imageHelpers, utils
│   ├── data.ts, data/          # local fallback content (8 patterns; 2 lessons + 1 quiz)
│   └── types.ts                # OrigamiPattern, Lesson, Quiz, Paper, UserData
├── android/                    # Capacitor 8 native project (Gradle 8.13.2, AGP, SDK 36)
├── e2e/                        # 5 Playwright specs + helpers
├── public/                     # favicon, PWA icons, privacy-policy.html
└── scripts/migrateToFirebase.ts # one-shot Firestore seeding script
```

### 2.2 Data flow (user interaction → storage → backend)

```
User folds a step
  └─ FoldMode.updateProgress() → useProgressStore
       ├─ activity date → storage ('oristep:activityDates') → 'oristep-activity' event
       │     └─ AchievementContext re-evaluates achievements/streak
       ├─ progress map → Zustand persist → StorageManager → IndexedDB + localStorage mirror
       └─ (completion) syncCompletePattern() → syncQueue (IndexedDB, raw idb-keyval)
             └─ syncManager.processQueue() → anonymous auth → Firestore users/{uid}/patterns
                  ⚠ currently fails at runtime — see ORI-BUG-01

Content: Firestore (patterns/lessons/quizzes) → service fetch → Zustand pattern store
  └─ fallback chain: Firestore → IDB cache → local data.ts / academyData.ts
```

### 2.3 Evaluation of the seven architecture questions

1. **Well organized?** Yes — layering is consistent and readable; naming conventions are uniform across files.
2. **Responsibilities separated?** Mostly. Exceptions: `FoldMode` (718 lines, ~510-line component body mixing timer logic, fetching, gesture setup, and two inline sub-components); `fetchPatterns()` is a 130-line fetch+map+fallback+sort monolith.
3. **Unnecessary coupling?** `AchievementContext` subscribes to the *entire* progress store and re-evaluates all achievements on any change; `BottomNav` and `PatternCard` subscribe to the whole store without using it (pure re-render cost).
4. **Reusable components?** Good where it matters (`PatternCard`, `OptimizedImage`, `useModalBackHandler`, `AcademyEmptyState`); but `React.memo` is used **zero** times in the codebase.
5. **Maintainable/scalable?** The dual snake_case/camelCase schema shims in `types.ts` (ORI-ARCH-01) force defensive coalescing in every consumer and are the largest maintainability tax. Duplicated Firestore mapper functions (ORI-ARCH-02) will drift.
6. **Duplicated implementations?** Yes — see ORI-ARCH-02 (`getLessons`/`fetchFreshLessons`, `getQuizzes`/`fetchFreshQuizzes` are near-verbatim copies) and the streak logic that existed twice (now unified to `lib/streak.ts`).
7. **Circular dependencies?** None found (imports flow one way: pages → store/services → lib).
8. **Naming conventions?** Consistent; the only wart is the mixed snake_case/camelCase data field names inherited from the Firestore migration.

### 2.4 Structural weaknesses (summary)

- Type system is deliberately loose: `tsconfig.json` has **no** `strict`, `noUnusedLocals`, `noUnusedParameters`, or `noUncheckedIndexedAccess`; the build script never runs `tsc` (`package.json: build = "vite build"`).
- Test infrastructure is not wired to the source layout (vitest collects `e2e/` — ORI-TEST-01).
- Backend contract (Firestore schema + security rules) exists only in the Firebase console; nothing is codified in the repo (ORI-SEC-04).

---

## 3. Detailed Findings

Severity scale: **Critical** (blocks release / data-integrity or policy violation) · **High** (must fix before production) · **Medium** (should fix soon) · **Low** (quality/robustness) · **Informational**.

### 3.0 Remediated in this working tree (verified, prior Phase-2 pass)

The following 7 issues were found during the earlier analysis phase and **fixed in the current working tree** (uncommitted). Their fixes were re-verified during this audit by code inspection and test runs: Android back-button double-handling (modal stack + `isModalHandlingBack()` guard — `src/hooks/useModalBackHandler.ts`, `src/App.tsx`); dark-mode FOUC (`index.html` now parses the `{"theme":"dark"}` state object); Home/Projects streak unification (`AchievementContext.tsx` now uses `lib/streak.ts` `calculateStreak`); Browse Firebase fallback (`patternService.ts` returns `LOCAL_FALLBACK` on `!db` and empty-result paths); Shortest/Longest time sorting (safe `getEstimatedTime()` accessor handling both field conventions); Academy empty states (lessons / category-filter / quizzes / dedicated both-empty state); removal of the one unconditional production `console.log` (`PrivacyPolicyContent.tsx`). The suites covering these fixes pass (`patternService.test.ts` 4/4, `useAppStore.test.ts` 4/4).

### 3.1 Findings register

| ID | Title | Category | Severity |
|---|---|---|---|
| ORI-SEC-01 | Privacy policy contradicts actual data flows (auth + Firestore writes) | Privacy/Compliance | **Critical** |
| ORI-SEC-02 | Hardcoded Firebase web API key fallback committed & pushed | Security | **High** |
| ORI-SEC-03 | dompurify 3.4.12 — critical advisory unpatched | Security | **High** |
| ORI-SEC-04 | No Firestore security rules in repo; write/read protection unverifiable | Security | **High (potential)** |
| ORI-BUG-01 | `syncManager` awaits `void` as auth object — cloud sync silently broken | Bug | **High** |
| ORI-BUG-02 | FoldMode cold deep-link shows permanent "Pattern Not Found" | Bug | **High** |
| ORI-BUG-03 | "Delete All Local Data" misses the IndexedDB sync queue | Bug/Privacy | **High** |
| ORI-TEST-01 | vitest collects Playwright specs — `test`/`test:all`/`coverage` broken | Testing | **High** |
| ORI-BUG-04 | Auto-advance timer runs while IntervalSheet is open; completion-modal loop | Bug | Medium |
| ORI-BUG-05 | LessonReader completion timer not cleared — XP for abandoned lessons | Bug | Medium |
| ORI-BUG-06 | Unguarded `data.favorites` in Projects — crash risk on partial state | Bug | Medium |
| ORI-BUG-07 | Storage init 800 ms race + stores created before init | Bug/Data | Medium |
| ORI-BUG-08 | Tailwind v4 `dark:` variant follows OS, not the in-app theme toggle | Bug/UI | Medium |
| ORI-BUG-09 | FoldMode step-number badge overlays the diagram | Bug/UI | Medium |
| ORI-AN-01 | Release AAB stale (built Aug 4) vs current code | Android | Medium |
| ORI-AN-02 | `allowBackup="true"` includes user progress/stash in device backups | Android/Privacy | Medium |
| ORI-AN-03 | Keystore exists only on this machine; Play App Signing not yet enrolled | Android/Ops | Medium |
| ORI-SEC-05 | Production transitive vulnerabilities (grpc-js ×2 high, router, protobufjs) | Security | Medium |
| ORI-SEC-06 | No Content Security Policy (web or WebView) | Security | Medium |
| ORI-UI-01 | No modal focus management (no role="dialog", focus trap, ESC) anywhere | A11y | Medium |
| ORI-UI-02 | Accessibility gaps: unlabeled icon buttons, unassociated labels, no aria-pressed | A11y | Medium |
| ORI-UI-03 | WCAG contrast failures (ink-light, white-on-accent dark, alpha-reduced text) | A11y | Medium |
| ORI-UI-04 | ~20 hardcoded light-palette colors break dark mode | UI | Medium |
| ORI-PERF-01 | 208 KB (gzip) vendor-misc startup chunk dominated by Firebase SDK | Performance | Medium |
| ORI-PERF-02 | `srcSet`/`sizes` ineffective — responsive images do nothing | Performance | Medium |
| ORI-TEST-02 | 18 pre-existing unit-test failures (broken mocks, stale shapes/copy) | Testing | Medium |
| ORI-TEST-03 | E2E suite 9F/1P — seeding structurally ineffective, weak assertions | Testing | Medium |
| ORI-TEST-04 | No lint/typecheck scripts; tsconfig non-strict; build skips tsc | Quality gates | Medium |
| ORI-ARCH-01 | Dual snake_case/camelCase schema shims force defensive code everywhere | Architecture | Medium |
| ORI-ARCH-02 | Duplicated Firestore→entity mapper functions | Architecture | Medium |
| ORI-ARCH-03 | Oversized components (FoldMode 718 LOC; PaperStash 413; …) | Architecture | Medium |
| ORI-BUG-10 | LessonPage/QuizPage: silent fetch failure reads as "lesson not found" | Bug | Low |
| ORI-BUG-11 | Async effects without cancellation (Academy, Lesson/Quiz pages, FoldMode retry) | Bug | Low |
| ORI-BUG-12 | Home "Daily Fold" memo goes stale past midnight | Bug | Low |
| ORI-BUG-13 | `resetAchievements` leaves Home streak/heatmap stale until next fold | Bug | Low |
| ORI-BUG-14 | FoldMode slug-change reset incomplete (steps/timer/sheet survive) | Bug | Low |
| ORI-BUG-15 | "None Crease" badge rendered for every step without a crease type | Bug/Copy | Low |
| ORI-BUG-16 | `crane_master` achievement hardcodes `'paper-crane'` document id | Bug | Low |
| ORI-BUG-17 | Quiz XP fallback chains disagree across three call sites | Bug | Low |
| ORI-BUG-18 | Home "Explore More" hides one pattern; can duplicate the Daily Fold | Bug | Low |
| ORI-BUG-19 | PaperStash: 0-quantity allowed, no duplicate detection, id/sync-id collisions | Bug | Low |
| ORI-BUG-20 | InstallPrompt: dismissed native dialog never hides banner; animate classes no-op | Bug | Low |
| ORI-BUG-21 | OfflineIndicator exit animation unreachable (early `null` return) | Bug | Low |
| ORI-BUG-22 | LessonReader renders "undefined XP" / " min read" for legacy data | Bug | Low |
| ORI-SEC-07 | Unvalidated `paper.color` injected into a CSS style sink | Security | Low |
| ORI-UI-05 | Onboarding: no back on recommendation step, refresh loses state, 5 categories unreachable | UI | Low |
| ORI-UI-06 | zoom-pan-pinch gesture conflicts with page scroll; full remount per step | UI | Low |
| ORI-UI-07 | `window.confirm` for destructive actions — unstyled in WebView | UI | Low |
| ORI-PERF-03 | Per-second FoldMode re-render via `setCountdown`; zero `React.memo`; wasteful store subscriptions | Performance | Low |
| ORI-PERF-04 | Google Fonts are a startup network dependency in the native build | Performance | Low |
| ORI-TEST-05 | MSW handlers dead; TESTING.md claims inaccurate | Testing | Low |
| ORI-ARCH-04 | Dead code: notificationService stub, SyncIndicator, InstallPrompt (native), legacy stash fields | Tech debt | Low |
| ORI-ARCH-05 | Dependency hygiene: Capacitor packages in devDependencies, unused packages | Tech debt | Low |
| ORI-ARCH-06 | Documentation drift: README (Supabase), TESTING.md, two audit MDs | Tech debt | Low |
| ORI-ARCH-07 | Stale Supabase env vars in `.env.example`/`.env.local` | Tech debt | Low |
| ORI-AN-04 | No network security config (informational; HTTPS-only anyway) | Android | Informational |
| ORI-SEC-08 | Secrets correctly untracked; 8 `.playwright-cli` snapshots tracked (minor) | Security hygiene | Informational |
| ORI-SEC-09 | `window.fetch` monkey-patch in index.html | Security surface | Informational |
| ORI-BUG-23 | Refs written during render (FoldMode) | Code quality | Informational |
| ORI-BUG-24 | O(n²) pattern sort in `fetchPatterns` | Code quality | Informational |

### 3.2 Critical and High findings — detail

---

#### ORI-SEC-01 — Privacy policy contradicts actual data flows (Critical)

- **Files:** `src/components/PrivacyPolicyContent.tsx:85-86` (in-app static policy), `public/privacy-policy.html:47-99` (standalone/hosted policy), `src/lib/firebase.ts:37`, `src/lib/syncManager.ts:92-111`, `src/store/useAppStore.ts:116-118,158,180,217-252`, `src/services/patternService.ts:277-288`, `src/services/lessonService.ts:147-157`, `src/services/quizService.ts:191-201`.
- **Root cause:** The policy was written for a purely local app and never updated when the anonymous-auth + cloud-sync architecture was added. The in-app policy states: *"No user-generated content (your progress, favorites, stash, etc.) is ever sent to or stored on Firebase"*. The standalone policy states *"Zero Data Collection"* and *"It is not synced to any server."*
- **Technical explanation:** Every startup runs `signInAnonymously(auth)` (`firebase.ts:37`), creating a persistent Firebase Auth account (a pseudonymous identifier). Every pattern/lesson/quiz completion and every paper-stash mutation enqueues a `SyncAction` and calls `syncManager.processQueue()`, which writes to `users/{uid}/patterns|lessons|quizzes|stash` via `setDoc`. (Today these writes fail at runtime — see ORI-BUG-01 — but that is an accident, not a design guarantee, and fixing the bug activates the data flow the policy denies.)
- **User impact:** Users are told their data never leaves the device; the architecture is built to upload it.
- **Play impact:** The Data Safety form must match actual data handling. Declaring "no data collected" while the app authenticates anonymously and is built to upload user activity is a policy-integrity violation and a common rejection/removal reason. If the anonymous accounts are declared, the [account deletion requirement](https://support.google.com/googleplay/android-developer/answer/13327111) applies (in-app deletion + a "Delete Account" web URL) — currently absent (see ORI-BUG-03).
- **Recommended solution (choose one, deliberately):**
  - **Option A (simplest, matches v1 scope):** remove the anonymous sign-in and the sync upload paths (`syncManager`, `syncQueue`, `syncComplete*` functions and their call sites). Firestore stays read-only for content. The existing policy becomes true as written.
  - **Option B:** keep sync; rewrite both policy documents; declare App activity + identifiers in the Data Safety form; implement in-app "delete my cloud data/account" (`user.delete()` + Firestore doc cleanup) and a hosted Delete Account URL.
- **Risks of fixing:** Option A touches ~6 files and removes a dormant feature; Option B adds review surface (deletion flow) and requires honest Data Safety answers. Either way, all three policy copies (in-app static, Firestore-served dynamic, `public/privacy-policy.html`) must be kept in sync.

---

#### ORI-SEC-02 — Hardcoded Firebase web API key fallback committed & pushed (High)

- **Files:** `scripts/migrateToFirebase.ts:21-29` (key value intentionally withheld from this report).
- **Root cause:** The one-shot seeding script embeds fallback values (API key, project id, sender id, app id) so it can run without `.env`.
- **Verified exposure:** commit `890096a` ("checkpoint: complete safe codebase backup") contains the file and **is present on `origin/main`** (`https://github.com/Ayoub-benyahiia/mobile-app-projects.git`). Whether that repository is public or private could not be determined from the local clone.
- **Technical explanation:** Firebase *web* API keys are not secrets in the same sense as service-account keys (they ship inside every client bundle), but they must be **restricted** (HTTP-referrer / app package / API restrictions in Google Cloud) to prevent abuse. A hardcoded fallback in a pushed script is (a) an unnecessary duplication of the `.env` mechanism and (b) an unrestricted-key risk if restrictions were never configured.
- **Recommended solution:** delete the fallback block (the script already loads `.env` via dotenv), then verify the key's restrictions in Google Cloud Console → Credentials; rotate the key if the GitHub repository is (or was ever) public.
- **Risks of fixing:** none — the script is manual-only and nothing in the app imports it.

---

#### ORI-SEC-03 — dompurify 3.4.12: critical advisory unpatched (High)

- **Files:** `package.json` (`dompurify: ^3.4.12`), resolved 3.4.12 in `package-lock.json`.
- **Evidence:** `npm audit --omit=dev` reports **1 critical** (GHSA-p98j-92pf-mc4p, incomplete fix advisory) + 2 additional advisories (GHSA-mrv2-3pqr-j5jr, GHSA-c6gr-qvv4-5v3f); fixed in 3.4.17.
- **Why it matters here:** DOMPurify is the **only** sanitization layer for the two raw-HTML sinks: the Firestore-served privacy policy (`PrivacyPolicyContent.tsx:196`) and the lesson mini-markdown renderer (`LessonReader.tsx:24,106`). A sanitizer bypass therefore maps directly to stored-XSS potential in a WebView.
- **Recommended solution:** update to `dompurify@3.4.17` (patch-range, no API change). Risk: minimal; re-run the two test files that touch rendering.

---

#### ORI-SEC-04 — No Firestore security rules in the repo; protection unverifiable (High, potential)

- **Files:** no `firestore.rules`, `firebase.json`, `.firecrerc`, or `firestore.indexes.json` exist anywhere in the repository (verified by filesystem scan).
- **Root cause:** Rules are managed out-of-band (or not at all); nothing in the repo documents the intended access model.
- **Technical explanation:** The client reads `patterns`, `lessons`, `quizzes`, `settings/privacy-policy` and writes `users/{uid}/patterns|lessons|quizzes|stash` using an anonymous auth credential. Without inspecting the live rules it is impossible to verify that (a) content collections are read-only, (b) users can only write their own `users/{uid}/*` subtree, and (c) anonymous accounts cannot read other users' data. This is a **potential** vulnerability, not a confirmed one — the app may be correctly locked down in the console.
- **Recommended solution:** add rules-as-code to the repo (`firestore.rules` + `firebase.json`), enforce `request.auth.uid == userId` on user subcollections, read-only for content collections, and audit the live rules in Firebase Console.
- **Risk:** writing rules incorrectly can lock out the app; test in a staging project first.

---

#### ORI-BUG-01 — `syncManager` awaits `void` as the auth object — cloud sync silently broken (High)

- **Files:** `src/lib/syncManager.ts:71-72`; root cause in `src/lib/firebase.ts:32-50`.
- **Root cause:** `authPromise` is typed/declared as `Promise<void>` (it resolves with no value after `signInAnonymously`). `processQueue` does:
  ```ts
  const auth = await authPromise;          // → undefined
  const userId = auth.currentUser?.uid;    // → TypeError: Cannot read properties of undefined
  ```
  The outer `try/catch` (`syncManager.ts:124-126`) swallows the error, so **every sync cycle aborts silently** and queued actions are never marked synced (`syncQueue.markAsSynced` never runs) — the queue grows locally forever and the sync feature has never worked. This is also the standing TypeScript error `syncManager.ts(72,27): TS2339`.
- **User impact:** cross-device sync never happens; local queue grows. (Ironically this makes current behavior match the privacy policy — but see ORI-SEC-01: fixing this bug activates the upload flow the policy denies.)
- **Recommended solution:** change `authPromise` to resolve with the `Auth`/user object (`Promise<User | null>`) or have `syncManager` import `auth` directly and await `authPromise` only as a readiness gate (`await authPromise; const userId = auth?.currentUser?.uid`).
- **Risk:** fixing this **activates** the Firestore writes described in ORI-SEC-01 — fix the privacy posture first or simultaneously.

---

#### ORI-BUG-02 — FoldMode cold deep-link shows permanent "Pattern Not Found" (High)

- **Files:** `src/pages/FoldMode.tsx:164-166` (selector), `:270-281` (not-found branch); fixed equivalent in `src/pages/PatternDetail.tsx:22-26`.
- **Root cause:** `const getPatternBySlug = usePatternStore(state => state.getPatternBySlug)` selects the *function* (a stable reference), then calls it during render. Zustand never re-renders the component when `patterns` arrives, so on a cold start that deep-links to `#/fold/<slug>` (e.g., from a notification or restored state), the store is empty at first render, `pattern` is `undefined`, and the "Pattern Not Found" UI stays forever — even after `fetchPatterns()` resolves. `PatternDetail` contains a comment showing this exact bug was already diagnosed and fixed there; FoldMode was missed.
- **User impact:** any cold entry directly into Fold Mode is a dead end.
- **Recommended solution:** subscribe to `patterns` (`usePatternStore(s => s.patterns)`) and derive `const pattern = patterns.find(p => p.slug === slug)` (mirroring PatternDetail's fix), or store the resolved object via `usePatternStore(s => slug ? s.getPatternBySlug(slug) : undefined)` — the latter re-renders correctly because the derived object identity changes.

---

#### ORI-BUG-03 — "Delete All Local Data" misses the IndexedDB sync queue (High)

- **Files:** `src/store/useAppStore.ts:135-142` (`resetAllData`); `src/lib/syncQueue.ts:13,21-23`; same defect in the dev-only "DEV CLEAR" (`src/App.tsx:134`, `localStorage.clear()` only).
- **Root cause:** `resetAllData` enumerates **localStorage** keys starting with `oristep` and deletes them through StorageManager. The offline sync queue lives directly in IndexedDB under `oristep_sync_queue` via raw `idb-keyval` and is never mirrored to localStorage, so it is invisible to the wipe.
- **User impact / policy impact:** a user who "deletes all data" has their progress, quiz scores and paper stash erased locally — but pending queue entries survive and are re-attempted against Firestore on next action (re-uploading data the user deleted). Under Option B of ORI-SEC-01 this is a deletion-guarantee failure; under Option A it becomes moot when the queue is removed.
- **Recommended solution:** clear IDB keys explicitly (`idb-keyval del('oristep_sync_queue')` or `clear()` scoped to `oristep*`), and stop wiping `oristep:theme` unless full reset is intended (currently theme resets to light, which is arguably intended for "all data" — decide explicitly).
- **Risk:** none if scoped correctly.

---

#### ORI-TEST-01 — vitest collects the Playwright specs; `test`/`test:all`/`coverage` broken (High)

- **Files:** `vitest.config.ts` (no `include`/`exclude` at collection level — only `coverage.exclude` mentions `e2e/**`, which does not affect discovery).
- **Evidence:** vitest's default include is `**/*.{test,spec}.*`, so `npx vitest list` attempts to collect `e2e/*.spec.ts` and fails with *"Playwright Test did not expect test.describe() to be called here"* for each spec. This is why the unit run reports "10 failed test files" although only 5 are real unit failures.
- **Impact:** `npm run test` always exits red, `npm run test:all` can never pass, coverage runs crash — the team has no green baseline signal, masking real regressions.
- **Recommended solution:** add `test.include: ['src/**/*.{test,spec}.{ts,tsx}']` (or `exclude: ['e2e/**']`) to `vitest.config.ts`. Risk: none; the 5 genuine unit files already pass/fail independently of this.

---

### 3.3 Medium findings — detail (condensed)

- **ORI-BUG-04 — Auto-advance vs IntervalSheet.** The ticker's `paused` prop (`FoldMode.tsx:381`: `timerPaused || showCompletion || isLoadingSteps`) omits `showIntervalSheet`, so the countdown keeps running under the open sheet and can advance/complete steps (even re-opening the completion modal behind it). Additionally, dismissing the completion modal via hardware back (`:213`) unpauses the ticker and `handlePrimary` (`:348-350`) re-completes the final step — a modal-reopen loop on the last step.
- **ORI-BUG-05 — LessonReader timer leak.** `setTimeout(() => { onComplete(); setCompleting(false); }, 600)` (`LessonReader.tsx:32-39`) is never cleared; navigating away inside 600 ms still awards the lesson XP and sets state post-unmount.
- **ORI-BUG-06 — Unguarded `favorites`.** `Projects.tsx:118,141,176` call `data.favorites.includes(...)`; any persisted state missing `favorites` (corrupt/partial write, future schema change) throws. Home (`:174`), Browse (`:294`) and AchievementContext (`:97`) are inconsistent (some guarded, some not).
- **ORI-BUG-07 — Storage init race.** `Promise.race([doInit(), timeout(800ms)])` (`storage.ts:72-73`) sets `initialized = true` even when `doInit` lost the race; `getItem` then returns defaults for not-yet-cached keys. Compounding it, the three Zustand stores are created at module-evaluation time (`useAppStore.ts:72,209,285`) *before* `main.tsx:30` calls `storage.init()`, so first hydration always comes from the localStorage mirror fallback (`storage.ts:82-90`), never from IndexedDB. Any IDB key absent from the mirror is invisible on first paint.
- **ORI-BUG-08 — `dark:` variant.** Tailwind v4 defaults the `dark:` variant to `prefers-color-scheme`; the project declares no `@custom-variant dark (…)`. All `dark:` utilities (`FoldMode.tsx:504,527`; `Home.tsx:126`; `PatternCard.tsx:76`; `DailyFold.tsx:51`) react to the **OS** theme, not the in-app toggle — wrong whenever the two disagree.
- **ORI-BUG-09 — Step-number badge overlay.** `FoldMode.tsx:483-487` unconditionally renders a rotated, 30%-opacity step-number card as a sibling *after* the full-height `TransformWrapper` inside an `overflow-hidden` flex column — it visually covers the diagram and competes for its height. Looks like an unfinished placeholder on every step that has an image.
- **ORI-AN-01 — Stale AAB.** `android/app/release/app-release.aab` (12 MB, versionCode 1) was built Aug 4; the web source has changed substantially since (including all Phase-2 fixes). `android/app/src/main/assets/public/` is equally stale. A release upload must be preceded by `npm run build && npx cap sync android && ./gradlew bundleRelease`.
- **ORI-AN-02 — `allowBackup="true"`.** `AndroidManifest.xml:8` opts user progress/stash into platform backups. For an app whose privacy posture is "data stays on device," prefer `false` or explicit backup rules.
- **ORI-AN-03 — Signing operations.** `android/oristep-release.jks` + `keystore.properties` exist locally only (correctly gitignored — verified). There is no evidence of a secure offsite backup or of Play App Signing enrollment; losing this keystore permanently blocks updates to `com.oristep.app`.
- **ORI-SEC-05 — Production transitive vulnerabilities.** `npm audit --omit=dev`: 9 vulnerabilities — `@grpc/grpc-js` 2×high (via firebase 12.15.0), `@remix-run/router` moderate (via react-router-dom 6.30.3), `protobufjs` moderate. Dev-only adds `vite ≤6.4.3` advisories and `tinypool`.
- **ORI-SEC-06 — No CSP.** Neither `index.html` nor `vercel.json` defines a Content-Security-Policy; the WebView will execute any injected script that slips past sanitization.
- **ORI-UI-01/02/03 — Accessibility.** No modal in the app has `role="dialog"`, `aria-modal`, focus trapping, ESC handling, or focus restoration (FoldMode completion + IntervalSheet, Settings About/Contact, PaperStash form, achievement toast). Ten icon-only controls lack accessible names (PaperStash back/add/clear/delete/close, PrivacyPolicy back, Home continue arrow, LessonReader/QuizRunner back, InstallPrompt dismiss). Five PaperStash and three Browse `<label>`s have no `htmlFor`/`id` association. State is conveyed by color only in toggles/quiz options (no `aria-pressed`/`aria-live`). Heatmap cells are non-focusable `div`s with `title` only. Academy cards are clickable `div`s without keyboard support (contrast: `PatternCard` does this correctly). `index.html:5` sets `user-scalable=no` (WCAG 1.4.4).
- **ORI-UI-03 — Contrast (computed from `index.css` tokens).** Light theme: `ink-light #7E796D` on `#FFFFFF` = **4.34:1** and on `#F9F7F4` = **4.05:1** — below AA 4.5:1 for the body-size text where it is used. Dark theme: `text-white` on accent `#8C8C5A` (Academy/LessonReader/QuizRunner buttons) = **3.5:1**. Alpha-reduced text (`text-ink-light/50…/70`, `text-ink/50`) falls below 3:1. Combined with 9–10 px metadata typography, readability is marginal in several places.
- **ORI-UI-04 — Hardcoded palette in dark mode.** `paperMatcher.ts:184-196` (match chips), `PatternDetail.tsx:224-235,274`, `FoldMode.tsx:294,527`, `PaperStash.tsx:304`, `QuizRunner.tsx:145,201-203,221-222`, `Academy.tsx:206,260,265,280,286`, `Settings.tsx:216-219`, `Projects.tsx:40,136`, `App.tsx:57,68`, `LessonReader.tsx:62,116`, `main.tsx:23-24` (pre-React spinner) use fixed Tailwind palette colors that do not flip with the theme.
- **ORI-PERF-01 — Startup bundle.** `vendor-misc` = 793.86 kB (208.18 kB gzip), above the configured 700 kB warning limit; it is dominated by the Firebase SDK and is loaded eagerly. Route chunks are well split (largest page chunk ≈ 21 kB).
- **ORI-PERF-02 — Responsive images do nothing.** `OptimizedImage.tsx:34-36` builds `?w=300`/`?w=600` srcSet candidates (only honored by Unsplash; Firebase Storage ignores them) and **no call site passes `sizes`**, so the browser assumes `100vw` and always downloads the larger candidate.
- **ORI-TEST-02/03/04 — Quality gates.** 18 unit failures pre-date this audit (verified identical at a stashed baseline): incomplete `vi.mock` factories (missing `syncCompletePattern` etc.), `App.test.tsx` seeding `{completed:true}` as boolean vs the object shape the app reads, expecting "Oops! Something went wrong" while the boundary renders "Something went wrong", and a broken IndexedDB stub in `storage.test`. E2E: the `setOnboardingCompleted` helper seeds localStorage *after* the app has mounted and HashRouter fragment navigation never re-runs the gate (`e2e/helpers.ts:15-22` vs `App.tsx:110-112`), most assertions are wrapped in `if (await x.isVisible())` no-ops, and `offline.spec.ts` contains no offline simulation despite TESTING.md's claim. There is no `lint` or `typecheck` script; `build` does not run `tsc`.
- **ORI-ARCH-01/02/03 — Structure.** Every entity type carries both `estimatedTimeMinutes`/`estimated_time_minutes`-style duplicates (`types.ts:7-11,26-37`), forcing `??` chains in every consumer. `lessonService.getLessons` vs `fetchFreshLessons` and `quizService.getQuizzes` vs `fetchFreshQuizzes` are near-verbatim duplicates that will drift. `FoldMode` (718 LOC), `PaperStash` (413), `Academy` (~290), `PatternDetail` (~240-line render) exceed reasonable component size.

### 3.4 Low findings — one-line register

- **ORI-BUG-10** `LessonPage.tsx:21-25,40-42` / `QuizPage.tsx`: fetch errors only `console.error` → `<Navigate to="/academy">` makes a network failure look like a missing lesson.
- **ORI-BUG-11** `Academy.tsx:50-67`, `LessonPage.tsx:15-28`, `QuizPage.tsx:15-28`, `FoldMode.tsx:300-308`: async setState without mounted/cancellation guards (PrivacyPolicyContent does this correctly — copy that pattern).
- **ORI-BUG-12** `Home.tsx:41-61`: daily-fold `useMemo` deps `[patterns]` only; reads day number inside → never rotates past midnight in a long-lived session.
- **ORI-BUG-13** `AchievementContext.tsx:124-128`: `resetAchievements` doesn't dispatch `oristep-activity`; Home streak/heatmap stale until next fold.
- **ORI-BUG-14** `FoldMode.tsx:227-235`: slug-change reset omits `steps`, `timerPaused`, `countdown`, `showIntervalSheet`.
- **ORI-BUG-15** `FoldMode.tsx:334,509` + `data.ts`: steps without `creaseType` render a "None Crease" badge (all 7 non-crane fallback patterns).
- **ORI-BUG-16** `AchievementContext.tsx:91`: `crane_master` only unlocks for document id `'paper-crane'` — a Firestore crane with another id never triggers it.
- **ORI-BUG-17** `quizService.ts:49-53` parses string XP; `QuizPage.tsx:45`, `QuizRunner.tsx:125`, `Academy.tsx:249` each re-derive with `quiz.xpReward || 100` — three disagreeing fallback chains.
- **ORI-BUG-18** `Home.tsx:170`: `patterns.slice(1, 4)` permanently hides index 0 and can repeat the Daily Fold in "Explore More".
- **ORI-BUG-19** `PaperStash.tsx:369,99-107`; `useAppStore.ts:199,217-252`: quantity may be 0 (no upper bound), no duplicate detection (Quick Add inserts on every click), `paper-${Date.now()}` id fallback collides same-ms, and same-ms `stash_update_${Date.now()}` sync ids would double-remove on `markAsSynced`.
- **ORI-BUG-20** `InstallPrompt.tsx:41-45,65`: `dismissed` outcome never hides the banner; `animate-in …` classes require tailwindcss-animate which is not installed (no-ops).
- **ORI-BUG-21** `OfflineIndicator.tsx:33`: returns `null` before the `AnimatePresence`, so the exit animation can never play.
- **ORI-BUG-22** `LessonReader.tsx:70,85,134`: missing `xpReward`/`readingTimeMinutes` render "Complete & Earn undefined XP" / " min read".
- **ORI-SEC-07** `PatternDetail.tsx:208`: `paper.color` goes into `style={{ background }}` when it starts with `#`, unvalidated (local-only data; low exploitability).
- **ORI-UI-05** `Onboarding.tsx:57,66,25-30`: no Back on the recommendation step (top bar hidden at step 3), progress dots hardcode `[1,2]`, refresh/restart loses all selections, and the interest list omits 5 valid `PatternCategory` values (Traditional, Flowers, Geometrical, Useful, Beginner) so those Firestore patterns can never be interest-matched.
- **ORI-UI-06** `FoldMode.tsx:458,470-480`: TransformWrapper defaults capture wheel/pan inside a scrollable container; `key={viewIndex}` remounts the whole transformer each step.
- **ORI-UI-07** `PaperStash.tsx:110`, Settings resets: `window.confirm` — native dialog, inconsistent with the app's custom sheets.
- **ORI-PERF-03** `FoldMode.tsx:671,684,698-715`: the "isolated" ticker calls FoldMode's own `setCountdown` → full FoldMode tree re-render every second while active; zero `React.memo` in the codebase; `BottomNav.tsx:16` and `PatternCard.tsx:24` subscribe to the whole progress store without using it.
- **ORI-PERF-04** `index.css:1`, `index.html:12-13`: Google Fonts fetched at runtime; PWA font caching does not apply inside the native WebView (no SW on native, `main.tsx:10-12`).
- **ORI-TEST-05** `src/test/mocks/handlers.ts`: single handler for a REST endpoint the app never calls; TESTING.md's MSW guidance and "offline E2E" claim are inaccurate.
- **ORI-ARCH-04** Dead code: `notificationService` (all six methods empty; call sites commented at `App.tsx:88,111,160`, Settings import unused, notifications section commented "Removed temporarily for debugging" `Settings.tsx:133-135`), `SyncIndicator` (renders empty; render commented out), `InstallPrompt` (PWA-only, cannot fire in the native WebView), `resetStash`, legacy `UserData.stash` (`types.ts:65-68`), `QuizRunner.tsx:120-123` `finalScore`, unused `Bell/Clock/X` imports in Settings, dead effect `App.tsx:114-118`.
- **ORI-ARCH-05** `@capacitor/android|core|cli` live in devDependencies (unconventional); `@types/dompurify` likely obsolete for dompurify ≥3 (verify); `msw` effectively unused; `@rollup/rollup-linux-x64-gnu` platform-pinned in shared devDependencies.
- **ORI-ARCH-06** `README.md:27,31-37` still documents Supabase (the app uses Firebase) and "no mobile account login" while anonymous auth runs at startup; `TESTING.md:16` claims offline E2E that doesn't exist; `INTERACTIVE_AUDIT_SUMMARY.md` claims 100/100 and "TypeScript Errors: 0" (currently 9) and admits Settings wasn't audited in detail; `GOOGLE_PLAY_AUDIT_REPORT.md` claims ProGuard disabled (it's enabled since `build.gradle:36-37`), orphan `public/sounds/` (directory no longer exists), and "No authentication required" (anonymous auth is configured).
- **ORI-ARCH-07** `.env.example:7-8` and `.env.local` still carry Supabase vars (Supabase appears nowhere in source — verified by grep).
- **ORI-BUG-23** `FoldMode.tsx:371-373`: refs assigned during render (works, but impure under concurrent rendering).
- **ORI-BUG-24** `patternService.ts:116-120`: sort does a `docs.find()` per comparison (O(n²); trivial at current scale).

---

## 4. Security Findings

### 4.1 Confirmed issues

| ID | Issue | Severity | Evidence |
|---|---|---|---|
| ORI-SEC-01 | Privacy policy contradicts anonymous-auth + Firestore-write architecture | Critical (for publishing) | §3.2 |
| ORI-SEC-02 | Hardcoded Firebase web API key fallback in a script pushed to origin | High | commit `890096a` on `origin/main` |
| ORI-SEC-03 | dompurify 3.4.12 — 1 critical + 2 moderate advisories in the app's sole sanitizer | High | `npm audit --omit=dev` |
| ORI-SEC-05 | Transitive production advisories: `@grpc/grpc-js` 2×high, `@remix-run/router`, `protobufjs` | Medium | `npm audit --omit=dev` |
| ORI-SEC-06 | No Content-Security-Policy on web or in the WebView | Medium | `index.html`, `vercel.json` |
| ORI-SEC-07 | Unvalidated color string → CSS style sink | Low | `PatternDetail.tsx:208` |

**What is demonstrably right:** both raw-HTML sinks pass through `DOMPurify.sanitize` (`PrivacyPolicyContent.tsx:196`, `LessonReader.tsx:24,106`) — no other `dangerouslySetInnerHTML` exists in `src/`. No secrets are tracked by git (173 tracked files scanned: only `.env.example`, the migration script, and `firebase.ts` match sensitive patterns, and the latter two were inspected — `firebase.ts` is env-only). All network traffic is HTTPS (Firebase SDK; no `http://` endpoints found). Android: only `INTERNET` permission, no `usesCleartextTraffic`, `FileProvider` `exported="false"`, release builds R8-minified.

### 4.2 Potential concerns (cannot be confirmed or denied from the repo)

- **ORI-SEC-04** Firestore security rules are not codified anywhere. If the live rules are permissive (e.g., test-mode rules), anonymous users could read other users' progress or write outside their own subtree. Verify and commit rules-as-code.
- **ORI-SEC-09** `index.html:16-30` monkey-patches `window.fetch` (documented purpose: resolve relative URLs in the WebView). Benign as written, but it is a global surface every future dependency inherits — keep it minimal or remove once unneeded.
- The GitHub repository hosting `origin/main` may be public; if so, the ORI-SEC-02 key has been publicly exposed and should be rotated.

---

## 5. Performance Findings (measured)

**Build & bundle (measured this audit, `npm run build`):**

| Metric | Value |
|---|---|
| Build time | 5.66 s (2137 modules) |
| `dist/` total | 1.5 MB |
| `vendor-misc` chunk (Firebase SDK et al.) | **793.86 kB (208.18 kB gzip)** — exceeds the 700 kB warning limit |
| `vendor-react` / `vendor-motion` / `vendor-router` | 194 kB / 128 kB / 23 kB (60.7 / 42.1 / 8.5 gzip) |
| Largest route chunk | ≈ 21 kB (well split; most pages ≤ 18 kB) |
| CSS | ~56 kB single file (cssCodeSplit off) |
| PWA precache | 37 entries, 1411 KiB |
| Release AAB (stale, Aug 4) | 12 MB |
| Unreferenced asset files | `assets/oristep-icon.png` 1.7 MB + `assets/oristep-splash.png` 1.9 MB (repo only, not bundled) |

**Runtime characteristics (static analysis):**

- Route-level lazy loading is implemented correctly (`App.tsx:19-29`) with eager Onboarding — good startup shape.
- ORI-PERF-01: the 208 kB-gzip vendor chunk is the main startup cost; deferring Firebase behind the first content fetch (dynamic import) is the highest-leverage optimization.
- ORI-PERF-02: responsive images are effectively disabled in practice (no `sizes`, CDN-only `?w=` params).
- ORI-PERF-03: while the auto-advance timer runs, the entire FoldMode tree re-renders once per second; the app uses no memoization anywhere; two components subscribe to a whole store they never read.
- ORI-PERF-04: fonts are a blocking-ish network dependency in the native WebView (no service worker there).
- IndexedDB access is in-memory-cached after init (good), with the init-race caveat of ORI-BUG-07.
- No memory-leak patterns found in timers/intervals other than ORI-BUG-05 (600 ms window) — all other intervals clean up correctly.

---

## 6. Testing Results

All commands executed fresh on October 31, 2026, from `/home/ayoub/Downloads/ORIGAMI_APP-main/ORIGAMI_APP-main`:

| Command | Result | Interpretation |
|---|---|---|
| `npx tsc --noEmit` | **9 errors** (exit 2) | 1 real latent bug (`syncManager.ts:72` — ORI-BUG-01); 1 typing conflict (`OptimizedImage.tsx:51`, motion `onDrag`); 7 in test infrastructure (3 default-vs-named imports, 3 missing vitest global types, 1 stale mock shape). None in Phase-2-modified files. |
| `npm run test -- --run` | **12 passed / 18 failed** (30 tests; 10 files failed, 2 passed) | Verified identical at a stashed HEAD baseline → all 18 pre-existing. Failure causes: vitest collecting `e2e/*.spec.ts` (5 "files"), incomplete `vi.mock` factories (Home/App/Settings/Browse), stale seed shape and copy in `App.test.tsx`, IDB stub in `storage.test`. The suites covering current code pass: `patternService.test.ts` 4/4, `useAppStore.test.ts` 4/4. |
| `npm run test:e2e` | **9 failed / 1 passed** (stable across three runs) | Identical failure set at HEAD baseline. Root causes are stale specs, not app bugs: onboarding seeded after mount + HashRouter never remounts; expectations for removed copy; soft `if (isVisible())` assertions; no offline simulation in `offline.spec.ts`. |
| `npm run build` | **Success** (5.66 s) | Production build is green; chunk-size warning (vendor-misc 793.86 kB > 700 kB limit) is informational. |
| `npm audit --omit=dev` | **9 vulnerabilities** (4 moderate, 4 high, 1 critical) | Critical: dompurify (→ 3.4.17). High: @grpc/grpc-js ×2 (→ firebase major bump needed). Moderate: @remix-run/router, protobufjs. |
| `npm audit` (all deps) | 39 vulnerabilities (4 low, 18 moderate, 12 high, 5 critical) | Dev-only additions: vite ≤6.4.3 advisories (dev server), tinypool (needs vitest 4). |
| `npm outdated` | 34 packages outdated | Notable majors behind: firebase 12→13, react-router-dom 6→7, typescript 5.8→7, motion 12→14. No update performed (audit-only). |
| `npx vitest list` | Collection crash on `e2e/*.spec.ts` | Confirms ORI-TEST-01. |
| ESLint | **Not configured** | No config file exists; nothing to run. |

**Caveat honored from the brief:** no feature is claimed "verified" merely because its source looks correct. Features verified by *execution*: production build, pattern-service fallback chain (unit-tested), Zustand store actions (unit-tested), Phase-2 fixes (unit suites + code inspection). Features NOT verified by execution in this audit: FoldMode full flow on device, Firebase reads against the live project (console-dependent), Android APK on hardware — flagged as gaps in the verdict reasoning.

---

## 7. Google Play Publishing Readiness

Requirements checked against official Google Play documentation (October 2026):

### 7.1 Technical blockers (before any upload)

| # | Item | Status |
|---|---|---|
| 1 | Target API level | ✅ **Compliant** — `targetSdkVersion 36` meets the requirement in force since August 31, 2026 (new apps and updates must target Android 16 / API 36) |
| 2 | 64-bit support | ✅ Capacitor default (no native code beyond WebView) |
| 3 | Fresh, signed `.aab` | ❌ Existing AAB is stale (Aug 4); rebuild + `npx cap sync android` required; versionCode 1 is correct for the first upload |
| 4 | App signing | ⚠️ Local keystore exists and is untracked (good), but Play App Signing must be enrolled in Console and the keystore+passwords backed up securely — losing it permanently locks `com.oristep.app` |
| 5 | Critical advisory | ❌ dompurify critical should be patched before review builds are distributed |

### 7.2 Policy & compliance blockers

1. **ORI-SEC-01 — Data Safety accuracy.** The Data safety form must reflect reality: anonymous account creation (`signInAnonymously`) and, if sync remains, App activity + identifiers stored via pseudonymous IDs. The current "zero-collection" claims in the policy and the code's actual architecture cannot both be true.
2. **Account deletion.** Per [Google's account deletion policy](https://support.google.com/googleplay/android-developer/answer/13327111), apps that allow account creation must offer in-app account deletion and a web "Delete Account" URL in the Data safety form. Firebase anonymous auth creates accounts; today there is no deletion path, and even the local "Delete All Data" is incomplete (ORI-BUG-03). If Option A (remove accounts entirely) is chosen, this requirement falls away — which is the cleanest route for v1.
3. **Privacy policy hosting.** A policy URL is required. `public/privacy-policy.html` exists and the Vercel deployment can host it — but the content must first match actual behavior (ORI-SEC-01), and the contact address is a personal Gmail (professional-look recommendation, not a blocker).

### 7.3 Store listing requirements (missing assets)

- App icon 512×512: ✅ present (`store-icon-512x512.png`).
- **Feature graphic 1024×500: ❌ missing.**
- **Phone screenshots (min 2, 9:16 or 16:9): ❌ not produced** (the `gui-test-screenshots/` QA captures are not listing assets).
- Short/full description, content-rating questionnaire, ads declaration (none), target audience & data-safety sections: to be completed in Console.

### 7.4 Testing-track requirement

For a **personal developer account created after November 13, 2023**, production access requires a closed test with **≥12 testers opted in continuously for the 14 days** before applying ([official requirement](https://support.google.com/googleplay/android-developer/answer/14151465)). Plan the timeline around this; it applies before any production submission regardless of app quality.

### 7.5 Verdict inputs

- Technical blockers: 2 (stale AAB, critical advisory).
- Policy blockers: 1–2 (Data Safety/policy contradiction; account deletion if accounts stay).
- Listing gaps: feature graphic, screenshots, Console questionnaires.
- Everything else (permissions, SDK, content policy exposure: no ads, no user-generated content sharing, all-ages content) is ready.

---

## 8. Technical Debt

**Dead / dormant code (safe to remove):** `notificationService` stub + its orphaned settings fields (`types.ts:69-74`, `useAppStore.ts:61-63`) and commented call sites (`App.tsx:88,111`, `Settings.tsx:133-135`); `SyncIndicator` (render commented; idle branch renders an empty fixed div); `InstallPrompt` (PWA-only; cannot fire in the native WebView); `resetStash` + legacy `UserData.stash`; `QuizRunner.finalScore`; unused Settings imports; dead effect `App.tsx:114-118`; `msw` handlers.

**Duplication:** Firestore→entity mappers duplicated per service (ORI-ARCH-02); streak logic previously duplicated (now unified); dual naming schema (ORI-ARCH-01).

**Configuration debt:** no `lint`/`typecheck` scripts; non-strict tsconfig; vitest collection gap (ORI-TEST-01); Capacitor packages in devDependencies; stale Supabase env vars (ORI-ARCH-07); stale docs (ORI-ARCH-06); `metadata.json` AI-tool artifact; 8 `.playwright-cli/` snapshots tracked; stray logs and `test_code.txt`/`run_e2e_tests.js` on disk (untracked).

**Oversized components:** FoldMode 718 LOC (the primary refactor target), PaperStash 413, useAppStore 327, Settings 327, Browse 321, PatternDetail 308, Academy ~298.

---

## 9. Prioritized Action Plan

### P0 — Critical (must fix immediately; blocks any release)
1. **Resolve the privacy posture (ORI-SEC-01):** either remove anonymous auth + sync upload paths (recommended for v1) or rewrite the policies and implement account/data deletion with honest Data Safety answers. All three policy copies must agree.
2. **Patch dompurify → 3.4.17 (ORI-SEC-03)** and plan the firebase bump for the grpc-js highs (ORI-SEC-05).
3. **Fix or remove the sync path (ORI-BUG-01)** — if Option A above, deleting `syncManager`/`syncQueue` resolves both this and half of ORI-SEC-01.
4. **Make "Delete All Local Data" complete (ORI-BUG-03)** — clear IDB-only keys.
5. **Remove the hardcoded API key fallback (ORI-SEC-02)** and verify/rotate key restrictions in Google Cloud.

### P1 — High (must fix before production)
6. Fix FoldMode cold deep-link dead-end (ORI-BUG-02) — mirror PatternDetail's fix.
7. Repair the quality gates: vitest `include` (ORI-TEST-01), add `typecheck` (and ideally `lint`) scripts, enable tsconfig `strict` incrementally (ORI-TEST-04); repair or retire the 18 stale unit tests and the E2E seeding helper (ORI-TEST-02/03).
8. Pause the auto-advance timer while IntervalSheet is open and break the completion-modal loop (ORI-BUG-04); clear the LessonReader timer (ORI-BUG-05).
9. Guard `favorites` access consistently (ORI-BUG-06).
10. Decide `allowBackup` (ORI-AN-02); commit Firestore rules-as-code and verify live rules (ORI-SEC-04); rebuild the AAB and enroll Play App Signing before upload (ORI-AN-01/03).
11. Produce store assets: feature graphic 1024×500 + phone screenshots (§7.3).

### P2 — Medium (should fix soon)
12. Wire the Tailwind v4 `dark:` variant to the app toggle (`@custom-variant`) and tokenize the ~20 hardcoded palette colors (ORI-BUG-08, ORI-UI-04); fix the pre-React spinner colors in `main.tsx`.
13. Remove the FoldMode badge overlay (ORI-BUG-09); improve lazy-image `sizes`/CDN params or drop the srcSet (ORI-PERF-02); consider dynamic-importing Firebase to shrink the startup chunk (ORI-PERF-01).
14. Accessibility pass: modal roles + focus management, aria-labels on the ten unnamed icon buttons, label `htmlFor` associations, remove `user-scalable=no`, raise `ink-light` contrast one step (ORI-UI-01/02/03).
15. Deduplicate service mappers; start the dual-schema retirement (ORI-ARCH-01/02); split FoldMode (ORI-ARCH-03).
16. Fix the Low bugs batch (ORI-BUG-10…22) — most are one-liners.

### P3 — Low (future improvements)
17. Onboarding polish (back navigation on step 3, persisted draft, full category list — ORI-UI-05); replace `window.confirm` with in-app sheets (ORI-UI-07); memoize hot components and stop whole-store subscriptions (ORI-PERF-03); self-host fonts (ORI-PERF-04); documentation refresh (ORI-ARCH-06); repo cleanup (ORI-ARCH-07/08).

---

## 10. Final Verdict

| Category | Score | Reasoning |
|---|---:|---|
| **Architecture** | **7/10** | Clean layering, one-way dependencies, consistent naming, sensible route splitting. Deducted for the dual-schema types, duplicated mappers, and 700-line FoldMode. |
| **Code Quality** | **6/10** | Good fallback/error discipline and consistent style; deducted for non-strict TS with 9 standing errors, `any` at public prop boundaries, dead code, and skipped type checking. |
| **React Implementation** | **6/10** | Correct error boundary, lazy routes, hardware-back coordination; deducted for zero memoization, whole-store subscriptions, the FoldMode deep-link dead-end, timer leaks, and refs-in-render. |
| **Data Management** | **6.5/10** | Layered IndexedDB/localStorage/fallback design with migration is genuinely robust; deducted for the init race, incomplete reset, unvalidated stash input, and no corruption guard. |
| **Security** | **5.5/10** | DOMPurify everywhere and clean secret hygiene are real strengths; deducted for the open critical advisory in that very sanitizer, no CSP, unverifiable Firestore rules, and a pushed key fallback. |
| **UI/UX** | **6.5/10** | Cohesive design system, good loading/empty states, solid onboarding concept; deducted for the dark-mode defects, the FoldMode overlay bug, and systematic accessibility gaps. |
| **Performance** | **7/10** | 1.5 MB dist, aggressive route splitting, PWA precache; deducted for the 208 kB-gzip startup vendor chunk, no-op responsive images, and per-second full-tree re-renders. |
| **Android Integration** | **8/10** | API 36 (ahead of the Aug 31, 2026 mandate), single permission, R8 + baseline profile, adaptive icons, splash, correct plugin set; deducted for the stale AAB and signing-operations risk. |
| **Testing** | **4/10** | Three tiers of tests exist and the two suites covering current code pass; but the runner is broken by configuration, 18 failures are stale, E2E assertions are structurally weak, and no lint/typecheck gate exists. |
| **Privacy Compliance** | **4/10** | The policy is well-intentioned and GDPR/COPPA-shaped but factually contradicted by the architecture; deletion guarantees are incomplete. |
| **Google Play Readiness** | **4.5/10** | Technically near-ready (SDK, permissions, signing config, bundle); blocked by Data Safety accuracy, deletion requirements, one critical advisory, and missing listing assets. |

### VERDICT: **NOT READY FOR RELEASE**

**Why:** A release today would submit an app whose privacy policy and Data Safety declarations contradict its own architecture (ORI-SEC-01), carrying an open critical advisory in its only sanitizer (ORI-SEC-03), with a data-deletion guarantee that fails (ORI-BUG-03), from a stale bundle (ORI-AN-01), and without mandatory listing assets. None of these require redesigning the app — the P0 list is roughly a day of focused work — but until they land, submission would risk rejection or post-review removal.

**Realistic path:** complete P0 (≈1 day) + P1 (≈2–4 days), rebuild the bundle, produce the two missing store assets, then run the mandatory closed test (12 testers / 14 days). At that point the app is a credible **READY FOR CLOSED TESTING**, and after one polish cycle (P2), **READY FOR PRODUCTION SUBMISSION** is an achievable near-term state. The foundation — architecture, native shell, content, offline behavior — is strong enough that this is a compliance and hardening gap, not a product gap.

---

*Audit performed analysis-only. No source, configuration, or documentation files were modified; the sole artifact produced is this report. All severity calls are evidence-backed by the file:line references above; where a risk could not be confirmed from the repository (Firestore rules, GitHub repo visibility), it is explicitly labeled as potential rather than confirmed.*

**Official sources consulted for §7:** [Target API level requirements](https://support.google.com/googleplay/android-developer/answer/13815188) · [Account deletion requirements (Data safety)](https://support.google.com/googleplay/android-developer/answer/13327111) · [App testing requirements (12 testers / 14 days)](https://support.google.com/googleplay/android-developer/answer/14151465)
