import { getGitHubJson, safeHttpsUrl } from './github.js'
import { buildExportDocument, normalizeCuratedProject } from '../utils/projectSchema.js'

function decodeBase64Utf8(base64Content) {
  if (typeof base64Content !== 'string') return ''
  const clean = base64Content.replace(/\s+/g, '')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder('utf-8').decode(bytes)
}

/**
 * Parse a GitHub repository URL or owner/repo slug safely.
 */
export function parseGitHubRepoInput(rawInput) {
  if (typeof rawInput !== 'string') return null
  const trimmed = rawInput.trim()
  if (!trimmed) return null

  let owner
  let repo

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'github.com') {
        return null
      }
      const segments = parsed.pathname.split('/').filter(Boolean)
      if (segments.length < 2) return null
      owner = segments[0]
      repo = segments[1].replace(/\.git$/i, '')
    } catch {
      return null
    }
  } else {
    const segments = trimmed.replace(/^\/+|\/+$/g, '').split('/')
    if (segments.length !== 2) return null
    owner = segments[0]
    repo = segments[1].replace(/\.git$/i, '')
  }

  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    return null
  }
  if (owner === '..' || repo === '..' || owner === '.' || repo === '.') {
    return null
  }

  return {
    owner,
    repo,
    slug: `${owner}/${repo}`,
    htmlUrl: `https://github.com/${owner}/${repo}`,
  }
}

/**
 * Validate a relative repository destination file path (rejecting traversal or leading slashes).
 */
export function validateRelativeRepoPath(rawPath) {
  if (typeof rawPath !== 'string') return null
  const normalized = rawPath.trim().replace(/\\/g, '/')
  if (!normalized || normalized.startsWith('/') || normalized.includes('//')) return null
  if (/[\r\n\0]/.test(normalized)) return null
  const segments = normalized.split('/')
  if (segments.some((seg) => !seg || seg === '.' || seg === '..')) {
    return null
  }
  return normalized
}

/**
 * Validate a Git branch name safely before using it in URLs or configs.
 */
