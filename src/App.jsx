import { useState } from 'react'
import {
  appendUniqueRepos,
  fetchGitHubRepos,
  fetchGitHubReposPage,
  getErrorPresentation,
  GitHubApiError,
  isRateLimitRetryDisabled,
  lookupGitHubUser,
} from './services/github.js'
import { DEFAULT_REPO_FILTERS } from './services/repoFilters.js'
import {
  loadCuratedProjects,
  mergeSyncedRepositories,
  moveProjectOrder,
  resetProjectOverrides,
  saveCuratedProjects,
  toggleProjectSelection,
  updateProjectOverride,
} from './services/projectStore.js'
import {
  loadIntegrationConfig,
  saveIntegrationConfig,
} from './services/integrationConfig.js'
import {
  inspectPortfolioRepository,
  parseGitHubRepoInput,
  validateBranchName,
  validateRelativeRepoPath,
} from './services/portfolioIntegration.js'
import { inspectProfileReadmeRepository } from './services/readmeSync.js'
import { OverviewPage } from './components/OverviewPage.jsx'
import { OnboardingFlow } from './components/OnboardingFlow.jsx'
import { DashboardWorkspace } from './components/DashboardWorkspace.jsx'
import './App.css'

export function App() {
  const [initialIntegration] = useState(() => loadIntegrationConfig())
  const [initialCurated] = useState(() => loadCuratedProjects())

  const [view, setView] = useState(() =>
    initialIntegration.onboardingCompleted ? 'dashboard' : 'landing',
  )
  const [dashboardSection, setDashboardSection] = useState('projects')
  const [showHowItWorks, setShowHowItWorks] = useState(false)

  const [usernameInput, setUsernameInput] = useState(() => initialCurated.sourceUsername || '')
  const [submittedUsername, setSubmittedUsername] = useState(
    () => initialCurated.sourceUsername || '',
  )
  const [status, setStatus] = useState('idle')
  const [profile, setProfile] = useState(null)
  const [repos, setRepos] = useState([])
  const [nextUrl, setNextUrl] = useState(null)
  const [lookupError, setLookupError] = useState(null)
  const [repoError, setRepoError] = useState(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [pageError, setPageError] = useState(null)
  const [failedPageUrl, setFailedPageUrl] = useState(null)
  const [filters, setFilters] = useState(DEFAULT_REPO_FILTERS)

  const [curatedProjects, setCuratedProjects] = useState(() => initialCurated.projects)
  const [savedSourceUsername, setSavedSourceUsername] = useState(
    () => initialCurated.sourceUsername,
  )
  const [integrationConfig, setIntegrationConfig] = useState(() => initialIntegration)

  const [portfolioInspection, setPortfolioInspection] = useState(null)
  const [portfolioInspectStatus, setPortfolioInspectStatus] = useState('idle')
  const [portfolioInspectError, setPortfolioInspectError] = useState('')

  const [readmeInspection, setReadmeInspection] = useState(null)
  const [readmeInspectStatus, setReadmeInspectStatus] = useState('idle')
  const [readmeInspectError, setReadmeInspectError] = useState('')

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

  function updateRootIntegration(patch) {
    setIntegrationConfig((current) => {
      const updated = {
        ...current,
        ...patch,
      }
      saveIntegrationConfig(updated)
      return updated
    })
  }

  async function runLookup(targetUsername) {
    const trimmed = targetUsername.trim()
    if (!trimmed) {
      setProfile(null)
      setRepos([])
      setNextUrl(null)
      setRepoError(null)
      setPageError(null)
      setFailedPageUrl(null)
      setFilters(DEFAULT_REPO_FILTERS)
      setLookupError(new GitHubApiError({ kind: 'not_found', status: 404 }))
      setStatus('error')
      return
    }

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
      if (!integrationConfig.readme.username) {
        updateIntegrationSection('readme', {
          ...integrationConfig.readme,
          username: result.profile.login,
          repoName: `${result.profile.login}/${result.profile.login}`,
        })
      }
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

  async function handleInspectPortfolio() {
    const parsed = parseGitHubRepoInput(integrationConfig.portfolio.repoInput)
    if (!parsed) {
      setPortfolioInspectError('Enter a valid GitHub repository URL or owner/repo.')
      setPortfolioInspectStatus('error')
      return
    }
    setPortfolioInspectStatus('loading')
    setPortfolioInspectError('')
    try {
      const res = await inspectPortfolioRepository({
        repoInput: parsed.slug,
        branchInput: validateBranchName(integrationConfig.portfolio.branch) || '',
        dataPathInput: validateRelativeRepoPath(integrationConfig.portfolio.dataPath) || '',
      })
      setPortfolioInspection(res)
      updateIntegrationSection('portfolio', {
        ...integrationConfig.portfolio,
        repoInput: res.slug,
        branch: res.branch,
        dataPath: validateRelativeRepoPath(integrationConfig.portfolio.dataPath) || res.framework.suggestedDataPath,
        websiteUrlOverride:
          integrationConfig.portfolio.websiteUrlOverride || res.websiteUrl || '',
      })
      setPortfolioInspectStatus('loaded')
    } catch (error) {
      setPortfolioInspectError(error?.message || 'Unable to inspect repository.')
      setPortfolioInspectStatus('error')
    }
  }

  async function handleInspectReadme() {
    const targetUser =
      (integrationConfig.readme.username || profile?.login || savedSourceUsername || '').trim()
    if (!targetUser) {
      setReadmeInspectError('Enter your GitHub username first.')
      setReadmeInspectStatus('error')
      return
    }
    setReadmeInspectStatus('loading')
    setReadmeInspectError('')
    try {
      const res = await inspectProfileReadmeRepository({
        username: targetUser,
        branchInput: validateBranchName(integrationConfig.readme.branch) || '',
      })
      setReadmeInspection(res)
      updateIntegrationSection('readme', {
        ...integrationConfig.readme,
        username: res.username,
        repoName: res.slug,
        branch: res.branch,
      })
      setReadmeInspectStatus('loaded')
    } catch (error) {
      setReadmeInspectError(error?.message || 'Unable to inspect profile README repository.')
      setReadmeInspectStatus('error')
    }
  }

  function handleLoadDemoSample() {
    setUsernameInput('aafreenm7')
    setView('onboarding')
    updateRootIntegration({ onboardingStep: 1 })
    void runLookup('aafreenm7')
  }

  const lookupPresentation = getErrorPresentation(lookupError, { scope: 'lookup' })
  const pagePresentation = getErrorPresentation(pageError, { scope: 'page' })
  const lookupRetryBlocked = isRateLimitRetryDisabled(lookupError)
  const pageRetryBlocked = isRateLimitRetryDisabled(pageError)
  const reposById = new Map(repos.map((repo) => [repo.id, repo]))

  // Preserve retry capability cleanly if initial repo fetch errored
  void fetchGitHubRepos
  void submittedUsername
  void repoError

  return (
    <div className="app-frame">
      <nav className="top-nav" aria-label="Primary navigation">
        <div className="top-nav-inner">
          <button
            type="button"
            className="brand-button"
            onClick={() => setView('landing')}
          >
            portflow.
          </button>

          {view === 'landing' && (
            <div className="nav-tabs">
              {integrationConfig.onboardingCompleted && (
                <button
                  type="button"
                  className="nav-tab"
                  onClick={() => setView('dashboard')}
                >
                  Open workspace
                </button>
              )}
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  updateRootIntegration({ onboardingStep: 1 })
                  setView('onboarding')
                }}
              >
                {integrationConfig.onboardingCompleted ? 'Guided setup' : 'Get started'}
              </button>
            </div>
          )}

          {view === 'onboarding' && (
            <div className="nav-tabs">
              <button
                type="button"
                className="nav-tab"
                onClick={() => setView('landing')}
              >
                Overview
              </button>
              {integrationConfig.onboardingCompleted && (
                <button
                  type="button"
                  className="nav-tab"
                  onClick={() => setView('dashboard')}
                >
                  Workspace
                </button>
              )}
            </div>
          )}

          {view === 'dashboard' && (
            <div className="nav-tabs" role="navigation" aria-label="Workspace sections">
              <button
                type="button"
                className={dashboardSection === 'projects' ? 'nav-tab nav-tab--active' : 'nav-tab'}
                aria-current={dashboardSection === 'projects' ? 'page' : undefined}
                onClick={() => setDashboardSection('projects')}
              >
                Projects ({curatedProjects.length})
              </button>
              <button
                type="button"
                className={
                  dashboardSection === 'connections' ? 'nav-tab nav-tab--active' : 'nav-tab'
                }
                aria-current={dashboardSection === 'connections' ? 'page' : undefined}
                onClick={() => setDashboardSection('connections')}
              >
                Connections
              </button>
              <button
                type="button"
                className={dashboardSection === 'settings' ? 'nav-tab nav-tab--active' : 'nav-tab'}
                aria-current={dashboardSection === 'settings' ? 'page' : undefined}
                onClick={() => setDashboardSection('settings')}
              >
                Settings
              </button>
            </div>
          )}
        </div>
      </nav>

      <main className="app-shell">
        {view === 'landing' && (
          <OverviewPage
            onGetStarted={() => {
              updateRootIntegration({ onboardingStep: 1 })
              setView('onboarding')
            }}
            onOpenDashboard={() => setView('dashboard')}
            onOpenDemo={handleLoadDemoSample}
            hasReturningSetup={integrationConfig.onboardingCompleted}
            showHowItWorks={showHowItWorks}
            onToggleHowItWorks={() => setShowHowItWorks((v) => !v)}
          />
        )}

        {view === 'onboarding' && (
          <OnboardingFlow
            step={integrationConfig.onboardingStep}
            onChangeStep={(nextStep) => updateRootIntegration({ onboardingStep: nextStep })}
            onCompleteSetup={() => {
              updateRootIntegration({ onboardingCompleted: true, onboardingStep: 6 })
              setDashboardSection('projects')
              setView('dashboard')
            }}
            usernameInput={usernameInput}
            onUsernameInputChange={setUsernameInput}
            onLookupSubmit={runLookup}
            onLoadDemoSample={handleLoadDemoSample}
            lookupStatus={status}
            lookupError={lookupError}
            lookupPresentation={lookupPresentation}
            lookupRetryBlocked={lookupRetryBlocked}
            profile={profile}
            repos={repos}
            reposById={reposById}
            nextUrl={nextUrl}
            failedPageUrl={failedPageUrl}
            loadingMore={loadingMore}
            pageError={pageError}
            pagePresentation={pagePresentation}
            pageRetryBlocked={pageRetryBlocked}
            onLoadMore={handleLoadPage}
            filters={filters}
            onChangeFilters={setFilters}
            curatedProjects={curatedProjects}
            onToggleRepo={(repo) =>
              updateCuratedProjects((current) => toggleProjectSelection(current, repo))
            }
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
              updateCuratedProjects((current) => current.filter((p) => p.id !== projectId))
            }
            integrationConfig={integrationConfig}
            onUpdateIntegrationSection={updateIntegrationSection}
            portfolioInspection={portfolioInspection}
            portfolioInspectStatus={portfolioInspectStatus}
            portfolioInspectError={portfolioInspectError}
            onInspectPortfolio={handleInspectPortfolio}
            readmeInspection={readmeInspection}
            readmeInspectStatus={readmeInspectStatus}
            readmeInspectError={readmeInspectError}
            onInspectReadme={handleInspectReadme}
          />
        )}

        {view === 'dashboard' && (
          <DashboardWorkspace
            section={dashboardSection}
            onChangeSection={setDashboardSection}
            onRestartOnboarding={() => {
              updateRootIntegration({ onboardingStep: 1 })
              setView('onboarding')
            }}
            onPublishStep={() => {
              updateRootIntegration({ onboardingStep: 4 })
              setView('onboarding')
            }}
            usernameInput={usernameInput}
            onUsernameInputChange={setUsernameInput}
            onLookupSubmit={runLookup}
            lookupStatus={status}
            lookupError={lookupError}
            lookupPresentation={lookupPresentation}
            profile={profile}
            repos={repos}
            reposById={reposById}
            nextUrl={nextUrl}
            failedPageUrl={failedPageUrl}
            loadingMore={loadingMore}
            pageError={pageError}
            pagePresentation={pagePresentation}
            pageRetryBlocked={pageRetryBlocked}
            onLoadMore={handleLoadPage}
            filters={filters}
            onChangeFilters={setFilters}
            curatedProjects={curatedProjects}
            onToggleRepo={(repo) =>
              updateCuratedProjects((current) => toggleProjectSelection(current, repo))
            }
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
              updateCuratedProjects((current) => current.filter((p) => p.id !== projectId))
            }
            integrationConfig={integrationConfig}
            onUpdateIntegrationSection={updateIntegrationSection}
            portfolioInspection={portfolioInspection}
            portfolioInspectStatus={portfolioInspectStatus}
            portfolioInspectError={portfolioInspectError}
            onInspectPortfolio={handleInspectPortfolio}
            readmeInspection={readmeInspection}
            readmeInspectStatus={readmeInspectStatus}
            readmeInspectError={readmeInspectError}
            onInspectReadme={handleInspectReadme}
          />
        )}
      </main>
    </div>
  )
}

export default App
