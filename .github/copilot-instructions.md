<!-- GSD:project-start source:PROJECT.md -->

## Project

**PortFlow**

PortFlow is a free, open-source automation and synchronization tool for developers who already have a portfolio website and a GitHub profile README. After a one-time setup, it helps keep project listings in both destinations in sync with eligible GitHub repositories. PortFlow is not a portfolio website builder and should preserve the design and unrelated content already present in those destinations.

**Core Value:** When a developer creates an eligible GitHub project, PortFlow keeps their existing portfolio and GitHub profile README current without repetitive manual edits.

### Constraints

- **Cost**: Use free technologies and avoid paid APIs, unnecessary databases, and separate backend infrastructure.
- **Security**: Never expose GitHub access tokens in browser code; do not write to external user destinations without explicit approval.
- **Compatibility**: Keep the solution reusable for arbitrary developers and compatible with existing portfolio designs and README content.
- **Technology**: Preserve the current React/Vite starter and use the specified web, GitHub, Python, JSON, Actions, and Pages stack where suitable.
- **Scope**: Complete initialization first, then plan and deliver one phase at a time using GSD discuss, plan, execute, and verify workflows.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->

## Technology Stack

## Executive Recommendation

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

### GitHub API

| Choice | Purpose | Recommendation |
|--------|---------|---------------|
| GitHub REST API v3 | Public profile and repository data | Use real endpoints and explicit version headers |
| Native `fetch` | Browser HTTP client | No HTTP library dependency for one-phase GitHub integration |
| Python `requests` | Automation HTTP client | Recommended for retry, timeout, JSON, and header handling in scripts |
| JSON files | Durable normalized state/configuration | No database; portable and editable with Git |
- `GET /users/{username}` for profile data.
- `GET /users/{username}/repos` with `per_page=100`, `type=owner`, `sort=updated`, and pagination.
- Send `Accept: application/vnd.github+json`.
- Send `X-GitHub-Api-Version: 2026-03-10` while GitHub documents that version as the current API version.
- Set a finite timeout and check status codes. Return typed UI errors for `404` invalid user, `403/429` rate or abuse limits, and network failures.
- Follow the `Link` header rather than assuming a page count. Respect `x-ratelimit-*` response headers and stop clearly when remaining quota is low.

### Python Automation

| Component | Recommendation | Rationale |
|-----------|----------------|-----------|
| Python | 3.12 in GitHub Actions initially | Stable supported baseline; avoid 3.13/3.14-only syntax until the project declares support |
| `requests` | Use latest compatible 2.x release | Small, mature HTTP client; official Python docs also note Requests as the higher-level alternative to urllib |
| `pytest` | Test suite | Fast unit and integration seams for parsing, pagination, filtering, and markdown generation |
| `PyYAML` | YAML parsing only if configuration needs it | Not needed for initial JSON-first configuration |
| Standard `json`, `base64`, `hashlib`, `pathlib` | Serialization, README-content operations, deterministic output | Avoid extra libraries for basic file and GitHub payload handling |

### GitHub Actions

### Storage and Hosting

| Concern | Choice | Why |
|---------|--------|-----|
| Database | None | Repository metadata is external GitHub data; avoid operating costs and synchronization complexity |
| Backend | None separately hosted | Static React UI plus repository-local Python automation is sufficient |
| Generated snapshot | JSON in the user's selected repository or GitHub Pages artifact | Simple, auditable, portable, and diffable |
| Product hosting | GitHub Pages | Free for static output; publish only `dist` |
| Local state | Browser state plus JSON export | Sufficient until a concrete need requires durable user profiles |

## Implementation Choices

### 1. Normalized data boundary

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

### 2. Eligibility and write policy

- owner match
- public visibility
- not fork by default
- not archived by default
- explicit allow/deny list
- user-selected inclusion

### 3. README integration

### 4. Portfolio integration

- JSON export for manually imported data
- marker-based HTML/Markdown section for supported static sites
- optional JS/Vite data file output

### 5. Frontend architecture

- API service
- normalized repository model
- eligibility/configuration state
- project selection and ordering
- preview/export UI
- error and rate-limit presentation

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

## Sources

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

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.github/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
