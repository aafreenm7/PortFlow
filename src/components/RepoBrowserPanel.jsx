import {
  DEFAULT_REPO_FILTERS,
  extractLanguageOptions,
  filterAndSortRepos,
  hasActiveRepoFilters,
} from '../services/repoFilters.js'
import { UI_COPY } from '../services/github.js'

export function RepoBrowserPanel({
  repos,
  filters,
  onChangeFilters,
  curatedIds,
  onToggleRepo,
  nextUrl,
  failedPageUrl,
  loadingMore,
  pageError,
  pagePresentation,
  pageRetryBlocked,
  onLoadMore,
}) {
  const languages = extractLanguageOptions(repos)
  const activeFilters = hasActiveRepoFilters(filters)
  const visibleRepos = filterAndSortRepos(repos, filters)
  const showPagination = Boolean(nextUrl || failedPageUrl)

  return (
    <div className="dashboard-stack">
      <div className="filter-bar" role="region" aria-label="Filter discovered repositories">
        <div className="field-group">
          <label className="field-label" htmlFor="repo-search">
            Search repositories
          </label>
          <input
            id="repo-search"
            type="search"
            className="text-input"
            placeholder="Name, description, language, or topic"
            value={filters.query}
            onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="repo-language">
            Language
          </label>
          <select
            id="repo-language"
            className="select-input"
            value={filters.language}
            onChange={(e) => onChangeFilters({ ...filters, language: e.target.value })}
          >
            <option value="">All languages</option>
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="repo-sort">
            Sort
          </label>
          <select
            id="repo-sort"
            className="select-input"
            value={filters.sortBy}
            onChange={(e) => onChangeFilters({ ...filters, sortBy: e.target.value })}
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name (A–Z)</option>
            <option value="stars">Most stars</option>
          </select>
        </div>

        <div className="compact-row-actions">
          <button
            type="button"
            className={filters.hasDemoOnly ? 'toggle-pill toggle-pill--active' : 'toggle-pill'}
            aria-pressed={filters.hasDemoOnly}
            onClick={() => onChangeFilters({ ...filters, hasDemoOnly: !filters.hasDemoOnly })}
          >
            Has demo
          </button>
          {activeFilters && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => onChangeFilters(DEFAULT_REPO_FILTERS)}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {visibleRepos.length === 0 ? (
        <div className="notice-banner" role="status" aria-live="polite">
          {repos.length === 0
            ? 'No public repositories found for this profile yet.'
            : 'No repositories match your current search or filter.'}
        </div>
      ) : (
        <ul className="compact-list">
          {visibleRepos.map((repo) => {
            const isSelected = curatedIds.has(repo.id)
            return (
              <li key={repo.id} className="compact-row">
                <div className="compact-row-main">
                  <div className="compact-row-info">
                    <h3 className="compact-row-title">{repo.name}</h3>
                    {repo.description && (
                      <p className="meta-copy">{repo.description}</p>
                    )}
                    <div className="tag-row">
                      {repo.language && <span className="tag-chip">{repo.language}</span>}
                      {repo.htmlUrl && (
                        <a
                          className="external-link"
                          href={repo.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          GitHub repository
                        </a>
                      )}
                      {repo.homepage && (
                        <a
                          className="external-link"
                          href={repo.homepage}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {UI_COPY.demoRepoLink}
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="compact-row-actions">
                    <button
                      type="button"
                      className={isSelected ? 'toggle-pill toggle-pill--active' : 'toggle-pill'}
                      aria-pressed={isSelected}
                      onClick={() => onToggleRepo(repo)}
                    >
                      {isSelected ? 'Selected' : 'Select'}
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {showPagination && (
        <div className="row-between">
          {pageError && (
            <div className="notice-banner notice-banner--error" role="status" aria-live="polite">
              {pagePresentation.message}
            </div>
          )}
          <button
            type="button"
            className="secondary-button"
            onClick={onLoadMore}
            disabled={loadingMore || (Boolean(pageError) && pageRetryBlocked)}
          >
            {loadingMore
              ? UI_COPY.laterPageLoading
              : pageError
                ? UI_COPY.laterPageRetryCta
                : UI_COPY.loadMoreCta}
          </button>
        </div>
      )}
    </div>
  )
}
