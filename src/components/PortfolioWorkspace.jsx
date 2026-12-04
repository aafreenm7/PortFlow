import { useState } from 'react'
import {
  computePortfolioDiff,
  inspectPortfolioRepository,
  parseGitHubRepoInput,
  validateBranchName,
  validateRelativeRepoPath,
} from '../services/portfolioIntegration.js'
import {
  buildIntegrationGuide,
  buildPortfolioChangeSummary,
} from '../services/portfolioTemplates.js'

export function PortfolioWorkspace({
  config,
  onChangeConfig,
  curatedProjects,
  availableRepos,
  sourceUsername,
  onOpenProjects,
  onOpenAutomation,
}) {
  const [inspectStatus, setInspectStatus] = useState('idle')
  const [inspectError, setInspectError] = useState('')
  const [inspection, setInspection] = useState(null)
  const [manualExistingJson, setManualExistingJson] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [manualOverrideFramework, setManualOverrideFramework] = useState('')

  const parsedRepo = parseGitHubRepoInput(config.repoInput)
  const validBranch = validateBranchName(config.branch)
  const validDataPath = validateRelativeRepoPath(config.dataPath)

  let existingDoc = inspection?.existingProjectsDoc ?? null
  let existingJsonParseError = inspection?.existingDataError ?? ''
  if (manualExistingJson.trim()) {
    try {
      existingDoc = JSON.parse(manualExistingJson)
      existingJsonParseError = ''
    } catch {
      existingJsonParseError = 'Baseline projects.json text is not valid JSON.'
    }
  }

  const diff = computePortfolioDiff(existingDoc, curatedProjects, sourceUsername)
  const effectiveFrameworkId =
    manualOverrideFramework || inspection?.framework?.frameworkId || 'generic-json'
  const effectiveFrameworkLabel =
    inspection?.framework && !manualOverrideFramework
      ? inspection.framework.label
      : effectiveFrameworkId === 'react-vite'
        ? 'React + Vite'
        : effectiveFrameworkId === 'react'
          ? 'React'
          : effectiveFrameworkId === 'github-pages'
            ? 'GitHub Pages (HTML / CSS / JS)'
            : effectiveFrameworkId === 'plain-html'
              ? 'Plain HTML, CSS & JavaScript'
              : 'Generic JSON Integration'

  const guide = buildIntegrationGuide({
    frameworkId: effectiveFrameworkId,
    dataPath: validDataPath || 'projects.json',
    usesEditorialCards: Boolean(inspection?.framework?.usesEditorialCards),
    repoSlug: parsedRepo?.slug || inspection?.slug || 'username/portfolio',
    branch: validBranch || 'main',
  })

  const diffText = buildPortfolioChangeSummary({
    repoSlug: parsedRepo?.slug || inspection?.slug || 'not configured',
    branch: validBranch || 'invalid branch',
    dataPath: validDataPath || 'invalid path',
    diff,
    frameworkLabel: effectiveFrameworkLabel,
    mode: config.mode,
  })

  async function handleInspect(event) {
    event.preventDefault()
    if (!parsedRepo) {
      setInspectError('Enter a valid GitHub repository URL (https://github.com/owner/repo) or owner/repo.')
      setInspectStatus('error')
      return
    }
    setInspectStatus('loading')
    setInspectError('')
    try {
      const result = await inspectPortfolioRepository({
        repoInput: parsedRepo.slug,
        branchInput: validBranch || '',
        dataPathInput: validDataPath || '',
      })
      setInspection(result)
      setManualOverrideFramework('')
      onChangeConfig({
        ...config,
        repoInput: result.slug,
        branch: result.branch,
        dataPath: validDataPath || result.framework.suggestedDataPath,
      })
      setInspectStatus('loaded')
    } catch (error) {
      setInspectError(error?.message || 'Unable to inspect repository from GitHub.')
      setInspectStatus('error')
    }
  }

  function handleDownloadProjectsJson() {
    if (!diff.exportResult.validation.valid) return
    const blob = new Blob([diff.exportResult.json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = (validDataPath || 'projects.json').split('/').pop() || 'projects.json'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setActionNotice('Downloaded integration-ready projects.json.')
  }

  async function handleCopySnippet() {
    try {
      await globalThis.navigator.clipboard.writeText(guide.snippet)
      setActionNotice('Copied framework integration snippet.')
    } catch {
      setActionNotice('Clipboard unavailable; copy the snippet directly below.')
    }
  }

  return (
    <section className="workspace-page" aria-label="Portfolio integration workspace">
      <header className="workspace-header">
        <div>
          <p className="overview-eyebrow">Phase 4 · Existing portfolio integration</p>
          <h1 className="app-title">Connect Your Existing Portfolio</h1>
          <p className="app-subtitle">
            Inspect an existing GitHub portfolio repository read-only, map standardized project data without altering your design or unrelated sections, and preview changes before writing anything.
          </p>
        </div>
        <div className="workspace-header-actions">
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenProjects}>
            Curated projects ({diff.selectedCount})
          </button>
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenAutomation}>
            Automation settings
          </button>
        </div>
      </header>

      {diff.selectedCount === 0 && (
        <div className="status-banner">
          <span className="status-badge">Setup note</span> Select and customize at least one repository in Projects before exporting final portfolio data.
        </div>
      )}

      <div className="projects-layout">
        <div className="projects-editor-column">
          <form className="preview-panel" onSubmit={handleInspect} noValidate>
            <h2 className="section-heading">1. Target Portfolio Repository</h2>

            {availableRepos.length > 0 && (
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="portfolio-repo-picker">
                  Quick-select from loaded repositories
                </label>
                <select
                  id="portfolio-repo-picker"
                  className="toolbar-select"
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return
                    const parsed = parseGitHubRepoInput(e.target.value)
                    onChangeConfig({
                      ...config,
                      repoInput: parsed ? parsed.slug : e.target.value,
                    })
                  }}
                >
                  <option value="">Choose a loaded repository…</option>
                  {availableRepos.map((repo) => (
                    <option key={repo.id} value={repo.htmlUrl}>
                      {repo.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="portfolio-repo-url">
                Portfolio GitHub repository URL or owner/repo
              </label>
              <input
                id="portfolio-repo-url"
                type="text"
                className="toolbar-input"
                placeholder="https://github.com/aafreenm7/portfolio"
                value={config.repoInput}
                onChange={(e) => onChangeConfig({ ...config, repoInput: e.target.value })}
              />
              {config.repoInput.trim() && !parsedRepo && (
                <span className="field-error">Use https://github.com/owner/repo or owner/repo format.</span>
              )}
            </div>

            <div className="editor-grid">
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="portfolio-branch">
                  Target branch
                </label>
                <input
                  id="portfolio-branch"
                  type="text"
                  className="toolbar-input"
                  value={config.branch}
                  onChange={(e) => onChangeConfig({ ...config, branch: e.target.value })}
                />
                {!validBranch && <span className="field-error">Enter a valid Git branch name.</span>}
              </div>

              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="portfolio-data-path">
                  Project data file path
                </label>
                <input
                  id="portfolio-data-path"
                  type="text"
                  className="toolbar-input"
                  value={config.dataPath}
                  onChange={(e) => onChangeConfig({ ...config, dataPath: e.target.value })}
                />
                {!validDataPath && (
                  <span className="field-error">Use a relative path such as projects.json or src/data/projects.json.</span>
                )}
              </div>
            </div>

            <div className="export-actions">
              <button
                type="submit"
                className="primary-button"
                disabled={inspectStatus === 'loading' || !parsedRepo}
              >
                {inspectStatus === 'loading' ? 'Inspecting…' : 'Inspect repository structure'}
              </button>
              <button
                type="button"
                className="secondary-button workspace-action-btn"
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    repoInput: 'aafreenm7/portfolio',
                    branch: 'main',
                    dataPath: 'projects.json',
                  })
                }
              >
                Use reference (aafreenm7/portfolio)
              </button>
            </div>

            {inspectStatus === 'error' && inspectError && (
              <div className="status-banner status-banner--error" role="status" aria-live="polite">
                {inspectError}
              </div>
            )}

            {inspection && (
              <div className="inspection-box" role="status" aria-live="polite">
                <div className="section-heading-row">
                  <strong>{inspection.slug} ({inspection.branch})</strong>
                  <span className="status-badge">{inspection.framework.label}</span>
                </div>
                <p className="status-meta">{inspection.framework.notes}</p>
                <p className="status-meta">{inspection.framework.limitationNote}</p>
                <div className="preview-links">
                  <a
                    className="profile-link inline-link"
                    href={inspection.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Repository on GitHub
                  </a>
                  {inspection.websiteUrl && (
                    <a
                      className="demo-link"
                      href={inspection.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Live website ({inspection.websiteUrl})
                    </a>
                  )}
                </div>
                {inspection.treePaths.length > 0 && (
                  <p className="status-meta">
                    Detected files: {inspection.treePaths.slice(0, 12).join(', ')}
                    {inspection.treePaths.length > 12 ? ` (+${inspection.treePaths.length - 12} more)` : ''}
                  </p>
                )}
              </div>
            )}
          </form>

          <section className="preview-panel">
            <h2 className="section-heading">2. Framework Adapter &amp; Design Preservation</h2>

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="portfolio-framework-select">
                Adapter template
              </label>
              <select
                id="portfolio-framework-select"
                className="toolbar-select"
                value={effectiveFrameworkId}
                onChange={(e) => setManualOverrideFramework(e.target.value)}
              >
                <option value="react-vite">React + Vite</option>
                <option value="react">React</option>
                <option value="github-pages">GitHub Pages (HTML / CSS / JS)</option>
                <option value="plain-html">Plain HTML, CSS &amp; JavaScript</option>
                <option value="generic-json">Generic JSON Integration (Unsupported Framework)</option>
              </select>
            </div>

            <div className="toolbar-field">
              <span className="toolbar-label">Integration mode</span>
              <div className="curated-toggles">
                <button
                  type="button"
                  className={config.mode === 'manual' ? 'toggle-button toggle-button--active' : 'toggle-button'}
                  aria-pressed={config.mode === 'manual'}
                  onClick={() => onChangeConfig({ ...config, mode: 'manual' })}
                >
                  Manual Integration (Download &amp; Snippet)
                </button>
                <button
                  type="button"
                  className={config.mode === 'connected' ? 'toggle-button toggle-button--active' : 'toggle-button'}
                  aria-pressed={config.mode === 'connected'}
                  onClick={() => onChangeConfig({ ...config, mode: 'connected' })}
                >
                  Connected (GitHub Actions / PR)
                </button>
              </div>
            </div>

            <div className="guide-box">
              <strong className="curated-repo-name">{guide.title}</strong>
              <p className="status-meta">Affected files: {guide.filesAffected.join(' · ')}</p>
              <ol className="guide-steps">
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <pre className="json-preview">
                <code>{guide.snippet}</code>
              </pre>
              <button type="button" className="secondary-button compact-btn" onClick={handleCopySnippet}>
                Copy integration snippet
              </button>
            </div>

            {config.mode === 'connected' && (
              <div className="optin-panel">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={config.preferPullRequest}
                    onChange={(e) =>
                      onChangeConfig({ ...config, preferPullRequest: e.target.checked })
                    }
                  />
                  <span>Prefer Pull Request for initial migration or template edits</span>
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={config.explicitOptIn}
                    onChange={(e) =>
                      onChangeConfig({ ...config, explicitOptIn: e.target.checked })
                    }
                  />
                  <span>
                    I explicitly authorize updating only {validDataPath || 'projects.json'} via GitHub Actions (zero tokens stored in browser)
                  </span>
                </label>
              </div>
            )}

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="existing-json-baseline">
                Optional existing projects.json (to compare against local or unpushed baseline)
              </label>
              <textarea
                id="existing-json-baseline"
                className="toolbar-textarea"
                rows={3}
                value={manualExistingJson}
                onChange={(e) => setManualExistingJson(e.target.value)}
                placeholder="Leave blank to compare against the inspected repository file or an empty baseline."
              />
              {existingJsonParseError && <span className="field-error">{existingJsonParseError}</span>}
            </div>
          </section>
        </div>

        <aside className="projects-preview-column" aria-label="Integration preview and diff">
          <section className="preview-panel">
            <div className="section-heading-row">
              <h2 className="section-heading">3. Proposed Integration Preview</h2>
              <span className="status-badge">
                {diff.hasChanges ? 'Changes ready' : 'No changes'}
              </span>
            </div>

            <div className="diff-metrics">
              <span className="status-badge">Selected: {diff.selectedCount}</span>
              <span className="status-badge">+{diff.added.length} added</span>
              <span className="status-badge">~{diff.updated.length} updated</span>
              <span className="status-badge">-{diff.removed.length} removed</span>
            </div>

            <div className="export-actions">
              <button
                type="button"
                className="primary-button"
                onClick={handleDownloadProjectsJson}
                disabled={!diff.exportResult.validation.valid || (config.mode === 'connected' && !config.explicitOptIn)}
              >
                {config.mode === 'connected' && !config.explicitOptIn
                  ? 'Confirm opt-in approval first'
                  : 'Download projects.json'}
              </button>
            </div>

            {actionNotice && (
              <p className="status-meta" role="status" aria-live="polite">
                {actionNotice}
              </p>
            )}

            <pre className="json-preview" aria-label="Integration diff summary">
              <code>{diffText}</code>
            </pre>

            <p className="toolbar-label">Generated projects.json preview</p>
            <pre className="json-preview" aria-label="Generated projects JSON">
              <code>{diff.exportResult.json}</code>
            </pre>
          </section>

          <section className="preview-panel">
            <h2 className="section-heading">Project Card Data Preview</h2>
            <p className="status-meta">
              Component data preview only — does not claim to reproduce your existing website&apos;s custom CSS, fonts, or animations.
            </p>
            {diff.exportResult.document.projects.length === 0 ? (
              <p className="app-subtitle">No visible curated projects selected.</p>
            ) : (
              <ul className="preview-card-list">
                {diff.exportResult.document.projects.map((item) => (
                  <li key={item.id} className="preview-card">
                    <div className="preview-card-header">
                      <h3 className="repo-name">{item.customTitle}</h3>
                      {item.featured && <span className="status-badge">Featured</span>}
                    </div>
                    {item.customDescription && (
                      <p className="repo-description">{item.customDescription}</p>
                    )}
                    {item.technologies.length > 0 && (
                      <ul className="repo-topics">
                        {item.technologies.map((tech) => (
                          <li key={tech} className="topic-chip">
                            {tech}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="preview-links">
                      <a
                        className="profile-link inline-link"
                        href={item.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View on GitHub
                      </a>
                      {item.homepage && (
                        <a
                          className="demo-link"
                          href={item.homepage}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Live demo
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </section>
  )
}
