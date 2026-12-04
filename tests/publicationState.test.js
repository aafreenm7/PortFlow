import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { derivePublicationStatus, selectProjectsForDestination } from '../src/services/publicationState.js'
import { buildPortFlowConfigDocument } from '../src/services/automationService.js'
import { DEFAULT_INTEGRATION_CONFIG } from '../src/services/integrationConfig.js'
import { normalizeCuratedProject } from '../src/utils/projectSchema.js'

const projOne = normalizeCuratedProject({
  id: 11,
  name: 'CarbonLens',
  customTitle: 'CarbonLens Web',
  customDescription: 'Custom environmental insights',
  technologies: ['React', 'Vite'],
  htmlUrl: 'https://github.com/aafreenm7/CarbonLens',
  homepage: 'https://carbonlens.example.com',
  order: 0,
  destinations: { portfolio: true, readme: true },
})

const projReadmeOnly = normalizeCuratedProject({
  id: 12,
  name: 'AlgoNotes',
  customTitle: 'Algorithm Notes',
  customDescription: 'Algorithms repo',
  technologies: ['Python'],
  htmlUrl: 'https://github.com/aafreenm7/AlgoNotes',
  order: 1,
  destinations: { portfolio: false, readme: true },
})

describe('Publication status accuracy and manual-to-sync linking', () => {
  it('distinguishes local draft vs pending repository update vs matching inspected repository', () => {
    const baseCfg = {
      ...DEFAULT_INTEGRATION_CONFIG,
      portfolio: {
        ...DEFAULT_INTEGRATION_CONFIG.portfolio,
        repoInput: 'aafreenm7/portfolio',
      },
      readme: {
        ...DEFAULT_INTEGRATION_CONFIG.readme,
        username: 'aafreenm7',
        repoName: 'aafreenm7/aafreenm7',
      },
      automation: {
        ...DEFAULT_INTEGRATION_CONFIG.automation,
        syncReadme: false,
      },
    }

    const localOnly = derivePublicationStatus({
      curatedProjects: [projOne],
      integrationConfig: baseCfg,
      portfolioInspection: null,
    })
    assert.equal(localOnly.savedLocally, true)
    assert.equal(localOnly.portfolio.matchesInspectedRepo, false)
    assert.equal(localOnly.portfolio.pendingChanges, true)
    assert.equal(localOnly.overallState, 'awaiting_access')

    const matchedPortfolio = derivePublicationStatus({
      curatedProjects: [projOne],
      integrationConfig: {
        ...baseCfg,
        portfolio: { ...baseCfg.portfolio, explicitOptIn: true },
      },
      portfolioInspection: {
        hasExistingDataFile: true,
        websiteUrl: 'https://aafreenm7.github.io/portfolio/',
        existingProjectsDoc: {
          schemaVersion: '1.0.0',
          projectCount: 1,
          projects: [projOne],
        },
      },
    })
    assert.equal(matchedPortfolio.portfolio.matchesInspectedRepo, true)
    assert.equal(matchedPortfolio.portfolio.pendingChanges, false)
    assert.equal(matchedPortfolio.overallState, 'verified_in_repo')
  })

  it('filters destination-targeted projects and carries manual overrides into portflow.config.json', () => {
    const portfolioOnly = selectProjectsForDestination([projOne, projReadmeOnly], 'portfolio')
    const readmeList = selectProjectsForDestination([projOne, projReadmeOnly], 'readme')
    assert.equal(portfolioOnly.length, 1)
    assert.equal(portfolioOnly[0].id, 11)
    assert.equal(readmeList.length, 2)

    const exportedCfg = buildPortFlowConfigDocument({
      githubUsername: 'aafreenm7',
      integrationConfig: {
        ...DEFAULT_INTEGRATION_CONFIG,
        portfolio: {
          ...DEFAULT_INTEGRATION_CONFIG.portfolio,
          repoInput: 'aafreenm7/portfolio',
        },
        automation: {
          ...DEFAULT_INTEGRATION_CONFIG.automation,
          excludedRepos: ['aafreenm7/portfolio'],
        },
      },
      curatedProjects: [projOne, projReadmeOnly],
    })

    assert.equal(exportedCfg.document.curatedProjects.length, 2)
    assert.equal(exportedCfg.document.curatedProjects[0].customTitle, 'CarbonLens Web')
    assert.equal(exportedCfg.document.rules.includedRepos.includes('CarbonLens'), true)
  })
})
