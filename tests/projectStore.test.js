import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildExportDocument,
  normalizeCuratedProject,
  PROJECT_SCHEMA_VERSION,
  validateProjectsDocument,
} from '../src/utils/projectSchema.js'
import {
  clearSelectedProjects,
  loadCuratedProjects,
  mergeSyncedRepositories,
  moveProjectOrder,
  PROJECT_STORAGE_KEY,
  resetProjectOverrides,
  saveCuratedProjects,
  selectMultipleProjects,
  toggleProjectSelection,
  updateProjectOverride,
} from '../src/services/projectStore.js'

const sampleRepoA = {
  id: 101,
  name: 'carbon-lens',
  description: 'Carbon estimator',
  language: 'JavaScript',
  topics: ['react', 'vite'],
  htmlUrl: 'https://github.com/aafreenm7/CarbonLens',
  homepage: 'https://carbonlens.example.com',
  updatedAt: '2026-12-01T10:00:00Z',
  stargazersCount: 12,
}

const sampleRepoB = {
  id: 202,
  name: 'stock-span',
  description: 'Algorithm explorer',
  language: 'Python',
  topics: ['algorithms', 'dsa'],
  htmlUrl: 'https://github.com/aafreenm7/StockSpan',
  homepage: null,
  updatedAt: '2026-12-03T10:00:00Z',
  stargazersCount: 5,
}

const sampleRepoC = {
  id: 303,
  name: 'borrow-box',
  description: 'Neighborhood lending',
  language: 'TypeScript',
  topics: ['portfolio'],
  htmlUrl: 'https://github.com/aafreenm7/BorrowBox',
  homepage: 'https://borrowbox.example.com',
  updatedAt: '2026-12-04T10:00:00Z',
  stargazersCount: 8,
}

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
  }
}

describe('Project schema normalization and validation (Phase 3)', () => {
  it('normalizes curated project with preserved htmlUrl and deduplicated technologies', () => {
    const project = normalizeCuratedProject({
      ...sampleRepoA,
      technologies: ['React', 'react', 'Vite', '  Tailwind CSS  '],
    })

    assert.equal(project.id, 101)
    assert.equal(project.repoName, 'carbon-lens')
    assert.equal(project.customTitle, 'carbon-lens')
    assert.equal(project.htmlUrl, 'https://github.com/aafreenm7/CarbonLens')
    assert.equal(project.homepage, 'https://carbonlens.example.com/')
    assert.deepEqual(project.technologies, ['React', 'Vite', 'Tailwind CSS'])
    assert.equal(project.visible, true)
    assert.equal(project.featured, false)
  })

  it('rejects non-HTTPS repository URLs and omits unsafe demo URLs', () => {
    assert.throws(
      () =>
        normalizeCuratedProject({
          id: 999,
          repoName: 'bad',
          htmlUrl: 'http://github.com/user/bad',
        }),
      TypeError,
    )

    const sanitized = normalizeCuratedProject({
      ...sampleRepoA,
      homepage: 'javascript:alert(1)',
    })
    assert.equal(sanitized.homepage, null)
  })

  it('validates exported document schema and rejects duplicate IDs or invalid URLs', () => {
    const built = buildExportDocument([sampleRepoA, sampleRepoB].map(normalizeCuratedProject), {
      sourceUsername: 'aafreenm7',
    })
    assert.equal(built.validation.valid, true)
    assert.equal(built.document.schemaVersion, PROJECT_SCHEMA_VERSION)
    assert.equal(built.document.projectCount, 2)
    assert.equal(built.document.projects[0].htmlUrl, sampleRepoA.htmlUrl)

    const badValidation = validateProjectsDocument({
      schemaVersion: '1.0.0',
      projects: [
        { ...built.document.projects[0], id: 1 },
        { ...built.document.projects[1], id: 1, htmlUrl: 'http://insecure.test' },
      ],
    })
    assert.equal(badValidation.valid, false)
    assert.ok(badValidation.errors.length >= 2)
  })
})

