# Free GitHub Actions Synchronization Setup

PortFlow synchronization runs via Python 3.11+ standard library (`scripts/sync_projects.py`) and GitHub Actions (`.github/workflows/portflow-sync.yml`) with **zero paid servers, databases, or AI subscriptions**.

## 1. Repository Files

1. Export `portflow.config.json` from the PortFlow **Automation** tab (or start from `portflow.config.example.json`).
2. Ensure `scripts/sync_projects.py` and `.github/workflows/portflow-sync.yml` exist in the repository running the workflow.

## 2. Permissions & Secrets (Why Each Permission Is Needed)

- **Default `GITHUB_TOKEN`**: Scoped ONLY to the repository running the GitHub Action. It cannot write to separate repositories (`username/portfolio` or `username/username`).
- **Cross-repository writes (`PORTFLOW_SYNC_TOKEN`)**: Create a **fine-grained GitHub Personal Access Token** scoped strictly to:
  - Repository selection: **Only select repositories** (`username/portfolio` and `username/username`)
  - Repository permissions: `Contents: Read and write` (to update `projects.json` and `README.md`) and `Pull requests: Read and write` (if `preferPullRequest: true` is enabled)
  - Store it in Repository Settings → Secrets and variables → Actions → `PORTFLOW_SYNC_TOKEN`.
- **Enable Scheduled Runs**: Set Repository Variable `PORTFLOW_SYNC_ENABLED=true` once you are ready for automatic runs.

## 3. Schedule Behavior & Usage Limits

- The default cron (`0 */6 * * *`) runs roughly every 6 hours on a best-effort GitHub Actions queue. New repositories tagged `portfolio` are discovered on the next scheduled run or immediately via **Actions → PortFlow Project Synchronization → Run workflow**.
- Public repositories on GitHub receive standard free GitHub Actions minutes; private repositories follow GitHub's free monthly quota limits.

## 4. Eligibility Precedence Rules

1. `excludedRepos` (highest priority — always excludes even if tagged `portfolio` or in `includedRepos`)
2. Safety exclusions (`excludePrivate`, `excludeForks`, `excludeArchived` — all `true` by default)
3. `includedRepos` (explicit manual inclusion)
4. `inclusionTopic` (default `portfolio`)
