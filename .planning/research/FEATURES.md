# Feature Landscape

**Domain:** Reusable portfolio synchronization automation
**Researched:** 2026-12-04
**Overall confidence:** MEDIUM

## Scope Lens

The feature set below is for a tool that synchronizes GitHub repository data into an existing portfolio and a GitHub profile README. It is **not** a portfolio builder.

The supplied roadmap remains the governing sequence:

1. GitHub profile/repository integration
2. Responsive premium frontend
3. Project selection, customization, ordering, local persistence, and JSON export
4. Existing-portfolio integration that preserves design
5. Managed section in the GitHub profile README
6. Python + GitHub Actions synchronization, topics, include/exclude rules, and no-op commit behavior
7. Demo videos, GIFs, or thumbnails
8. Reusable setup, docs, and testing

Features should not be pulled forward out of these phases. In particular, automation writes, portfolio integrations, README changes, and media support are not Phase 1 table stakes.

## Table Stakes

Features users expect as a reusable synchronization tool. Missing these makes the product unreliable or incomplete.

| Feature | Why Expected | Complexity | Roadmap placement | Notes |
|---|---|---:|---|---|
| Real public GitHub profile lookup | Setup must start from the developer's actual account rather than sample data | Low-Med | Phase 1 | Resolve valid usernames and expose profile identity/avatar/link data |
| Real public repository listing | Synchronization must reflect actual repositories, not fabricated project data | Medium | Phase 1 | Use REST repository metadata; handle pagination and `per_page` limits |
| Repository metadata normalization | Portfolio cards need consistent names, descriptions, links, language, topics, dates, and visibility | Medium | Phase 1 | Archive/fork/disabled/private conditions must be represented consistently |
| Pagination and API limit handling | Accounts can exceed one API response and users must receive understandable failures | Medium | Phase 1 | Follow Link headers; surface invalid-user, network, 403/429, and partial-response states |
| Explicit eligibility rules | Automatic syncing needs predictable inclusion decisions | Medium | Phase 6 | Public, non-fork, non-archived, non-template, and topic/include-exclude rules as designed |
| Topic-based discovery | GitHub topics are the lowest-cost portable eligibility signal | Low-Med | Phase 6 | Read repository `topics`; support a configured required topic |
| Manual include/exclude overrides | Topic rules alone cannot express every user's intent | Medium | Phase 6 | Manual exclusions must win; manual inclusions may supplement topic eligibility |
| Idempotent generated content | Re-running synchronization must not create noise or corrupt destinations | High | Phase 6 | Compare canonical desired state before a write |
| No unnecessary commits | Automation should perform a commit only when destination content actually changed | Medium | Phase 6 | GitHub Actions and content APIs should diff before writing |
| Scheduled and manual synchronization | Users need unattended updates plus a way to run immediately | Medium | Phase 6 | Use scheduled and `workflow_dispatch` triggers |
| Marker-delimited managed README section | Profile README automation must not overwrite unrelated content | Medium | Phase 5 | Begin/end markers with clearly documented names |
| Existing-portfolio integration contract | Reuse across arbitrary existing sites, rather than one hard-coded design | High | Phase 4 | Support a documented target format and preserve unrelated markup/design |
| Opt-in write access | Portfolio and README changes are user-owned destinations | Medium | All write phases | Browser data fetching can remain public; credentials stay in Actions/secrets |
| Dry-run/preview of generated changes | Users must see what automation intends before approving writes | High | Phase 3-6 | Preview should distinguish add, update, remove, and unchanged entries |
| Clear setup and run diagnostics | Reusable automation requires users to diagnose configuration and write failures | Medium | Phase 8 | Include token/permissions, marker, destination, topic, and eligibility diagnostics |
| Baseline tests for API and generation behavior | A reusable tool must prove filtering and transformation logic consistently | Medium | Phase 8 | Unit-test eligibility, rendering, marker replacement, idempotence, and error cases |

## Differentiators

Features that are not generally required to make the first version usable, but add durable value.

