import { UI_COPY } from '../services/github.js'

export function OverviewPage({ onOpenDashboard, onPreviewSample }) {
  return (
    <section className="overview-page" aria-label="PortFlow overview">
      <div className="overview-hero">
        <p className="overview-eyebrow">Read-only GitHub discovery &amp; portfolio sync</p>
        <h1 className="overview-title">{UI_COPY.landingHeroHeading}</h1>
        <p className="overview-body">{UI_COPY.landingHeroBody}</p>
        <div className="overview-actions">
          <button
            type="button"
            className="primary-button"
            onClick={onOpenDashboard}
          >
            {UI_COPY.landingOpenDashboard}
          </button>
          <button
            type="button"
            className="secondary-button overview-secondary-cta"
            onClick={onPreviewSample}
          >
            {UI_COPY.landingPreviewSample}
          </button>
        </div>
      </div>

      <div className="workflow-grid" aria-label="How PortFlow works">
        <article className="workflow-card">
          <p className="workflow-step">Step 1</p>
          <h2 className="workflow-heading">Inspect public GitHub projects</h2>
          <p className="workflow-copy">
            Look up any public GitHub username on demand, search loaded repositories, and filter by language, topic, or live demo without browser tokens.
          </p>
        </article>
        <article className="workflow-card">
          <p className="workflow-step">Step 2</p>
          <h2 className="workflow-heading">Keep your existing site design</h2>
          <p className="workflow-copy">
            PortFlow does not generate or replace portfolio websites — it prepares structured project data that fits into sites you already own.
          </p>
        </article>
        <article className="workflow-card">
          <p className="workflow-step">Step 3</p>
          <h2 className="workflow-heading">Preserve unrelated README content</h2>
          <p className="workflow-copy">
            Future sync workflows update only designated project sections after explicit opt-in, leaving the rest of your profile README untouched.
          </p>
        </article>
      </div>
    </section>
  )
}
