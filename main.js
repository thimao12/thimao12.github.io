// Motion for the live poster. Everything is visible without this file; it only adds the setting sequence,
// the bar-to-stage curtain, and the test-strip exposure.
(function () {
  const root = document.documentElement;
  const done = () => root.classList.add("ready");
  if (!window.gsap || !window.ScrollTrigger || !window.SplitText) return done();
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const hero = $(".hero");
  const program = $(".program");

  // zero-size inline blocks sit exactly on a line's baseline
  const probe = (el) => el.appendChild(Object.assign(document.createElement("i"), {
    ariaHidden: "true", style: "display:inline-block;width:0;height:0;vertical-align:baseline",
  }));
  const thiBase = probe($(".name .l2"));
  const lastBase = probe($(".program dl > div:last-child dd"));
  const wide = matchMedia("(min-width: 721px)");

  // Shared Baseline Rule: the program's last line sits on THI's baseline
  function placeProgram() {
    program.classList.toggle("beside", wide.matches);
    if (!wide.matches) return;
    hero.style.setProperty("--prog-top", "0px");
    const delta = thiBase.getBoundingClientRect().top - lastBase.getBoundingClientRect().top;
    hero.style.setProperty("--prog-top", delta + "px");
  }

  document.fonts.ready.then(() => {
    placeProgram();
    ScrollTrigger.addEventListener("refreshInit", placeProgram);
    wide.addEventListener("change", () => ScrollTrigger.refresh());

    const mm = gsap.matchMedia();
    mm.add({ motion: "(prefers-reduced-motion: no-preference)", narrow: "(max-width: 720px)" }, (ctx) => {
      const { motion, narrow } = ctx.conditions;
      if (!motion) return done();

      const name = SplitText.create(".name .w", { type: "chars", mask: "chars" });
      done();

      // 1. the sheet is set: rule drawn, letters rise out of their baselines, bar slides up, program set beside
      gsap.timeline({ defaults: { ease: "expo.out" } })
        .from(".hero-rule", { scaleX: 0, transformOrigin: "left", duration: 1.2 }, 0.05)
        .from(name.chars, { yPercent: 112, duration: 1.1, stagger: 0.065 }, 0.2)
        .from(".bar", { yPercent: 100, duration: 0.9 }, 0.45)
        .from(".bar-in > *", { autoAlpha: 0, y: 12, duration: 0.6, stagger: 0.1 }, 1.0)
        .from(".role", { autoAlpha: 0, x: -32, duration: 0.9 }, 0.95)
        .from(".program .rule", { scaleX: 0, transformOrigin: "left", duration: 0.9 }, 1.05)
        .from(".program dl > div", { autoAlpha: 0, x: -24, duration: 0.8, stagger: 0.09 }, 1.15);

      // 2. the bar becomes the stage: the sheet holds still while the black work section rises out of the bar
      //    over it, and the name parts as it is covered
      gsap.timeline({
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 0.6, pin: true, pinSpacing: false },
      })
        .to(".bar-in, .program, .nav, .hero-rule", { autoAlpha: 0, duration: 0.25, ease: "none" }, 0)
        .to(".name .l1 .w", { xPercent: -16, duration: 1, ease: "none" }, 0)
        .to(".name .l2 .w", { xPercent: narrow ? 40 : 34, duration: 1, ease: "none" }, 0);

      // 3. headings and project names are set as they arrive
      $$(".section-h").forEach((h) => {
        const s = SplitText.create(h, { type: "words", mask: "words" });
        gsap.from(s.words, { yPercent: 110, duration: 1, stagger: 0.08, ease: "expo.out",
          scrollTrigger: { trigger: h, start: "top 85%", once: true } });
      });
      $$(".split").forEach((el) => {
        const s = SplitText.create(el, { type: "chars", mask: "chars" });
        gsap.from(s.chars, { yPercent: 112, duration: 1, stagger: 0.035, ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 88%", once: true } });
      });
      gsap.from(".client li", { autoAlpha: 0, x: -24, duration: 0.7, stagger: 0.08, ease: "expo.out",
        scrollTrigger: { trigger: ".client ul", start: "top 85%", once: true } });

      // 4. the stack is exposed band by band, like a test strip under the enlarger
      gsap.timeline({ scrollTrigger: { trigger: ".strip", start: "top 85%", end: "center 55%", scrub: 0.5 } })
        .fromTo(".band",
          { clipPath: narrow ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 100% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 0.5, stagger: 0.18, ease: "power1.out" });
    });
  });
})();
