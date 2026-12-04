# Technology Stack

**Project:** PortFlow
**Researched:** 2026-12-04
**Scope:** Stack and implementation choices for the initial product
**Overall confidence:** HIGH

## Executive Recommendation

Preserve the existing React 19/Vite 8/JavaScript/CSS stack. It is already sufficient for a static, local configuration and preview application. Do not introduce a framework migration, hosted backend, database, server SDK, or paid service.

Use GitHub's public REST API for browser-side discovery and Python scripts for reusable automation. Run automation in GitHub Actions, keep generated data in JSON or repository artifacts, and publish the React app to GitHub Pages only after a normal Vite build.

Credentials must remain outside browser bundles. The browser path should use unauthenticated public REST calls where possible; write workflows should use repository-scoped `GITHUB_TOKEN` or an explicitly configured, user-approved secret and only run in a user-controlled repository with least-privilege permissions.

## Recommended Stack

### Frontend

| Technology | Current project pin | Purpose | Rationale |
|------------|---------------------|---------|-----------|
| React | 19.3.1 | Configuration UI, repository selection, preview | Existing dependency; component model is appropriate and migration has no benefit |
| Vite | 8.4.0 | Development server and static production build | Existing dependency; official docs describe ESM/HMR development and Rolldown production builds |
| JavaScript + JSX | Existing | Application implementation | Keep the starter language; a TypeScript migration is optional and not required for the GitHub API MVP |
| CSS | Existing | Portfolio-independent application styling | Preserve a dependency-free UI layer |
| @vitejs/plugin-react | 6.3.0 | React JSX integration | Existing official plugin; keep the current configuration |
| ESLint 10 + react hooks/refresh plugins | Existing pins | Code quality | Already configured; add rules incrementally rather than replacing the toolchain |

**Node baseline:** Use the Node version required by Vite 8 for local development and Actions build jobs. Pin the Node major in CI rather than relying on an unbounded default. Vite 8's current documentation specifies Node 22.12+ or Node 20.19+ for its normal release line; re-check the installed package's engines field before adding CI.

### GitHub API

| Choice | Purpose | Recommendation |
|--------|---------|---------------|
| GitHub REST API v3 | Public profile and repository data | Use real endpoints and explicit version headers |
| Native `fetch` | Browser HTTP client | No HTTP library dependency for one-phase GitHub integration |
| Python `requests` | Automation HTTP client | Recommended for retry, timeout, JSON, and header handling in scripts |
| JSON files | Durable normalized state/configuration | No database; portable and editable with Git |

For public discovery:

- `GET /users/{username}` for profile data.
- `GET /users/{username}/repos` with `per_page=100`, `type=owner`, `sort=updated`, and pagination.
- Send `Accept: application/vnd.github+json`.
- Send `X-GitHub-Api-Version: 2026-03-10` while GitHub documents that version as the current API version.
- Set a finite timeout and check status codes. Return typed UI errors for `404` invalid user, `403/429` rate or abuse limits, and network failures.
- Follow the `Link` header rather than assuming a page count. Respect `x-ratelimit-*` response headers and stop clearly when remaining quota is low.

The browser does not need an access token for public read-only endpoints, and should not receive one. This gives the browser only GitHub's unauthenticated limit of 60 requests per originating IP per hour. GitHub Actions or an authenticated local workflow can use a higher ordinary user limit, but only for operations that need authentication. Do not expose even fine-grained secrets through `VITE_*` variables.

### Python Automation

| Component | Recommendation | Rationale |
|-----------|----------------|-----------|
| Python | 3.12 in GitHub Actions initially | Stable supported baseline; avoid 3.13/3.14-only syntax until the project declares support |
| `requests` | Use latest compatible 2.x release | Small, mature HTTP client; official Python docs also note Requests as the higher-level alternative to urllib |
| `pytest` | Test suite | Fast unit and integration seams for parsing, pagination, filtering, and markdown generation |
| `PyYAML` | YAML parsing only if configuration needs it | Not needed for initial JSON-first configuration |
| Standard `json`, `base64`, `hashlib`, `pathlib` | Serialization, README-content operations, deterministic output | Avoid extra libraries for basic file and GitHub payload handling |

