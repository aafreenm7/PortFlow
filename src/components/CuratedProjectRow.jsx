import { useState } from 'react'
import { safeHttpsUrl } from '../services/github.js'

export function CuratedProjectRow({
  project,
  index,
  totalCount,
  sourceRepo,
  hasPortfolioDest,
  hasReadmeDest,
  onUpdate,
  onReset,
  onMove,
  onRemove,
}) {
  const [expanded, setExpanded] = useState(false)
  const [homepageDraft, setHomepageDraft] = useState(project.homepage ?? '')

  const targetSummaryParts = []
  if (project.destinations?.portfolio !== false && hasPortfolioDest) targetSummaryParts.push('Portfolio')
  if (project.destinations?.readme !== false && hasReadmeDest) targetSummaryParts.push('GitHub README')
  const homepageInvalid = homepageDraft.trim().length > 0 && !safeHttpsUrl(homepageDraft)

  function handleDemoChange(rawValue) {
    setHomepageDraft(rawValue)
    const trimmed = rawValue.trim()
    if (!trimmed) {
      onUpdate(project.id, { homepage: null })
      return
    }
    const safe = safeHttpsUrl(trimmed)
    if (safe) {
      onUpdate(project.id, { homepage: safe })
    }
  }

  return (
    <li className="compact-row">
      <div className="compact-row-main">
        <div className="compact-row-info">
          <div className="row-between">
            <h3 className="compact-row-title">
              {index + 1}. {project.customTitle}
            </h3>
            <div className="tag-row">
              {project.featured && <span className="status-pill status-pill--accent">Featured</span>}
              {targetSummaryParts.length > 0 && (
                <span className="meta-copy">{targetSummaryParts.join(' · ')}</span>
              )}
            </div>
          </div>
          {project.customDescription && <p className="meta-copy">{project.customDescription}</p>}
          <div className="tag-row">
            {project.technologies.slice(0, 5).map((tech) => (
              <span key={tech} className="tag-chip">
                {tech}
              </span>
            ))}
            <a
              className="external-link"
              href={project.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub repository
            </a>
            {project.homepage && (
              <a
                className="external-link"
                href={project.homepage}
                target="_blank"
                rel="noopener noreferrer"
              >
                Live demo
              </a>
            )}
          </div>
        </div>

        <div className="compact-row-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => onMove(project.id, 'up')}
            disabled={index === 0}
            aria-label={`Move ${project.customTitle} up`}
          >
            Up
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => onMove(project.id, 'down')}
            disabled={index === totalCount - 1}
            aria-label={`Move ${project.customTitle} down`}
          >
            Down
          </button>
          <button
            type="button"
            className={expanded ? 'toggle-pill toggle-pill--active' : 'toggle-pill'}
            aria-expanded={expanded}
            onClick={() => setExpanded((cur) => !cur)}
          >
            {expanded ? 'Done' : 'Customize'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="sub-card">
          <div className="two-col-grid">
            <div className="field-group">
              <label className="field-label" htmlFor={`edit-title-${project.id}`}>
                Display title
              </label>
              <input
                id={`edit-title-${project.id}`}
                type="text"
                className="text-input"
                value={project.customTitle}
                onChange={(e) => onUpdate(project.id, { customTitle: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor={`edit-demo-${project.id}`}>
                Live demo URL (optional HTTPS)
              </label>
              <input
                id={`edit-demo-${project.id}`}
                type="url"
                className="text-input"
                placeholder="https://example.com"
                value={homepageDraft}
                onChange={(e) => handleDemoChange(e.target.value)}
              />
              {homepageInvalid && (
                <span className="field-error">Enter a valid https:// URL or leave blank.</span>
              )}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor={`edit-desc-${project.id}`}>
              Description
            </label>
            <textarea
              id={`edit-desc-${project.id}`}
              className="textarea-input"
              rows={2}
              value={project.customDescription}
              onChange={(e) => onUpdate(project.id, { customDescription: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor={`edit-tech-${project.id}`}>
              Technologies (comma-separated)
            </label>
            <input
              id={`edit-tech-${project.id}`}
              type="text"
              className="text-input"
              value={project.technologies.join(', ')}
              onChange={(e) => onUpdate(project.id, { technologies: e.target.value })}
            />
          </div>

          <div className="two-col-grid">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={project.destinations?.portfolio !== false}
                onChange={(e) =>
                  onUpdate(project.id, {
                    destinations: {
                      ...(project.destinations || {}),
                      portfolio: e.target.checked,
                    },
                  })
                }
              />
              <span>Show on portfolio website</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={project.destinations?.readme !== false}
                onChange={(e) =>
                  onUpdate(project.id, {
                    destinations: {
                      ...(project.destinations || {}),
                      readme: e.target.checked,
                    },
                  })
                }
              />
              <span>Show on GitHub profile README</span>
            </label>
          </div>

          <div className="row-between">
            <div className="compact-row-actions">
              <button
                type="button"
                className={project.featured ? 'toggle-pill toggle-pill--active' : 'toggle-pill'}
                aria-pressed={project.featured}
                onClick={() => onUpdate(project.id, { featured: !project.featured })}
              >
                {project.featured ? 'Featured' : 'Mark featured'}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setHomepageDraft(sourceRepo?.homepage ?? '')
                  onReset(project.id, sourceRepo ?? null)
                }}
              >
                Reset defaults
              </button>
            </div>
            <button type="button" className="text-button" onClick={() => onRemove(project.id)}>
              Remove from selection
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