export function validateBranchName(rawBranch) {
  if (typeof rawBranch !== 'string') return null
  const trimmed = rawBranch.trim()
  if (!trimmed || trimmed.startsWith('/') || trimmed.endsWith('/') || trimmed.includes('..')) {
    return null
  }
  if (/[\s~^:?*[\\\r\n\0]/.test(trimmed) || trimmed.endsWith('.lock')) {
    return null
  }
  return trimmed
}

/**
 * Derive an existing portfolio's public website URL when homepage or GitHub Pages is configured.
 */
export function resolvePortfolioWebsiteUrl(repoMeta, owner, repo) {
  const directHomepage = safeHttpsUrl(repoMeta?.homepage)
  if (directHomepage) return directHomepage

  if (repoMeta?.has_pages && owner && repo) {
    const isUserSite = repo.toLowerCase() === `${owner.toLowerCase()}.github.io`
    return isUserSite
      ? `https://${owner.toLowerCase()}.github.io/`
      : `https://${owner.toLowerCase()}.github.io/${encodeURIComponent(repo)}/`
  }

  return null
}

/**
 * Classify a portfolio repository into supported integration strategies without claiming universal support.
 */
export function detectPortfolioFramework({
  treePaths = [],
  packageJson = null,
  indexHtml = '',
  hasPages = false,
  repoName = '',
} = {}) {
  const lowerPaths = new Set(treePaths.map((p) => String(p).toLowerCase()))
  const deps = {
    ...(packageJson?.dependencies || {}),
    ...(packageJson?.devDependencies || {}),
  }
  const hasReact = Boolean(deps.react || deps['react-dom'])
  const hasVite =
    Boolean(deps.vite) ||
    lowerPaths.has('vite.config.js') ||
    lowerPaths.has('vite.config.ts') ||
    lowerPaths.has('vite.config.mjs')

  const hasEditorialProjectMarkup =
    /<section[^>]+id=["']work["']/i.test(indexHtml) && /class=["'][^"']*\bproj\b/i.test(indexHtml)

  if (hasReact && hasVite) {
    return {
      frameworkId: 'react-vite',
      label: 'React + Vite',
      supported: true,
      suggestedDataPath: lowerPaths.has('public') ? 'public/projects.json' : 'src/data/projects.json',
      usesEditorialCards: false,
      notes: 'Detected React and Vite configuration. Supports direct ES module import or public JSON loading.',
      limitationNote: 'Keep unrelated routes, components, and CSS untouched; render only your projects section from projects.json.',
    }
  }

  if (hasReact) {
    return {
      frameworkId: 'react',
      label: 'React',
      supported: true,
      suggestedDataPath: 'src/data/projects.json',
      usesEditorialCards: false,
      notes: 'Detected React dependency without Vite. Use the React hook/component snippet with projects.json.',
      limitationNote: 'Custom build pipelines outside Create React App or Vite may require adjusting the import path.',
    }
  }

  const isGitHubPagesStatic =
    hasPages ||
    lowerPaths.has('cname') ||
    String(repoName).toLowerCase().endsWith('.github.io')

  if (lowerPaths.has('index.html')) {
    return {
      frameworkId: isGitHubPagesStatic ? 'github-pages' : 'plain-html',
      label: isGitHubPagesStatic ? 'GitHub Pages (HTML / CSS / JS)' : 'Plain HTML, CSS & JavaScript',
      supported: true,
      suggestedDataPath: 'projects.json',
      usesEditorialCards: hasEditorialProjectMarkup,
      notes: hasEditorialProjectMarkup
        ? 'Detected static index.html with an existing .proj card container (one-time data-driven migration supported while preserving visual styles).'
        : 'Detected static index.html without a JS bundler. Load projects.json cleanly at runtime with portflow-loader.js.',
      limitationNote: isGitHubPagesStatic
        ? 'GitHub Pages serves relative static files cleanly from your published branch.'
        : 'Requires serving the site over HTTP/HTTPS (GitHub Pages, Vite preview, etc.) so fetch("./projects.json") succeeds.',
    }
  }

  return {
    frameworkId: 'generic-json',
    label: 'Generic JSON Integration',
    supported: false,
    suggestedDataPath: 'projects.json',
    usesEditorialCards: false,
    notes: 'Framework could not be mapped to React, React+Vite, Plain HTML/JS, or static GitHub Pages.',
    limitationNote:
      'PortFlow does not claim universal framework compatibility. Use the standardized v1.0.0 projects.json file and adapt your framework template manually.',
  }
}

/**
 * Inspect an existing public GitHub repository read-only via api.github.com.
 */
export async function inspectPortfolioRepository(
  { repoInput, branchInput = '', dataPathInput = '' },
  { fetchImpl = globalThis.fetch, signal } = {},
) {
  const parsedRepo = parseGitHubRepoInput(repoInput)
  if (!parsedRepo) {
    throw new Error('Enter a valid GitHub repository URL or owner/repo slug.')
  }

  const { data: repoMeta } = await getGitHubJson(
    `https://api.github.com/repos/${encodeURIComponent(parsedRepo.owner)}/${encodeURIComponent(parsedRepo.repo)}`,
    { fetchImpl, signal },
  )

  const targetBranch =
    validateBranchName(branchInput) ||
    validateBranchName(repoMeta.default_branch) ||
    'main'

  const { data: treeData } = await getGitHubJson(
    `https://api.github.com/repos/${encodeURIComponent(parsedRepo.owner)}/${encodeURIComponent(parsedRepo.repo)}/git/trees/${encodeURIComponent(targetBranch)}?recursive=1`,
    { fetchImpl, signal },
  )

  const treeEntries = Array.isArray(treeData.tree)
    ? treeData.tree.filter((entry) => entry && entry.type === 'blob' && typeof entry.path === 'string')
    : []
  const treePaths = treeEntries.map((entry) => entry.path)

  async function readBlobByPath(targetPath) {
    const match = treeEntries.find((entry) => entry.path === targetPath)
    if (!match || !match.sha) return null
    const { data: blob } = await getGitHubJson(
      `https://api.github.com/repos/${encodeURIComponent(parsedRepo.owner)}/${encodeURIComponent(parsedRepo.repo)}/git/blobs/${encodeURIComponent(match.sha)}`,
      { fetchImpl, signal },
    )
    if (blob?.encoding === 'base64' && typeof blob.content === 'string') {
      return decodeBase64Utf8(blob.content)
    }
    return typeof blob?.content === 'string' ? blob.content : null
  }

  let packageJson = null
  if (treePaths.includes('package.json')) {
    try {
      const rawPkg = await readBlobByPath('package.json')
      packageJson = rawPkg ? JSON.parse(rawPkg) : null
    } catch {
      packageJson = null
    }
  }

  const indexHtml = treePaths.includes('index.html')
    ? (await readBlobByPath('index.html')) || ''
    : ''

  const framework = detectPortfolioFramework({
    treePaths,
    packageJson,
    indexHtml,
    hasPages: Boolean(repoMeta.has_pages),
    repoName: parsedRepo.repo,
  })

  const effectiveDataPath =
    validateRelativeRepoPath(dataPathInput) || framework.suggestedDataPath

  let existingProjectsDoc = null
  let existingDataError = null
  if (treePaths.includes(effectiveDataPath)) {
    try {
      const rawData = await readBlobByPath(effectiveDataPath)
      existingProjectsDoc = rawData ? JSON.parse(rawData) : null
    } catch {
      existingDataError = `Existing file at ${effectiveDataPath} is not valid JSON.`
    }
  }

  return {
    owner: parsedRepo.owner,
    repo: parsedRepo.repo,
    slug: parsedRepo.slug,
    htmlUrl: safeHttpsUrl(repoMeta.html_url) || parsedRepo.htmlUrl,
    branch: targetBranch,
    defaultBranch: repoMeta.default_branch || 'main',
    websiteUrl: resolvePortfolioWebsiteUrl(repoMeta, parsedRepo.owner, parsedRepo.repo),
    hasPages: Boolean(repoMeta.has_pages),
    treePaths: treePaths.slice(0, 80),
    truncatedTree: Boolean(treeData.truncated),
    framework,
    dataPath: effectiveDataPath,
    hasExistingDataFile: treePaths.includes(effectiveDataPath),
    existingProjectsDoc,
    existingDataError,
    indexHtmlSnippetPresent: Boolean(indexHtml),
  }
}

/**
 * Compute deterministic added, updated, removed, and unchanged projects against existing destination data.
 */
export function computePortfolioDiff(existingDocument, curatedProjects, sourceUsername = '') {
  const built = buildExportDocument(curatedProjects, { sourceUsername })
  const nextProjects = built.document.projects
  const existingRaw = Array.isArray(existingDocument?.projects) ? existingDocument.projects : []

  const existingNormalized = []
  for (let i = 0; i < existingRaw.length; i += 1) {
    try {
      existingNormalized.push(normalizeCuratedProject(existingRaw[i], i))
    } catch {
      // Ignore malformed historical entry during comparison
    }
  }

  const existingById = new Map(existingNormalized.map((item) => [String(item.id), item]))
  const nextById = new Map(nextProjects.map((item) => [String(item.id), item]))

  const added = []
  const updated = []
  const unchanged = []
  const removed = []

  for (const project of nextProjects) {
    const prev = existingById.get(String(project.id))
    if (!prev) {
      added.push(project)
      continue
    }
    const prevComparable = JSON.stringify({
      customTitle: prev.customTitle,
      customDescription: prev.customDescription,
      htmlUrl: prev.htmlUrl,
      homepage: prev.homepage,
      technologies: prev.technologies,
      featured: prev.featured,
      order: prev.order,
    })
    const nextComparable = JSON.stringify({
      customTitle: project.customTitle,
      customDescription: project.customDescription,
      htmlUrl: project.htmlUrl,
      homepage: project.homepage,
      technologies: project.technologies,
      featured: project.featured,
      order: project.order,
    })
    if (prevComparable !== nextComparable) {
      updated.push(project)
    } else {
      unchanged.push(project)
    }
  }

  for (const prev of existingNormalized) {
    if (!nextById.has(String(prev.id))) {
      removed.push(prev)
    }
  }

  const hasChanges =
    !existingDocument ||
    added.length > 0 ||
    updated.length > 0 ||
    removed.length > 0

  return {
    exportResult: built,
    selectedCount: nextProjects.length,
    added,
    updated,
    removed,
    unchanged,
    hasChanges,
  }
}
