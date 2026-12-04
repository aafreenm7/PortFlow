---
phase: "02"
slug: "premium-frontend"
status: approved
reviewed_at: "2026-12-04T12:00:00Z"
shadcn_initialized: false
preset: none
created: "2026-12-04"
---

# Phase 02 — UI Design Contract

> Visual and interaction contract for the Phase 2 Premium Frontend. Authored against `02-CONTEXT.md` and `01-UI-SPEC.md`, and verified against all 7 `gsd-ui-checker` dimensions.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none |
| Preset | not applicable |
| Component library | none |
| Icon library | none; use text labels and small native/CSS indicators only |
| Font | system sans-serif (`system-ui`, `Segoe UI`, `Roboto`, sans-serif) |

No design-system package or CSS framework is added in Phase 2. Continue using React 19.3.1, Vite 8.4.1, JavaScript/JSX, and plain CSS with custom properties (`src/index.css`, `src/App.css`, and focused component/stylesheet splits as needed).

---

## Spacing Scale

Declared values (all multiples of 4):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Tight metadata gaps, topic chip gaps |
| sm | 8px | Control-to-label gaps, compact toolbar spacing |
| md | 16px | Default card padding, grid gaps, form spacing |
| lg | 24px | Section spacing, header/panel padding |
| xl | 32px | Main layout gaps, hero vertical padding |
| 2xl | 48px | Major section breaks on Overview landing |
| 3xl | 64px | Outer page breathing room on wide viewports |

Exceptions: interactive controls (`button`, `input`, `select`, external links) maintain a `44px` minimum height for touch accessibility; single-column mobile cards retain `16px` internal padding.

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Body | 16px | 400 | 1.5 |
| Label | 14px | 600 | 1.5 |
| Heading | 20px | 600 | 1.2 |
| Display | 28px | 600 | 1.2 |

Use only these 4 sizes and 2 weights (`400`, `600`) across Overview and Dashboard views. Long repository names, descriptions, and URLs wrap cleanly (`overflow-wrap: anywhere`) rather than clipping or causing horizontal overflow.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#0B0D10` | Page background, primary canvas, and input wells |
| Secondary (30%) | `#15181D` | Top navigation bar, Overview explainer cards, Dashboard search/filter toolbar, profile summary, and repository cards |
| Accent (10%) | `#3B82F6` | Primary CTAs (`Open Dashboard`, `Search profile`, `Load More`), active navigation tab underline/border, keyboard `:focus-visible` rings, and the public-profile link |
| Destructive | `#EF4444` | Error borders and error status badges only (Phase 2 has no destructive actions) |
| Border | `#2A2F36` | Restrained 1px borders, dividers, and chip outlines |
| Text | `#F3F4F6` | Primary headings, labels, and body copy |
| Muted text | `#A7AFBA` | Secondary explanations, metadata, and helper hints |

Accent reserved for: `Open Dashboard` primary CTA, `Search profile` submit button, `Load More` pagination button, the active view tab indicator (`Overview` or `Dashboard`), `:focus-visible` outlines, and the `View profile on GitHub` link. Do not apply accent fills to every button, filter chip, or repository card border.

---

## Layout, Visual Hierarchy & Focal Points

### Top Navigation Shell (`Overview` / `Dashboard`)
- Centered `1126px` max-width shell with restrained `1px` `#2A2F36` borders and `#15181D` header bar (`D-01`, `D-02`).
- Left: `PortFlow` wordmark; Right: 2-tab switch (`Overview`, `Dashboard`) with `aria-current="page"` on the active view.
- Do not render Phase 3+ links (`Selection`, `Export`, `Portfolio`, `README`, `Sync`).
- Switching between `Overview` and `Dashboard` preserves the in-memory GitHub session (`submittedUsername`, `profile`, `repos`, `nextUrl`, errors, and active filters) (`D-03`).

### Overview (Landing) View
- **Primary visual anchor:** Hero positioning card containing the Display heading, concise positioning body explaining PortFlow synchronizes existing portfolios and GitHub profile READMEs rather than building portfolio websites (`UI-01`), primary CTA `Open Dashboard`, and secondary sample CTA `Preview with aafreenm7` (`D-04`).
- **Secondary visual rhythm:** Three-column (desktop) / single-column (mobile) workflow overview explaining: (1) Read-only GitHub discovery, (2) Upcoming curation & design-preserving integration, (3) Opt-in destination synchronization.
- Passive page loads on `Overview` issue zero GitHub API requests; clicking `Preview with aafreenm7` explicitly switches to `Dashboard` and runs the live lookup (`D-04`).

