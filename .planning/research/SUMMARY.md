# Project Research Summary

**Project:** PortFlow
**Researched:** 2026-12-04
**Overall confidence:** MEDIUM

## Executive Summary

PortFlow should remain a static, no-backend GitHub portfolio synchronization tool built on the existing React 19/Vite 8/JavaScript stack. Real public GitHub discovery belongs in the browser, where unauthenticated REST calls can provide profiles and repositories; reusable automation belongs in user-owned repositories, where small Python synchronizers run through GitHub Actions. A canonical project and configuration model should connect both sides, while React handles selection and preview and Python handles deterministic destination rendering. No database, hosted writer, OAuth server, or frontend credential is justified for the initial product.

The recommended implementation sequence is deliberately read-first and write-later. Phase 1 should be a public/read-only integration: enter a username, fetch complete public repository listings, normalize metadata, present pagination and API failures clearly, and show no write controls or destination changes. Selection, customization, preview, and export should establish a stable contract before portfolio adapters or profile README updates. Writes must be destination-local, opt-in, and protected by explicit diffs and least-privilege credentials.

The dominant risk is destructive or accidental mutation of user-owned content. README updates, portfolio integration, credentials, branch protection, and scheduled Actions each need separate safeguards. The reconciled prevention strategy is simple: no frontend secrets, no whole-file rewrites, a shared canonical model, managed destination regions or paths, read-only/dry-run preflight, repository-local `GITHUB_TOKEN` permissions, deterministic no-op behavior, and a user-controlled write approval before any destination is changed.

## Key Findings

### Stack

- Preserve React 19.3.1, Vite 8.4.0, JSX/JavaScript, CSS, and the existing ESLint setup; migration to Next.js or a full TypeScript rewrite has no present benefit.
- Use GitHub REST API v3 for public profile and repository discovery, native `fetch` in the browser, and Python 3.12 with `requests` and `pytest` for automation. Add no GitHub SDK, ORM, database, backend, or paid service.
- Represent public repository data in one canonical JSON schema shared by React and Python. Keep raw API payloads out of UI and destination state.
- Use GitHub Actions and GitHub Pages only for declared features. Pin Node/Python baselines and automation dependencies; pin third-party Actions to reviewed commit SHAs for release workflows.
- Browser reads use no token and remain subject to GitHub's unauthenticated limits. Destination writes use repository-scoped `GITHUB_TOKEN` with `contents: write` only in an approved job, or an explicitly scoped fine-grained PAT/App credential only when cross-repository access is genuinely required.
- Use marker-delimited README updates, designated generated portfolio data/adapters, and normal builds rather than arbitrary file or framework rewrites.

**Stack confidence:** HIGH.

### Features

- Table stakes are real profile lookup, complete paginated repository listing, normalized metadata, clear API/rate-limit states, and testable eligibility rules.
- Project selection, manual ordering, per-project overrides, local persistence, JSON export/import, responsive preview, dry-run/diff preview, and deterministic ordering belong in the configuration phase rather than Phase 1.
- Existing-portfolio integration should start with one or a small set of safe adapter contracts. Profile README support should update only an explicitly marked managed section.
- Automation must support manual and scheduled execution, topic/include/exclude rules, stable identities, change-aware reports, no-op exits, and explicit opt-in writes.
- Demo media and broader adapter coverage are differentiators for later phases.
- Anti-features include a portfolio builder, hosted database/backend, browser tokens, whole-site or whole-README replacement, private-repository scraping, automatic topic mutation, automatic commits for unchanged content, and general Git editing.

**Feature confidence:** MEDIUM; prioritization is product synthesis, while GitHub API and Actions constraints are supported by official documentation.

### Architecture

- Build two separate planes: a public-data React/Vite client and independently installed Python/Actions synchronizers for each destination.
- Keep read, normalize, preview/export, pure render, write, and deploy responsibilities in separate components. Browser state is a draft; durable configuration remains in the destination repository.
- Use a canonical project model and the same config/eligibility contract in browser preview and automation. Representative fixtures must prove that preview and generated output agree.
- A README synchronizer must validate exactly one marker pair, replace only the managed bytes, and preserve everything outside it. A portfolio synchronizer should write only an explicitly declared generated artifact through a small adapter.
- Writes should begin with a manual, dry-run workflow against a disposable or approved target. `GITHUB_TOKEN` stays in target-local workflows and isolated write jobs.
- Serialize writes per destination, re-read current content immediately before mutation, handle conflicts without destructive retries, and skip unchanged output.

**Architecture confidence:** MEDIUM; official GitHub platform behavior is strong, but destination-specific workflows and adapters remain untested.

### Pitfalls

