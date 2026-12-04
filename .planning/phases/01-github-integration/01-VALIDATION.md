---
phase: "01"
slug: "github-integration"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-04"
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Node built-in `node:test` (add focused tests in Wave 0) |
| **Config file** | None; add an `npm test` script to `package.json` |
| **Quick run command** | `node --test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~5 seconds |

Phase 1 remains a browser-only React/Vite client. No database, backend, authentication, or new test dependency is needed.

---

## Sampling Rate

- **After every task commit:** Run `node --test` and `npm run lint`
- **After every plan wave:** Run `npm test`, `npm run lint`, and `npm run build`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| Pending plan assignment | TBD | TBD | GHUB-01 | TBD | No authorization header; only public profile data is rendered | Unit + live browser smoke | `node --test` with mocked fetch | ❌ Wave 0 | ⬜ pending |
| Pending plan assignment | TBD | TBD | GHUB-02 | TBD | Later-page failure preserves prior data and retries only that page | Unit + browser smoke | `node --test` with multi-page fixtures | ❌ Wave 0 | ⬜ pending |
| Pending plan assignment | TBD | TBD | GHUB-03 | TBD | Render primary language only; no per-repository language calls | Unit + browser smoke | `node --test` with repository fixtures | ❌ Wave 0 | ⬜ pending |
| Pending plan assignment | TBD | TBD | GHUB-04 | TBD | Distinguish invalid user, rate limit, HTTP, timeout, and network errors | Unit + user-state check | `node --test` with mocked status/header/network cases | ❌ Wave 0 | ⬜ pending |
| Pending plan assignment | TBD | TBD | GHUB-05 | TBD | No token, Authorization header, or write request in source or bundle | Source review + build artifact scan | `npm run build` | ❌ Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Add focused `node:test` fixtures for profile mapping, status classification, Link parsing, ID deduplication, primary-language metadata, and failed-page retry.
- [ ] Add an `npm test` script without adding a test package.
- [ ] Include a source/bundle check for credentials and non-GET requests in the plan's verification tasks.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live lookup returns actual public GitHub data | GHUB-01, GHUB-02 | The test must confirm real external data rather than fixtures | Run the built app, look up `aafreenm7`, and confirm profile and repository results are returned by GitHub. |
| Browser contains no GitHub write credential or destination write | GHUB-05 | Verify the shipped browser path and request behavior | Inspect the client source and production bundle; confirm requests are public GETs with no token or Authorization header. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
