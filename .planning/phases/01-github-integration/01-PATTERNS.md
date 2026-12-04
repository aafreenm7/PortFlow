# Phase 1: GitHub Integration - Pattern Map

**Mapped:** 2026-12-04  
**Files analyzed:** 9 (including the optional package-script update)  
**Analogs found:** 7 / 9 by broad role; none provide GitHub request, error, pagination, or test behavior

## Scope and Constraints

Phase 1 is a browser-only, read-only public GitHub lookup. Keep the existing React/Vite/JavaScript/CSS stack; use unauthenticated `GET` requests only. Do not add a backend, database, token, `Authorization` header, or portfolio/README/destination write.

The paths below are the likely implementation surface inferred from CONTEXT.md and RESEARCH.md. The proposed component split and test file are research recommendations, not existing code.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/App.jsx` (modify) | component / page orchestration | request-response | `src/App.jsx` | role-match only; existing state is a counter |
| `src/services/github.js` (create) | service | request-response | None | no analog |
| `src/components/ProfileSummary.jsx` (create) | component | request-response | `src/App.jsx` | partial; JSX component only |
| `src/components/RepositoryList.jsx` (create) | component | streaming / paginated append | `src/App.jsx` | partial; no list-state behavior |
| `src/components/RepositoryCard.jsx` (create) | component | transform / presentation | `src/App.jsx` | partial; no data-card model |
| `src/App.css` (modify) | config / presentation styles | static presentation | `src/App.css` | role-match; starter styles only |
| `src/index.css` (modify) | config / global styles | static presentation | `src/index.css` | role-match; starter global styles only |
| `tests/github.test.js` (create, if using proposed `node:test`) | test | batch | None | no analog or existing test convention |
| `package.json` (conditional: add test script if tests are adopted) | config | static configuration | `package.json` | exact config-role match |

`src/main.jsx` is a useful wiring reference but is not expected to change. No existing GitHub service, domain model, dedicated UI components, async loading/error pattern, pagination pattern, or test suite was found.

## Pattern Assignments

### `src/App.jsx` (component, request-response)

**Analog:** `src/App.jsx` (existing Vite demo; tracked)

**Imports and stylesheet convention** (lines 1-5):

```jsx
import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'
```

For the PortFlow page, retain the React/JSX and local CSS conventions; remove starter-only asset imports as appropriate and import the new service/components using relative module paths.

**State pattern** (line 8):

```jsx
const [count, setCount] = useState(0)
```

**Button event pattern** (lines 24-30):

```jsx
<button
  type="button"
  className="counter"
  onClick={() => setCount((count) => count + 1)}
>
  Count is {count}
</button>
```

Copy only the function-component, `useState`, JSX composition, and event-handler idioms. Replace the demo counter with explicit submit state, current profile/repositories, loading states, and error state; no data-fetching or form-validation pattern exists here. Submit only on Search or Enter, clear prior results on submit, and retain the attempted username after failure.

**Error handling / validation:** No analog. Keep invalid-user, rate-limit, other HTTP, timeout, and network outcomes distinct as specified in RESEARCH.md. Reject blank input locally; do not convert failures into an empty-success state.

### `src/services/github.js` (service, request-response)

**Analog:** None. No service modules, Fetch calls, API wrappers, or error classes exist in tracked application source.

**Use RESEARCH.md architecture as the implementation basis:** centralize the public GitHub request headers, status checks, JSON parsing, Link-header extraction, response normalization, and rate metadata. Use native `fetch`; explicitly constrain calls to `GET`, omit credentials, send no token or `Authorization` header, encode username path segments, and check `response.ok`. Follow GitHub's supplied `Link` `rel="next"` URL rather than constructing page numbers. Return normalized profile/repository data and the next-page URL; preserve provider error status/headers for clear UI classification. Do not call per-repository `/languages`.

**Error handling / validation:** This is a new pattern. Classify profile `404` separately; inspect `403`/`429` rate metadata and `Retry-After`; distinguish other HTTP failures, timeout, and network errors. Use a provider reset time only when reliable and display it as UTC. A failed later-page request must leave loaded data intact and retry that page.

### `src/components/ProfileSummary.jsx` (component, request-response)

**Analog:** `src/App.jsx` (lines 7-23; tracked), for function-component JSX only.

**Core JSX pattern** (lines 18-23):
```jsx
<h1>Get started</h1>
<p>
  Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
</p>
```

Use the JSX/function-component convention, not the demo content or its styling. Render only avatar, available display name, username, and bio; omit missing optional data, use initials when avatar is absent, and link to the public profile with a new-tab-safe link (`rel="noreferrer"`). No profile-specific rendering, URL-safety, or conditional-field pattern exists in the starter.

### `src/components/RepositoryList.jsx` (component, streaming / paginated append)

**Analog:** `src/App.jsx` (lines 10-31; tracked), for JSX composition and native button event handling only.

**Interaction excerpt** (lines 24-30):

```jsx
<button
  type="button"
  className="counter"
  onClick={() => setCount((count) => count + 1)}
>
  Count is {count}