| Feature | Value Proposition | Complexity | Roadmap placement | Notes |
|---|---|---:|---|---|
| Project selection and manual ranking | Gives users control when automatic discovery is too broad | Medium | Phase 3 | Selection plus stable ordering should survive refreshes |
| Per-project customization | GitHub metadata can be polished without replacing it with a separate database | Medium | Phase 3 | Allow curated title/description/homepage/order fields while retaining GitHub as source |
| Local persistence | Prevents setup and ranking work from disappearing on refresh | Low-Med | Phase 3 | Browser `localStorage` is appropriate for MVP; state must be exportable |
| JSON export/import | Makes configuration reusable and backupable across machines | Medium | Phase 3 | Export normalized project selections/configuration, never credentials |
| Responsive premium preview | Makes project configuration understandable across device sizes | Medium | Phase 2 | This is the configuration experience, not a portfolio builder |
| Deterministic canonical ordering | Avoids destination churn when API response order changes | Medium | Phase 3/6 | Support explicit order, then stable fallback by update/push date or name |
| Change-aware diff preview | Shows exactly what will change in a portfolio or README | High | Phase 6 | Add/update/remove summaries reduce fear and accidental overwrite |
| Multi-site integration adapters | One PortFlow core can adapt to several existing portfolio structures | High | Phase 4+ | Prefer documented conventions over platform assumptions |
| Optional repository homepage/deployment link | Adds direct demo usage without requiring media assets | Low | Phase 1/4 | Use the repository `homepage` field where present |
| Demo media support | Makes portfolio entries more visually informative | High | Phase 7 | Support either hosted external URLs or repository assets, and retain a graceful text fallback |
| Video/GIF/thumbnail preview | Helps users verify project presentation before publishing | Medium | Phase 7 | Generated preview is useful; avoid uploading or transforming files without opt-in |
| Repository-change-aware scheduling | Sync can run only when repository state may have changed | Medium | Phase 6+ | A modest schedule or trigger strategy is better than bespoke real-time infrastructure |
| Structured sync reports | Users gain confidence and can diagnose what happened | Medium | Phase 6/8 | Summarize eligible, excluded, changed, unchanged, and failed repositories |
| Recovery and conflict guidance | Prevents automation from masking human edits or merge conflicts | High | Phase 6/8 | Warn when destination content changed outside PortFlow; do not silently overwrite |
| Reusable setup templates | Makes adoption across arbitrary developers fast | Medium | Phase 8 | A copyable workflow and config template are more appropriate than a hosted backend |

## Anti-Features

Features that PortFlow should explicitly not build or should defer unless separately proven necessary.

| Anti-Feature | Why Avoid | Do Instead |
|---|---|---|
| Full portfolio website builder | It contradicts the core purpose and duplicates design tools | Integrate with existing sites while preserving their markup and CSS |
| Hosted portfolio backend/database | Adds cost and operational responsibility and is unnecessary for MVP | Use static frontend state, JSON config, and GitHub Actions |
| Browser-hosted GitHub write tokens | Exposes credentials and conflicts with the security constraint | Keep writes in trusted Actions; use least-privilege permissions/secrets |
| Unapproved writes to external repositories or README files | Violates user ownership and repository safety | Require explicit opt-in and destination configuration; default to preview/dry-run |
| Automatic replacement of whole destination files | High risk of deleting existing design or unrelated README content | Update only designated sections using markers or documented integration adapters |
| Requiring paid APIs or premium services | Contradicts the free/open-source model | Use public REST data, Actions, JSON, Pages, and standard assets |
| One-off hard-coded portfolio support | Not reusable and creates false confidence | Define an adapter/input contract and a documented integration pattern |
| Scraping GitHub UI or private repositories as a core path | HTML structure is unstable and private data may require unsuitable credentials | Use supported REST endpoints and public data for the initial reusable flow |
| Infinite repository polling or complex real-time infrastructure | Wasteful and unnecessary for most portfolios | Scheduled runs plus manual `workflow_dispatch` are sufficient |
| Automatic commits on unchanged content | Creates noise and may trigger repeated workflows | Content/hash comparison and no-op exit before commit |
| Automatic topic mutation on repositories | Synchronizing listings should not silently edit source repository metadata | Read topics and let users configure eligibility manually |
| Silent fork/archive/private policy decisions | Users need control over what is published | Make every eligibility rule visible and testable; exclude forks/archives by default if configured |
| Forced vendor-specific media hosting | Adds dependencies and cost | Defer media hosting; support user-owned URLs or repository-relative assets |
| AI-written project copy as a mandatory step | Unreliable for factual data and outside the paid/credentials-free scope | Use deterministic metadata customization with optional, clearly separate enhancements later |
| A general Git content editor or merge bot | Scope creep into source-control management | Operate only on explicit project sections or documented files |

