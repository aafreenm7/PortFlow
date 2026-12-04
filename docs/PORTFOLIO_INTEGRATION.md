# Existing Portfolio Website Integration

PortFlow separates project data (`projects.json`) from presentation so your existing site layout, typography, colors, animations, and unrelated sections (`About`, `Contact`, `Experience`, `Skills`) remain untouched.

## Supported Adapters

- **Plain HTML, CSS & JS / GitHub Pages** (`templates/plain-html/portflow-loader.js`) — Designed cleanly for static sites such as single-file `index.html` portfolios (e.g. `aafreenm7/portfolio`), rendering `.proj` / `.pc` cards via DOM APIs while preserving progressive fallback HTML.
- **React & React + Vite** (`templates/react-vite/usePortFlowProjects.js`) — Hook to load `/projects.json` or import `src/data/projects.json` inside your existing project-card JSX.
- **Generic JSON** (`templates/generic-json/README.md`) — Standardized v1.0.0 schema (`schemas/projects.schema.json`) for unsupported frameworks without modifying unrelated files.

PortFlow validates all URLs as `https://`, preserves original GitHub links, hides missing Live Demo buttons, and never creates fake URLs.