Do not add PyGithub or a generic GitHub SDK unless a later phase proves a need. The REST endpoints required by PortFlow are small, and direct HTTP calls are easier to review and test for consent and write boundaries.

Pin Python dependencies in `requirements.txt` or a lock file before automation is run by users. Include a hashable, deterministic normalized repository schema so React and Python consume the same JSON shape.

### GitHub Actions

Use official `actions/checkout`, `actions/setup-python`, `actions/upload-pages-artifact`, and `actions/deploy-pages` only when those features are needed. Pin third-party actions to a reviewed commit SHA for release workflows; major-version tags are acceptable only for low-risk development experiments.

Recommended workflow separation:

1. **Read-only sync/preview:** `workflow_dispatch` plus optional `schedule`; permission `contents: read`.
2. **Destination update:** separate opt-in `workflow_dispatch` job or repository-maintained approved workflow; no automatic external write on repository creation until the user explicitly enables it.
3. **Pages deployment:** build in CI and deploy the Vite `dist` directory; grant `pages: write` and `id-token: write` to only the deployment job.

Use cron schedules conservatively. GitHub Actions schedules can be delayed and are not guaranteed to run exactly on time. Polling is not a substitute for idempotency: every synchronization should compare normalized desired state to destination state and make no commit or API write when nothing changed.

`GITHUB_TOKEN` is the default repository-scoped credential and has configurable least-privilege permissions. For public-read automation, request no write permissions. For README or portfolio writes, use `contents: write` only in an approved job. If a workflow needs to write a repository outside the workflow's own repository, GITHUB_TOKEN cannot do that safely; require a PAT, GitHub App installation token, or an explicit local process, and document scope and revocation.

Never run unreviewed pull-request code with write credentials or broad secrets. Use `pull_request` versus `pull_request_target` carefully; PortFlow should not need `pull_request_target` for normal automation.

### Storage and Hosting

| Concern | Choice | Why |
|---------|--------|-----|
| Database | None | Repository metadata is external GitHub data; avoid operating costs and synchronization complexity |
| Backend | None separately hosted | Static React UI plus repository-local Python automation is sufficient |
| Generated snapshot | JSON in the user's selected repository or GitHub Pages artifact | Simple, auditable, portable, and diffable |
| Product hosting | GitHub Pages | Free for static output; publish only `dist` |
| Local state | Browser state plus JSON export | Sufficient until a concrete need requires durable user profiles |

Do not add Firebase, Supabase, a Redis cache, serverless functions, or a separate API. These would violate the cost and infrastructure constraints without solving a current requirement.

## Implementation Choices

### 1. Normalized data boundary

Create one canonical Python and JavaScript data contract with fields such as:

- owner login and avatar URL
- repository name and full name
- description
- homepage/demo URL
- HTML URL
- primary language
- topics
- fork and archived flags
- stars, forks, and pushed/updated timestamps
- eligibility result and reason

Keep raw GitHub payloads out of UI state. This makes filtering, ranking, preview, export, and README generation deterministic.

### 2. Eligibility and write policy

Define eligibility in configuration, not ad hoc components:

- owner match
- public visibility
- not fork by default
- not archived by default
- explicit allow/deny list
- user-selected inclusion

The UI may preview a result and export JSON or README text without writing. A destination write must require a visible confirmation and a repository-owned workflow or credential the user has approved.

### 3. README integration

Update only an explicitly configured marker block, for example:

```markdown
<!-- portflow:start -->
...
<!-- portflow:end -->
```

The automation must read the file, replace only content between markers, and preserve all bytes outside the block. If markers are missing or ambiguous, fail safely and report the conflict instead of rewriting the README.

When using the repository Contents API, fetch the file to obtain its current SHA, replace the marker block, Base64 encode UTF-8 content, and call the update-file endpoint only after explicit approval. The API is suited to create, modify, and delete Base64-encoded content and requires the current SHA for updates.

### 4. Portfolio integration

Do not parse arbitrary JavaScript trees or rewrite a portfolio site globally. Start with adapter contracts for repository projects:

- JSON export for manually imported data
- marker-based HTML/Markdown section for supported static sites
- optional JS/Vite data file output

Each adapter must define a read/preview/write plan and preserve the site's surrounding design and content. Support for arbitrary frameworks should be opt-in and tested per integration pattern, not assumed.

