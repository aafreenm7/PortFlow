# Architecture Patterns

**Domain:** No-backend GitHub portfolio synchronization  
**Project:** PortFlow  
**Researched:** 2026-12-04  
**Overall confidence:** MEDIUM — recommendations are grounded in the project brief and current GitHub documentation; no external destination has been authorized or tested.

## Recommended Architecture

Build PortFlow as two deliberately separate parts: a public-data React/Vite client for exploration, selection, preview, and export; and small Python synchronizers installed by the user into each destination repository. GitHub Actions executes those synchronizers in the destination repository, so each workflow receives only that repository's short-lived `GITHUB_TOKEN`. Do not add a hosted API, database, OAuth flow, or server-side credential vault.

The browser is not the automation control plane. It can read public GitHub data and produce a local/exportable configuration, but it never receives a write token. A user installs and reviews workflows in repositories they own, tests a dry run, and separately opts in to recurring writes. PortFlow's validation against `aafreenm7` should remain public-data-only until the owner explicitly approves destination writes.

```text
                         public GET requests
  React/Vite browser  ---------------------------->  GitHub REST API
         |                                               |
         | local selection / preview / config export     | public repo data
         v                                               v
  User-controlled configuration                   Python normalizer
                                                         |
                         +-------------------------------+-------------------+
                         |                                                   |
              portfolio repository                                  profile README repo
              user-installed workflow                               user-installed workflow
              repo-local GITHUB_TOKEN                                repo-local GITHUB_TOKEN
                         |                                                   |
              project data / adapter                            managed README block only
              build + deployment, if needed                      guarded commit or PR
```

The two destination workflows intentionally run independently. GitHub documents that `GITHUB_TOKEN` is limited to the repository containing the workflow; centralizing both writes would therefore require a broader GitHub App installation token or personal access token. Avoid that cross-repository credential for the first version. Keep shared rules in a non-secret exported config and install the same version into both destinations; document that changes must be copied to both. If configuration drift becomes a demonstrated problem, evaluate a narrowly scoped App token as a later, separately consented design.

### One-Time Setup and Local Configuration

Setup must be an explicit, inspectable user action—not an automatic side effect of visiting PortFlow.

1. The user enters a GitHub username. The browser reads public profile/repository data and shows loading, invalid-user, rate-limit, and network states.
2. The user chooses eligibility rules, exclusions, ordering, display fields, and any project-specific media. PortFlow previews the exact portfolio data and README section.
3. PortFlow exports a non-secret config and integration files (or clear manual installation steps). The user reviews and adds them to the portfolio repository and the profile repository named exactly for the account, preferably through normal reviewable commits or pull requests.
4. The user adapts the portfolio's existing rendering to consume generated data. PortFlow supplies data and a small adapter contract; it does not replace the site's layout, styling, routing, or unrelated content.
5. The user adds one pair of explicit markers around the README projects region. Initial workflow runs are manual and dry-run by default; the user inspects generated diffs in a test or approved destination.
6. Only after explicit opt-in does the user enable writes and add the chosen schedule. Explain the required Actions workflow permissions and how to disable the workflow or revoke permissions.

Keep configuration as a versioned, human-readable file inside each destination repository (for example, `.portflow/config.json`). It can contain the account name, eligibility policy, selected/excluded repositories, ordering, display fields, portfolio data path/adapter, README path and marker names, and sync mode. It must not contain credentials. Export the same shared selection/rules to both repositories and keep destination-specific paths separate. Browser storage may be used for a convenience draft, but it is not the durable or authoritative automation state.

**Permission boundary:** workflows that only inspect or preview data should use read-only permissions. The destination-writing job should request only `contents: write` for its own repository. The README workflow must not gain write access to the portfolio repository, and vice versa. For a GitHub Pages custom deployment, deployment has separate `pages: write` and `id-token: write` needs; grant those only to the deploy job and only when the user has chosen that deployment route. Configure repository Actions settings to allow write access where needed, and respect branch protection. If direct pushes are not allowed, produce a branch/PR for approval rather than weakening repository protections.

