---
phase: 04-portfolio-integration
plan: 01
subsystem: portfolio-schema-and-adapters
tags: [schema, json-schema, github-inspection, templates, adapters]
requires:
  - phase: 03-project-management
    provides: [buildExportDocument, normalizeCuratedProject]
provides:
  - Formal JSON Schema (schemas/projects.schema.json)
  - Framework templates for Plain HTML/CSS/JS, React+Vite, and Generic JSON
  - Read-only repository inspector, framework detector, and diff engine
affects: [04-02, phase-06]
tech-stack:
  added: []
  patterns: [design-preserving-adapter, read-only-tree-blob-inspection, versioned-projects-json]
key-files:
  created:
    - d:/Projects/PortFlow/schemas/projects.schema.json
    - d:/Projects/PortFlow/templates/plain-html/portflow-loader.js
    - d:/Projects/PortFlow/templates/plain-html/README.md
    - d:/Projects/PortFlow/templates/react-vite/usePortFlowProjects.js
    - d:/Projects/PortFlow/templates/react-vite/README.md
    - d:/Projects/PortFlow/templates/generic-json/README.md
    - d:/Projects/PortFlow/src/services/portfolioIntegration.js
    - d:/Projects/PortFlow/src/services/portfolioTemplates.js
    - d:/Projects/PortFlow/tests/portfolioIntegration.test.js
  modified: []
requirements-completed: [PORT-01, PORT-02, PORT-03]
duration: ~12m
completed: 2026-12-04
coverage:
  - target: "PORT-01..PORT-03 inspector, framework classification, and diff unit tests"
    status: pass
    evidence: "5 unit tests in tests/portfolioIntegration.test.js pass"
---

# Phase 04 Plan 01: Portfolio Schema, Templates & Read-Only Inspector Summary

Created formal `schemas/projects.schema.json`, design-preserving Plain HTML / GitHub Pages and React adapters (`templates/`), read-only `git/trees` + `git/blobs` repository inspection, and added/updated/removed integration diffing in `src/services/portfolioIntegration.js` and `src/services/portfolioTemplates.js`.
