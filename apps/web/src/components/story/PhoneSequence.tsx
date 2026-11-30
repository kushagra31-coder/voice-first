"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  { src: "/story/03-listening.png", caption: "Speak in Hindi, Marathi, Gujarati or English" },
  { src: "/story/11-hindi-question.png", caption: "It asks only for what's missing" },
  { src: "/story/05-confirm.png", caption: "Reads it back as a ticket" },
  { src: "/story/06-confirm-picker.png", caption: "Tap any red word to fix it" },
  { src: "/story/07-dispatch-locked.png", caption: "Donors within 5 km alerted, details unlock with OTP" },
  { src: "/story/10-closed.png", caption: "Closes itself when donors are on the way" },
];

/** Screenshot frame: the same markup in pinned and static modes. */
function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="st-phone">
      <div className="st-screen">{children}</div>
    </div>
  );
}

/**
 * Pinned phone sequence. One phone frame crossfades through six app screens
 * while a caption crossfades beside it, driven by scroll (GSAP ScrollTrigger pin + scrub).
 * With reduced motion it renders the six steps as a plain static list.
 */
export function PhoneSequence({ reduced }: { reduced: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = sectionRef.current;
    if (!el || reduced) return;
    const ctx = gsap.context(() => {
      const shots = gsap.utils.toArray<HTMLElement>(".st-shot", el);
      const caps = gsap.utils.toArray<HTMLElement>(".st-cap", el);
      gsap.set(shots.slice(1), { opacity: 0 });
      gsap.set(caps.slice(1), { opacity: 0, y: 10 });

      const tl = gsap.timeline({
        defaults: { ease: "power1.inOut" },
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => "+=" + window.innerHeight * 5,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
      // Each step holds 0.4 units, then crossfades over 0.6 units (5 units total).
      for (let i = 1; i < shots.length; i++) {
        const at = i - 0.6;
        tl.to(shots[i - 1], { opacity: 0, duration: 0.6 }, at);
        tl.to(shots[i], { opacity: 1, duration: 0.6 }, at);
        tl.to(caps[i - 1], { opacity: 0, y: -10, duration: 0.6 }, at);
        tl.to(caps[i], { opacity: 1, y: 0, duration: 0.6 }, at);
      }
    }, el);
    return () => ctx.revert();
  }, [reduced]);

  if (reduced) {
    return (
      <section className="st-sec st-charcoal st-seq-static">
        {STEPS.map((s) => (
          <figure key={s.src} className="st-step">
            <Phone>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="st-shot" src={s.src} alt="" />
            </Phone>
            <figcaption className="st-cap-static">{s.caption}</figcaption>
          </figure>
        ))}
      </section>
    );
  }

  return (
    <section ref={sectionRef} className="st-sec st-charcoal st-seq">
      <div className="st-pin">
        <Phone>
          {STEPS.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={s.src}
              className="st-shot"
              src={s.src}
              alt=""
              loading={i < 2 ? "eager" : "lazy"}
            />
          ))}
        </Phone>
        <div className="st-caps" aria-live="polite">
          {STEPS.map((s) => (
            <p key={s.src} className="st-cap">
              {s.caption}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
