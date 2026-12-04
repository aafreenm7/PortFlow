import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  appendUniqueRepos,
  fetchGitHubProfile,
  fetchGitHubRepos,
  fetchGitHubReposPage,
  formatUtcTimestamp,
  getErrorPresentation,
  getProfileInitials,
  isRateLimitRetryDisabled,
  lookupGitHubUser,
  normalizeProfile,
  normalizeRepo,
  parseNextLink,
  safeHttpsUrl,
  UI_COPY,
} from '../src/services/github.js'

describe('URL and field normalization', () => {
  it('safeHttpsUrl allows only https URLs and rejects unsafe schemes', () => {
    assert.equal(safeHttpsUrl('https://github.com/aafreenm7'), 'https://github.com/aafreenm7')
    assert.equal(safeHttpsUrl('  https://example.com/demo  '), 'https://example.com/demo')
    assert.equal(safeHttpsUrl('http://example.com/insecure'), null)
    assert.equal(safeHttpsUrl('javascript:alert(1)'), null)
    assert.equal(safeHttpsUrl('data:text/html,<script>alert(1)</script>'), null)
    assert.equal(safeHttpsUrl(''), null)
    assert.equal(safeHttpsUrl(null), null)
  })

  it('getProfileInitials derives initials from display name and falls back to username', () => {
    assert.equal(getProfileInitials('Aafreen Mujawar', 'aafreenm7'), 'AM')
    assert.equal(getProfileInitials('Ada', 'ada'), 'AD')
    assert.equal(getProfileInitials(null, 'aafreenm7'), 'AA')
    assert.equal(getProfileInitials('   ', 'x'), 'X')
  })

  it('normalizeProfile keeps only core identity fields and omits absent optional fields', () => {
    const profile = normalizeProfile({
      login: 'aafreenm7',
      name: '  Aafreen  ',
      avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
      bio: '   ',
      html_url: 'https://github.com/aafreenm7',
      followers: 42,
      public_repos: 19,
    })

    assert.deepEqual(profile, {
      login: 'aafreenm7',
      name: 'Aafreen',
      avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4',
      bio: null,
      htmlUrl: 'https://github.com/aafreenm7',
    })
  })

  it('normalizeRepo exposes primary language, topics, GitHub URL, safe homepage, updatedAt, and stargazersCount only', () => {
    const repo = normalizeRepo({
      id: 101,
      name: 'portflow',
      description: 'Keep portfolios in sync',
      language: 'JavaScript',
      topics: ['react', 'github', ''],
      html_url: 'https://github.com/aafreenm7/portflow',
      homepage: 'https://portflow.example.com',
      updated_at: '2026-12-04T10:00:00Z',
      stargazers_count: 27,
      languages_url: 'https://api.github.com/repos/aafreenm7/portflow/languages',
    })

    assert.deepEqual(repo, {
      id: 101,
      name: 'portflow',
      description: 'Keep portfolios in sync',
      language: 'JavaScript',
      topics: ['react', 'github'],
      htmlUrl: 'https://github.com/aafreenm7/portflow',
      homepage: 'https://portflow.example.com/',
      updatedAt: '2026-12-04T10:00:00Z',
      stargazersCount: 27,
    })

    const unsafeRepo = normalizeRepo({
      id: 102,
      name: 'unsafe',
      description: null,
      language: null,
      topics: null,
      html_url: 'https://github.com/aafreenm7/unsafe',
      homepage: 'javascript:alert(1)',
    })

    assert.equal(unsafeRepo.homepage, null)
    assert.deepEqual(unsafeRepo.topics, [])
    assert.equal(unsafeRepo.updatedAt, null)
    assert.equal(unsafeRepo.stargazersCount, 0)
  })
})