## Feature Dependencies

```text
GitHub profile lookup
  → Repository listing
  → Real metadata normalization
  → Eligibility rules
      → Selection and per-project customization
      → Stable ordering
      → Preview/diff
      → JSON export/import
  → Existing portfolio integration adapter
  → Managed README section
  → Python sync renderer
  → GitHub Actions schedule/manual trigger
  → Commit only if content changed

Marker-based README support → README safety tests
Portfolio adapter contract → Design-preserving update
Dry-run/preview → Explicit opt-in writes
Project media URLs/assets → Demo preview
Reusable setup docs → Public testing and troubleshooting
```

## MVP Recommendation

For a minimum useful end-to-end result, prioritize:

1. Real profile and repository fetching with pagination and API error handling.
2. A clear repository eligibility model with topic rules and manual include/exclude overrides.
3. Selection, customization, stable ordering, preview, local persistence, and JSON export.
4. One safe, documented README managed-section integration.
5. One or a small set of safe existing-portfolio integration patterns that update only designated content.
6. An idempotent Python/GitHub Actions synchronization path that creates no commit when output is unchanged.
7. Explicit opt-in and setup diagnostics.

Defer until the corresponding roadmap phases:

- **Responsive premium UI polish:** Phase 2, after real GitHub integration is proven.
- **Local persistence and JSON export:** Phase 3, after selection data has an established shape.
- **Portfolio adapters:** Phase 4, after preview/configuration and data normalization exist.
- **README managed section:** Phase 5, after user configuration and destination safety rules exist.
- **Scheduled automation and topic/inclusion policies:** Phase 6.
- **Demo media:** Phase 7.
- **Release-quality setup/testing:** Phase 8.

This ordering keeps the Phase 1 milestone focused on real read-only GitHub integration. It does not implement writes or destination edits before the roadmap reaches their phases.

## Complexity Summary

- **Low:** metadata fields already returned by GitHub, homepage links, local persistence, basic marker replacement.
- **Medium:** pagination/error UX, eligibility rules, sorting, preview, JSON export, schedules, no-op commits, media preview, setup diagnostics.
- **High:** portfolio adapter safety, idempotent cross-destination rendering, diff/conflict handling, baseline test suite, arbitrary existing markup compatibility.

## Sources

- GitHub REST repository endpoints and repository metadata: https://docs.github.com/en/rest/repos/repos
- GitHub REST pagination: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
- GitHub REST rate limits: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
- GitHub REST repository content read/write primitives: https://docs.github.com/en/rest/repos/contents
- GitHub Actions workflow triggers and schedule/manual execution: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- GitHub Actions least-privilege `GITHUB_TOKEN` authentication: https://docs.github.com/en/actions/tutorials/authenticate-with-github_token
- GitHub profile README prerequisites and public profile behavior: https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme
- GitHub Actions workflow concurrency is available in workflow syntax: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax

**Source note:** Official GitHub documentation is the primary evidence for API, pagination, Actions, credentials, and profile README constraints. Feature prioritization and complexity estimates are product synthesis from these constraints and the supplied PortFlow roadmap.
