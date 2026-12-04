---
phase: 01-github-integration
plan: 01
subsystem: api
tags: [react, vite, github-rest, fetch, node-test]

requires: []
provides:
  - Browser-only unauthenticated GitHub REST profile and initial repository service (`src/services/github.js`)
  - Interactive username search, profile summary, repository card rendering, and error/rate-limit recovery (`src/App.jsx`, `src/App.css`)
  - Built-in `node:test` test suite and `npm test` script (`tests/github.test.js`, `package.json`)
affects: [01-02-PLAN.md, phase-02-premium-frontend]

actuals:
  tasks: 2
  commits: 0

tech-stack:
  added: [node:test]
  patterns: [unauthenticated-get-only-fetch, explicit-submit-state-machine, utc-rate-limit-formatting, safe-https-url-normalization]

key-files:
  created:
    - src/services/github.js
    - tests/github.test.js
  modified:
    - src/App.jsx
    - src/App.css
    - package.json

key-decisions:
  - "Kept browser requests strictly unauthenticated GET with credentials: 'omit' and no Authorization header."
  - "Preserved loaded profile summary when initial repository fetch fails, showing repository-specific recovery distinct from empty repositories."
  - "Disabled manual retry only when a reliable provider x-ratelimit-reset epoch exists and has not elapsed, without automatic retry timers."

patterns-established:
  - "API boundary normalization: normalizeProfile, normalizeRepo, safeHttpsUrl, and GitHubApiError isolate raw GitHub responses from React state."

requirements-completed: [GHUB-01, GHUB-03, GHUB-04, GHUB-05]

coverage:
  - id: D1
    description: "Explicit username lookup submits unauthenticated GET requests for profile and initial 12 repositories without per-repo language fan-out."
    requirement: "GHUB-01"
    verification:
      - kind: unit
        ref: "tests/github.test.js#fetches profile and initial 12 repositories with unauthenticated GET and omitted credentials"
        status: pass
    human_judgment: false
  - id: D2
    description: "Repository and profile normalization expose core identity, primary language, topics, GitHub URL, and safe HTTPS homepage only."
    requirement: "GHUB-03"
    verification:
      - kind: unit
        ref: "tests/github.test.js#normalizeRepo exposes primary language, topics, GitHub URL, and safe homepage only"
        status: pass
    human_judgment: false
  - id: D3
    description: "Error classification distinguishes profile 404, rate limits (with/without UTC reset), network/timeout failures, and HTTP errors while keeping profile on repo failure."
    requirement: "GHUB-04"
    verification:
      - kind: unit
        ref: "tests/github.test.js#Error classification, UTC rate-limit metadata, and partial profile recovery (Task 2)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Live browser lookup of aafreenm7 returns real public GitHub data with no token or write request."
    requirement: "GHUB-05"
    verification: []
    human_judgment: true
    rationale: "Requires live browser verification against github.com after Wave 2 completes."

duration: 3 min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 01: GitHub Profile & Initial Repository Lookup Summary

**Unauthenticated browser GitHub REST lookup with explicit submit, core profile and primary-language repository rendering, and typed error/rate-limit recovery.**

## Performance

- **Duration:** 3 min
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- Added `"test": "node --test"` to `package.json` with zero new package dependencies.
- Implemented `src/services/github.js` with `GET`-only unauthenticated `fetch`, `credentials: 'omit'`, GitHub `Accept` and `X-GitHub-Api-Version: 2026-03-10` headers, safe HTTPS link filtering, and typed `GitHubApiError` classification.
- Replaced the Vite starter screen in `src/App.jsx` and `src/App.css` with an accessible username search form, profile summary (avatar or initials), initial 12-repository grid, empty state, and rate-limit/error recovery copy matching `01-UI-SPEC.md`.
- Added 12 passing `node:test` unit tests in `tests/github.test.js`.

## Files Created/Modified
- `src/services/github.js` - Public GitHub REST GET client, normalization, error classification, UTC reset formatting, and UI-SPEC error copy helpers.
- `src/App.jsx` - Explicit-submit React lookup state machine, profile summary, repository cards, and actionable error/empty/loading regions.
- `src/App.css` - Phase 1 charcoal surface tokens, accessible focus rings, responsive grid, and button/status styles.
- `tests/github.test.js` - Mocked `node:test` coverage for Task 1 and Task 2 behaviors.
- `package.json` - Added `test` script running `node --test`.

## Decisions Made
None - followed plan as specified.

## Deviations from Plan
None - plan executed exactly as written (local git commits deferred because `.git/index.lock` is read-only inside the sandbox).

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Wave 1 (`01-01`) complete and verified (`npm test`: 12/12 pass, `npm run lint`: pass, `npm run build`: pass). Ready for Wave 2 (`01-02-PLAN.md`).

## Self-Check: PASSED
