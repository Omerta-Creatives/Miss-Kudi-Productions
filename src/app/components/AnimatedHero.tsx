"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { UiIcon } from "./UiIcon";

interface JourneySlide {
  id: string;
  stageTag: string;
  shortLabel: string;
  titleMain: string;
  titleAccent: string;
  description: string;
  facility: string;
  leadRole: string;
  telemetryMetric: string;
  deliverableBadge: string;
  image: string;
  alt: string;
  ctaLabel: string;
  ctaHref: string;
}

const JOURNEY_SLIDES: JourneySlide[] = [
  {
    id: "brief",
    stageTag: "Brief & Costing",
    shortLabel: "Brief & Quote",
    titleMain: "Your designs. Our craft.",
    titleAccent: "Made cleanly at scale.",
    description:
      "Share your garment specs, fabric weight, and size breakdown for an instant quote and job ticket.",
    facility: "1, Alawode St, Kilo, Surulere",
    leadRole: "Merchandising Desk",
    telemetryMetric: "Instant Job Ticket",
    deliverableBadge: "MOQ 50+ pcs",
    image: "/images/hero-lagos-atelier.jpg",
    alt: "Tailors and pattern designers working inside Miss Kuddy Global Resources Enterprises Ltd in Surulere, Lagos",
    ctaLabel: "Request Quote",
    ctaHref: "/quote",
  },
  {
    id: "pattern",
    stageTag: "Pattern Studio",
    shortLabel: "Pattern & Grading",
    titleMain: "Clean pattern blocks",
    titleAccent: "graded from XS to XXL.",
    description:
      "Our pattern makers draft master blocks, build fit samples, and lay markers for minimal fabric waste.",
    facility: "Surulere Pattern Studio",
    leadRole: "Pattern Designers",
    telemetryMetric: "XS to XXL Grading",
    deliverableBadge: "Fit Sample Included",
    image: "/images/pattern-cutting-studio.jpg",
    alt: "Pattern designer reviewing garment blocks and fabric bolts",
    ctaLabel: "Size Guide",
    ctaHref: "/size-charts",
  },
  {
    id: "cutting",
    stageTag: "Cutting & Trims",
    shortLabel: "Cutting & Labels",
    titleMain: "Precision cutting and",
    titleAccent: "custom woven branding.",
    description:
      "Relaxed fabric rolls are cut in shade-matched bundles and paired with your neck labels, tags, and hardware.",
    facility: "Surulere Cutting Floor",
    leadRole: "Cutting & Trims",
    telemetryMetric: "Shade-Lot Checked",
    deliverableBadge: "Private-Label Ready",
    image: "/images/private-label-finishing.jpg",
    alt: "Custom woven neck labels, buttons, tags, and folded textiles",
    ctaLabel: "Capabilities",
    ctaHref: "/services",
  },
  {
    id: "sewing",
    stageTag: "Sewing Floor",
    shortLabel: "Bulk Sewing",
    titleMain: "Dedicated sewing lines",
    titleAccent: "built for clean consistency.",
    description:
      "Balanced sewing stations deliver steady stitch quality across jersey streetwear, resortwear, uniforms, and tailoring.",
    facility: "Surulere Sewing Floor",
    leadRole: "Master Tailors",
    telemetryMetric: "92 Stations",
    deliverableBadge: "Consistent Output",
    image: "/images/sewing-production-line.jpg",
    alt: "Master tailors operating industrial sewing machines in Surulere, Lagos",
    ctaLabel: "Our Process",
    ctaHref: "/process",
  },
  {
    id: "quality",
    stageTag: "Quality & Finishing",
    shortLabel: "Inspection & Press",
    titleMain: "Careful inspection and",
    titleAccent: "crisp steam finishing.",
    description:
      "Every piece is checked against your measurement chart, trimmed, steam pressed, and neatly packed.",
    facility: "Surulere Finishing Bay",
    leadRole: "Quality Team",
    telemetryMetric: "Measured & Pressed",
    deliverableBadge: "Retail Ready",
    image: "/images/qc-finishing-bay.jpg",
    alt: "Quality inspector measuring a tailored blazer on a dress form",
    ctaLabel: "See Process",
    ctaHref: "/process",
  },
  {
    id: "dispatch",
    stageTag: "Dispatch",
    shortLabel: "Packing & Delivery",
    titleMain: "Finished collections",
    titleAccent: "ready for your customers.",
    description:
      "Packed by size ratio and delivered across Lagos, nationwide, or by international air cargo.",
    facility: "Kilo, Surulere Hub",
    leadRole: "Dispatch Desk",
    telemetryMetric: "3 to 5 Weeks",
    deliverableBadge: "Local & Global Delivery",
    image: "/images/lagos-atelier-lookbook.jpg",
    alt: "Showroom garment rail with finished blazers and resortwear",
    ctaLabel: "Start Order",
    ctaHref: "/quote",
  },
];

