import { getGitHubJson, safeHttpsUrl } from './github.js'
import { parseGitHubRepoInput, validateBranchName, validateRelativeRepoPath } from './portfolioIntegration.js'

/**
 * Evaluate repository eligibility matching scripts/sync_projects.py precedence verbatim:
 * 1. Explicit exclusion list (name or owner/name) -> EXCLUDE
 * 2. excludePrivate -> EXCLUDE
 * 3. excludeForks -> EXCLUDE
 * 4. excludeArchived -> EXCLUDE
 * 5. Explicit inclusion list -> INCLUDE
 * 6. inclusionTopic (default "portfolio") -> INCLUDE
 */
export function evaluateRepoEligibility(repo, rules = {}, owner = '') {
  if (!repo || typeof repo !== 'object') {
    return { eligible: false, reason: 'invalid_repo' }
  }

  const name = String(repo.name ?? '').trim().toLowerCase()
  const fullName = String(
    repo.fullName ?? (owner && name ? `${owner}/${repo.name}` : name),
  )
    .trim()
    .toLowerCase()

  const candidates = new Set([name, fullName].filter(Boolean))

  const excluded = new Set(
    (Array.isArray(rules.excludedRepos) ? rules.excludedRepos : [])
      .map((item) => String(item ?? '').trim().toLowerCase())
      .filter(Boolean),
  )
  for (const cand of candidates) {
    if (excluded.has(cand)) {
      return { eligible: false, reason: 'explicit_exclude' }
    }
  }

  if (rules.excludePrivate !== false && repo.private) {
    return { eligible: false, reason: 'private_excluded' }
  }
  if (rules.excludeForks !== false && repo.fork) {
    return { eligible: false, reason: 'fork_excluded' }
  }
  if (rules.excludeArchived !== false && repo.archived) {
    return { eligible: false, reason: 'archived_excluded' }
  }

  const included = new Set(
    (Array.isArray(rules.includedRepos) ? rules.includedRepos : [])
      .map((item) => String(item ?? '').trim().toLowerCase())
      .filter(Boolean),
  )
  for (const cand of candidates) {
    if (included.has(cand)) {
      return { eligible: true, reason: 'explicit_include' }
    }
  }

  const targetTopic = String(rules.inclusionTopic ?? 'portfolio').trim().toLowerCase()
  const repoTopics = Array.isArray(repo.topics)
    ? repo.topics.map((t) => String(t ?? '').trim().toLowerCase()).filter(Boolean)
    : []
  if (targetTopic && repoTopics.includes(targetTopic)) {
    return { eligible: true, reason: 'topic_match' }
  }

  return { eligible: false, reason: 'not_tagged' }
}

/**
 * Run a deterministic client-side simulation against loaded GitHub repositories.
 */
export function simulateAutomationEligibility(repos, rules, owner = '') {
  const list = Array.isArray(repos) ? repos : []
  const eligible = []
  const excluded = []

  for (const repo of list) {
    const decision = evaluateRepoEligibility(repo, rules, owner)
    if (decision.eligible) {
      eligible.push({ repo, reason: decision.reason })
    } else {
      excluded.push({ repo, reason: decision.reason })
    }
  }

  return { eligible, excluded }
}

/**
 * Build a credential-free portflow.config.json document matching schemas/config.schema.json.
 * Carries manually curated selections, custom titles/descriptions/technologies, order,
 * visibility, and destination toggles cleanly into headless automation without clobbering.
 */
