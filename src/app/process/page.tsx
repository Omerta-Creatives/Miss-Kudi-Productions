import Link from "next/link";
import { processStages } from "../data";
import { UiIcon } from "../components/UiIcon";

export default function Process() {
  return (
    <main>
      <section className="marketing-stage-hero">
        <img
          src="/images/pattern-cutting-studio.jpg"
          alt="Pattern designer and cutting master inspecting garment blocks and fabric bolts"
          width={1920}
          height={1080}
          fetchPriority="high"
          decoding="async"
          className="marketing-stage-bg"
        />
        <div className="marketing-stage-scrim" aria-hidden="true" />

        <div className="marketing-stage-inner section-wrap">
          <div className="marketing-stage-grid">
            <div className="marketing-stage-copy">
              <h1 className="hero-fs-title">
                From your brief
                <br />
                to finished garments.
              </h1>

              <p className="hero-fs-description">
                Clear milestones from pattern drafting and cutting to sewing, pressing, and
                delivery.
              </p>

              <div className="hero-fs-badges" style={{ marginBottom: 20 }}>
                <span className="hero-fs-chip-primary mono">How we work</span>
                <span className="hero-fs-chip-outline mono">Surulere Atelier</span>
              </div>

              <div className="hero-fs-actions">
                <Link className="button hero-fs-btn-gold" href="/quote">
                  Request Quote
                </Link>
                <Link className="button hero-fs-btn-glass" href="/size-charts">
                  Size Guide
                </Link>
              </div>
            </div>

            <div className="marketing-stage-card">
              <div className="marketing-stage-card-head mono">
                <span>Typical timeline</span>
                <span>3 to 5 weeks</span>
              </div>
              <div className="marketing-stage-metrics">
                <div>
                  <span className="mono">Brief &amp; Pattern</span>
                  <strong className="mono">Days 1 to 7</strong>
                  <small>Costing, master block &amp; grading</small>
                </div>
                <div>
                  <span className="mono">Sample &amp; Cutting</span>
                  <strong className="mono">Week 2</strong>
                  <small>Sample approval &amp; bundle cutting</small>
                </div>
                <div>
                  <span className="mono">Sewing &amp; Delivery</span>
                  <strong className="mono">Weeks 3 to 5</strong>
                  <small>Bulk sewing, pressing &amp; dispatch</small>
                </div>
              </div>
              <a href="#brief" className="marketing-stage-scroll mono">
                <span>See each step below</span>
              </a>
            </div>
          </div>

          <nav className="process-jump-ribbon" aria-label="Jump to production step">
            {processStages.map((stage) => (
              <a
                key={stage.id}
                href={`#${stage.id}`}
                className="process-jump-pill mono"
              >
                <strong>{stage.stageCode}</strong>
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section className="section-wrap" style={{ paddingTop: 84, paddingBottom: 96 }}>
        <div className="section-heading">
          <div>
            <h2>
              Clear sign-offs at
              <br />
              every station.
            </h2>
          </div>
          <p>
            Each step is checked by our team before your order moves forward on the floor.
          </p>
        </div>

        <div className="process-journey-timeline">
          {processStages.map((stage, idx) => (
            <article
              key={stage.id}
              id={stage.id}
              className="process-stage-card"
            >
              <div className="process-stage-copy">
                <h3 style={{ fontSize: "clamp(20px, 2.2vw, 25px)", margin: "0 0 10px" }}>
                  {stage.title}
                </h3>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    marginBottom: 10,
                  }}
                >
                  <span className="mkp-badge mkp-badge-olive">{stage.stageCode}</span>
                  <span
                    className="mono"
                    style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink)" }}
                  >
                    <UiIcon name="clock" size={14} /> {stage.duration}
                  </span>
                </div>
                <div
                  className="mkp-muted-text"
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    marginBottom: 12,
                  }}
                >
                  Station: {stage.leadRole}
                </div>
                <p
                  style={{
                    fontSize: 13.5,
                    lineHeight: 1.8,
                    color: "var(--text-secondary)",
                    marginBottom: 16,
                  }}
                >
                  {stage.copy}
                </p>
                <div className="ticket-label" style={{ marginBottom: 8 }}>
                  What happens here
                </div>
                <ul className="service-deliverables-list">
                  {stage.checkpoints.map((cp) => (
                    <li key={cp}>{cp}</li>
                  ))}
                </ul>
              </div>

              <figure className="process-stage-figure">
                <img
                  src={stage.image}
                  alt={stage.alt}
                  width={640}
                  height={440}
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                />
                <figcaption className="image-caption">
                  <span>{stage.stageCode}</span>
                  <span className="mono">{stage.duration}</span>
                </figcaption>
              </figure>
            </article>
          ))}
        </div>

        <div className="marketing-bottom-cta-banner">
          <div>
            <h3>Ready to start your order?</h3>
            <p>Get an instant cost estimate, fabric yardage, and printable Job Ticket.</p>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link className="button hero-fs-btn-gold" href="/quote">
              Request Quote
            </Link>
            <Link className="button hero-fs-btn-glass" href="/size-charts">
              Size Guide
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
