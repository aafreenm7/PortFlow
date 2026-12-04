# Generic JSON Integration

If your portfolio uses a framework outside React, React + Vite, Plain HTML/JS, or static GitHub Pages (for example Hugo, Astro, Next.js static export, or a custom build script), PortFlow does not claim automatic layout patching.

1. Place `projects.json` (validated against `schemas/projects.schema.json`) at your preferred repository path.
2. Filter `doc.projects` where `visible !== false` and sort ascending by `order`.
3. Render `customTitle`, `customDescription`, `technologies`, `htmlUrl` (GitHub repository), and optional `homepage` (Live Demo) using your portfolio's own templates and styles.
