/**
 * Generate framework-specific, design-preserving integration instructions and snippets.
 */
export function buildIntegrationGuide({
  frameworkId = 'generic-json',
  dataPath = 'projects.json',
  usesEditorialCards = false,
  repoSlug = 'username/portfolio',
  branch = 'main',
}) {
  if (frameworkId === 'react-vite' || frameworkId === 'react') {
    const importSnippet = dataPath.startsWith('public/')
      ? `const { projects } = usePortFlowProjects('/${dataPath.replace(/^public\//, '')}')`
      : `import projectData from './${dataPath.replace(/^src\//, '')}'`

    return {
      title: frameworkId === 'react-vite' ? 'React + Vite Adapter' : 'React Adapter',
      filesAffected: [dataPath, 'Existing Projects component (one-time hook/render migration)'],
      steps: [
        `Save the generated projects data at ${dataPath} inside ${repoSlug} (${branch}).`,
        'Reuse your existing card JSX and CSS class names so colors, spacing, and typography stay unchanged.',
        'Hide the optional Live demo button when project.homepage is null; keep project.htmlUrl on your GitHub link.',
      ],
      snippet: `// One-time data-driven adapter (preserves your existing card styles)
${importSnippet}

export function PortfolioProjectsSection({ items = ${dataPath.startsWith('public/') ? 'projects' : 'projectData.projects'} }) {
  return (
    <div className="your-existing-projects-grid">
      {items.filter((p) => p.visible !== false).map((project) => (
        <article key={project.id} className="your-existing-card-class">
          <h3>{project.customTitle || project.repoName}</h3>
          {project.customDescription && <p>{project.customDescription}</p>}
          <div className="your-existing-chips">
            {project.technologies.map((tech) => (
              <span key={tech}>{tech}</span>
            ))}
          </div>
          <div className="your-existing-links">
            <a href={project.htmlUrl} target="_blank" rel="noopener noreferrer">
              View on GitHub
            </a>
            {project.homepage && (
              <a href={project.homepage} target="_blank" rel="noopener noreferrer">
                Live demo
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}`,
    }
  }

  if (frameworkId === 'plain-html' || frameworkId === 'github-pages') {
    const containerNote = usesEditorialCards
      ? 'Preserve your existing #work .proj / .pc / .th / .pb / .chips styles; add data-portflow-projects on <div class="proj">.'
      : 'Add data-portflow-projects and data-portflow-src="./' + dataPath + '" to your projects container element.'

    return {
      title:
        frameworkId === 'github-pages'
          ? 'GitHub Pages / Plain HTML Migration'
          : 'Plain HTML, CSS & JS Migration',
      filesAffected: [dataPath, 'portflow-loader.js (one-time)', 'index.html (1 script tag + data-portflow-projects attribute)'],
      steps: [
        `Place the generated JSON file at ${dataPath} next to index.html in ${repoSlug} (${branch}).`,
        'Copy portflow-loader.js from templates/plain-html/portflow-loader.js into the same directory.',
        containerNote,
        'Include <script src="./portflow-loader.js" defer></script> once before </body>. All unrelated sections, CSS, and animations remain untouched.',
      ],
      snippet: `<!-- One-time change inside your existing projects section (keeps all HTML/CSS/animations) -->
<div class="proj" data-portflow-projects data-portflow-src="./${dataPath}">
  <!-- Your existing cards remain as progressive fallback while ${dataPath} loads -->
</div>

<!-- Add once before </body> -->
<script src="./portflow-loader.js" defer></script>`,
    }
  }

  return {
    title: 'Generic JSON Integration',
    filesAffected: [dataPath],
    steps: [
      `Place ${dataPath} in your repository (${repoSlug} on ${branch}) where your site generator or build step can read JSON.`,
      'Parse doc.projects filtered by visible !== false and sorted ascending by order.',
      'PortFlow validates schemaVersion "1.0.0" without modifying unrelated templates or claiming automatic layout support for custom frameworks.',
    ],
    snippet: `// Generic v1.0.0 consumer example
fetch('./${dataPath}')
  .then((res) => res.json())
  .then((doc) => {
    const ordered = (doc.projects || [])
      .filter((p) => p.visible !== false)
      .sort((a, b) => a.order - b.order)
    // Render using your framework's existing card template
  })`,
  }
}

/**
 * Summarize proposed integration file changes as a readable dry-run diff preview.
 */
export function buildPortfolioChangeSummary({
  repoSlug,
  branch,
  dataPath,
  diff,
  frameworkLabel,
  mode,
}) {
  const lines = [
    `Destination: ${repoSlug} (${branch})`,
    `Adapter: ${frameworkLabel}`,
    `Mode: ${mode === 'connected' ? 'Connected GitHub Actions (PR preferred for initial setup)' : 'Manual Export & Setup'}`,
    `Target File: ${dataPath}`,
    `Selected Visible Projects: ${diff.selectedCount}`,
    `Summary: +${diff.added.length} added, ~${diff.updated.length} updated, -${diff.removed.length} removed, ${diff.unchanged.length} unchanged`,
  ]

  if (diff.added.length > 0) {
    lines.push('', 'Projects Added:')
    diff.added.forEach((p) => lines.push(`  + ${p.customTitle} (${p.htmlUrl})`))
  }
  if (diff.updated.length > 0) {
    lines.push('', 'Projects Updated:')
    diff.updated.forEach((p) => lines.push(`  ~ ${p.customTitle} (${p.htmlUrl})`))
  }
  if (diff.removed.length > 0) {
    lines.push('', 'Projects Removed:')
    diff.removed.forEach((p) => lines.push(`  - ${p.customTitle} (${p.repoName})`))
  }

  return lines.join('\n')
}
