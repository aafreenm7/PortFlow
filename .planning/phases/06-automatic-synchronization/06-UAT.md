---
status: testing
phase: 06-automatic-synchronization
source: [01-UAT.md, 02-UAT.md, 03-VERIFICATION.md, 04-VERIFICATION.md, 05-VERIFICATION.md, 06-VERIFICATION.md]
started: 2026-12-04T12:55:00Z
updated: 2026-12-04T13:20:00Z
---

# Consolidated Human Verification Checklist (Redesigned Flow, Phases 1–6)

1. **Minimal Light Landing & Theme Check (`#FAFAF8` / `#FFFFFF` / `#222222` / `#4263EB`):** Open `http://localhost:5173/`, verify wordmark `portflow.`, heading `Your projects evolve. Your portfolio follows.`, `Get started`, `See how it works`, simple diagram (`GitHub projects → portflow. → Portfolio & GitHub profile`), separate sample demo link (`aafreenm7`), zero dark charcoal blocks, and clean wrapping at `320px`, `768px`, and `1280px`.
2. **6-Step Guided Onboarding Walkthrough:** Step through `1. GitHub` -> `2. Destinations` (inspect `aafreenm7/portfolio` & optional `aafreenm7/aafreenm7` README check) -> `3. Projects` (search/filter/sort, select, click Customize, edit description/destinations, reorder Up/Down) -> `4. Preview` (verify existing preservation, added/updated/removal confirmation, Before/After README, and collapsed Advanced JSON) -> `5. Publish` (verify 5-stage honest status ledger never claims GitHub is updated from `localStorage` alone) -> `6. Automation` -> **Finish setup**.
3. **3-Tab Returning User Dashboard (`Projects`, `Connections`, `Settings`):** Refresh the browser, verify returning directly to the 3-tab Dashboard (`Projects`, `Connections`, `Settings`) with persisted configuration, unpublished-change notice, destination verification, real Actions run lookup, and all technical files tucked inside `Advanced settings`.
4. **Live Destination Write & GitHub Actions Verification:** Commit & push PortFlow updates, configure `portflow.config.json` + fine-grained `PORTFLOW_SYNC_TOKEN` secret + `PORTFLOW_SYNC_ENABLED=true`, run `workflow_dispatch` (`dry_run: true`, then `dry_run: false`), and verify `projects.json`, `README.md`, and live portfolio updates.

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0
blocked: 0