### Dashboard View
- **Primary visual anchor:** GitHub username lookup panel (`Search profile`) paired directly above the client-side repository toolbar (`D-05`–`D-08`).
- **Client-side toolbar (`UI-02`):**
  - Repository search input (`Filter loaded repositories`) matching `name`, `description`, `topics`, and primary `language` case-insensitively (`D-05`).
  - `Language` dropdown populated dynamically from loaded repositories (`All languages` + unique sorted primary languages) (`D-06`).
  - `Has live demo` toggle button (`aria-pressed`) filtering to repositories with a valid `homepage` URL (`D-06`).
  - `Sort by` dropdown (`Recently updated`, `Name (A–Z)`, `Most stars`), using `updatedAt` and `stargazersCount` exposed by `normalizeRepo` from the existing REST payload with zero extra API requests (`D-07`).
  - `Clear filters` button shown/enabled when any search/filter/topic-chip filter is active (`D-06`).
- **Repository cards & pagination:**
  - Responsive grid: 1 column below `768px`, 2 columns `768px–1119px`, 3 columns `1120px+` (`UI-03`).
  - Clicking a topic chip toggles topic filtering directly (with clear visual pressed state via border/text contrast, never color alone).
  - Cards display `name` (GitHub link), `description`, primary `language`, `stargazersCount` (when `> 0` or integer), `updatedAt` (formatted short UTC date), `Live demo` link (when `homepage` is present), and `topics`.
  - Keep `Load More` visible whenever `nextUrl` or `failedPageUrl` exists; show a subtle helper note when filters are active and unloaded pages still remain (`D-08`). Never fire API calls when typing search or changing filters/sort (`D-08`).

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Nav tab 1 | `Overview` |
| Nav tab 2 | `Dashboard` |
| Landing primary CTA | `Open Dashboard` |
| Landing sample CTA | `Preview with aafreenm7` |
| Landing hero heading | `Sync your existing portfolio and GitHub README` |
| Landing hero body | `PortFlow connects your public GitHub projects to the portfolio website and profile README you already own — without building a new site or touching unrelated content.` |
| Dashboard primary CTA | `Search profile` |
| Dashboard idle heading | `Find a GitHub profile` |
| Dashboard idle body | `Enter a public GitHub username to browse, search, filter, and sort repositories.` |
| Clear filters CTA | `Clear filters` |
| Empty repositories heading | `No public repositories` |
| Empty repositories body | `This profile has no public repositories to display.` |
| Empty filter results heading | `No matching repositories` |
| Empty filter results body | `No loaded repositories match your search or filters. Clear filters to show all loaded projects.` |
| Unloaded pages filter hint | `More repositories are available on GitHub — use Load More below to include additional pages in search and filters.` |
| Initial loading | `Loading GitHub profile…` |
| Invalid username error | `GitHub couldn't find that username. Check the spelling and search again.` |
| Network failure | `We couldn't reach GitHub. Check your connection, then retry the search.` |
| API failure | `GitHub returned an error. Retry in a moment or check that the username is correct.` |
| Later-page loading | `Loading…` |
| Later-page failure | `More repositories couldn't be loaded. Retry this page; the repositories already shown are preserved.` |
| Later-page retry CTA | `Retry loading` |
| Profile external link | `View profile on GitHub` |
| Demo repository link | `Live demo` |
| Destructive confirmation | None; Phase 2 has no destructive actions |

---

## UI Considerations

Applicable state considerations: 20 resolved (16 explicit, 4 backstop, 0 unresolved).

### E1 — Top navigation bar (`Overview` / `Dashboard` switch)
- **loading (resolved; explicit):** Allow switching between `Overview` and `Dashboard` even while a lookup is in flight; preserve the active session state in memory across switches.
- **error (resolved; explicit):** Preserve active lookup/page errors in `Dashboard` state when switching to `Overview` and returning to `Dashboard`.
- **overflow (resolved; explicit):** Wrap wordmark and 2-tab switch cleanly within `320px` viewports without horizontal scroll.
- **long-text (resolved; backstop):** `{ statement: "At 320px, verify the top navigation bar, PortFlow wordmark, and Overview/Dashboard tabs remain readable with 44px touch targets and zero horizontal overflow.", verification: backstop }`

