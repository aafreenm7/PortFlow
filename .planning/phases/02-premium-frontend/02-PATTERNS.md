# Phase 2: Premium Frontend - Pattern Map

**Mapped:** 2026-12-04
**Files analyzed:** 8
**Analogs found:** 6 / 8 direct codebase analogs

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/services/github.js` (modify) | service / normalizer | request-response | `src/services/github.js` | exact analog (`normalizeRepo`) |
| `src/services/repoFilters.js` (create) | pure transform | in-memory batch | `src/services/github.js` (`appendUniqueRepos`) | strong pure-helper analog |
| `src/components/OverviewPage.jsx` (create) | component / landing | static + CTA callback | `src/App.jsx` | direct JSX component analog |
| `src/components/DashboardToolbar.jsx` (create) | component / controls | controlled form inputs | `src/App.jsx` (`.lookup-form`) | direct JSX + accessibility analog |
| `src/App.jsx` (modify) | page shell / orchestration | view & session state | `src/App.jsx` | exact analog |
| `src/App.css` (modify) | component & layout styles | static presentation | `src/App.css` | exact analog |
| `src/index.css` (modify) | global design tokens | static presentation | `src/index.css` | exact analog |
| `tests/repoFilters.test.js` & `tests/github.test.js` (create/modify) | test | unit + bundle scan | `tests/github.test.js` | exact `node:test` ESM analog |

## Shared Patterns

- **CSS Custom Properties (`src/index.css`):** Reuse `--pf-bg`, `--pf-surface`, `--pf-accent`, `--pf-danger`, `--pf-border`, `--pf-text`, `--pf-muted`, `--pf-sans` across all new nav, overview, and toolbar styles.
- **Responsive Grid & 320px Safety (`src/App.css`):** Keep `max-width: 1126px`, `<768px` 1-column / full-width controls, `768px–1119px` 2-column, `1120px+` 3-column, `min-height: 44px`, `:focus-visible`, and `overflow-wrap: anywhere`.
- **Browser ESLint + `node:test` (`tests/github.test.js`):** Use `node:test`, `node:assert/strict`, `node:fs`, `node:path`, `node:url`, and `import.meta.url` without unconfigured Node globals so `npm run lint` passes alongside `npm test`.