GitHub creates a short-lived `GITHUB_TOKEN` for each job and allows permissions to be restricted at workflow or job level. It is not a permanent personal credential, but it can mutate its workflow repository when the user grants write permission. Keep it out of browser bundles, generated config, artifacts, and logs; pass it only to the write/deploy step that needs it. Never put a PAT, App private key, or OAuth client secret in Vite environment variables: frontend build-time values are client-visible. If a future centralized writer is considered, make its cross-repository credential an explicit opt-in with repository-limited permissions and a revocation guide. [GitHub: GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token), [token authentication and permissions](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token), [secure use reference](https://docs.github.com/en/actions/reference/security/secure-use). **Confidence: MEDIUM** (current official docs cross-checked).

### Component Boundaries

| Component | Responsibility | Communicates With |
|---|---|---|
| React/Vite UI | Username input, repository browsing, selection, preview, local draft, export, setup guidance | Public GitHub API; user-controlled files/downloads |
| Public GitHub client | Request public profile and repository pages; validate inputs; normalize HTTP/API failures; handle pagination and cache where possible | GitHub REST API; UI |
| Canonical project model | Convert API records and user choices into stable, explicit project entries; apply documented eligibility and ordering rules | Public GitHub client; selection; renderers |
| Portfolio adapter | Render/serialize the canonical model into a user-selected data artifact without taking ownership of site design | Python sync workflow; existing portfolio code/build |
| README renderer/patcher | Render safe Markdown and replace exactly one managed section while preserving everything outside it | Python sync workflow; profile README |
| Python sync runner | Fetch public data, load local config, run deterministic adapter/patcher, validate changed paths, support dry-run, and report actionable failures | GitHub API; local repo checkout; adapter/patcher |
| Destination workflow | Trigger manual/scheduled runs; provide repo-local token with minimum permissions; serialize syncs; optionally build/deploy portfolio | Python runner; only its own destination repository |

Keep the canonical project model independent of React components and of README/portfolio formatting. The browser and Python runner must share the same documented config schema and eligibility rules; test representative fixtures in both implementations to prevent the preview from diverging from automation. Do not start with a general-purpose plugin framework. Add a new portfolio adapter only when a real supported integration requires it.

### Data Flow

1. **Browser read:** React requests public repository data from `api.github.com` without credentials. REST responses are paginated; follow the API's `Link` pagination headers and request up to the documented page size rather than assuming one response contains all projects. The unauthenticated REST primary limit is 60 requests per hour per originating IP, so cache within the session, avoid refetching on every render, and present rate-limit reset/retry guidance rather than silently showing partial data. [Pagination](https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api), [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). **Confidence: MEDIUM** (official docs).
2. **Normalize and select:** Map only required public fields into PortFlow's canonical model. Make inclusion rules explicit; do not silently infer that all repositories qualify. Preserve a deterministic order and let a user override it. A public repo's name, description, topics, homepage, and URLs are untrusted content: React must render strings as text, validate link schemes/hosts, and the Markdown writer must escape data rather than treating it as markup or executable shell input.
3. **Preview/export:** Produce a stable representation and show a before/after preview for each target. Export only public project metadata and user choices. The preview is advisory until the user has installed automation and explicitly enabled writes.
4. **Automation read:** A destination workflow obtains its local config, calls the GitHub API for public source data, paginates to completion, and applies the same eligibility/model rules. Treat API failure, incomplete pagination, malformed config, or an unexpected empty result as a failed run—not as permission to erase a previously generated list.
5. **Portfolio destination:** Write only a designated generated data file or adapter-owned artifact. Existing portfolio components remain responsible for visual design. If the site is deployed from GitHub Pages, run its normal build/deploy as part of the same approved workflow. GitHub states that commits created with `GITHUB_TOKEN` do not trigger a Pages build, so relying on a later push-triggered Pages workflow can leave the public site stale. For non-Pages hosting, document the provider-specific deployment hook as an integration decision rather than assuming GitHub Actions commits trigger it.
6. **README destination:** Read the README and require exactly one valid start/end marker pair in the expected order. Replace only the bytes/lines between those markers; preserve every byte outside the managed region where practical. If markers are absent, duplicated, malformed, or the README changed incompatibly, stop and emit a diff/error for human repair. Do not create a new README or overwrite the full document automatically.
7. **Write and report:** Skip writes when output is unchanged. Before committing, assert the changed-path allowlist (generated artifact and/or README only); serialize runs per repository to reduce races. If concurrent user edits or a protected branch prevent a safe update, fail without force-pushing and offer a pull request/manual review path. Report the source account, updated paths, commit/PR, and failures without logging tokens.

GitHub's Contents API uses a file SHA when updating an existing file; a stale SHA or concurrent edit can cause a failed update. Whichever write mechanism is chosen, re-read current content immediately before mutation, use deterministic transforms, handle conflicts without destructive retries, and never blindly replace a full README. The Contents endpoint also documents size and response constraints, so use normal Git checkout/commit for repository-scale integration rather than assuming the Contents API is a general filesystem. [Repository contents API](https://docs.github.com/en/rest/repos/contents). **Confidence: MEDIUM** (official API docs plus architectural inference).

## Patterns to Follow

### Make Destination Transforms Pure and Idempotent

**What:** Separate `fetch → normalize → render → patch` from the side-effecting commit/deploy. Given identical input/config/current README, the renderer returns identical bytes. Re-running on already-current content yields no diff.

**When:** Always, especially for the README boundary and generated portfolio data.

**Example (pseudocode):**

```text
current = read_destination()
projects = normalize(fetch_all_public_pages(username), config)
desired = render(projects, config)
candidate = replace_one_managed_region(current, desired)

if not valid_markers(candidate) or changed_paths_are_unexpected():
    stop_without_write()
elif candidate == current:
    report_no_changes()
elif dry_run:
    show_diff(candidate)
else:
    commit_only_allowlisted_paths(candidate)
```

Unit-test the transform with empty, one-item, multi-page, Unicode, Markdown-special-character, missing-marker, duplicate-marker, malformed-marker, and unrelated-content fixtures. Compare the README prefix and suffix before and after to prove preservation. Do not make live writes part of unit tests.

### Keep Read, Plan, and Write Modes Distinct

**What:** Public browsing and dry-run generation are non-mutating. A separate destination workflow/job and explicit user-controlled switch performs writes. Keep the write credential unavailable to data-fetch/render steps unless the job design makes that separation impossible; if combined, minimize steps that can access it.

**When:** For initial setup and every automation run.

**Why:** The first install should demonstrate the exact proposed changes before any user-owned destination is modified. After a user opts into recurring synchronization, scheduled writes can run without repeated clicks, but the opt-in must be explicit, documented, and revocable.

### Use Repo-Local Workflows and Minimal Permissions

**What:** Install one workflow in each destination repo. Use explicit `permissions`, with read access by default and a narrowly scoped write job. Pin and audit third-party Actions by immutable full commit SHA (or use an adopted workflow dependency lockfile); keep untrusted pull request code away from privileged write jobs.

**When:** Any Actions-based automation.

**Why:** GitHub limits `GITHUB_TOKEN` to the workflow repository. This naturally prevents the portfolio job from writing the profile repository and the README job from writing the portfolio repository. GitHub also warns that privileged `pull_request_target`/`workflow_run` workflows that check out untrusted code can expose write tokens and secrets. [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use). **Confidence: MEDIUM** (official guidance).

### Deploy in the Same Run When the Destination Requires It

For a GitHub Pages portfolio, combine synchronization with the site's normal build/deploy workflow or have the user make a separate deployment choice. The Pages deploy job needs `pages: write` and `id-token: write`; a workflow commit made using `GITHUB_TOKEN` will not itself trigger a Pages build. Do not silently add deployment permissions to a data-only workflow. [Custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [GITHUB_TOKEN event behavior](https://docs.github.com/en/actions/concepts/security/github_token). **Confidence: MEDIUM** (official docs).

## Anti-Patterns to Avoid

### Central Hosted Writer or Frontend Token

**What:** Put a user's token in React/Vite code, send it to a PortFlow server, or embed it in an exported config.

**Why bad:** Static client assets are inspectable; a hosted credential broker adds a backend, storage, breach, and operating-cost surface that conflicts with the project constraints.

**Instead:** Read public data in the browser. Run writes in the user's own destination repository under its repo-scoped Actions token.

### One Broad Cross-Repository Token by Default

**What:** Give one workflow a PAT with write access to both profile README and portfolio repositories.

**Why bad:** A compromised workflow/action now has cross-destination authority; users must create and maintain a long-lived credential.

**Instead:** Separate the workflows and use each repo's own `GITHUB_TOKEN`. Treat a narrowly scoped App token as a future exception only if duplication creates a proven unacceptable problem.

### Replacing the Whole README or Portfolio

**What:** Render an entire file from repository metadata or assume all portfolio users share one framework/layout.

**Why bad:** This destroys user-owned prose, styling, routing, and custom layout.

**Instead:** Require a single managed README section and update only that region; add generated data through an explicit portfolio adapter that leaves presentation to the existing site.

### Assuming a Bot Commit Triggers the Next Workflow

**What:** Push generated content with `GITHUB_TOKEN` and rely on a separate push-triggered build or Pages workflow.

**Why bad:** GitHub suppresses most workflow runs caused by `GITHUB_TOKEN` events, and specifically says such commits do not trigger a GitHub Pages build.

**Instead:** Build/deploy in the same workflow where necessary, or make the manual/PR handoff explicit.

### Treating Repository Metadata as Safe Markup or Shell

**What:** Insert descriptions directly into HTML/Markdown, interpolate them into shell commands, or execute content from projects being listed.

**Why bad:** Public metadata can contain hostile markup or shell syntax; Actions workflows also risk script injection when untrusted event/context data is incorporated into scripts.

**Instead:** Render UI values as text, escape Markdown fields, validate canonical URLs, pass data through files/environment variables or structured arguments, and never execute repository content as part of synchronization.

## Incremental Build Order and Phase Dependencies

1. **Contract and no-write scaffolding.** Decide the canonical project/config schema, eligibility policy, destination marker/path contract, and dry-run behavior. Add fixtures before introducing writes. This prevents browser preview and automation from inventing separate formats.
2. **Public GitHub read path.** Implement real username/profile/repository reads, pagination, API error/rate-limit handling, and normalization. Keep the UI's data fetch unauthenticated. This validates the base dependency without touching destinations.
3. **Selection, persistence, and export.** Add eligibility/exclusions, ordering, display choices, and config export. Define and test that the same exported rules are installed for both destination workflows.
4. **Destination renderers in isolation.** Build and fixture-test the portfolio data adapter and exact README-region patcher. Prove unrelated README content is preserved and malformed markers fail closed. No GitHub write permissions yet.
5. **Setup and previews.** Explain one-time installation, local config, Actions settings, permitted paths, dry-run, and explicit opt-in. Test generated diffs in fixtures and a disposable repository; do not use the initial validation account's destinations without approval.
6. **Manual, destination-local synchronization.** Add a manually dispatched dry-run workflow to one destination at a time; then allow a user-approved test write with its repo-local token. For Pages, integrate build/deploy in that same workflow and request deployment permissions separately. Verify path allowlists, no-op behavior, branch-protection behavior, and token-free logs.
7. **Opt-in recurring automation.** Only after successful manual runs, document/enable a schedule per repository. Add run serialization, actionable failures, and explicit disable/revocation guidance. Avoid relying on one destination's workflow to trigger the other's.
8. **Broader adapters and optional media.** Expand to additional portfolio structures or video/GIF/thumbnail handling only after the stable canonical model, local configuration, and preservation tests are established.

**Dependency graph:** public data → canonical model/config → selection/export → pure renderers and previews → one-time setup → manual dry run → explicitly approved writes → recurring schedule. Portfolio build/deploy is a destination-specific dependency of portfolio writes; it is not a prerequisite for public browsing or README preview.

## Scalability Considerations

| Concern | Small use | Larger use | Recommended response |
|---|---|---|---|
| Public API budget | Browser requests for one person; Actions sync runs on a schedule | Browser use can aggregate against shared IPs; large accounts need multiple pages | Use pagination, session caching, reasonable refresh behavior, and visible rate-limit errors; do not fetch repeatedly for every component render |
| Workflow coordination | Two independent destination runs | Concurrent runs may race with user edits or each other | Serialize runs per destination; re-read before writing; fail safely on conflict |
| Portfolio variety | One adapter/data artifact | Many frameworks and deployment hosts | Keep a canonical data contract; add opt-in adapters rather than a universal site rewriter |
| Credential scope | One repo-local `GITHUB_TOKEN` per target | A central writer would need cross-repo authority | Retain separate workflows unless evidence justifies an App integration; don't broaden tokens for convenience |
| Generated README size | A few links/cards | Rich media and many repos can produce unwieldy Markdown | Keep selection/eligibility and output limits configurable; preview exact output before opt-in |

This design intentionally avoids operational scaling infrastructure: no database, queue, hosted cron service, or backend is justified for a user-owned static portfolio and two repo-local sync jobs.

## Open Decisions / Gaps

- The exact eligibility rule is product policy, not established by GitHub API behavior: define treatment of forks, archived repos, templates, pinned projects, user-selected overrides, and empty results before automation.
- Some existing portfolios are not GitHub Pages sites. Their build/deploy integration needs a per-host or user-managed adapter; do not claim all static hosts auto-deploy on Actions commits.
- Confirm target users' default-branch protection and Actions permission settings; write behavior may need a PR rather than a direct commit.
- The cost and maintenance of mirrored non-secret config across the two destination repositories should be tested in a setup prototype. Do not solve it preemptively with a cross-repository credential.
- GitHub documentation can change. Recheck token permissions, rate limits, Pages behavior, and schedule constraints during the implementation phase that introduces automation.

## Sources

- GitHub Docs, [GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token) — repository-scoped short-lived token; event suppression and Pages build note. **MEDIUM**
- GitHub Docs, [Use GITHUB_TOKEN for authentication in workflows](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token) — permissions at workflow/job scope and least privilege. **MEDIUM**
- GitHub Docs, [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use) — secrets, least privilege, untrusted code, action pinning. **MEDIUM**
- GitHub Docs, [Workflow syntax: permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions) — Actions permission syntax. **MEDIUM**
- GitHub Docs, [REST API pagination](https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api) — Link headers and page sizing. **MEDIUM**
- GitHub Docs, [REST API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) — unauthenticated and workflow token limits. **MEDIUM**
- GitHub Docs, [REST API repository contents](https://docs.github.com/en/rest/repos/contents) — reading/updating files and API constraints. **MEDIUM**
- GitHub Docs, [Using custom workflows with GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) — Pages deploy permissions and workflow setup. **MEDIUM**
- Project context, `.planning/PROJECT.md` — current stack, constraints, requirements, and explicit no-write validation condition.
