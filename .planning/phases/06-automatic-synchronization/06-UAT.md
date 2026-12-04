---
status: testing
phase: 06-automatic-synchronization
source: [01-UAT.md, 02-UAT.md, 03-VERIFICATION.md, 04-VERIFICATION.md, 05-VERIFICATION.md, 06-VERIFICATION.md]
started: 2026-12-04T12:55:00Z
updated: 2026-12-04T12:55:00Z
---

# Consolidated Human Verification Checklist (Phases 1–6)

1. **Phases 1 & 2 Remaining Browser Checks (`01-UAT.md` Tests 2–4 & `02-UAT.md` Tests 1–4):** Verify live `Load More` pagination, invalid username error state, Overview `Preview with aafreenm7` zero-auto-fetch check, client-side filter/sort/topic-chip behavior, and `320px`/`768px`/`1280px` charcoal responsive wrapping.
2. **Phase 3 Persistence & Curation:** Select/deselect repositories on Dashboard, customize title/description/technologies/demo URL, reorder with Move Up/Down, verify preview matches order, refresh browser to verify `localStorage` persistence, and test JSON download.
3. **Phase 4 Portfolio Inspection & Migration Diff:** Inspect `aafreenm7/portfolio` in the Portfolio tab, confirm framework detection (`GitHub Pages (HTML / CSS / JS)` + `.proj` adapter), verify live website link (`https://aafreenm7.github.io/portfolio/`), and inspect generated `projects.json` diff & `portflow-loader.js` snippet without altering unrelated site files.
4. **Phase 5 Profile README Marker Safety:** Inspect `aafreenm7/aafreenm7` in the Profile README tab, confirm `missing` marker detection & safe opt-in insertion proposal, test Compact / Table / Featured layouts, test malformed marker blocking with pasted draft, and verify before/after diff preserves unrelated sections byte-for-byte.
5. **Phase 6 Live GitHub Actions Workflow & Secret Setup:** Push PortFlow changes, add `portflow.config.json` + fine-grained `PORTFLOW_SYNC_TOKEN` secret, run `workflow_dispatch` with `dry_run: true` first, then `dry_run: false` after confirming preview, and inspect live workflow run status in the Automation tab.

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0
