# Phase 2: Premium Frontend - Research

**Researched:** 2026-12-04
**Domain:** Responsive React/Vite Landing Overview & Client-Side Repository Dashboard
**Confidence:** HIGH (grounded directly in Phase 1 codebase, `02-CONTEXT.md`, and `02-UI-SPEC.md`)

## User Constraints (from 02-CONTEXT.md)

### Locked Decisions
- **D-01:** Structure Phase 2 as two focused views (`Overview` landing and `Dashboard` workspace) switched via header/CTA state without adding a router library.
- **D-02:** Provide a minimal top navigation bar with the PortFlow wordmark and a 2-tab switch (`Overview` / `Dashboard`) only; omit unbuilt Phase 3+ navigation items.
- **D-03:** Preserve the loaded GitHub session (username, profile, repos, pagination state, errors) in memory when switching between `Overview` and `Dashboard`.
- **D-04:** On `Overview`, provide a primary CTA (`Open Dashboard`) plus an optional secondary sample trigger (`Preview with aafreenm7`) that runs only on explicit click (zero passive API calls).
- **D-05:** Client-side Dashboard search matches `name`, `description`, `topics`, and primary `language` case-insensitively on loaded repositories.
- **D-06:** Dashboard toolbar filters by primary `language` (dropdown derived from loaded repos), `Has live demo` toggle (`homepage` present), optional topic-chip click filtering, and `Clear filters`.
- **D-07:** Support sorting by `Recently updated` (default), `Name (A–Z)`, and `Most stars`; extend `normalizeRepo` in `src/services/github.js` with `updatedAt` (`updated_at`) and `stargazersCount` (`stargazers_count`) from the existing `GET /users/{username}/repos` payload (zero extra requests).
- **D-08:** Search, filter, and sort run purely client-side over loaded repos without triggering GitHub requests; keep `Load More` visible when unloaded pages remain and show a subtle hint when filters are active with remaining pages.

### Deferred Ideas
- Phase 3+ project selection, customization, reordering, `localStorage` persistence, and JSON export (`PM-01`–`PM-05`).
- Portfolio integration (`PORT-01`–`PORT-03`), profile README integration (`README-01`–`README-02`), and automatic sync (`SYNC-01`–`SYNC-06`).

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| UI-01 | Landing page explains that PortFlow synchronizes existing portfolios and GitHub profile READMEs rather than building portfolio websites. | `OverviewPage` hero & 3-step workflow section with `02-UI-SPEC.md` approved copy and zero passive GitHub fetches (`D-01`, `D-04`). |
| UI-02 | Developer dashboard displays repository cards and supports searching, filtering, and sorting the fetched repositories. | Pure `src/services/repoFilters.js` (`filterAndSortRepos`, `extractLanguageOptions`) + `normalizeRepo` `updatedAt`/`stargazersCount` extension + `DashboardToolbar` (`D-05`–`D-08`). |
| UI-03 | Landing page and dashboard remain usable across mobile, tablet, and desktop sizes and use the specified charcoal, restrained-border, clear-typography visual direction. | `02-UI-SPEC.md` charcoal palette, 4-size type scale, 4px spacing tokens, 1/2/3-column grid, 44px touch targets, and 320px-safe wrapping. |

## Summary

Phase 2 builds directly on Phase 1's verified React 19 + Vite 8 + plain CSS architecture (`src/services/github.js`, `src/App.jsx`, `src/App.css`, `src/index.css`) without adding routing, CSS frameworks, or new npm dependencies. Because GitHub's `GET /users/{username}/repos` response already returns `updated_at` and `stargazers_count` on every repository item, extending `normalizeRepo` requires zero extra API requests and preserves the unauthenticated 60 req/hr quota.

Extracting client-side search, language/topic/demo filtering, and sorting into a pure module (`src/services/repoFilters.js`) makes all `UI-02` behaviors deterministically testable via Node's built-in `node:test` runner (`npm test`) while keeping `App.jsx` clean and modular via small focused components (`OverviewPage.jsx`, `DashboardToolbar.jsx`).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| View switching (`Overview` / `Dashboard`) & in-memory session retention | Browser / Client (`src/App.jsx`) | — | State-driven 2-view toggle without external router (`D-01`–`D-03`). |
| Client-side search, language/topic/demo filtering, & sorting | Browser / Client (`src/services/repoFilters.js`) | — | Pure transformations over already-fetched arrays; zero GitHub requests (`D-05`–`D-08`). |
| Repository normalization (`updatedAt`, `stargazersCount`) & public `GET` reads | Browser / Client (`src/services/github.js`) | GitHub REST API | Single read-only API boundary carrying forward Phase 1 security invariants. |
| Persistence, selection overrides, or destination writes | Out of scope | — | Deferred to Phases 3–6 (`02-CONTEXT.md`). |

## Standard Stack

Preserves the exact existing dependencies (`react` `19.3.1`, `react-dom` `19.3.1`, `vite` `8.4.1`, `@vitejs/plugin-react` `6.3.1`, `eslint` `10.15.0`) and built-in Node `node:test` (`v24.21.0`). Zero package installs or updates are required (`T-02-SC`).

