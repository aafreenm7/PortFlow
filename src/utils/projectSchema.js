import { safeHttpsUrl } from '../services/github.js'

export const PROJECT_SCHEMA_VERSION = '1.0.0'

const VALID_MEDIA_TYPES = new Set(['video', 'gif', 'thumbnail'])

function cleanText(value) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function cleanOptionalText(value) {
  const trimmed = cleanText(value)
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Deduplicate and trim technology or topic tags case-insensitively.
 */
export function normalizeTagList(input) {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : []

  const seen = new Set()
  const normalized = []
  for (const item of rawList) {
    const tag = cleanText(String(item ?? ''))
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    normalized.push(tag)
  }
  return normalized
}

/**
 * Normalize raw demo media type metadata without fabricating unsupported media.
 */
export function resolveMediaType({ mediaType, demoVideoUrl, gifUrl, thumbnailUrl }) {
  if (typeof mediaType === 'string' && VALID_MEDIA_TYPES.has(mediaType)) {
    return mediaType
  }
  if (demoVideoUrl) return 'video'
  if (gifUrl) return 'gif'
  if (thumbnailUrl) return 'thumbnail'
  return null
}

/**
 * Convert a curated or GitHub repository record into the canonical versioned schema.
 */
export function normalizeCuratedProject(raw, fallbackOrder = 0) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('Curated project record must be an object')
  }

  const id = raw.id
  if (id === undefined || id === null || id === '') {
    throw new TypeError('Curated project record is missing stable id')
  }

  const repoName = cleanOptionalText(raw.repoName ?? raw.name)
  if (!repoName) {
    throw new TypeError('Curated project record is missing repoName')
  }

  const htmlUrl = safeHttpsUrl(raw.htmlUrl ?? raw.html_url)
  if (!htmlUrl) {
    throw new TypeError('Curated project record requires a valid HTTPS GitHub repository URL')
  }

  const language = cleanOptionalText(raw.language)
  const topics = normalizeTagList(raw.topics)
  const fallbackTech = normalizeTagList([language, ...topics])
  const technologies = Array.isArray(raw.technologies)
    ? normalizeTagList(raw.technologies)
    : typeof raw.technologies === 'string'
      ? normalizeTagList(raw.technologies)
      : fallbackTech

  const description = cleanOptionalText(raw.description)
  const customTitle = cleanOptionalText(raw.customTitle) ?? repoName
  const customDescription =
    typeof raw.customDescription === 'string'
      ? raw.customDescription.trim()
      : description ?? ''

  const homepage = safeHttpsUrl(raw.homepage)
  const customHomepage =
    typeof raw.customHomepage === 'string' && raw.customHomepage.trim().length > 0
      ? safeHttpsUrl(raw.customHomepage)
      : null

  const thumbnailUrl = safeHttpsUrl(raw.thumbnailUrl)
  const demoVideoUrl = safeHttpsUrl(raw.demoVideoUrl)
  const gifUrl = safeHttpsUrl(raw.gifUrl)
  const mediaType = resolveMediaType({
    mediaType: raw.mediaType,
    demoVideoUrl,
    gifUrl,
    thumbnailUrl,
  })

  const rawStars = Number(raw.stargazersCount ?? raw.stargazers_count)
  const stargazersCount =
    Number.isFinite(rawStars) && rawStars >= 0 ? Math.trunc(rawStars) : 0

  const order =
    Number.isInteger(raw.order) && raw.order >= 0 ? raw.order : Math.max(0, Math.trunc(fallbackOrder))

  const rawDest = raw.destinations && typeof raw.destinations === 'object' ? raw.destinations : {}
  const destinations = {
    portfolio: rawDest.portfolio === undefined ? true : Boolean(rawDest.portfolio),
    readme: rawDest.readme === undefined ? true : Boolean(rawDest.readme),
  }

  return {
    id,
    repoName,
    customTitle,
    description,
    customDescription,
    htmlUrl,
    homepage: customHomepage ?? homepage,
    language,
    technologies,
    topics,
    thumbnailUrl,
    demoVideoUrl,
    gifUrl,
    mediaType,
    featured: Boolean(raw.featured),
    visible: raw.visible === undefined ? true : Boolean(raw.visible),
    order,
    destinations,
    updatedAt: cleanOptionalText(raw.updatedAt ?? raw.updated_at),
    stargazersCount,
  }
}

/**
 * Validate a structured PortFlow projects JSON document before export or destination writes.
 */
export function validateProjectsDocument(doc) {
  const errors = []
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Export document must be an object.'] }
  }

  if (doc.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion: ${String(doc.schemaVersion ?? '')}`)
  }

  if (!Array.isArray(doc.projects)) {
    errors.push('Document projects field must be an array.')
    return { valid: false, errors }
  }

  const seenIds = new Set()
  doc.projects.forEach((project, idx) => {
    const label = `projects[${idx}]`
    if (!project || typeof project !== 'object') {
      errors.push(`${label} must be an object.`)
      return
    }
    if (project.id === undefined || project.id === null || project.id === '') {
      errors.push(`${label} is missing stable id.`)
    } else if (seenIds.has(project.id)) {
      errors.push(`${label} duplicates repository id ${String(project.id)}.`)
    } else {
      seenIds.add(project.id)
    }

    if (!cleanOptionalText(project.repoName)) {
      errors.push(`${label} is missing repoName.`)
    }
    if (!cleanOptionalText(project.customTitle)) {
      errors.push(`${label} is missing customTitle.`)
    }
    if (!safeHttpsUrl(project.htmlUrl)) {
      errors.push(`${label} must have a valid HTTPS htmlUrl.`)
    }
    if (project.homepage !== null && project.homepage !== undefined && !safeHttpsUrl(project.homepage)) {
      errors.push(`${label} has invalid non-HTTPS homepage URL.`)
    }
    if (project.thumbnailUrl && !safeHttpsUrl(project.thumbnailUrl)) {
      errors.push(`${label} has invalid non-HTTPS thumbnailUrl.`)
    }
    if (project.demoVideoUrl && !safeHttpsUrl(project.demoVideoUrl)) {
      errors.push(`${label} has invalid non-HTTPS demoVideoUrl.`)
    }
    if (project.gifUrl && !safeHttpsUrl(project.gifUrl)) {
      errors.push(`${label} has invalid non-HTTPS gifUrl.`)
    }
    if (!Array.isArray(project.technologies)) {
      errors.push(`${label} technologies must be an array.`)
    }
    if (!Number.isInteger(project.order) || project.order < 0) {
      errors.push(`${label} order must be a non-negative integer.`)
    }
  })

  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * Build a validated, deterministic JSON export payload from curated projects.
 */
export function buildExportDocument(
  projects,
  { sourceUsername = null, includeHidden = false } = {},
) {
  const list = Array.isArray(projects) ? projects : []
  const sorted = [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const filtered = includeHidden ? sorted : sorted.filter((project) => project.visible !== false)

  const normalized = filtered.map((project, index) => ({
    ...normalizeCuratedProject(project, index),
    order: index,
  }))

  const document = {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    ...(cleanOptionalText(sourceUsername) ? { sourceUsername: cleanOptionalText(sourceUsername) } : {}),
    projectCount: normalized.length,
    projects: normalized,
  }

  const validation = validateProjectsDocument(document)
  return {
    document,
    validation,
    json: JSON.stringify(document, null, 2),
  }
}
