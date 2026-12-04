# Phase 1: GitHub Integration - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Let a developer look up any GitHub username and inspect real public profile and repository data from GitHub, including paginated results and clear failure states. Keep this phase read-only: it does not write to a portfolio or GitHub profile README and does not expose write credentials. The interface should be only what is needed to verify this integration; premium styling, search/filter/sort controls, project selection, and destination synchronization belong to later phases.

</domain>

<decisions>
## Implementation Decisions

### Username lookup flow
- **D-01:** Start a lookup only after an explicit Search action; the Search button and Enter key both submit. Typing alone does not trigger GitHub requests.
- **D-02:** Clear the previous user's results as soon as a new username is submitted, so old data cannot be mistaken for the new account.
- **D-03:** Preserve the submitted username in the input after a failed request so it can be corrected or retried.
- **D-04:** A valid profile with no public repositories still displays its profile summary and a clear empty-list state.

### Repository pagination
- **D-05:** Use a bottom-of-list **Load More** control. It appends additional repositories on demand; do not fetch later pages until the developer asks.
- **D-06:** Show 12 repositories in the initial batch. Use most-recently-updated-first ordering and keep the order consistent as pages append.
- **D-07:** Do not show loaded/total counts. Keep the current scroll position when appending results.
- **D-08:** While a later page loads, change the control to “Loading…” and disable it. Hide the control when all repositories are loaded.
- **D-09:** If a later-page request fails, preserve already loaded repositories and offer retry for the failed page only.

### Profile summary
- **D-10:** Show only the core identity fields: avatar, display name, username, and bio. Omit optional fields GitHub does not provide; do not show placeholders for missing profile fields.
- **D-11:** Use an initials placeholder when no avatar URL is available.
- **D-12:** Link the summary to the public GitHub profile and open it in a new tab.

### Rate-limit recovery
- **D-13:** Explain the rate-limit failure in plain language and include the HTTP status code and reset time when GitHub supplies one.
- **D-14:** Display a known reset time as a UTC timestamp only. Require a manual retry, and do not enable it before the known reset time.
- **D-15:** If no reliable reset time is available, show wait guidance and allow a manual retry; do not invent a fixed cooldown.
- **D-16:** A rate limit on an additional page preserves earlier results and retries only the failed page. A different username may still be submitted, accompanied by a warning that the API limit may affect all lookups.

### Repository language metadata
- **D-17:** Show GitHub's primary `language` field for each repository. Do not fetch the per-repository `/languages` endpoint in Phase 1; the extra request per repository is not justified for the initial read-only integration.

### the agent's Discretion
- The user did not select “You decide” for the discussed behaviors. Choose implementation details not specified here using existing React/Vite patterns and the Phase 1 requirements.
- Use clear, accessible loading, empty, and error states while keeping the Phase 1 interface intentionally minimal.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product and phase scope
- `.planning/PROJECT.md` — product purpose, constraints, and no-write boundary.
- `.planning/ROADMAP.md` — Phase 1 goal, success criteria, and later-phase boundaries.
- `.planning/REQUIREMENTS.md` — GHUB-01 through GHUB-05 and Phase 1 acceptance criteria.

### Research
- `.planning/research/SUMMARY.md` — research-backed API, architecture, and security considerations; Phase 1 remains public/read-only.

No separate SPEC or ADR exists for this phase.
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- No PortFlow-specific GitHub client, repository model, or profile component exists yet.
- `src/App.jsx` is the current React entry component; its Vite/React demo assets are starter content, not reusable PortFlow features.

### Established Patterns
- The project uses React 19, Vite, JavaScript/JSX, and plain CSS.
- `src/App.jsx` uses a function component and React state, but contains no data-fetching, loading/error, pagination, or domain-specific patterns.
- `src/App.css` and `src/index.css` contain starter-template styles; there is no established application design system or router.

### Integration Points
- Replace or extend the demo UI in `src/App.jsx`; scope component/style changes to the minimal Phase 1 lookup and results experience.
- Preserve the current React/Vite setup and avoid introducing a backend or frontend GitHub write credentials.
</code_context>

<specifics>
## Specific Ideas

- Search is explicit (button or Enter), not automatic while typing.
- Keep Phase 1 on a modest first batch of 12 repositories, then fetch more only on request.
- Use a concise identity summary and an initials fallback; richer public profile fields are not part of this phase.
- Rate-limit reset times must be shown as UTC timestamps, even though relative/local formats were considered.
</specifics>

<deferred>
## Deferred Ideas

Search, filtering, sorting controls, the premium dashboard design, project selection/customization, portfolio and README writes, and automatic synchronization remain in their roadmap phases. No additional deferred ideas were raised during this discussion.
</deferred>

---

*Phase: 1-GitHub Integration*
*Context gathered: 2026-12-04*
