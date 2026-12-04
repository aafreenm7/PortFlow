import { getGitHubJson, safeHttpsUrl } from './github.js'
import { validateBranchName } from './portfolioIntegration.js'

export const PORTFLOW_MARKER_START = '<!-- PORTFLOW:START -->'
export const PORTFLOW_MARKER_END = '<!-- PORTFLOW:END -->'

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

function findAllOccurrences(haystack, needle) {
  const indices = []
  let fromIndex = 0
  while (fromIndex <= haystack.length) {
    const idx = haystack.indexOf(needle, fromIndex)
    if (idx === -1) break
    indices.push(idx)
    fromIndex = idx + needle.length
  }
  return indices
}

function escapeMarkdownText(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .trim()
}

function escapeMarkdownTableCell(value) {
  return escapeMarkdownText(value).replace(/\|/g, '\\|')
}

/**
 * Validate PORTFLOW managed-section markers cleanly and fail closed on malformed pairs.
 */
export function inspectReadmeMarkers(readmeText) {
  const source = typeof readmeText === 'string' ? readmeText : ''
  const starts = findAllOccurrences(source, PORTFLOW_MARKER_START)
  const ends = findAllOccurrences(source, PORTFLOW_MARKER_END)

  if (starts.length === 0 && ends.length === 0) {
    return {
      status: 'missing',
      startCount: 0,
      endCount: 0,
      startIndex: -1,
      endIndex: -1,
      message:
        'PortFlow markers were not found in this README. Approve a one-time marker insertion to manage only your projects section.',
    }
  }

  if (starts.length !== 1 || ends.length !== 1) {
    return {
      status: 'malformed',
      startCount: starts.length,
      endCount: ends.length,
      startIndex: starts[0] ?? -1,
      endIndex: ends[0] ?? -1,
      message: `Expected exactly 1 ${PORTFLOW_MARKER_START} and 1 ${PORTFLOW_MARKER_END}, found ${starts.length} start and ${ends.length} end markers. Refusing to overwrite README.`,
    }
  }

  if (starts[0] >= ends[0]) {
    return {
      status: 'malformed',
      startCount: 1,
      endCount: 1,
      startIndex: starts[0],
      endIndex: ends[0],
      message: `Marker order is invalid (${PORTFLOW_MARKER_END} appears before ${PORTFLOW_MARKER_START}). Fix markers before syncing.`,
    }
  }

  return {
    status: 'valid',
    startCount: 1,
    endCount: 1,
    startIndex: starts[0],
    endIndex: ends[0],
    message: 'Valid PortFlow markers detected. Content outside markers will stay unchanged.',
  }
}

/**
 * Prepare deterministic ordered project items for profile README layouts.
 */
export function selectReadmeProjects(projects, { layout = 'compact', maxProjects = 6 } = {}) {
  const list = Array.isArray(projects) ? projects : []
  const visible = list
    .filter(
      (item) =>
        item &&
        item.visible !== false &&
        (!item.destinations || item.destinations.readme !== false) &&
        safeHttpsUrl(item.htmlUrl),
    )
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  const ordered =
    layout === 'featured'
      ? [...visible].sort((a, b) => {
          if (Boolean(b.featured) !== Boolean(a.featured)) {
            return b.featured ? 1 : -1
          }
          return (a.order ?? 0) - (b.order ?? 0)
        })
      : visible

  const limit = Number.isInteger(maxProjects) && maxProjects >= 1 ? maxProjects : 6
  return ordered.slice(0, limit)
}

/**
 * Render GitHub-compatible Markdown for the designated managed README section.
 */