</button>
```

No list, async state, paging, loading indicator, or retry analog exists. Render the current batch in stable order; make the initial request for 12 most-recently-updated repositories, and request the next page only on explicit Load More. Append unique repository IDs. During a later-page load disable the control and show “Loading…”; hide it after the last page. On failure preserve prior items and retry only the failed URL. Do not show loaded/total counts.

### `src/components/RepositoryCard.jsx` (component, transform / presentation)

**Analog:** `src/App.jsx` (lines 35-55; tracked), for basic semantic JSX/list markup only.

**List markup excerpt** (lines 42-55):

```jsx
<ul>
  <li>
    <a href="https://vite.dev/" target="_blank">
      <img className="logo" src={viteLogo} alt="" />
      Explore Vite
    </a>
  </li>
</ul>
```

This is starter link-list markup, not a repository-card implementation. Render repository-controlled descriptions/topics as ordinary React text, not raw HTML. Show name, description, GitHub URL, primary `language`, topics, and a demo link only when `homepage` is present. Use safe outbound web links; do not make a separate `/languages` request.

### `src/App.css` (presentation styles)

**Analog:** `src/App.css` (lines 1-18; tracked)

**Focus/interaction styling** (lines 11-17):

```css
  &:hover {
    border-color: var(--accent-border);
  }
  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
```

This supplies a concrete existing `:focus-visible` accessibility treatment and shows the project's CSS nesting style. The file otherwise styles Vite demo elements; do not carry over its demo layout as an application design system. Add minimal focus-visible/loading/disabled/error styles for the lookup rather than assuming a reusable component library exists.

### `src/index.css` (global styles)

**Analog:** `src/index.css` (lines 1-31, 53-67; tracked)

**Global tokens and responsive convention** (lines 1-10, 28-31):

```css
:root {
  --text: #6b6375;
  --text-h: #08060d;
  --bg: #fff;
  --border: #e5e4e7;
  --code-bg: #f4f3ec;
  --accent: #aa3bff;
  --accent-bg: rgba(170, 59, 255, 0.1);
  --accent-border: rgba(170, 59, 255, 0.5);
  --social-bg: rgba(244, 243, 236, 0.5);
}
```

```css
@media (max-width: 1024px) {
  :root {
    font-size: 16px;
  }
}
```

**Root layout excerpt** (lines 57-67):

```css
#root {
  width: 1126px;
  max-width: 100%;
  margin: 0 auto;
  text-align: center;
  border-inline: 1px solid var(--border);
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}
```

These are only existing global CSS/token and responsive conventions. They are starter styling, not a mandated visual system. Review the centered fixed-width/text alignment and starter color scheme when replacing the demo so they do not constrain the minimal usable lookup UI.

### `tests/github.test.js` (test, batch)

**Analog:** None. Repository scan found no test files, test runner configuration, or test script.

**Testing pattern:** RESEARCH.md proposes Node's built-in `node:test` for plain ESM service tests, avoiding a new package. Cover normalization, successful profile/repository responses, `404`, rate limits and reset metadata, other statuses, network/timeout failures, Link parsing, unique-ID append/order, and failed-page retry with prior results retained. Use deterministic mocked responses; do not exhaust the live public API quota. If adopting this file, optionally add a `test` script to `package.json`.

### `package.json` (config, conditional)

**Analog:** `package.json` itself (tracked), lines 5-10 and 12-15.

```json
"type": "module",
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "lint": "eslint .",
  "preview": "vite preview"
},
"dependencies": {
  "react": "^19.3.1",
  "react-dom": "^19.3.1"
}
```

Keep the existing ESM and scripts/dependencies. If the proposed tests are included, add only a script invoking the built-in Node test runner; no HTTP client, UI library, or test dependency is needed by the research recommendation.

## Shared Patterns

### React entry and module conventions

**Source:** `src/main.jsx` lines 1-10 (tracked). The entry imports `StrictMode`, `createRoot`, global CSS, and `App`, then mounts `<App />` inside `<StrictMode>`. Keep this existing app mount; Phase 1's scope does not require changing the entry point or adding a router.

### CSS and accessibility

**Sources:** `src/App.css` lines 11-17; `src/index.css` lines 1-31. The starter shows `:focus-visible`, CSS custom properties, and a narrow-screen media query. Reuse these techniques selectively; there is no established application design system, and starter colors/layout are not product requirements.

### API security and failure behavior

**Source:** No codebase analog. Follow the locked scope and RESEARCH.md for unauthenticated GET-only `fetch`, no browser token/Authorization, no server/proxy, no destination writes, explicit response-status handling, Link-driven on-demand pagination, and provider-supplied rate-limit timing. Render all GitHub text as text. Never drop already-loaded repositories after an additional-page failure.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/services/github.js` | service | request-response | No service, HTTP, normalization, or error-handling implementation exists. |
| `tests/github.test.js` | test | batch | No test files or runner convention exist; `node:test` is a research proposal. |

The three new UI components can borrow only the generic JSX/function/button idioms from the starter `src/App.jsx`; it has no matching profile, repository-card, list, pagination, or async UI behavior. Treat these as partial scaffolding, not close feature analogs.

## Metadata

**Analog search scope:** tracked `src/` application files and root `package.json` / `eslint.config.js`; test-file and GitHub-fetch pattern search.  
**Tracked-source check:** every named existing analog (`src/App.jsx`, `src/App.css`, `src/index.css`, `src/main.jsx`, and `package.json`) is present in `git ls-files`; no generated/runtime mirror paths are referenced.  
**Project skills:** `.github/skills/` and `.agents/skills/` are absent; no project-specific skill conventions apply.  
**Existing worktree note:** `git status --short` showed a pre-existing modification to `.planning/STATE.md`; this mapping did not modify it.
