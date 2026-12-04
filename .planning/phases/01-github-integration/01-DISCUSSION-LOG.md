# Phase 1: GitHub Integration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-04
**Phase:** 1-github-integration
**Areas discussed:** Username lookup flow, Repository pagination, Profile summary, Rate-limit recovery

---

## Username lookup flow

| Question | Option | Selected |
|---|---|---|
| How should a lookup begin? | Explicit Search button or Enter (recommended) | ✓ (accepted prompt with no value; default applied) |
| | Automatically after typing pauses | |
| What happens to current results after submitting a different username? | Clear old results immediately (recommended) | ✓ |
| | Keep old results labeled until new data loads | |
| | You decide | |
| Should the input retain the submitted username after a failed request? | Keep the username for edit/retry (recommended) | ✓ |
| | Clear the field on error | |
| | You decide | |
| How should a valid profile with no public repositories appear? | Show profile plus an empty state (recommended) | ✓ |
| | Show a no-results page | |
| | You decide | |

---

## Repository pagination

| Question | Option | Selected |
|---|---|---|
| How should developers access repositories beyond the first page? | Load More button (recommended) | ✓ |
| | Numbered pages | |
| | Infinite scroll | |
| Should fetched pages append or replace the current list? | Append next results (recommended) | ✓ |
| | Replace the visible page | |
| | You decide | |
| What should the initial repository order be? | Most recently updated first (recommended) | ✓ |
| | Alphabetical by repository name | |
| | GitHub's default order | |
| What should happen if a later page fails? | Keep existing results and show retry (recommended) | ✓ |
| | Clear the list and show the error | |
| | You decide | |
| Should the interface show loaded and total repository counts? | Show loaded/total counts (recommended) | |
| | Show only the Load More control | ✓ |
| | You decide | |
| How many repositories should the initial batch show? | 12 repositories (recommended) | ✓ |
| | 30 repositories | |
| | You decide | |
| Should appended pages preserve the same repository order? | Keep one consistent order across pages (recommended) | ✓ |
| | Use GitHub's page order | |
| | You decide | |
| What should happen to Load More after all repositories are loaded? | Hide the control (recommended) | ✓ |
| | Show “All repositories loaded” | |
| | Leave a disabled button | |
| Where should the page leave the developer after appending a batch? | Keep current scroll position (recommended) | ✓ |
| | Scroll to first new repository | |
| | You decide | |
| Where should the Load More control appear? | At the bottom only (recommended) | ✓ |
| | At top and bottom | |
| | You decide | |
| What feedback should Load More provide while a page loads? | Change button to “Loading…” and disable it (recommended) | ✓ |
| | Show a page-level loading screen | |
| | You decide | |
| When should later repository pages be requested? | Load pages only on request (recommended) | ✓ |
| | Fetch all pages during the initial lookup | |
| | You decide | |

---

## Profile summary

| Question | Option | Selected |
|---|---|---|
| Which public profile fields should Phase 1 include? | Core identity: avatar, name, username, bio (recommended) | ✓ |
| | Core identity plus location, company, website, followers, and repo count | |
| | You decide | |
| How should optional profile fields that GitHub omits appear? | Omit fields that are missing (recommended) | ✓ |
| | Show placeholders such as “No bio” | |
| | You decide | |
| What should appear if no avatar URL is available? | Initials placeholder (recommended) | ✓ |
| | No avatar area | |
| | You decide | |
| Should the profile summary link to GitHub? | Open the profile in a new tab (recommended) | ✓ |
| | Open it in the current tab | |
| | Show no profile link | |

---

## Rate-limit recovery

| Question | Option | Selected |
|---|---|---|
| What should a rate-limit message tell the developer? | Show reset time and when retry is available (recommended) | ✓ |
| | Show a brief rate-limit message | |
| | You decide | |
| Should the rate-limited request retry automatically or wait for the developer? | Require manual retry (recommended) | ✓ |
| | Retry automatically after reset | |
| | You decide | |
| When should retry become available if a reset time is provided? | Enable after GitHub's reset time (recommended) | ✓ |
| | Allow an immediate retry | |
| | You decide | |
| What should happen when no reliable reset time is available? | Show wait guidance and allow manual retry (recommended) | ✓ |
| | Use a fixed cooldown | |
| | You decide | |
| How should a known reset time be displayed? | Local time plus a relative countdown (recommended) | |
| | UTC timestamp only | ✓ |
| | Relative countdown only | |
| How should retry behave after a rate limit on an additional page? | Retry only the failed page (recommended) | ✓ |
| | Restart the full lookup | |
| | You decide | |
| Can the developer try another username while a rate-limit error is shown? | Allow it with a limit warning (recommended) | ✓ |
| | Disable all lookups until reset | |
| | You decide | |
| Should the rate-limit message include technical status detail? | Plain explanation plus status code (recommended) | ✓ |
| | Plain-language message only | |
| | Raw API error details | |

## the agent's Discretion

No “You decide” option was selected. Implementation details not covered by the user decisions remain with the researcher and planner.

## Deferred Ideas

No additional ideas were raised outside the Phase 1 scope. Later-phase features are recorded in the roadmap and requirements.
