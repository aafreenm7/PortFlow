# Phase 4: Portfolio Integration - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver design-preserving integration between PortFlow's curated Phase 3 project configuration and developers' existing portfolio websites (`PORT-01` through `PORT-03`): repository URL parsing & selection, read-only GitHub repository structure & framework inspection (React, React with Vite, Plain HTML/CSS/JS, GitHub Pages, plus Generic JSON fallback without claiming universal compatibility), standardized `projects.json` schema (`schemas/projects.schema.json`), added/updated/removed integration diff preview, one-time data-driven migration snippets tailored for real portfolios including `aafreenm7/portfolio` without overwriting unrelated sections, and both Manual Download and Connected PR-oriented GitHub Actions workflows with zero frontend write tokens.
</domain>

<decisions>
## Implementation Decisions

- **D-01:** Add a dedicated **Portfolio** workspace (`Overview` | `Dashboard` | `Projects` | `Portfolio`) supporting GitHub repository URL input (`https://github.com/owner/repo` or `owner/repo`), selection from loaded Dashboard repositories, editable target branch and `projects.json` path (traversal-validated), and live website URL discovery (`homepage` or GitHub Pages URL when available).
- **D-02:** Inspect public target repositories strictly read-only via `api.github.com` (`GET /repos/{owner}/{repo}`, `GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1`, and blob lookup for existing `projects.json` / `package.json` / `index.html`) — preserving zero frontend tokens, zero write requests, and zero `/contents` calls.
- **D-03:** Classify detected frameworks honestly into `react-vite`, `react`, `plain-html`, `github-pages`, or `generic-json` without claiming universal framework support, and formalize the canonical versioned payload in `schemas/projects.schema.json`.
- **D-04:** Compute deterministic added/updated/removed diffs against existing destination `projects.json` while preserving manual customizations, show before/after & file impact previews with explicit disclaimer on visual card previews, and provide design-preserving migration snippets + templates under `templates/` (including a reference adapter for `aafreenm7/portfolio` `.proj`/`.pc` cards).
- **D-05:** Support both Manual Integration (download validated `projects.json` + copy snippet + one-time setup steps) and Connected Integration (explicit owner opt-in + PR-first GitHub Actions setup preview without storing browser write credentials).
</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` — Phase 4 goals & success criteria (`PORT-01`–`PORT-03`).
- `.planning/REQUIREMENTS.md` — Structured project data, customizable templates, and design-preserving integration criteria.
- `.planning/phases/03-project-management/03-CONTEXT.md` — Canonical curated project model (`src/utils/projectSchema.js`).
</canonical_refs>
