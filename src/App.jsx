import { useState } from 'react'
import {
  appendUniqueRepos,
  fetchGitHubRepos,
  fetchGitHubReposPage,
  getErrorPresentation,
  getProfileInitials,
  GitHubApiError,
  isRateLimitRetryDisabled,
  lookupGitHubUser,
  UI_COPY,
} from './services/github.js'
import {
  DEFAULT_REPO_FILTERS,
  extractLanguageOptions,
  filterAndSortRepos,
  formatRepoUpdatedDate,
  hasActiveRepoFilters,
  toggleTopicFilter,
} from './services/repoFilters.js'
import { OverviewPage } from './components/OverviewPage.jsx'
import { DashboardToolbar } from './components/DashboardToolbar.jsx'
import { ProjectsWorkspace } from './components/ProjectsWorkspace.jsx'
import { PortfolioWorkspace } from './components/PortfolioWorkspace.jsx'
import { ProfileReadmeWorkspace } from './components/ProfileReadmeWorkspace.jsx'
import { AutomationWorkspace } from './components/AutomationWorkspace.jsx'
import {
  clearSelectedProjects,
  loadCuratedProjects,
  mergeSyncedRepositories,
  moveProjectOrder,
  resetProjectOverrides,
  saveCuratedProjects,
  selectMultipleProjects,
  toggleProjectSelection,
  updateProjectOverride,
} from './services/projectStore.js'
import {
  loadIntegrationConfig,
  saveIntegrationConfig,
} from './services/integrationConfig.js'
import './App.css'