export function buildPortFlowConfigDocument({
  githubUsername,
  integrationConfig,
  curatedProjects = [],
}) {
  const portfolioCfg = integrationConfig.portfolio
  const readmeCfg = integrationConfig.readme
  const autoCfg = integrationConfig.automation

  const parsedPortfolioRepo = parseGitHubRepoInput(portfolioCfg.repoInput)
  const cleanUser = String(githubUsername || readmeCfg.username || '').trim() || 'your-github-username'
  const readmeRepo =
    parseGitHubRepoInput(readmeCfg.repoName)?.slug || `${cleanUser}/${cleanUser}`

  const curatedList = Array.isArray(curatedProjects)
    ? [...curatedProjects]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((p, index) => ({
          id: p.id,
          repoName: p.repoName,
          customTitle: p.customTitle,
          customDescription: p.customDescription,
          htmlUrl: p.htmlUrl,
          homepage: p.homepage ?? null,
          language: p.language ?? null,
          technologies: Array.isArray(p.technologies) ? p.technologies : [],
          featured: Boolean(p.featured),
          visible: p.visible !== false,
          order: index,
          destinations:
            p.destinations && typeof p.destinations === 'object'
              ? {
                  portfolio: p.destinations.portfolio !== false,
                  readme: p.destinations.readme !== false,
                }
              : { portfolio: true, readme: true },
        }))
    : []

  const excludedSet = new Set(
    (Array.isArray(autoCfg.excludedRepos) ? autoCfg.excludedRepos : []).map((s) =>
      String(s ?? '').trim().toLowerCase(),
    ),
  )
  const mergedIncludedSet = new Set(
    Array.isArray(autoCfg.includedRepos) ? autoCfg.includedRepos : [],
  )
  for (const curated of curatedList) {
    const slug = `${cleanUser}/${curated.repoName}`
    if (
      curated.visible !== false &&
      !excludedSet.has(curated.repoName.toLowerCase()) &&
      !excludedSet.has(slug.toLowerCase())
    ) {
      mergedIncludedSet.add(curated.repoName)
    }
  }

  const document = {
    schemaVersion: '1.0.0',
    githubUsername: cleanUser,
    explicitOptIn: Boolean(autoCfg.explicitOptIn),
    scheduleCron: String(autoCfg.scheduleCron || '0 */6 * * *').trim() || '0 */6 * * *',
    archivePolicy: 'preserve',
    ...(curatedList.length > 0 ? { curatedProjects: curatedList } : {}),
    rules: {
      inclusionTopic: String(autoCfg.inclusionTopic || 'portfolio').trim() || 'portfolio',
      includedRepos: [...mergedIncludedSet],
      excludedRepos: Array.isArray(autoCfg.excludedRepos) ? autoCfg.excludedRepos : [],
      excludeForks: Boolean(autoCfg.excludeForks),
      excludeArchived: Boolean(autoCfg.excludeArchived),
      excludePrivate: Boolean(autoCfg.excludePrivate),
    },
    destinations: {
      portfolio: {
        enabled: Boolean(autoCfg.syncPortfolio && parsedPortfolioRepo),
        repo: parsedPortfolioRepo ? parsedPortfolioRepo.slug : `${cleanUser}/portfolio`,
        branch: validateBranchName(portfolioCfg.branch) || 'main',
        dataPath: validateRelativeRepoPath(portfolioCfg.dataPath) || 'projects.json',
        preferPullRequest: Boolean(portfolioCfg.preferPullRequest),
      },
      readme: {
        enabled: Boolean(autoCfg.syncReadme),
        repo: readmeRepo,
        branch: validateBranchName(readmeCfg.branch) || 'main',
        layout: readmeCfg.layout || 'compact',
        heading: readmeCfg.heading || 'Featured Projects',
        maxProjects: Number(readmeCfg.maxProjects) || 6,
        showTechnologies: Boolean(readmeCfg.showTechnologies),
        showDemoLinks: Boolean(readmeCfg.showDemoLinks),
        showThumbnails: Boolean(readmeCfg.showThumbnails),
        allowInsertMarkers: Boolean(readmeCfg.explicitOptIn),
      },
    },
  }

  return {
    document,
    json: JSON.stringify(document, null, 2),
  }
}

/**
 * Generate a least-privilege GitHub Actions workflow YAML string with schedule & workflow_dispatch.
 */
export function buildPortFlowWorkflowYaml({
  scheduleCron = '0 */6 * * *',
  sameRepoOnly = false,
} = {}) {
  const safeCron = String(scheduleCron || '0 */6 * * *').replace(/[\r\n]/g, '').trim() || '0 */6 * * *'
  const contentsPermission = sameRepoOnly ? 'write' : 'read'

  return `name: PortFlow Project Synchronization

on:
  schedule:
    # GitHub Actions schedules run best-effort (typically delayed 5-20+ minutes).
    # New projects tagged with your inclusion topic sync on the next run.
    - cron: '${safeCron}'
  workflow_dispatch:
    inputs:
      dry_run:
        description: 'Preview changes without committing (true = dry-run, false = apply)'
        required: false
        default: 'true'
        type: choice
        options:
          - 'true'
          - 'false'

permissions:
  contents: ${contentsPermission}

jobs:
  sync-portflow:
    name: Synchronize Portfolio & Profile README
    runs-on: ubuntu-latest
    if: github.event_name == 'workflow_dispatch' || vars.PORTFLOW_SYNC_ENABLED == 'true'
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Run PortFlow synchronizer
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          PORTFLOW_SYNC_TOKEN: \${{ secrets.PORTFLOW_SYNC_TOKEN }}
        run: |
          if [ "\${{ github.event_name }}" = "workflow_dispatch" ] && [ "\${{ inputs.dry_run }}" = "true" ]; then
            python scripts/sync_projects.py --config portflow.config.json
          else
            python scripts/sync_projects.py --config portflow.config.json --apply
          fi
`
}

/**
 * Fetch real read-only GitHub Actions workflow runs for an inspected automation repo.
 */
export async function fetchWorkflowRuns(
  repoInput,
  { fetchImpl = globalThis.fetch, signal } = {},
) {
  const parsed = parseGitHubRepoInput(repoInput)
  if (!parsed) {
    throw new Error('Enter a valid GitHub repository URL or owner/repo for workflow inspection.')
  }

  const { data } = await getGitHubJson(
    `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/actions/runs?per_page=5`,
    { fetchImpl, signal },
  )

  const rawRuns = Array.isArray(data?.workflow_runs) ? data.workflow_runs : []
  return {
    slug: parsed.slug,
    runs: rawRuns.map((run) => ({
      id: run.id,
      name: run.name || 'Workflow run',
      status: run.status || 'unknown',
      conclusion: run.conclusion || null,
      event: run.event || '',
      createdAt: run.created_at || null,
      htmlUrl: safeHttpsUrl(run.html_url),
    })),
  }
}
