// Daydream Desktop. Content is fully readable without this file; it adds the clock, focus mode,
// drifting clouds, and drag/throw (GSAP Draggable + Inertia) with a home tether and a speed wake.
(function () {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // copy email: for recruiters whose browser has no mail app behind mailto
  const copy = $(".btn-copy");
  if (copy && navigator.clipboard) {
    const label = $("span", copy);
    let timer = 0;
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(copy.dataset.copy);
        label.textContent = "Copied";
        copy.classList.add("is-done");
      } catch {
        label.textContent = copy.dataset.copy; // could not reach the clipboard: show the address to copy by hand
      }
      clearTimeout(timer);
      timer = setTimeout(() => { label.textContent = "Copy email"; copy.classList.remove("is-done"); }, 2400);
    });
  }

  // taskbar clock
  const time = $(".tb-pause time");
  const tick = () => {
    const d = new Date();
    time.textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    time.dateTime = d.toISOString();
  };
  tick(); setInterval(tick, 30000);

  // focus mode: one window above a scrim, everything else dimmed (works without GSAP)
  const scrim = $(".scrim"), desk = $(".desk");
  let focused = null, onFocusChange = () => {};
  const btnOf = (w) => $(".max", w);
  function unfocus(returnFocus = true) {
    if (!focused) return;
    const w = focused;
    w.classList.remove("is-focused");
    btnOf(w).setAttribute("aria-pressed", "false");
    focused = null; scrim.hidden = true; desk.classList.remove("has-focus");
    if (returnFocus) btnOf(w).focus();
    onFocusChange();
  }
  function focusWin(w) {
    unfocus(false);
    focused = w; w.classList.add("is-focused"); scrim.hidden = false; desk.classList.add("has-focus");
    btnOf(w).setAttribute("aria-pressed", "true");
    w.tabIndex = -1; w.focus({ preventScroll: true });
    onFocusChange();
  }
  $$(".taskbar a[href^='#']").forEach((a) => a.addEventListener("click", () => unfocus(false)));
  $$(".max").forEach((b) => {
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => { const w = b.closest(".win"); focused === w ? unfocus() : focusWin(w); });
  });
  scrim.addEventListener("click", unfocus);
  addEventListener("keydown", (e) => { if (e.key === "Escape") unfocus(); });

  if (!window.gsap || !window.Draggable || !window.InertiaPlugin) return;
  gsap.registerPlugin(Draggable, InertiaPlugin);

  let z = 10;
  const front = (el) => { el.style.zIndex = ++z; };

  // ---- wake: fading marks along a dragged or thrown path; their spacing shows the speed ----
  const cv = $(".wake"), ctx = cv.getContext("2d");
  let pts = [], raf = 0;
  function sizeCanvas() {
    const r = devicePixelRatio || 1;
    cv.width = innerWidth * r; cv.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  sizeCanvas(); addEventListener("resize", sizeCanvas);
  function draw(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    pts = pts.filter((p) => now - p.t < 560);
    for (const p of pts) {
      const a = 1 - (now - p.t) / 560;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 + 9 * a, 0, Math.PI * 2);
      ctx.globalAlpha = a * 0.7; ctx.fillStyle = "#fff"; ctx.fill();
      ctx.globalAlpha = a * 0.45; ctx.lineWidth = 2; ctx.strokeStyle = "#1B2240"; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    raf = pts.length ? requestAnimationFrame(draw) : 0;
  }
  function mark(el) {
    if (reduce) return;
    const r = el.getBoundingClientRect();
    pts.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, t: performance.now() });
    if (!raf) raf = requestAnimationFrame(draw);
  }

  // ---- tether: dashed line from the home pin to whatever is away from home ----
  const teth = $(".tether"), line = $("line", teth), pin = $("circle", teth);
  let tethered = null;
  function tether(el, anchor = el) {
    const r = anchor.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hx = x - gsap.getProperty(el, "x"), hy = y - gsap.getProperty(el, "y");
    tethered = el; teth.classList.add("on");
    line.setAttribute("x1", hx); line.setAttribute("y1", hy); line.setAttribute("x2", x); line.setAttribute("y2", y);
    pin.setAttribute("cx", hx); pin.setAttribute("cy", hy);
  }

  // ---- one drag behaviour for windows, chips and clouds ----
  function grabbable(el, { trigger = el, anchor = el, home = true, bob = null, onPress, link = false } = {}) {
    let back = null, moved = false;
    if (link) {
      el.draggable = false;
      el.addEventListener("click", (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
    }
    const settle = () => { if (tethered === el) teth.classList.remove("on"); bob && !paused && !focused && bob.resume(); };
    const goHome = () => {
      if (!home) return;
      if (!gsap.getProperty(el, "x") && !gsap.getProperty(el, "y")) return settle(); // a click, not a drag
      back = gsap.to(el, {
        x: 0, y: 0, delay: reduce ? 0 : 0.35, duration: reduce ? 0.3 : 1.4,
        ease: reduce ? "power2.out" : "elastic.out(1, 0.55)",
        onUpdate: () => tether(el, anchor),
        onComplete: settle,
      });
    };
    Draggable.create(el, {
      trigger, type: "x,y", inertia: !reduce, zIndexBoost: false, dragClickables: link,
      onPress() { moved = false; back && back.kill(); bob && bob.pause(); onPress && onPress(); },
      onDragStart() { moved = true; },
      onDrag() { home && tether(el, anchor); mark(el); },
      onThrowUpdate() { home && tether(el, anchor); mark(el); },
      onRelease() { if (!this.isThrowing) goHome(); },
      onThrowComplete: goHome,
    });
  }

  // windows: bob gently, drag by the title bar, float home
  const wins = $$(".win");
  const bobs = new Map();
  wins.forEach((w, i) => {
    const inner = $(".win-in", w);
    const bob = gsap.to(inner, {
      y: -9, duration: gsap.utils.random(2.6, 3.8), ease: "sine.inOut", yoyo: true, repeat: -1, delay: 1 + i * 0.3, paused: reduce,
    });
    bobs.set(w, bob);
    grabbable(w, { trigger: $(".bar", w), anchor: $(".bar", w), bob, onPress: () => front(w) });
  });

  // desktop icons: bob, and on a mouse they can be dragged; a plain click opens them
  const fine = matchMedia("(pointer: fine)").matches;
  const iconBobs = $$(".icon").map((ic, i) => {
    const bob = gsap.to($("svg", ic), { y: -7, duration: gsap.utils.random(2.2, 3.2), ease: "sine.inOut", yoyo: true, repeat: -1, delay: i * 0.45, paused: reduce });
    if (fine) grabbable(ic, { link: true, bob, onPress: () => front(ic) });
    return bob;
  });

  // stack chips are magnets: throw one, it comes back to its slot
  if (fine) $$(".chips li").forEach((c) => {
    const w = c.closest(".win");
    grabbable(c, { onPress: () => { front(w); c.style.zIndex = 2; } });
  });

  // clouds: drift across the sky forever; thrown clouds stay where they land and keep drifting
  const sky = $(".clouds");
  const specs = [[8, 210, 62], [22, 140, 80], [38, 260, 48], [55, 170, 70], [70, 230, 56], [14, 120, 90], [47, 150, 75]];
  const drifts = specs.map(([top, w, sec], i) => {
    const c = document.createElement("div");
    c.className = "cloud"; c.style.top = top + "%"; c.style.width = w + "px";
    c.innerHTML = '<span class="cloud-in"><svg viewBox="0 0 200 90"><use href="#cl"/></svg></span>';
    sky.appendChild(c);
    grabbable($(".cloud-in", c), { home: false });
    const tw = gsap.fromTo(c, { x: () => -w }, {
      x: () => innerWidth + 40, duration: sec, ease: "none", repeat: -1, invalidateOnRefresh: true,
    });
    tw.progress((i * 0.37) % 1);
    return tw;
  });
  addEventListener("resize", () => drifts.forEach((t) => { const p = t.progress(); t.invalidate().progress(p); }));

  // taskbar tabs: jump to the window and nudge it so the eye finds it
  // minimize: the window shrinks into its taskbar tab; the tab (dashed) brings it back
  const tabFor = (w) => $(`.tb-tabs a[href="#${w.id}"]`);
  const minimized = new Set();
  function minimize(w) {
    const tab = tabFor(w);
    if (!tab || minimized.has(w)) return;
    if (focused === w) unfocus(false);
    gsap.killTweensOf(w);
    if (tethered === w) teth.classList.remove("on");
    const r = w.getBoundingClientRect(), t = tab.getBoundingClientRect();
    minimized.add(w);
    gsap.to(w, {
      x: gsap.getProperty(w, "x") + t.left + t.width / 2 - (r.left + r.width / 2),
      y: gsap.getProperty(w, "y") + t.top + t.height / 2 - (r.top + r.height / 2),
      scale: 0.06, autoAlpha: 0, duration: reduce ? 0 : 0.55, ease: "power3.in",
    });
    tab.classList.add("is-min");
    tab.setAttribute("aria-label", `${tab.textContent}, minimized. Restore`);
    tab.focus();
  }
  function restore(w, refocus = true) {
    const tab = tabFor(w);
    minimized.delete(w);
    tab.classList.remove("is-min");
    tab.removeAttribute("aria-label");
    front(w);
    gsap.to(w, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: reduce ? 0 : 0.7, ease: "expo.out" });
    if (refocus) $(".min", w).focus({ preventScroll: true });
  }
  const wide = matchMedia("(min-width: 901px)");
  $$(".min").forEach((b) => {
    b.hidden = false;
    b.addEventListener("click", () => minimize(b.closest(".win")));
  });
  // the tabs hide on narrow screens, so nothing may stay minimized there
  wide.addEventListener("change", () => { if (!wide.matches) [...minimized].forEach((w) => restore(w, false)); });

  $$(".taskbar a[href^='#']").forEach((a) => a.addEventListener("click", (e) => {
    const w = $(a.getAttribute("href"));
    if (!w) return;
    if (minimized.has(w)) { e.preventDefault(); return restore(w); }
    front(w);
    if (!reduce) gsap.fromTo($(".win-in", w), { scale: 1 }, { scale: 1.035, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out", delay: 0.15 });
  }));

  // pause switch for the ambient motion (bobbing, drifting); dragging keeps working while paused
  const bobSet = new Set(bobs.values()), ambient = [...bobSet, ...iconBobs, ...drifts];
  const pauseBtn = $(".tb-pause");
  let paused = reduce;
  const applyMotion = () => {
    ambient.forEach((t) => (paused || (focused && bobSet.has(t)) ? t.pause() : t.resume()));
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.setAttribute("aria-label", paused ? "Play the sky animation" : "Pause the sky animation");
    root.classList.toggle("still", paused);
  };
  pauseBtn.addEventListener("click", () => { paused = !paused; applyMotion(); });
  onFocusChange = applyMotion; // nothing bobs behind a focused window
  applyMotion();

  // opening: the windows settle onto the desk one after another (they start visible; only position moves)
  if (!reduce) {
    gsap.from($$(".win-in"), { yPercent: 10, scale: 0.96, duration: 0.9, stagger: 0.08, ease: "expo.out", clearProps: "scale,yPercent" });
    gsap.from(".taskbar", { yPercent: 140, duration: 0.8, ease: "expo.out", delay: 0.25 });
  }
})();
