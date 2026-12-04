import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_REPO_FILTERS,
  extractLanguageOptions,
  filterAndSortRepos,
  formatRepoUpdatedDate,
  hasActiveRepoFilters,
  toggleTopicFilter,
} from '../src/services/repoFilters.js'

const SAMPLE_REPOS = [
  {
    id: 1,
    name: 'zeta-app',
    description: 'Portfolio automation tool',
    language: 'JavaScript',
    topics: ['react', 'github-actions'],
    htmlUrl: 'https://github.com/aafreenm7/zeta-app',
    homepage: 'https://zeta.example.com/',
    updatedAt: '2026-12-03T12:00:00Z',
    stargazersCount: 12,
  },
  {
    id: 2,
    name: 'alpha-cli',
    description: 'Markdown generator',
    language: 'Python',
    topics: ['cli', 'readme'],
    htmlUrl: 'https://github.com/aafreenm7/alpha-cli',
    homepage: null,
    updatedAt: '2026-12-04T09:00:00Z',
    stargazersCount: 45,
  },
  {
    id: 3,
    name: 'Beta-Kit',
    description: null,
    language: null,
    topics: ['React', 'ui'],
    htmlUrl: 'https://github.com/aafreenm7/beta-kit',
    homepage: 'https://beta.example.com/',
    updatedAt: '2026-12-01T08:00:00Z',
    stargazersCount: 5,
  },
]

describe('Client-side repository query pipeline (Phase 2 Task 1)', () => {
  it('extractLanguageOptions returns unique sorted primary languages', () => {
    assert.deepEqual(extractLanguageOptions(SAMPLE_REPOS), ['JavaScript', 'Python'])
    assert.deepEqual(extractLanguageOptions([]), [])
  })

  it('hasActiveRepoFilters detects search/filter criteria without treating sortBy as a filter', () => {
    assert.equal(hasActiveRepoFilters(DEFAULT_REPO_FILTERS), false)
    assert.equal(hasActiveRepoFilters({ ...DEFAULT_REPO_FILTERS, sortBy: 'stars' }), false)
    assert.equal(hasActiveRepoFilters({ ...DEFAULT_REPO_FILTERS, query: 'react' }), true)
    assert.equal(hasActiveRepoFilters({ ...DEFAULT_REPO_FILTERS, language: 'Python' }), true)
    assert.equal(hasActiveRepoFilters({ ...DEFAULT_REPO_FILTERS, topic: 'cli' }), true)
    assert.equal(hasActiveRepoFilters({ ...DEFAULT_REPO_FILTERS, hasDemoOnly: true }), true)
  })

  it('matches query case-insensitively across name, description, topics, and primary language', () => {
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, query: 'AUTOMATION' }).map((r) => r.id),
      [1],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, query: 'python' }).map((r) => r.id),
      [2],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, query: 'react' }).map((r) => r.id),
      [1, 3],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, query: 'beta' }).map((r) => r.id),
      [3],
    )
  })

  it('filters by language, topic, and live demo availability', () => {
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, {
        ...DEFAULT_REPO_FILTERS,
        language: 'JavaScript',
      }).map((r) => r.id),
      [1],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, {
        ...DEFAULT_REPO_FILTERS,
        hasDemoOnly: true,
      }).map((r) => r.id),
      [1, 3],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, {
        ...DEFAULT_REPO_FILTERS,
        topic: 'react',
      }).map((r) => r.id),
      [1, 3],
    )
  })

  it('sorts by Recently updated, Name A-Z, and Most stars without mutating the source array', () => {
    const before = SAMPLE_REPOS.map((r) => r.id)

    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, sortBy: 'updated' }).map((r) => r.id),
      [2, 1, 3],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, sortBy: 'name' }).map((r) => r.id),
      [2, 3, 1],
    )
    assert.deepEqual(
      filterAndSortRepos(SAMPLE_REPOS, { ...DEFAULT_REPO_FILTERS, sortBy: 'stars' }).map((r) => r.id),
      [2, 1, 3],
    )
    assert.deepEqual(SAMPLE_REPOS.map((r) => r.id), before)
  })
})

describe('Edge cases, topic toggle, and date formatting (Phase 2 Task 2)', () => {
  it('toggleTopicFilter selects and deselects topic case-insensitively', () => {
    assert.equal(toggleTopicFilter('', 'react'), 'react')
    assert.equal(toggleTopicFilter('react', 'React'), '')
    assert.equal(toggleTopicFilter('react', 'vite'), 'vite')
  })

  it('formatRepoUpdatedDate formats valid ISO dates cleanly and omits invalid input', () => {
    assert.equal(formatRepoUpdatedDate('2026-12-03T12:00:00Z'), '2026-12-03')
    assert.equal(formatRepoUpdatedDate('invalid-date'), null)
    assert.equal(formatRepoUpdatedDate(null), null)
  })

  it('handles missing updatedAt and stargazersCount safely during sorting and returns empty list on no filter match', () => {
    const partialRepos = [
      { id: 1, name: 'no-meta', description: null, language: null, topics: [], homepage: null },
      {
        id: 2,
        name: 'with-stars',
        description: null,
        language: 'Go',
        topics: [],
        homepage: null,
        updatedAt: '2026-12-02T00:00:00Z',
        stargazersCount: 9,
      },
    ]

    assert.deepEqual(
      filterAndSortRepos(partialRepos, { ...DEFAULT_REPO_FILTERS, sortBy: 'stars' }).map((r) => r.id),
      [2, 1],
    )
    assert.deepEqual(
      filterAndSortRepos(partialRepos, { ...DEFAULT_REPO_FILTERS, sortBy: 'updated' }).map((r) => r.id),
      [2, 1],
    )
    assert.deepEqual(
      filterAndSortRepos(partialRepos, { ...DEFAULT_REPO_FILTERS, query: 'no-match-anywhere' }),
      [],
    )
    assert.deepEqual(extractLanguageOptions(partialRepos), ['Go'])
  })
})