describe('GitHub public GET requests (Task 1 tracer)', () => {
  it('fetches profile and initial 12 repositories with unauthenticated GET and omitted credentials', async () => {
    const calls = []
    const mockFetch = async (url, init) => {
      calls.push({ url, init })
      if (url === 'https://api.github.com/users/aafreenm7') {
        return new Response(
          JSON.stringify({
            login: 'aafreenm7',
            name: 'Aafreen Mujawar',
            avatar_url: null,
            bio: 'Full-stack developer',
            html_url: 'https://github.com/aafreenm7',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (
        url ===
        'https://api.github.com/users/aafreenm7/repos?per_page=12&sort=updated&type=owner'
      ) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              name: 'repo-one',
              description: 'First project',
              language: 'JavaScript',
              topics: ['vite'],
              html_url: 'https://github.com/aafreenm7/repo-one',
              homepage: '',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      throw new Error(`Unexpected URL: ${url}`)
    }

    const profile = await fetchGitHubProfile('aafreenm7', { fetchImpl: mockFetch })
    const reposResult = await fetchGitHubRepos('aafreenm7', { fetchImpl: mockFetch })

    assert.equal(profile.login, 'aafreenm7')
    assert.equal(reposResult.repos.length, 1)
    assert.equal(reposResult.repos[0].language, 'JavaScript')
    assert.equal(calls.length, 2)

    for (const call of calls) {
      assert.equal(call.init.method, 'GET')
      assert.equal(call.init.credentials, 'omit')
      assert.equal(call.init.headers.Accept, 'application/vnd.github+json')
      assert.equal(call.init.headers['X-GitHub-Api-Version'], '2026-03-10')
      assert.equal('Authorization' in call.init.headers, false)
      assert.equal('authorization' in call.init.headers, false)
      assert.equal(call.url.includes('/languages'), false)
    }
  })

  it('encodes username path segments safely', async () => {
    const urls = []
    const mockFetch = async (url) => {
      urls.push(url)
      return new Response(
        JSON.stringify({
          login: 'user',
          html_url: 'https://github.com/user',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    await fetchGitHubProfile('a/b?c=1', { fetchImpl: mockFetch })
    assert.equal(urls[0], 'https://api.github.com/users/a%2Fb%3Fc%3D1')
  })
})

describe('Error classification, UTC rate-limit metadata, and partial profile recovery (Task 2)', () => {
  it('formats UTC epoch seconds to YYYY-MM-DD HH:MM:SS UTC', () => {
    const epochMs = Date.UTC(2026, 11, 4, 15, 30, 0)
    assert.equal(formatUtcTimestamp(epochMs), '2026-12-04 15:30:00 UTC')
  })

  it('classifies profile 404 as not_found and repo 404 as api_error', async () => {
    const mockFetch = async () =>
      new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })

    await assert.rejects(
      () => fetchGitHubProfile('missing-user', { fetchImpl: mockFetch }),
      (err) => err.kind === 'not_found' && err.status === 404,
    )

    await assert.rejects(
      () => fetchGitHubRepos('missing-repos', { fetchImpl: mockFetch }),
      (err) => err.kind === 'api_error' && err.status === 404,
    )
  })

  it('classifies 403/429 rate limits with and without reliable reset metadata, and keeps non-rate 403 as api_error', async () => {
    const resetSeconds = Math.floor(Date.UTC(2026, 11, 4, 15, 30, 0) / 1000)
    const rateWithResetFetch = async () =>
      new Response(JSON.stringify({ message: 'API rate limit exceeded' }), {
        status: 403,
        headers: {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(resetSeconds),
        },
      })

    await assert.rejects(
      () => fetchGitHubProfile('aafreenm7', { fetchImpl: rateWithResetFetch }),
      (err) =>
        err.kind === 'rate_limit' &&
        err.status === 403 &&
        err.resetAtUtc === '2026-12-04 15:30:00 UTC' &&
        err.resetEpochMs === resetSeconds * 1000,
    )

    const rateUnknownResetFetch = async () =>
      new Response(JSON.stringify({ message: 'You have exceeded a secondary rate limit' }), {
        status: 429,
      })

    await assert.rejects(
      () => fetchGitHubProfile('aafreenm7', { fetchImpl: rateUnknownResetFetch }),
      (err) =>
        err.kind === 'rate_limit' &&
        err.status === 429 &&
        err.resetAtUtc === null &&
        err.resetEpochMs === null,
    )

    const forbiddenNonRateFetch = async () =>
      new Response(JSON.stringify({ message: 'Forbidden resource' }), { status: 403 })

    await assert.rejects(
      () => fetchGitHubProfile('aafreenm7', { fetchImpl: forbiddenNonRateFetch }),
      (err) => err.kind === 'api_error' && err.status === 403,
    )
  })

  it('classifies network failures, timeouts, and 5xx HTTP errors distinctly', async () => {
    const networkFetch = async () => {
      throw new TypeError('Failed to fetch')
    }
    await assert.rejects(
      () => fetchGitHubProfile('aafreenm7', { fetchImpl: networkFetch }),
      (err) => err.kind === 'network',
    )

    const timeoutFetch = async () => {
      const err = new Error('Timed out')
      err.name = 'TimeoutError'
      throw err
    }
    await assert.rejects(
      () => fetchGitHubProfile('aafreenm7', { fetchImpl: timeoutFetch }),
      (err) => err.kind === 'timeout',
    )

    const serverErrorFetch = async () =>
      new Response(JSON.stringify({ message: 'Internal Server Error' }), { status: 500 })
    await assert.rejects(
      () => fetchGitHubProfile('aafreenm7', { fetchImpl: serverErrorFetch }),
      (err) => err.kind === 'api_error' && err.status === 500,
    )
  })

  it('preserves profile when profile succeeds with empty repos or when initial repos request fails', async () => {
    const emptyReposFetch = async (url) => {
      if (url.endsWith('/users/emptyuser')) {
        return new Response(
          JSON.stringify({ login: 'emptyuser', name: 'Empty User', html_url: 'https://github.com/emptyuser' }),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify([]), { status: 200 })
    }

    const emptyResult = await lookupGitHubUser('emptyuser', { fetchImpl: emptyReposFetch })
    assert.equal(emptyResult.profile.login, 'emptyuser')
    assert.deepEqual(emptyResult.repos, [])
    assert.equal(emptyResult.repoError, null)

    const repoFailFetch = async (url) => {
      if (url.endsWith('/users/aafreenm7')) {
        return new Response(
          JSON.stringify({ login: 'aafreenm7', name: 'Aafreen', html_url: 'https://github.com/aafreenm7' }),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify({ message: 'Upstream failure' }), { status: 502 })
    }

    const partialResult = await lookupGitHubUser('aafreenm7', { fetchImpl: repoFailFetch })
    assert.equal(partialResult.profile.login, 'aafreenm7')
    assert.deepEqual(partialResult.repos, [])
    assert.equal(partialResult.repoError.kind, 'api_error')
    assert.equal(partialResult.repoError.status, 502)
  })

  it('formats UI-SPEC copy and enforces manual retry gate until known UTC reset', () => {
    const resetEpochMs = Date.UTC(2026, 11, 4, 15, 30, 0)
    const rateLimitWithReset = {
      kind: 'rate_limit',
      status: 403,
      resetAtUtc: '2026-12-04 15:30:00 UTC',
      resetEpochMs,
    }
    const presentation = getErrorPresentation(rateLimitWithReset)
    assert.equal(
      presentation.message,
      "GitHub's API rate limit was reached. It may return at 2026-12-04 15:30:00 UTC. Wait until that time, then retry manually.",
    )
    assert.equal(presentation.meta, 'Status: 403 · Reset: 2026-12-04 15:30:00 UTC')
    assert.equal(isRateLimitRetryDisabled(rateLimitWithReset, resetEpochMs - 1000), true)
    assert.equal(isRateLimitRetryDisabled(rateLimitWithReset, resetEpochMs), false)

    const unknownReset = {
      kind: 'rate_limit',
      status: 429,
      resetAtUtc: null,
      resetEpochMs: null,
    }
    const unknownPresentation = getErrorPresentation(unknownReset)
    assert.equal(
      unknownPresentation.message,
      "GitHub's API limit prevented this request. Wait a moment, then retry manually.",
    )
    assert.equal(unknownPresentation.meta, 'Status: 429')
    assert.equal(isRateLimitRetryDisabled(unknownReset, resetEpochMs), false)

    assert.equal(
      getErrorPresentation({ kind: 'not_found' }).message,
      "GitHub couldn't find that username. Check the spelling and search again.",
    )
    assert.equal(
      getErrorPresentation({ kind: 'network' }).message,
      "We couldn't reach GitHub. Check your connection, then retry the search.",
    )
    assert.equal(
      getErrorPresentation({ kind: 'timeout' }).message,
      "We couldn't reach GitHub. Check your connection, then retry the search.",
    )
    assert.equal(
      getErrorPresentation({ kind: 'api_error', status: 500 }).message,
      'GitHub returned an error. Retry in a moment or check that the username is correct.',
    )
  })
})

describe('On-demand Link pagination, deduplication, and failed-page retry (Plan 02 Task 1)', () => {
  it('parseNextLink extracts api.github.com rel="next" and rejects external origins', () => {
    const header =
      '<https://api.github.com/user/123/repos?per_page=12&page=2>; rel="next", <https://api.github.com/user/123/repos?per_page=12&page=5>; rel="last"'
    assert.equal(
      parseNextLink(header),
      'https://api.github.com/user/123/repos?per_page=12&page=2',
    )

    assert.equal(
      parseNextLink('<https://evil.example.com/repos?page=2>; rel="next"'),
      null,
    )
    assert.equal(
      parseNextLink('<http://api.github.com/user/123/repos?page=2>; rel="next"'),
      null,
    )
    assert.equal(
      parseNextLink('<https://api.github.com/user/123/repos?page=1>; rel="prev"'),
      null,
    )
  })

  it('appendUniqueRepos preserves first-seen order and deduplicates stable IDs', () => {
    const existing = [
      { id: 10, name: 'ten' },
      { id: 20, name: 'twenty' },
    ]
    const incoming = [
      { id: 20, name: 'twenty-updated' },
      { id: 30, name: 'thirty' },
      { id: 10, name: 'ten-duplicate' },
    ]

    assert.deepEqual(appendUniqueRepos(existing, incoming), [
      { id: 10, name: 'ten' },
      { id: 20, name: 'twenty' },
      { id: 30, name: 'thirty' },
    ])
  })

  it('follows multi-page Link URLs without refetching prior pages and retries only failed page', async () => {
    const requestedUrls = []
    let failPage2Once = true

    const mockFetch = async (url, init) => {
      requestedUrls.push({ url, method: init.method, credentials: init.credentials })
      if (
        url ===
        'https://api.github.com/users/aafreenm7/repos?per_page=12&sort=updated&type=owner'
      ) {
        return new Response(
          JSON.stringify([
            { id: 1, name: 'r1', html_url: 'https://github.com/aafreenm7/r1' },
            { id: 2, name: 'r2', html_url: 'https://github.com/aafreenm7/r2' },
          ]),
          {
            status: 200,
            headers: {
              Link: '<https://api.github.com/user/99/repos?per_page=12&sort=updated&type=owner&page=2>; rel="next"',
            },
          },
        )
      }
      if (url === 'https://api.github.com/user/99/repos?per_page=12&sort=updated&type=owner&page=2') {
        if (failPage2Once) {
          failPage2Once = false
          return new Response(JSON.stringify({ message: 'Bad Gateway' }), { status: 502 })
        }
        return new Response(
          JSON.stringify([
            { id: 2, name: 'r2-dup', html_url: 'https://github.com/aafreenm7/r2' },
            { id: 3, name: 'r3', html_url: 'https://github.com/aafreenm7/r3' },
          ]),
          { status: 200 },
        )
      }
      throw new Error(`Unexpected URL: ${url}`)
    }

    const page1 = await fetchGitHubRepos('aafreenm7', { fetchImpl: mockFetch })
    assert.equal(page1.repos.length, 2)
    assert.equal(
      page1.nextUrl,
      'https://api.github.com/user/99/repos?per_page=12&sort=updated&type=owner&page=2',
    )
    assert.equal(requestedUrls.length, 1)

    await assert.rejects(
      () => fetchGitHubReposPage(page1.nextUrl, { fetchImpl: mockFetch }),
      (err) => err.kind === 'api_error' && err.status === 502,
    )
    assert.equal(requestedUrls.length, 2)

    const retryPage2 = await fetchGitHubReposPage(page1.nextUrl, { fetchImpl: mockFetch })
    assert.equal(requestedUrls.length, 3)
    assert.equal(
      requestedUrls[2].url,
      'https://api.github.com/user/99/repos?per_page=12&sort=updated&type=owner&page=2',
    )
    assert.equal(retryPage2.nextUrl, null)

    const merged = appendUniqueRepos(page1.repos, retryPage2.repos)
    assert.deepEqual(
      merged.map((repo) => repo.id),
      [1, 2, 3],
    )
  })

  it('rejects non-GitHub-API next-page origins before issuing fetch', async () => {
    let called = false
    await assert.rejects(
      () =>
        fetchGitHubReposPage('https://attacker.example/repos?page=2', {
          fetchImpl: async () => {
            called = true
            return new Response('[]', { status: 200 })
          },
        }),
      (err) => err.kind === 'api_error',
    )
    assert.equal(called, false)
  })
})

function collectFiles(rootDir, extensions) {
  if (!existsSync(rootDir)) return []
  const entries = readdirSync(rootDir, { withFileTypes: true })
  const results = []
  for (const entry of entries) {
    const fullPath = join(rootDir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, extensions))
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath)
    }
  }
  return results
}

describe('UI-SPEC contract, responsive styles, and security regression scan (Plan 02 Task 2)', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  it('exports exact UI-SPEC copy constants used by the React screen', () => {
    assert.equal(UI_COPY.primaryCta, 'Search')
    assert.equal(UI_COPY.idleHeading, 'Find a GitHub profile')
    assert.equal(
      UI_COPY.idleBody,
      'Enter a public GitHub username to view profile details and repositories.',
    )
    assert.equal(UI_COPY.initialLoading, 'Loading GitHub profile…')
    assert.equal(UI_COPY.emptyHeading, 'No public repositories')
    assert.equal(UI_COPY.emptyBody, 'This profile has no public repositories to display.')
    assert.equal(UI_COPY.laterPageLoading, 'Loading…')
    assert.equal(UI_COPY.laterPageRetryCta, 'Retry loading')
    assert.equal(UI_COPY.profileExternalLink, 'View profile on GitHub')
    assert.equal(UI_COPY.demoRepoLink, 'Live demo')
  })

  it('index.css and App.css implement light minimalistic theme tokens and responsive rules without heavy dark theme', () => {
    const indexCss = readFileSync(join(projectRoot, 'src', 'index.css'), 'utf8')
    const appCss = readFileSync(join(projectRoot, 'src', 'App.css'), 'utf8')

    assert.equal(indexCss.includes('#aa3bff'), false)
    assert.equal(indexCss.includes('#0b0d10'), false)
    assert.match(indexCss, /#fafaf8/i)
    assert.match(indexCss, /#ffffff/i)
    assert.match(indexCss, /#222222/i)
    assert.match(indexCss, /#4263eb/i)
    assert.match(appCss, /max-width:\s*1040px/i)
    assert.match(appCss, /min-width:\s*768px/i)
    assert.match(appCss, /:focus-visible/)
    assert.match(appCss, /min-height:\s*44px/)
    assert.match(appCss, /overflow-wrap:\s*anywhere/)
  })

  it('src and dist bundle contain no credentials, Authorization headers, non-GET GitHub calls, /languages calls, or destination writes', () => {
    const srcFiles = collectFiles(join(projectRoot, 'src'), ['.js', '.jsx', '.css'])
    assert.ok(srcFiles.length > 0, 'Expected application source files under src/')

    const distFiles = collectFiles(join(projectRoot, 'dist'), ['.js', '.css', '.html'])
    const filesToScan = [...srcFiles, ...distFiles]

    const tokenPrefixes = [
      ['gh', 'p_'].join(''),
      ['github', '_pat_'].join(''),
      ['gh', 'o_'].join(''),
      ['gh', 'u_'].join(''),
      ['gh', 's_'].join(''),
      ['gh', 'r_'].join(''),
      ['VITE_', 'GITHUB_TOKEN'].join(''),
    ]

    for (const filePath of filesToScan) {
      const content = readFileSync(filePath, 'utf8')

      for (const prefix of tokenPrefixes) {
        assert.equal(
          content.includes(prefix),
          false,
          `Found credential-shaped literal (${prefix}) in ${filePath}`,
        )
      }

      assert.equal(
        /\bAuthorization\b/i.test(content),
        false,
        `Found Authorization reference in ${filePath}`,
      )
      assert.equal(
        /\/repos\/[^/\s]+\/[^/\s]+\/languages/.test(content),
        false,
        `Found per-repository /languages endpoint in ${filePath}`,
      )
      assert.equal(
        /\/repos\/[^/\s]+\/[^/\s]+\/contents/.test(content),
        false,
        `Found repository contents write/read endpoint in ${filePath}`,
      )
      assert.equal(
        /method\s*:\s*['"](POST|PUT|PATCH|DELETE)['"]/i.test(content),
        false,
        `Found non-GET HTTP method in ${filePath}`,
      )
    }

    for (const filePath of srcFiles) {
      const content = readFileSync(filePath, 'utf8')
      assert.equal(
        /dangerouslySetInnerHTML/.test(content),
        false,
        `Found unsafe HTML rendering in ${filePath}`,
      )
    }

    const jsxFiles = collectFiles(join(projectRoot, 'src'), ['.jsx'])
    let hasExternalLink = false
    let hasStatusRole = false
    for (const filePath of jsxFiles) {
      const jsx = readFileSync(filePath, 'utf8')
      if (/target="_blank"/.test(jsx)) {
        hasExternalLink = true
        assert.equal(/rel="noopener noreferrer"/.test(jsx), true, `Missing rel="noopener noreferrer" in ${filePath}`)
      }
      if (/role="status"/.test(jsx) && /aria-live="polite"/.test(jsx)) {
        hasStatusRole = true
      }
    }
    assert.equal(hasExternalLink, true)
    assert.equal(hasStatusRole, true)
  })
})

describe('Light minimalistic redesign layout, typography, accessibility, and scope checks', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  it('exports all Phase 2 UI_COPY constants matching 02-UI-SPEC.md', () => {
    assert.equal(UI_COPY.navOverview, 'Overview')
    assert.equal(UI_COPY.navDashboard, 'Dashboard')
    assert.equal(UI_COPY.landingOpenDashboard, 'Open Dashboard')
    assert.equal(UI_COPY.landingPreviewSample, 'Preview with aafreenm7')
    assert.equal(UI_COPY.landingHeroHeading, 'Sync your existing portfolio and GitHub README')
    assert.match(UI_COPY.landingHeroBody, /without building a new site/i)
    assert.equal(UI_COPY.dashboardPrimaryCta, 'Search profile')
    assert.equal(UI_COPY.clearFiltersCta, 'Clear filters')
    assert.equal(UI_COPY.emptyFilteredHeading, 'No matching repositories')
  })

  it('CSS enforces landing, onboarding stepper, filter bar, disclosure, 4-size typography, and reduced-motion rules', () => {
    const indexCss = readFileSync(join(projectRoot, 'src', 'index.css'), 'utf8')
    const appCss = readFileSync(join(projectRoot, 'src', 'App.css'), 'utf8')
    const combinedCss = `${indexCss}\n${appCss}`

    assert.match(appCss, /\.top-nav\b/)
    assert.match(appCss, /\.landing-hero\b/)
    assert.match(appCss, /\.flow-diagram\b/)
    assert.match(appCss, /\.stepper-steps\b/)
    assert.match(appCss, /\.filter-bar\b/)
    assert.match(appCss, /\.toggle-pill\b/)
    assert.match(appCss, /\.advanced-disclosure\b/)
    assert.match(appCss, /\.status-ledger\b/)
    assert.match(combinedCss, /prefers-reduced-motion:\s*reduce/)

    const fontSizes = [...combinedCss.matchAll(/font-size:\s*(\d+)px/g)].map((m) => Number(m[1]))
    assert.ok(fontSizes.length > 0)
    for (const size of fontSizes) {
      assert.ok([14, 16, 20, 28].includes(size), `Unexpected font-size ${size}px in CSS`)
    }
  })

  it('components enforce aria-current, aria-pressed, and zero credential persistence across localStorage or sessionStorage', () => {
    const srcFiles = collectFiles(join(projectRoot, 'src'), ['.js', '.jsx'])
    for (const filePath of srcFiles) {
      const content = readFileSync(filePath, 'utf8')
      assert.equal(
        /\bsessionStorage\b/.test(content),
        false,
        `Found forbidden sessionStorage usage in ${filePath}`,
      )
      if (/\blocalStorage\b/.test(content)) {
        assert.match(
          filePath,
          /(projectStore|integrationConfig)\.js$/,
          `localStorage should be isolated to non-credential config stores (${filePath})`,
        )
        assert.equal(
          /setItem\([^)]*(token|secret|password|pat|auth)/i.test(content),
          false,
          `Found credential-shaped localStorage key in ${filePath}`,
        )
      }
    }

    const appSource = readFileSync(join(projectRoot, 'src', 'App.jsx'), 'utf8')
    const repoBrowserSource = readFileSync(
      join(projectRoot, 'src', 'components', 'RepoBrowserPanel.jsx'),
      'utf8',
    )
    const curatedRowSource = readFileSync(
      join(projectRoot, 'src', 'components', 'CuratedProjectRow.jsx'),
      'utf8',
    )
    const overviewSource = readFileSync(join(projectRoot, 'src', 'components', 'OverviewPage.jsx'), 'utf8')

    assert.equal(/aria-current=/.test(appSource), true)
    assert.equal(/aria-pressed=/.test(repoBrowserSource), true)
    assert.equal(/aria-pressed=/.test(curatedRowSource), true)
    assert.equal(/useEffect\s*\(/.test(overviewSource), false)
  })
})
