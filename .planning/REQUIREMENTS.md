# Requirements: PortFlow

**Defined:** 2026-12-04
**Core Value:** When a developer creates an eligible GitHub project, PortFlow keeps their existing portfolio and GitHub profile README current without repetitive manual edits.

## v1 Requirements

The initial release follows the eight stages supplied in the project brief. Initialization creates the plan only; implementation proceeds one phase at a time.

### GitHub Integration

- [x] **GHUB-01**: Developer can look up a GitHub profile using any valid GitHub username and see real profile information from the GitHub REST API.
- [x] **GHUB-02**: Developer can browse all public repositories for a username, including results across API pages without duplicate or missing entries.
- [x] **GHUB-03**: Each repository exposes its name, description, languages, topics, GitHub URL, and live demo URL when GitHub provides them.
- [x] **GHUB-04**: Developer receives a clear, actionable error for an invalid username, network failure, or GitHub API limit/error response.
- [x] **GHUB-05**: Public repository browsing works without placing a GitHub access token in frontend code.

### Frontend

- [x] **UI-01**: Landing page explains that PortFlow synchronizes existing portfolios and GitHub profile READMEs rather than building portfolio websites.
- [x] **UI-02**: Developer dashboard displays repository cards and supports searching, filtering, and sorting the fetched repositories.
- [x] **UI-03**: Landing page and dashboard remain usable across mobile, tablet, and desktop sizes and use the specified charcoal, restrained-border, clear-typography visual direction.

### Project Management

- [x] **PM-01**: Developer can select and deselect repositories for a project listing.
- [x] **PM-02**: Developer can customize each selected project's title, description, and technologies.
- [x] **PM-03**: Developer can reorder selected projects and preview the resulting listing before export or synchronization.
- [x] **PM-04**: Selected repositories, customizations, and order persist across browser refresh using localStorage.
- [x] **PM-05**: Developer can export the current project configuration as valid JSON.

### Portfolio Integration

- [x] **PORT-01**: PortFlow generates structured project data from the selected and customized repository list.
- [x] **PORT-02**: Developer can use a customizable integration template to fit generated project data into an existing portfolio.
- [x] **PORT-03**: Portfolio integration preserves the existing site's design and unrelated content.

### GitHub Profile Integration

- [x] **README-01**: Developer can generate project listings inside a designated projects section of a GitHub profile README.
- [x] **README-02**: Updating the designated README section preserves all content outside it and produces no changes when generated content is already current.

### Automatic Synchronization

- [x] **SYNC-01**: Developer can configure a GitHub topic such as `portfolio` to identify repositories eligible for automatic inclusion.
- [x] **SYNC-02**: Developer can manually include or exclude individual repositories from synchronization.
- [x] **SYNC-03**: After explicitly opting in and completing setup, eligible projects can be synchronized to both the configured portfolio and GitHub profile README.
- [x] **SYNC-04**: Python and GitHub Actions detect newly created eligible repositories and run the configured synchronization.
- [x] **SYNC-05**: A repeated synchronization with no destination changes does not create an unnecessary commit.
- [x] **SYNC-06**: Synchronization credentials remain outside frontend code and use the least access required by the configured automation.

### Demo Media

- [ ] **DEMO-01**: Developer can associate a demo video, GIF, or thumbnail with a project.
- [ ] **DEMO-02**: Generated portfolio project data and supported portfolio templates can display the project's demo media.
- [ ] **DEMO-03**: Before adopting automated browser recording or BRAG compatibility, PortFlow documents a feasibility assessment and its recommendation.

### Public Release

- [ ] **REL-01**: A developer other than the initial test account can follow documented setup instructions to configure PortFlow for their own GitHub account and existing destinations.
- [ ] **REL-02**: Public documentation explains supported portfolio templates, the designated README section, synchronization setup, and required credentials/permissions.
- [ ] **REL-03**: Release verification covers the documented setup and the core data retrieval, project configuration, and synchronization behaviors.
- [ ] **REL-04**: The public release includes an open-source license and a clear statement of the free technology/setup requirements.

## v2 Requirements

Deferred pending feasibility findings and explicit scope approval.

### Demo Automation

- **DEMO-04**: PortFlow automatically records browser demos using Playwright and FFmpeg.
- **DEMO-05**: PortFlow integrates with BRAG once the intended compatibility target and value are defined.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Building or hosting a new portfolio website | PortFlow integrates with sites developers already own. |
| Paid APIs, a separate hosted backend, or an unnecessary database | These add cost and infrastructure beyond the stated constraints. |
| Exposing write credentials in the frontend | Browser code is not a trusted place for GitHub write tokens. |
| Writing to a portfolio or GitHub profile before the owner explicitly opts in | These are user-owned destinations; synchronization must be configured and approved first. |
| Replacing an entire README or portfolio to update project data | Only designated project content may be changed; all unrelated content and design must be preserved. |
| Shipping automated demo recording or BRAG integration without feasibility review | The brief asks to explore these options, not to commit to adopting them. |