export function renderProfileSectionMarkdown(
  projects,
  {
    layout = 'compact',
    heading = 'Featured Projects',
    maxProjects = 6,
    showTechnologies = true,
    showDemoLinks = true,
    showThumbnails = false,
  } = {},
) {
  const safeHeading = escapeMarkdownText(heading || 'Featured Projects')
  const items = selectReadmeProjects(projects, { layout, maxProjects })
  const lines = [`## ${safeHeading}`, '']

  if (items.length === 0) {
    lines.push('_No public portfolio projects selected yet._')
    return lines.join('\n')
  }

  if (layout === 'table') {
    lines.push('| Project | Description | Technologies | Links |')
    lines.push('| --- | --- | --- | --- |')
    for (const project of items) {
      const title = escapeMarkdownTableCell(project.customTitle || project.repoName)
      const repoUrl = safeHttpsUrl(project.htmlUrl)
      const demoUrl = showDemoLinks ? safeHttpsUrl(project.homepage) : null
      const desc = escapeMarkdownTableCell(project.customDescription || project.description || '—')
      const techs =
        showTechnologies && Array.isArray(project.technologies) && project.technologies.length > 0
          ? project.technologies.map((t) => `\`${escapeMarkdownTableCell(t)}\``).join(', ')
          : '—'
      const links = [
        `[GitHub](${repoUrl})`,
        ...(demoUrl ? [`[Live Demo](${demoUrl})`] : []),
      ].join(' · ')
      lines.push(`| **[${title}](${repoUrl})** | ${desc} | ${techs} | ${links} |`)
    }
    return lines.join('\n')
  }

  if (layout === 'featured') {
    items.forEach((project, idx) => {
      const title = escapeMarkdownText(project.customTitle || project.repoName)
      const repoUrl = safeHttpsUrl(project.htmlUrl)
      const demoUrl = showDemoLinks ? safeHttpsUrl(project.homepage) : null
      const desc = (project.customDescription || project.description || '').trim()
      const thumb = showThumbnails ? safeHttpsUrl(project.gifUrl || project.thumbnailUrl) : null

      lines.push(`### [${title}](${repoUrl})`)
      if (thumb) {
        lines.push('')
        lines.push(`![${title} preview](${thumb})`)
      }
      if (desc) {
        lines.push('')
        lines.push(desc.replace(/\r?\n/g, ' '))
      }
      const metaParts = [`[GitHub Repository](${repoUrl})`]
      if (demoUrl) metaParts.push(`[Live Demo](${demoUrl})`)
      if (showTechnologies && Array.isArray(project.technologies) && project.technologies.length > 0) {
        metaParts.push(`Tech: ${project.technologies.map((t) => `\`${escapeMarkdownText(t)}\``).join(', ')}`)
      }
      lines.push('')
      lines.push(metaParts.join(' · '))
      if (idx < items.length - 1) {
        lines.push('')
      }
    })
    return lines.join('\n')
  }

  // Default: compact list
  for (const project of items) {
    const title = escapeMarkdownText(project.customTitle || project.repoName)
    const repoUrl = safeHttpsUrl(project.htmlUrl)
    const demoUrl = showDemoLinks ? safeHttpsUrl(project.homepage) : null
    const desc = (project.customDescription || project.description || '').replace(/\r?\n/g, ' ').trim()
    const techs =
      showTechnologies && Array.isArray(project.technologies) && project.technologies.length > 0
        ? ` (${project.technologies.map((t) => escapeMarkdownText(t)).join(', ')})`
        : ''
    const demoSuffix = demoUrl ? ` · [Live Demo](${demoUrl})` : ''
    const descPart = desc ? ` — ${desc}` : ''
    lines.push(`- **[${title}](${repoUrl})**${descPart}${techs}${demoSuffix}`)
  }

  return lines.join('\n')
}

/**
 * Patch only content inside PORTFLOW markers while preserving surrounding content and line endings verbatim.
 */
export function patchReadmeWithMarkers({
  existingReadme = '',
  generatedSectionMarkdown = '',
  allowInsertWhenMissing = false,
}) {
  const source = typeof existingReadme === 'string' ? existingReadme : ''
  const eol = source.includes('\r\n') ? '\r\n' : '\n'
  const normalizedSection = String(generatedSectionMarkdown ?? '').replace(/\r?\n/g, eol)
  const markerInfo = inspectReadmeMarkers(source)

  if (markerInfo.status === 'malformed') {
    return {
      ok: false,
      status: 'malformed',
      changed: false,
      identicalContent: false,
      patchedReadme: null,
      error: markerInfo.message,
      markerInfo,
    }
  }

  const wrappedBlock = `${PORTFLOW_MARKER_START}${eol}${normalizedSection}${eol}${PORTFLOW_MARKER_END}`

  if (markerInfo.status === 'missing') {
    if (!allowInsertWhenMissing) {
      return {
        ok: false,
        status: 'missing',
        changed: false,
        identicalContent: false,
        patchedReadme: null,
        proposedBlock: wrappedBlock,
        error: markerInfo.message,
        markerInfo,
      }
    }

    const separator =
      source.length === 0
        ? ''
        : source.endsWith(`${eol}${eol}`)
          ? ''
          : source.endsWith(eol)
            ? eol
            : `${eol}${eol}`
    const patchedReadme = `${source}${separator}${wrappedBlock}${eol}`
    return {
      ok: true,
      status: 'inserted',
      changed: true,
      identicalContent: false,
      patchedReadme,
      error: null,
      markerInfo,
    }
  }

  const prefix = source.slice(0, markerInfo.startIndex + PORTFLOW_MARKER_START.length)
  const suffix = source.slice(markerInfo.endIndex)
  const patchedReadme = `${prefix}${eol}${normalizedSection}${eol}${suffix}`
  const changed = patchedReadme !== source

  return {
    ok: true,
    status: changed ? 'updated' : 'unchanged',
    changed,
    identicalContent: !changed,
    patchedReadme,
    error: null,
    markerInfo,
  }
}

/**
 * Inspect username/username profile repository and README.md read-only via api.github.com.
 */
export async function inspectProfileReadmeRepository(
  { username, branchInput = '' },
  { fetchImpl = globalThis.fetch, signal } = {},
) {
  const cleanUser = typeof username === 'string' ? username.trim() : ''
  if (!cleanUser || !/^[A-Za-z0-9_.-]+$/.test(cleanUser)) {
    throw new Error('Enter a valid GitHub username.')
  }

  const slug = `${cleanUser}/${cleanUser}`
  let repoMeta
  try {
    const res = await getGitHubJson(
      `https://api.github.com/repos/${encodeURIComponent(cleanUser)}/${encodeURIComponent(cleanUser)}`,
      { fetchImpl, signal },
    )
    repoMeta = res.data
  } catch (err) {
    if (err?.status === 404) {
      return {
        username: cleanUser,
        slug,
        repoExists: false,
        readmeExists: false,
        branch: validateBranchName(branchInput) || 'main',
        readmeText: '',
        markerInfo: inspectReadmeMarkers(''),
        htmlUrl: `https://github.com/${cleanUser}/${cleanUser}`,
      }
    }
    throw err
  }

  const targetBranch =
    validateBranchName(branchInput) ||
    validateBranchName(repoMeta.default_branch) ||
    'main'

  let readmeExists = false
  let readmeText = ''
  try {
    const refQuery = `?ref=${encodeURIComponent(targetBranch)}`
    const { data } = await getGitHubJson(
      `https://api.github.com/repos/${encodeURIComponent(cleanUser)}/${encodeURIComponent(cleanUser)}/readme${refQuery}`,
      { fetchImpl, signal },
    )
    if (typeof data?.content === 'string') {
      readmeText =
        data.encoding === 'base64' ? decodeBase64Utf8(data.content) : data.content
      readmeExists = true
    }
  } catch (err) {
    if (err?.status !== 404) {
      throw err
    }
  }

  return {
    username: cleanUser,
    slug,
    repoExists: true,
    readmeExists,
    branch: targetBranch,
    readmeText,
    markerInfo: inspectReadmeMarkers(readmeText),
    htmlUrl: safeHttpsUrl(repoMeta.html_url) || `https://github.com/${cleanUser}/${cleanUser}`,
  }
}
