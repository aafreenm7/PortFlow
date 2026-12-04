# PortFlow

## What This Is

PortFlow is a free, open-source automation and synchronization tool for developers who already have a portfolio website and a GitHub profile README. After a one-time setup, it helps keep project listings in both destinations in sync with eligible GitHub repositories. PortFlow is not a portfolio website builder and should preserve the design and unrelated content already present in those destinations.

## Core Value

When a developer creates an eligible GitHub project, PortFlow keeps their existing portfolio and GitHub profile README current without repetitive manual edits.

## Business Context

- **Customer**: Developers who maintain a portfolio website and GitHub profile
- **Revenue model**: Free and open source; no paid services or APIs
- **Success metric**: After setup, an eligible new repository can be synchronized to both destinations without manual edits
- **Strategy notes**: Reusable by any developer; initial validation uses the public account `aafreenm7` and its existing portfolio repository, without writing to either destination unless explicitly approved

## Requirements

### Validated

(None yet — the repository currently contains only the default React/Vite starter)

### Active

- [ ] Fetch real public GitHub profile and repository data for any valid username
- [ ] Let developers select, customize, order, preview, save, and export project listings
- [ ] Integrate with existing portfolio sites while preserving their design
- [ ] Update only a designated projects section in a GitHub profile README
- [ ] Automatically synchronize eligible repositories to both destinations after setup
- [ ] Support optional project demos using videos, GIFs, or thumbnails
- [ ] Provide reusable setup, integration guidance, and release-quality documentation

### Out of Scope

- Building or hosting a portfolio website — PortFlow integrates with existing portfolios
- Paid APIs, unnecessary databases, or a separately hosted backend — avoid operating costs and infrastructure
- Exposing GitHub access tokens in frontend code — credentials must remain in trusted automation contexts
- Modifying a user's portfolio or GitHub profile without explicit approval — preserve user-owned content and require opt-in for writes

## Context

- The repository is a clean React + Vite JavaScript starter with ESLint and Git configured; no PortFlow-specific functionality exists yet.
- The frontend stack is React, Vite, JavaScript, and CSS. Planned automation uses Python, GitHub Actions, GitHub REST API, JSON, and GitHub Pages where appropriate.
- The initial public-data test account is `aafreenm7`; its existing portfolio repository is `aafreenm7/portfolio`.
- Repository listings must use actual GitHub API data, handle pagination, API limits, invalid usernames, and network errors.
- The initial implementation should proceed phase by phase, beginning with GitHub integration; do not implement the entire roadmap at once.

## Constraints

- **Cost**: Use free technologies and avoid paid APIs, unnecessary databases, and separate backend infrastructure.
- **Security**: Never expose GitHub access tokens in browser code; do not write to external user destinations without explicit approval.
- **Compatibility**: Keep the solution reusable for arbitrary developers and compatible with existing portfolio designs and README content.
- **Technology**: Preserve the current React/Vite starter and use the specified web, GitHub, Python, JSON, Actions, and Pages stack where suitable.
- **Scope**: Complete initialization first, then plan and deliver one phase at a time using GSD discuss, plan, execute, and verify workflows.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| PortFlow synchronizes existing portfolios rather than building new ones | Preserves developers' current sites and visual design | — Pending |
| Public GitHub data must come from the real API | Mock data would not validate real repository synchronization needs | — Pending |
| GitHub write access must remain outside frontend code and require explicit opt-in | Protects credentials and user-owned destinations | — Pending |
| Begin with GitHub integration and complete initialization before phase work | Establishes reliable data and a controlled, incremental delivery path | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition**:
1. Move verified requirements to Validated and record the phase.
2. Move invalidated requirements to Out of Scope with a reason.
3. Add newly discovered requirements and decisions.
4. Confirm the product description and core value remain accurate.

**After each milestone**:
1. Review all sections and confirm the core value remains the right priority.
2. Revisit out-of-scope decisions and constraints.
3. Update context with current implementation status, feedback, and measures of success.

---
*Last updated: 2026-12-04 after project initialization*
