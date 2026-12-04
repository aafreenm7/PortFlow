export const GITHUB_API_ORIGIN = 'https://api.github.com'
export const INITIAL_REPOS_PER_PAGE = 12
export const DEFAULT_TIMEOUT_MS = 10_000

const API_HEADERS = Object.freeze({
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2026-03-10',
})

export const UI_COPY = Object.freeze({
  primaryCta: 'Search',
  navOverview: 'Overview',
  navDashboard: 'Dashboard',
  navProjects: 'Projects',
  navPortfolio: 'Portfolio',
  navReadme: 'Profile README',
  navAutomation: 'Automation',
  landingOpenDashboard: 'Open Dashboard',
  landingPreviewSample: 'Preview with aafreenm7',
  landingHeroHeading: 'Sync your existing portfolio and GitHub README',
  landingHeroBody:
    'PortFlow connects your public GitHub projects to the portfolio website and profile README you already own — without building a new site or touching unrelated content.',
  dashboardPrimaryCta: 'Search profile',
  idleHeading: 'Find a GitHub profile',
  idleBody: 'Enter a public GitHub username to view profile details and repositories.',
  dashboardIdleBody:
    'Enter a public GitHub username to browse, search, filter, and sort repositories.',
  clearFiltersCta: 'Clear filters',
  emptyFilteredHeading: 'No matching repositories',
  emptyFilteredBody:
    'No loaded repositories match your search or filters. Clear filters to show all loaded projects.',
  unloadedPagesHint:
    'More repositories are available on GitHub — use Load More below to include additional pages in search and filters.',
  initialLoading: 'Loading GitHub profile…',
  emptyHeading: 'No public repositories',
  emptyBody: 'This profile has no public repositories to display.',
  invalidUsername: "GitHub couldn't find that username. Check the spelling and search again.",
  networkFailure: "We couldn't reach GitHub. Check your connection, then retry the search.",
  apiFailure: 'GitHub returned an error. Retry in a moment or check that the username is correct.',
  unknownResetGuidance: "GitHub's API limit prevented this request. Wait a moment, then retry manually.",
  laterPageLoading: 'Loading…',
  laterPageFailure:
    "More repositories couldn't be loaded. Retry this page; the repositories already shown are preserved.",
  laterPageRetryCta: 'Retry loading',
  loadMoreCta: 'Load More',
  profileExternalLink: 'View profile on GitHub',
  demoRepoLink: 'Live demo',
})

/**
 * Validate and normalize an external URL, allowing HTTPS URLs only.
 */
export function safeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

/**
 * Derive 1-2 uppercase initials from display name, falling back to login.
 */
export function getProfileInitials(name, login) {
  const source =
    (typeof name === 'string' && name.trim()) ||
    (typeof login === 'string' && login.trim()) ||
    ''
  if (!source) return '?'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  return parts[0].slice(0, 2).toUpperCase()
}

/**
 * Format an epoch millisecond timestamp as a UTC string (YYYY-MM-DD HH:MM:SS UTC).
 */
export function formatUtcTimestamp(epochMs) {
  if (!Number.isFinite(epochMs) || epochMs <= 0) return null
  const iso = new Date(epochMs).toISOString()
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC`
}

function cleanOptionalText(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Normalize a public GitHub user payload to the Phase 1 core identity fields.
 */
export function normalizeProfile(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('Invalid GitHub profile payload')
  }
  const login = cleanOptionalText(raw.login)
  if (!login) {
    throw new TypeError('GitHub profile payload is missing login')
  }
  return {
    login,
    name: cleanOptionalText(raw.name),
    avatarUrl: safeHttpsUrl(raw.avatar_url),
    bio: cleanOptionalText(raw.bio),
    htmlUrl: safeHttpsUrl(raw.html_url) ?? `https://github.com/${encodeURIComponent(login)}`,
  }
}

/**
 * Normalize a public GitHub repository payload using primary language only.
 */
export function normalizeRepo(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('Invalid GitHub repository payload')
  }
  const topics = Array.isArray(raw.topics)
    ? raw.topics.map((topic) => (typeof topic === 'string' ? topic.trim() : '')).filter(Boolean)
    : []

  const rawStars = Number(raw.stargazers_count)
  const stargazersCount =
    Number.isFinite(rawStars) && rawStars >= 0 ? Math.trunc(rawStars) : 0

  return {
    id: raw.id,
    name: cleanOptionalText(raw.name) ?? 'Untitled repository',
    description: cleanOptionalText(raw.description),
    language: cleanOptionalText(raw.language),
    topics,
    htmlUrl: safeHttpsUrl(raw.html_url),
    homepage: safeHttpsUrl(raw.homepage),
    updatedAt: cleanOptionalText(raw.updated_at),
    stargazersCount,
  }
}

