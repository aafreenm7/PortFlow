# Domain Pitfalls

**Domain:** GitHub-backed portfolio synchronization and GitHub Actions automation  
**Project:** PortFlow  
**Researched:** 2026-12-04  
**Evidence confidence:** LOW per the research source classifier for webfetch, although the platform behaviors below are drawn from linked official GitHub documentation. Recommendations about PortFlow's marker convention, adapters, and opt-in flow are product-specific design guidance, not GitHub guarantees.

## Scope and Roadmap Assumptions

`.planning/STATE.md` was not present when checked. The project is in scope according to `.planning/PROJECT.md`: PortFlow reads public GitHub data, will later write to user-owned portfolio and profile README destinations only after explicit approval, and must preserve unrelated content. The roadmap-stage names below are proposed labels because no roadmap was available.

## Critical Pitfalls

### 1. Treating an existing README as generated output

**What goes wrong:** An updater regenerates or replaces the entire profile README to add project cards. This can erase biography text, badges, manually curated sections, comments, formatting, and contributions from other tools. Repeated insertion can also duplicate generated cards.

**Why it happens:** GitHub's Contents API updates the content of a file; it does not understand semantic sections or protect human-owned regions. Its update request sends the new file content and requires the current file's blob `sha`. A “README update” is therefore a whole-file replacement operation unless PortFlow safely merges the content itself.

**Warning signs:**
- The setup instructions tell users to replace their existing README with a template.
- The sync code constructs a README from scratch or writes the full generated output without first reading the current file.
- A missing, duplicated, reversed, or user-edited marker pair is silently repaired by deleting or overwriting surrounding content.
- A second run changes the file again despite unchanged project data.

**Prevention:**
- Establish one documented PortFlow-managed region, for example `<!-- portflow:start -->` and `<!-- portflow:end -->`. These are PortFlow's convention, not a GitHub feature or standard.
- Require explicit setup confirmation before adding the first region. Thereafter replace only the bytes/lines between exactly one valid pair; preserve everything before and after it.
- If markers are absent on an existing README, duplicated, malformed, or overlap unexpectedly, fail closed with a preview and repair instructions. Never “fix” ambiguity by replacing the whole file.
- Make rendering deterministic and idempotent: identical source data should produce no write or commit.
- Read the current file and its SHA immediately before an update. Treat a conflict as evidence that the file changed; fetch it again and re-apply the managed-region merge, never blindly retry stale full-file content.
- Test against fixtures containing arbitrary user content above and below the region, different line endings, no markers, duplicate markers, and manually changed managed content.

**Roadmap stage:** **README integration and safe-region editor**, before any automatic write. Include preview, malformed-marker handling, round-trip preservation tests, and explicit initial opt-in.

### 2. Assuming one page of repository results is the complete account

**What goes wrong:** Accounts with more repositories appear to have fewer projects than they actually do. Results may silently stop at a default page size or a configured `per_page` value; a UI may then export an incomplete portfolio as if it were complete.

**Why it happens:** GitHub paginates REST responses. The maximum `per_page` value for most endpoints is 100, and values above an endpoint's maximum may be silently capped. The response `Link` header, not a guessed page count, indicates whether another page exists.

**Warning signs:**
- Repository counts stop at a suspicious round number such as 30 or 100.
- A username with many repositories yields an incomplete list without an error.
- Pagination is hard-coded to a fixed number of pages, or page 2 is built by assuming a specific URL/query format.
- A partial API failure is rendered as “no repositories.”

**Prevention:**
- Follow `Link` header `rel="next"` links until absent; do not infer completion from page length or manually synthesize pagination URLs.
- Request an endpoint-supported page size (usually up to 100), while still following every next link.
- Keep loading, complete-empty, partial, and failed states distinct. Do not let a partial fetch be mistaken for a complete portfolio or permit it to drive a destructive sync.
- Keep response mapping independent of page boundaries and de-duplicate by stable repository identity as a defensive check.

**Roadmap stage:** **Public GitHub data ingestion**. Verify pagination with accounts whose repository counts cross page boundaries before building selection/export on top.

### 3. Treating public GitHub API capacity as unlimited

**What goes wrong:** The app works in one developer's test session but fails for other visitors, shared networks, or a busy preview. Repeated refreshes, per-repository detail requests, and simultaneous polling exhaust capacity. A naive retry loop makes the limit problem worse.