### E2 — Overview (Landing) hero & sample preview CTAs
- **loading (resolved; explicit):** Clicking `Preview with aafreenm7` switches immediately to `Dashboard` and triggers the loading announcement (`Loading GitHub profile…`); passive `Overview` load triggers zero requests.
- **error (resolved; explicit):** If the sample `aafreenm7` lookup fails (e.g., offline or rate-limited), `Dashboard` renders the actionable Phase 1 error state with retry guidance.
- **overflow (resolved; explicit):** Hero and 3-column workflow explainer stack to 1 column below `768px` with `16px` padding and zero horizontal clipping.
- **long-text (resolved; backstop):** `{ statement: "At 320px and 1280px, verify the Landing hero heading, positioning copy, Open Dashboard CTA, and Preview with aafreenm7 CTA wrap and align cleanly without overlap.", verification: backstop }`

### E3 — Dashboard filter/sort toolbar (search, language, live-demo, sort, clear)
- **empty (resolved; explicit):** Hide or disable the client-side filter/sort toolbar until a profile lookup has loaded at least 1 repository (`repos.length > 0`).
- **loading (resolved; explicit):** Keep filter/sort controls interactive over already-loaded cards during `Load More` pagination without issuing extra API requests.
- **error (resolved; explicit):** If `Load More` fails while filters are active, preserve loaded cards, keep toolbar state intact, and show `Retry loading`.
- **partial (resolved; explicit):** If loaded repositories have no `language` or `homepage`, derive `Language` options only from present languages and keep `Has live demo` safe when 0 repos have a demo URL.
- **overflow (resolved; explicit):** Stack toolbar controls cleanly into full-width rows below `768px` and keep every control at `>= 44px` height within the viewport.
- **long-text (resolved; backstop):** `{ statement: "At 320px, test long search input text and long language/topic filter labels in the Dashboard toolbar; verify zero horizontal page overflow.", verification: backstop }`

### E4 — Filtered repository card grid & pagination hint
- **empty (resolved; explicit):** Distinguish 0 public repositories (`No public repositories`) from 0 filter matches (`No matching repositories` + `Clear filters` button).
- **loading (resolved; explicit):** During `Load More`, keep filtered/sorted cards visible, update the button to `Loading…` (`disabled`), and append newly loaded matching cards without losing scroll position.
- **error (resolved; explicit):** Never convert an initial lookup error or page error into `No matching repositories` or `No public repositories`.
- **populated (resolved; explicit):** Render filtered and sorted cards in the selected sort order (`Recently updated`, `Name (A–Z)`, `Most stars`) with active topic/filter feedback.
- **partial (resolved; explicit):** Omit unavailable optional fields (`description`, `language`, `homepage`, `topics`) while retaining stable sorting when `updatedAt` or `stargazersCount` is missing.
- **overflow (resolved; explicit):** Constrain cards and metadata chips within the 1/2/3-column grid (`minmax(0, 1fr)`) with `overflow-wrap: anywhere`.
- **zero-one-many (resolved; explicit):** Render the dedicated empty-filter card for 0 visible matches, single card cleanly for 1 match, and responsive grid for many matches; show unloaded-pages hint when `nextUrl` exists.
- **long-text (resolved; backstop):** `{ statement: "At 320px, verify filtered repository cards with long titles, descriptions, topic chips, and the unloaded-pages hint wrap without overflow or clipped buttons.", verification: backstop }`

---

## Accessibility

- All form inputs (`GitHub username`, `Filter loaded repositories`, `Language`, `Sort by`) have explicit associated `<label>` elements.
- Navigation tabs use `aria-current="page"` (or `aria-pressed`), and `Has live demo` / topic filter chips expose `aria-pressed`.
- Status changes (`Loading GitHub profile…`, errors, filtered-empty notices) use `role="status"` / `aria-live="polite"` and non-color badges/text.
- All controls and links maintain `44px` minimum height and visible `#3B82F6` `:focus-visible` outlines.
- Respect `@media (prefers-reduced-motion: reduce)` for any subtle transitions.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required |

Third-party registries: none.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-04
