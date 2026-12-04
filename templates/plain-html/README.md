# Plain HTML / CSS / JS & GitHub Pages Adapter

Preserves your existing HTML layout, stylesheets, typography, colors, animations, and unrelated sections (`About`, `Contact`, `Skills`, etc.).

## One-Time Setup

1. Place your generated `projects.json` in the same directory as `index.html` (or update `data-portflow-src`).
2. Copy `portflow-loader.js` next to `index.html`.
3. Add `data-portflow-projects` on your existing projects container element (e.g. `<div class="proj" data-portflow-projects>`).
4. Add `<script src="./portflow-loader.js" defer></script>` once before `</body>`.

Your existing hardcoded cards remain intact as a progressive fallback if `projects.json` fails to load.
