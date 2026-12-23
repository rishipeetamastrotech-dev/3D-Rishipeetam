// Rishipeetam: a walk through a cave to the lamp. Plain JavaScript; the 3D cave is added once the page is showing.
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
  const walk = document.querySelector(".walk"), hero = document.querySelector(".hero");
  const parts = [".questions", ".how", ".follow"].map((q) => document.querySelector(q)), offer = document.querySelector(".services"); // the services come first after the walk: for the camera, they and the questions are one room
  // Phones and upright tablets: words above, picture below. Keep in step with style.css.
  const stacked = matchMedia("(max-width:760px),(max-aspect-ratio:1/1)");
  const able = () => !still.matches && !navigator.connection?.saveData && !!window.WebGL2RenderingContext;
  let intro = 1, lastT = 0, warm = 0, born = 0, holdTill = 0; // the walk through the forest: 0 to 1, played by itself when the cave first appears
  const INTRO = matchMedia("(max-width:760px)").matches ? 10.5 : 12, smooth = (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
  let cave = null, shade = null, leaves = null, sound = null, soundOn = false, queued = false, moved = 0, skip = false, unveiled = false;
  // The services may show once the palm-leaf bundle has fully opened, or at once where there is no walk: the page gets the class "opened" and the event "rishipeetam:open"
  // A page of the site opened over the walk (services.js sends "rishipeetam:pause" when one opens and "rishipeetam:resume" when it closes): meanwhile the cave draws nothing and the page holds no scrolling
  let paused = false;
  document.addEventListener("rishipeetam:pause", () => { paused = true; });
  document.addEventListener("rishipeetam:resume", () => { if (!paused) return; paused = false; lastT = 0; ask(); });
  const reveal = () => { if (unveiled) return; unveiled = true; root.classList.add("opened"); document.dispatchEvent(new CustomEvent("rishipeetam:open")); };

  // Where there can be no walk, the cave's photograph fills one screen and the page goes straight on to the questions
  const setPath = (on) => {
    root.classList.toggle("walking", !still.matches);
    if (on === root.classList.contains("path")) return;
    const before = walk.offsetHeight, y = scrollY; root.classList.toggle("path", on);
    if (y > 0) scrollTo({ top: y >= before ? y + walk.offsetHeight - before : 0, behavior: "instant" });
  };
  setPath(able());

  // ---- Every frame ----
  const unit = (v) => Math.min(1, Math.max(0, v));
  const progress = () => { const r = walk.getBoundingClientRect(); return unit(-r.top / Math.max(1, r.height - innerHeight)); };
  // How far the visitor has come into each part below the walk, and how far through it
  const rooms = () => parts.flatMap((e, i) => { const r = e.getBoundingClientRect(), top = !i && offer && offer.offsetHeight ? Math.min(r.top, offer.getBoundingClientRect().top) : r.top, h = r.bottom - top; return [unit(1 - top / innerHeight), unit(-top / Math.max(1, h - innerHeight))]; }).slice(0, 5);
  const draw = (t) => {
    queued = false;
    if (paused) return;
    if (cave && cave.lost) endCave();
    if (!cave) return;
    const p = progress(), c = Math.min(1, p * 9), dt = Math.min(.1, (t - (lastT || t)) / 1000); lastT = t;
    if (intro < 1 && warm < 8 && t - (born || (born = t)) < 2500) warm = dt > 0 && dt < .04 ? warm + 1 : 0; // it sets out once the pictures have reached the graphics card and frames come evenly
    else if (intro < 1) intro = Math.min(1, intro + dt / INTRO); // nothing hurries it: the page holds still until the camera has reached the falls
    const fade = Math.max(0, 1 - p * 13) * (intro < 1 ? Math.max(1 - smooth(intro * INTRO / 1.6), smooth((intro - .74) / .24)) : 1); // the words of the loading page fade as the walk sets out, and return at the falls
    hero.style.opacity = shade.style.opacity = fade;
    hero.style.transform = fade < 1 ? `translateY(${-(1 - fade) * 40}px)` : "";
    hero.style.visibility = fade === 0 ? "hidden" : "";
    down.classList.toggle("away", intro < 1 || p > .004);
    if (!unveiled && cave.now && cave.now.opened >= .999) reveal();
    if (leaves && leaves.lost) endLeaves(); else if (leaves) leaves.draw(t);
    ask();
    const rest = cave.phone && p === 1 && t - moved > 500; // a phone being read, not scrolled, draws the cave half as often and stays cool
    if (rest && (skip = !skip)) return;
    cave.render(p, t, c * c * (3 - 2 * c), rooms(), rest, intro);
    if (soundOn && sound) sound.update(cave.now);
  };
  function ask() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  const resize = () => {
    if (cave) cave.resize(cave.canvas.clientWidth, cave.canvas.clientHeight, stacked.matches);
    if (leaves) leaves.resize();
  };
  addEventListener("resize", resize);
  // While the forest walk plays, and for a few seconds while it loads, the page holds still: the visitor's scrolling waits until the camera has reached the falls. The link that skips to the questions still works
  const holding = () => !paused && (cave ? intro < 1 : loading && performance.now() < holdTill);
  const hold = (e) => { if (holding() && e.cancelable) e.preventDefault(); };
  addEventListener("wheel", hold, { passive: false });
  addEventListener("touchmove", hold, { passive: false });
  addEventListener("keydown", (e) => { if (holding() && [" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) && !(e.key === " " && e.target.closest && e.target.closest("a,button,input,textarea,select"))) e.preventDefault(); });
  addEventListener("scroll", () => { moved = performance.now(); if (holding() && scrollY > 0) scrollTo({ top: 0, behavior: "instant" }); }, { passive: true });
  document.querySelector(".skip").addEventListener("click", () => { if (cave) intro = 1; holdTill = 0; });
  still.addEventListener("change", () => { if (still.matches) { endCave(); setPath(false); } else beginCave(); });
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) addEventListener("pointermove", (e) => { if (cave) cave.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });

  // ---- The button at the falls: it walks the visitor in, through the water and up to the first rishi. Any scroll, key or touch of his own takes over ----
  const down = document.querySelector(".down"); let stroll = 0;
  const waiting = () => root.classList.contains("path") && !cave; // the picture of the forest is showing and the walk has not begun
  const cue = () => { down.hidden = false; down.classList.toggle("away", waiting() || !!cave && intro < 1 || scrollY > innerHeight * .15); };
  addEventListener("scroll", () => { if (!cave) cue(); }, { passive: true });
  for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, () => { stroll = 0; }, { passive: true });
  down.addEventListener("click", () => {
    if (!cave) return parts[0].scrollIntoView({ behavior: still.matches ? "instant" : "smooth" });
    const [p, seconds] = cave.firstStop(), from = scrollY, way = walk.offsetTop + p * (walk.offsetHeight - innerHeight) - from, T = Math.max(1.5, seconds * 1.15) * 1000, mine = stroll = performance.now();
    const step = (t) => {
      if (stroll !== mine) return; const k = Math.min(1, Math.max(0, t - mine) / T), a = .14, e = k < a ? k * k / (2 * a) : k > 1 - a ? 1 - a - (1 - k) * (1 - k) / (2 * a) : k - a / 2; // sets out and comes to rest gently, and keeps an even pace between
      scrollTo({ top: from + way * e / (1 - a), behavior: "instant" }); if (k < 1) requestAnimationFrame(step); else stroll = 0;
    };
    requestAnimationFrame(step);
  });
  cue();

  // ---- Sound of the cave: silent until the visitor asks for it ----
  const soundBtn = document.querySelector(".sound");
  function hush() { if (sound) soundOn && cave && !document.hidden ? sound.on() : sound.off(); }
  soundBtn.addEventListener("click", async () => {
    soundOn = !soundOn; soundBtn.setAttribute("aria-pressed", soundOn);
    try {
      if (!window.makeCaveSound) await script("cave-sound.js");
      sound = sound || makeCaveSound(); hush();
    } catch { soundOn = false; soundBtn.hidden = true; }
  });
  document.addEventListener("visibilitychange", hush);
  new IntersectionObserver(([e]) => soundBtn.classList.toggle("adrift", !e.isIntersecting)).observe(document.querySelector(".top")); // wherever the visitor is, a sound that is on can be turned off

  // ---- The 3D cave ----
  // Loaded last. With reduced motion, data saver, or no working 3D, the photograph of the cave simply stays.
  let loading = false;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  function endCave() {
    if (!cave) return;
    soundOn = false; soundBtn.setAttribute("aria-pressed", false); soundBtn.hidden = true; endLeaves();
    cave.stop(); cave.canvas.remove(); shade.remove(); cave = null; root.classList.remove("deep"); hero.removeAttribute("style"); hush(); setPath(false); cue(); reveal();
  }
  function endLeaves() { if (leaves) { leaves.stop(); leaves = null; root.classList.remove("leaves"); } }
  async function beginCave() {
    if (cave || loading) return;
    if (!able()) { setPath(false); reveal(); return cue(); }
    loading = true; if (scrollY < 2 && !location.hash) holdTill = performance.now() + 8000; setPath(true); // only a visitor who starts at the top is held while it loads: a link into the page, or a reload further down, is left where it is
    const c = document.createElement("canvas"); c.className = "deep-view"; c.setAttribute("aria-hidden", "true");
    try {
      const phone = matchMedia("(max-width:1024px),(pointer:coarse)").matches;
      const kit = Promise.all([window.FOREST_KIT || script(phone ? "forest-kit-s.js" : "forest-kit.js"), window.makeForest || script("forest3d.js"), window.makeAnimals || script("animals3d.js").catch(() => {})]).catch(() => {}); // the forest comes alongside; without it the page opens at the falls
      if (!window.THREE) await script("vendor/three.min.js");
      if (!window.CAVE_TEX) await script("cave-textures.js");
      if (!window.FIRE) await script(phone ? "fire-s.js" : "fire.js");
      if (!window.makeShrine) await script("shrine3d.js");
      if (!window.makeLensWater) await script("lens-water.js").catch(() => {}); // water on the lens; without it the view stays dry
      if (!window.makeCave) await script("cave3d.js");
      await kit;
      const view = await makeCave(c, phone);
      if (still.matches) { view.stop(); loading = false; return; }
      shade = document.createElement("div"); shade.className = "shade"; hero.before(shade);
      document.body.prepend(c); // the cave stays behind the whole page, from the mouth to the last line
      view.canvas = c; view.phone = phone; cave = view; resize(); root.classList.add("deep"); if (view.forest && scrollY < innerHeight * .25) { intro = 0; lastT = warm = born = 0; scrollTo({ top: 0, behavior: "instant" }); }
      view.carve(async (k) => { if (!window.CARVINGS || !CARVINGS[k]) await script(`carvings/${k + 1}${phone ? "s" : ""}.js`); return CARVINGS[k]; }); // the seven carvings arrive one by one, ahead of the visitor
      view.enshrine(async () => { if (!window.SIDDHA) await script(`carvings/siddha${phone ? "-s" : ""}.js`); return SIDDHA; }, async () => { if (!window.BOOK_PICTURE) await script("book-picture.js"); return BOOK_PICTURE; }); // the Siddha at the end of the walk, and the picture on the book
      soundBtn.hidden = !(window.AudioContext || window.webkitAudioContext); ask();
      try { // the palm leaves have a small canvas of their own, so that they move exactly with the page
        if (!window.makeLeaves) await script("leaves3d.js");
        await document.fonts.ready;
        if (cave) {
          root.classList.add("leaves"); document.querySelectorAll(".leaf").forEach((l) => { l.classList.remove("shut"); opened.unobserve(l); });
          leaves = makeLeaves(parts[1], phone); new ResizeObserver(() => leaves && leaves.resize()).observe(parts[1]);
        }
      } catch (e) { root.classList.remove("leaves"); leaves = null; console.info("Palm leaves stay flat.", e && e.message); }
    } catch (e) { c.remove(); cave = null; setPath(false); cue(); reveal(); console.info("3D cave not available; its photograph stays.", e && e.message); }
    loading = false;
  }
  if (document.readyState === "complete") beginCave(); else addEventListener("load", beginCave);

  // ---- Questions light up; without 3D the palm leaves open flat ----
  const lit = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("lit", e.isIntersecting)), { rootMargin: "-36% 0px -44% 0px" });
  document.querySelectorAll(".questions li").forEach((li) => lit.observe(li));
  const opened = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.remove("shut"); opened.unobserve(e.target); }
  }), { rootMargin: "0px 0px -15% 0px" });
  document.querySelectorAll(".leaf").forEach((l) => {
    if (l.getBoundingClientRect().top > innerHeight) l.classList.add("shut");
    opened.observe(l);
  });
})();
