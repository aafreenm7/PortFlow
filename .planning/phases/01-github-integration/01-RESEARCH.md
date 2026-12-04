<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Start a lookup only after an explicit Search action; the Search button and Enter key both submit. Typing alone does not trigger GitHub requests.
- **D-02:** Clear the previous user's results as soon as a new username is submitted, so old data cannot be mistaken for the new account.
- **D-03:** Preserve the submitted username in the input after a failed request so it can be corrected or retried.
- **D-04:** A valid profile with no public repositories still displays its profile summary and a clear empty-list state.
- **D-05:** Use a bottom-of-list **Load More** control. It appends additional repositories on demand; do not fetch later pages until the developer asks.
- **D-06:** Show 12 repositories in the initial batch. Use most-recently-updated-first ordering and keep the order consistent as pages append.
- **D-07:** Do not show loaded/total counts. Keep the current scroll position when appending results.
- **D-08:** While a later page loads, change the control to “Loading…” and disable it. Hide the control when all repositories are loaded.
- **D-09:** If a later-page request fails, preserve already loaded repositories and offer retry for the failed page only.
- **D-10:** Show only the core identity fields: avatar, display name, username, and bio. Omit optional fields GitHub does not provide; do not show placeholders for missing profile fields.
- **D-11:** Use an initials placeholder when no avatar URL is available.
- **D-12:** Link the summary to the public GitHub profile and open it in a new tab.
- **D-13:** Explain the rate-limit failure in plain language and include the HTTP status code and reset time when GitHub supplies one.
- **D-14:** Display a known reset time as a UTC timestamp only. Require a manual retry, and do not enable it before the known reset time.
- **D-15:** If no reliable reset time is available, show wait guidance and allow a manual retry; do not invent a fixed cooldown.
- **D-16:** A rate limit on an additional page preserves earlier results and retries only the failed page. A different username may still be submitted, accompanied by a warning that the API limit may affect all lookups.

### the agent's Discretion
- The user did not select “You decide” for the discussed behaviors. Choose implementation details not specified here using existing React/Vite patterns and the Phase 1 requirements.
- Use clear, accessible loading, empty, and error states while keeping the Phase 1 interface intentionally minimal.