export function App() {
  const [activeView, setActiveView] = useState('overview')
  const [curatedProjects, setCuratedProjects] = useState(() => loadCuratedProjects().projects)
  const [savedSourceUsername, setSavedSourceUsername] = useState(
    () => loadCuratedProjects().sourceUsername,
  )
  const [integrationConfig, setIntegrationConfig] = useState(() => loadIntegrationConfig())
  const [usernameInput, setUsernameInput] = useState('')
  const [submittedUsername, setSubmittedUsername] = useState('')
  const [status, setStatus] = useState('idle')
  const [profile, setProfile] = useState(null)
  const [repos, setRepos] = useState([])
  const [nextUrl, setNextUrl] = useState(null)
  const [lookupError, setLookupError] = useState(null)
  const [repoError, setRepoError] = useState(null)
  const [repoLoading, setRepoLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [pageError, setPageError] = useState(null)
  const [failedPageUrl, setFailedPageUrl] = useState(null)
  const [rateLimitWarning, setRateLimitWarning] = useState(false)
  const [filters, setFilters] = useState(DEFAULT_REPO_FILTERS)

  async function runLookup(targetUsername) {
    const trimmed = targetUsername.trim()
    if (!trimmed) {
      setProfile(null)
      setRepos([])
      setNextUrl(null)
      setRepoError(null)
      setPageError(null)
      setFailedPageUrl(null)
      setRateLimitWarning(false)
      setFilters(DEFAULT_REPO_FILTERS)
      setLookupError(new GitHubApiError({ kind: 'not_found', status: 404 }))
      setStatus('error')
      return
    }

    const hadActiveRateLimit =
      lookupError?.kind === 'rate_limit' ||
      repoError?.kind === 'rate_limit' ||
      pageError?.kind === 'rate_limit'
    const isDifferentDuringLimit =
      hadActiveRateLimit && trimmed.toLowerCase() !== submittedUsername.toLowerCase()

    setSubmittedUsername(trimmed)
    setProfile(null)
    setRepos([])
    setNextUrl(null)
    setLookupError(null)
    setRepoError(null)
    setPageError(null)
    setFailedPageUrl(null)
    setLoadingMore(false)
    setFilters(DEFAULT_REPO_FILTERS)
    setRateLimitWarning(isDifferentDuringLimit)
    setStatus('loading')

    try {
      const result = await lookupGitHubUser(trimmed)
      setProfile(result.profile)
      setRepos(result.repos)
      setNextUrl(result.nextUrl)
      setRepoError(result.repoError)
      setSavedSourceUsername(result.profile.login)
      updateCuratedProjects(
        (current) => mergeSyncedRepositories(current, result.repos),
        result.profile.login,
      )
      setStatus('loaded')
    } catch (error) {
      setProfile(null)
      setRepos([])
      setNextUrl(null)
      setRepoError(null)
      setLookupError(
        error instanceof GitHubApiError
          ? error
          : new GitHubApiError({ kind: 'api_error' }),
      )
      setStatus('error')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    await runLookup(usernameInput)
  }

  function handlePreviewSample() {
    setUsernameInput('aafreenm7')
    setActiveView('dashboard')
    void runLookup('aafreenm7')
  }

  async function handleRetryRepos() {
    if (!submittedUsername || repoLoading) return
    if (isRateLimitRetryDisabled(repoError)) return
    setRepoLoading(true)
    setRepoError(null)
    try {
      const result = await fetchGitHubRepos(submittedUsername)
      setRepos(result.repos)
      setNextUrl(result.nextUrl)
      updateCuratedProjects((current) => mergeSyncedRepositories(current, result.repos))
    } catch (error) {
      setRepoError(
        error instanceof GitHubApiError
          ? error
          : new GitHubApiError({ kind: 'api_error' }),
      )
    } finally {
      setRepoLoading(false)
    }
  }

  async function handleLoadPage() {
    const targetPageUrl = failedPageUrl || nextUrl
    if (!targetPageUrl || loadingMore) return
    if (pageError && isRateLimitRetryDisabled(pageError)) return

    setLoadingMore(true)
    setPageError(null)
    try {
      const result = await fetchGitHubReposPage(targetPageUrl)
      setRepos((current) => {
        const merged = appendUniqueRepos(current, result.repos)
        updateCuratedProjects((selected) => mergeSyncedRepositories(selected, merged))
        return merged
      })
      setNextUrl(result.nextUrl)
      setFailedPageUrl(null)
    } catch (error) {
      setFailedPageUrl(targetPageUrl)
      setPageError(
        error instanceof GitHubApiError
          ? error
          : new GitHubApiError({ kind: 'api_error' }),
      )
    } finally {
      setLoadingMore(false)
    }
  }

  const lookupPresentation = getErrorPresentation(lookupError, { scope: 'lookup' })
  const repoPresentation = getErrorPresentation(repoError, { scope: 'repos' })
  const pagePresentation = getErrorPresentation(pageError, { scope: 'page' })
  const lookupRetryBlocked = isRateLimitRetryDisabled(lookupError)
  const repoRetryBlocked = isRateLimitRetryDisabled(repoError)
  const pageRetryBlocked = isRateLimitRetryDisabled(pageError)
  const activeRateLimit =
    lookupError?.kind === 'rate_limit' ||
    repoError?.kind === 'rate_limit' ||
    pageError?.kind === 'rate_limit'
  const showSharedLimitHint =
    activeRateLimit &&
    usernameInput.trim().length > 0 &&
    usernameInput.trim().toLowerCase() !== submittedUsername.toLowerCase()
  const showPaginationControl = Boolean(nextUrl || failedPageUrl)

  function updateCuratedProjects(updater, nextSourceUsername = savedSourceUsername) {
    setCuratedProjects((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater
      saveCuratedProjects({
        projects: next,
        sourceUsername: nextSourceUsername,
      })
      return next
    })
  }

  function updateIntegrationSection(section, nextValue) {
    setIntegrationConfig((current) => {
      const updated = {
        ...current,
        [section]: nextValue,
      }
      saveIntegrationConfig(updated)
      return updated
    })
  }

  const languageOptions = extractLanguageOptions(repos)
  const activeFilters = hasActiveRepoFilters(filters)
  const visibleRepos = filterAndSortRepos(repos, filters)
  const curatedIds = new Set(curatedProjects.map((project) => project.id))
  const reposById = new Map(repos.map((repo) => [repo.id, repo]))

  return (
    <div className="app-frame">
      <nav className="top-nav" aria-label="Primary navigation">
        <div className="top-nav-inner">
          <span className="brand-wordmark">PortFlow</span>
          <div className="nav-tabs">
            <button
              type="button"
              className={activeView === 'overview' ? 'nav-tab nav-tab--active' : 'nav-tab'}
              aria-current={activeView === 'overview' ? 'page' : undefined}
              onClick={() => setActiveView('overview')}
            >
              {UI_COPY.navOverview}
            </button>
            <button
              type="button"
              className={activeView === 'dashboard' ? 'nav-tab nav-tab--active' : 'nav-tab'}
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              onClick={() => setActiveView('dashboard')}
            >
              {UI_COPY.navDashboard}
            </button>
            <button
              type="button"
              className={activeView === 'projects' ? 'nav-tab nav-tab--active' : 'nav-tab'}
              aria-current={activeView === 'projects' ? 'page' : undefined}
              onClick={() => setActiveView('projects')}
            >
              {UI_COPY.navProjects} ({curatedProjects.length})
            </button>
            <button
              type="button"
              className={activeView === 'portfolio' ? 'nav-tab nav-tab--active' : 'nav-tab'}
              aria-current={activeView === 'portfolio' ? 'page' : undefined}
              onClick={() => setActiveView('portfolio')}
            >
              {UI_COPY.navPortfolio}
            </button>
            <button
              type="button"
              className={activeView === 'readme' ? 'nav-tab nav-tab--active' : 'nav-tab'}
              aria-current={activeView === 'readme' ? 'page' : undefined}
              onClick={() => setActiveView('readme')}
            >
              {UI_COPY.navReadme}
            </button>
            <button
              type="button"
              className={activeView === 'automation' ? 'nav-tab nav-tab--active' : 'nav-tab'}
              aria-current={activeView === 'automation' ? 'page' : undefined}
              onClick={() => setActiveView('automation')}
            >
              {UI_COPY.navAutomation}
            </button>
          </div>
        </div>
      </nav>

      <main className="app-shell">
        {activeView === 'overview' ? (
          <OverviewPage
            onOpenDashboard={() => setActiveView('dashboard')}
            onPreviewSample={handlePreviewSample}
          />
        ) : activeView === 'projects' ? (
          <ProjectsWorkspace
            projects={curatedProjects}
            reposById={reposById}
            sourceUsername={profile?.login || savedSourceUsername}
            onUpdateProject={(projectId, patch) =>
              updateCuratedProjects((current) => updateProjectOverride(current, projectId, patch))
            }
            onResetProject={(projectId, sourceRepo) =>
              updateCuratedProjects((current) => resetProjectOverrides(current, projectId, sourceRepo))
            }
            onMoveProject={(projectId, direction) =>
              updateCuratedProjects((current) => moveProjectOrder(current, projectId, direction))
            }
            onRemoveProject={(projectId) =>
              updateCuratedProjects((current) => current.filter((item) => item.id !== projectId))
            }
            onClearAll={() => updateCuratedProjects(clearSelectedProjects())}
            onOpenDashboard={() => setActiveView('dashboard')}
          />
        ) : activeView === 'portfolio' ? (
          <PortfolioWorkspace
            config={integrationConfig.portfolio}
            onChangeConfig={(nextPortfolio) => updateIntegrationSection('portfolio', nextPortfolio)}
            curatedProjects={curatedProjects}
            availableRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'readme' ? (
          <ProfileReadmeWorkspace
            config={integrationConfig.readme}
            onChangeConfig={(nextReadme) => updateIntegrationSection('readme', nextReadme)}
            curatedProjects={curatedProjects}
            defaultUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'automation' ? (
          <AutomationWorkspace
            integrationConfig={integrationConfig}
            onChangeAutomation={(nextAuto) => updateIntegrationSection('automation', nextAuto)}
            loadedRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenPortfolio={() => setActiveView('portfolio')}
            onOpenReadme={() => setActiveView('readme')}
          />
        ) : (
          <>
            <header className="lookup-header">
              <h1 className="app-title">{UI_COPY.idleHeading}</h1>
              <p className="app-subtitle">{UI_COPY.dashboardIdleBody}</p>

              <form className="lookup-form" onSubmit={handleSubmit} noValidate>
                <label className="sr-only" htmlFor="github-username">
                  GitHub username
                </label>
                <input
                  id="github-username"
                  name="username"
                  type="text"
                  className="lookup-input"
                  value={usernameInput}
                  onChange={(event) => setUsernameInput(event.target.value)}
                  placeholder="e.g. aafreenm7"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button type="submit" className="primary-button" disabled={status === 'loading'}>
                  {UI_COPY.dashboardPrimaryCta}
                </button>
              </form>

              {(showSharedLimitHint || rateLimitWarning) && (
                <p className="shared-limit-note" role="status" aria-live="polite">
                  <span className="status-badge">Notice</span> GitHub&apos;s unauthenticated API limit is shared across lookups, so searching a different username may still be limited.
                </p>
              )}
            </header>

            <div className="status-region" role="status" aria-live="polite">
              {status === 'loading' && (
                <p className="status-banner">
                  <span className="status-badge">Loading</span> {UI_COPY.initialLoading}
                </p>
              )}
              {status === 'error' && lookupError && (
                <div className="status-banner status-banner--error">
                  <p className="status-message">
                    <span className="status-badge status-badge--error">Error</span> {lookupPresentation.message}
                  </p>
                  {lookupPresentation.meta && (
                    <p className="status-meta">{lookupPresentation.meta}</p>
                  )}
                  {lookupError.kind !== 'not_found' && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => runLookup(submittedUsername || usernameInput)}
                      disabled={lookupRetryBlocked}
                    >
                      Retry search
                    </button>
                  )}
                </div>
              )}
            </div>

            {profile && (
              <section className="profile-summary" aria-label="GitHub profile summary">
                <div className="profile-avatar-wrap">
                  {profile.avatarUrl ? (
                    <img
                      className="profile-avatar"
                      src={profile.avatarUrl}
                      alt={`${profile.name || profile.login} avatar`}
                      width="64"
                      height="64"
                    />
                  ) : activeView === 'portfolio' ? (
          <PortfolioWorkspace
            config={integrationConfig.portfolio}
            onChangeConfig={(nextPortfolio) => updateIntegrationSection('portfolio', nextPortfolio)}
            curatedProjects={curatedProjects}
            availableRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'readme' ? (
          <ProfileReadmeWorkspace
            config={integrationConfig.readme}
            onChangeConfig={(nextReadme) => updateIntegrationSection('readme', nextReadme)}
            curatedProjects={curatedProjects}
            defaultUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'automation' ? (
          <AutomationWorkspace
            integrationConfig={integrationConfig}
            onChangeAutomation={(nextAuto) => updateIntegrationSection('automation', nextAuto)}
            loadedRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenPortfolio={() => setActiveView('portfolio')}
            onOpenReadme={() => setActiveView('readme')}
          />
        ) : (
                    <div className="profile-initials" aria-hidden="true">
                      {getProfileInitials(profile.name, profile.login)}
                    </div>
                  )}
                </div>
                <div className="profile-details">
                  {profile.name && <h2 className="profile-name">{profile.name}</h2>}
                  <p className="profile-login">@{profile.login}</p>
                  {profile.bio && <p className="profile-bio">{profile.bio}</p>}
                  <a
                    className="profile-link"
                    href={profile.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View ${profile.login} profile on GitHub`}
                  >
                    {UI_COPY.profileExternalLink}
                  </a>
                </div>
              </section>
            )}

            {profile && status === 'loaded' && (
              <section className="repo-section" aria-label="Public repositories">
                {repoError ? (
                  <div className="status-banner status-banner--error" role="status" aria-live="polite">
                    <p className="status-message">
                      <span className="status-badge status-badge--error">Error</span> {repoPresentation.message}
                    </p>
                    {repoPresentation.meta && (
                      <p className="status-meta">{repoPresentation.meta}</p>
                    )}
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleRetryRepos}
                      disabled={repoLoading || repoRetryBlocked}
                    >
                      {repoLoading ? UI_COPY.laterPageLoading : UI_COPY.laterPageRetryCta}
                    </button>
                  </div>
                ) : repos.length === 0 ? (
                  <div className="empty-state">
                    <h2 className="empty-heading">{UI_COPY.emptyHeading}</h2>
                    <p className="empty-body">{UI_COPY.emptyBody}</p>
                  </div>
                ) : activeView === 'portfolio' ? (
          <PortfolioWorkspace
            config={integrationConfig.portfolio}
            onChangeConfig={(nextPortfolio) => updateIntegrationSection('portfolio', nextPortfolio)}
            curatedProjects={curatedProjects}
            availableRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'readme' ? (
          <ProfileReadmeWorkspace
            config={integrationConfig.readme}
            onChangeConfig={(nextReadme) => updateIntegrationSection('readme', nextReadme)}
            curatedProjects={curatedProjects}
            defaultUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'automation' ? (
          <AutomationWorkspace
            integrationConfig={integrationConfig}
            onChangeAutomation={(nextAuto) => updateIntegrationSection('automation', nextAuto)}
            loadedRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenPortfolio={() => setActiveView('portfolio')}
            onOpenReadme={() => setActiveView('readme')}
          />
        ) : (
                  <>
                    <DashboardToolbar
                      filters={filters}
                      languages={languageOptions}
                      hasActiveFilters={activeFilters}
                      onQueryChange={(query) =>
                        setFilters((current) => ({ ...current, query }))
                      }
                      onLanguageChange={(language) =>
                        setFilters((current) => ({ ...current, language }))
                      }
                      onToggleDemoOnly={() =>
                        setFilters((current) => ({
                          ...current,
                          hasDemoOnly: !current.hasDemoOnly,
                        }))
                      }
                      onSortChange={(sortBy) =>
                        setFilters((current) => ({ ...current, sortBy }))
                      }
                      onClearTopic={() =>
                        setFilters((current) => ({ ...current, topic: '' }))
                      }
                      onClearFilters={() => setFilters(DEFAULT_REPO_FILTERS)}
                    />

                    <div className="selection-bar" aria-label="Project selection controls">
                      <span className="selection-summary">
                        {curatedProjects.length} {curatedProjects.length === 1 ? 'project' : 'projects'} selected for portfolio
                      </span>
                      <div className="selection-bar-actions">
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() =>
                            updateCuratedProjects((current) =>
                              selectMultipleProjects(current, visibleRepos),
                            )
                          }
                          disabled={visibleRepos.length === 0}
                        >
                          Select visible ({visibleRepos.length})
                        </button>
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => setActiveView('projects')}
                        >
                          Manage selected ({curatedProjects.length})
                        </button>
                        {curatedProjects.length > 0 && (
                          <button
                            type="button"
                            className="secondary-button compact-btn"
                            onClick={() => updateCuratedProjects(clearSelectedProjects())}
                          >
                            Clear selection
                          </button>
                        )}
                      </div>
                    </div>

                    {activeFilters && nextUrl && (
                      <p className="filter-pagination-hint" role="status" aria-live="polite">
                        {UI_COPY.unloadedPagesHint}
                      </p>
                    )}

                    {visibleRepos.length === 0 ? (
                      <div className="empty-state" role="status" aria-live="polite">
                        <h2 className="empty-heading">{UI_COPY.emptyFilteredHeading}</h2>
                        <p className="empty-body">{UI_COPY.emptyFilteredBody}</p>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setFilters(DEFAULT_REPO_FILTERS)}
                        >
                          {UI_COPY.clearFiltersCta}
                        </button>
                      </div>
                    ) : activeView === 'portfolio' ? (
          <PortfolioWorkspace
            config={integrationConfig.portfolio}
            onChangeConfig={(nextPortfolio) => updateIntegrationSection('portfolio', nextPortfolio)}
            curatedProjects={curatedProjects}
            availableRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'readme' ? (
          <ProfileReadmeWorkspace
            config={integrationConfig.readme}
            onChangeConfig={(nextReadme) => updateIntegrationSection('readme', nextReadme)}
            curatedProjects={curatedProjects}
            defaultUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'automation' ? (
          <AutomationWorkspace
            integrationConfig={integrationConfig}
            onChangeAutomation={(nextAuto) => updateIntegrationSection('automation', nextAuto)}
            loadedRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenPortfolio={() => setActiveView('portfolio')}
            onOpenReadme={() => setActiveView('readme')}
          />
        ) : (
                      <ul className="repo-grid">
                        {visibleRepos.map((repo) => {
                          const updatedDate = formatRepoUpdatedDate(repo.updatedAt)
                          const isSelected = curatedIds.has(repo.id)
                          return (
                            <li key={repo.id} className="repo-card">
                              <div className="repo-card-header">
                                <h3 className="repo-name">
                                  {repo.htmlUrl ? (
                                    <a
                                      className="repo-link"
                                      href={repo.htmlUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      {repo.name}
                                    </a>
                                  ) : activeView === 'portfolio' ? (
          <PortfolioWorkspace
            config={integrationConfig.portfolio}
            onChangeConfig={(nextPortfolio) => updateIntegrationSection('portfolio', nextPortfolio)}
            curatedProjects={curatedProjects}
            availableRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'readme' ? (
          <ProfileReadmeWorkspace
            config={integrationConfig.readme}
            onChangeConfig={(nextReadme) => updateIntegrationSection('readme', nextReadme)}
            curatedProjects={curatedProjects}
            defaultUsername={profile?.login || savedSourceUsername}
            onOpenProjects={() => setActiveView('projects')}
            onOpenAutomation={() => setActiveView('automation')}
          />
        ) : activeView === 'automation' ? (
          <AutomationWorkspace
            integrationConfig={integrationConfig}
            onChangeAutomation={(nextAuto) => updateIntegrationSection('automation', nextAuto)}
            loadedRepos={repos}
            sourceUsername={profile?.login || savedSourceUsername}
            onOpenPortfolio={() => setActiveView('portfolio')}
            onOpenReadme={() => setActiveView('readme')}
          />
        ) : (
                                    repo.name
                                  )}
                                </h3>
                                <button
                                  type="button"
                                  className={
                                    isSelected
                                      ? 'toggle-button toggle-button--active repo-select-button'
                                      : 'toggle-button repo-select-button'
                                  }
                                  aria-pressed={isSelected}
                                  onClick={() =>
                                    updateCuratedProjects((current) =>
                                      toggleProjectSelection(current, repo),
                                    )
                                  }
                                >
                                  {isSelected ? 'Selected' : 'Select'}
                                </button>
                              </div>

                              {repo.description && (
                                <p className="repo-description">{repo.description}</p>
                              )}

                              <div className="repo-meta">
                                {repo.language && (
                                  <span className="repo-language">{repo.language}</span>
                                )}
                                {repo.stargazersCount > 0 && (
                                  <span className="repo-stars">
                                    ★ {repo.stargazersCount}
                                  </span>
                                )}
                                {updatedDate && (
                                  <span className="repo-updated">
                                    Updated {updatedDate}
                                  </span>
                                )}
                                {repo.homepage && (
                                  <a
                                    className="demo-link"
                                    href={repo.homepage}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Live demo for ${repo.name}`}
                                  >
                                    {UI_COPY.demoRepoLink}
                                  </a>
                                )}
                              </div>

                              {repo.topics.length > 0 && (
                                <ul className="repo-topics" aria-label="Topics">
                                  {repo.topics.map((topic) => {
                                    const isSelectedTopic =
                                      filters.topic.toLowerCase() === topic.toLowerCase()
                                    return (
                                      <li key={topic}>
                                        <button
                                          type="button"
                                          className={
                                            isSelectedTopic
                                              ? 'topic-chip topic-chip--button topic-chip--active'
                                              : 'topic-chip topic-chip--button'
                                          }
                                          aria-pressed={isSelectedTopic}
                                          onClick={() =>
                                            setFilters((current) => ({
                                              ...current,
                                              topic: toggleTopicFilter(current.topic, topic),
                                            }))
                                          }
                                        >
                                          {topic}
                                        </button>
                                      </li>
                                    )
                                  })}
                                </ul>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}

                    {showPaginationControl && (
                      <div className="pagination-controls">
                        {pageError && (
                          <div
                            className="status-banner status-banner--error pagination-error"
                            role="status"
                            aria-live="polite"
                          >
                            <p className="status-message">
                              <span className="status-badge status-badge--error">Error</span> {pagePresentation.message}
                            </p>
                            {pagePresentation.meta && (
                              <p className="status-meta">{pagePresentation.meta}</p>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          className={
                            pageError
                              ? 'secondary-button pagination-button'
                              : 'primary-button pagination-button'
                          }
                          onClick={handleLoadPage}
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
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default App
