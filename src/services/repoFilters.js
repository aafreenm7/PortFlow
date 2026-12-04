export const DEFAULT_REPO_FILTERS = Object.freeze({
  query: '',
  language: '',
  topic: '',
  hasDemoOnly: false,
  sortBy: 'updated',
})

/**
 * Extract sorted unique primary languages present in loaded repositories.
 */
export function extractLanguageOptions(repos) {
  if (!Array.isArray(repos)) return []
  const unique = new Set()
  for (const repo of repos) {
    if (repo && typeof repo.language === 'string' && repo.language.trim()) {
      unique.add(repo.language.trim())
    }
  }
  return [...unique].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
}

/**
 * Return true when any client-side search or filter criterion is active.
 */
export function hasActiveRepoFilters(filters = DEFAULT_REPO_FILTERS) {
  return Boolean(
    (filters.query && filters.query.trim()) ||
      filters.language ||
      filters.topic ||
      filters.hasDemoOnly,
  )
}

function parseTimestampMs(isoString) {
  if (typeof isoString !== 'string' || !isoString.trim()) return Number.NEGATIVE_INFINITY
  const ms = Date.parse(isoString)
  return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY
}

/**
 * Toggle a topic filter value case-insensitively.
 */
export function toggleTopicFilter(currentTopic, clickedTopic) {
  const next = typeof clickedTopic === 'string' ? clickedTopic.trim() : ''
  if (!next) return ''
  const current = typeof currentTopic === 'string' ? currentTopic.trim() : ''
  if (current.toLowerCase() === next.toLowerCase()) return ''
  return next
}

/**
 * Format an ISO timestamp string to YYYY-MM-DD UTC, or null when invalid.
 */
export function formatRepoUpdatedDate(isoString) {
  if (typeof isoString !== 'string' || !isoString.trim()) return null
  const ms = Date.parse(isoString)
  if (!Number.isFinite(ms)) return null
  return new Date(ms).toISOString().slice(0, 10)
}

/**
 * Filter and sort loaded repositories purely in memory without mutating input.
 */
export function filterAndSortRepos(repos, filters = DEFAULT_REPO_FILTERS) {
  if (!Array.isArray(repos)) return []

  const normalizedQuery = typeof filters.query === 'string' ? filters.query.trim().toLowerCase() : ''
  const selectedLanguage = typeof filters.language === 'string' ? filters.language.trim() : ''
  const selectedTopic = typeof filters.topic === 'string' ? filters.topic.trim().toLowerCase() : ''
  const hasDemoOnly = Boolean(filters.hasDemoOnly)
  const sortBy = filters.sortBy || 'updated'

  const filtered = repos
    .map((repo, index) => ({ repo, index }))
    .filter(({ repo }) => {
      if (!repo) return false

      if (selectedLanguage && repo.language !== selectedLanguage) {
        return false
      }

      if (hasDemoOnly && !repo.homepage) {
        return false
      }

      if (selectedTopic) {
        const topics = Array.isArray(repo.topics) ? repo.topics : []
        const hasTopic = topics.some((t) => String(t).toLowerCase() === selectedTopic)
        if (!hasTopic) return false
      }

      if (normalizedQuery) {
        const topicsText = Array.isArray(repo.topics) ? repo.topics.join(' ') : ''
        const searchable = [
          repo.name || '',
          repo.description || '',
          repo.language || '',
          topicsText,
        ]
          .join(' ')
          .toLowerCase()
        if (!searchable.includes(normalizedQuery)) {
          return false
        }
      }

      return true
    })

  filtered.sort((a, b) => {
    if (sortBy === 'name') {
      const cmp = (a.repo.name || '').localeCompare(b.repo.name || '', 'en', {
        sensitivity: 'base',
      })
      return cmp !== 0 ? cmp : a.index - b.index
    }

    if (sortBy === 'stars') {
      const starsA = Number.isFinite(a.repo.stargazersCount) ? a.repo.stargazersCount : 0
      const starsB = Number.isFinite(b.repo.stargazersCount) ? b.repo.stargazersCount : 0
      if (starsB !== starsA) return starsB - starsA
      const timeDiff = parseTimestampMs(b.repo.updatedAt) - parseTimestampMs(a.repo.updatedAt)
      return timeDiff !== 0 ? timeDiff : a.index - b.index
    }

    const timeDiff = parseTimestampMs(b.repo.updatedAt) - parseTimestampMs(a.repo.updatedAt)
    return timeDiff !== 0 ? timeDiff : a.index - b.index
  })

  return filtered.map((entry) => entry.repo)
}