**Why it happens:** GitHub documents a primary unauthenticated REST limit of 60 requests per hour per originating IP. Browser users behind the same NAT can share that budget. Authenticated requests have higher limits, but placing a personal token in a public frontend is not an acceptable workaround. Secondary limits also apply independently of the primary budget.

**Warning signs:**
- A 403/429 is shown as “invalid username” or as an empty result.
- Every rendered repository triggers additional API calls when the listing contains enough fields.
- Requests retry immediately or forever after failure.
- The app checks only the status code and ignores response headers.

**Prevention:**
- Fetch the smallest necessary public-data surface, avoid N+1 calls, and cache stable responses. Use `ETag`/`If-None-Match` conditional GETs where feasible; an authorized 304 does not count against the primary limit, though secondary limits remain.
- Read `x-ratelimit-remaining`, `x-ratelimit-reset`, and `retry-after`. For primary exhaustion, wait until reset; for secondary limits, honor `Retry-After`, otherwise wait at least a minute and use bounded exponential backoff. Stop after a bounded number of attempts and explain when retry is possible.
- Do not add a frontend token to raise the quota. If public usage later needs shared caching or authentication, investigate a trusted server-side design as a separate architecture decision; it is not permission to leak a credential in Vite environment variables or browser bundles.
- Surface rate-limit status separately from invalid usernames, network errors, and empty accounts.

**Roadmap stage:** **Public GitHub data ingestion**, with rate-limit/error-state tests. Reassess caching before broad launch if real usage demonstrates shared-IP pressure.

### 4. Confusing API errors with valid empty or invalid-account states

**What goes wrong:** Transient network errors, rate limits, permission problems, and API schema changes are converted into “user not found” or a blank portfolio. Users may save/export incomplete data or lose trust in results.

**Why it happens:** HTTP status codes do not map one-to-one to product meaning. GitHub may return 404 for some resources that are inaccessible, and a 403 can mean a limit or a permission issue. Network failures and 5xx errors are not evidence that an account has no repositories.

**Warning signs:**
- Any failed fetch clears previously loaded data.
- Errors are swallowed and the app renders an empty array.
- Every non-200 response is retried identically.
- User-facing errors contain raw response bodies or implementation details.

**Prevention:**
- Model distinct states for invalid/unknown username, valid account with zero eligible public repositories, rate-limited, temporarily unavailable, and incomplete pagination.
- Preserve the last successful data on refresh failure, label its freshness, and block automatic writes based on an incomplete fetch.
- Retry only transient network/5xx failures and documented rate-limit cases. Do not loop on malformed input, permission errors, or permanent validation failures.
- Validate the JSON fields PortFlow actually uses and tolerate optional fields being null; give a clear actionable message when required data is absent.

**Roadmap stage:** **Public GitHub data ingestion**, then carry the same typed failure states into **opt-in Actions sync**.

### 5. Treating repository metadata as trusted markup or shell input

**What goes wrong:** A repository name, description, homepage URL, or other public field introduces broken Markdown, misleading links, unintended markup, script injection in a portfolio renderer, or shell-command injection in a workflow.

**Why it happens:** “Public” means readable, not trustworthy. Repository metadata is user-controlled input and can contain punctuation, markup-like strings, or unsafe URL schemes. The same value may be rendered in a browser, Markdown README, or shell context with different escaping requirements.

**Warning signs:**
- API fields are inserted with `dangerouslySetInnerHTML` or interpolated directly into workflow `run:` scripts.
- Generated README links accept arbitrary schemes or unescaped labels.
- Metadata is tested only with ordinary names/descriptions.
- A workflow uses expressions such as `${{ github.event... }}` directly inside shell source.

**Prevention:**
- Treat all API data as untrusted at every sink. Render text as text; escape Markdown-special characters in labels; allow only expected URL schemes (normally `https:` and, where needed, `http:`); never interpret descriptions as raw HTML/Markdown without a reviewed sanitizer.
- Avoid shell interpolation of dynamic contexts. Pass values through environment variables or structured action inputs and quote them as data.
- Validate, normalize, and encode URLs with platform URL parsers. Do not infer safety merely because the URL came from GitHub.
- Add adversarial fixture values to tests and verify both README output and the existing portfolio renderer.

**Roadmap stage:** **GitHub data mapping and preview** for browser output; repeat the security review in **README/portfolio adapters** and **Actions workflow hardening**.

### 6. Solving write permissions by putting a broad token in the frontend

**What goes wrong:** A token is embedded in Vite code, checked into configuration, exposed through client-visible environment variables, or copied into logs. Anyone who can access the built site can extract it and act with its granted authority.