export default function AnimatedHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const filmstripRef = useRef<HTMLDivElement>(null);

  const totalSlides = JOURNEY_SLIDES.length;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  const goToSlide = useCallback(
    (index: number) => {
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(normalized);
    },
    [totalSlides]
  );

  const handleNext = useCallback(() => {
    goToSlide(activeIndex + 1);
  }, [activeIndex, goToSlide]);

  const handlePrev = useCallback(() => {
    goToSlide(activeIndex - 1);
  }, [activeIndex, goToSlide]);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 6200);
    return () => clearInterval(timer);
  }, [isPaused, prefersReducedMotion, totalSlides]);

  useEffect(() => {
    const container = filmstripRef.current;
    if (!container) return;
    const activeTab = container.children[activeIndex] as HTMLElement | undefined;
    if (!activeTab) return;
    const targetLeft =
      activeTab.offsetLeft -
      container.clientWidth / 2 +
      activeTab.clientWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [activeIndex, prefersReducedMotion]);

  const getRelativeOffset = (idx: number) => {
    let diff = idx - activeIndex;
    if (diff > totalSlides / 2) diff -= totalSlides;
    if (diff < -totalSlides / 2) diff += totalSlides;
    return diff;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    if (Math.abs(delta) > 44) {
      if (delta > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  const journeyProgressPct = Math.round(((activeIndex + 1) / totalSlides) * 100);

  return (
    <section
      className="hero-fs-stage"
      data-js="ready"
      aria-label="Miss Kuddy Global Resources Enterprises Ltd Overview"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="hero-fs-3d-viewport">
        {JOURNEY_SLIDES.map((slide, idx) => {
          const offset = getRelativeOffset(idx);
          const isCenter = offset === 0;
          const posClass =
            offset === 0
              ? "fs-slide-center"
              : offset === -1
              ? "fs-slide-prev"
              : offset === 1
              ? "fs-slide-next"
              : offset === -2
              ? "fs-slide-far-prev"
              : offset === 2
              ? "fs-slide-far-next"
              : "fs-slide-hidden";

          return (
            <article
              key={slide.id}
              id={`fs-journey-slide-${slide.id}`}
              role="tabpanel"
              aria-hidden={!isCenter}
              className={`hero-fs-slide ${posClass}`}
              onClick={() => {
                if (!isCenter) goToSlide(idx);
              }}
            >
              <img
                src={slide.image}
                alt={slide.alt}
                width={1920}
                height={1080}
                fetchPriority={idx === 0 ? "high" : "auto"}
                loading={idx === 0 ? "eager" : "lazy"}
                decoding="async"
                className="hero-fs-bg-img"
              />
              <div className="hero-fs-backdrop-scrim" aria-hidden="true" />

              <div className="hero-fs-content-shell">
                <div className="hero-fs-topbar">
                  <div className="hero-fs-badges">
                    <span className="hero-fs-chip-primary mono">{slide.stageTag}</span>
                    <span className="hero-fs-chip-outline mono">
                      {slide.deliverableBadge}
                    </span>
                  </div>

                  <div className="hero-fs-telemetry-pill meta-sep-list">
                    <span className="mono">{slide.facility}</span>
                    <span>{slide.leadRole}</span>
                    <strong className="mono">{slide.telemetryMetric}</strong>
                  </div>
                </div>

                <div className="hero-fs-main-grid">
                  <div className="hero-fs-copy-block">
                    {idx === 0 ? (
                      <h1 className="hero-fs-title">
                        {slide.titleMain}
                        <br />
                        {slide.titleAccent}
                      </h1>
                    ) : (
                      <h2 className="hero-fs-title">
                        {slide.titleMain}
                        <br />
                        {slide.titleAccent}
                      </h2>
                    )}
                    <p className="hero-fs-description">{slide.description}</p>

                    <div className="hero-fs-actions">
                      <Link
                        href={slide.ctaHref}
                        className="button hero-fs-btn-gold"
                        tabIndex={isCenter ? 0 : -1}
                      >
                        {slide.ctaLabel}
                      </Link>
                      {activeIndex < totalSlides - 1 ? (
                        <button
                          type="button"
                          className="button hero-fs-btn-glass"
                          tabIndex={isCenter ? 0 : -1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNext();
                          }}
                        >
                          Next
                        </button>
                      ) : (
                        <a
                          href="#about"
                          className="button hero-fs-btn-glass"
                          tabIndex={isCenter ? 0 : -1}
                        >
                          Overview
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="hero-fs-next-card-wrap">
                    <div
                      className="hero-fs-next-preview-card"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNext();
                      }}
                      role="button"
                      tabIndex={isCenter ? 0 : -1}
                      aria-label={`Preview next: ${
                        JOURNEY_SLIDES[(idx + 1) % totalSlides].shortLabel
                      }`}
                    >
                      <div className="hero-fs-next-card-head mono">
                        <span>Up next</span>
                        <span>{JOURNEY_SLIDES[(idx + 1) % totalSlides].stageTag}</span>
                      </div>
                      <div className="hero-fs-next-card-media">
                        <img
                          src={JOURNEY_SLIDES[(idx + 1) % totalSlides].image}
                          alt=""
                          width={420}
                          height={260}
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <div className="hero-fs-next-card-meta">
                        <strong>
                          {JOURNEY_SLIDES[(idx + 1) % totalSlides].shortLabel}
                        </strong>
                        <span>
                          {JOURNEY_SLIDES[(idx + 1) % totalSlides].telemetryMetric}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="hero-fs-bottom-dock">
        <div className="hero-fs-progress-track" aria-hidden="true">
          <div
            className="hero-fs-progress-fill"
            style={{ transform: `scaleX(${journeyProgressPct / 100})` }}
          />
        </div>

        <div className="hero-fs-dock-inner">
          <div
            ref={filmstripRef}
            className="hero-fs-steps-scroller"
            role="tablist"
            aria-label="Atelier highlights"
          >
            {JOURNEY_SLIDES.map((slide, idx) => {
              const active = idx === activeIndex;
              const passed = idx < activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`fs-journey-slide-${slide.id}`}
                  className={`hero-fs-step-card ${active ? "is-active" : ""} ${
                    passed ? "is-passed" : ""
                  }`}
                  onClick={() => goToSlide(idx)}
                >
                  <img
                    src={slide.image}
                    alt=""
                    width={96}
                    height={64}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="hero-fs-step-card-text">
                    <strong>{slide.shortLabel}</strong>
                    <span className="mono">{slide.telemetryMetric}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hero-fs-dock-controls">
            <div className="hero-fs-nav-group">
              <button
                type="button"
                className="hero-fs-ctrl-btn"
                onClick={handlePrev}
                aria-label="Previous slide"
              >
                Prev
              </button>
              <button
                type="button"
                className="hero-fs-ctrl-btn"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? "Resume autoplay" : "Pause autoplay"}
              >
                <UiIcon name={isPaused ? "play" : "pause"} size={14} />
              </button>
              <button
                type="button"
                className="hero-fs-ctrl-btn"
                onClick={handleNext}
                aria-label="Next slide"
              >
                Next
              </button>
            </div>

            <a href="#about" className="hero-fs-flow-conduit">
              <span className="mono">Explore Atelier</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