## Architecture Patterns

### Pattern 1: Pure Client-Side Repository Query Pipeline (`src/services/repoFilters.js`)
Keep filtering and sorting pure and deterministic:
- `extractLanguageOptions(repos)` → returns unique sorted non-empty primary `language` strings from loaded repos.
- `filterAndSortRepos(repos, { query, language, topic, hasDemoOnly, sortBy })`:
  - `query`: trimmed lowercase substring matched against `repo.name`, `repo.description`, `repo.language`, and `repo.topics`.
  - `language`: exact match when non-empty.
  - `topic`: exact case-insensitive match when a topic chip filter is active.
  - `hasDemoOnly`: keeps repos with truthy `repo.homepage`.
  - `sortBy`:
    - `'updated'` (default): descending `Date.parse(updatedAt)` (fallback to original index for missing/equal timestamps).
    - `'name'`: ascending `localeCompare` (`en`, `{ sensitivity: 'base' }`), tie-broken by `id`.
    - `'stars'`: descending `stargazersCount` (missing -> `0`), tie-broken by `updatedAt` / original order.

### Pattern 2: State-Driven Two-View Shell (`src/App.jsx`)
- `activeView`: `'overview' | 'dashboard'` (defaults to `'overview'` so visitors first see the positioning landing page `UI-01`).
- Clicking `Open Dashboard` sets `activeView = 'dashboard'`.
- Clicking `Preview with aafreenm7` sets `activeView = 'dashboard'`, sets `usernameInput = 'aafreenm7'`, and explicitly invokes `runLookup('aafreenm7')` (`D-04`).
- Switching tabs via top nav toggles `activeView` only; `profile`, `repos`, `nextUrl`, `lookupError`, `repoError`, `pageError`, and filter state remain intact in memory (`D-03`).

### Pattern 3: `eslint.config.js` Compatibility
`eslint.config.js` applies `globals.browser` to all `**/*.{js,jsx}` files. Keep any new test files in `tests/*.test.js` using pure ESM + `node:test` + `node:assert/strict` + browser-compatible globals (`URL`, `Response`, `globalThis`, `import.meta.url`) so `npm run lint` passes without modifying `eslint.config.js`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Client-side routing | `react-router` or hash-history state machine | React state `activeView` (`'overview' \| 'dashboard'`) per `D-01` |
| Complex search indexing | Fuzzy-search npm packages | Deterministic lowercase substring matching across 4 fields (`D-05`) |
| Icon packs / CSS frameworks | `lucide-react`, Tailwind, shadcn | Existing CSS custom properties (`src/index.css`, `src/App.css`) + semantic text labels |

## Common Pitfalls

- **Sorting mutates state array in place:** `[].sort()` mutates; always copy (`[...filtered].sort(...)`) in `filterAndSortRepos` so React state and Phase 1's `Load More` append order stay uncorrupted.
- **Confusing empty-filter state with empty-repo state:** Only show `No public repositories` when `repos.length === 0`; show `No matching repositories` + `Clear filters` when `repos.length > 0 && visibleRepos.length === 0`.
- **Accidental fetch on `Overview` load or filter typing:** Never call `lookupGitHubUser` in `useEffect` on mount; only trigger from explicit button/form actions (`D-04`, `D-08`).
- **320px toolbar overflow:** Native `<select>` and long topic chip filters must use `min-width: 0; max-width: 100%;` inside flex/grid items.

## Validation Architecture

### Test Framework
- Built-in `node:test` via `npm test` (`package.json`), `npm run lint` (`eslint .`), and `npm run build` (`vite build`).
- Add `tests/repoFilters.test.js` for pure filtering, sorting, language extraction, and `updatedAt`/`stargazersCount` normalization; expand `tests/github.test.js` for Phase 2 `UI-SPEC` copy/CSS/security checks across `src/` and `dist/`.

### Sampling Rate
- **After every task:** `npm test` and `npm run lint` (< 2s)
- **After every wave:** `npm run build && npm test && npm run lint`

## Security Domain

- ASVS L1 applies (`V1` Encoding/Sanitization, `V2` Validation, `V3` Web Frontend Security).
- Retain `src/services/github.js` GET-only + `credentials: 'omit'` + `https:`-only `safeHttpsUrl` + React text rendering (zero `dangerouslySetInnerHTML`, zero tokens/Authorization).
- Ensure `src/` and `dist/` security regression scans in `tests/github.test.js` cover any newly added `src/components/*.jsx` and `src/services/repoFilters.js` files automatically (`collectFiles(join(projectRoot, 'src'), ...)`).

## Open Questions (RESOLVED)

1. **Should `updatedAt` and `stargazersCount` require extra GitHub API endpoints?** — **RESOLVED (`D-07`):** No; both `updated_at` and `stargazers_count` are already present in GitHub's `GET /users/{username}/repos` response. `normalizeRepo` maps them directly with zero extra requests.
2. **Should `Overview` auto-load a sample profile on mount?** — **RESOLVED (`D-04`):** No; `Overview` makes zero passive API calls. Only an explicit click on `Preview with aafreenm7` navigates to `Dashboard` and executes the lookup.
