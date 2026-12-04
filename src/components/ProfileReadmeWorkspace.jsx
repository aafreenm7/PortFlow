import { useState } from 'react'
import {
  inspectProfileReadmeRepository,
  patchReadmeWithMarkers,
  renderProfileSectionMarkdown,
  selectReadmeProjects,
} from '../services/readmeSync.js'

export function ProfileReadmeWorkspace({
  config,
  onChangeConfig,
  curatedProjects,
  defaultUsername,
  onOpenProjects,
  onOpenAutomation,
}) {
  const [inspectStatus, setInspectStatus] = useState('idle')
  const [inspectError, setInspectError] = useState('')
  const [inspection, setInspection] = useState(null)
  const [customReadmeDraft, setCustomReadmeDraft] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [viewMode, setViewMode] = useState('rendered')

  const activeUsername = (config.username || defaultUsername || '').trim()
  const activeReadmeText = customReadmeDraft
    ? customReadmeDraft
    : inspection?.readmeExists
      ? inspection.readmeText
      : ''

  const renderedSection = renderProfileSectionMarkdown(curatedProjects, {
    layout: config.layout,
    heading: config.heading,
    maxProjects: config.maxProjects,
    showTechnologies: config.showTechnologies,
    showDemoLinks: config.showDemoLinks,
    showThumbnails: config.showThumbnails,
  })

  const previewItems = selectReadmeProjects(curatedProjects, {
    layout: config.layout,
    maxProjects: config.maxProjects,
  })

  const patchResult = patchReadmeWithMarkers({
    existingReadme: activeReadmeText,
    generatedSectionMarkdown: renderedSection,
    allowInsertWhenMissing: config.explicitOptIn,
  })

  async function handleInspect(event) {
    event.preventDefault()
    if (!activeUsername) {
      setInspectError('Enter your GitHub username first.')
      setInspectStatus('error')
      return
    }
    setInspectStatus('loading')
    setInspectError('')
    try {
      const result = await inspectProfileReadmeRepository({
        username: activeUsername,
        branchInput: config.branch,
      })
      setInspection(result)
      onChangeConfig({
        ...config,
        username: result.username,
        repoName: result.slug,
        branch: result.branch,
      })
      setInspectStatus('loaded')
    } catch (error) {
      setInspectError(error?.message || 'Unable to inspect profile README repository.')
      setInspectStatus('error')
    }
  }

  async function handleCopyMarkdown() {
    const textToCopy = patchResult.patchedReadme ?? renderedSection
    try {
      await globalThis.navigator.clipboard.writeText(textToCopy)
      setActionNotice(
        patchResult.patchedReadme
          ? 'Copied full marker-patched README Markdown.'
          : 'Copied generated projects Markdown section.',
      )
    } catch {
      setActionNotice('Clipboard unavailable; copy directly from the preview below.')
    }
  }

  function handleDownloadReadme() {
    const content = patchResult.patchedReadme ?? renderedSection
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = patchResult.patchedReadme ? 'README.md' : 'portflow-profile-section.md'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setActionNotice(`Downloaded ${link.download}.`)
  }

  return (
    <section className="workspace-page" aria-label="GitHub profile README workspace">
      <header className="workspace-header">
        <div>
          <p className="overview-eyebrow">Phase 5 · GitHub profile README</p>
          <h1 className="app-title">Managed Profile README Section</h1>
          <p className="app-subtitle">
            Generate GitHub-compatible project sections inside PORTFLOW markers while keeping your bio, badges, stats, and unrelated sections untouched.
          </p>
        </div>
        <div className="workspace-header-actions">
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenProjects}>
            Edit projects ({curatedProjects.length})
          </button>
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenAutomation}>
            Automation settings
          </button>
        </div>
      </header>

      <div className="projects-layout">
        <div className="projects-editor-column">
          <form className="preview-panel" onSubmit={handleInspect} noValidate>
            <h2 className="section-heading">1. Profile README Repository</h2>
            <div className="editor-grid">
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="readme-username">
                  GitHub username (username/username repo)
                </label>
                <input
                  id="readme-username"
                  type="text"
                  className="toolbar-input"
                  placeholder="aafreenm7"
                  value={config.username || defaultUsername || ''}
                  onChange={(e) => onChangeConfig({ ...config, username: e.target.value })}
                />
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="readme-branch">
                  Target branch
                </label>
                <input
                  id="readme-branch"
                  type="text"
                  className="toolbar-input"
                  value={config.branch}
                  onChange={(e) => onChangeConfig({ ...config, branch: e.target.value })}
                />
              </div>
            </div>

            <div className="export-actions">
              <button type="submit" className="primary-button" disabled={inspectStatus === 'loading'}>
                {inspectStatus === 'loading' ? 'Checking…' : 'Check profile README'}
              </button>
              <button
                type="button"
                className="secondary-button workspace-action-btn"
                onClick={() => onChangeConfig({ ...config, username: 'aafreenm7', branch: 'main' })}
              >
                Use reference (aafreenm7)
              </button>
            </div>

            {inspectStatus === 'error' && inspectError && (
              <div className="status-banner status-banner--error">{inspectError}</div>
            )}

            {inspection && !inspection.repoExists && (
              <div className="status-banner">
                <span className="status-badge">Not found</span> Profile repository <strong>{inspection.slug}</strong> does not exist yet. Create a public GitHub repository named <code>{inspection.slug}</code> with a <code>README.md</code>, add <code>&lt;!-- PORTFLOW:START --&gt;</code> and <code>&lt;!-- PORTFLOW:END --&gt;</code>, and check again.
              </div>
            )}

            {inspection && inspection.repoExists && (
              <div className="inspection-box" role="status" aria-live="polite">
                <div className="section-heading-row">
                  <strong>{inspection.slug} ({inspection.branch})</strong>
                  <span className="status-badge">
                    {inspection.readmeExists ? `Markers: ${inspection.markerInfo.status}` : 'README missing'}
                  </span>
                </div>
                <p className="status-meta">
                  {inspection.readmeExists
                    ? inspection.markerInfo.message
                    : 'Repository exists, but README.md was not found on this branch.'}
                </p>
              </div>
            )}
          </form>

          <section className="preview-panel">
            <h2 className="section-heading">2. Layout &amp; Marker Settings</h2>
            <div className="editor-grid">
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="readme-layout">
                  Project layout
                </label>
                <select
                  id="readme-layout"
                  className="toolbar-select"
                  value={config.layout}
                  onChange={(e) => onChangeConfig({ ...config, layout: e.target.value })}
                >
                  <option value="compact">Compact List</option>
                  <option value="table">Markdown Table</option>
                  <option value="featured">Featured Projects</option>
                </select>
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="readme-heading">
                  Section heading
                </label>
                <input
                  id="readme-heading"
                  type="text"
                  className="toolbar-input"
                  value={config.heading}
                  onChange={(e) => onChangeConfig({ ...config, heading: e.target.value })}
                />
              </div>
            </div>

            <div className="editor-grid">
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="readme-max">
                  Maximum project count
                </label>
                <input
                  id="readme-max"
                  type="number"
                  min={1}
                  max={24}
                  className="toolbar-input"
                  value={config.maxProjects}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      maxProjects: Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                    })
                  }
                />
              </div>
            </div>

            <div className="curated-toggles">
              <button
                type="button"
                className={config.showTechnologies ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={config.showTechnologies}
                onClick={() =>
                  onChangeConfig({ ...config, showTechnologies: !config.showTechnologies })
                }
              >
                Include technologies
              </button>
              <button
                type="button"
                className={config.showDemoLinks ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={config.showDemoLinks}
                onClick={() =>
                  onChangeConfig({ ...config, showDemoLinks: !config.showDemoLinks })
                }
              >
                Include live demos
              </button>
              <button
                type="button"
                className={config.showThumbnails ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={config.showThumbnails}
                onClick={() =>
                  onChangeConfig({ ...config, showThumbnails: !config.showThumbnails })
                }
              >
                Include thumbnails/GIFs
              </button>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={config.explicitOptIn}
                onChange={(e) =>
                  onChangeConfig({ ...config, explicitOptIn: e.target.checked })
                }
              />
              <span>
                Approve one-time PORTFLOW marker insertion (if missing) and explicitly authorize managed-section updates
              </span>
            </label>

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="readme-paste-test">
                Optional existing README.md input (for local marker safety &amp; before/after check)
              </label>
              <textarea
                id="readme-paste-test"
                className="toolbar-textarea"
                rows={4}
                value={customReadmeDraft}
                onChange={(e) => setCustomReadmeDraft(e.target.value)}
                placeholder="Paste a README.md to verify marker preservation or leave blank to use inspected GitHub README."
              />
            </div>
          </section>
        </div>

        <aside className="projects-preview-column" aria-label="README preview and export">
          <section className="preview-panel">
            <div className="section-heading-row">
              <h2 className="section-heading">3. Preview &amp; Export</h2>
              <span className="status-badge">
                {patchResult.status === 'unchanged'
                  ? 'No-op (Identical)'
                  : patchResult.status === 'malformed'
                    ? 'Blocked (Malformed markers)'
                    : patchResult.status}
              </span>
            </div>

            {patchResult.error && (
              <div
                className={
                  patchResult.status === 'malformed'
                    ? 'status-banner status-banner--error'
                    : 'status-banner'
                }
              >
                {patchResult.error}
              </div>
            )}

            <div className="curated-toggles">
              <button
                type="button"
                className={viewMode === 'rendered' ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={viewMode === 'rendered'}
                onClick={() => setViewMode('rendered')}
              >
                Rendered section
              </button>
              <button
                type="button"
                className={viewMode === 'markdown' ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={viewMode === 'markdown'}
                onClick={() => setViewMode('markdown')}
              >
                Markdown source
              </button>
              <button
                type="button"
                className={viewMode === 'diff' ? 'toggle-button toggle-button--active' : 'toggle-button'}
                aria-pressed={viewMode === 'diff'}
                onClick={() => setViewMode('diff')}
              >
                Before / After
              </button>
            </div>

            <div className="export-actions">
              <button
                type="button"
                className="primary-button"
                onClick={handleDownloadReadme}
                disabled={patchResult.status === 'malformed' || patchResult.identicalContent}
              >
                {patchResult.identicalContent
                  ? 'Up to date (0 writes needed)'
                  : 'Download Markdown'}
              </button>
              <button
                type="button"
                className="secondary-button workspace-action-btn"
                onClick={handleCopyMarkdown}
                disabled={patchResult.status === 'malformed'}
              >
                Copy Markdown
              </button>
            </div>

            {actionNotice && (
              <p className="status-meta" role="status" aria-live="polite">
                {actionNotice}
              </p>
            )}

            {viewMode === 'rendered' && (
              <div className="inspection-box">
                <h3 className="section-heading">{config.heading || 'Featured Projects'}</h3>
                {previewItems.length === 0 ? (
                  <p className="app-subtitle">Select projects in the Projects tab to populate this section.</p>
                ) : (
                  <ul className="preview-card-list">
                    {previewItems.map((item) => (
                      <li key={item.id} className="preview-card">
                        <strong>{item.customTitle}</strong>
                        {item.customDescription && (
                          <p className="repo-description">{item.customDescription}</p>
                        )}
                        {config.showTechnologies && item.technologies.length > 0 && (
                          <p className="status-meta">Tech: {item.technologies.join(', ')}</p>
                        )}
                        <div className="preview-links">
                          <a
                            className="profile-link inline-link"
                            href={item.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            GitHub
                          </a>
                          {config.showDemoLinks && item.homepage && (
                            <a
                              className="demo-link"
                              href={item.homepage}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Live Demo
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {viewMode === 'markdown' && (
              <pre className="json-preview" aria-label="Generated README Markdown">
                <code>{patchResult.patchedReadme ?? renderedSection}</code>
              </pre>
            )}

            {viewMode === 'diff' && (
              <div className="editor-grid">
                <div>
                  <p className="toolbar-label">Before (Current README)</p>
                  <pre className="json-preview">
                    <code>{activeReadmeText || '(No existing README loaded)'}</code>
                  </pre>
                </div>
                <div>
                  <p className="toolbar-label">After (Patched inside markers only)</p>
                  <pre className="json-preview">
                    <code>{patchResult.patchedReadme ?? renderedSection}</code>
                  </pre>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </section>
  )
}