**Why it happens:** Public read access and repository writes are different trust boundaries. Vite builds client assets for browsers; an environment variable is not a secret after it is included in client code. A convenience token may also be granted to more repositories or permissions than the sync needs.

**Warning signs:**
- A frontend `.env` field contains a token, or documentation asks users to paste one into the PortFlow UI.
- A classic PAT is the default integration credential.
- The workflow uses a token with account-wide or organization-wide access despite writing to one target.
- The same credential is available to read-only preview jobs and write jobs.

**Prevention:**
- Keep public profile/repository reads unauthenticated in the browser initially; never ship a token or app client secret in frontend bundles.
- Prefer the built-in `GITHUB_TOKEN` when the workflow only writes to the repository containing that workflow. Explicitly set minimum `permissions` and grant `contents: write` only to the job that needs it.
- `GITHUB_TOKEN` is scoped to the workflow repository. Since PortFlow has two destinations (portfolio and profile README), decide this boundary explicitly: use separately installed target-local workflows where practical, or require a narrowly scoped, expiring fine-grained PAT/GitHub App credential limited to the exact target repositories and permissions. Do not quietly assume one repo's token can write to another.
- If a PAT is unavoidable, store it only as an Actions secret, never print it, explain its repository selection and permission requirements, document expiry/rotation, and fail setup if it is broader than needed. Do not use a classic PAT as the default; GitHub recommends fine-grained tokens when supported.
- Keep preview/read-only jobs credential-free and isolate write credentials to a separately gated job.

**Roadmap stage:** **Opt-in Actions sync architecture**, before writing workflow templates or setup instructions. Establish whether PortFlow uses per-target workflows or cross-repository credentials.

### 7. Letting untrusted events run with write credentials

**What goes wrong:** An attacker-controlled pull request or event payload influences a privileged workflow that has access to a write token or secrets. A malicious branch can modify data, expose secrets, or take over the target repository.

**Why it happens:** GitHub Actions workflows have different trust models by event. `pull_request_target` and `workflow_run` are privileged contexts; checking out untrusted PR code in those contexts is especially dangerous. GitHub also warns against interpolating untrusted context values directly into inline shell scripts.

**Warning signs:**
- The sync workflow runs on every `pull_request` or `pull_request_target` and then writes to the repository.
- A workflow checks out a fork's head SHA while secrets or write permissions are available.
- PR titles, branch names, repository descriptions, or other event values are embedded directly in shell scripts.
- The entire workflow has write permissions even though only one step needs them.

**Prevention:**
- Keep write sync triggers narrow: explicit `workflow_dispatch` and/or a scheduled event on the trusted default branch. Do not run writes for untrusted PR code.
- If CI for contributions is needed, use a separate read-only workflow; do not pass write secrets into it or execute untrusted checked-out code in privileged triggers.
- Give each job only its required token permissions. Keep untrusted values in environment variables/action inputs rather than generating shell source from expressions.
- Review workflows as executable security-sensitive code and test behavior for fork PRs, Dependabot PRs, and manual dispatch.

**Roadmap stage:** **Opt-in Actions sync**, with a dedicated threat-model and workflow-security review before enabling writes.

### 8. Trusting mutable third-party Actions references

**What goes wrong:** A workflow's third-party action changes after the workflow was reviewed, or an upstream account/repository is compromised. The action may read repository content or access the job's token and secrets.

**Why it happens:** A version tag such as `@v3` is mutable. Actions in the same job share important job-level trust and can access the `github.token` context even if the workflow does not explicitly pass the token to that action.

**Warning signs:**
- Workflow templates use floating tags or unreviewed marketplace actions.
- Broad credentials are available in a job containing multiple unrelated third-party actions.
- Action sources and updates are not audited.

**Prevention:**
- Minimize third-party actions. Pin each dependency to a verified full-length commit SHA, or use GitHub's workflow dependency lockfile feature when the project adopts it.
- Audit action source and permissions before inclusion; update pinned SHAs through reviewed changes.
- Keep token permissions minimal and isolate sensitive write steps from unnecessary actions.

**Roadmap stage:** **Actions template implementation and release review**. Include a dependency-pin check in CI/documentation review.

## Moderate Pitfalls

### 9. Race conditions and repeated whole-file writes

**What goes wrong:** Two scheduled/manual runs or a human edit race. One run overwrites the other's update, a Contents API request conflicts, or duplicate commits are created for unchanged content. Rapid repeated writes can also encounter secondary API limits.

