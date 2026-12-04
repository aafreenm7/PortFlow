import {
  parseGitHubRepoInput,
  validateBranchName,
  validateRelativeRepoPath,
} from './portfolioIntegration.js'

export const INTEGRATION_STORAGE_KEY = 'portflow.integrationConfig.v1'

export const DEFAULT_INTEGRATION_CONFIG = Object.freeze({
  onboardingCompleted: false,
  onboardingStep: 1,
  portfolio: {
    repoInput: '',
    websiteUrlOverride: '',
    branch: 'main',
    dataPath: 'projects.json',
    mode: 'manual',
    explicitOptIn: false,
    preferPullRequest: true,
    confirmRemovals: false,
  },
  readme: {
    username: '',
    repoName: '',
    branch: 'main',
    layout: 'compact',
    heading: 'Featured Projects',
    maxProjects: 6,
    showTechnologies: true,
    showDemoLinks: true,
    showThumbnails: false,
    explicitOptIn: false,
  },
  automation: {
    enabled: false,
    syncPortfolio: true,
    syncReadme: true,
    inclusionTopic: 'portfolio',
    includedRepos: [],
    excludedRepos: [],
    excludeForks: true,
    excludeArchived: true,
    excludePrivate: true,
    scheduleCron: '0 */6 * * *',
    explicitOptIn: false,
  },
})

function cloneDefaultConfig() {
  return JSON.parse(JSON.stringify(DEFAULT_INTEGRATION_CONFIG))
}

function cleanStringArray(value) {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item ?? '').trim()).filter(Boolean)
}

/**
 * Load non-credential Phase 4–6 integration configuration safely from localStorage.
 */
export function loadIntegrationConfig(storage) {
  const targetStorage =
    storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null)
  const fallback = cloneDefaultConfig()
  if (!targetStorage || typeof targetStorage.getItem !== 'function') {
    return fallback
  }

  try {
    const raw = targetStorage.getItem(INTEGRATION_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback

    const rawPortfolio = parsed.portfolio || {}
    const rawReadme = parsed.readme || {}
    const rawAuto = parsed.automation || {}

    const safeRepo = parseGitHubRepoInput(String(rawPortfolio.repoInput ?? ''))
    const safeBranch = validateBranchName(rawPortfolio.branch) || 'main'
    const safeDataPath = validateRelativeRepoPath(rawPortfolio.dataPath) || 'projects.json'

    const safeReadmeBranch = validateBranchName(rawReadme.branch) || 'main'
    const validLayouts = new Set(['compact', 'table', 'featured'])
    const maxCount = Number(rawReadme.maxProjects)

    const stepNum = Number(parsed.onboardingStep)

    return {
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      onboardingStep:
        Number.isInteger(stepNum) && stepNum >= 1 && stepNum <= 6 ? stepNum : 1,
      portfolio: {
        repoInput: safeRepo ? safeRepo.slug : String(rawPortfolio.repoInput ?? '').trim(),
        websiteUrlOverride: String(rawPortfolio.websiteUrlOverride ?? '').trim(),
        branch: safeBranch,
        dataPath: safeDataPath,
        mode: rawPortfolio.mode === 'connected' ? 'connected' : 'manual',
        explicitOptIn: Boolean(rawPortfolio.explicitOptIn),
        preferPullRequest:
          rawPortfolio.preferPullRequest === undefined
            ? true
            : Boolean(rawPortfolio.preferPullRequest),
        confirmRemovals: Boolean(rawPortfolio.confirmRemovals),
      },
      readme: {
        username: String(rawReadme.username ?? '').trim(),
        repoName: String(rawReadme.repoName ?? '').trim(),
        branch: safeReadmeBranch,
        layout: validLayouts.has(rawReadme.layout) ? rawReadme.layout : 'compact',
        heading: String(rawReadme.heading ?? 'Featured Projects').trim() || 'Featured Projects',
        maxProjects:
          Number.isInteger(maxCount) && maxCount >= 1 && maxCount <= 24 ? maxCount : 6,
        showTechnologies:
          rawReadme.showTechnologies === undefined ? true : Boolean(rawReadme.showTechnologies),
        showDemoLinks:
          rawReadme.showDemoLinks === undefined ? true : Boolean(rawReadme.showDemoLinks),
        showThumbnails: Boolean(rawReadme.showThumbnails),
        explicitOptIn: Boolean(rawReadme.explicitOptIn),
      },
      automation: {
        enabled: Boolean(rawAuto.enabled),
        syncPortfolio: rawAuto.syncPortfolio === undefined ? true : Boolean(rawAuto.syncPortfolio),
        syncReadme: rawAuto.syncReadme === undefined ? true : Boolean(rawAuto.syncReadme),
        inclusionTopic: String(rawAuto.inclusionTopic ?? 'portfolio').trim() || 'portfolio',
        includedRepos: cleanStringArray(rawAuto.includedRepos),
        excludedRepos: cleanStringArray(rawAuto.excludedRepos),
        excludeForks: rawAuto.excludeForks === undefined ? true : Boolean(rawAuto.excludeForks),
        excludeArchived:
          rawAuto.excludeArchived === undefined ? true : Boolean(rawAuto.excludeArchived),
        excludePrivate: rawAuto.excludePrivate === undefined ? true : Boolean(rawAuto.excludePrivate),
        scheduleCron: String(rawAuto.scheduleCron ?? '0 */6 * * *').trim() || '0 */6 * * *',
        explicitOptIn: Boolean(rawAuto.explicitOptIn),
      },
    }
  } catch {
    return fallback
  }
}

/**
 * Save non-credential integration settings safely to localStorage.
 */
export function saveIntegrationConfig(config, storage) {
  const targetStorage =
    storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null)
  if (!targetStorage || typeof targetStorage.setItem !== 'function') {
    return false
  }
  try {
    targetStorage.setItem(INTEGRATION_STORAGE_KEY, JSON.stringify(config))
    return true
  } catch {
    return false
  }
}
