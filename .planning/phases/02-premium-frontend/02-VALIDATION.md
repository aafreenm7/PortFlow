---
phase: "02"
slug: "premium-frontend"
status: draft
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-04"
---

# Phase 02 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Node built-in `node:test` (`"test": "node --test"`) |
| **Config file** | None (`package.json` already defines `npm test`) |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm run build && npm test && npm run lint` |
| **Estimated runtime** | ~1 second |

---

## Sampling Rate

- **After every task commit:** Run `npm test` and `npm run lint`
- **After every plan wave:** Run `npm run build`, `npm test`, and `npm run lint`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | UI-01, UI-02 | T-02-01, T-02-SC | `normalizeRepo` extracts `updatedAt`/`stargazersCount` safely; pure `filterAndSortRepos` makes zero network calls | Unit + lint | `npm test && npm run lint` | ✅ `tests/github.test.js` / `tests/repoFilters.test.js` | ✅ green |
| 02-01-02 | 01 | 1 | UI-01, UI-02 | T-02-01, T-02-02 | Overview copy explains sync (not website builder); Dashboard toolbar filters/sorts client-side without mutating loaded repo order | Unit + build + lint | `npm run build && npm test && npm run lint` | ✅ `tests/repoFilters.test.js` | ✅ green |
| 02-02-01 | 02 | 2 | UI-03 | T-02-03 | Charcoal palette, 4-size typography, 44px controls, `aria-current`/`aria-pressed`, `:focus-visible`, and `320px` wrapping rules verified | Unit + CSS contract + lint | `npm test && npm run lint` | ✅ `tests/github.test.js` | ✅ green |
| 02-02-02 | 02 | 2 | UI-01, UI-02, UI-03 | T-02-03, T-02-04, T-02-SC | Full `src/` + `dist/` security scan (no tokens, no `Authorization`, no non-GET, no `/languages`, no `dangerouslySetInnerHTML`, no Phase 3+ leakage) | Build + unit + bundle scan + lint | `npm run build && npm test && npm run lint` | ✅ `tests/github.test.js` | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure (`"test": "node --test"` in `package.json` and `tests/github.test.js`) covers Phase 2 execution; `02-01` adds `tests/repoFilters.test.js`.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Overview & Dashboard visual hierarchy and 320px/768px/1120px layout | UI-01, UI-03 | Rendered viewport overflow and visual clarity require browser inspection | Start `npm run dev`, inspect `Overview` and `Dashboard` at `320px`, `768px`, and `1280px`; test `Preview with aafreenm7`, search, language/demo/topic filters, sort modes, `Clear filters`, and `Load More`. |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 10s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** ready-for-execution
