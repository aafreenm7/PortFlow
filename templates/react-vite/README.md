# React & React + Vite Adapter

1. Copy `usePortFlowProjects.js` into your React source directory (`src/hooks/`).
2. Save generated `projects.json` at `public/projects.json` (or `src/data/projects.json` for direct ES import).
3. Render `projects.filter((p) => p.visible !== false)` inside your existing project-card JSX and CSS classes so visual design stays 100% preserved.
4. Show optional Live Demo links only when `project.homepage` is non-null.
