# Roadmap: PortFlow

## Overview

PortFlow progresses from live public GitHub discovery through a premium responsive preview and reusable project configuration, then adds structured portfolio integration and a managed GitHub profile README section. It only enables destination writes after explicit owner approval, with least-privilege automation, content-preservation safeguards, and no-op synchronization before release documentation and verification.

## Phases

- [x] **Phase 1: GitHub Integration** - Establish live, read-only public GitHub discovery. (completed 2026-12-04)
- [ ] **Phase 2: Premium Frontend** - Deliver a polished, responsive repository experience.
- [ ] **Phase 3: Project Management** - Build selection, customization, persistence, preview, and export.
- [ ] **Phase 4: Portfolio Integration** - Generate design-preserving data for existing portfolios.
- [ ] **Phase 5: GitHub Profile Integration** - Update only a managed section of a profile README.
- [ ] **Phase 6: Automatic Synchronization** - Synchronize eligible repositories through opt-in automation.
- [ ] **Phase 7: Demo Videos** - Support project demo media and assess automation feasibility.
- [ ] **Phase 8: Public Release** - Package setup guidance and verify a reusable public release.

## Phase Details

### Phase 1: GitHub Integration

**Goal**: Developers can discover complete public GitHub profile and repository data without any destination writes.
**Mode**: mvp
**Depends on**: Nothing
**Requirements**: GHUB-01, GHUB-02, GHUB-03, GHUB-04, GHUB-05
**Success Criteria** (what must be TRUE):

  1. Looking up `aafreenm7` or another valid public username shows real profile and repository data returned by GitHub.
  2. Paginated repositories include complete available results without duplicates, with name, description, languages, topics, GitHub URL, and available demo URL.
  3. Invalid usernames, network failures, API limits, and API errors produce clear, actionable states.
  4. The browser performs no authenticated write request and contains no GitHub access token.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Trace explicit username search and actionable initial/error states (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02-PLAN.md — Add on-demand Link pagination, responsive UI-SPEC states, and security checks (Wave 2)

**UI hint**: yes

### Phase 2: Premium Frontend

**Goal**: Developers can browse, search, filter, and sort real repositories through a premium responsive interface.
**Mode**: mvp
**Depends on**: Phase 1
**Requirements**: UI-01, UI-02, UI-03
**Success Criteria** (what must be TRUE):

  1. The landing page clearly explains that PortFlow synchronizes existing portfolios and GitHub profile READMEs rather than building portfolio websites.
  2. Developers can search, filter, and sort repository cards in the dashboard.
  3. The landing page and dashboard remain usable on mobile, tablet, and desktop with the charcoal, restrained-border, clear-typography visual direction.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 02-01-PLAN.md — Two-view Overview/Dashboard shell and client-side search/filter/sort pipeline (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — Responsive charcoal UI-SPEC polish, accessibility, and security checks (Wave 2)

**UI hint**: yes

### Phase 3: Project Management

**Goal**: Developers can build and retain a customized project listing configuration.
**Mode**: mvp
**Depends on**: Phase 2
**Requirements**: PM-01, PM-02, PM-03, PM-04, PM-05
**Success Criteria** (what must be TRUE):

  1. Developers can select and deselect repositories and customize each selected project's title, description, and technologies.
  2. Reordering and previewing show the same ordered project configuration.
  3. Refreshing the browser restores the saved selection, overrides, and order.
  4. Export produces valid JSON containing the current selected project state.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 03-01-PLAN.md — Canonical project schema and localStorage curation store (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02-PLAN.md — Projects workspace, Dashboard selection controls, and JSON export (Wave 2)

**UI hint**: yes

### Phase 4: Portfolio Integration

**Goal**: Developers can fit generated project data into an existing portfolio without replacing its design or unrelated content.
**Mode**: mvp
**Depends on**: Phase 3
**Requirements**: PORT-01, PORT-02, PORT-03
**Success Criteria** (what must be TRUE):

  1. Generated project data reflects the selected, customized, and ordered project configuration.
  2. Developers can apply a documented, customizable integration template to an existing portfolio.
  3. Fixture or preview verification shows that unrelated portfolio content and the original visual structure remain unchanged.
  4. External portfolio writes require explicit approval and no write occurs during read-only or dry-run use.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 04-01-PLAN.md — Schema, design-preserving framework adapters, and read-only repo inspector (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04-02-PLAN.md — Portfolio workspace UI, manual/connected opt-in preview, and security scan (Wave 2)

**UI hint**: yes

### Phase 5: GitHub Profile Integration

**Goal**: Developers can safely render project listings within a designated GitHub profile README section.
**Mode**: mvp
**Depends on**: Phase 4
**Requirements**: README-01, README-02
**Success Criteria** (what must be TRUE):

  1. Generated listings appear only between designated profile README project markers.
  2. Content before and after the managed section remains unchanged.
  3. Applying identical generated content a second time produces no change.
  4. Malformed or ambiguous markers fail safely and do not trigger a README rewrite.
  5. Before any README write, the developer sees a pre-write preview or diff and explicitly approves it.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 05-01-PLAN.md — Marker safety engine, GFM layout generators, and unit tests (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 05-02-PLAN.md — Profile README workspace UI, preview/diff, and security scan (Wave 2)

### Phase 6: Automatic Synchronization

**Goal**: Eligible repositories can be synchronized to configured destinations through explicit, least-privilege automation.
**Mode**: mvp
**Depends on**: Phase 4, Phase 5
**Requirements**: SYNC-01, SYNC-02, SYNC-03, SYNC-04, SYNC-05, SYNC-06
**Success Criteria** (what must be TRUE):

  1. Topic eligibility plus manual include and exclude rules determine the synchronization set consistently.
  2. Synchronization writes occur only after explicit opt-in and setup approval.
  3. Python and GitHub Actions detect eligible new repositories and run the configured synchronization.
  4. Credentials remain outside frontend code and automation has only the permissions required for configured writes.
  5. Repeated synchronization with unchanged destinations creates no commit or unnecessary destination change.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 06-01-PLAN.md — Python stdlib sync engine, eligibility/idempotence logic, schemas, workflow, and unittest suite (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 06-02-PLAN.md — Automation workspace UI, config/workflow generators, docs, and end-to-end verification (Wave 2)

### Phase 7: Demo Videos

**Goal**: Developers can associate and present optional demo media, with unsupported automation left explicitly uncommitted.
**Mode**: mvp
**Depends on**: Phase 3, Phase 4
**Requirements**: DEMO-01, DEMO-02, DEMO-03
**Success Criteria** (what must be TRUE):

  1. A project can represent a demo video, GIF, or thumbnail.
  2. Supported portfolio templates can render the associated demo media in previews and generated data.
  3. The phase includes a source-backed Playwright/FFmpeg recording and BRAG compatibility feasibility assessment with a clear recommendation.

**Plans**: TBD
**UI hint**: yes

### Phase 8: Public Release

**Goal**: A developer can configure PortFlow for their own account and existing destinations from documented, tested release instructions.
**Mode**: mvp
**Depends on**: Phase 6, Phase 7
**Requirements**: REL-01, REL-02, REL-03, REL-04
**Success Criteria** (what must be TRUE):

  1. A developer other than the initial test account can complete setup from a clean environment and verify public GitHub data.
  2. Documentation explains supported portfolio templates, README markers, synchronization setup, credentials, and permissions.
  3. Release verification covers retrieval, project configuration, content preservation, explicit opt-in writes, and no-op synchronization.
  4. The release includes an open-source license and states the free technology and setup requirements.

**Plans**: TBD

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. GitHub Integration | 2/2 | Human verification needed | - |
| 2. Premium Frontend | 2/2 | Human verification needed | - |
| 3. Project Management | 2/2 | Human verification needed | - |
| 4. Portfolio Integration | 2/2 | Human verification needed | - |
| 5. GitHub Profile Integration | 2/2 | Human verification needed | - |
| 6. Automatic Synchronization | 2/2 | Human verification needed | - |
| 7. Demo Videos | 0/0 | Not started | - |
| 8. Public Release | 0/0 | Not started | - |
