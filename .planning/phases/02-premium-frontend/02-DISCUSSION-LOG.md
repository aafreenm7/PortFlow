# Phase 2: Premium Frontend - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-04
**Phase:** 2-Premium Frontend
**Areas discussed:** Landing-to-dashboard entry & navigation, Search, filter, and sort scope

---

## Landing-to-dashboard entry & navigation

### Question 1: Landing & Dashboard structure
| Option | Description | Selected |
|--------|-------------|----------|
| Two focused views with header toggle | Dedicated Landing overview that transitions into the Dashboard workspace on CTA click (no extra router library needed) | ✓ |
| Single progressive page | Landing section stays at the top above the GitHub lookup and repository dashboard | |
| Auto-collapse landing after lookup | Show landing hero initially, then collapse it to a compact bar once a GitHub profile is loaded | |

**User's choice:** Two focused views with header toggle
**Notes:** Preserves Phase 1's dependency-free single-bundle setup without adding a router package.

### Question 2: Session state across view switches
| Option | Description | Selected |
|--------|-------------|----------|
| Preserve loaded GitHub session in memory across view switches | Switching back to Landing and returning to Dashboard keeps the current profile and fetched repos intact | ✓ |
| Reset Dashboard on return to Landing | Returning to Landing clears the current lookup so Dashboard opens fresh each time | |
| You decide | Choose the cleanest behavior for Phase 2 | |

**User's choice:** Preserve loaded GitHub session in memory across view switches

### Question 3: Landing CTA flow into Dashboard
| Option | Description | Selected |
|--------|-------------|----------|
| Primary CTA opens Dashboard + optional quick sample trigger for `aafreenm7` | Open Dashboard directly, or click a secondary button to preview with `aafreenm7` (explicit click only) | ✓ |
| Single primary CTA ("Open Dashboard") only | Navigates to the Dashboard view with an empty username input ready for manual Search | |
| Embedded username form on Landing | Submitting a username directly on Landing transitions to Dashboard and starts the lookup | |

**User's choice:** Primary CTA opens Dashboard + optional quick sample trigger for `aafreenm7`

### Question 4: Top navigation bar contents
| Option | Description | Selected |
|--------|-------------|----------|
| Minimal brand + 2-tab switch (Overview / Dashboard) | Clean charcoal header with PortFlow wordmark and the two Phase 2 views only | ✓ |
| Wordmark + single action button | Even simpler single toggle button in the top bar | |
| You decide | Keep navigation minimal and consistent with Phase 2 scope | |

**User's choice:** Minimal brand + 2-tab switch (Overview / Dashboard)

---

## Search, filter, and sort scope

### Question 1: Search matching fields
| Option | Description | Selected |
|--------|-------------|----------|
| Match `name`, `description`, `topics`, and primary `language` | Case-insensitive substring search across all four fields on loaded cards | ✓ |
| Match repository `name` and `description` only | Narrower keyword match excluding topics and language tags | |
| Match repository `name` only | Strict title filter only | |

**User's choice:** Match `name`, `description`, `topics`, and primary `language`

### Question 2: Filter controls in Dashboard toolbar
| Option | Description | Selected |
|--------|-------------|----------|
| Language dropdown + "Has live demo" toggle + optional topic chip click | Derived dynamically from currently loaded repos, with a clear-filters action | ✓ |
| Language dropdown only | Single filter control by primary repository language | |
| Language + Topic dropdowns | Two dropdown filters without a live-demo toggle | |

**User's choice:** Language dropdown + "Has live demo" toggle + optional topic chip click

### Question 3: Sort options
| Option | Description | Selected |
|--------|-------------|----------|
| Recently updated (default), Name (A–Z), and Most stars | Extends `normalizeRepo` with `updated_at` and `stargazers_count` from the same GitHub payload (zero extra requests) | ✓ |
| Recently updated (default) and Name (A–Z / Z–A) only | Keeps Phase 1 repository fields unchanged without adding star counts | |
| You decide | Pick practical sort options from the existing GitHub repository payload | |

**User's choice:** Recently updated (default), Name (A–Z), and Most stars

### Question 4: Interaction with Phase 1 on-demand Load More pagination
| Option | Description | Selected |
|--------|-------------|----------|
| Client-side over loaded repositories only + keep Load More visible when more pages exist | Never triggers API calls on search/filter/sort; shows a subtle note when more pages are still unloaded | ✓ |
| Auto-fetch remaining pages when searching/filtering | Automatically pages through GitHub API when user types a search query (risks rate limits) | |
| Hide Load More while filters are active | Only allow loading more pages when filters are cleared | |

**User's choice:** Client-side over loaded repositories only + keep Load More visible when more pages exist

---

## Claude's Discretion

- Landing content & visual hierarchy (explaining portfolio/README synchronization within the charcoal UI direction)
- Dashboard card metadata & empty-filter states (display of `updatedAt`/`stargazersCount` and reset-filters UX)

## Deferred Ideas

- Phase 3+ project selection, customization, reordering, persistence, JSON export, portfolio/README integration, and automated sync remain in their respective phases.
