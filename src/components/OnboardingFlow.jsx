import { useState } from 'react'
import {
  getProfileInitials,
  UI_COPY,
} from '../services/github.js'
import { buildIntegrationGuide } from '../services/portfolioTemplates.js'
import {
  parseGitHubRepoInput as parseRepoInput,
  validateBranchName,
  validateRelativeRepoPath,
} from '../services/portfolioIntegration.js'
import {
  buildPortFlowConfigDocument,
  buildPortFlowWorkflowYaml,
} from '../services/automationService.js'
import {
  derivePublicationStatus,
  selectProjectsForDestination,
} from '../services/publicationState.js'
import { CuratedProjectRow } from './CuratedProjectRow.jsx'
import { RepoBrowserPanel } from './RepoBrowserPanel.jsx'

const STEP_LABELS = [
  '1. GitHub',
  '2. Destinations',
  '3. Projects',
  '4. Preview',
  '5. Publish',
  '6. Automation',
]

function downloadBlobFile(filename, content, mimeType) {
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

export function OnboardingFlow({
  step,
  onChangeStep,
  onCompleteSetup,
  usernameInput,
  onUsernameInputChange,
  onLookupSubmit,
  onLoadDemoSample,
  lookupStatus,
  lookupError,
  lookupPresentation,
  lookupRetryBlocked,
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
  const [showAddRepoPicker, setShowAddRepoPicker] = useState(true)
  const [stepNotice, setStepNotice] = useState('')
  const [downloadNotice, setDownloadNotice] = useState('')

  const curatedIds = new Set(curatedProjects.map((p) => p.id))
  const portfolioCfg = integrationConfig.portfolio
  const readmeCfg = integrationConfig.readme
  const autoCfg = integrationConfig.automation

  const pubStatus = derivePublicationStatus({
    curatedProjects,
    integrationConfig,
    portfolioInspection,
    readmeInspection,
  })

  const parsedPortfolioRepo = parseRepoInput(portfolioCfg.repoInput)
  const validBranch = validateBranchName(portfolioCfg.branch) || 'main'
  const validDataPath = validateRelativeRepoPath(portfolioCfg.dataPath) || 'projects.json'

  const guide = buildIntegrationGuide({
    frameworkId: portfolioInspection?.framework?.frameworkId || 'generic-json',
    dataPath: validDataPath,
    usesEditorialCards: Boolean(portfolioInspection?.framework?.usesEditorialCards),
    repoSlug: parsedPortfolioRepo?.slug || portfolioInspection?.slug || 'username/portfolio',
    branch: validBranch,
  })

  const configExport = buildPortFlowConfigDocument({
    githubUsername: profile?.login || readmeCfg.username,
    integrationConfig,
    curatedProjects,
  })
  const workflowYaml = buildPortFlowWorkflowYaml({
    scheduleCron: autoCfg.scheduleCron,
  })

  function handleNext() {
    setStepNotice('')
    if (step === 1 && !profile) {
      setStepNotice('Look up a valid public GitHub username first so PortFlow can discover your repositories.')
      return
    }
    if (step === 2 && !parsedPortfolioRepo && !autoCfg.syncReadme) {
      setStepNotice('Connect at least a portfolio repository or enable GitHub profile README management.')
      return
    }
    if (step === 3 && curatedProjects.length === 0) {
      setStepNotice('Select at least one project to preview and prepare changes.')
      return
    }
    if (step < 6) {
      onChangeStep(step + 1)
    } else {
      onCompleteSetup()
    }
  }

  function handleBack() {
    setStepNotice('')
    if (step > 1) {
      onChangeStep(step - 1)
    }
  }

  const portfolioList = selectProjectsForDestination(curatedProjects, 'portfolio')

  return (
    <section className="onboarding-shell" aria-label="PortFlow guided setup">
      <header className="stepper-header">
        <div className="row-between">
          <span className="meta-copy">Step {step} of 6</span>
          {integrationConfig.onboardingCompleted && (
            <button type="button" className="text-button" onClick={onCompleteSetup}>
              Return to workspace
            </button>
          )}
        </div>
        <div className="stepper-track" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={6}>
          <div className="stepper-fill" style={{ width: `${Math.round((step / 6) * 100)}%` }} />
        </div>
        <div className="stepper-steps" role="tablist" aria-label="Setup steps">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1
            const isCurrent = num === step
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                className={
                  isCurrent
                    ? 'step-chip step-chip--current'
                    : num < step
                      ? 'step-chip step-chip--done'
                      : 'step-chip'
                }
                onClick={() => {
                  setStepNotice('')
                  onChangeStep(num)
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      </header>

      {stepNotice && (
        <div className="notice-banner notice-banner--warning" role="status" aria-live="polite">
          {stepNotice}
        </div>
      )}

      {step === 1 && (
        <article className="surface-card">
          <div>
            <h1 className="section-title">Connect your GitHub account</h1>
            <p className="body-copy">
              Enter your public GitHub username so PortFlow can list your repositories. Next, you&apos;ll choose where your projects appear.
            </p>
            <p className="meta-copy">No passwords or access tokens are asked for or stored here.</p>
          </div>

          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault()
              onLookupSubmit(usernameInput)
            }}
            noValidate
          >
            <label className="sr-only" htmlFor="onboarding-username">
              GitHub username
            </label>
            <input
              id="onboarding-username"
              type="text"
              className="text-input"
              placeholder="e.g. octocat"
              value={usernameInput}
              onChange={(e) => onUsernameInputChange(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit" className="primary-button" disabled={lookupStatus === 'loading'}>
              {lookupStatus === 'loading' ? UI_COPY.initialLoading : 'Find repositories'}
            </button>
          </form>

          <div>
            <button type="button" className="text-button" onClick={onLoadDemoSample}>
              Use sample demo account (aafreenm7)
            </button>
          </div>

          {lookupStatus === 'error' && lookupError && (
            <div className="notice-banner notice-banner--error" role="status" aria-live="polite">
              <p className="meta-copy">{lookupPresentation.message}</p>
              {lookupPresentation.meta && <p className="meta-copy">{lookupPresentation.meta}</p>}
              {lookupError.kind !== 'not_found' && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onLookupSubmit(usernameInput)}
                  disabled={lookupRetryBlocked}
                >
                  Retry search
                </button>
              )}
            </div>
          )}

          {profile && (
            <div className="profile-row" role="status" aria-live="polite">
              {profile.avatarUrl ? (
                <img
                  className="profile-avatar"
                  src={profile.avatarUrl}
                  alt={`${profile.name || profile.login} avatar`}
                />
              ) : (
                <div className="profile-initials" aria-hidden="true">
                  {getProfileInitials(profile.name, profile.login)}
                </div>
              )}
              <div className="compact-row-info">
                <div className="row-between">
                  <strong className="compact-row-title">{profile.name || profile.login}</strong>
                  <span className="status-pill status-pill--success">Connected read-only</span>
                </div>
                <span className="meta-copy">
                  @{profile.login} · {repos.length} public {repos.length === 1 ? 'repository' : 'repositories'} loaded
                </span>
                {profile.bio && <p className="meta-copy">{profile.bio}</p>}
                <a
                  className="external-link"
                  href={profile.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {UI_COPY.profileExternalLink}
                </a>
              </div>
            </div>
          )}
        </article>
      )}

      {step === 2 && (
        <article className="surface-card">
          <div>
            <h1 className="section-title">Connect your destinations</h1>
            <p className="body-copy">
              Tell PortFlow where your projects should appear. You can connect an existing portfolio website, your GitHub profile README, or both.
            </p>
            <p className="meta-copy">
              Inspection is read-only and never modifies your repositories. Publishing approval is confirmed separately in Step 5.
            </p>
          </div>

          <div className="sub-card">
            <div className="row-between">
              <h2 className="compact-row-title">Portfolio website</h2>
              {portfolioInspection && (
                <span className="status-pill status-pill--success">
                  {portfolioInspection.framework.label}
                </span>
              )}
            </div>

            {repos.length > 0 && (
              <div className="field-group">
                <label className="field-label" htmlFor="onb-portfolio-pick">
                  Pick from your GitHub repositories (optional)
                </label>
                <select
                  id="onb-portfolio-pick"
                  className="select-input"
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return
                    const parsed = parseRepoInput(e.target.value)
                    onUpdateIntegrationSection('portfolio', {
                      ...portfolioCfg,
                      repoInput: parsed ? parsed.slug : e.target.value,
                    })
                  }}
                >
                  <option value="">Select repository…</option>
                  {repos.map((r) => (
                    <option key={r.id} value={r.htmlUrl}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="two-col-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="onb-portfolio-repo">
                  Portfolio GitHub repository URL or owner/repo
                </label>
                <input
                  id="onb-portfolio-repo"
                  type="text"
                  className="text-input"
                  placeholder="https://github.com/username/portfolio"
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
                <label className="field-label" htmlFor="onb-portfolio-site">
                  Live portfolio website URL (auto-detected if hosted)
                </label>
                <input
                  id="onb-portfolio-site"
                  type="url"
                  className="text-input"
                  placeholder="https://username.github.io/portfolio/"
                  value={portfolioCfg.websiteUrlOverride || portfolioInspection?.websiteUrl || ''}
                  onChange={(e) =>
                    onUpdateIntegrationSection('portfolio', {
                      ...portfolioCfg,
                      websiteUrlOverride: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="compact-row-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => onInspectPortfolio()}
                disabled={portfolioInspectStatus === 'loading' || !parsedPortfolioRepo}
              >
                {portfolioInspectStatus === 'loading' ? 'Inspecting…' : 'Verify & inspect repository'}
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  onUpdateIntegrationSection('portfolio', {
                    ...portfolioCfg,
                    repoInput: 'https://github.com/aafreenm7/portfolio',
                    websiteUrlOverride: 'https://aafreenm7.github.io/portfolio/',
                  })
                }
              >
                Use reference demo (aafreenm7/portfolio)
              </button>
            </div>

            {portfolioInspectStatus === 'error' && portfolioInspectError && (
              <div className="notice-banner notice-banner--error">{portfolioInspectError}</div>
            )}

            {portfolioInspection && (
              <div className="notice-banner notice-banner--success">
                Repository verified ({portfolioInspection.slug}) · Detected {portfolioInspection.framework.label}.
                {portfolioInspection.websiteUrl && (
                  <>
                    {' '}Live site:{' '}
                    <a
                      className="external-link"
                      href={portfolioInspection.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {portfolioInspection.websiteUrl}
                    </a>
                  </>
                )}
              </div>
            )}

            <details className="advanced-disclosure">
              <summary className="advanced-summary">Advanced repository path &amp; branch details</summary>
              <div className="advanced-body">
                <div className="two-col-grid">
                  <div className="field-group">
                    <label className="field-label" htmlFor="onb-branch">
                      Target branch
                    </label>
                    <input
                      id="onb-branch"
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
                    <label className="field-label" htmlFor="onb-datapath">
                      Project data file path
                    </label>
                    <input
                      id="onb-datapath"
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
                {portfolioInspection && (
                  <p className="meta-copy">
                    Inspected files: {portfolioInspection.treePaths.slice(0, 10).join(', ')}
                  </p>
                )}
              </div>
            </details>
          </div>

          <div className="sub-card">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={autoCfg.syncReadme}
                onChange={(e) =>
                  onUpdateIntegrationSection('automation', {
                    ...autoCfg,
                    syncReadme: e.target.checked,
                  })
                }
              />
              <span>Also manage a Projects section in my GitHub profile README</span>
            </label>

            {autoCfg.syncReadme && (
              <>
                <div className="inline-form">
                  <div className="field-group" style={{ flex: 1 }}>
                    <label className="field-label" htmlFor="onb-readme-user">
                      Profile repository (username/username)
                    </label>
                    <input
                      id="onb-readme-user"
                      type="text"
                      className="text-input"
                      value={readmeCfg.username || profile?.login || ''}
                      onChange={(e) =>
                        onUpdateIntegrationSection('readme', {
                          ...readmeCfg,
                          username: e.target.value,
                          repoName: e.target.value ? `${e.target.value}/${e.target.value}` : '',
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onInspectReadme()}
                    disabled={readmeInspectStatus === 'loading'}
                  >
                    {readmeInspectStatus === 'loading' ? 'Checking…' : 'Check profile README'}
                  </button>
                </div>

                {readmeInspectStatus === 'error' && readmeInspectError && (
                  <div className="notice-banner notice-banner--error">{readmeInspectError}</div>
                )}

                {readmeInspection && !readmeInspection.repoExists && (
                  <div className="notice-banner notice-banner--warning">
                    Profile repository {readmeInspection.slug} does not exist yet. Create a public repo named {readmeInspection.slug} with a README.md on GitHub, then re-check.
                  </div>
                )}

                {readmeInspection && readmeInspection.repoExists && (
                  <div className="notice-banner">
                    Found {readmeInspection.slug} ({readmeInspection.branch}) ·{' '}
                    {readmeInspection.readmeExists
                      ? readmeInspection.markerInfo.message
                      : 'Repository found; add a README.md file first.'}
                  </div>
                )}
              </>
            )}
          </div>
        </article>
      )}

      {step === 3 && (
        <article className="surface-card">
          <div className="row-between">
            <div>
              <h1 className="section-title">Choose and organize projects</h1>
              <p className="body-copy">
                Select repositories to include. You can adjust their order or click Customize on any selected project to edit its title, description, tags, or destinations.
              </p>
            </div>
            <span className="status-pill status-pill--accent">
              {curatedProjects.length} selected
            </span>
          </div>

          {curatedProjects.length > 0 && (
            <div className="dashboard-stack">
              <div className="row-between">
                <h2 className="compact-row-title">Selected for your portfolio ({curatedProjects.length})</h2>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setShowAddRepoPicker((v) => !v)}
                >
                  {showAddRepoPicker ? 'Hide repository picker' : '+ Browse more repositories'}
                </button>
              </div>
              <ul className="compact-list">
                {curatedProjects.map((proj, idx) => (
                  <CuratedProjectRow
                    key={proj.id}
                    project={proj}
                    index={idx}
                    totalCount={curatedProjects.length}
                    sourceRepo={reposById.get(proj.id)}
                    hasPortfolioDest={Boolean(parsedPortfolioRepo)}
                    hasReadmeDest={Boolean(autoCfg.syncReadme)}
                    onUpdate={onUpdateProject}
                    onReset={onResetProject}
                    onMove={onMoveProject}
                    onRemove={onRemoveProject}
                  />
                ))}
              </ul>
            </div>
          )}

          {(showAddRepoPicker || curatedProjects.length === 0) && (
            <div className="sub-card">
              <h2 className="compact-row-title">Your GitHub repositories</h2>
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
            </div>
          )}
        </article>
      )}

      {step === 4 && (
        <article className="surface-card">
          <div>
            <h1 className="section-title">Preview changes before publishing</h1>
            <p className="body-copy">
              Verify what will appear on each destination. Everything outside your projects section (including layout, styling, About, Contact, and GitHub stats) remains untouched.
            </p>
          </div>

          {parsedPortfolioRepo && (
            <div className="sub-card">
              <div className="row-between">
                <h2 className="compact-row-title">Portfolio website ({parsedPortfolioRepo.slug})</h2>
                <span className="status-pill">
                  +{pubStatus.portfolio.diff.added.length} added · ~{pubStatus.portfolio.diff.updated.length} updated · {pubStatus.portfolio.diff.removed.length} proposed removal
                </span>
              </div>

              <p className="meta-copy">
                Component data preview only — does not render your live site&apos;s custom styles or animations.
              </p>

              {pubStatus.portfolio.diff.removed.length > 0 && (
                <div className="notice-banner notice-banner--warning">
                  <p className="meta-copy">
                    Existing portfolio projects not currently selected: {pubStatus.portfolio.diff.removed.map((r) => r.customTitle).join(', ')}. Existing projects stay preserved unless you confirm removal.
                  </p>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(portfolioCfg.confirmRemovals)}
                      onChange={(e) =>
                        onUpdateIntegrationSection('portfolio', {
                          ...portfolioCfg,
                          confirmRemovals: e.target.checked,
                        })
                      }
                    />
                    <span>Confirm removing deselected projects from future portfolio syncs</span>
                  </label>
                </div>
              )}

              <ul className="compact-list">
                {portfolioList.map((item) => (
                  <li key={item.id} className="compact-row">
                    <div className="compact-row-info">
                      <strong className="compact-row-title">{item.customTitle}</strong>
                      {item.customDescription && <p className="meta-copy">{item.customDescription}</p>}
                      <div className="tag-row">
                        {item.technologies.map((t) => (
                          <span key={t} className="tag-chip">{t}</span>
                        ))}
                        <a className="external-link" href={item.htmlUrl} target="_blank" rel="noopener noreferrer">
                          GitHub
                        </a>
                        {item.homepage && (
                          <a className="external-link" href={item.homepage} target="_blank" rel="noopener noreferrer">
                            Live demo
                          </a>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {autoCfg.syncReadme && (
            <div className="sub-card">
              <div className="row-between">
                <h2 className="compact-row-title">GitHub profile README ({readmeCfg.username || profile?.login}/{readmeCfg.username || profile?.login})</h2>
                <select
                  aria-label="README project layout"
                  className="select-input"
                  style={{ width: 'auto' }}
                  value={readmeCfg.layout}
                  onChange={(e) =>
                    onUpdateIntegrationSection('readme', { ...readmeCfg, layout: e.target.value })
                  }
                >
                  <option value="compact">Compact list</option>
                  <option value="table">Markdown table</option>
                  <option value="featured">Featured cards</option>
                </select>
              </div>
              <p className="meta-copy">
                Only the managed projects section updates; your intro, tech badges, and GitHub stats stay unchanged.
              </p>
              <div className="two-col-grid">
                <div>
                  <span className="meta-copy">Before (current README)</span>
                  <pre className="code-block">
                    <code>
                      {readmeInspection?.readmeExists
                        ? readmeInspection.readmeText
                        : 'No existing README inspected yet.'}
                    </code>
                  </pre>
                </div>
                <div>
                  <span className="meta-copy">After (proposed projects section)</span>
                  <pre className="code-block">
                    <code>{pubStatus.readme.sectionMarkdown}</code>
                  </pre>
                </div>
              </div>
            </div>
          )}

          <details className="advanced-disclosure">
            <summary className="advanced-summary">Advanced details (affected file, schema &amp; raw JSON)</summary>
            <div className="advanced-body">
              <p className="meta-copy">Target file: {validDataPath} · Schema v1.0.0</p>
              <pre className="code-block">
                <code>{pubStatus.portfolio.diff.exportResult.json}</code>
              </pre>
            </div>
          </details>
        </article>
      )}

      {step === 5 && (
        <article className="surface-card">
          <div>
            <h1 className="section-title">Publish your changes</h1>
            <p className="body-copy">
              Saving projects in PortFlow keeps them in your browser draft. Follow either step below to push these changes to GitHub cleanly without placing tokens in the browser.
            </p>
          </div>

          <ul className="status-ledger" aria-label="Publication status breakdown">
            <li className="status-ledger-item">
              <span>1. Projects selected locally (saved in browser)</span>
              <span className={pubStatus.savedLocally ? 'status-pill status-pill--success' : 'status-pill'}>
                {curatedProjects.length} selected
              </span>
            </li>
            <li className="status-ledger-item">
              <span>2. Validated portfolio data &amp; README generated</span>
              <span className={pubStatus.changesGenerated ? 'status-pill status-pill--success' : 'status-pill'}>
                {pubStatus.changesGenerated ? 'Ready' : 'Incomplete'}
              </span>
            </li>
            <li className="status-ledger-item">
              <span>3. Repository access approval</span>
              <span className={pubStatus.optInGranted ? 'status-pill status-pill--success' : 'status-pill status-pill--warning'}>
                {pubStatus.optInGranted ? 'Approved by owner' : 'Needs confirmation'}
              </span>
            </li>
            <li className="status-ledger-item">
              <span>4. Repository updated on GitHub</span>
              <span className={pubStatus.hasPendingPublication ? 'status-pill status-pill--warning' : 'status-pill status-pill--success'}>
                {pubStatus.hasPendingPublication ? 'Pending publication (not yet on GitHub)' : 'Matches inspected repo'}
              </span>
            </li>
            <li className="status-ledger-item">
              <span>5. Live website deployment</span>
              <span className="status-pill">
                {pubStatus.portfolio.websiteUrl ? 'Check live site after push' : 'No live URL inspected'}
              </span>
            </li>
          </ul>

          <div className="two-col-grid">
            <div className="sub-card">
              <h2 className="compact-row-title">Option A: Manual download &amp; upload</h2>
              <p className="meta-copy">
                Download your generated files now and add them directly to your GitHub repository.
              </p>
              <div className="compact-row-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    downloadBlobFile('projects.json', pubStatus.portfolio.diff.exportResult.json, 'application/json')
                    setDownloadNotice('Downloaded projects.json locally (note: repository on GitHub updates only after committing/uploading this file).')
                  }}
                >
                  Download projects.json
                </button>
                {autoCfg.syncReadme && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      downloadBlobFile(
                        'portflow-profile-section.md',
                        pubStatus.readme.sectionMarkdown,
                        'text/markdown',
                      )
                      setDownloadNotice('Downloaded Markdown snippet locally.')
                    }}
                  >
                    Download README section
                  </button>
                )}
              </div>
            </div>

            <div className="sub-card">
              <h2 className="compact-row-title">Option B: GitHub Actions (PR / automated commit)</h2>
              <p className="meta-copy">
                Authorize PortFlow&apos;s workflow to write only to your configured destination files using a GitHub Actions secret.
              </p>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(portfolioCfg.explicitOptIn)}
                  onChange={(e) => {
                    onUpdateIntegrationSection('portfolio', {
                      ...portfolioCfg,
                      explicitOptIn: e.target.checked,
                    })
                    onUpdateIntegrationSection('readme', {
                      ...readmeCfg,
                      explicitOptIn: e.target.checked,
                    })
                    onUpdateIntegrationSection('automation', {
                      ...autoCfg,
                      explicitOptIn: e.target.checked,
                    })
                  }}
                />
                <span>I approve updating only the configured portfolio data and README section via GitHub Actions</span>
              </label>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  downloadBlobFile('portflow.config.json', configExport.json, 'application/json')
                  setDownloadNotice('Downloaded portflow.config.json with your selected projects and custom descriptions.')
                }}
              >
                Download portflow.config.json
              </button>
            </div>
          </div>

          {downloadNotice && (
            <div className="notice-banner" role="status" aria-live="polite">
              {downloadNotice}
            </div>
          )}

          <details className="advanced-disclosure">
            <summary className="advanced-summary">One-time website snippet &amp; workflow setup details</summary>
            <div className="advanced-body">
              <strong className="compact-row-title">{guide.title}</strong>
              <ol style={{ margin: 0, paddingLeft: 20 }}>
                {guide.steps.map((s) => (
                  <li key={s} className="meta-copy">{s}</li>
                ))}
              </ol>
              <pre className="code-block">
                <code>{guide.snippet}</code>
              </pre>
            </div>
          </details>
        </article>
      )}

      {step === 6 && (
        <article className="surface-card">
          <div>
            <h1 className="section-title">Optional automatic updates</h1>
            <p className="body-copy">
              Whenever you create a new GitHub repository and add your chosen topic ({autoCfg.inclusionTopic || 'portfolio'}), PortFlow can add it to your connected destinations during the next scheduled sync.
            </p>
            <p className="meta-copy">
              Scheduled GitHub Actions run periodically (for example every 6 hours, best-effort — not instantaneously on repository creation). Your manual customizations stay preserved.
            </p>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={autoCfg.enabled}
              onChange={(e) =>
                onUpdateIntegrationSection('automation', { ...autoCfg, enabled: e.target.checked })
              }
            />
            <span>Enable scheduled automatic synchronization via GitHub Actions</span>
          </label>

          <div className="two-col-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="onb-auto-topic">
                Inclusion topic
              </label>
              <input
                id="onb-auto-topic"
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
              <label className="field-label" htmlFor="onb-auto-cron">
                Synchronization frequency
              </label>
              <select
                id="onb-auto-cron"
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
              <label className="field-label" htmlFor="onb-auto-inc">
                Always include repositories (comma-separated)
              </label>
              <input
                id="onb-auto-inc"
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
              <label className="field-label" htmlFor="onb-auto-exc">
                Never include repositories (comma-separated)
              </label>
              <input
                id="onb-auto-exc"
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

          <details className="advanced-disclosure">
            <summary className="advanced-summary">Advanced setup (GitHub Actions YAML, secret permissions &amp; CLI)</summary>
            <div className="advanced-body">
              <p className="meta-copy">
                Add secret PORTFLOW_SYNC_TOKEN (fine-grained token scoped strictly to Contents Read &amp; write on your portfolio and profile repos) and repository variable PORTFLOW_SYNC_ENABLED=true. Run immediately anytime via GitHub Actions → Run workflow.
              </p>
              <div className="compact-row-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => downloadBlobFile('portflow.config.json', configExport.json, 'application/json')}
                >
                  Download portflow.config.json
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => downloadBlobFile('portflow-sync.yml', workflowYaml, 'text/yaml')}
                >
                  Download portflow-sync.yml
                </button>
              </div>
              <pre className="code-block">
                <code>{workflowYaml}</code>
              </pre>
            </div>
          </details>
        </article>
      )}

      <footer className="onboarding-footer">
        <button
          type="button"
          className="secondary-button"
          onClick={handleBack}
          disabled={step === 1}
        >
          Back
        </button>

        <button type="button" className="primary-button" onClick={handleNext}>
          {step < 6 ? 'Continue' : 'Finish setup'}
        </button>
      </footer>
    </section>
  )
}
