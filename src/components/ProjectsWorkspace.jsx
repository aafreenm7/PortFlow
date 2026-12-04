import { useState } from 'react'
import { safeHttpsUrl } from '../services/github.js'
import { buildExportDocument } from '../utils/projectSchema.js'

export function ProjectsWorkspace({
  projects,
  reposById,
  sourceUsername,
  onUpdateProject,
  onResetProject,
  onMoveProject,
  onRemoveProject,
  onClearAll,
  onOpenDashboard,
}) {
  const [copyStatus, setCopyStatus] = useState('')
  const [homepageDrafts, setHomepageDrafts] = useState({})

  const exportResult = buildExportDocument(projects, { sourceUsername })
  const visiblePreviewProjects = exportResult.document.projects

  function handleHomepageChange(project, rawValue) {
    setHomepageDrafts((current) => ({ ...current, [project.id]: rawValue }))
    const trimmed = rawValue.trim()
    if (!trimmed) {
      onUpdateProject(project.id, { homepage: null })
      return
    }
    const valid = safeHttpsUrl(trimmed)
    if (valid) {
      onUpdateProject(project.id, { homepage: valid })
    }
  }

  function handleDownloadJson() {
    if (!exportResult.validation.valid) return
    const blob = new Blob([exportResult.json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'portflow-projects.json'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setCopyStatus('Downloaded portflow-projects.json.')
  }

  async function handleCopyJson() {
    if (!exportResult.validation.valid) return
    try {
      await globalThis.navigator.clipboard.writeText(exportResult.json)
      setCopyStatus('Copied validated JSON to clipboard.')
    } catch {
      setCopyStatus('Clipboard copy unavailable; use Download JSON below.')
    }
  }

  return (
    <section className="workspace-page" aria-label="Project management workspace">
      <header className="workspace-header">
        <div>
          <p className="overview-eyebrow">Phase 3 · Curation, ordering &amp; export</p>
          <h1 className="app-title">Manage Selected Projects</h1>
          <p className="app-subtitle">
            Customize project titles, descriptions, technologies, and display order before exporting JSON. Original GitHub repository URLs remain preserved automatically.
          </p>
        </div>
        <div className="workspace-header-actions">
          <button type="button" className="secondary-button workspace-action-btn" onClick={onOpenDashboard}>
            Browse repositories
          </button>
          {projects.length > 0 && (
            <button type="button" className="secondary-button workspace-action-btn" onClick={onClearAll}>
              Clear selection ({projects.length})
            </button>
          )}
        </div>
      </header>

      {projects.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-heading">No projects selected yet</h2>
          <p className="empty-body">
            Open the Dashboard, look up a public GitHub profile, and select one or more repositories to customize, reorder, preview, and export.
          </p>
          <button type="button" className="primary-button empty-cta" onClick={onOpenDashboard}>
            Open Dashboard
          </button>
        </div>
      ) : (
        <div className="projects-layout">
          <div className="projects-editor-column">
            <div className="section-heading-row">
              <h2 className="section-heading">Selected Repositories ({projects.length})</h2>
              <span className="section-meta">{visiblePreviewProjects.length} visible in listing</span>
            </div>

            <ul className="curated-list">
              {projects.map((project, index) => {
                const draftHomepage =
                  Object.prototype.hasOwnProperty.call(homepageDrafts, project.id)
                    ? homepageDrafts[project.id]
                    : project.homepage ?? ''
                const homepageInvalid =
                  draftHomepage.trim().length > 0 && !safeHttpsUrl(draftHomepage)

                return (
                  <li key={project.id} className="curated-card">
                    <div className="curated-card-top">
                      <div>
                        <span className="status-badge">#{index + 1}</span>
                        <strong className="curated-repo-name">{project.repoName}</strong>
                      </div>
                      <div className="reorder-actions">
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => onMoveProject(project.id, 'up')}
                          disabled={index === 0}
                          aria-label={`Move ${project.customTitle} up`}
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => onMoveProject(project.id, 'down')}
                          disabled={index === projects.length - 1}
                          aria-label={`Move ${project.customTitle} down`}
                        >
                          Move down
                        </button>
                      </div>
                    </div>

                    <p className="preserved-link-row">
                      <span className="toolbar-label">GitHub Repository (preserved):</span>{' '}
                      <a
                        className="profile-link inline-link"
                        href={project.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {project.htmlUrl}
                      </a>
                    </p>

                    <div className="editor-grid">
                      <div className="toolbar-field">
                        <label className="toolbar-label" htmlFor={`title-${project.id}`}>
                          Display title
                        </label>
                        <input
                          id={`title-${project.id}`}
                          type="text"
                          className="toolbar-input"
                          value={project.customTitle}
                          onChange={(e) =>
                            onUpdateProject(project.id, { customTitle: e.target.value })
                          }
                        />
                      </div>

                      <div className="toolbar-field">
                        <label className="toolbar-label" htmlFor={`demo-${project.id}`}>
                          Live demo URL (optional HTTPS)
                        </label>
                        <input
                          id={`demo-${project.id}`}
                          type="url"
                          className="toolbar-input"
                          value={draftHomepage}
                          placeholder="https://example.com"
                          onChange={(e) => handleHomepageChange(project, e.target.value)}
                        />
                        {homepageInvalid && (
                          <span className="field-error" role="status">
                            Enter a valid https:// URL or leave blank to omit the live demo link.
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="toolbar-field">
                      <label className="toolbar-label" htmlFor={`desc-${project.id}`}>
                        Custom description
                      </label>
                      <textarea
                        id={`desc-${project.id}`}
                        className="toolbar-textarea"
                        rows={2}
                        value={project.customDescription}
                        onChange={(e) =>
                          onUpdateProject(project.id, { customDescription: e.target.value })
                        }
                      />
                    </div>

                    <div className="toolbar-field">
                      <label className="toolbar-label" htmlFor={`tech-${project.id}`}>
                        Technologies (comma-separated)
                      </label>
                      <input
                        id={`tech-${project.id}`}
                        type="text"
                        className="toolbar-input"
                        value={project.technologies.join(', ')}
                        onChange={(e) =>
                          onUpdateProject(project.id, { technologies: e.target.value })
                        }
                      />
                    </div>

                    <div className="curated-card-footer">
                      <div className="curated-toggles">
                        <button
                          type="button"
                          className={
                            project.featured
                              ? 'toggle-button toggle-button--active'
                              : 'toggle-button'
                          }
                          aria-pressed={project.featured}
                          onClick={() =>
                            onUpdateProject(project.id, { featured: !project.featured })
                          }
                        >
                          {project.featured ? 'Featured' : 'Mark featured'}
                        </button>
                        <button
                          type="button"
                          className={
                            project.visible
                              ? 'toggle-button toggle-button--active'
                              : 'toggle-button'
                          }
                          aria-pressed={project.visible}
                          onClick={() =>
                            onUpdateProject(project.id, { visible: !project.visible })
                          }
                        >
                          {project.visible ? 'Visible' : 'Hidden'}
                        </button>
                      </div>

                      <div className="curated-item-actions">
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => {
                            setHomepageDrafts((current) => {
                              const next = { ...current }
                              delete next[project.id]
                              return next
                            })
                            onResetProject(project.id, reposById.get(project.id) ?? null)
                          }}
                        >
                          Reset defaults
                        </button>
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => onRemoveProject(project.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <aside className="projects-preview-column" aria-label="Selected project preview and JSON export">
            <section className="preview-panel">
              <div className="section-heading-row">
                <h2 className="section-heading">Ordered Listing Preview</h2>
                <span className="section-meta">{visiblePreviewProjects.length} shown</span>
              </div>

              {visiblePreviewProjects.length === 0 ? (
                <p className="app-subtitle">
                  All selected projects are currently marked Hidden. Toggle Visible on at least one project to include it in exports.
                </p>
              ) : (
                <ul className="preview-card-list">
                  {visiblePreviewProjects.map((item) => (
                    <li key={item.id} className="preview-card">
                      <div className="preview-card-header">
                        <h3 className="repo-name">{item.customTitle}</h3>
                        {item.featured && <span className="status-badge">Featured</span>}
                      </div>
                      {item.customDescription && (
                        <p className="repo-description">{item.customDescription}</p>
                      )}
                      {item.technologies.length > 0 && (
                        <ul className="repo-topics" aria-label="Technologies">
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

            <section className="preview-panel export-panel">
              <div className="section-heading-row">
                <h2 className="section-heading">Export Configuration JSON</h2>
                <span className={exportResult.validation.valid ? 'status-badge' : 'status-badge status-badge--error'}>
                  {exportResult.validation.valid ? `Schema v${exportResult.document.schemaVersion}` : 'Invalid'}
                </span>
              </div>

              {!exportResult.validation.valid && (
                <div className="status-banner status-banner--error">
                  {exportResult.validation.errors.join(' ')}
                </div>
              )}

              <div className="export-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={handleDownloadJson}
                  disabled={!exportResult.validation.valid}
                >
                  Download portflow-projects.json
                </button>
                <button
                  type="button"
                  className="secondary-button workspace-action-btn"
                  onClick={handleCopyJson}
                  disabled={!exportResult.validation.valid}
                >
                  Copy JSON
                </button>
              </div>

              {copyStatus && (
                <p className="status-meta" role="status" aria-live="polite">
                  {copyStatus}
                </p>
              )}

              <pre className="json-preview" aria-label="Exported project JSON">
                <code>{exportResult.json}</code>
              </pre>
            </section>
          </aside>
        </div>
      )}
    </section>
  )
}
