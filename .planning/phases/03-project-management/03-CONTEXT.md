# Phase 3: Project Management - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver complete project curation and local configuration persistence (`PM-01` through `PM-05`): multi-select repository selection/deselection from Dashboard search results, per-project custom title/description/technologies overrides plus optional live demo URL customization, deterministic keyboard-accessible reordering, live selected-listing preview, resilient `localStorage` persistence across browser refresh, and validated JSON export — while always preserving immutable original GitHub repository URLs and keeping the interface responsive and accessible in PortFlow's charcoal visual direction.
</domain>

<decisions>
## Implementation Decisions

- **D-01:** Extend top navigation cleanly with a **Projects** workspace (`Overview` | `Dashboard` | `Projects`) and add per-card selection toggles (`Select project` / `Selected`, `aria-pressed`) plus bulk `Select visible` / `Clear selection` controls inside `Dashboard`.
- **D-02:** Store curated projects in a canonical versioned model (`src/services/projectStore.js`) keyed by stable repository `id`, preserving original `htmlUrl` (immutable GitHub repository link), `repoName`, `description`, `language`, `topics`, `updatedAt`, and `stargazersCount` alongside editable `customTitle`, `customDescription`, `technologies`, optional `homepage` (HTTPS-validated), `featured`, `visible`, and deterministic `order`.
- **D-03:** Include accessible `Move up` / `Move down` keyboard reordering controls, inline customization fields, `Reset overrides`, and a synchronized **Selected Listing Preview** in `src/components/ProjectsWorkspace.jsx` where preview cards hide empty optional live demo links and never fabricate URLs.
- **D-04:** Persist curated project configuration in `localStorage` under a versioned non-credential key (`portflow.projectConfig.v1`) with resilient JSON parsing and HTTPS URL re-sanitization so page refresh restores selection, customizations, and order without storing any tokens or secrets.
- **D-05:** Validate curated project exports (`src/utils/projectSchema.js`) and allow formatted JSON preview plus `.json` download (`portflow-projects.json`).
</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` — Phase 3 goals & success criteria (`PM-01`–`PM-05`).
- `.planning/REQUIREMENTS.md` — Acceptance criteria for selection, customization, order, preview, `localStorage`, and export.
- `.planning/phases/02-premium-frontend/02-UI-SPEC.md` — Charcoal tokens, 4-size typography scale (`14px`, `16px`, `20px`, `28px`), `>= 44px` controls, `:focus-visible`, and `320px` wrapping rules.
</canonical_refs>