/**
 * Parse a GitHub Link header and return the validated api.github.com rel="next" URL.
 */
export function parseNextLink(linkHeader) {
  if (typeof linkHeader !== 'string' || !linkHeader.trim()) return null
  const nextPart = linkHeader
    .split(',')
    .find((part) => /;\s*rel=["']?next["']?/i.test(part))
  if (!nextPart) return null
  const match = nextPart.match(/<([^>]+)>/)
  if (!match) return null
  try {
    const parsed = new URL(match[1].trim())
    if (parsed.origin !== GITHUB_API_ORIGIN) return null
    return parsed.toString()
  } catch {
    return null
  }
}

/**
 * Typed error representing GitHub HTTP, rate-limit, timeout, and network failures.
 */
export class GitHubApiError extends Error {
  constructor({
    kind,
    status = null,
    resetAtUtc = null,
    resetEpochMs = null,
    retryAfterSeconds = null,
    message = 'GitHub request failed',
  }) {
    super(message)
    this.name = 'GitHubApiError'
    this.kind = kind
    this.status = status
    this.resetAtUtc = resetAtUtc
    this.resetEpochMs = resetEpochMs
    this.retryAfterSeconds = retryAfterSeconds
  }
}

function assertGitHubApiUrl(rawUrl) {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new GitHubApiError({
      kind: 'api_error',
      message: 'Invalid GitHub API URL',
    })
  }
  if (parsed.origin !== GITHUB_API_ORIGIN) {
    throw new GitHubApiError({
      kind: 'api_error',
      message: 'Refused non-GitHub API origin',
    })
  }
  return parsed.toString()
}

function readHeader(headers, name) {
  if (!headers || typeof headers.get !== 'function') return null
  const value = headers.get(name)
  return value === null || value === '' ? null : value
}

function extractRateMetadata(headers) {
  const remainingRaw = readHeader(headers, 'x-ratelimit-remaining')
  const resetRaw = readHeader(headers, 'x-ratelimit-reset')
  const retryAfterRaw = readHeader(headers, 'retry-after')

  const remaining = remainingRaw !== null && Number.isFinite(Number(remainingRaw))
    ? Number(remainingRaw)
    : null
  const resetSeconds = resetRaw !== null && Number.isFinite(Number(resetRaw)) && Number(resetRaw) > 0
    ? Number(resetRaw)
    : null
  const resetEpochMs = resetSeconds !== null ? resetSeconds * 1000 : null
  const resetAtUtc = resetEpochMs !== null ? formatUtcTimestamp(resetEpochMs) : null
  const retryAfterSeconds =
    retryAfterRaw !== null && Number.isFinite(Number(retryAfterRaw)) && Number(retryAfterRaw) >= 0
      ? Number(retryAfterRaw)
      : null

  return { remaining, resetAtUtc, resetEpochMs, retryAfterSeconds }
}

function classifyHttpError(status, payload, headers, target) {
  if (target === 'profile' && status === 404) {
    return new GitHubApiError({
      kind: 'not_found',
      status,
      message: 'GitHub username not found',
    })
  }

  const providerMessage =
    payload && typeof payload.message === 'string' ? payload.message : ''
  const rate = extractRateMetadata(headers)
  const looksRateLimited =
    status === 429 ||
    ((status === 403 || status === 429) &&
      (rate.remaining === 0 ||
        rate.retryAfterSeconds !== null ||
        /rate\s*limit|secondary\s*rate|abuse/i.test(providerMessage)))

  if (looksRateLimited) {
    return new GitHubApiError({
      kind: 'rate_limit',
      status,
      resetAtUtc: rate.resetAtUtc,
      resetEpochMs: rate.resetEpochMs,
      retryAfterSeconds: rate.retryAfterSeconds,
      message: 'GitHub API rate limit reached',
    })
  }

  return new GitHubApiError({
    kind: 'api_error',
    status,
    message: `GitHub HTTP ${status}`,
  })
}

/**
 * Return true when a rate-limit error has a known reset time that has not yet passed.
 */
export function isRateLimitRetryDisabled(error, nowMs = Date.now()) {
  if (!error || error.kind !== 'rate_limit') return false
  return Number.isFinite(error.resetEpochMs) && nowMs < error.resetEpochMs
}

/**
 * Map a typed GitHubApiError into plain-language UI-SPEC copy and optional metadata.
 */
export function getErrorPresentation(error, { scope = 'lookup' } = {}) {
  if (!error) return { message: '', meta: null }

  if (error.kind === 'rate_limit') {
    const metaParts = []
    if (Number.isFinite(error.status)) metaParts.push(`Status: ${error.status}`)
    if (error.resetAtUtc) metaParts.push(`Reset: ${error.resetAtUtc}`)

    const message = error.resetAtUtc
      ? `GitHub's API rate limit was reached. It may return at ${error.resetAtUtc}. Wait until that time, then retry manually.`
      : UI_COPY.unknownResetGuidance

    return {
      message,
      meta: metaParts.length > 0 ? metaParts.join(' · ') : null,
    }
  }

  if (scope === 'page') {
    return {
      message: UI_COPY.laterPageFailure,
      meta: Number.isFinite(error.status) ? `Status: ${error.status}` : null,
    }
  }

  if (error.kind === 'not_found') {
    return {
      message: UI_COPY.invalidUsername,
      meta: null,
    }
  }

  if (error.kind === 'network' || error.kind === 'timeout') {
    return {
      message: UI_COPY.networkFailure,
      meta: null,
    }
  }

  return {
    message:
      scope === 'repos'
        ? 'Repositories could not be loaded for this profile. Retry in a moment.'
        : UI_COPY.apiFailure,
    meta: Number.isFinite(error.status) ? `Status: ${error.status}` : null,
  }
}

/**
 * Perform an unauthenticated public GET request to api.github.com.
 */
export async function getGitHubJson(
  url,
  { fetchImpl = globalThis.fetch, signal, timeoutMs = DEFAULT_TIMEOUT_MS, target = 'api' } = {},
) {
  const validatedUrl = assertGitHubApiUrl(url)
  const timeoutSignal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : undefined
  const effectiveSignal =
    signal && timeoutSignal && typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, timeoutSignal])
      : signal ?? timeoutSignal

  let response
  try {
    response = await fetchImpl(validatedUrl, {
      method: 'GET',
      credentials: 'omit',
      headers: API_HEADERS,
      signal: effectiveSignal,
    })
  } catch (error) {
    if (error && error.name === 'TimeoutError') {
      throw new GitHubApiError({ kind: 'timeout', message: 'GitHub request timed out' })
    }
    throw new GitHubApiError({ kind: 'network', message: 'Network request to GitHub failed' })
  }

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw classifyHttpError(response.status, payload, response.headers, target)
  }

  return {
    data: payload,
    nextUrl: parseNextLink(readHeader(response.headers, 'Link')),
    headers: response.headers,
  }
}

