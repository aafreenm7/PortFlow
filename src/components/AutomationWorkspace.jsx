import { useState } from 'react'
import {
  buildPortFlowConfigDocument,
  buildPortFlowWorkflowYaml,
  fetchWorkflowRuns,
  simulateAutomationEligibility,
} from '../services/automationService.js'

const SCHEDULE_OPTIONS = [
  { label: 'Every 6 hours (0 */6 * * *)', value: '0 */6 * * *' },
  { label: 'Every 12 hours (0 */12 * * *)', value: '0 */12 * * *' },
  { label: 'Daily at 00:00 UTC (0 0 * * *)', value: '0 0 * * *' },
]

function parseCsvList(rawText) {
  return String(rawText ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function AutomationWorkspace({
  integrationConfig,
  onChangeAutomation,
  loadedRepos,
  sourceUsername,
  onOpenPortfolio,
  onOpenReadme,
}) {
  const autoCfg = integrationConfig.automation
  const [runsStatus, setRunsStatus] = useState('idle')
  const [runsError, setRunsError] = useState('')
  const [workflowRepoInput, setWorkflowRepoInput] = useState(
    integrationConfig.portfolio.repoInput || '',
  )
  const [workflowRuns, setWorkflowRuns] = useState([])
  const [downloadNotice, setDownloadNotice] = useState('')

  const configResult = buildPortFlowConfigDocument({
    githubUsername: sourceUsername,
    integrationConfig,
  })
  const workflowYaml = buildPortFlowWorkflowYaml({
    scheduleCron: autoCfg.scheduleCron,
    sameRepoOnly: false,
  })
  const simulation = simulateAutomationEligibility(
    loadedRepos,
    autoCfg,
    sourceUsername,
  )

  async function handleInspectWorkflowRuns(event) {
    event.preventDefault()
    if (!workflowRepoInput.trim()) {
      setRunsError('Enter the GitHub repository (owner/repo) hosting the workflow.')
      setRunsStatus('error')
      return
    }
    setRunsStatus('loading')
    setRunsError('')
    try {
      const result = await fetchWorkflowRuns(workflowRepoInput)
      setWorkflowRuns(result.runs)
      setRunsStatus('loaded')
    } catch (error) {
      setRunsError(error?.message || 'Unable to inspect GitHub Actions runs.')
      setRunsStatus('error')
    }
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setDownloadNotice(`Downloaded ${filename}.`)
  }

  return (
    <section className="workspace-page" aria-label="Automatic synchronization workspace">
      <header className="workspace-header">
        <div>
          <p className="overview-eyebrow">Phase 6 · Free GitHub Actions synchronization</p>
          <h1 className="app-title">Automatic Synchronization &amp; Rules</h1>
          <p className="app-subtitle">
            Configure topic and inclusion/exclusion rules, generate your credential-free portflow.config.json and GitHub Actions workflow, and inspect real deployed Actions status.
          </p>
        </div>
        <div className="workspace-header-actions">
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenPortfolio}>
            Portfolio setup
          </button>
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenReadme}>
            Profile README setup
          </button>
        </div>
      </header>

      <div className="projects-layout">
        <div className="projects-editor-column">
          <section className="preview-panel">
            <h2 className="section-heading">1. Synchronization Controls &amp; Destinations</h2>

            <div className="curated-toggles">
              <button
                type="button"
                className={autoCfg.enabled ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={autoCfg.enabled}
                onClick={() => onChangeAutomation({ ...autoCfg, enabled: !autoCfg.enabled })}
              >
                {autoCfg.enabled ? 'Sync config enabled' : 'Sync config paused'}
              </button>
              <button
                type="button"
                className={autoCfg.syncPortfolio ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={autoCfg.syncPortfolio}
                onClick={() =>
                  onChangeAutomation({ ...autoCfg, syncPortfolio: !autoCfg.syncPortfolio })
                }
              >
                Portfolio sync: {autoCfg.syncPortfolio ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className={autoCfg.syncReadme ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={autoCfg.syncReadme}
                onClick={() => onChangeAutomation({ ...autoCfg, syncReadme: !autoCfg.syncReadme })}
              >
                Profile README sync: {autoCfg.syncReadme ? 'On' : 'Off'}
              </button>
            </div>

            <div className="editor-grid">
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="auto-topic">
                  Automatic inclusion topic
                </label>
                <input
                  id="auto-topic"
                  type="text"
                  className="toolbar-input"
                  value={autoCfg.inclusionTopic}
                  onChange={(e) =>
                    onChangeAutomation({ ...autoCfg, inclusionTopic: e.target.value })
                  }
                />
              </div>

              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="auto-cron">
                  GitHub Actions schedule (best-effort UTC)
                </label>
                <select
                  id="auto-cron"
                  className="toolbar-select"
                  value={autoCfg.scheduleCron}
                  onChange={(e) =>
                    onChangeAutomation({ ...autoCfg, scheduleCron: e.target.value })
                  }
                >
                  {SCHEDULE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="auto-included">
                Explicitly included repositories (comma-separated, overrides missing topic)
              </label>
              <input
                id="auto-included"
                type="text"
                className="toolbar-input"
                placeholder="e.g. aafreenm7/CarbonLens, BorrowBox"
                value={autoCfg.includedRepos.join(', ')}
                onChange={(e) =>
                  onChangeAutomation({ ...autoCfg, includedRepos: parseCsvList(e.target.value) })
                }
              />
            </div>

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="auto-excluded">
                Explicitly excluded repositories (always takes priority over inclusion &amp; topics)
              </label>
              <input
                id="auto-excluded"
                type="text"
                className="toolbar-input"
                placeholder="e.g. aafreenm7/portfolio, aafreenm7/aafreenm7"
                value={autoCfg.excludedRepos.join(', ')}
                onChange={(e) =>
                  onChangeAutomation({ ...autoCfg, excludedRepos: parseCsvList(e.target.value) })
                }
              />
            </div>

            <div className="curated-toggles">
              <button
                type="button"
                className={autoCfg.excludeForks ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={autoCfg.excludeForks}
                onClick={() =>
                  onChangeAutomation({ ...autoCfg, excludeForks: !autoCfg.excludeForks })
                }
              >
                Exclude forks
              </button>
              <button
                type="button"
                className={autoCfg.excludeArchived ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={autoCfg.excludeArchived}
                onClick={() =>
                  onChangeAutomation({ ...autoCfg, excludeArchived: !autoCfg.excludeArchived })
                }
              >
                Exclude archived
              </button>
              <button
                type="button"
                className={autoCfg.excludePrivate ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={autoCfg.excludePrivate}
                onClick={() =>
                  onChangeAutomation({ ...autoCfg, excludePrivate: !autoCfg.excludePrivate })
                }
              >
                Exclude private
              </button>
            </div>

            <div className="optin-panel">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoCfg.explicitOptIn}
                  onChange={(e) =>
                    onChangeAutomation({ ...autoCfg, explicitOptIn: e.target.checked })
                  }
                />
                <span>
                  I explicitly opt in to automatic writes inside my configured destinations (requires secret PORTFLOW_SYNC_TOKEN in GitHub Actions for cross-repo writes; never stored in frontend)
                </span>
              </label>
              <p className="status-meta">
                Note: Scheduled GitHub Actions runs are queued by GitHub and are not instantaneous when a repository is created; use manual workflow_dispatch for immediate runs.
              </p>
            </div>
          </section>

          <section className="preview-panel">
            <div className="section-heading-row">
              <h2 className="section-heading">2. Eligibility Rule Dry-Run Preview</h2>
              <span className="status-badge">Local simulation</span>
            </div>
            <p className="status-meta">
              Simulated locally against repositories currently loaded in Dashboard (this is a rule preview, not a deployed workflow execution log).
            </p>
            {loadedRepos.length === 0 ? (
              <p className="app-subtitle">
                Load repositories in Dashboard first to simulate which projects qualify under your current rules.
              </p>
            ) : (
              <div className="diff-metrics">
                <span className="status-badge">Eligible: {simulation.eligible.length}</span>
                <span className="status-badge">Excluded: {simulation.excluded.length}</span>
              </div>
            )}
            {simulation.eligible.length > 0 && (
              <ul className="preview-card-list">
                {simulation.eligible.map(({ repo, reason }) => (
                  <li key={repo.id} className="preview-card">
                    <div className="preview-card-header">
                      <strong>{repo.name}</strong>
                      <span className="status-badge">{reason}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="projects-preview-column" aria-label="Export config, workflow, and deployed run status">
          <section className="preview-panel">
            <div className="section-heading-row">
              <h2 className="section-heading">3. Generated Automation Files</h2>
              <span className="status-badge">Credential-free</span>
            </div>

            <div className="export-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  downloadTextFile('portflow.config.json', configResult.json, 'application/json')
                }
              >
                Download portflow.config.json
              </button>
              <button
                type="button"
                className="secondary-button workspace-action-btn"
                onClick={() =>
                  downloadTextFile('portflow-sync.yml', workflowYaml, 'text/yaml')
                }
              >
                Download portflow-sync.yml
              </button>
            </div>

            {downloadNotice && (
              <p className="status-meta" role="status" aria-live="polite">
                {downloadNotice}
              </p>
            )}

            <p className="toolbar-label">portflow.config.json preview</p>
            <pre className="json-preview">
              <code>{configResult.json}</code>
            </pre>

            <p className="toolbar-label">.github/workflows/portflow-sync.yml preview</p>
            <pre className="json-preview">
              <code>{workflowYaml}</code>
            </pre>
          </section>

          <form className="preview-panel" onSubmit={handleInspectWorkflowRuns} noValidate>
            <h2 className="section-heading">4. Live Deployed Workflow Status (Read-only)</h2>
            <p className="status-meta">
              Inspect real GitHub Actions runs from a public repository hosting portflow-sync.yml. PortFlow never fabricates sync logs.
            </p>
            <div className="lookup-form">
              <label className="sr-only" htmlFor="workflow-status-repo">
                Workflow repository owner/repo
              </label>
              <input
                id="workflow-status-repo"
                type="text"
                className="toolbar-input"
                placeholder="owner/PortFlow"
                value={workflowRepoInput}
                onChange={(e) => setWorkflowRepoInput(e.target.value)}
              />
              <button type="submit" className="secondary-button workspace-action-btn" disabled={runsStatus === 'loading'}>
                {runsStatus === 'loading' ? 'Checking…' : 'Check workflow runs'}
              </button>
            </div>

            {runsStatus === 'error' && runsError && (
              <div className="status-banner status-banner--error">{runsError}</div>
            )}

            {runsStatus === 'loaded' && workflowRuns.length === 0 && (
              <p className="status-meta">No GitHub Actions workflow runs found yet for this repository.</p>
            )}

            {workflowRuns.length > 0 && (
              <ul className="preview-card-list">
                {workflowRuns.map((run) => (
                  <li key={run.id} className="preview-card">
                    <div className="preview-card-header">
                      <strong>{run.name}</strong>
                      <span className="status-badge">{run.conclusion || run.status}</span>
                    </div>
                    <p className="status-meta">
                      Event: {run.event} {run.createdAt ? `· ${run.createdAt}` : ''}
                    </p>
                    {run.htmlUrl && (
                      <a
                        className="profile-link inline-link"
                        href={run.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View run on GitHub Actions
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </form>
        </aside>
      </div>
    </section>
  )
}