- Never replace an existing README or portfolio wholesale; marker or path ambiguity should fail closed.
- Never mistake incomplete pagination, API failure, rate limiting, or partial data for an empty account or a deletion.
- Never put a credential in Vite variables or client bundles; never run write credentials with untrusted PR code.
- Never trust repository metadata as markup or shell input; validate URLs and escape every destination sink.
- Never assume `GITHUB_TOKEN` writes cross-repository or that a bot commit triggers a later Pages build or workflow.
- Never let stale SHA conflicts, scheduled races, or unchanged output create duplicate or destructive writes.
- Never weaken branch protections or broaden permissions for convenience. Preflight repositories, branches, Actions settings, and user approval.

**Pitfall confidence:** LOW to MEDIUM at source-classification level, but the underlying platform behaviors are documented by GitHub; marker conventions and proposed adapters are product-specific inference.

## Implications for Roadmap

### Phase 1: Public GitHub Discovery and Contract

**Deliver:** Real profile lookup and paginated public repository discovery, typed loading/error/rate-limit states, canonical normalization, and a read-only preview.

**Features:** Real public profile lookup, public repository listing, repository metadata normalization, pagination, 404/403/429/network handling, and homepage-link presentation.

**Why first:** This establishes the only dependency shared by every later feature and validates the public API surface before rendering or destination design.

**Mandatory scope:** Phase 1 must remain public/read-only. It must not accept a write token, add write controls, install workflows, modify the profile README, modify any portfolio, or validate write access against the user's destinations. The validation account, including `aafreenm7`, remains public-data-only unless later approval is explicit.

**Must avoid:** Fixed page counts, N+1 requests, treating partial fetches as complete, showing API exhaustion as invalid users, and persisting partial data as authoritative.

**Research flag:** Standard patterns; no additional research required beyond implementation-time API contract validation.

### Phase 2: Responsive Premium Preview

**Deliver:** A polished responsive configuration and repository preview using the established public/canonical model.

**Features:** Responsive card/project preview and clear loading and error presentation.

**Why now:** UI quality can proceed once real API and normalization behavior is proven, without pulling forward mutations or automation.

**Must avoid:** The UI becoming coupled to raw GitHub payload shapes or implying that previewed output has been published.

**Research flag:** Standard frontend patterns; no deeper GitHub research.

### Phase 3: Selection, Customization, Persistence, and Export

**Deliver:** Eligibility previews, manual include/exclude and ordering controls, per-project overrides, local draft persistence, and JSON export/import.

**Features:** Manual ranking, customization, localStorage draft state, canonical ordering, JSON export/import, and change-aware preview groundwork.

**Why now:** It creates the durable public metadata, selection, and ordering contract consumed by every later destination and workflow.

**Must avoid:** Silent eligibility decisions, loss of user overrides, stale-data pruning, and export of credentials or private data.

**Research flag:** Standard implementation patterns. A focused discussion is needed for eligibility policy and canonical identity rather than external research.

### Phase 4: Portfolio Adapter MVP

**Deliver:** One or a small set of documented, design-preserving adapters that emit a designated generated data artifact or managed section.

**Features:** Existing-portfolio integration contract, JSON/marker/adapter export, and dry-run diff preview.

**Why now:** Adapters require the canonical model and selection contract, but do not yet require scheduled Actions.

**Must avoid:** Framework assumptions, generated-directory writes, whole-site rewrites, and writes before explicit opt-in.

**Research flag:** Needs `/gsd-plan-phase --research-phase 4` for concrete adapter or framework decisions once a target portfolio shape is known.

### Phase 5: Managed Profile README Section

**Deliver:** A fixture-tested README renderer and marker patcher that preserve unrelated README content.

**Features:** `start`/`end` managed-region support, malformed-marker failure, diff preview, and explicit setup confirmation.

**Why now:** README content has a high destructive-write risk and should be validated separately before automation credentials are enabled.

**Must avoid:** Whole-file templates, duplicated or malformed marker repair, unsafe metadata rendering, stale SHA updates, and automatic writes.

**Research flag:** Standard patterns, but implementation planning should remain security-focused and include fixture/research validation for marker behavior.

### Phase 6: Opt-in Python and GitHub Actions Synchronization

**Deliver:** One repository-local Python sync per destination, manual/dry-run execution, explicit approved writes, no-op commits, topics and include/exclude rules, scheduling, reports, and conflict handling.

**Features:** Eligible repository discovery, idempotent rendering, scheduled and manual sync, no unnecessary commits, diff reports, and recovery guidance.

**Why now:** Automation combines the stable canonical model with destination-specific rendering and therefore comes after all read/preview contracts exist.

**Must avoid:** Frontend secrets, broad cross-repository credentials, privileged PR events, mutable Actions references, stale SHA blind retries, concurrent writes, and token-trigger assumptions.

