import { useState } from 'react'
import { UI_COPY } from '../services/github.js'
import {
  parseGitHubRepoInput,
  validateBranchName,
  validateRelativeRepoPath,
} from '../services/portfolioIntegration.js'
import { buildIntegrationGuide } from '../services/portfolioTemplates.js'
import {
  buildPortFlowConfigDocument,
  buildPortFlowWorkflowYaml,
  fetchWorkflowRuns,
  simulateAutomationEligibility,
} from '../services/automationService.js'
import { derivePublicationStatus } from '../services/publicationState.js'
import { CuratedProjectRow } from './CuratedProjectRow.jsx'
import { RepoBrowserPanel } from './RepoBrowserPanel.jsx'

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function parseCsvList(raw) {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function DashboardWorkspace({
  section,
  onChangeSection,
  onRestartOnboarding,
  onPublishStep,
  usernameInput,
  onUsernameInputChange,
  onLookupSubmit,
  lookupStatus,
  lookupError,
  lookupPresentation,
  profile,
  repos,
  reposById,
  nextUrl,
  failedPageUrl,
  loadingMore,
  pageError,
  pagePresentation,
  pageRetryBlocked,
  onLoadMore,
  filters,
  onChangeFilters,
  curatedProjects,
  onToggleRepo,
  onUpdateProject,
  onResetProject,
  onMoveProject,
  onRemoveProject,
  integrationConfig,
  onUpdateIntegrationSection,
  portfolioInspection,
  portfolioInspectStatus,
  portfolioInspectError,
  onInspectPortfolio,
  readmeInspection,
  readmeInspectStatus,
  readmeInspectError,
  onInspectReadme,
}) {
  const [addingProject, setAddingProject] = useState(false)
  const [editingPortfolioConn, setEditingPortfolioConn] = useState(false)
  const [exportNotice, setExportNotice] = useState('')
  const [workflowRunsStatus, setWorkflowRunsStatus] = useState('idle')
  const [workflowRunsError, setWorkflowRunsError] = useState('')
  const [workflowRuns, setWorkflowRuns] = useState([])

  const curatedIds = new Set(curatedProjects.map((p) => p.id))
  const portfolioCfg = integrationConfig.portfolio
  const readmeCfg = integrationConfig.readme
  const autoCfg = integrationConfig.automation

  const parsedPortfolioRepo = parseGitHubRepoInput(portfolioCfg.repoInput)
  const validBranch = validateBranchName(portfolioCfg.branch) || 'main'
  const validDataPath = validateRelativeRepoPath(portfolioCfg.dataPath) || 'projects.json'

  const pubStatus = derivePublicationStatus({
    curatedProjects,
    integrationConfig,
    portfolioInspection,
    readmeInspection,
  })

  const configExport = buildPortFlowConfigDocument({
    githubUsername: profile?.login || readmeCfg.username,
    integrationConfig,
    curatedProjects,
  })
  const workflowYaml = buildPortFlowWorkflowYaml({
    scheduleCron: autoCfg.scheduleCron,
  })
  const guide = buildIntegrationGuide({
    frameworkId: portfolioInspection?.framework?.frameworkId || 'generic-json',
    dataPath: validDataPath,
    usesEditorialCards: Boolean(portfolioInspection?.framework?.usesEditorialCards),
    repoSlug: parsedPortfolioRepo?.slug || portfolioInspection?.slug || 'username/portfolio',
    branch: validBranch,
  })
  const sim = simulateAutomationEligibility(repos, autoCfg, profile?.login || readmeCfg.username)

  async function handleCheckWorkflowRuns() {
    const slug = parsedPortfolioRepo?.slug
    if (!slug) {
      setWorkflowRunsError('Connect a portfolio repository under Connections first.')
      setWorkflowRunsStatus('error')
      return
    }
    setWorkflowRunsStatus('loading')
    setWorkflowRunsError('')
    try {
      const res = await fetchWorkflowRuns(slug)
      setWorkflowRuns(res.runs)
      setWorkflowRunsStatus('loaded')
    } catch (err) {
      setWorkflowRunsError(err?.message || 'Unable to fetch workflow runs.')
      setWorkflowRunsStatus('error')
    }
  }

  return (
    <section className="dashboard-stack" aria-label="Returning user workspace">
      {section === 'projects' && (
        <>
          <header className="surface-card">
            <div className="row-between">
              <div>
                <h1 className="section-title">Your Portfolio Projects</h1>
                <p className="meta-copy">
                  {curatedProjects.length} {curatedProjects.length === 1 ? 'project' : 'projects'} saved locally in your browser ·{' '}
                  {pubStatus.hasPendingPublication
                    ? 'Changes not yet published to GitHub'
                    : curatedProjects.length === 0
                      ? 'Add a project to get started'
                      : 'Matches inspected destination data'}
                </p>
              </div>
              <div className="compact-row-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setAddingProject((v) => !v)}
                >
                  {addingProject ? 'Close repository picker' : '+ Add project'}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={onPublishStep}
                  disabled={curatedProjects.length === 0}
                >
                  Publish changes
                </button>
              </div>
            </div>

            {pubStatus.hasPendingPublication && (
              <div className="notice-banner notice-banner--warning" role="status" aria-live="polite">
                <strong>Unpublished local changes:</strong> Edits or selections are saved in this browser only until you export/commit them or run your GitHub Actions workflow.
              </div>
            )}
          </header>

          {addingProject && (
            <section className="surface-card" aria-label="Add project from GitHub">
              <div className="row-between">
                <h2 className="compact-row-title">Discover &amp; add repositories</h2>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onChangeSection('connections')}
                >
                  Manage destinations
                </button>
              </div>

              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  onLookupSubmit(usernameInput)
                }}
                noValidate
              >
                <label className="sr-only" htmlFor="dash-username">
                  GitHub username
                </label>
                <input
                  id="dash-username"
                  type="text"
                  className="text-input"
                  placeholder="Enter GitHub username"
                  value={usernameInput}
                  onChange={(e) => onUsernameInputChange(e.target.value)}
                />
                <button type="submit" className="secondary-button" disabled={lookupStatus === 'loading'}>
                  {lookupStatus === 'loading' ? UI_COPY.initialLoading : UI_COPY.dashboardPrimaryCta}
                </button>
              </form>

              {lookupStatus === 'error' && lookupError && (
                <div className="notice-banner notice-banner--error">{lookupPresentation.message}</div>
              )}

              {repos.length > 0 && (
                <RepoBrowserPanel
                  repos={repos}
                  filters={filters}
                  onChangeFilters={onChangeFilters}
                  curatedIds={curatedIds}
                  onToggleRepo={onToggleRepo}
                  nextUrl={nextUrl}
                  failedPageUrl={failedPageUrl}
                  loadingMore={loadingMore}
                  pageError={pageError}
                  pagePresentation={pagePresentation}
                  pageRetryBlocked={pageRetryBlocked}
                  onLoadMore={onLoadMore}
                />
              )}
            </section>
          )}

          {curatedProjects.length === 0 ? (
            <div className="surface-card">
              <h2 className="compact-row-title">No projects selected yet</h2>
              <p className="body-copy">
                Click <strong>+ Add project</strong> above to browse public GitHub repositories and pick what appears on your portfolio and profile README.
              </p>
            </div>
          ) : (
            <ul className="compact-list">
              {curatedProjects.map((project, idx) => (
                <CuratedProjectRow
                  key={project.id}
                  project={project}
                  index={idx}
                  totalCount={curatedProjects.length}
                  sourceRepo={reposById.get(project.id)}
                  hasPortfolioDest={Boolean(parsedPortfolioRepo)}
                  hasReadmeDest={Boolean(autoCfg.syncReadme)}
                  onUpdate={onUpdateProject}
                  onReset={onResetProject}
                  onMove={onMoveProject}
                  onRemove={onRemoveProject}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {section === 'connections' && (
        <>
          <header className="surface-card">
            <div className="row-between">
              <div>
                <h1 className="section-title">Connected Destinations</h1>
                <p className="meta-copy">
                  Where your curated projects publish and whether each repository matches your current local changes.
                </p>
              </div>
              <button type="button" className="secondary-button" onClick={onPublishStep}>
                Review &amp; publish changes
              </button>
            </div>
          </header>

          <div className="two-col-grid">
            <article className="surface-card">
              <div className="row-between">
                <h2 className="compact-row-title">Portfolio website</h2>
                <span
                  className={
                    pubStatus.portfolio.matchesInspectedRepo
                      ? 'status-pill status-pill--success'
                      : parsedPortfolioRepo
                        ? 'status-pill status-pill--warning'
                        : 'status-pill'
                  }
                >
                  {!parsedPortfolioRepo
                    ? 'Not configured'
                    : pubStatus.portfolio.matchesInspectedRepo
                      ? 'Up to date in repo'
                      : portfolioInspection
                        ? 'Changes pending publish'
                        : 'Not yet inspected'}
                </span>
              </div>

              <div className="sub-card">
                <span className="meta-copy">
                  Source repository: {parsedPortfolioRepo ? parsedPortfolioRepo.slug : 'Not set'}
                </span>
                <span className="meta-copy">
                  Live website:{' '}
                  {pubStatus.portfolio.websiteUrl ? (
                    <a
                      className="external-link"
                      href={pubStatus.portfolio.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {pubStatus.portfolio.websiteUrl}
                    </a>
                  ) : (
                    'None detected'
                  )}
                </span>
                <span className="meta-copy">
                  Publishing access: {portfolioCfg.explicitOptIn ? 'Approved for GitHub Actions' : 'Manual download only (opt-in off)'}
                </span>
              </div>

              <div className="compact-row-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onInspectPortfolio()}
                  disabled={portfolioInspectStatus === 'loading' || !parsedPortfolioRepo}
                >
                  {portfolioInspectStatus === 'loading' ? 'Checking…' : 'Verify connection'}
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setEditingPortfolioConn((v) => !v)}
                >
                  {editingPortfolioConn ? 'Done editing' : 'Edit destination'}
                </button>
              </div>

              {portfolioInspectStatus === 'error' && portfolioInspectError && (
                <div className="notice-banner notice-banner--error">{portfolioInspectError}</div>
              )}

              {editingPortfolioConn && (
                <div className="sub-card">
                  <div className="field-group">
                    <label className="field-label" htmlFor="conn-repo">
                      Portfolio GitHub repository URL or owner/repo
                    </label>
                    <input
                      id="conn-repo"
                      type="text"
                      className="text-input"
                      value={portfolioCfg.repoInput}
                      onChange={(e) =>
                        onUpdateIntegrationSection('portfolio', {
                          ...portfolioCfg,
                          repoInput: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="conn-site">
                      Live website URL
                    </label>
                    <input
                      id="conn-site"
                      type="url"
                      className="text-input"
                      value={portfolioCfg.websiteUrlOverride}
                      onChange={(e) =>
                        onUpdateIntegrationSection('portfolio', {
                          ...portfolioCfg,
                          websiteUrlOverride: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </article>

            <article className="surface-card">
              <div className="row-between">
                <h2 className="compact-row-title">GitHub profile README</h2>
                <span
                  className={
                    pubStatus.readme.matchesInspectedRepo
                      ? 'status-pill status-pill--success'
                      : autoCfg.syncReadme
                        ? 'status-pill status-pill--warning'
                        : 'status-pill'
                  }
                >
                  {!autoCfg.syncReadme
                    ? 'Disabled'
                    : pubStatus.readme.matchesInspectedRepo
                      ? 'Up to date in repo'
                      : readmeInspection
                        ? 'Update pending'
                        : 'Not yet checked'}
                </span>
              </div>

              <div className="sub-card">
                <span className="meta-copy">
                  Profile repo:{' '}
                  {readmeCfg.username || profile?.login
                    ? `${readmeCfg.username || profile?.login}/${readmeCfg.username || profile?.login}`
                    : 'Not configured'}
                </span>
                <span className="meta-copy">
                  Layout: {readmeCfg.layout} · Max {readmeCfg.maxProjects} projects
                </span>
                {readmeInspection && (
                  <span className="meta-copy">{readmeInspection.markerInfo.message}</span>
                )}
              </div>

              <div className="compact-row-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onInspectReadme()}
                  disabled={readmeInspectStatus === 'loading'}
                >
                  {readmeInspectStatus === 'loading' ? 'Checking…' : 'Check profile README'}
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    onUpdateIntegrationSection('automation', {
                      ...autoCfg,
                      syncReadme: !autoCfg.syncReadme,
                    })
                  }
                >
                  {autoCfg.syncReadme ? 'Disable README sync' : 'Enable README sync'}
                </button>
              </div>

              {readmeInspectStatus === 'error' && readmeInspectError && (
                <div className="notice-banner notice-banner--error">{readmeInspectError}</div>
              )}
            </article>
          </div>

          <article className="surface-card">
            <div className="row-between">
              <div>
                <h2 className="compact-row-title">GitHub Actions Synchronization Status</h2>
                <p className="meta-copy">
                  Reads actual public workflow runs from GitHub (never displays simulated sync logs).
                </p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={handleCheckWorkflowRuns}
                disabled={workflowRunsStatus === 'loading'}
              >
                {workflowRunsStatus === 'loading' ? 'Checking…' : 'Check workflow runs'}
              </button>
            </div>

            {workflowRunsStatus === 'error' && workflowRunsError && (
              <div className="notice-banner notice-banner--error">{workflowRunsError}</div>
            )}

            {workflowRunsStatus === 'loaded' && workflowRuns.length === 0 && (
              <p className="meta-copy">No GitHub Actions runs found yet on {parsedPortfolioRepo?.slug}.</p>
            )}

            {workflowRuns.length > 0 && (
              <ul className="compact-list">
                {workflowRuns.map((run) => (
                  <li key={run.id} className="compact-row">
                    <div className="row-between">
                      <strong>{run.name}</strong>
                      <span className="status-pill">{run.conclusion || run.status}</span>
                    </div>
                    <span className="meta-copy">
                      Trigger: {run.event} {run.createdAt ? `· ${run.createdAt}` : ''}
                    </span>
                    {run.htmlUrl && (
                      <a
                        className="external-link"
                        href={run.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View workflow run
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </article>
        </>
      )}

      {section === 'settings' && (
        <>
          <header className="surface-card">
            <div className="row-between">
              <div>
                <h1 className="section-title">Sync &amp; Integration Settings</h1>
                <p className="meta-copy">
                  Manage automatic topic detection rules, exports, and troubleshooting. Technical files stay tucked under Advanced settings.
                </p>
              </div>
              <button type="button" className="secondary-button" onClick={onRestartOnboarding}>
                Restart guided setup
              </button>
            </div>
          </header>

          <article className="surface-card">
            <h2 className="compact-row-title">Automatic Synchronization</h2>
            <p className="meta-copy">
              Repositories tagged with your inclusion topic ({autoCfg.inclusionTopic || 'portfolio'}) are added automatically during scheduled runs without overwriting manual project edits.
            </p>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={autoCfg.enabled}
                onChange={(e) =>
                  onUpdateIntegrationSection('automation', {
                    ...autoCfg,
                    enabled: e.target.checked,
                  })
                }
              />
              <span>Enable automatic updates via GitHub Actions</span>
            </label>

            <div className="two-col-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="set-topic">
                  Inclusion topic
                </label>
                <input
                  id="set-topic"
                  type="text"
                  className="text-input"
                  value={autoCfg.inclusionTopic}
                  onChange={(e) =>
                    onUpdateIntegrationSection('automation', {
                      ...autoCfg,
                      inclusionTopic: e.target.value,
                    })
                  }
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="set-cron">
                  Synchronization frequency (best-effort schedule)
                </label>
                <select
                  id="set-cron"
                  className="select-input"
                  value={autoCfg.scheduleCron}
                  onChange={(e) =>
                    onUpdateIntegrationSection('automation', {
                      ...autoCfg,
                      scheduleCron: e.target.value,
                    })
                  }
                >
                  <option value="0 */6 * * *">Every 6 hours</option>
                  <option value="0 */12 * * *">Every 12 hours</option>
                  <option value="0 0 * * *">Daily</option>
                </select>
              </div>
            </div>

            <div className="two-col-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="set-include">
                  Always include repositories (comma-separated)
                </label>
                <input
                  id="set-include"
                  type="text"
                  className="text-input"
                  value={autoCfg.includedRepos.join(', ')}
                  onChange={(e) =>
                    onUpdateIntegrationSection('automation', {
                      ...autoCfg,
                      includedRepos: parseCsvList(e.target.value),
                    })
                  }
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="set-exclude">
                  Exclude repositories (always wins over topic)
                </label>
                <input
                  id="set-exclude"
                  type="text"
                  className="text-input"
                  value={autoCfg.excludedRepos.join(', ')}
                  onChange={(e) =>
                    onUpdateIntegrationSection('automation', {
                      ...autoCfg,
                      excludedRepos: parseCsvList(e.target.value),
                    })
                  }
                />
              </div>
            </div>

            {repos.length > 0 && (
              <p className="meta-copy">
                Rule simulation on loaded repos: {sim.eligible.length} eligible, {sim.excluded.length} excluded.
              </p>
            )}
          </article>

          <article className="surface-card">
            <h2 className="compact-row-title">Export Configuration &amp; Data</h2>
            <div className="compact-row-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  downloadFile('projects.json', pubStatus.portfolio.diff.exportResult.json, 'application/json')
                  setExportNotice('Downloaded projects.json.')
                }}
              >
                Export projects.json
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  downloadFile('portflow.config.json', configExport.json, 'application/json')
                  setExportNotice('Downloaded portflow.config.json.')
                }}
              >
                Export portflow.config.json
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  downloadFile('portflow-sync.yml', workflowYaml, 'text/yaml')
                  setExportNotice('Downloaded portflow-sync.yml.')
                }}
              >
                Export workflow YAML
              </button>
            </div>
            {exportNotice && <p className="meta-copy" role="status">{exportNotice}</p>}
          </article>

          <details className="advanced-disclosure">
            <summary className="advanced-summary">
              Advanced settings (branch, file paths, schemas, YAML, marker syntax &amp; troubleshooting)
            </summary>
            <div className="advanced-body">
              <div className="two-col-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="adv-branch">
                    Target branch
                  </label>
                  <input
                    id="adv-branch"
                    type="text"
                    className="text-input"
                    value={portfolioCfg.branch}
                    onChange={(e) =>
                      onUpdateIntegrationSection('portfolio', {
                        ...portfolioCfg,
                        branch: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="adv-path">
                    Project JSON path
                  </label>
                  <input
                    id="adv-path"
                    type="text"
                    className="text-input"
                    value={portfolioCfg.dataPath}
                    onChange={(e) =>
                      onUpdateIntegrationSection('portfolio', {
                        ...portfolioCfg,
                        dataPath: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <p className="meta-copy">
                README marker pair: <code>&lt;!-- PORTFLOW:START --&gt;</code> and <code>&lt;!-- PORTFLOW:END --&gt;</code>
              </p>
              <p className="meta-copy">
                Troubleshooting: If cross-repo GitHub Actions writes return 401/403, add fine-grained secret <code>PORTFLOW_SYNC_TOKEN</code> scoped to Contents Read &amp; write on your portfolio and profile repos, and set variable <code>PORTFLOW_SYNC_ENABLED=true</code>.
              </p>

              <p className="field-label">Integration Snippet ({guide.title})</p>
              <pre className="code-block">
                <code>{guide.snippet}</code>
              </pre>

              <p className="field-label">Raw portflow.config.json (Schema v1.0.0)</p>
              <pre className="code-block">
                <code>{configExport.json}</code>
              </pre>
            </div>
          </details>
        </>
      )}
    </section>
  )
}
