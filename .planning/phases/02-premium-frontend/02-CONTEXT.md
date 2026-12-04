# Phase 2: Premium Frontend - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver a polished, responsive React interface consisting of a focused Landing overview that clearly explains PortFlow synchronizes existing portfolios and GitHub profile READMEs (rather than building portfolio websites) and a responsive developer repository Dashboard with client-side searching, filtering, and sorting over live GitHub repositories fetched via Phase 1's read-only service. Keep Phase 3+ capabilities (project selection, customization, persistence, export, portfolio/README integration, and synchronization) out of scope.

</domain>

<decisions>
## Implementation Decisions

### Landing-to-dashboard entry & navigation
- **D-01:** Structure Phase 2 as two focused views — a dedicated Landing overview and a Dashboard workspace — switched via header/CTA state without adding a router library.
- **D-02:** Provide a minimal top navigation bar with the PortFlow wordmark and a 2-tab view switch (`Overview` / `Dashboard`) only; do not expose unbuilt Phase 3+ navigation items.
- **D-03:** Preserve the loaded GitHub session (submitted username, profile summary, fetched repositories, pagination state, and error/rate-limit state) in memory when switching between `Overview` and `Dashboard`.
- **D-04:** On the Landing overview, provide a primary CTA to open the Dashboard plus an optional secondary sample trigger to preview with `aafreenm7` (explicit click only; never auto-fetch on page load).

### Search, filter, and sort scope
- **D-05:** Client-side Dashboard search performs case-insensitive substring matching across repository `name`, `description`, `topics`, and primary `language` on currently loaded repositories.
- **D-06:** Provide Dashboard filter controls for primary `language` (dropdown derived dynamically from loaded repositories), a `Has live demo` toggle (`homepage` present), optional topic-chip filtering, and a clear-filters action.
- **D-07:** Support sorting loaded repositories by `Recently updated` (default), `Name (A–Z)`, and `Most stars`; extend `normalizeRepo` in `src/services/github.js` to expose `updatedAt` (`updated_at`) and `stargazersCount` (`stargazers_count`) from the existing `GET /users/{username}/repos` payload with zero extra API requests.
- **D-08:** Keep search, filtering, and sorting strictly client-side over already-fetched repositories — never trigger GitHub API requests on filter/sort/search changes; keep `Load More` visible whenever a `Link` next page remains and surface a subtle hint when unloaded pages exist.

### Claude's Discretion
- **Landing content & visual hierarchy:** Choose concise copy, layout sections, and visual polish for the Landing overview that communicate PortFlow's synchronization value proposition (not a portfolio website builder) using the charcoal (`#0B0D10` / `#15181D`), restrained 1px border (`#2A2F36`), accent (`#3B82F6`), and clear-typography direction across mobile, tablet, and desktop.
- **Dashboard card metadata & empty-filter states:** Choose whether/how `updatedAt` and `stargazersCount` appear on repository cards alongside Phase 1 fields, and design clear empty-filter vs empty-repository states with an accessible reset-filters control.
- **Component organization:** Refactor `src/App.jsx` into focused UI components (e.g., header/navigation, landing overview, dashboard toolbar, repository grid/cards) as appropriate while preserving `src/services/github.js` as the read-only API boundary.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product and phase scope
- `.planning/PROJECT.md` — PortFlow positioning (synchronizes existing portfolios and READMEs, never builds websites), no-token/read-only constraints, and `aafreenm7` test account.
- `.planning/ROADMAP.md` — Phase 2 goal, `UI-01`–`UI-03`, success criteria, and later-phase boundaries.
- `.planning/REQUIREMENTS.md` — `UI-01`, `UI-02`, `UI-03` and Phase 2 acceptance criteria.

### Prior phase contracts
- `.planning/phases/01-github-integration/01-CONTEXT.md` — Phase 1 locked behaviors (explicit Search, initial 12 batch + on-demand `Load More`, UTC rate-limit recovery, primary `language` only `D-17`).
- `.planning/phases/01-github-integration/01-UI-SPEC.md` — Baseline charcoal palette, typography scale, 1126px shell, 44px controls, `:focus-visible` rings, and 320px accessibility rules.
- `.planning/research/SUMMARY.md` — Frontend stack and read-only architecture boundaries.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/services/github.js`: Read-only GitHub REST `GET` service (`lookupGitHubUser`, `fetchGitHubRepos`, `fetchGitHubReposPage`, `appendUniqueRepos`, `normalizeProfile`, `normalizeRepo`, `getErrorPresentation`, `isRateLimitRetryDisabled`, `UI_COPY`).
- `src/App.jsx`: Working Phase 1 lookup state machine, profile summary, repository card grid, error/rate-limit banners, and `Load More` pagination.
- `src/index.css` & `src/App.css`: Established charcoal CSS custom properties (`--pf-bg`, `--pf-surface`, `--pf-accent`, `--pf-danger`, `--pf-border`, `--pf-text`, `--pf-muted`), 1/2/3-column responsive grid, 44px touch targets, and 320px wrapping rules.
- `tests/github.test.js`: Existing `node:test` suite (`19` passing tests) including `src/` and `dist/` security/credential/write-boundary scans.

### Established Patterns
- Pure ESM JavaScript/JSX with React 19, Vite 8, and CSS (no TypeScript, no router package, no Tailwind/component library).
- All GitHub data enters through `normalizeProfile` / `normalizeRepo` in `src/services/github.js`; `tests/github.test.js` enforces zero credentials, zero `Authorization` headers, zero non-`GET` methods, zero `/languages` requests, and zero `dangerouslySetInnerHTML`.

### Integration Points
- Extend `normalizeRepo` in `src/services/github.js` for `updatedAt` and `stargazersCount` used by Phase 2 sorting (`D-07`).
- Wrap or split `src/App.jsx` into Landing (`Overview`) and `Dashboard` views sharing the in-memory lookup state (`D-01`–`D-04`).

</code_context>

<specifics>
## Specific Ideas

- Landing page must explicitly clarify that PortFlow synchronizes existing portfolios and GitHub profile READMEs rather than building or hosting new portfolio websites (`UI-01`).
- Clicking the Landing sample CTA (`aafreenm7`) is an explicit user action that transitions to `Dashboard` and runs the live lookup; passive page loads must still make zero GitHub API requests.
- Searching, filtering, and sorting act purely on loaded repositories in memory so rate-limit budget is conserved.

</specifics>

<deferred>
## Deferred Ideas

- Repository selection/deselection, custom title/description/tech overrides, manual reordering, previewing, `localStorage` persistence, and JSON export remain in Phase 3 (`PM-01`–`PM-05`).
- Portfolio template integration, GitHub profile README marker updates, automatic synchronization, and demo media remain in Phases 4–7.

</deferred>

---

*Phase: 2-Premium Frontend*
*Context gathered: 2026-12-04*
