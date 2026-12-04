import { UI_COPY } from '../services/github.js'

export function DashboardToolbar({
  filters,
  languages,
  hasActiveFilters,
  onQueryChange,
  onLanguageChange,
  onToggleDemoOnly,
  onSortChange,
  onClearTopic,
  onClearFilters,
}) {
  return (
    <section className="dashboard-toolbar" aria-label="Filter and sort repositories">
      <div className="toolbar-grid">
        <div className="toolbar-field toolbar-field--search">
          <label className="toolbar-label" htmlFor="repo-filter-query">
            Filter loaded repositories
          </label>
          <input
            id="repo-filter-query"
            type="search"
            className="toolbar-input"
            value={filters.query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search name, description, language, or topic"
            autoComplete="off"
          />
        </div>

        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="repo-filter-language">
            Language
          </label>
          <select
            id="repo-filter-language"
            className="toolbar-select"
            value={filters.language}
            onChange={(event) => onLanguageChange(event.target.value)}
          >
            <option value="">All languages</option>
            {languages.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="repo-sort-by">
            Sort by
          </label>
          <select
            id="repo-sort-by"
            className="toolbar-select"
            value={filters.sortBy}
            onChange={(event) => onSortChange(event.target.value)}
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name (A–Z)</option>
            <option value="stars">Most stars</option>
          </select>
        </div>

        <div className="toolbar-field toolbar-field--actions">
          <span className="toolbar-label" aria-hidden="true">
            Options
          </span>
          <div className="toolbar-buttons">
            <button
              type="button"
              className={
                filters.hasDemoOnly
                  ? 'toggle-button toggle-button--active'
                  : 'toggle-button'
              }
              aria-pressed={filters.hasDemoOnly}
              onClick={onToggleDemoOnly}
            >
              Has live demo
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                className="secondary-button toolbar-clear-button"
                onClick={onClearFilters}
              >
                {UI_COPY.clearFiltersCta}
              </button>
            )}
          </div>
        </div>
      </div>

      {filters.topic && (
        <div className="active-topic-bar" role="status" aria-live="polite">
          <span className="active-topic-label">Topic filter:</span>
          <button
            type="button"
            className="topic-chip topic-chip--button topic-chip--active"
            aria-pressed="true"
            onClick={onClearTopic}
          >
            {filters.topic} ×
          </button>
        </div>
      )}
    </section>
  )
}