**Why it happens:** GitHub's Contents API requires the current file SHA for an update and documents conflicts when content operations run concurrently. A correct SHA check is necessary but does not replace merging with the latest human-edited file.

**Warning signs:**
- A scheduled run and a manual dispatch can both update the same target at once.
- The code reuses a SHA captured early in a long job.
- An API 409 is blindly retried with the same payload.
- Every run commits even when generated output is unchanged.

**Prevention:**
- Serialize writers per target using an Actions concurrency group and process file updates sequentially.
- Fetch the current file immediately before merging; apply the managed-region change to that version; use its current SHA. On conflict, refetch and recompute once or stop with a reviewable error.
- Compare final bytes before writing. Produce no commit for a no-op.
- Keep update frequency modest; respect GitHub's published content-generation and secondary rate limits rather than adding parallel calls.

**Roadmap stage:** **Opt-in Actions sync**, alongside idempotency, concurrency, and conflict tests.

### 10. Assuming scheduled automation runs exactly on time or cascades automatically

**What goes wrong:** Users expect an immediate update after creating a repository, or expect a write made by PortFlow's workflow to trigger a second workflow or a GitHub Pages rebuild. The site/README then appears stale even though the first job succeeded.

**Why it happens:** Scheduled workflows run on the latest commit on the default branch and are periodic rather than event-driven repository-wide monitors. Events created by `GITHUB_TOKEN` generally do not trigger another workflow; commits pushed by a workflow using it do not trigger a GitHub Pages build.

**Warning signs:**
- Product copy promises instant synchronization from a cron schedule.
- A Pages deployment depends on a follow-up `push` event caused by the sync's own `GITHUB_TOKEN` commit.
- A default-branch workflow was added but never merged to the default branch.
- The schedule is being used as a high-frequency polling loop.

**Prevention:**
- Describe schedule freshness honestly and provide a manual `workflow_dispatch`/“sync now” path where appropriate.
- Keep the write and deployment flow explicit: if publishing through Pages, use a supported Actions Pages deployment flow or explicitly dispatch the required follow-up; do not depend on a suppressed token-generated event.
- Ensure workflow files are on the target repository's default branch and the scheduled job reads its latest commit.
- Make each run safe to repeat and avoid excessive polling.

**Roadmap stage:** **Actions scheduling and Pages integration**. Validate the complete end-to-end trigger chain in a disposable test repository before touching a user's destinations.

### 11. Treating every repository as portfolio-eligible or deleting stale items automatically

**What goes wrong:** Experiments, forks, archived repositories, private repositories, or repos with missing descriptions are displayed as polished projects. Conversely, a temporary API problem or rename causes a curated entry to disappear from a user's portfolio.

**Why it happens:** “Public repository” is not equivalent to “portfolio project.” GitHub metadata does not know a user's curation rules, preferred order, or manual overrides. The project context does not yet define eligibility rules.

**Warning signs:**
- Inclusion depends only on creation date, stars, or whether the repository is public.
- A failed/incomplete fetch is interpreted as a repository deletion.
- A renamed repository is treated as unrelated and duplicates the old entry.
- PortFlow overwrites a user's selection/order whenever it syncs.

**Prevention:**
- Define eligibility explicitly with a user-controlled allowlist/configuration and clear defaults; make opt-in/out and ordering durable.
- Use repository identity (owner/name plus canonical URL/ID where available) carefully and handle renames as updates rather than blind duplicate additions.
- Keep user-authored title, description, image, and ordering overrides separate from refreshed API metadata.
- Remove a listing only after a complete successful refresh and a deliberate policy decision; never prune based on a partial response or transient error.
- Show why an item is included or omitted in preview and let users correct eligibility before enabling writes.

**Roadmap stage:** **Selection, customization, and preview**, before automatic synchronization.

### 12. Treating every existing portfolio as the same site

**What goes wrong:** A generic updater replaces an `index.html`, rewrites a generated bundle, assumes a framework/build layout, or changes the existing site's styling and unrelated content. A one-size-fits-all deploy can publish broken output.

**Why it happens:** PortFlow integrates with existing sites rather than owning their architecture. Sites differ in source format, build command, data model, deployment method, branch protection, and ownership boundaries.

**Warning signs:**
- Integration instructions say “replace your portfolio files” or assume a specific framework.
- A workflow writes into `dist/` or another generated build directory as though it were source.
- The system has no explicit target path, adapter, or dry-run diff.
- A sync changes anything beyond the project's designated data/section.

