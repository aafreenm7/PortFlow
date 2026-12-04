# Walking Skeleton — PortFlow

**Phase:** 1  
**Generated:** 2026-12-04

## Capability Proven End-to-End

A developer submits a public GitHub username in the React screen and sees profile and repository data fetched live from GitHub's REST API.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Existing React 19 + Vite 8 JavaScript/JSX client | Already present in the repository and suited to a static interactive screen. |
| Data layer | Browser `fetch` to public GitHub REST GET endpoints; no database read or write | Required public profile/repository data is owned by GitHub; user selected read-only browser access. |
| Auth | None | Public data is unauthenticated; no GitHub token, Authorization header, account sign-in, or auth system belongs in this phase. |
| Deployment target | Local development via `npm run dev`, production build via `npm run build`; no Phase 1 deployment | Exercises the complete client locally without choosing or publishing to a provider. |
| Directory layout | `src/App.jsx`, `src/services/github.js`, existing CSS, and built-in `node:test` under `tests/` | Keeps the screen and service testable while preserving the existing single-screen React entry. |
| Username and identity | Stateless lookup input only; no separate PortFlow identity/account model, persistence, or identity abstraction | Assumption-delta checkpoint outcome is no-change, selected by the user. |
| Routing | None | One lookup screen requires no router or additional route. |

## Stack Touched in Phase 1

- [x] Existing React/Vite project scaffold; retain build and lint configuration and add the built-in Node test script.
- [ ] Routing — intentionally not applicable to this single-screen application.
- [ ] Database — intentionally absent; no database read or write.
- [x] UI — username form invokes real GitHub profile and repository GETs and renders returned data.
- [x] Local run/build proof — document and run `npm run dev` and `npm run build`; do not deploy to GitHub Pages in Phase 1.

## Out of Scope (Deferred to Later Slices)

- No database, separately hosted backend, server proxy, authentication, GitHub token, or write credential.
- No writes to a portfolio, profile README, or any other destination.
- No PortFlow identity/account model, identity abstraction, or persistence; lookup username remains transient.
- No router, additional route, or deployment-provider setup.
- No search, filtering, sorting, project selection/customization, export, premium dashboard, or synchronization.
- No per-repository `/languages` calls; display only the repository response's primary `language`.

## Subsequent Slice Plan

Later phases extend the existing client and public-data service without changing the decisions above:

- Phase 2: polished responsive repository browsing, search, filtering, and sorting.
- Phase 3: project selection, customization, persistence, preview, and export.
- Phase 4: design-preserving portfolio integration.
- Phase 5: managed GitHub profile README section.
- Phase 6: explicitly opted-in automation.
- Phase 7: project demo media and feasibility assessment.
- Phase 8: reusable setup documentation and public release.
