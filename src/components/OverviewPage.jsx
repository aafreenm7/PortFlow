import { UI_COPY } from '../services/github.js'

export function OverviewPage({
  onGetStarted,
  onOpenDashboard,
  onOpenDemo,
  hasReturningSetup,
  showHowItWorks,
  onToggleHowItWorks,
}) {
  return (
    <section className="landing-wrap" aria-label="PortFlow overview">
      <header className="landing-hero">
        <h1 className="hero-heading">Your projects evolve. Your portfolio follows.</h1>
        <p className="landing-subtitle">
          Connect your GitHub projects to your existing portfolio and keep everything up to date from one place.
        </p>

        <div className="landing-actions">
          <button type="button" className="primary-button" onClick={onGetStarted}>
            {hasReturningSetup ? 'Run guided setup' : 'Get started'}
          </button>

          {hasReturningSetup && (
            <button type="button" className="secondary-button" onClick={onOpenDashboard}>
              Open workspace
            </button>
          )}

          <button
            type="button"
            className="secondary-button"
            aria-expanded={showHowItWorks}
            onClick={onToggleHowItWorks}
          >
            See how it works
          </button>
        </div>
      </header>

      <section className="flow-diagram" aria-label="How PortFlow connects your projects">
        <div className="flow-nodes">
          <div className="flow-node">
            <span className="flow-node-title">GitHub projects</span>
            <span className="meta-copy">Pick repos or tag new ones with a topic</span>
          </div>
          <div className="flow-arrow" aria-hidden="true">→</div>
          <div className="flow-node flow-node--accent">
            <span className="flow-node-title">portflow.</span>
            <span className="meta-copy">Customize details, preview, and prepare sync</span>
          </div>
          <div className="flow-arrow" aria-hidden="true">→</div>
          <div className="flow-node">
            <span className="flow-node-title">Portfolio &amp; GitHub profile</span>
            <span className="meta-copy">Keeps your existing design and README intact</span>
          </div>
        </div>

        {showHowItWorks && (
          <div className="sub-card" role="region" aria-label="Setup overview">
            <p className="body-copy">
              {UI_COPY.landingHeroBody} Connect your portfolio repository and optional GitHub profile README once, preview every change before publishing, and optionally let GitHub Actions sync future tagged repositories.
            </p>
          </div>
        )}

        <div className="landing-demo-row">
          <span className="meta-copy">
            Want to see a live example without entering your own account first?
          </span>
          <button type="button" className="text-button" onClick={onOpenDemo}>
            Try sample demo (aafreenm7)
          </button>
        </div>
      </section>
    </section>
  )
}
