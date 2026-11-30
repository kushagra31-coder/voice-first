"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HaanMark } from "./HaanMark";
import { CountUp } from "./CountUp";
import { PhoneSequence } from "./PhoneSequence";
import {
  AUTOPLAY_DELAY_MS,
  AUTOPLAY_DURATION_MS,
  autoplayY,
  shouldAutoplay,
} from "@/features/story/autoplay";
import "./story.css";

gsap.registerPlugin(ScrollTrigger);

const QUOTE = "Arrange two units of O negative by morning.".split(" ");
const AUTOPLAY_EVENTS = ["wheel", "touchstart", "touchmove", "pointerdown", "keydown"] as const;

function Strike({ children }: { children: string }) {
  return (
    <span className="st-strike">
      {children}
      <i className="st-line" />
    </span>
  );
}

export function StoryApp() {
  const rootRef = useRef<HTMLElement>(null);
  const reducedRaw = useReducedMotion();
  const reduced = reducedRaw === true;

  // Page-level setup: hide scrollbars, and run the autoplay scroll when asked.
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("st-page");
    if (!shouldAutoplay(window.location.search)) {
      return () => html.classList.remove("st-page");
    }

    let raf = 0;
    let startTime = 0;
    let startY = 0;
    let done = false;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    const stop = () => {
      done = true;
      cancelAnimationFrame(raf);
      AUTOPLAY_EVENTS.forEach((e) => window.removeEventListener(e, stop));
    };
    const tick = (now: number) => {
      if (done) return;
      if (!startTime) {
        startTime = now;
        startY = window.scrollY;
      }
      const maxY = Math.max(0, html.scrollHeight - window.innerHeight);
      const y = autoplayY(startY, maxY, now - startTime, AUTOPLAY_DURATION_MS);
      window.scrollTo(0, y);
      if (y >= maxY) {
        stop();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    AUTOPLAY_EVENTS.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    const delay = window.setTimeout(() => {
      if (!done) raf = requestAnimationFrame(tick);
    }, AUTOPLAY_DELAY_MS);

    return () => {
      window.clearTimeout(delay);
      stop();
      html.classList.remove("st-page");
    };
  }, []);

  // Scroll and entrance animations. Skipped with reduced motion (content is visible by default in CSS).
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || reduced) return;
    const ctx = gsap.context(() => {
      // Hero: bars assemble one by one, then the title rises in.
      gsap
        .timeline({ defaults: { ease: "power3.out" } })
        .from(".st-hero .st-bar", {
          opacity: 0,
          scale: 0.2,
          transformOrigin: "50% 50%",
          duration: 0.7,
          stagger: 0.14,
          ease: "back.out(1.6)",
        })
        .from(".st-hero-title", { opacity: 0, y: 30, duration: 0.9 }, "-=0.2")
        .from(".st-hero-sub, .st-foot", { opacity: 0, y: 14, duration: 0.7, stagger: 0.15 }, "-=0.5");

      // Quote: words come up one by one as you scroll.
      const words = gsap.utils.toArray<HTMLElement>(".st-w", root);
      gsap.fromTo(
        words,
        { opacity: 0.12, filter: "blur(6px)" },
        {
          opacity: 1,
          filter: "blur(0px)",
          stagger: 1,
          ease: "none",
          scrollTrigger: { trigger: ".st-quote", start: "top 75%", end: "bottom 45%", scrub: true },
        },
      );

      // Problem: strike through the three current options, then reveal the one sentence.
      gsap
        .timeline({
          scrollTrigger: { trigger: ".st-s4", start: "top 35%", end: "bottom 65%", scrub: true },
        })
        .fromTo(".st-s4 .st-line", { scaleX: 0 }, { scaleX: 1, stagger: 0.6, ease: "none", duration: 1 })
        .fromTo(".st-after", { opacity: 0, y: 24 }, { opacity: 1, y: 0, ease: "none", duration: 1 });

      // Generic reveal for list items and blocks.
      gsap.utils.toArray<HTMLElement>("[data-rv]", root).forEach((el) => {
        gsap.from(el, {
          opacity: 0,
          y: 24,
          duration: 0.9,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    void document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    return () => {
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, [reduced]);

  return (
    <main ref={rootRef} className="st-root">
      {/* 1. Hero */}
      <section className="st-sec st-dark st-hero">
        <div className="st-center">
          <HaanMark className="st-mark st-hero-mark" />
          <h1 className="st-hero-title">Haan</h1>
          <p className="st-hero-sub">Say it once. Donors are on their way.</p>
        </div>
        <p className="st-small st-foot">Team TriVox · India Runs on Voice · Healthcare</p>
      </section>

      {/* 2. The night */}
      <section className="st-sec st-dark">
        <p className="st-kicker">2:07 a.m. Outside a blood bank in Indore.</p>
        <blockquote className="st-quote">
          {QUOTE.map((w, i) => (
            <span key={i} className="st-w">
              {w}
              {i < QUOTE.length - 1 ? " " : ""}
            </span>
          ))}
        </blockquote>
      </section>

      {/* 3. Numbers */}
      <section className="st-sec st-paper">
        <div className="st-stats">
          <div className="st-stat" data-rv>
            <p className="st-big">
              <CountUp to={14.6} decimals={1} suffix=" M" reduced={reduced} />
            </p>
            <p className="st-label">units of blood India needs a year</p>
          </div>
          <div className="st-stat" data-rv>
            <p className="st-big">
              <CountUp to={2} prefix="~" suffix=" M" reduced={reduced} />
            </p>
            <p className="st-label">units short a year</p>
          </div>
          <div className="st-stat" data-rv>
            <p className="st-big">
              <CountUp to={26} suffix="%" reduced={reduced} />
            </p>
            <p className="st-label">of people live within 30 minutes of a blood bank</p>
          </div>
        </div>
      </section>

      {/* 4. Today vs Haan */}
      <section className="st-sec st-paper st-s4">
        <h2 className="st-h2">
          Today: <Strike>calls</Strike>, <Strike>WhatsApp forwards</Strike>, <Strike>English forms</Strike>.
        </h2>
        <p className="st-h2 st-red st-after">Haan: one sentence.</p>
      </section>

      {/* 5. Pinned phone */}
      <PhoneSequence reduced={reduced} />

      {/* 6. Privacy */}
      <section className="st-sec st-paper">
        <h2 className="st-h2" data-rv>Privacy by default</h2>
        <ul className="st-list">
          <li data-rv>Donor numbers stay hidden until the attendant verifies with OTP.</li>
          <li data-rv>No payment, ever.</li>
          <li data-rv>DPDP consent: explicit opt-in from every donor.</li>
        </ul>
      </section>

      {/* 7. Business */}
      <section className="st-sec st-dark">
        <h2 className="st-h2" data-rv>Free for families and donors. Paid by blood banks.</h2>
        <ul className="st-list st-prices">
          <li data-rv>₹4,999/month Starter</li>
          <li data-rv>₹12,999/month Pro</li>
          <li data-rv className="st-muted">+ CSR for government hospitals</li>
        </ul>
      </section>

      {/* 8. Team and CTA */}
      <section className="st-sec st-dark st-end">
        <HaanMark className="st-mark st-end-mark" />
        <p className="st-small st-muted" data-rv>Kushagra Singh Tomar · Adarsh Pathade · Mitushi Tawar</p>
        <p className="st-kicker" data-rv>Try it</p>
        <a className="st-cta" href="https://haan.adarzhpawar.workers.dev" data-rv>
          haan.adarzhpawar.workers.dev
        </a>
      </section>
    </main>
  );
}
