import { safeHttpsUrl } from './github.js'
import {
  normalizeCuratedProject,
  normalizeTagList,
  PROJECT_SCHEMA_VERSION,
} from '../utils/projectSchema.js'

export const PROJECT_STORAGE_KEY = 'portflow.projectConfig.v1'

/**
 * Re-index curated projects deterministically from 0..N-1.
 */
export function reindexProjectOrder(projects) {
  if (!Array.isArray(projects)) return []
  return projects.map((project, index) => ({
    ...project,
    order: index,
  }))
}

/**
 * Create a curated project entry from a normalized GitHub repository payload.
 */
export function createCuratedProjectFromRepo(repo, order = 0) {
  return normalizeCuratedProject(
    {
      id: repo.id,
      repoName: repo.name,
      customTitle: repo.name,
      description: repo.description,
      customDescription: repo.description ?? '',
      htmlUrl: repo.htmlUrl,
      homepage: repo.homepage,
      language: repo.language,
      technologies: normalizeTagList([repo.language, ...(Array.isArray(repo.topics) ? repo.topics : [])]),
      topics: repo.topics ?? [],
      featured: false,
      visible: true,
      order,
      updatedAt: repo.updatedAt ?? null,
      stargazersCount: repo.stargazersCount ?? 0,
    },
    order,
  )
}

/**
 * Toggle a GitHub repository in or out of the curated selection list.
 */
export function toggleProjectSelection(currentProjects, repo) {
  const list = Array.isArray(currentProjects) ? currentProjects : []
  if (!repo || repo.id === undefined || repo.id === null) return list

  const exists = list.some((entry) => entry.id === repo.id)
  if (exists) {
    return reindexProjectOrder(list.filter((entry) => entry.id !== repo.id))
  }
  return reindexProjectOrder([...list, createCuratedProjectFromRepo(repo, list.length)])
}

/**
 * Add multiple repositories to the curated selection without discarding existing overrides.
 */
export function selectMultipleProjects(currentProjects, reposToAdd) {
  const list = Array.isArray(currentProjects) ? [...currentProjects] : []
  const candidates = Array.isArray(reposToAdd) ? reposToAdd : []
  const existingIds = new Set(list.map((entry) => entry.id))

  for (const repo of candidates) {
    if (!repo || repo.id === undefined || repo.id === null) continue
    if (!safeHttpsUrl(repo.htmlUrl ?? repo.html_url)) continue
    if (existingIds.has(repo.id)) continue
    existingIds.add(repo.id)
    list.push(createCuratedProjectFromRepo(repo, list.length))
  }

  return reindexProjectOrder(list)
}

/**
 * Clear all selected curated projects.
 */
export function clearSelectedProjects() {
  return []
}

/**
 * Apply manual customization edits while strictly preserving immutable repository identity and GitHub URL.
 */
export function updateProjectOverride(currentProjects, projectId, patch) {
  const list = Array.isArray(currentProjects) ? currentProjects : []
  if (!patch || typeof patch !== 'object') return list

  return list.map((project) => {
    if (project.id !== projectId) return project

    const nextTitle =
      typeof patch.customTitle === 'string'
        ? patch.customTitle.trim() || project.repoName
        : project.customTitle

    const nextDescription =
      typeof patch.customDescription === 'string'
        ? patch.customDescription
        : project.customDescription

    const nextTechnologies =
      patch.technologies !== undefined
        ? normalizeTagList(patch.technologies)
        : project.technologies

    const nextHomepage =
      patch.homepage !== undefined
        ? safeHttpsUrl(patch.homepage)
        : project.homepage

    return {
      ...project,
      customTitle: nextTitle,
      customDescription: nextDescription,
      technologies: nextTechnologies,
      homepage: nextHomepage,
      thumbnailUrl:
        patch.thumbnailUrl !== undefined
          ? safeHttpsUrl(patch.thumbnailUrl)
          : project.thumbnailUrl ?? null,
      demoVideoUrl:
        patch.demoVideoUrl !== undefined
          ? safeHttpsUrl(patch.demoVideoUrl)
          : project.demoVideoUrl ?? null,
      gifUrl:
        patch.gifUrl !== undefined ? safeHttpsUrl(patch.gifUrl) : project.gifUrl ?? null,
      featured: patch.featured !== undefined ? Boolean(patch.featured) : project.featured,
      visible: patch.visible !== undefined ? Boolean(patch.visible) : project.visible,
      destinations:
        patch.destinations && typeof patch.destinations === 'object'
          ? {
              portfolio:
                patch.destinations.portfolio === undefined
                  ? project.destinations?.portfolio !== false
                  : Boolean(patch.destinations.portfolio),
              readme:
                patch.destinations.readme === undefined
                  ? project.destinations?.readme !== false
                  : Boolean(patch.destinations.readme),
            }
          : project.destinations ?? { portfolio: true, readme: true },
    }
  })
}