### Deferred Ideas (OUT OF SCOPE)
Search, filtering, sorting controls, the premium dashboard design, project selection/customization, portfolio and README writes, and automatic synchronization remain in their roadmap phases. No additional deferred ideas were raised during this discussion.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| GHUB-01 | Developer can look up a GitHub profile using any valid GitHub username and see real profile information from the GitHub REST API. [VERIFIED: `.planning/REQUIREMENTS.md:12` — “Developer can look up a GitHub profile using any valid GitHub username and see real profile information from the GitHub REST API.”] | `GET /users/{username}`, profile fields and 404 handling; real read-only live smoke check. [CITED: https://docs.github.com/en/rest/users/users] |
| GHUB-02 | Developer can browse all public repositories for a username, including results across API pages without duplicate or missing entries. [VERIFIED: `.planning/REQUIREMENTS.md:13` — “Developer can browse all public repositories for a username, including results across API pages without duplicate or missing entries.”] | Follow GitHub's `Link` `rel="next"` URL on Load More; append by repository ID and test multi-page fixtures. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] |
| GHUB-03 | Each repository exposes its name, description, languages, topics, GitHub URL, and live demo URL when GitHub provides them. [VERIFIED: `.planning/REQUIREMENTS.md:14` — “Each repository exposes its name, description, languages, topics, GitHub URL, and live demo URL when GitHub provides them.”] | Repo list fields include name, description, `html_url`, `homepage`, primary `language`, and topics; use the per-repository languages endpoint for the full language map. [CITED: https://docs.github.com/en/rest/repos/repos] |
| GHUB-04 | Developer receives a clear, actionable error for an invalid username, network failure, or GitHub API limit/error response. [VERIFIED: `.planning/REQUIREMENTS.md:15` — “Developer receives a clear, actionable error for an invalid username, network failure, or GitHub API limit/error response.”] | Separate 404, primary/secondary rate limits, other HTTP failures, timeout, and network/CORS errors; validate with mocked responses and a live invalid-name check. [CITED: https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api] |
| GHUB-05 | Public repository browsing works without placing a GitHub access token in frontend code. [VERIFIED: `.planning/REQUIREMENTS.md:16` — “Public repository browsing works without placing a GitHub access token in frontend code.”] | Use unauthenticated GET-only requests, no Authorization header, no backend or write flow; review source and built bundle. [VERIFIED: live unauthenticated GET probe] |
</phase_requirements>

# Phase 01: GitHub Integration - Research

**Researched:** 2026-12-04  
**Domain:** Read-only GitHub REST API integration in a React/Vite browser client  
**Confidence:** LOW overall (the research seam classifies `webfetch` and `codebase` as LOW; official documentation and selected live API behavior were directly checked, but do not treat untested integration details as settled).

## Summary

Use the existing React/Vite client to make unauthenticated, read-only `GET` requests directly to GitHub's REST API. The public user endpoint is `GET /users/{username}`; the user's repository endpoint is `GET /users/{username}/repos`. GitHub's docs describe the public profile response and repository payload fields needed for identity, repository links, descriptions, topics, and the optional `homepage` demo URL. [CITED: https://docs.github.com/en/rest/users/users] [CITED: https://docs.github.com/en/rest/repos/repos]

Follow the response `Link` header rather than calculating page URLs, because the locked UX requests 12-item, on-demand pages and GitHub's API controls the next URL. The repo list includes a single primary `language` field; the full language breakdown requires one `GET /repos/{owner}/{repo}/languages` call per repo. That extra request volume is the main design cost and rate-limit risk. GitHub's current unauthenticated primary limit is 60 requests per hour per originating IP. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] [CITED: https://docs.github.com/en/rest/repos/repos] [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api]

**Primary recommendation:** Keep the phase browser-only and GET-only; use native `fetch`, a small API service module, explicit response/status classification, Link-driven pagination, and no new dependency or credential. Treat page fetch plus language enrichment as one view of a repository batch, preserve existing data if later-page retrieval fails, and never represent a failed/partial response as a successful empty result. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch] [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] [VERIFIED: live unauthenticated GitHub GET and response headers]

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Explicit username submit and loading/error presentation | Browser / Client | — | The locked flow is an interactive React UI and no server is in Phase 1. [VERIFIED: `.planning/phases/01-github-integration/01-CONTEXT.md:17-20` — “Start a lookup only after an explicit Search action” and “Clear the previous user's results as soon as a new username is submitted.”] |
| Public profile and repository reads | Browser / Client | GitHub REST API | Public REST endpoints support the required GET operations; no authenticated browser credential is needed. [CITED: https://docs.github.com/en/rest/users/users] [CITED: https://docs.github.com/en/rest/repos/repos] |
| Pagination, normalization, language enrichment | Browser / Client | GitHub REST API | Client follows `Link`, maps response fields, and enriches listed repos from their language URLs; GitHub owns the API response shape. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] [CITED: https://docs.github.com/en/rest/repos/repos] |
| Destination writes or credential storage | Out of scope | — | The phase boundary excludes portfolio/README writes and write credentials. [VERIFIED: `.planning/phases/01-github-integration/01-CONTEXT.md:9` — “Keep this phase read-only: it does not write to a portfolio or GitHub profile README and does not expose write credentials.”] |

## Standard Stack

### Core

| Library / Service | Version | Purpose | Why Standard |
|-------------------|---------|---------|--------------|
| React | 19.3.1 installed | Form state, profile summary, repository list, request states | Existing dependency; official React docs describe function components, state, and rendering data as standard UI patterns. `[VERIFIED: package.json:13 — \`"react": "^19.3.1"\`; npm `react` gate verdict OK; installed version checked with \`npm ls\`]` [CITED: https://react.dev/learn] |
| React DOM | 19.3.1 installed | Mount the React UI | Existing dependency and current React entry point uses React DOM. `[VERIFIED: package.json:14 — \`"react-dom": "^19.3.1"\`; \`src/main.jsx:2,5-8\` — \`import { createRoot } from 'react-dom/client'\` / \`createRoot(document.getElementById('root')).render(\`; npm \`react-dom\` gate verdict OK; installed version checked with \`npm ls\`]` [CITED: https://react.dev/reference/react-dom/client/createRoot] |
| Vite | 8.4.1 installed | Dev server and static production build | Preserve the existing Vite setup; official docs describe its dev server and production build. **`vite` [WARNING: flagged as suspicious — verify before using.]** Its registry publication is only two days before this research; it is already in the project and the current build passed, but any fresh install/update needs a human verification checkpoint. `[VERIFIED: package.json:28 — \`"vite": "^8.4.0"\`; installed version checked with \`npm ls\`]` [CITED: https://vite.dev/guide/] [SUS: gsd-tools package-legitimacy, published 2026-12-02] |
| JavaScript + JSX + CSS | Existing | App and UI implementation | Preserve the existing language and style approach; no TypeScript conversion or UI framework is needed for this read-only scope. `[VERIFIED: package.json:5 — \`"type": "module"\`; package.json:13-14 — \`"react": "^19.3.1"\`, \`"react-dom": "^19.3.1"\`]` [CITED: https://react.dev/learn] |
| Browser `fetch` | Platform API | Unauthenticated HTTP GETs | Native Fetch is promise-based and supports inspecting status, headers, and JSON without another HTTP package. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch] |
| GitHub REST API | REST API version `2026-03-10` | Public profile, repository listing, languages | Use GitHub's documented API version header and public endpoints. Version `2026-03-10` is currently supported; without a version header GitHub defaults to `2022-11-28`. [CITED: https://docs.github.com/en/rest/about-the-rest-api/api-versions] |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@vitejs/plugin-react` | 6.3.1 installed | React Fast Refresh / JSX integration in Vite | Keep the current plugin configuration; do not add another React plugin. **[WARNING: flagged as suspicious — verify before using.]** Current registry publication is 2026-12-02; fresh installation/update needs a human verification checkpoint. `[VERIFIED: package.json:23 — \`"@vitejs/plugin-react": "^6.3.0"\`; \`vite.config.js:1,10\` — \`import react from '@vitejs/plugin-react'\` / \`plugins: [react()],\`; installed version checked with \`npm ls\`]` [CITED: https://vite.dev/plugins/] [SUS: gsd-tools package-legitimacy, published 2026-12-02] |
| Node built-in `node:test` | Available in current Node 24.21.0 environment | Isolated tests for plain JavaScript API/error/pagination helpers | Prefer it for API helpers if the project wants automated tests without an external test package; Node documents the runner as stable since v20. [CITED: https://nodejs.org/api/test.html] [VERIFIED: runtime probe, Node v24.21.0] |

**Installation:** No new package installation is recommended. Preserve current dependencies. The Vite and React plugin package-legitimacy warnings concern any fresh install/update; the current local build and lint already pass. `[VERIFIED: \`npm run build\` and \`npm run lint\` completed successfully; npm \`ls\` output]`

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Native `fetch` | An HTTP client package or Octokit | Not recommended for this phase: native Fetch can perform the required GETs, read response headers, and handle JSON; adding a library adds install surface without solving a demonstrated need. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch] [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] |
| Direct public reads | Backend proxy or OAuth/token flow | Not recommended: adds infrastructure/credential exposure, while this phase requires public data only and the project forbids frontend tokens. [VERIFIED: `.github/copilot-instructions.md:13-17` — “Use free technologies and avoid paid APIs, unnecessary databases, and separate backend infrastructure.” / “Never expose GitHub access tokens in browser code; do not write to external user destinations without explicit approval.”] |

## Package Legitimacy Audit

No external package installation is recommended for Phase 1. This audit records the existing stack because package legitimacy was checked while reviewing its versions; the planner must add `checkpoint:human-verify` before reinstalling/updating a package flagged `SUS`.

| Package | Registry | Age at research date | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|----------------------|-----------|-------------|---------|-------------|
| `react` | npm | Published 2026-10-14 | 262,073,471/week | github.com/react/react | OK `[VERIFIED: gsd-tools package-legitimacy]` | Approved; already installed |
| `react-dom` | npm | Published 2026-10-14 | 247,910,895/week | github.com/react/react | OK `[VERIFIED: gsd-tools package-legitimacy]` | Approved; already installed |
| `vite` | npm | Published 2026-12-02 (2 days) | 280,768,397/week | github.com/vitejs/vite | SUS (`too-new`) `[VERIFIED: gsd-tools package-legitimacy]` | Existing baseline only; human verify before fresh install/update |
| `@vitejs/plugin-react` | npm | Published 2026-12-02 (2 days) | 137,733,910/week | github.com/vitejs/vite-plugin-react | SUS (`too-new`) `[VERIFIED: gsd-tools package-legitimacy]` | Existing baseline only; human verify before fresh install/update |

Age, download, source-repository and verdict fields in this table are the package-legitimacy tool's output for this session. `[VERIFIED: gsd-tools package-legitimacy output]`

Registry versions checked with `npm view`: React `19.3.1`, React DOM `19.3.1`, Vite `8.4.1`, and `@vitejs/plugin-react` `6.3.1`. React and React DOM returned `OK`; Vite and its plugin returned `SUS` because they were newly published. No package returned `SLOP`; none was removed. `[VERIFIED: npm registry queries and gsd-tools package-legitimacy check; current versions, publication dates, download counts, source repository URLs, and verdicts are from the check output]`

## Architecture Patterns

### System Architecture Diagram

The flow is read-only. API/status failures branch to user-visible, actionable states; only explicit Load More requests a later repository page. [CITED: https://docs.github.com/en/rest/users/users] [CITED: https://docs.github.com/en/rest/repos/repos] [VERIFIED: `.planning/phases/01-github-integration/01-CONTEXT.md:17-27` — explicit search, page size 12, Load More, and failed-page retry decisions.]

```text
Developer submits Search / presses Enter
  -> React clears prior result and records submitted username
  -> GET /users/{username}
       404 -> invalid username state
       403/429 -> inspect rate headers/message -> rate-limit state
       other non-2xx / timeout / network failure -> actionable error state
       200 -> profile summary
  -> GET /users/{username}/repos?per_page=12&sort=updated&type=owner
       -> normalize list fields (name, description, topics, html_url, homepage)
       -> GET each repository's /languages endpoint
       -> render initial repository batch
       -> click Load More -> GET exact Link rel="next" URL
            success -> dedupe by repository ID, append, retain scroll position
            failure -> retain prior results and retry only the failed page
```

### Recommended Project Structure

Recommended new paths below are proposals, not existing project files. Use this minimal split so the API and pagination logic can be tested independently from JSX. `[ASSUMED]`

```text
src/
├── App.jsx                       # Search state and page-level orchestration
├── services/
│   └── github.js                 # GET wrapper, Link parsing, normalization, errors
├── components/
│   ├── ProfileSummary.jsx        # Profile identity and public-profile link
│   ├── RepositoryList.jsx        # Batch rendering and Load More/retry control
│   └── RepositoryCard.jsx        # Repository metadata and optional links
└── App.css / index.css           # Minimal phase styling
tests/
└── github.test.js                # API and pagination tests (if using node:test)
```

### Pattern 1: GET-only GitHub API wrapper

**What:** Centralize API headers, fetch, JSON parsing, HTTP status checks, and Link extraction. Keep the method explicitly GET and omit credentials/Authorization. Fetch does not reject merely because the server returned an HTTP error status, so check `response.ok` before treating JSON as successful data. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch] [CITED: https://docs.github.com/en/rest/about-the-rest-api/api-versions]

**When to use:** For both profile and repository requests so error classification and API versioning are consistent. The specific header values below are recommended by GitHub's current docs. [CITED: https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api] [CITED: https://docs.github.com/en/rest/about-the-rest-api/api-versions]

**Example:**

```js
const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2026-03-10',
}

export async function getGitHubJson(url, signal) {
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'omit',
    headers: API_HEADERS,
    signal,
  })

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new GitHubApiError(response.status, payload, response.headers)
  }

  return {
    data: payload,
    nextUrl: parseNextLink(response.headers.get('Link')),
    headers: response.headers,
  }
}
```

The current GitHub versioning documentation names `2026-03-10`, and the repository API recommends the `application/vnd.github+json` Accept header. [CITED: https://docs.github.com/en/rest/about-the-rest-api/api-versions] [CITED: https://docs.github.com/en/rest/repos/repos]

### Pattern 2: Follow `Link` pagination, append by stable ID

**What:** Store the exact `rel="next"` URL from the last successful response. Fetch it only after the user activates Load More. On success append unique repository IDs and update the next URL; when there is no next relation, hide the control. Do not construct `page=N` URLs or infer completion from an assumed page count. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] [CITED: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api]

**Example:**

```js
function parseNextLink(linkHeader) {
  const next = linkHeader
    ?.split(',')
    .find((part) => /;\s*rel="next"/i.test(part))
  return next?.match(/<([^>]+)>/)?.[1] ?? null
}

function appendUnique(current, page) {
  const seen = new Set(current.map((repo) => repo.id))
  return [...current, ...page.filter((repo) => !seen.has(repo.id))]
}
```

GitHub's response exposes `Link` to browser JavaScript: a live unauthenticated public API response had `Access-Control-Allow-Origin: *` and listed `Link` in `Access-Control-Expose-Headers`. `[VERIFIED: live GitHub API response headers from GET /users/aafreenm7 and GET /users/aafreenm7/repos?per_page=12&sort=updated&type=owner]`

### Pattern 3: Normalize fields at the API boundary

**What:** Render only a small model: profile `avatar_url`, `name`, `login`, `bio`, `html_url`; repository `id`, `name`, `description`, `topics`, `html_url`, `homepage`, and the languages map. Preserve `null`/missing optional values and omit the corresponding UI element instead of displaying invented placeholder content. GitHub's repository list response contains `language` (one primary language), `topics`, and `homepage`; `/languages` returns the complete language-name-to-byte-count map. [CITED: https://docs.github.com/en/rest/users/users] [CITED: https://docs.github.com/en/rest/repos/repos]

**When to use:** Normalize once in the service, then keep UI state independent from the raw GitHub payload. The user explicitly locked the core profile fields and the omission of unavailable optional fields. [VERIFIED: `.planning/phases/01-github-integration/01-CONTEXT.md:29-32` — “Show only the core identity fields: avatar, display name, username, and bio.” / “Omit optional fields GitHub does not provide; do not show placeholders for missing profile fields.”]

### Anti-Patterns to Avoid

- **Don't treat `fetch()` resolution as HTTP success:** check `response.ok` and branch on status; a 404 response is not a rejected Fetch promise. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch]
- **Don't hard-code pagination page numbers or total counts:** follow Link; GitHub can omit `Link` when a response fits on one page. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api]
- **Don't make one API call per topic or homepage:** those fields are included in the repository response schema; the separate language endpoint is the only additional enrichment recommended here. [CITED: https://docs.github.com/en/rest/repos/repos]
- **Don't interpret every 403 as rate exhaustion:** inspect `x-ratelimit-remaining`, `x-ratelimit-reset`, `Retry-After`, and the API error message; GitHub uses 403/429 for primary and secondary limits. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api]
- **Don't turn a failed later page into an empty repository list or clear earlier results:** preserve committed pages and retry only the failed page, as locked. [VERIFIED: `.planning/phases/01-github-integration/01-CONTEXT.md:27` — “If a later-page request fails, preserve already loaded repositories and offer retry for the failed page only.”]
- **Don't use private tokens, OAuth, a proxy, or write endpoints in this phase:** the data is public and the phase is explicitly read-only. [VERIFIED: `.planning/STATE.md:51-52` — “GitHub public-data discovery uses the GitHub REST API without browser credentials.” / “Phase 1 remains strictly read-only against external destinations.”]

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| API pagination | Page-count estimation or custom “last page” inference | GitHub `Link` `rel="next"` URL | GitHub documents Link as the paging contract and advises against manually constructing pagination URLs. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] [CITED: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api] |
| Full language breakdown | Guess all languages from the single `language` field or scrape repository files | `GET /repos/{owner}/{repo}/languages` | The endpoint returns the language map and byte counts. [CITED: https://docs.github.com/en/rest/repos/repos] |
| HTTP transport | Add a client library just to call a few public GET endpoints | Browser `fetch` | Fetch already exposes status and headers; a new dependency is not needed for this phase. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch] |
| Rate-limit reset display | Fixed client cooldown or guessed reset time | GitHub response headers and `Retry-After`, interpreted per the locked retry decisions | Primary resets are provided as UTC epoch seconds; secondary-limit guidance differs and may provide `Retry-After`. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api] |

**Key insight:** A page of 12 repositories plus a full language map per repository costs roughly 13 repository-related GETs per page, in addition to the profile GET. At 60 unauthenticated calls/hour per IP, enrichment and repeated searches need explicit failure handling and conservative request sequencing; the quota is shared by clients behind the same originating IP. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api] [ASSUMED: ordinary successful GETs each consume one request from the primary budget; verify with live response headers during implementation.]

## Common Pitfalls

### Pitfall 1: Pagination order changes while using `sort=updated`
**What goes wrong:** Repositories updated while the user is loading pages may move between page boundaries, potentially making a live traversal include a duplicate or miss a moved item. [CITED: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api]
**Why it happens:** GitHub notes that update-based sorting can reorder a list as repositories change. [CITED: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api]
**How to avoid:** Follow the returned Link URL, de-duplicate by repository `id`, keep the requested order for items already appended, and verify pagination against a stable fixture. Do not claim a consistent server-side snapshot across concurrent updates. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api]
**Warning signs:** Duplicate IDs, shifting ordering, or page fixtures that only test one page.

### Pitfall 2: Language enrichment exhausts unauthenticated quota
**What goes wrong:** A series of profile searches and language-enriched pages can hit the public API limit even if the repository-list call itself succeeds. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api]
**Why it happens:** The list payload offers a primary language, while a complete language map requires the separate per-repository endpoint. [CITED: https://docs.github.com/en/rest/repos/repos]
**How to avoid:** Make only the user's requested page; keep request fan-out bounded and sequential; surface the exact status and provider reset/retry guidance; preserve already loaded repositories. [CITED: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api]
**Warning signs:** `x-ratelimit-remaining` approaches zero, a 403/429 response, or failed language requests incorrectly displayed as “no languages.”

### Pitfall 3: Rate limit mistaken for invalid username
**What goes wrong:** A limited profile lookup appears to be a missing-user result or an empty repository success.
**Why it happens:** GitHub uses 403 or 429 for rate limits, while the public user endpoint documents 404 for a missing username. [CITED: https://docs.github.com/en/rest/users/users] [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api]
**How to avoid:** Classify 404 as invalid only for the profile endpoint; inspect rate headers/error text on 403/429; give other HTTP failures their own recoverable error. Honor `Retry-After` when supplied and show `x-ratelimit-reset` as UTC only, consistent with D-13–D-16. [CITED: https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api]
**Warning signs:** Any non-2xx response rendered as an empty list, or every 403 labeled “rate limit” without checking headers/message.

For a secondary limit without `Retry-After` or a primary reset header, GitHub's published guidance is to wait at least one minute before retrying; present this as GitHub's guidance, not a fabricated reset timestamp or an automatic retry. Keep the retry manual and consistent with D-15. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api] [VERIFIED: `.planning/phases/01-github-integration/01-CONTEXT.md:37` — “If no reliable reset time is available, show wait guidance and allow a manual retry; do not invent a fixed cooldown.”]

### Pitfall 4: Unsafe rendering of repository-controlled text
**What goes wrong:** Untrusted repository descriptions/topics are interpreted as markup rather than visible text.
**Why it happens:** Repository metadata comes from outside the application. [CITED: https://docs.github.com/en/rest/repos/repos]
**How to avoid:** Render fields as ordinary React text, not raw HTML; URL-encode username/repo path segments and restrict outbound links to safe web protocols. ASVS 5.0.0 identifies output encoding, URL encoding, and safe text rendering as applicable controls. [CITED: https://asvs.owasp.org/] [CITED: https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv]
**Warning signs:** Introducing `dangerouslySetInnerHTML`, accepting arbitrary URL schemes, or concatenating raw username input into a path without encoding. [ASSUMED: implementation code has no need to interpret GitHub descriptions as HTML.]

## Code Examples

### Build a username endpoint without introducing write credentials

```js
const profileUrl = `https://api.github.com/users/${encodeURIComponent(username)}`
const response = await fetch(profileUrl, {
  method: 'GET',
  credentials: 'omit',
  headers: API_HEADERS,
  signal: AbortSignal.timeout(10_000),
})

if (!response.ok) {
  // Map response.status + response.headers + parsed GitHub error to UI state.
}
```

Fetch uses CORS for cross-origin requests by default; a live GitHub API GET was confirmed to allow `*` and expose `Link` and rate headers. `AbortSignal.timeout()` is broadly available and yields a timeout-specific abort reason; distinguish it from other network failures. [CITED: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch] [CITED: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static] [VERIFIED: live GitHub API response headers]

### Extract provider-supplied rate information

```js
function rateLimitDetails(headers) {
  const remaining = headers.get('x-ratelimit-remaining')
  const resetEpoch = headers.get('x-ratelimit-reset')
  const retryAfter = headers.get('retry-after')

  return {
    remaining: remaining === null ? null : Number(remaining),
    resetAtUtc:
      resetEpoch === null
        ? null
        : new Date(Number(resetEpoch) * 1000).toISOString(),
    retryAfterSeconds: retryAfter === null ? null : Number(retryAfter),
  }
}
```

GitHub documents `x-ratelimit-reset` as UTC epoch seconds and `Retry-After` as the secondary-limit retry delay; do not fabricate reset values when absent. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api]

## State of the Art

| Older / tempting approach | Current recommendation | When Changed | Impact |
|---------------------------|------------------------|--------------|--------|
| Assume a fixed number of pages or manually build `page=N` | Follow the `Link` response header | Current GitHub pagination docs | Requests remain aligned with the endpoint's pagination links and no fixed count is required. [CITED: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api] |
| Omit the REST API version header | Send `X-GitHub-Api-Version: 2026-03-10` and review API-version changes | GitHub lists 2026-03-10 as currently supported | Requests pin version behavior rather than relying on the documented unversioned default. [CITED: https://docs.github.com/en/rest/about-the-rest-api/api-versions] |
| Treat all rate-limit failures as one fixed wait | Read primary `x-ratelimit-*` and secondary `Retry-After` guidance separately | Current rate-limit docs | Supports accurate UTC reset and manual retry states without an invented cooldown. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api] |

**Deprecated/outdated:**
- Do not use legacy REST API version assumptions from old examples; GitHub's current API version docs explicitly identify `2026-03-10` as supported and the no-header default as `2022-11-28`. [CITED: https://docs.github.com/en/rest/about-the-rest-api/api-versions]
- Avoid older ASVS V2/V3/V4 category labels as if they were current category definitions; the cited ASVS release is 5.0.0 and uses a versioned chapter list. [CITED: https://asvs.owasp.org/] [CITED: https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv]

## Project Constraints (from copilot-instructions.md)

- “Use free technologies and avoid paid APIs, unnecessary databases, and separate backend infrastructure.” `[VERIFIED: .github/copilot-instructions.md:13]`
- “Never expose GitHub access tokens in browser code; do not write to external user destinations without explicit approval.” `[VERIFIED: .github/copilot-instructions.md:14]`
- “Keep the solution reusable for arbitrary developers and compatible with existing portfolio designs and README content.” `[VERIFIED: .github/copilot-instructions.md:15]`
- “Preserve the current React/Vite starter and use the specified web, GitHub, Python, JSON, Actions, and Pages stack where suitable.” `[VERIFIED: .github/copilot-instructions.md:16]`
- “Complete initialization first, then plan and deliver one phase at a time using GSD discuss, plan, execute, and verify workflows.” `[VERIFIED: .github/copilot-instructions.md:17]`
- “Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.” `[VERIFIED: .github/copilot-instructions.md:195]`
- “Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.” `[VERIFIED: .github/copilot-instructions.md:203]`

These are binding constraints for this phase; no recommendation above adds a backend, write credential, or destination mutation.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| GitHub REST API | Profile/repository/language reads | ✓ | Live unauthenticated profile and repo GETs returned HTTP 200; API version header `2026-03-10` accepted. | No mock data as a success fallback; show network/API error and allow user retry. `[VERIFIED: live API GET probe]` |
| Browser CORS for API calls | Read response bodies, `Link`, and rate headers | ✓ | Live headers included `Access-Control-Allow-Origin: *` and exposed `Link`, `X-RateLimit-Reset`, and related headers. | None required for the observed GitHub API responses. `[VERIFIED: live API response headers]` |
| Node.js / npm | Build, lint, and proposed `node:test` | ✓ | Node `v24.21.0`; npm `11.19.0` | No fallback needed in this environment. `[VERIFIED: runtime probe]` |
| Vite's Node runtime | Local dev server/build | ✓ | Vite docs require Node `20.19+` or `22.12+`; the probed Node `24.21.0` meets the documented baseline. | Upgrade Node if the execution environment differs. [CITED: https://vite.dev/guide/] [VERIFIED: runtime probe] |

**Missing dependencies with no fallback:** None observed. `[VERIFIED: environment probes]`

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None configured; use built-in Node `node:test` for plain ESM service tests (stable since Node 20). [CITED: https://nodejs.org/api/test.html] |
| Config file | None observed; the project package is ESM. `[VERIFIED: package.json:5 — \`"type": "module"\`]` |
| Quick run command | Proposed `node --test` after adding test files; optionally add an npm `test` script. `[CITED: https://nodejs.org/api/test.html]` |
| Full suite command | Proposed `npm test` once the script exists; keep `npm run lint` and `npm run build` as existing checks. `[VERIFIED: package.json:6-10 — \`"scripts": {\`, \`"dev": "vite"\`, \`"build": "vite build"\`, \`"lint": "eslint ."\`, \`"preview": "vite preview"\`]` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GHUB-01 | Profile success maps avatar/name/login/bio and public URL; profile 404 is not a network error. | Unit + live browser smoke | `node --test` (mock fetch) + manual live lookup of `aafreenm7` | ❌ Wave 0 |
| GHUB-02 | Follow multiple Link pages, deduplicate IDs, retain order, hide Load More at end, and retry only failed page. | Unit + manual browser smoke | `node --test` with fixed multi-page fixtures | ❌ Wave 0 |
| GHUB-03 | Render name/description/language map/topics/GitHub URL and only available homepage/demo URL. | Unit + live browser smoke | `node --test` with repository/language fixtures | ❌ Wave 0 |
| GHUB-04 | Distinguish 404, 403/429, other HTTP status, timeout, network failure; preserve earlier pages on later failure. | Unit; manual user-state check | `node --test` mocked status/header/network cases | ❌ Wave 0 |
| GHUB-05 | Browser uses no Authorization token and no write method/request. | Source review + build artifact scan | `npm run build`; inspect source and `dist` for secrets/auth/write calls | ❌ Wave 0 |

`npm run build` and `npm run lint` both passed during research; no test script or test files were found in the repository scan. Existing scripts are exactly `"dev": "vite"`, `"build": "vite build"`, `"lint": "eslint ."`, and `"preview": "vite preview"`. `[VERIFIED: package.json:6-10 — verbatim scripts above; research build/lint run]`

### Sampling Rate

- **Per task commit:** `node --test` (after proposed tests/script exist) and `npm run lint`.
- **Per wave merge:** `npm run build` plus all `node --test` fixtures.
- **Phase gate:** Complete the browser smoke path against GitHub with `aafreenm7`; verify errors using deterministic mocks rather than deliberately exhausting the public quota; confirm no token and no write requests.

These are recommended gates, not existing scripts; `node:test` is built in and the current build/lint commands are present in `package.json`. [CITED: https://nodejs.org/api/test.html] [VERIFIED: package.json:6-10 — existing script definitions]

### Wave 0 Gaps

- [ ] Add isolated `github.js` helpers and `node:test` fixtures for profile, status classification, Link parsing, deduplication, language metadata, and retry behavior.
- [ ] Add an npm test script if the plan uses `node --test`.
- [ ] Add a static check/review step for absence of tokens and non-GET GitHub calls.
- [ ] No existing tests cover the five phase requirements. `[VERIFIED: package.json:6-10 — current scripts contain no test command; repository test-file scan]`

## Security Domain

Project configuration enables security enforcement at ASVS level 1. The repository's config contains `"security_enforcement": true` and `"security_asvs_level": 1`. `[VERIFIED: .planning/config.json:51-52 — \`"security_enforcement": true,\` / \`"security_asvs_level": 1\`]`

The mapping below uses OWASP ASVS 5.0.0's current chapters, not legacy category numbering. ASVS 5.0.0 defines V1 as Encoding and Sanitization, V2 as Validation and Business Logic, V3 as Web Frontend Security, and V4 as API and Web Service. [CITED: https://asvs.owasp.org/] [CITED: https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv]

### Applicable ASVS Categories

| ASVS 5.0.0 Category | Applies | Standard Control |
|---------------------|---------|------------------|
| V1 Encoding and Sanitization | Yes | Render GitHub text as text; encode username path segments; permit safe HTTP(S) links only. [CITED: ASVS V1.2.1, V1.2.2, V3.2.2 in the official ASVS CSV] |
| V2 Validation and Business Logic | Yes | Reject blank input locally; use GitHub's response as the source of truth for whether the username exists; test bounded/manual pagination and rate-limit states. [CITED: ASVS V2.2.1 and V2.2.2 in the official ASVS CSV] |
| V3 Web Frontend Security | Yes | No browser tokens; GET-only calls; treat GitHub metadata as untrusted; keep external URLs safely constrained. [CITED: ASVS V3.2.2, V3.4.2, and V3.5.3 in the official ASVS CSV] |
| V4 API and Web Service | No PortFlow API to secure | Phase 1 has no owned backend/API; the GitHub REST service is an external service. Do not add a proxy solely for public reads. `[VERIFIED: .planning/phases/01-github-integration/01-CONTEXT.md:9 — read-only browser-facing scope; `.planning/STATE.md:51-52 — public REST reads without browser credentials and strict read-only boundary]` |
| Authentication/session/cryptography controls | Not applicable to this phase | No sign-in, session, token, or cryptographic feature is planned; do not introduce these as part of public read access. `[VERIFIED: .planning/STATE.md:51-52 — “without browser credentials” / “strictly read-only”]` |

### Known Threat Patterns for React/Vite + public GitHub data

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Crafted repository descriptions/topics interpreted as HTML | Tampering / Elevation | Render as text with normal React JSX; do not use raw HTML rendering. [CITED: ASVS V3.2.2 in the official ASVS CSV] |
| Malformed username altering a URL path | Tampering | Encode each path segment and validate nonempty input; GitHub remains authoritative for account validity. [CITED: ASVS V1.2.2 and V2.2.1 in the official ASVS CSV] |
| Public API quota exhaustion | Denial of Service | Request pages only on demand; honor rate headers and retry guidance; don't fan out unbounded requests. [CITED: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api] |
| Credential leakage or unintended external mutation | Elevation / Tampering | No token, Authorization header, or write request in the client; scan bundle and review calls before phase verification. `[VERIFIED: .planning/REQUIREMENTS.md:16 — “Public repository browsing works without placing a GitHub access token in frontend code.”]` |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `[ASSUMED]` GHUB-03's “languages” means the full per-repository GitHub language map, not just the single `language` primary-language field. | Standard Stack / Don't Hand-Roll | Full language display requires one additional REST call per repository and can materially increase unauthenticated quota consumption. |
| A2 | `[ASSUMED]` Using Node's built-in `node:test` for plain JavaScript service tests is acceptable; it avoids adding a test package and is documented as stable. | Validation Architecture | If project policy requires a browser component test runner, additional dependencies and package legitimacy checks will be needed. |
| A3 | `[ASSUMED]` The initial UI can stay intentionally minimal and use a small service/component split without a router or state-management package. | Architecture Patterns | If the implementation scope expands, responsibilities could need a different structure; expanded features are deferred by the context. |

## Open Questions

1. **Should “languages” show every language or only the primary language?**
   - What we know: The repo list exposes a single primary `language`; the dedicated languages endpoint returns all language names with byte counts. [CITED: https://docs.github.com/en/rest/repos/repos]
   - What's unclear: GHUB-03's plural phrasing does not specify whether the complete language breakdown is required.
   - Recommendation: Plan for full language maps, as stated in A1; keep the additional calls bounded and make any failed enrichment explicit.

2. **How should “complete without missing entries” be judged if a repository changes while the user pages through an `updated`-sorted list?**
   - What we know: GitHub notes that update sorting may reorder results across pages as repositories change; the REST pagination interface does not provide a snapshot guarantee. [CITED: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api]
   - What's unclear: Whether acceptance means complete traversal of a stable response set or a snapshot-consistent result during active repository updates.
   - Recommendation: Verify deterministic fixture coverage and ID deduplication; note this API limitation rather than promising snapshot isolation.

## Sources

### Primary (official documentation; provider tier LOW per `classify-confidence`)

- GitHub REST users — `GET /users/{username}`, public profile fields, 200/404 statuses. https://docs.github.com/en/rest/users/users
- GitHub REST repositories — list repositories, response fields, languages and topics endpoints. https://docs.github.com/en/rest/repos/repos
- GitHub REST pagination — `Link` and per-page behavior. https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
- GitHub REST rate limits — unauthenticated quota, limit headers, 403/429 and retry behavior. https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
- GitHub REST best practices — Link-following, update-sort mutation and avoiding concurrent traffic. https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api
- GitHub REST troubleshooting — rate errors, missing resources, timeout and validation errors. https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api
- GitHub API versions — current supported API version and no-header default. https://docs.github.com/en/rest/about-the-rest-api/api-versions
- React Learn / `createRoot` — React function components, state and UI root. https://react.dev/learn ; https://react.dev/reference/react-dom/client/createRoot
- Vite guide / plugins — dev/build model, Node baseline and official React plugin. https://vite.dev/guide/ ; https://vite.dev/plugins/
- MDN Fetch and `AbortSignal.timeout()` — status checking, CORS and timeout patterns. https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch ; https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static
- Node test runner — built-in JavaScript tests and stable runner. https://nodejs.org/api/test.html
- OWASP ASVS 5.0.0 — current chapter names and applicable requirements. https://asvs.owasp.org/ ; https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv

### Live/API and repository observations

- Unauthenticated GET `https://api.github.com/users/aafreenm7` returned 200; the repository-list GET also returned 200. No GitHub writes or authenticated requests were made. `[VERIFIED: live GitHub API probe]`
- Live response CORS headers allowed `*` and exposed `Link`, `X-RateLimit-Reset`, and related response headers. `[VERIFIED: live GitHub API response headers]`
- Project package versions/scripts/source definitions and current build/lint outcome. `[VERIFIED: package.json:5-28; src/App.jsx:1-8; npm ls; npm run build; npm run lint]`
- Package publication/version/source metadata and OK/SUS verdicts. `[VERIFIED: npm view and gsd-tools package-legitimacy check]`
- Phase decisions and user constraints. `[VERIFIED: .planning/phases/01-github-integration/01-CONTEXT.md:17-42]`

## Metadata

**Confidence breakdown:**
- Standard stack: LOW per `query classify-confidence --provider codebase`; versions were locally inspected and registry-checked, but the Vite packages were flagged SUS due to very recent publication.
- Architecture: LOW per `query classify-confidence --provider webfetch`; recommendation is directly derived from the locked read-only UI flow and official API endpoints but has not been implemented.
- Pitfalls: LOW per `query classify-confidence --provider webfetch`; official docs support the HTTP behaviors, while request fan-out and mutable-page behavior need implementation tests.

**Research date:** 2026-12-04  
**Valid until:** 2026-12-11 (API docs and package versions are current-sensitive).
