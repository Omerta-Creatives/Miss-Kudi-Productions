import Link from "next/link";
import { garmentCategories, productionFaqs, services } from "../data";

export default function Services() {
  return (
    <main>
      <section className="marketing-stage-hero">
        <img
          src="/images/sewing-production-line.jpg"
          alt="Master tailors operating industrial sewing machines in Surulere, Lagos"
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
                Manufacturing built
                <br />
                around your brand.
              </h1>

              <p className="hero-fs-description">
                Cut-Make-Trim and full-package production shaped around your patterns, sizing, and
                timeline.
              </p>

              <div className="hero-fs-badges" style={{ marginBottom: 20 }}>
                <span className="hero-fs-chip-primary mono">Services</span>
                <span className="hero-fs-chip-outline mono">CMT &amp; Full Package</span>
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
                <span>At a glance</span>
                <span>Surulere, Lagos</span>
              </div>
              <div className="marketing-stage-metrics">
                <div>
                  <span className="mono">Minimum order</span>
                  <strong className="mono">50+ Pieces</strong>
                  <small>Split across XS to XXL</small>
                </div>
                <div>
                  <span className="mono">Turnaround</span>
                  <strong className="mono">3 to 6 Weeks</strong>
                  <small>7 to 14 days for fit sample</small>
                </div>
                <div>
                  <span className="mono">Branding</span>
                  <strong className="mono">Private Label</strong>
                  <small>Woven tags, trims &amp; packing</small>
                </div>
              </div>
              <a href="#capabilities" className="marketing-stage-scroll mono">
                <span>Explore services</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="capabilities section-wrap" id="capabilities">
        <div className="section-heading">
          <div>
            <h2>
              End-to-end garment work
              <br />
              under one roof.
            </h2>
          </div>
          <p>
            Pattern drafting, bulk sewing, custom labeling, and steam finishing handled in-house in
            Surulere.
          </p>
        </div>

        <div className="taste-bento-grid">
          {services.map((service, index) => {
            const isWide = index === 0 || index === 3;
            return (
              <article
                className={`taste-bento-card ${
                  isWide ? "bento-span-7 bento-horizontal" : "bento-span-5"
                }`}
                key={service.id}
              >
                <figure className="taste-bento-figure">
                  <img
                    src={service.image}
                    alt={service.alt}
                    width={640}
                    height={460}
                    loading="lazy"
                    decoding="async"
                    className="taste-bento-img"
                  />
                  <span className="service-moq-pill mono">{service.moqLabel}</span>
                </figure>
                <div className="taste-bento-body">
                  <h3>{service.title}</h3>
                  <div className="service-role-kicker mono">{service.artisanRole}</div>
                  <p>{service.copy}</p>
                  <ul className="service-deliverables-list">
                    {service.deliverables.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <div className="taste-bento-footer mono">
                    <span>{service.leadTimeLabel}</span>
                    <Link href="/quote">Get Quote</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section
        className="section-wrap mkp-surface-warm"
        style={{ paddingTop: 84, paddingBottom: 84 }}
      >
        <div className="section-heading">
          <div>
            <h2>
              Cut-Make-Trim or
              <br />
              Full-Package production.
            </h2>
          </div>
          <p>Choose the model that fits how you source your fabrics and trims.</p>
        </div>

        <div className="service-model-compare-grid">
          <article className="service-model-card">
            <h3>Cut-Make-Trim (CMT)</h3>
            <div className="service-model-top mono">
              <span className="mkp-badge mkp-badge-olive">CMT</span>
              <span>Client-supplied fabric</span>
            </div>
            <p>
              Bring your own fabrics—such as custom prints, adire, linen, or wool—and we handle
              pattern grading, cutting, sewing, and pressing.
            </p>
            <ul className="service-deliverables-list">
              <li>Fabric relaxation and shrinkage check</li>
              <li>Efficient marker layout from your supplied rolls</li>
              <li>Thread matching, interlinings, and full sewing</li>
            </ul>
            <div className="service-model-footer mono">
              <span>MOQ: 50 pcs / style</span>
              <Link href="/quote">Quote CMT</Link>
            </div>
          </article>

          <article className="service-model-card service-model-card-dark">
            <h3>Full-Package Private Label</h3>
            <div className="service-model-top mono">
              <span className="hero-fs-chip-primary">Full Package</span>
              <span className="mkp-gold-text">Fabric to packed carton</span>
            </div>
            <p>
              Complete production using vetted cotton jersey, fleece, linen, twill, and silk
              suppliers, finished with your custom woven labels and packaging.
            </p>
            <ul className="service-deliverables-list">
              <li>Fabric and rib sourcing matched to your brief</li>
              <li>Custom woven neck labels, care labels, and swing tags</li>
              <li>Steam pressing, polybagging, and carton packing</li>
            </ul>
            <div className="service-model-footer mono">
              <span>MOQ: 100 pcs / style</span>
              <Link href="/quote" className="mkp-gold-text">
                Quote Full Package
              </Link>
            </div>
          </article>
        </div>
      </section>

      <section className="section-wrap" style={{ paddingTop: 88, paddingBottom: 96 }}>
        <div className="section-heading">
          <div>
            <h2>
              What we make on
              <br />
              our Surulere lines.
            </h2>
          </div>
          <p>Calibrated machines and attachments for knits, wovens, silks, and heavy twill.</p>
        </div>

        <div className="taste-spec-index-ledger">
          {garmentCategories.map((cat) => (
            <article key={cat.title} className="taste-spec-row">
              <div className="taste-spec-title-col">
                <h3>{cat.title}</h3>
                <span className="taste-spec-tag mono">{cat.tag}</span>
              </div>
              <div className="taste-spec-desc-col">
                <p>{cat.description}</p>
                <div className="taste-spec-pills mono">
                  <span>{cat.gsmRange}</span>
                  <strong>{cat.moq}</strong>
                </div>
              </div>
              <figure className="taste-spec-thumb">
                <img
                  src={cat.image}
                  alt={cat.alt}
                  width={360}
                  height={240}
                  loading="lazy"
                  decoding="async"
                />
              </figure>
            </article>
          ))}
        </div>

        <div style={{ marginTop: 64, maxWidth: 860 }}>
          <div className="ticket-label" style={{ marginBottom: 12 }}>
            Common questions
          </div>
          <div className="faq-accordion-stack">
            {productionFaqs.map((faq, idx) => (
              <details
                key={faq.question}
                name="services-faq"
                className="mkp-accordion-item"
                open={idx === 0}
              >
                <summary className="mkp-accordion-summary">{faq.question}</summary>
                <div className="mkp-accordion-content">
                  <p>{faq.answer}</p>
                </div>
              </details>
            ))}
          </div>
        </div>

        <div className="marketing-bottom-cta-banner">
          <div>
            <h3>Have a garment or collection ready to price?</h3>
            <p>Get an instant cost estimate and fabric yardage breakdown in minutes.</p>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link className="button hero-fs-btn-gold" href="/quote">
              Request Quote
            </Link>
            <Link className="button hero-fs-btn-glass" href="/process">
              Our Process
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