/**
 * Restore a curated project's editable fields back to repository defaults while keeping its order slot.
 */
export function resetProjectOverrides(currentProjects, projectId, sourceRepo = null) {
  const list = Array.isArray(currentProjects) ? currentProjects : []
  return list.map((project) => {
    if (project.id !== projectId) return project
    const repo = sourceRepo && sourceRepo.id === project.id ? sourceRepo : null
    const repoName = repo?.name || project.repoName
    const description = repo ? repo.description : project.description
    const language = repo ? repo.language : project.language
    const topics = repo ? repo.topics : project.topics
    return {
      ...project,
      repoName,
      description,
      htmlUrl: repo?.htmlUrl || project.htmlUrl,
      homepage: repo ? safeHttpsUrl(repo.homepage) : project.homepage,
      language,
      topics,
      customTitle: repoName,
      customDescription: description ?? '',
      technologies: normalizeTagList([language, ...(topics || [])]),
      featured: false,
      visible: true,
    }
  })
}

/**
 * Move a curated project up (-1) or down (+1) in display order.
 */
export function moveProjectOrder(currentProjects, projectId, direction) {
  const list = Array.isArray(currentProjects) ? [...currentProjects] : []
  const index = list.findIndex((entry) => entry.id === projectId)
  if (index === -1) return list

  const offset = direction === 'up' ? -1 : direction === 'down' ? 1 : 0
  const targetIndex = index + offset
  if (offset === 0 || targetIndex < 0 || targetIndex >= list.length) {
    return list
  }

  const [item] = list.splice(index, 1)
  list.splice(targetIndex, 0, item)
  return reindexProjectOrder(list)
}

/**
 * Refresh live GitHub metadata on curated projects without overwriting manual user customizations.
 */
export function mergeSyncedRepositories(existingProjects, freshRepos) {
  const existing = Array.isArray(existingProjects) ? existingProjects : []
  const freshMap = new Map()
  for (const repo of Array.isArray(freshRepos) ? freshRepos : []) {
    if (repo && repo.id !== undefined && repo.id !== null) {
      freshMap.set(repo.id, repo)
    }
  }

  return existing.map((project) => {
    const fresh = freshMap.get(project.id)
    if (!fresh) return project

    const wasTitleDefault = project.customTitle === project.repoName
    const wasDescriptionDefault =
      (project.customDescription ?? '') === (project.description ?? '')
    const freshHomepage = safeHttpsUrl(fresh.homepage)

    return {
      ...project,
      repoName: fresh.name || project.repoName,
      description: fresh.description,
      htmlUrl: safeHttpsUrl(fresh.htmlUrl) || project.htmlUrl,
      language: fresh.language,
      topics: Array.isArray(fresh.topics) ? fresh.topics : project.topics,
      updatedAt: fresh.updatedAt ?? project.updatedAt,
      stargazersCount:
        typeof fresh.stargazersCount === 'number'
          ? fresh.stargazersCount
          : project.stargazersCount,
      customTitle: wasTitleDefault ? fresh.name || project.repoName : project.customTitle,
      customDescription: wasDescriptionDefault
        ? fresh.description ?? ''
        : project.customDescription,
      homepage: project.homepage || freshHomepage,
    }
  })
}

/**
 * Load persisted Phase 3 non-credential project configuration from storage.
 */
export function loadCuratedProjects(storage) {
  const targetStorage = storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null)
  if (!targetStorage || typeof targetStorage.getItem !== 'function') {
    return { projects: [], sourceUsername: '' }
  }

  try {
    const raw = targetStorage.getItem(PROJECT_STORAGE_KEY)
    if (!raw) return { projects: [], sourceUsername: '' }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== PROJECT_SCHEMA_VERSION) {
      return { projects: [], sourceUsername: '' }
    }
    const rawProjects = Array.isArray(parsed.projects) ? parsed.projects : []
    const normalized = []
    for (let i = 0; i < rawProjects.length; i += 1) {
      try {
        normalized.push(normalizeCuratedProject(rawProjects[i], i))
      } catch {
        // Skip invalid persisted item rather than breaking the entire workspace
      }
    }
    return {
      projects: reindexProjectOrder(normalized),
      sourceUsername: typeof parsed.sourceUsername === 'string' ? parsed.sourceUsername : '',
    }
  } catch {
    return { projects: [], sourceUsername: '' }
  }
}

/**
 * Save curated project configuration safely to non-credential localStorage.
 */
export function saveCuratedProjects(
  { projects, sourceUsername = '' },
  storage,
) {
  const targetStorage = storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null)
  if (!targetStorage || typeof targetStorage.setItem !== 'function') {
    return false
  }

  try {
    const payload = {
      schemaVersion: PROJECT_SCHEMA_VERSION,
      sourceUsername: typeof sourceUsername === 'string' ? sourceUsername : '',
      projects: reindexProjectOrder(projects),
    }
    targetStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}