/**
 * Fetch and normalize a public GitHub profile by username.
 */
export async function fetchGitHubProfile(username, options = {}) {
  const trimmed = typeof username === 'string' ? username.trim() : ''
  const url = `${GITHUB_API_ORIGIN}/users/${encodeURIComponent(trimmed)}`
  const { data } = await getGitHubJson(url, { ...options, target: 'profile' })
  return normalizeProfile(data)
}

/**
 * Append incoming repositories in first-seen order without duplicating stable IDs.
 */
export function appendUniqueRepos(currentRepos, incomingRepos) {
  const seen = new Set(currentRepos.map((repo) => repo.id))
  const additions = incomingRepos.filter((repo) => {
    if (seen.has(repo.id)) return false
    seen.add(repo.id)
    return true
  })
  return [...currentRepos, ...additions]
}

/**
 * Fetch and normalize a subsequent repository page from a validated GitHub Link URL.
 */
export async function fetchGitHubReposPage(pageUrl, options = {}) {
  const { data, nextUrl } = await getGitHubJson(pageUrl, { ...options, target: 'repos' })
  const repos = Array.isArray(data) ? data.map(normalizeRepo) : []
  return { repos, nextUrl }
}

/**
 * Fetch and normalize the initial 12 most-recently-updated public repositories.
 */
export async function fetchGitHubRepos(username, options = {}) {
  const trimmed = typeof username === 'string' ? username.trim() : ''
  const url = `${GITHUB_API_ORIGIN}/users/${encodeURIComponent(trimmed)}/repos?per_page=${INITIAL_REPOS_PER_PAGE}&sort=updated&type=owner`
  const { data, nextUrl } = await getGitHubJson(url, { ...options, target: 'repos' })
  const repos = Array.isArray(data) ? data.map(normalizeRepo) : []
  return { repos, nextUrl }
}

/**
 * Look up profile and initial repositories, keeping profile visible if repositories fail.
 */
export async function lookupGitHubUser(username, options = {}) {
  const profile = await fetchGitHubProfile(username, options)
  try {
    const { repos, nextUrl } = await fetchGitHubRepos(username, options)
    return { profile, repos, nextUrl, repoError: null }
  } catch (error) {
    return {
      profile,
      repos: [],
      nextUrl: null,
      repoError:
        error instanceof GitHubApiError
          ? error
          : new GitHubApiError({ kind: 'api_error', message: 'Repositories request failed' }),
    }
  }
}
