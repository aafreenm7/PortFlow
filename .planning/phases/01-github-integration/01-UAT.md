---
status: testing
phase: 01-github-integration
source: [01-VERIFICATION.md]
started: 2026-12-04T11:32:00Z
updated: 2026-12-04T11:32:00Z
---

## Current Test

number: 1
name: Live GitHub profile and initial repository lookup for aafreenm7
expected: |
  Start the dev server (`npm run dev`), open it in a browser, type `aafreenm7` without submitting (confirm 0 API requests), then click Search or press Enter. Real public profile data (avatar or initials, name, `@aafreenm7`, optional bio, `View profile on GitHub` link) and initial 12 repositories load from `api.github.com` with only unauthenticated GET requests and no Authorization header or `/languages` calls.
awaiting: user response

## Tests

### 1. Live GitHub profile and initial repository lookup for aafreenm7
expected: Real public profile and initial 12 repositories load for `aafreenm7` on explicit Search/Enter using unauthenticated `GET` requests only (no requests on typing, no `Authorization` header, no `/languages` calls).
result: [pending]

### 2. On-demand Load More pagination against live GitHub Link header
expected: When GitHub supplies a `Link: rel="next"` header, clicking `Load More` shows `Loading…`, disables the button, preserves scroll position, appends unique repos without duplicates, and hides the control after the final page.
result: [pending]

### 3. Actionable invalid-username error state in live browser
expected: Submitting a nonexistent username clears prior `aafreenm7` results, keeps the entered username in the input, and displays `GitHub couldn't find that username. Check the spelling and search again.` rather than an empty repository success state.
result: [pending]

### 4. Narrow 320px viewport and keyboard/focus accessibility check
expected: At `320px` width, long invalid usernames, long display names/bios, long repository metadata, and `Load More`/`Retry loading` labels wrap cleanly with no horizontal page overflow; keyboard Tab/Enter and visible `:focus-visible` rings work across all controls.
result: [pending]

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps
