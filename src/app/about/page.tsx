import Link from "next/link";
import { facilityHighlights } from "../data";

const PUBLIC_CRAFT_LEADS = [
  {
    role: "Operations & Client Partnerships",
    name: "Kudi Lasisi",
    facility: "1, Alawode Street, Kilo, Surulere",
    focus:
      "Production scheduling, private-label onboarding, and brand partnerships.",
  },
  {
    role: "Pattern & Grading",
    name: "Pattern Studio",
    facility: "Kilo, Surulere",
    focus:
      "Master block drafting, fit sample development, and XS to XXL size grading.",
  },
  {
    role: "Cutting & Marker Layout",
    name: "Cutting Floor",
    facility: "Kilo, Surulere",
    focus:
      "Fabric relaxation, clean marker layout, shade-lot sorting, and bundle cutting.",
  },
  {
    role: "Bulk Sewing",
    name: "Cut-and-Sew Team",
    facility: "Kilo, Surulere",
    focus:
      "Dedicated sewing lines for streetwear, resortwear, uniforms, and structured tailoring.",
  },
  {
    role: "Inspection & Pressing",
    name: "Quality & Finishing Team",
    facility: "Kilo, Surulere",
    focus:
      "Measurement verification, steam pressing, labeling, and carton sign-off.",
  },
  {
    role: "Sampling & Trims",
    name: "Merchandising Desk",
    facility: "Kilo, Surulere",
    focus:
      "Woven label sourcing, trim matching, and pre-production sample coordination.",
  },
];

export default function About() {
  const [flagshipPlant, ...secondaryPlants] = facilityHighlights;

  return (
    <main>
      <section className="marketing-stage-hero">
        <img
          src="/images/hero-lagos-atelier.jpg"
          alt="Miss Kuddy Global Resources Enterprises Ltd atelier with pattern tables and master tailors"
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
                Built for brands.
                <br />
                Made in Surulere.
              </h1>

              <p className="hero-fs-description">
                Pattern making, sampling, and bulk garment production under one roof at 1, Alawode
                Street, Kilo, Surulere, Lagos.
              </p>

              <div className="hero-fs-badges" style={{ marginBottom: 20 }}>
                <span className="hero-fs-chip-primary mono">
                  Miss Kuddy Global Resources Enterprises Ltd
                </span>
                <span className="hero-fs-chip-outline mono">
                  Kilo, Surulere, Lagos
                </span>
              </div>

              <div className="hero-fs-actions">
                <Link className="button hero-fs-btn-gold" href="/quote">
                  Request Quote
                </Link>
                <Link className="button hero-fs-btn-glass" href="/services">
                  View Services
                </Link>
              </div>
            </div>

            <div className="marketing-stage-card">
              <div className="marketing-stage-card-head mono">
                <span>Atelier overview</span>
                <span>Kilo, Surulere</span>
              </div>
              <div className="marketing-stage-metrics">
                <div>
                  <span className="mono">Address</span>
                  <strong className="mono">1, Alawode St</strong>
                  <small>Kilo, Surulere, Lagos</small>
                </div>
                <div>
                  <span className="mono">Direct line</span>
                  <strong className="mono">08183477399</strong>
                  <small>misskudy@gmail.com</small>
                </div>
                <div>
                  <span className="mono">Minimum order</span>
                  <strong className="mono">50+ Pieces</strong>
                  <small>XS to XXL sizing</small>
                </div>
              </div>
              <a href="#philosophy" className="marketing-stage-scroll mono">
                <span>Explore our atelier</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section
        id="philosophy"
        className="section-wrap"
        style={{ paddingTop: 84, paddingBottom: 84 }}
      >
        <div className="section-heading">
          <div>
            <h2>
              Careful pattern work and
              <br />
              steady floor execution.
            </h2>
          </div>
          <p>
            Every order moves through clear fit checks, balanced sewing lines, and final pressing
            before packing.
          </p>
        </div>

        <div className="about-triptych-grid">
          <figure className="about-triptych-card">
            <img
              src="/images/pattern-cutting-studio.jpg"
              alt="Pattern designer reviewing garment blocks and fabric bolts"
              width={600}
              height={420}
              loading="lazy"
              decoding="async"
            />
            <figcaption>
              <h3>Pattern Drafting &amp; Grading</h3>
              <span className="ticket-label mono">Pattern studio</span>
              <p>
                We draft clean master blocks, build fit samples, and grade across XS to XXL sizes.
              </p>
            </figcaption>
          </figure>

          <figure className="about-triptych-card">
            <img
              src="/images/sewing-production-line.jpg"
              alt="Master tailors operating industrial sewing machines in Surulere, Lagos"
              width={600}
              height={420}
              loading="lazy"
              decoding="async"
            />
            <figcaption>
              <h3>Cut-and-Sew Production</h3>
              <span className="ticket-label mono">Sewing floor</span>
              <p>
                Dedicated lockstitch, overlock, coverstitch, and buttonhole stations tailored to
                your fabric and garment style.
              </p>
            </figcaption>
          </figure>

          <figure className="about-triptych-card">
            <img
              src="/images/qc-finishing-bay.jpg"
              alt="Quality inspector checking a tailored jacket on a dress form"
              width={600}
              height={420}
              loading="lazy"
              decoding="async"
            />
            <figcaption>
              <h3>Inspection &amp; Finishing</h3>
              <span className="ticket-label mono">Finishing bay</span>
              <p>
                Each piece is measured, thread-trimmed, steam pressed, labeled, and packed ready for
                retail or delivery.
              </p>
            </figcaption>
          </figure>
        </div>
      </section>

      <section
        className="section-wrap mkp-surface-stone"
        style={{ paddingTop: 84, paddingBottom: 84 }}
      >
        <div className="section-heading">
          <div>
            <h2>
              Our facility at
              <br />
              1, Alawode Street, Kilo, Surulere.
            </h2>
          </div>
          <p>
            Pattern studio, sewing lines, and finishing bay under one roof in Surulere, Lagos.
            Reach us on 08183477399 or misskudy@gmail.com.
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

      <section className="section-wrap" style={{ paddingTop: 84, paddingBottom: 96 }}>
        <div className="section-heading">
          <div>
            <h2>
              Dedicated teams on
              <br />
              every production run.
            </h2>
          </div>
          <p>
            Each order is paired with pattern, cutting, sewing, and finishing specialists from
            intake to delivery.
          </p>
        </div>

        <div className="artisan-leadership-grid">
          {PUBLIC_CRAFT_LEADS.map((member) => (
            <article key={member.name} className="artisan-leader-card">
              <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>{member.name}</h3>
              <div style={{ marginBottom: 8 }}>
                <span className="mkp-badge mkp-badge-olive">{member.role}</span>
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  color: "var(--ink)",
                  fontWeight: 600,
                  marginBottom: 8,
                }}
              >
                {member.facility}
              </div>
              <p
                style={{
                  fontSize: 12.5,
                  color: "var(--muted)",
                  margin: 0,
                  lineHeight: 1.65,
                }}
              >
                {member.focus}
              </p>
            </article>
          ))}
        </div>

        <div className="marketing-bottom-cta-banner">
          <div>
            <h3>Ready to plan your next production run?</h3>
            <p>
              Share your garment category, quantity, and XS to XXL size breakdown for an instant
              estimate.
            </p>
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
