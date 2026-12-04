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
import './App.css'

export function App() {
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
    setRateLimitWarning(isDifferentDuringLimit)
    setStatus('loading')

    try {
      const result = await lookupGitHubUser(trimmed)
      setProfile(result.profile)
      setRepos(result.repos)
      setNextUrl(result.nextUrl)
      setRepoError(result.repoError)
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

  async function handleRetryRepos() {
    if (!submittedUsername || repoLoading) return
    if (isRateLimitRetryDisabled(repoError)) return
    setRepoLoading(true)
    setRepoError(null)
    try {
      const result = await fetchGitHubRepos(submittedUsername)
      setRepos(result.repos)
      setNextUrl(result.nextUrl)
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
      setRepos((current) => appendUniqueRepos(current, result.repos))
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

  return (
    <main className="app-shell">
      <header className="lookup-header">
        <h1 className="app-title">{UI_COPY.idleHeading}</h1>
        <p className="app-subtitle">{UI_COPY.idleBody}</p>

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
            {UI_COPY.primaryCta}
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
          ) : (
            <>
              <ul className="repo-grid">
                {repos.map((repo) => (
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
                        ) : (
                          repo.name
                        )}
                      </h3>
                    </div>

                    {repo.description && (
                      <p className="repo-description">{repo.description}</p>
                    )}

                    <div className="repo-meta">
                      {repo.language && (
                        <span className="repo-language">{repo.language}</span>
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
                        {repo.topics.map((topic) => (
                          <li key={topic} className="topic-chip">
                            {topic}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>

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
    </main>
  )
}

export default App