**Research flag:** Needs deeper phase research for token/permission topology and any Pages deployment or branch-protection mode chosen.

### Phases 7-8: Media and Reusable Release

**Deliver:** Optional media support, additional adapters, setup templates, diagnostics, documentation, and baseline release tests.

**Features:** Hosted repository-assets/URLs for demo media, reuse across targets, structured sync reports, recovery guidance, setup diagnostics, unit and integration tests.

**Why last:** These improve durability after the core data contract and destination safety rules are proven.

**Must avoid:** Requiring paid media hosting or forcing a one-size-fits-all setup.

**Research flag:** Standard patterns except for selected media hosting and new adapter-specific destinations.

## Open Decisions for Later Phase Discussion

- Fork, archived, template, pinned, private, and empty-result eligibility defaults.
- Required topics versus allow/deny overrides and which manual inclusion rule wins conflicts.
- Canonical repository identity and rename handling.
- Local draft persistence versus destination-hosted configuration as the authoritative state.
- Exact marker names and first-write confirmation behavior for profile README updates.
- Concrete portfolio target: framework, source path, generated artifact path, build command, branch, and deployment host.
- GitHub Pages versus custom-host deployment and whether synchronization and deploy run in one workflow.
- Per-target local workflows versus a future narrowly scoped cross-repository credential.
- Direct commit versus pull-request mode for protected branches.
- Schedule frequency and acceptable synchronization freshness.
- Read-only preflight UX and diagnostics for Actions permissions and branch protection.
- Whether media is limited to user-owned external URLs/repository assets initially.
- Node/Python/Action pins and dependency lock format at implementation time.

## Confidence Assessment

| Area | Confidence | Notes |
|---|---|---|
| Stack | HIGH | Grounded in the existing project, official React/Vite/Python/GitHub documentation, and low-complexity infrastructure choices. |
| Features | MEDIUM | Feature priority follows the supplied roadmap and official GitHub constraints; media and adapter scope remain product assumptions. |
| Architecture | MEDIUM | Official GitHub trust, token, API, and Pages behavior is strong; the exact target repositories and adapters are not yet authorized or tested. |
| Pitfalls | MEDIUM | Official platform sources support the critical API/Actions warnings; Pitfalls source itself labels product-specific guidance with lower confidence. |

## Gaps to Address

- The project roadmap and phase names need to be reconciled before implementation planning.
- No destination repository or existing portfolio has been authorized or tested, so adapter and deployment choices are unresolved.
- `.planning/STATE.md` was not present during pitfalls research; later work should use current project state and roadmap when available.
- Eligibility policy, source/target identity, and stale-item removal semantics require explicit product decisions.
- GitHub API versions, limits, Actions permissions, Pages behavior, and schedule semantics may change and should be rechecked in the relevant implementation phase.

## Sources

### Technology and official platform documentation

- React documentation: https://react.dev/learn
- Vite guide: https://vite.dev/guide/
- Vite configuration: https://vite.dev/config/
- GitHub REST users: https://docs.github.com/en/rest/users/users
- GitHub REST repositories: https://docs.github.com/en/rest/repos/repos
- GitHub REST repository contents: https://docs.github.com/en/rest/repos/contents
- GitHub REST pagination: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
- GitHub REST best practices: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api
- GitHub REST rate limits: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
- GitHub REST rate-limit endpoint: https://docs.github.com/en/rest/rate-limit/rate-limit
- GitHub Actions `GITHUB_TOKEN`: https://docs.github.com/en/actions/concepts/security/github_token
- GitHub Actions authentication: https://docs.github.com/en/actions/tutorials/authenticate-with-github_token
- GitHub Actions workflow permissions: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions
- GitHub Actions workflow triggers: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- GitHub Actions secure use: https://docs.github.com/en/actions/reference/security/secure-use
- GitHub Actions fork PR events: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- GitHub Actions schedule syntax: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onschedule
- GitHub Pages publishing: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- GitHub Pages custom workflows: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- GitHub profile README prerequisites: https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme
- GitHub fine-grained PAT guidance: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- GitHub Actions environments and reviewers: https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
- Official setup-python action: https://github.com/actions/setup-python
- Python urllib: https://docs.python.org/3/library/urllib.request.html
- Requests API: https://requests.readthedocs.io/en/latest/api/

### PortFlow research sources

- `.planning/research/STACK.md` — HIGH-confidence stack and implementation choices.
- `.planning/research/FEATURES.md` — MEDIUM-confidence feature landscape and roadmap placement.
- `.planning/research/ARCHITECTURE.md` — MEDIUM-confidence component boundaries and data flow.
- `.planning/research/PITFALLS.md` — platform pitfalls and phase warnings; product-specific confidence is lower.
