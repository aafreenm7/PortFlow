import { buildExportDocument } from '../utils/projectSchema.js'
import { computePortfolioDiff } from './portfolioIntegration.js'
import { patchReadmeWithMarkers, renderProfileSectionMarkdown } from './readmeSync.js'

/**
 * Filter curated projects for a specific destination while preserving deterministic order.
 */
export function selectProjectsForDestination(curatedProjects, destinationKey) {
  const list = Array.isArray(curatedProjects) ? curatedProjects : []
  return list.filter((project) => {
    if (!project || project.visible === false) return false
    if (!project.destinations || typeof project.destinations !== 'object') return true
    return project.destinations[destinationKey] !== false
  })
}

/**
 * Derive an honest, non-fabricated publication status ledger across local draft,
 * generated output, access setup, repository state, and live website verification.
 */
export function derivePublicationStatus({
  curatedProjects = [],
  integrationConfig,
  portfolioInspection = null,
  readmeInspection = null,
}) {
  const portfolioProjects = selectProjectsForDestination(curatedProjects, 'portfolio')
  const readmeProjects = selectProjectsForDestination(curatedProjects, 'readme')

  const portfolioConfigured = Boolean(integrationConfig?.portfolio?.repoInput?.trim())
  const readmeConfigured = Boolean(
    integrationConfig?.readme?.username?.trim() && integrationConfig?.automation?.syncReadme !== false,
  )

  const portfolioExport = buildExportDocument(portfolioProjects)
  const portfolioDiff = computePortfolioDiff(
    portfolioInspection?.existingProjectsDoc ?? null,
    portfolioProjects,
  )

  const hasValidPortfolioJson = portfolioExport.validation.valid && portfolioProjects.length > 0
  const repoMatchesPortfolioJson = Boolean(
    portfolioInspection &&
      portfolioInspection.hasExistingDataFile &&
      portfolioInspection.existingProjectsDoc &&
      !portfolioDiff.hasChanges,
  )

  const readmeSection = renderProfileSectionMarkdown(readmeProjects, integrationConfig?.readme)
  const existingReadmeText = readmeInspection?.readmeExists ? readmeInspection.readmeText : ''
  const readmePatch = readmeConfigured
    ? patchReadmeWithMarkers({
        existingReadme: existingReadmeText,
        generatedSectionMarkdown: readmeSection,
        allowInsertWhenMissing: Boolean(integrationConfig?.readme?.explicitOptIn),
      })
    : null

  const repoMatchesReadme = Boolean(
    readmeConfigured &&
      readmeInspection?.readmeExists &&
      readmePatch?.ok &&
      readmePatch?.identicalContent,
  )

  const hasAnySelection = curatedProjects.length > 0
  const hasAnyDestination = portfolioConfigured || readmeConfigured
  const hasGeneratedOutput = hasAnySelection && (hasValidPortfolioJson || Boolean(readmeProjects.length))

  const portfolioPendingChanges = Boolean(
    portfolioConfigured && hasAnySelection && !repoMatchesPortfolioJson,
  )
  const readmePendingChanges = Boolean(
    readmeConfigured && readmeProjects.length > 0 && !repoMatchesReadme,
  )

  const optInGranted = Boolean(
    integrationConfig?.portfolio?.explicitOptIn ||
      integrationConfig?.readme?.explicitOptIn ||
      integrationConfig?.automation?.explicitOptIn,
  )

  let overallState
  if (!hasAnySelection) {
    overallState = 'no_selection'
  } else if (!hasAnyDestination) {
    overallState = 'saved_locally'
  } else if (
    (portfolioConfigured ? repoMatchesPortfolioJson : true) &&
    (readmeConfigured ? repoMatchesReadme : true) &&
    (portfolioInspection || readmeInspection)
  ) {
    overallState = 'verified_in_repo'
  } else if (!optInGranted) {
    overallState = 'awaiting_access'
  } else {
    overallState = 'pending_publication'
  }

  return {
    overallState,
    savedLocally: hasAnySelection,
    changesGenerated: hasGeneratedOutput,
    optInGranted,
    portfolio: {
      configured: portfolioConfigured,
      selectedCount: portfolioProjects.length,
      inspected: Boolean(portfolioInspection),
      matchesInspectedRepo: repoMatchesPortfolioJson,
      pendingChanges: portfolioPendingChanges,
      diff: portfolioDiff,
      websiteUrl:
        integrationConfig?.portfolio?.websiteUrlOverride?.trim() ||
        portfolioInspection?.websiteUrl ||
        null,
    },
    readme: {
      configured: readmeConfigured,
      selectedCount: readmeProjects.length,
      inspected: Boolean(readmeInspection),
      matchesInspectedRepo: repoMatchesReadme,
      pendingChanges: readmePendingChanges,
      patch: readmePatch,
      sectionMarkdown: readmeSection,
    },
    hasPendingPublication: portfolioPendingChanges || readmePendingChanges,
  }
}
