# Phase 6: Automatic Synchronization - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver reusable, free, idempotent GitHub Actions and Python synchronization (`SYNC-01` through `SYNC-06`): deterministic repository eligibility rules (`portfolio` inclusion topic, custom topic, explicit includes, explicit exclusions taking precedence, fork/archived/private exclusion defaults), standalone standard-library Python sync script (`scripts/sync_projects.py`), reusable config schema (`schemas/config.schema.json`, `portflow.config.example.json`), least-privilege GitHub Actions workflow (`.github/workflows/portflow-sync.yml` + generator), Automation UI workspace with real workflow-run status check & client-side rule simulation without fake logs, and full end-to-end fixture verification.
</domain>

<decisions>
## Implementation Decisions

- **D-01:** Implement deterministic project eligibility rules shared across JS rule preview (`src/services/automationService.js`) and Python CLI (`scripts/sync_projects.py`) where explicit `excludedRepos` always take highest precedence, safety flags exclude private/fork/archived repos by default, explicit `includedRepos` override missing topic tags, and `inclusionTopic` (default `portfolio`) admits tagged repos.
- **D-02:** Build `scripts/sync_projects.py` using Python 3.11+ standard library only so automated GitHub Actions runs require zero paid infrastructure, zero local always-on machine, and zero third-party runtime dependencies, supporting `--dry-run`, `--apply`, PR mode / direct commit mode, secret redaction in logs, partial-scan abort protection, and optimistic `sha` conflict detection.
- **D-03:** Enforce strict idempotency across `projects.json` updates and `PORTFLOW:START`/`PORTFLOW:END` README patches: match projects by stable repository `id` to handle renames without duplicates, preserve manual overrides and unrelated content, omit volatile run timestamps from output artifacts, and skip writes/commits when destination content is byte-identical.
- **D-04:** Add an **Automation** workspace tab (`src/components/AutomationWorkspace.jsx`) cleanly separated from live workflow logs (fetching real public Actions runs read-only from `api.github.com` rather than showing fake sync success), allowing developers to configure rules/schedule, run client-side dry-run simulations over loaded repos, and export `portflow.config.json` + `.github/workflows/portflow-sync.yml` alongside clear token/permission documentation (`docs/`).
</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` — Phase 6 goals & success criteria (`SYNC-01`–`SYNC-06`).
- `.planning/REQUIREMENTS.md` — Topic/include/exclude eligibility, opt-in writes, Python + Actions automation, idempotent no-op, credential boundaries.
- `schemas/projects.schema.json` — Canonical project JSON schema v1.0.0.
</canonical_refs>
