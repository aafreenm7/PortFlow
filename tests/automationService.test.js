import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildPortFlowConfigDocument,
  buildPortFlowWorkflowYaml,
  evaluateRepoEligibility,
  fetchWorkflowRuns,
  simulateAutomationEligibility,
} from '../src/services/automationService.js'
import { DEFAULT_INTEGRATION_CONFIG } from '../src/services/integrationConfig.js'

describe('Automation eligibility rules and workflow export (Phase 6)', () => {
  it('enforces explicit exclusions > fork/archived/private > explicit include > topic match', () => {
    const rules = {
      inclusionTopic: 'portfolio',
      includedRepos: ['dev/forced-include'],
      excludedRepos: ['dev/excluded-topic', 'excluded-short'],
      excludeForks: true,
      excludeArchived: true,
      excludePrivate: true,
    }

    assert.deepEqual(
      evaluateRepoEligibility({ name: 'BorrowBox', topics: ['portfolio'] }, rules, 'dev'),
      { eligible: true, reason: 'topic_match' },
    )
    assert.deepEqual(
      evaluateRepoEligibility({ name: 'excluded-topic', topics: ['portfolio'] }, rules, 'dev'),
      { eligible: false, reason: 'explicit_exclude' },
    )
    assert.deepEqual(
      evaluateRepoEligibility({ name: 'excluded-short', topics: ['portfolio'] }, rules, 'dev'),
      { eligible: false, reason: 'explicit_exclude' },
    )
    assert.deepEqual(
      evaluateRepoEligibility({ name: 'forced-include', topics: [] }, rules, 'dev'),
      { eligible: true, reason: 'explicit_include' },
    )
    assert.deepEqual(
      evaluateRepoEligibility({ name: 'forked', topics: ['portfolio'], fork: true }, rules, 'dev'),
      { eligible: false, reason: 'fork_excluded' },
    )
    assert.deepEqual(
      evaluateRepoEligibility({ name: 'archived', topics: ['portfolio'], archived: true }, rules, 'dev'),
      { eligible: false, reason: 'archived_excluded' },
    )
  })

  it('builds credential-free config and scheduled/dispatch workflow YAML', () => {
    const cfg = buildPortFlowConfigDocument({
      githubUsername: 'aafreenm7',
      integrationConfig: {
        ...DEFAULT_INTEGRATION_CONFIG,
        portfolio: {
          ...DEFAULT_INTEGRATION_CONFIG.portfolio,
          repoInput: 'https://github.com/aafreenm7/portfolio',
        },
        automation: {
          ...DEFAULT_INTEGRATION_CONFIG.automation,
          explicitOptIn: true,
        },
      },
    })

    assert.equal(cfg.document.schemaVersion, '1.0.0')
    assert.equal(cfg.document.githubUsername, 'aafreenm7')
    assert.equal(cfg.document.destinations.portfolio.repo, 'aafreenm7/portfolio')
    assert.equal(cfg.json.includes('TOKEN'), false)

    const yaml = buildPortFlowWorkflowYaml({ scheduleCron: '0 */6 * * *' })
    assert.match(yaml, /workflow_dispatch/)
    assert.match(yaml, /cron: '0 \*\/6 \* \* \*'/)
    assert.match(yaml, /scripts\/sync_projects\.py/)

    const sim = simulateAutomationEligibility(
      [
        { id: 1, name: 'BorrowBox', topics: ['portfolio'] },
        { id: 2, name: 'scratch', topics: [] },
      ],
      cfg.document.rules,
      'aafreenm7',
    )
    assert.equal(sim.eligible.length, 1)
    assert.equal(sim.excluded.length, 1)
  })

  it('reads public workflow runs read-only without credentials', async () => {
    const calls = []
    const mockFetch = async (url, init) => {
      calls.push({ url, init })
      return new Response(
        JSON.stringify({
          workflow_runs: [
            {
              id: 55,
              name: 'PortFlow Project Synchronization',
              status: 'completed',
              conclusion: 'success',
              event: 'schedule',
              created_at: '2026-12-04T06:00:00Z',
              html_url: 'https://github.com/aafreenm7/PortFlow/actions/runs/55',
            },
          ],
        }),
        { status: 200 },
      )
    }

    const res = await fetchWorkflowRuns('aafreenm7/PortFlow', { fetchImpl: mockFetch })
    assert.equal(res.runs.length, 1)
    assert.equal(res.runs[0].conclusion, 'success')
    assert.equal(calls[0].init.method, 'GET')
    assert.equal(calls[0].init.credentials, 'omit')
  })
})
