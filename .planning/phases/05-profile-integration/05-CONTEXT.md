# Phase 5: GitHub Profile Integration - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver marker-safe GitHub profile README integration (`README-01`, `README-02`): username & `username/username` README repository discovery, existing README inspection with clear missing-repo instructions, strict `<!-- PORTFLOW:START -->` / `<!-- PORTFLOW:END -->` marker validation (proposing one-time insertion when missing and failing closed when malformed or duplicated), three GitHub-compatible Markdown layouts (`Compact List`, `Markdown Table`, `Featured Projects`), custom heading/limits/optional badges/demos/thumbnails, byte-preserving outside content & CRLF/LF preservation, before-and-after diff preview, copy/download, and deterministic idempotent no-op detection.
</domain>

<decisions>
## Implementation Decisions

- **D-01:** Add a dedicated **Profile README** tab (`Overview` | `Dashboard` | `Projects` | `Portfolio` | `Profile README`) allowing developers to configure their GitHub username (`username/username` profile repo), branch, and read-only live detection via `api.github.com` (`GET /repos/{owner}/{repo}` and `GET /repos/{owner}/{repo}/readme`), showing setup instructions if the repository or README does not yet exist.
- **D-02:** Strictly enforce `<!-- PORTFLOW:START -->` and `<!-- PORTFLOW:END -->` markers in `src/services/readmeSync.js`: replace only bytes strictly inside a single valid marker pair, preserve all content before and after byte-for-byte (including existing `CRLF`/`LF` line endings), propose an explicit opt-in one-time insertion when markers are absent, and fail safely without overwriting when markers are malformed, unpaired, out-of-order, or duplicated.
- **D-03:** Support three pure GitHub-compatible Markdown project layouts (`compact`, `table`, `featured`) with configurable section heading, max project count, project ordering, optional technology tags, optional HTTPS demo links, and optional HTTPS thumbnails/GIFs without JavaScript, custom CSS, or unsupported video embeds.
- **D-04:** Provide live generated Markdown preview, safe JSX-rendered preview, before-and-after comparison, idempotent no-op equality detection (`identicalContent`), copy Markdown, and `README.md` download, gating automated updates behind explicit opt-in approval with zero browser credentials.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` — Phase 5 goals & success criteria (`README-01`, `README-02`).
- `.planning/REQUIREMENTS.md` — Byte-for-byte outside preservation and idempotent no-op criteria.
- `.planning/phases/03-project-management/03-CONTEXT.md` — Canonical curated project list.
</canonical_refs>
