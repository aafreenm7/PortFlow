---
phase: "01"
slug: "github-integration"
status: partial
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-04"
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Node built-in `node:test` |
| **Config file** | None (`"test": "node --test"` in `package.json`) |
| **Quick run command** | `node --test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~0.15 seconds |

Phase 1 remains a browser-only React/Vite client. No database, backend, authentication, or new test dependency is needed.

---

## Sampling Rate

- **After every task commit:** Run `node --test` and `npm run lint`
- **After every plan wave:** Run `npm test`, `npm run lint`, and `npm run build`
- **Before `/gsd-verify-work`:** Full suite must be green (`19/19` passing)
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | GHUB-01, GHUB-03, GHUB-05 | T-01-01, T-01-02, T-01-03, T-01-SC | Unauthenticated `GET` with `credentials: 'omit'`, safe HTTPS links, primary language only, no `/languages` | Unit + build + lint | `npm test && npm run lint && npm run build` | ✅ `tests/github.test.js` | ✅ green |
| 01-01-02 | 01 | 1 | GHUB-01, GHUB-04 | T-01-01, T-01-02 | Distinct `404`, `403`/`429` UTC reset, network/timeout, and repo-only error states; profile preserved on repo failure | Unit + lint | `npm test && npm run lint` | ✅ `tests/github.test.js` | ✅ green |
| 01-02-01 | 02 | 2 | GHUB-02, GHUB-04 | T-01-04, T-01-05 | `Link: rel="next"` origin validated to `api.github.com`; first-seen ID deduplication; failed-page-only retry | Unit + lint | `npm test && npm run lint` | ✅ `tests/github.test.js` | ✅ green |
| 01-02-02 | 02 | 2 | GHUB-03, GHUB-05 | T-01-05, T-01-06, T-01-SC | Charcoal UI-SPEC copy/CSS contract, no `dangerouslySetInnerHTML`, no secrets/`Authorization`/non-GET/`/languages`/`/contents` in `src/` or `dist/` | Unit + bundle scan + build + lint | `npm run build && npm test && npm run lint` | ✅ `tests/github.test.js` | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] Add focused `node:test` fixtures for profile mapping, status classification, Link parsing, ID deduplication, primary-language metadata, and failed-page retry (`tests/github.test.js`).
- [x] Add an `npm test` script without adding a test package (`package.json`).
- [x] Include a source/bundle check for credentials and non-GET requests in the plan's verification tasks (`tests/github.test.js`).

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live lookup returns actual public GitHub data | GHUB-01, GHUB-02 | The test must confirm real external data rather than fixtures | Run `npm run dev`, look up `aafreenm7`, and confirm profile and repository results are returned by GitHub (`01-UAT.md`). |
| Narrow 320px layout and live network/bundle boundary | GHUB-05 | Verify rendered 320px wrapping and live browser requests | Inspect Network tab (public GETs only, no token/Authorization) and test 320px width (`01-UAT.md`). |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 10s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automated-verified (manual UAT pending in `01-UAT.md`)
