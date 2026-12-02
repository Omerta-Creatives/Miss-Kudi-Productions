import Link from "next/link";
import {
  facilityHighlights,
  garmentCategories,
  productionFaqs,
  services,
  steps,
} from "./data";
import AnimatedHero from "./components/AnimatedHero";

export default function Home() {
  const [flagshipPlant, ...secondaryPlants] = facilityHighlights;

  return (
    <main>
      <AnimatedHero />

      <section className="intro section-wrap" id="about">
        <div className="taste-manifesto-grid">
          <div className="taste-manifesto-index">
            <span className="taste-index-rule" />
            <span className="mono mkp-muted-text" style={{ fontSize: 12 }}>
              Kilo, Surulere, Lagos
            </span>
          </div>

          <div className="taste-manifesto-statement">
            <h2>
              Built for brands.
              <br />
              Ready for your next run.
            </h2>
            <div className="taste-hairline-ledger" style={{ marginTop: 32 }}>
              <div className="taste-ledger-cell">
                <span className="ticket-label">Location</span>
                <strong className="mono">Surulere, Lagos</strong>
                <small>1, Alawode Street, Kilo</small>
              </div>
              <div className="taste-ledger-cell">
                <span className="ticket-label">Minimum order</span>
                <strong className="mono">50+ Pieces</strong>
                <small>Graded XS to XXL</small>
              </div>
              <div className="taste-ledger-cell">
                <span className="ticket-label">Turnaround</span>
                <strong className="mono">3 to 5 Weeks</strong>
                <small>Sample to packed cartons</small>
              </div>
            </div>
          </div>

          <div className="intro-body">
            <p>
              Miss Kuddy Global Resources Enterprises Ltd is a garment manufacturing partner at 1,
              Alawode Street, Kilo, Surulere, Lagos, built for fashion labels and corporate buyers
              who want clean stitching, accurate sizing, and reliable delivery.
            </p>
            <p>
              From pattern drafting and sampling to bulk sewing, pressing, and packaging, your
              order stays under one roof with clear updates from start to finish.
            </p>
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginTop: 12 }}>
              <Link className="underlined-link" href="/about">
                About Our Atelier
              </Link>
              <Link className="underlined-link" href="/quote">
                Request a Quote
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="capabilities section-wrap" id="capabilities">
        <div className="section-heading">
          <div>
            <h2>
              Simple, reliable
              <br />
              garment production.
            </h2>
          </div>
          <p>
            Cut-and-sew manufacturing, pattern making, private-label branding, and finishing shaped
            around your collection.
          </p>
        </div>

        <div className="taste-bento-grid">
          {services.map((service, index) => {
            const isWide = index === 0 || index === 3;
            return (
              <article
                className={`taste-bento-card ${isWide ? "bento-span-7 bento-horizontal" : "bento-span-5"}`}
                key={service.id}
              >
                <figure className="taste-bento-figure">
                  <img
                    src={service.image}
                    alt={service.alt}
                    width={640}
                    height={460}
                    fetchPriority={index === 0 ? "high" : "auto"}
                    loading={index === 0 ? "eager" : "lazy"}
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

        <div
          style={{
            marginTop: 32,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <p className="capability-note" style={{ margin: 0 }}>
            Quantities, fabrics, and timelines are tailored to each order.
          </p>
          <Link href="/services" className="button button-dark">
            View Services
          </Link>
        </div>
      </section>

      <section className="section-wrap" style={{ paddingTop: 92, paddingBottom: 92 }}>
        <div className="section-heading">
          <div>
            <h2>
              Made for every
              <br />
              garment category.
            </h2>
          </div>
          <p>
            Heavyweight jersey, structured tailoring, fluid resortwear, and durable uniforms.
          </p>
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
      </section>

      <section className="process-section" id="process">
        <div className="process-inner section-wrap">
          <div className="process-heading">
            <h2>
              From your brief
              <br />
              to finished garments.
            </h2>
            <p>
              Clear milestones connect pattern making, cutting, sewing, inspection, and delivery.
            </p>
          </div>
          <div className="taste-blueprint-steps">
            {steps.map(([id, title, copy]) => (
              <article className="taste-blueprint-step" key={id}>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
          <div style={{ marginTop: 42, display: "flex", gap: 16, flexWrap: "wrap" }}>
            <Link className="button button-light" href="/process">
              How We Work
            </Link>
            <Link className="button button-dark" href="/quote">
              Request Quote
            </Link>
          </div>
        </div>
      </section>

      <section
        className="section-wrap mkp-surface-warm"
        style={{ paddingTop: 92, paddingBottom: 92 }}
      >
        <div className="section-heading">
          <div>
            <h2>
              Everything under one roof
              <br />
              in Surulere, Lagos.
            </h2>
          </div>
          <p>
            Pattern drafting, bulk sewing, and steam finishing at 1, Alawode Street, Kilo,
            Surulere.
          </p>
        </div>

        <div className="taste-plant-spotlight-grid">
          <article className="taste-plant-flagship">
            <figure className="taste-plant-flagship-figure">
              <img
                src={flagshipPlant.image}
                alt={flagshipPlant.alt}
                width={840}
                height={520}
                loading="lazy"
                decoding="async"
              />
              <span className="facility-code-badge mono">{flagshipPlant.code}</span>
            </figure>
            <div className="taste-plant-flagship-body">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <h3>{flagshipPlant.name}</h3>
                <span className="facility-location mono">{flagshipPlant.location}</span>
              </div>
              <p>{flagshipPlant.focus}</p>
              <div className="facility-metrics-row mono">
                <span>{flagshipPlant.machines}</span>
                <strong>{flagshipPlant.monthlyCapacity}</strong>
              </div>
            </div>
          </article>

          <div className="taste-plant-secondary-stack">
            {secondaryPlants.map((plant) => (
              <article key={plant.name} className="taste-plant-secondary-card">
                <figure className="taste-plant-secondary-figure">
                  <img
                    src={plant.image}
                    alt={plant.alt}
                    width={420}
                    height={300}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="facility-code-badge mono">{plant.code}</span>
                </figure>
                <div className="taste-plant-secondary-body">
                  <h3>{plant.name}</h3>
                  <span className="facility-location mono">{plant.location}</span>
                  <p>{plant.focus}</p>
                  <div className="facility-metrics-row mono">
                    <span>{plant.machines}</span>
                    <strong>{plant.monthlyCapacity}</strong>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-wrap home-conversion-section">
        <div className="home-conversion-grid">
          <div className="home-faq-column">
            <h2 style={{ marginTop: 0, marginBottom: 14 }}>
              Common questions.
            </h2>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: 13.5,
                lineHeight: 1.8,
                marginBottom: 24,
              }}
            >
              From 50-piece capsule runs to recurring bulk restocks, our team walks with you at
              every step.
            </p>

            <div className="faq-accordion-stack">
              {productionFaqs.map((faq, idx) => (
                <details
                  key={faq.question}
                  name="home-production-faq"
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

          <aside className="home-quote-cta-card" aria-label="Start a Production Quote">
            <figure className="home-quote-cta-figure">
              <img
                src="/images/lagos-atelier-lookbook.jpg"
                alt="Surulere atelier showroom with tailored blazers and resortwear"
                width={720}
                height={420}
                loading="lazy"
                decoding="async"
              />
              <div className="home-quote-cta-badges mono">
                <span>Instant estimate</span>
                <span>MOQ 50+ pcs</span>
              </div>
            </figure>

            <div className="home-quote-cta-body">
              <h3>Ready to price your production run?</h3>
              <p>
                Select your garment type, quantity, and XS to XXL size ratio to get an instant
                estimate and printable Job Ticket.
              </p>

              <div className="home-quote-cta-perks mono">
                <div>
                  <span>Volume pricing</span>
                  <strong>Up to 18% off</strong>
                </div>
                <div>
                  <span>Lead time</span>
                  <strong>3 to 5 Weeks</strong>
                </div>
                <div>
                  <span>Direct desk</span>
                  <strong>08183477399</strong>
                </div>
              </div>

              <div className="home-quote-cta-actions">
                <Link className="button button-dark" href="/quote">
                  Request Quote
                </Link>
                <Link className="button button-light" href="/size-charts">
                  Size Guide
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