### 5. Frontend architecture

Use small React feature boundaries:

- API service
- normalized repository model
- eligibility/configuration state
- project selection and ordering
- preview/export UI
- error and rate-limit presentation

Keep fetch and write authorization logic outside presentational components. There is no need for Redux or a routing library in the MVP; React state and URL/hash routing can cover the initial workflow.

## Alternative Choices Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Frontend framework | React/Vite/JavaScript | Next.js | Unneeded SSR/framework server; static Pages deployment is simpler |
| Language migration | Keep JavaScript | Full TypeScript conversion | Not necessary to validate GitHub integration; migration can follow stable contracts |
| HTTP client in Python | Requests | urllib3 direct or urllib.request | Standard urllib is viable, but Requests is proportionate and better documented for JSON/session/timeouts |
| GitHub automation SDK | Direct REST + Requests | PyGithub/PyGitHub | Extra abstraction with less direct consent/write visibility initially |
| Browser HTTP | Native fetch | Axios or Octokit | Native fetch covers MVP needs; avoid another dependency |
| State management | React state + JSON | Redux/Zustand | No cross-cutting async domain complex enough to justify it yet |
| Database | None | Supabase/Firebase/Postgres | Adds cost, credentials, hosting, schema, and privacy concerns |
| Backend | Repository Actions/Python | Express/FastAPI server | A separate service is unnecessary for public reads and user-approved repository writes |
| Hosting | GitHub Pages | Vercel/Netlify/cloud hosting | Pages follows existing GitHub stack and has no additional paid service |
| Styling | Existing CSS | Tailwind/UI library | Useful later, but no proof that a component system is needed for MVP |
| Automation | GitHub Actions | Local cron or hosted scheduler | Actions is native to GitHub, free for public repositories, and portable enough for a reusable setup |

## What Not to Use

- Frontend access tokens, Personal Access Tokens, or `VITE_GITHUB_TOKEN`.
- Client-side commits or direct external writes without visible confirmation.
- Mock-only GitHub data as the implementation source; mocks may exist as fixtures after real API validation.
- GraphQL unless a measured REST pagination or field-selection problem emerges.
- A private third-party proxy that receives GitHub or user data.
- New backend functions or database infrastructure for the MVP.
- Arbitrary full-file README or portfolio rewrites.
- `pull_request_target` for normal secret-bearing automation.
- Recursive workflows caused by using GITHUB_TOKEN to push changes that retrigger synchronization.
- Broad PAT scopes such as `repo` when contents-only access is sufficient and the destination supports fine-grained permissions.

## Initial Dependencies

Keep the existing npm dependencies and add only:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint .",
    "preview": "vite preview"
  }
}
```

No required npm library is justified solely for the GitHub MVP. If drag-and-drop ordering or rich media handling becomes necessary, evaluate a small library in that phase rather than adding speculative packages now.

Python automation baseline:

```text
requests==<pinned-compatible-2.x-version>
pytest==<pinned-compatible-version>
```

Use exact or lockfile-pinned versions in automation only after confirming the versions used in the repository environment. Do not pin based on training-data assumptions.

## Sources

All primary sources checked 2026-12-04:

- React documentation: https://react.dev/learn
- Vite guide: https://vite.dev/guide/
- Vite configuration: https://vite.dev/config/
- GitHub REST users: https://docs.github.com/en/rest/users/users
- GitHub REST repositories: https://docs.github.com/en/rest/repos/repos
- GitHub REST repository contents: https://docs.github.com/en/rest/repos/contents
- GitHub REST pagination: https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
- GitHub REST rate limits: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
- GitHub REST rate-limit endpoint: https://docs.github.com/en/rest/rate-limit/rate-limit
- GitHub Actions GITHUB_TOKEN: https://docs.github.com/en/actions/tutorials/authenticate-with-github_token
- GitHub Actions workflow permissions: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions
- GitHub Actions workflow triggers: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- GitHub Pages publishing sources: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- Official setup-python action: https://github.com/actions/setup-python
- Python urllib documentation: https://docs.python.org/3/library/urllib.request.html
- Requests developer interface: https://requests.readthedocs.io/en/latest/api/
