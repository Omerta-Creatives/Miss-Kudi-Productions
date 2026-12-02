import Link from "next/link";
import QuoteForm from "../components/QuoteForm";
import { productionFaqs } from "../data";

export default function Quote() {
  return (
    <main>
      <section className="marketing-stage-hero marketing-stage-hero-compact">
        <img
          src="/images/lagos-atelier-lookbook.jpg"
          alt="Surulere atelier showroom featuring tailored blazers, shirts, and trousers on a garment rail"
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
                Have a collection
                <br />
                ready for production?
              </h1>

              <p className="hero-fs-description">
                Select your garment type, quantity, and size ratio for an instant estimate.
              </p>

              <div className="hero-fs-badges">
                <span className="hero-fs-chip-primary mono">Quote Studio</span>
                <span className="hero-fs-chip-outline mono">Instant Estimate &amp; Job Ticket</span>
              </div>
            </div>

            <div className="marketing-stage-card">
              <div className="marketing-stage-card-head mono">
                <span>Volume discounts</span>
                <span>Applied automatically</span>
              </div>
              <div className="marketing-stage-metrics">
                <div>
                  <span className="mono">100 to 499 pcs</span>
                  <strong className="mono">3% to 8% Off</strong>
                  <small>Capsule &amp; seasonal runs</small>
                </div>
                <div>
                  <span className="mono">500 to 999 pcs</span>
                  <strong className="mono">12% Off</strong>
                  <small>Dedicated sewing line</small>
                </div>
                <div>
                  <span className="mono">1,000+ pcs</span>
                  <strong className="mono">Up to 18% Off</strong>
                  <small>Bulk enterprise orders</small>
                </div>
              </div>
              <Link href="/size-charts" className="marketing-stage-scroll mono">
                <span>Plan your XS to XXL ratio first</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="quote-section section-wrap" id="quote" style={{ paddingTop: 72 }}>
        <div className="quote-copy">
          <h2 style={{ fontSize: "clamp(26px, 3vw, 38px)", margin: "0 0 16px" }}>
            What happens after you
            <br />
            send your brief?
          </h2>
          <p>
            You receive an instant Job Code, estimated fabric yardage, and a printable Job Ticket
            while our team reviews your specifications.
          </p>

          <figure className="quote-editorial-figure">
            <img
              src="/images/private-label-finishing.jpg"
              alt="Custom woven neck labels, buttons, tags, and folded textiles"
              width={720}
              height={480}
              loading="lazy"
              decoding="async"
            />
            <figcaption className="image-caption">
              <span>Private-label &amp; CMT</span>
              <span className="mono">MOQ 50+ pcs</span>
            </figcaption>
          </figure>

          <div className="quote-detail">
            <strong>Fashion Labels &amp; Corporate Buyers</strong>
            <span>Bulk cut-and-sew, custom woven labels, and pattern development</span>
          </div>
          <div className="quote-detail">
            <strong>Kilo, Surulere &amp; Worldwide Delivery</strong>
            <span>1, Alawode Street, Kilo, Surulere, Lagos, Nigeria</span>
          </div>
          <div className="quote-detail">
            <strong>Direct Production Desk</strong>
            <span>
              <a href="tel:+2348183477399">08183477399</a> ·{" "}
              <a href="mailto:misskudy@gmail.com">misskudy@gmail.com</a>
            </span>
          </div>

          <div style={{ marginTop: 24, display: "flex", gap: 16, flexWrap: "wrap" }}>
            <Link className="underlined-link" href="/size-charts">
              Size Guide &amp; Calculator
            </Link>
            <Link className="underlined-link" href="/process">
              Production Process
            </Link>
          </div>

          <div className="faq-accordion-stack" style={{ marginTop: 32 }}>
            <div className="ticket-label" style={{ marginBottom: 10 }}>
              Common questions
            </div>
            {productionFaqs.map((faq, idx) => (
              <details
                key={faq.question}
                name="quote-page-faq"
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
        <QuoteForm />
      </section>
    </main>
  );
}