describe('Project selection, overrides, reordering, and persistence (Phase 3)', () => {
  it('supports toggling, multi-select without overwriting existing overrides, and clearing', () => {
    let projects = toggleProjectSelection([], sampleRepoA)
    assert.equal(projects.length, 1)
    assert.equal(projects[0].id, 101)

    projects = updateProjectOverride(projects, 101, {
      customTitle: 'CarbonLens Analytics',
      featured: true,
    })

    projects = selectMultipleProjects(projects, [sampleRepoA, sampleRepoB, sampleRepoC])
    assert.equal(projects.length, 3)
    assert.equal(projects[0].customTitle, 'CarbonLens Analytics')
    assert.equal(projects[0].featured, true)
    assert.deepEqual(
      projects.map((p) => p.order),
      [0, 1, 2],
    )

    projects = toggleProjectSelection(projects, sampleRepoB)
    assert.deepEqual(
      projects.map((p) => p.id),
      [101, 303],
    )
    assert.deepEqual(
      projects.map((p) => p.order),
      [0, 1],
    )

    assert.deepEqual(clearSelectedProjects(), [])
  })

  it('preserves immutable htmlUrl on edits and restores defaults cleanly on reset', () => {
    let projects = selectMultipleProjects([], [sampleRepoA])
    projects = updateProjectOverride(projects, 101, {
      customTitle: 'My CarbonLens',
      customDescription: 'Custom portfolio summary',
      technologies: 'React, Vite, Chart.js',
      homepage: 'https://custom-demo.example.com',
      htmlUrl: 'https://evil.example.com/hijack',
      featured: true,
    })

    assert.equal(projects[0].customTitle, 'My CarbonLens')
    assert.equal(projects[0].customDescription, 'Custom portfolio summary')
    assert.deepEqual(projects[0].technologies, ['React', 'Vite', 'Chart.js'])
    assert.equal(projects[0].homepage, 'https://custom-demo.example.com/')
    assert.equal(projects[0].htmlUrl, sampleRepoA.htmlUrl)

    projects = resetProjectOverrides(projects, 101, sampleRepoA)
    assert.equal(projects[0].customTitle, 'carbon-lens')
    assert.equal(projects[0].customDescription, 'Carbon estimator')
    assert.equal(projects[0].featured, false)
  })

  it('reorders projects deterministically and preserves overrides across fresh repo merges', () => {
    let projects = selectMultipleProjects([], [sampleRepoA, sampleRepoB, sampleRepoC])
    projects = updateProjectOverride(projects, 202, {
      customTitle: 'StockSpan Visualizer',
    })

    projects = moveProjectOrder(projects, 202, 'up')
    assert.deepEqual(
      projects.map((p) => [p.id, p.order]),
      [
        [202, 0],
        [101, 1],
        [303, 2],
      ],
    )

    const merged = mergeSyncedRepositories(projects, [
      { ...sampleRepoB, name: 'stock-span-renamed', description: 'New GH desc', stargazersCount: 99 },
    ])
    assert.equal(merged[0].repoName, 'stock-span-renamed')
    assert.equal(merged[0].stargazersCount, 99)
    assert.equal(merged[0].customTitle, 'StockSpan Visualizer')
  })

  it('persists and reloads selection, order, and customizations in localStorage and survives corrupt JSON', () => {
    const storage = createMemoryStorage()
    let projects = selectMultipleProjects([], [sampleRepoA, sampleRepoB])
    projects = moveProjectOrder(projects, 202, 'up')
    projects = updateProjectOverride(projects, 202, { customTitle: 'Custom B', featured: true })

    assert.equal(saveCuratedProjects({ projects, sourceUsername: 'aafreenm7' }, storage), true)

    const loaded = loadCuratedProjects(storage)
    assert.equal(loaded.sourceUsername, 'aafreenm7')
    assert.equal(loaded.projects.length, 2)
    assert.equal(loaded.projects[0].id, 202)
    assert.equal(loaded.projects[0].customTitle, 'Custom B')
    assert.equal(loaded.projects[0].featured, true)

    storage.setItem(PROJECT_STORAGE_KEY, '{corrupt json')
    const fallback = loadCuratedProjects(storage)
    assert.deepEqual(fallback, { projects: [], sourceUsername: '' })
  })
})
