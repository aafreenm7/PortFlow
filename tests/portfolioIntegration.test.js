import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computePortfolioDiff,
  detectPortfolioFramework,
  inspectPortfolioRepository,
  parseGitHubRepoInput,
  resolvePortfolioWebsiteUrl,
  validateBranchName,
  validateRelativeRepoPath,
} from '../src/services/portfolioIntegration.js'
import { buildIntegrationGuide } from '../src/services/portfolioTemplates.js'
import { normalizeCuratedProject } from '../src/utils/projectSchema.js'

const curatedOne = normalizeCuratedProject({
  id: 1,
  name: 'CarbonLens',
  description: 'Carbon tracker',
  language: 'JavaScript',
  topics: ['react', 'vite'],
  htmlUrl: 'https://github.com/aafreenm7/CarbonLens',
  homepage: 'https://carbonlens.example.com',
  order: 0,
})

const curatedTwo = normalizeCuratedProject({
  id: 2,
  name: 'BorrowBox',
  description: 'Community lending',
  language: 'Python',
  topics: ['portfolio'],
  htmlUrl: 'https://github.com/aafreenm7/BorrowBox',
  homepage: null,
  order: 1,
})

describe('Portfolio URL, path, and framework inspection (Phase 4)', () => {
  it('parses valid GitHub URLs/slugs and blocks unsafe repo inputs or path traversal', () => {
    assert.deepEqual(parseGitHubRepoInput('https://github.com/aafreenm7/portfolio'), {
      owner: 'aafreenm7',
      repo: 'portfolio',
      slug: 'aafreenm7/portfolio',
      htmlUrl: 'https://github.com/aafreenm7/portfolio',
    })
    assert.deepEqual(parseGitHubRepoInput('aafreenm7/portfolio.git'), {
      owner: 'aafreenm7',
      repo: 'portfolio',
      slug: 'aafreenm7/portfolio',
      htmlUrl: 'https://github.com/aafreenm7/portfolio',
    })
    assert.equal(parseGitHubRepoInput('https://evil.example/aafreenm7/portfolio'), null)
    assert.equal(parseGitHubRepoInput('../secret'), null)

    assert.equal(validateRelativeRepoPath('src/data/projects.json'), 'src/data/projects.json')
    assert.equal(validateRelativeRepoPath('../etc/passwd'), null)
    assert.equal(validateRelativeRepoPath('/absolute/path.json'), null)

    assert.equal(validateBranchName('main'), 'main')
    assert.equal(validateBranchName('feat/portflow-sync'), 'feat/portflow-sync')
    assert.equal(validateBranchName('main..HEAD'), null)
  })

  it('resolves GitHub Pages or homepage website URLs accurately', () => {
    assert.equal(
      resolvePortfolioWebsiteUrl({ homepage: 'https://my.dev', has_pages: true }, 'u', 'portfolio'),
      'https://my.dev/',
    )
    assert.equal(
      resolvePortfolioWebsiteUrl({ homepage: '', has_pages: true }, 'aafreenm7', 'portfolio'),
      'https://aafreenm7.github.io/portfolio/',
    )
    assert.equal(
      resolvePortfolioWebsiteUrl({ homepage: '', has_pages: true }, 'aafreenm7', 'aafreenm7.github.io'),
      'https://aafreenm7.github.io/',
    )
    assert.equal(
      resolvePortfolioWebsiteUrl({ homepage: '', has_pages: false }, 'aafreenm7', 'portfolio'),
      null,
    )
  })

  it('classifies React+Vite, GitHub Pages HTML (.proj editorial reference), and generic JSON without overclaiming', () => {
    const reactVite = detectPortfolioFramework({
      treePaths: ['package.json', 'vite.config.js', 'src/App.jsx'],
      packageJson: { dependencies: { react: '^19.0.0' }, devDependencies: { vite: '^8.0.0' } },
    })
    assert.equal(reactVite.frameworkId, 'react-vite')
    assert.equal(reactVite.supported, true)

    const editorialHtml = detectPortfolioFramework({
      treePaths: ['index.html', 'README.md'],
      indexHtml: '<section id="work"><div class="proj"></div></section>',
      hasPages: true,
      repoName: 'portfolio',
    })
    assert.equal(editorialHtml.frameworkId, 'github-pages')
    assert.equal(editorialHtml.usesEditorialCards, true)

    const unknown = detectPortfolioFramework({
      treePaths: ['Cargo.toml', 'src/main.rs'],
    })
    assert.equal(unknown.frameworkId, 'generic-json')
    assert.equal(unknown.supported, false)
  })

  it('inspects a reference portfolio repo via read-only GET requests without credentials or /contents calls', async () => {
    const calls = []
    const htmlBase64 = btoa('<section id="work"><div class="proj"></div></section>')
    const existingProjectsJson = btoa(
      JSON.stringify({
        schemaVersion: '1.0.0',
        projectCount: 1,
        projects: [curatedOne],
      }),
    )

    const mockFetch = async (url, init) => {
      calls.push({ url, init })
      if (url === 'https://api.github.com/repos/aafreenm7/portfolio') {
        return new Response(
          JSON.stringify({
            default_branch: 'main',
            homepage: '',
            has_pages: true,
            html_url: 'https://github.com/aafreenm7/portfolio',
          }),
          { status: 200 },
        )
      }
      if (url === 'https://api.github.com/repos/aafreenm7/portfolio/git/trees/main?recursive=1') {
        return new Response(
          JSON.stringify({
            truncated: false,
            tree: [
              { path: 'index.html', type: 'blob', sha: 'sha-index' },
              { path: 'projects.json', type: 'blob', sha: 'sha-proj' },
            ],
          }),
          { status: 200 },
        )
      }
      if (url.endsWith('/git/blobs/sha-index')) {
        return new Response(JSON.stringify({ encoding: 'base64', content: htmlBase64 }), { status: 200 })
      }
      if (url.endsWith('/git/blobs/sha-proj')) {
        return new Response(JSON.stringify({ encoding: 'base64', content: existingProjectsJson }), {
          status: 200,
        })
      }
      throw new Error(`Unexpected URL: ${url}`)
    }

    const result = await inspectPortfolioRepository(
      { repoInput: 'https://github.com/aafreenm7/portfolio' },
      { fetchImpl: mockFetch },
    )

    assert.equal(result.slug, 'aafreenm7/portfolio')
    assert.equal(result.websiteUrl, 'https://aafreenm7.github.io/portfolio/')
    assert.equal(result.framework.frameworkId, 'github-pages')
    assert.equal(result.framework.usesEditorialCards, true)
    assert.equal(result.hasExistingDataFile, true)
    assert.equal(calls.every((c) => c.init.method === 'GET' && c.init.credentials === 'omit'), true)
    assert.equal(calls.every((c) => !c.url.includes('/contents')), true)
  })

  it('computes deterministic added/updated/removed diffs and builds design-preserving snippets', () => {
    const existingDoc = {
      schemaVersion: '1.0.0',
      projectCount: 1,
      projects: [curatedOne],
    }

    const diff = computePortfolioDiff(existingDoc, [curatedOne, curatedTwo], 'aafreenm7')
    assert.equal(diff.hasChanges, true)
    assert.equal(diff.added.length, 1)
    assert.equal(diff.added[0].repoName, 'BorrowBox')
    assert.equal(diff.unchanged.length, 1)
    assert.equal(diff.removed.length, 0)

    const guide = buildIntegrationGuide({
      frameworkId: 'github-pages',
      dataPath: 'projects.json',
      usesEditorialCards: true,
      repoSlug: 'aafreenm7/portfolio',
      branch: 'main',
    })
    assert.match(guide.snippet, /data-portflow-projects/)
    assert.match(guide.snippet, /portflow-loader\.js/)
  })
})
