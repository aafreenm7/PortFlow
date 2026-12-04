import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  inspectProfileReadmeRepository,
  inspectReadmeMarkers,
  patchReadmeWithMarkers,
  PORTFLOW_MARKER_END,
  PORTFLOW_MARKER_START,
  renderProfileSectionMarkdown,
} from '../src/services/readmeSync.js'
import { normalizeCuratedProject } from '../src/utils/projectSchema.js'

const projects = [
  normalizeCuratedProject({
    id: 1,
    name: 'CarbonLens',
    customTitle: 'CarbonLens | Analytics',
    description: 'Tracks emissions.',
    language: 'JavaScript',
    technologies: ['React', 'Vite'],
    htmlUrl: 'https://github.com/aafreenm7/CarbonLens',
    homepage: 'https://carbonlens.example.com',
    featured: false,
    order: 0,
  }),
  normalizeCuratedProject({
    id: 2,
    name: 'BorrowBox',
    customTitle: 'BorrowBox',
    description: 'Neighborhood sharing app',
    language: 'Python',
    technologies: ['Python', 'Flask'],
    htmlUrl: 'https://github.com/aafreenm7/BorrowBox',
    homepage: null,
    gifUrl: 'https://example.com/borrowbox.gif',
    featured: true,
    order: 1,
  }),
]

describe('Profile README marker safety, layouts, and idempotency (Phase 5)', () => {
  it('validates missing, valid, duplicated, and reversed markers cleanly', () => {
    assert.equal(inspectReadmeMarkers('# Hello\nWorld').status, 'missing')
    assert.equal(
      inspectReadmeMarkers(`${PORTFLOW_MARKER_START}\nfoo\n${PORTFLOW_MARKER_END}`).status,
      'valid',
    )
    assert.equal(
      inspectReadmeMarkers(`${PORTFLOW_MARKER_END}\nfoo\n${PORTFLOW_MARKER_START}`).status,
      'malformed',
    )
    assert.equal(
      inspectReadmeMarkers(`${PORTFLOW_MARKER_START}\n${PORTFLOW_MARKER_START}\n${PORTFLOW_MARKER_END}`).status,
      'malformed',
    )
  })

  it('preserves content outside markers byte-for-byte including CRLF endings and skips unchanged runs', () => {
    const existing =
      '# Hi\r\n\r\nAbout me\r\n\r\n' +
      `${PORTFLOW_MARKER_START}\r\nold line\r\n${PORTFLOW_MARKER_END}\r\n\r\n` +
      '## GitHub Stats\r\nUntouched footer\r\n'

    const rendered = renderProfileSectionMarkdown(projects, { layout: 'compact' })
    const firstPass = patchReadmeWithMarkers({
      existingReadme: existing,
      generatedSectionMarkdown: rendered,
    })

    assert.equal(firstPass.ok, true)
    assert.equal(firstPass.changed, true)
    assert.equal(firstPass.patchedReadme.includes('\r\n'), true)
    assert.equal(firstPass.patchedReadme.startsWith('# Hi\r\n\r\nAbout me\r\n\r\n'), true)
    assert.equal(firstPass.patchedReadme.endsWith('\r\n\r\n## GitHub Stats\r\nUntouched footer\r\n'), true)

    const secondPass = patchReadmeWithMarkers({
      existingReadme: firstPass.patchedReadme,
      generatedSectionMarkdown: rendered,
    })
    assert.equal(secondPass.ok, true)
    assert.equal(secondPass.changed, false)
    assert.equal(secondPass.identicalContent, true)
    assert.equal(secondPass.patchedReadme, firstPass.patchedReadme)
  })

  it('requires explicit opt-in when markers are missing and blocks malformed READMEs', () => {
    const rendered = renderProfileSectionMarkdown(projects, { layout: 'table' })

    const blockedMissing = patchReadmeWithMarkers({
      existingReadme: '# Intro',
      generatedSectionMarkdown: rendered,
      allowInsertWhenMissing: false,
    })
    assert.equal(blockedMissing.ok, false)
    assert.equal(blockedMissing.status, 'missing')

    const approvedInsert = patchReadmeWithMarkers({
      existingReadme: '# Intro\n',
      generatedSectionMarkdown: rendered,
      allowInsertWhenMissing: true,
    })
    assert.equal(approvedInsert.ok, true)
    assert.match(approvedInsert.patchedReadme, /^# Intro/)
    assert.match(approvedInsert.patchedReadme, /<!-- PORTFLOW:START -->/)

    const malformedBlocked = patchReadmeWithMarkers({
      existingReadme: `${PORTFLOW_MARKER_START}\nMissing end`,
      generatedSectionMarkdown: rendered,
      allowInsertWhenMissing: true,
    })
    assert.equal(malformedBlocked.ok, false)
    assert.equal(malformedBlocked.status, 'malformed')
  })

  it('escapes Markdown table pipes cleanly and honors layout/featured/thumbnail/demo rules', () => {
    const tableMd = renderProfileSectionMarkdown(projects, {
      layout: 'table',
      heading: 'My Projects',
      maxProjects: 1,
      showDemoLinks: true,
    })
    assert.match(tableMd, /^## My Projects/)
    assert.match(tableMd, /CarbonLens \\\| Analytics/)
    assert.equal(tableMd.includes('BorrowBox'), false)

    const featuredMd = renderProfileSectionMarkdown(projects, {
      layout: 'featured',
      showThumbnails: true,
      showDemoLinks: true,
    })
    assert.ok(featuredMd.indexOf('BorrowBox') < featuredMd.indexOf('CarbonLens'))
    assert.match(featuredMd, /!\[BorrowBox preview\]\(https:\/\/example\.com\/borrowbox\.gif\)/)
    assert.match(featuredMd, /\[Live Demo\]\(https:\/\/carbonlens\.example\.com\/\)/)
  })

  it('handles missing username/username repository cleanly without errors', async () => {
    const mockFetch = async () => new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
    const res = await inspectProfileReadmeRepository(
      { username: 'missinguser' },
      { fetchImpl: mockFetch },
    )
    assert.equal(res.repoExists, false)
    assert.equal(res.readmeExists, false)
  })
})