## Acceptance Criteria

These criteria apply to verification of the mapped phases. External destination writes must not be used for testing unless the owner explicitly approves them.

### Phase 1 — GitHub Integration

- A live lookup of `aafreenm7` displays its actual public profile and repository data from GitHub, not application mock data.
- Repository pagination returns the complete available list without duplicates, and repository cards expose the requested metadata when present.
- Invalid usernames, network failures, and API-limit responses produce clear errors rather than empty success-shaped results.
- The browser makes no authenticated write request and contains no GitHub access token.

### Phase 2 — Frontend

- The landing page clearly communicates the synchronization purpose and directs developers into the dashboard.
- Repository cards can be searched, filtered, and sorted, and the same workflows remain usable on narrow and wide viewports.
- The visual system follows the requested charcoal palette, typography, restrained borders, and subtle motion without obscuring usability.

### Phase 3 — Project Management

- Selection, deselection, edits, order, and preview reflect the same project configuration.
- Refreshing the browser restores the saved configuration, and export produces parseable JSON containing the selected project state.

### Phase 4 — Portfolio Integration

- A configured template generates structured project data that fits an existing portfolio integration.
- Preview or fixture-based verification demonstrates that unrelated portfolio content and its original visual structure remain unchanged.

### Phase 5 — GitHub Profile Integration

- Only content between the designated project-section boundaries is updated.
- Content before and after the section remains byte-for-byte unchanged, and running the generator twice with the same input produces no second change.

### Phase 6 — Automatic Synchronization

- A repository tagged with the configured topic is eligible for synchronization; manual inclusion and exclusion behavior is documented and tested.
- Setup requires explicit opt-in before destination writes, and credentials are available only to trusted automation with least-required permissions.
- Both configured destinations can be synchronized, and an unchanged second run makes no commit.

### Phase 7 — Demo Videos

- Project data can represent a video, GIF, or thumbnail and supported templates display a preview.
- The phase records a source-backed recommendation on Playwright/FFmpeg recording and BRAG compatibility; implementation beyond media support requires a separate approval.

### Phase 8 — Public Release

- A developer can follow the guide from a clean setup through a read-only GitHub data check and destination configuration without requiring paid services or a separately hosted backend.
- Release checks cover the core flows, credential boundaries, content-preservation behavior, and no-op synchronization; an open-source license is present.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| GHUB-01 | Phase 1 - GitHub Integration | Complete |
| GHUB-02 | Phase 1 - GitHub Integration | Complete |
| GHUB-03 | Phase 1 - GitHub Integration | Complete |
| GHUB-04 | Phase 1 - GitHub Integration | Complete |
| GHUB-05 | Phase 1 - GitHub Integration | Complete |
| UI-01 | Phase 2 - Premium Frontend | Complete |
| UI-02 | Phase 2 - Premium Frontend | Complete |
| UI-03 | Phase 2 - Premium Frontend | Complete |
| PM-01 | Phase 3 - Project Management | Complete |
| PM-02 | Phase 3 - Project Management | Complete |
| PM-03 | Phase 3 - Project Management | Complete |
| PM-04 | Phase 3 - Project Management | Complete |
| PM-05 | Phase 3 - Project Management | Complete |
| PORT-01 | Phase 4 - Portfolio Integration | Complete |
| PORT-02 | Phase 4 - Portfolio Integration | Complete |
| PORT-03 | Phase 4 - Portfolio Integration | Complete |
| README-01 | Phase 5 - GitHub Profile Integration | Complete |
| README-02 | Phase 5 - GitHub Profile Integration | Complete |
| SYNC-01 | Phase 6 - Automatic Synchronization | Complete |
| SYNC-02 | Phase 6 - Automatic Synchronization | Complete |
| SYNC-03 | Phase 6 - Automatic Synchronization | Complete |
| SYNC-04 | Phase 6 - Automatic Synchronization | Complete |
| SYNC-05 | Phase 6 - Automatic Synchronization | Complete |
| SYNC-06 | Phase 6 - Automatic Synchronization | Complete |
| DEMO-01 | Phase 7 - Demo Videos | Pending |
| DEMO-02 | Phase 7 - Demo Videos | Pending |
| DEMO-03 | Phase 7 - Demo Videos | Pending |
| REL-01 | Phase 8 - Public Release | Pending |
| REL-02 | Phase 8 - Public Release | Pending |
| REL-03 | Phase 8 - Public Release | Pending |
| REL-04 | Phase 8 - Public Release | Pending |

**Coverage:**
- v1 requirements: 31 total
- Mapped to phases: 31
- Unmapped: 0

---
*Requirements defined: 2026-12-04*
*Last updated: 2026-12-04 after research-backed requirements definition*