**Prevention:**
- Make the integration contract explicit: target repository, branch, source path, generated artifact, and a small adapter or managed data file. Support export/manual integration when an adapter is unavailable.
- Never overwrite a whole site or generated directory. Preserve files outside the declared managed path and refuse ambiguous paths.
- Preview a diff and require the user's explicit opt-in before the first external write; offer a no-write/dry-run mode for setup.
- Build and validate the user's existing site using its documented workflow where feasible; do not infer deployment conventions from a folder name.

**Roadmap stage:** **Portfolio adapter MVP**, one integration shape at a time, followed by setup guidance and compatibility tests.

### 13. Missing cross-repository permission and branch-protection preflight

**What goes wrong:** A demo sync works in a single repository but fails when the profile README and portfolio are in separate repositories, or when the default branch requires pull requests/reviews. Teams then “fix” setup by granting broad access or disabling protections.

**Why it happens:** `GITHUB_TOKEN` is limited to the repository containing its workflow. Repository settings, Pages settings, branch rules, Actions permissions, and token policies are user-specific and may block direct writes. Workflow `contents: write` does not guarantee branch protection will allow a push.

**Warning signs:**
- Setup calls for one token but does not identify which repository it must access.
- A write fails with 403/404 or a protected-branch rejection and documentation says to grant admin access.
- The workflow assumes it can push directly to `main`.
- The setup process cannot distinguish “credential invalid” from “target branch requires review.”

**Prevention:**
- Add a read-only preflight that identifies exact target repos, branches, and required access without changing content.
- Respect branch protection. Offer a reviewable PR-based mode only if its token/event behavior is designed safely; otherwise report that direct sync is incompatible with the target's policy.
- Prefer local workflows in each target repository when the user can install them there. If a single workflow must write across targets, explain and constrain the extra credential requirement before asking for it.
- Document Actions enablement and permissions with least-privilege steps; never instruct users to disable protections as a default remedy.

**Roadmap stage:** **Reusable setup and opt-in write onboarding**, before the first real-account sync.

## Phase-Specific Warnings

| Roadmap stage | Likely pitfall | Mitigation |
|---|---|---|
| Public GitHub data ingestion | Truncated pagination; shared unauthenticated limits; errors presented as empty results | Follow `Link` pagination, cache/condition requests, parse rate headers, preserve distinct loading/error/empty states |
| Selection, customization, preview | Treating all public repos as eligible; losing user ordering/overrides | Explicit eligibility/config, stable identities, durable overrides, preview inclusion/exclusion reasoning |
| README and portfolio integration | Overwriting unrelated content or unsafe metadata rendering | Managed region/data path, fail-closed marker validation, sanitization, diff preview, round-trip tests |
| Opt-in Actions sync | Token exposure, broad permissions, fork-triggered code execution, cross-repository access assumptions | No frontend secrets; per-job least privilege; trusted triggers only; explicit target permission plan; no-write default |
| Pages and scheduled sync | Assuming cron is immediate or GITHUB_TOKEN commits trigger follow-up deployment | Manual sync, explicit Pages deployment orchestration, default-branch checks, idempotent workflow |
| Setup/release | Setup silently changes destinations or requires users to weaken repository security | Read-only preflight, explicit approval before writes, scoped credentials, branch-protection-compatible instructions |

## Official Sources

- GitHub REST API rate limits, primary/secondary limits and response headers: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
- GitHub REST pagination and `Link` headers: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
- REST API best practices, conditional requests, avoiding concurrent requests, and retry behavior: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api
- Repository Contents API, including whole-file create/update, required current `sha`, and conflict behavior: https://docs.github.com/en/rest/repos/contents
- GitHub Actions `GITHUB_TOKEN` repository scope, token-trigger suppression, and Pages build behavior: https://docs.github.com/en/actions/concepts/security/github_token
- Actions authentication and setting least-privilege `permissions`: https://docs.github.com/en/actions/tutorials/authenticate-with-github_token
- Actions secure-use guidance: secrets, script injection, untrusted checkout, and pinning actions: https://docs.github.com/en/actions/reference/security/secure-use
- Actions scheduled workflow semantics: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onschedule
- Actions behavior for fork pull requests: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- GitHub personal access token recommendations, fine-grained permissions, and token security: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- GitHub profile README repository/name/public/root-README requirements: https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme
- Actions environments and required-reviewer protection: https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
