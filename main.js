// Rishipeetam: the walk to the lamp. Plain JavaScript; the 3D corridor is added once the page is showing.
(() => {
  const root = document.documentElement;

  // ---- Language switch ----
  const langBtn = document.querySelector(".lang:not(.sound)");
  const titles = { te: document.title, en: "Rishipeetam | What does scripture say about your question?" };
  const setLang = (l) => { root.dataset.lang = l; root.lang = l; document.title = titles[l]; };
  try { if (localStorage.getItem("lang") === "en") setLang("en"); } catch {}
  langBtn.hidden = false;
  langBtn.addEventListener("click", () => {
    const l = root.dataset.lang === "te" ? "en" : "te";
    setLang(l);
    try { localStorage.setItem("lang", l); } catch {}
  });

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => root.classList.toggle("walking", !still.matches);
  applyMotion();

  // ---- The temple corridor (canvas, drawn in perspective) ----
  const walk = document.querySelector(".walk");
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const lamp = new Image();
  lamp.src = "img/lamp.svg";
  // Phones and upright tablets: words above, lamp below. Keep in step with style.css.
  const stacked = matchMedia("(max-width:760px),(max-aspect-ratio:1/1)");
  const GATES = 9, GAP = 1.5, LAMP_Z = GATES * GAP + 1.6;
  let W = 0, H = 0, cam = 0, visible = true, queued = false, deep = null, shade = null, sound = null, soundOn = false;

  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (deep) deep.resize(W, H, stacked.matches);
    ask();
  };
  const progress = () => {
    if (still.matches) return 0;
    const r = walk.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  // A cusped temple doorway centred on x, with its floor at y.
  const door = (x, y, s, grow) => {
    const w = (0.62 + grow) * s, top = y - (1.95 + grow) * s, sh = y - (1.18 + grow * .6) * s;
    ctx.moveTo(x - w, y);
    ctx.lineTo(x - w, sh);
    ctx.quadraticCurveTo(x - w, sh - .3 * s, x - w * .66, sh - .34 * s);
    ctx.quadraticCurveTo(x - w * .6, sh - .6 * s, x - w * .28, sh - .58 * s);
    ctx.quadraticCurveTo(x - w * .1, top + .1 * s, x, top);
    ctx.quadraticCurveTo(x + w * .1, top + .1 * s, x + w * .28, sh - .58 * s);
    ctx.quadraticCurveTo(x + w * .6, sh - .6 * s, x + w * .66, sh - .34 * s);
    ctx.quadraticCurveTo(x + w, sh - .3 * s, x + w, sh);
    ctx.lineTo(x + w, y);
    ctx.closePath();
  };
  const glow = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,190,90,${a})`);
    g.addColorStop(.35, `rgba(255,130,35,${a * .4})`);
    g.addColorStop(1, "rgba(255,110,20,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const diya = (x, y, s, on, f) => {
    if (on > 0) glow(x, y - .06 * s, .5 * s * (1 + f * .05), .6 * on);
    ctx.fillStyle = on > 0 ? "#a5561c" : "#7a3d1c";
    ctx.beginPath(); ctx.ellipse(x, y, .075 * s, .045 * s, 0, 0, Math.PI); ctx.fill();
    if (on > 0) {
      const h = .13 * s * on * (1 + f * .08);
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath(); ctx.moveTo(x, y - h);
      ctx.quadraticCurveTo(x + .045 * s, y - .03 * s, x, y);
      ctx.quadraticCurveTo(x - .045 * s, y - .03 * s, x, y - h);
      ctx.fill();
    }
  };

  const draw = (t) => {
    queued = false;
    const p = progress(), narrow = stacked.matches;
    // Reach the lamp at 82%, hold it bright, then fade from 92%.
    cam = Math.min(1, p / .82) * (LAMP_Z - 2.3);
    // The vanishing point starts beside the text, then moves to the centre.
    const c = Math.min(1, p * 5), ease = c * c * (3 - 2 * c);
    const vx = W * ((narrow ? .5 : .72) + (narrow ? 0 : -.22) * ease);
    const vy = H * ((narrow ? .79 : .56) + (narrow ? -.23 : 0) * ease);
    const F = (narrow ? Math.max(W * .95, H * .4) : Math.min(H, W * .62)) * 1.05;
    const flick = still.matches ? 0 : Math.sin(t / 130) * .5 + Math.sin(t / 47) * .3;

    const fade = Math.max(0, 1 - p * 10.5), out = Math.max(0, (p - .95) / .05);
    hero.style.opacity = fade;
    hero.style.transform = fade < 1 ? `translateY(${-(1 - fade) * 40}px)` : "";
    hero.style.visibility = fade === 0 ? "hidden" : "";
    if (deep && deep.lost) end3d();
    if (deep) {
      deep.render(p, t, ease);
      if (soundOn && sound) sound.update(deep.now);
      shade.style.opacity = fade; deep.canvas.style.opacity = 1 - out;
      if (visible) ask();
      return;
    }

    ctx.fillStyle = "#120408"; ctx.fillRect(0, 0, W, H);
    const ls = F / (LAMP_Z - cam), floor = (s) => vy + .62 * s;
    glow(vx, vy - .25 * ls, ls * 4.2 + F * .35, .7);

    // Lamp
    const lh = 1.3 * ls, ly = floor(ls);
    if (lamp.complete && lamp.naturalWidth) ctx.drawImage(lamp, vx - lh * .375, ly - lh, lh * .75, lh);
    glow(vx, ly - lh * .76, ls * (1 + flick * .06), .3);

    // Gates, far to near
    for (let i = GATES - 1; i >= 0; i--) {
      const z = i * GAP + 1.15 - cam;
      if (z < .16) continue;
      const s = F / z, y = floor(s);
      const near = Math.min(1, z / (GATES * GAP)), lit = Math.pow(near, .8);
      const stone = mix([30, 9, 13], [150, 66, 26], lit);
      ctx.globalAlpha = Math.min(1, (z - .16) / .5);
      ctx.beginPath(); ctx.rect(-5, -5, W + 10, H + 10); door(vx, y, s, 0);
      ctx.fillStyle = `rgb(${stone})`; ctx.fill("evenodd");
      // Floor slab in front of the gate, catching the light
      const g = ctx.createLinearGradient(0, y, 0, y + .5 * s);
      g.addColorStop(0, `rgba(255,150,60,${.16 + .2 * lit})`); g.addColorStop(1, "rgba(20,5,8,.65)");
      ctx.fillStyle = g; ctx.fillRect(0, y, W, H - y);
      // Carved bands
      [[.035, .022, .95], [.1, .01, .5], [.17, .03, .38], [.27, .008, .32]].forEach(([o, w, a]) => {
        ctx.beginPath(); door(vx, y, s, o);
        ctx.lineWidth = Math.max(.6, w * s);
        ctx.strokeStyle = `rgba(${mix([196, 104, 40], [255, 190, 100], lit)},${a * (.45 + .55 * lit)})`;
        ctx.stroke();
      });
      // Beads along each pillar
      if (s > 60) {
        ctx.fillStyle = `rgba(${mix([170, 88, 36], [255, 190, 100], lit)},.5)`;
        for (let k = 0; k < 9; k++) for (const side of [-1, 1]) {
          ctx.beginPath(); ctx.arc(vx + side * .83 * s, y - (.14 + k * .13) * s, .02 * s, 0, 7); ctx.fill();
        }
      }
      // Lamps at the foot of each gate, lit as the visitor comes closer
      const on = still.matches ? 1 : Math.min(1, Math.max(0, (4.4 - z) / .9));
      for (const side of [-1, 1]) diya(vx + side * .5 * s, y - .005 * s, s, on, flick * side);
      ctx.globalAlpha = 1;
    }

    // A quiet shade behind the words, gone once the walk begins
    const sh = narrow ? ctx.createLinearGradient(0, 0, 0, H * .74) : ctx.createLinearGradient(0, 0, W * .64, 0);
    sh.addColorStop(0, `rgba(18,4,8,${.95 * fade})`); sh.addColorStop(.7, `rgba(18,4,8,${.82 * fade})`); sh.addColorStop(1, "rgba(18,4,8,0)");
    ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
    if (out) { ctx.fillStyle = `rgba(22,6,10,${out})`; ctx.fillRect(0, 0, W, H); }
    if (visible && !still.matches) ask();
  };
  function ask() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; hush(); if (visible) ask(); }).observe(walk);
  addEventListener("resize", resize);
  still.addEventListener("change", () => { applyMotion(); if (still.matches) end3d(); else begin3d(); resize(); });
  lamp.onload = ask;
  resize();

  // ---- Sound of the cave: silent until the visitor asks for it ----
  const soundBtn = document.querySelector(".sound");
  function hush() { if (sound) soundOn && visible && !document.hidden ? sound.on() : sound.off(); }
  soundBtn.addEventListener("click", async () => {
    soundOn = !soundOn; soundBtn.setAttribute("aria-pressed", soundOn);
    try {
      if (!window.makeCaveSound) await script("cave-sound.js");
      sound = sound || makeCaveSound(); hush();
    } catch { soundOn = false; soundBtn.hidden = true; }
  });
  document.addEventListener("visibilitychange", hush);

  // ---- The 3D cave ----
  // Loaded last. With reduced motion, data saver, or no working 3D, the drawn corridor above simply stays.
  let loading = false;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  function end3d() {
    if (!deep) return;
    soundOn = false; soundBtn.setAttribute("aria-pressed", false); soundBtn.hidden = true; hush();
    deep.stop(); deep.canvas.remove(); shade.remove(); deep = null; root.classList.remove("deep"); ask();
  }
  async function begin3d() {
    if (deep || loading || still.matches || navigator.connection?.saveData || !window.WebGL2RenderingContext) return;
    loading = true;
    const c = document.createElement("canvas"); c.className = "deep-view"; c.setAttribute("aria-hidden", "true");
    try {
      const phone = matchMedia("(max-width:1024px),(pointer:coarse)").matches;
      if (!window.THREE) await script("vendor/three.min.js");
      if (!window.CAVE_TEX) await script("cave-textures.js");
      if (!window.FIRE) await script(phone ? "fire-s.js" : "fire.js");
      if (!window.makeCave) await script("cave3d.js");
      const view = await makeCave(c, phone);
      if (still.matches) { view.stop(); loading = false; return; }
      shade = document.createElement("div"); shade.className = "shade";
      canvas.after(c, shade);
      view.canvas = c; view.resize(W, H, stacked.matches); deep = view;
      view.carve(async (k) => { if (!window.CARVINGS || !CARVINGS[k]) await script(`carvings/${k + 1}${phone ? "s" : ""}.js`); return CARVINGS[k]; }); // the seven carvings arrive one by one, ahead of the visitor
      root.classList.add("deep"); soundBtn.hidden = !(window.AudioContext || window.webkitAudioContext); ask();
    } catch (e) { c.remove(); deep = null; console.info("3D corridor not available; using the drawn one.", e && e.message); }
    loading = false;
  }
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) addEventListener("pointermove", (e) => { if (deep) deep.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
  if (document.readyState === "complete") begin3d(); else addEventListener("load", begin3d);

  // ---- Questions light up; palm leaves open ----
  const lit = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("lit", e.isIntersecting)), { rootMargin: "-36% 0px -44% 0px" });
  document.querySelectorAll(".questions li").forEach((li) => lit.observe(li));
  const leaves = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.remove("shut"); leaves.unobserve(e.target); }
  }), { rootMargin: "0px 0px -15% 0px" });
  document.querySelectorAll(".leaf").forEach((l) => {
    if (l.getBoundingClientRect().top > innerHeight) l.classList.add("shut");
    leaves.observe(l);
  });
})();
