(() => {
  const root = document.documentElement;
  const splash = document.getElementById("splash");
  const navSvg = document.querySelector(".navbar .title .logo-svg");
  const reduce = root.classList.contains("no-intro");

  /* ---------- helpers ---------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- scroll reveal ---------- */
  function setupReveal() {
    const targets = [];
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      const type = el.dataset.reveal;
      if (type === "stagger") {
        // reveal each direct child one after another
        Array.from(el.children).forEach((child, i) => {
          child.classList.add("reveal");
          child.style.setProperty("--d", i * 0.13 + "s");
          targets.push(child);
        });
      } else if (type === "section") {
        // only the heading animates; the coloured section stays put
        const heading = el.querySelector("h1, h2");
        if (heading) {
          heading.classList.add("reveal");
          targets.push(heading);
        }
      } else {
        el.classList.add("reveal");
        if (["left", "right", "zoom", "rise"].includes(type)) el.dataset.variant = type;
        targets.push(el);
      }
    });

    if (!("IntersectionObserver" in window)) {
      targets.forEach((t) => t.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in-view");
          io.unobserve(e.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
    );
    targets.forEach((t) => io.observe(t));

    setupCountUp();
  }

  /* ---------- stats count-up (4.5, 30M, 2M+, 1K+) ---------- */
  function setupCountUp() {
    const nums = document.querySelectorAll(".stat-item h1");
    if (!nums.length || reduce || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          const el = e.target;
          const m = el.dataset.final.match(/^([\d.]+)(.*)$/);
          if (!m) return;
          const end = parseFloat(m[1]);
          const dec = (m[1].split(".")[1] || "").length;
          const suffix = m[2];
          const start = performance.now();
          const dur = 1400;
          const tick = (now) => {
            const t = clamp((now - start) / dur);
            el.textContent = (end * easeOut(t)).toFixed(dec) + suffix;
            if (t < 1) requestAnimationFrame(tick);
            else el.textContent = el.dataset.final;
          };
          requestAnimationFrame(tick);
        });
      },
      { threshold: 0.6 }
    );
    nums.forEach((n) => {
      n.dataset.final = n.textContent.trim();
      const m = n.dataset.final.match(/^([\d.]+)(.*)$/);
      if (m) n.textContent = (0).toFixed((m[1].split(".")[1] || "").length) + m[2];
      io.observe(n);
    });
  }

  /* ---------- intro ---------- */
  function runIntro() {
    if (!splash || !navSvg) return finish();

    // big copy of the navbar lockup inside the splash
    const svg = navSvg.cloneNode(true);
    splash.appendChild(svg);

    const ring = svg.querySelector(".ring");
    const pencil = svg.querySelector(".pencil");
    const letters = Array.from(svg.querySelectorAll(".ltr"));
    const letterBase = letters.map((el) => el.getAttribute("transform"));
    const LEN = ring.getTotalLength();
    ring.style.strokeDasharray = LEN;
    ring.style.strokeDashoffset = LEN;

    // viewBox is 320 wide; emblem centre is x = 50 → start with the emblem centred
    const VB_W = 320;
    const centreShift = () => ((VB_W / 2 - 50) / VB_W) * svg.getBoundingClientRect().width;

    let baseShift = centreShift();
    const place = (dx, dy, s) => (svg.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`);
    // the svg sits centred by flex; we only add a shift
    place(baseShift, 0, 1);

    // timeline (ms)
    const T = {
      pencilIn: [0, 450],
      draw: [350, 1950],
      settle: [1950, 2650],
      word: [2650, 3550],
      slide: [2650, 3350],
      hold: 3950,
      fly: [3950, 4850],
    };
    const seg = (now, [a, b]) => clamp((now - a) / (b - a));

    // pencil geometry helpers (local origin = tip, body toward -y)
    const startPt = ring.getPointAtLength(0);
    const endPt = ring.getPointAtLength(LEN);
    const pose = (pt, rot, scale = 1) =>
      pencil.setAttribute("transform", `translate(${pt.x} ${pt.y}) rotate(${rot}) scale(${scale})`);
    const tangentDeg = (l) => {
      const a = ring.getPointAtLength(Math.max(0, l - 0.5));
      const b = ring.getPointAtLength(Math.min(LEN, l + 0.5));
      return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    };
    const TILT = 35;
    const rotAt = (l) => tangentDeg(l) - 90 + TILT;
    const rot0 = rotAt(0);
    const rotEnd = rotAt(LEN);

    pencil.style.opacity = 0;
    pose(startPt, rot0, 0.4);

    // fly-to-nav target is measured when needed (nav may have reflowed)
    let flyFrom = null, flyTo = null;
    function measureFly() {
      place(0, 0, 1);
      const a = svg.getBoundingClientRect();
      const b = navSvg.getBoundingClientRect();
      flyFrom = { x: a.left, y: a.top, w: a.width };
      flyTo = { x: b.left, y: b.top, w: b.width };
      place(0, 0, 1);
    }

    let t0 = null, done = false, landed = false;
    const skip = () => { if (!done) { done = true; finish(); } };
    splash.addEventListener("click", skip);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") skip(); });

    function frame(now) {
      if (done) return;
      if (t0 === null) t0 = now;
      const t = now - t0;

      // 1. pencil appears
      const pIn = seg(t, T.pencilIn);
      pencil.style.opacity = easeOut(pIn);

      // 2. pencil draws the ring
      const d = easeInOut(seg(t, T.draw));
      if (t < T.settle[0]) {
        const l = d * LEN;
        ring.style.strokeDashoffset = LEN - l;
        const pt = ring.getPointAtLength(l);
        const sc = lerp(0.4, 1, easeOutBack(pIn));
        // wobble while writing
        const wob = Math.sin(t / 90) * 2.5 * (1 - Math.abs(d * 2 - 1) * 0.2);
        pose(pt, rotAt(l) + wob, sc);
      }

      // 3. pencil settles upright into the ring
      if (t >= T.settle[0]) {
        ring.style.strokeDashoffset = 0;
        const s = easeOut(seg(t, T.settle));
        const target = { x: 50, y: 100 };
        const pt = { x: lerp(endPt.x, target.x, s), y: lerp(endPt.y, target.y, s) };
        pose(pt, lerp(rotEnd, 0, s), 1);
      }

      // 4. wordmark letters + emblem slides left
      if (t >= T.word[0]) {
        const stag = 110;
        letters.forEach((el, i) => {
          const p = easeOut(clamp((t - T.word[0] - i * stag) / 520));
          el.style.opacity = p;
          el.setAttribute("transform", `${letterBase[i]} translate(${(1 - p) * -26} 0)`);
        });
        const sl = easeInOut(seg(t, T.slide));
        place(baseShift * (1 - sl), 0, 1);
      }

      // 5. fly into the navbar
      if (t >= T.fly[0]) {
        if (!flyFrom) measureFly();
        const f = easeInOut(seg(t, T.fly));
        const s = lerp(1, flyTo.w / flyFrom.w, f);
        const dx = lerp(0, flyTo.x - flyFrom.x, f);
        const dy = lerp(0, flyTo.y - flyFrom.y, f);
        place(dx, dy, s);
        // the logo has arrived → reveal navbar + hero underneath
        if (f > 0.82 && !landed) {
          landed = true;
          root.classList.add("logo-landed");
        }
        splash.style.background = `rgba(255, 199, 93, ${1 - clamp((f - 0.55) / 0.45)})`;
        if (f >= 1) {
          done = true;
          return finish();
        }
      }
      requestAnimationFrame(frame);
    }

    window.addEventListener("resize", () => {
      if (!done && t0 !== null && performance.now() - t0 < T.fly[0]) {
        baseShift = centreShift();
      }
    });

    // wait for the DOM to be laid out so measurements are right
    requestAnimationFrame(() => requestAnimationFrame(frame));
  }

  function finish() {
    root.classList.add("logo-landed", "intro-done");
    if (splash) splash.remove();
    document.body.style.overflow = "";
  }

  /* ---------- go ---------- */
  setupReveal();
  if (reduce) {
    root.classList.add("logo-landed", "intro-done");
  } else {
    document.body.style.overflow = "hidden"; // no scrolling during the intro
    window.scrollTo(0, 0);
    runIntro();
  }
})();
