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
  // ---- How much the walk asks of the device (round 33) ----
  // Each visitor's own device draws the walk, many times a second; no server can do that for it. So the walk is built to suit the device:
  // 0, everything (a strong graphics card); 1, the lighter build phones have always had (fewer trees and plants, lighter files, no torch shadows); 2, lighter still.
  // A computer starts at 0 and a phone at 1. A graphics chip of a kind that is usually weak starts lower: a computer's built-in Intel HD or UHD chip, or a phone's older chip, at 2;
  // most other chips built into a processor, and little memory, at 1. A device that could not keep up on an earlier visit starts where it ended (kept for 30 days as "rp-quality");
  // one too slow even for 2 is shown the photograph instead of the walk (3, kept for 7 days). ?quality=0, 1, 2 or 3 in the address chooses it outright.
  // Round 34: at 2 and 3 the walk is not drawn by the device at all: it is the film of the walk, made in advance at full quality (film.js, the films in film/).
  // Where the film cannot be had (no such video, a page opened from a folder, ?film=0, or it fails to load), 2 is the lighter 3D walk and 3 the photograph
  const QKEY = "rp-quality", asked = /[?&]quality=([0-3])\b/.exec(location.search);
  const chip = () => { try { const g = document.createElement("canvas").getContext("webgl2"); if (!g) return ""; const d = g.getExtension("WEBGL_debug_renderer_info"), n = String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ""); const l = g.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); return n; } catch { return ""; } };
  const WEAKEST = /Intel.*\b(U?HD|GMA)\b|Radeon\(TM\) (R[2-5]|Vega [36])\b|Mali|Adreno|PowerVR|Basic Render|SwiftShader|llvmpipe/i, WEAK = /Intel(?!.*\bArc)|Radeon\(TM\) (Graphics|R[2-7]|Vega)|Radeon (R[2-7]|HD [2-8])|GeForce (GT |MX|[0-9]{3}M\b)|Apple (M[1-3]|GPU)(?! (Pro|Max|Ultra))/i;
  const PHONE_WEAK = /Mali-(T|G[0-9]{2}\b)|Adreno \(TM\) ([1-5][0-9]{2}|6[01][0-9])\b|PowerVR/i;
  const learnt = () => { try { const was = JSON.parse(localStorage.getItem(QKEY) || "null"); return was && Date.now() - was.t < (was.q > 2 ? 7 : 30) * 864e5 ? was.q : 0; } catch { return 0; } };
  const quality = (phone) => {
    if (asked) return +asked[1];
    const name = chip(), little = (navigator.deviceMemory || 8) <= (phone ? 3 : 4);
    const q = phone ? (PHONE_WEAK.test(name) || little ? 2 : 1) : WEAKEST.test(name) ? 2 : WEAK.test(name) || little ? 1 : 0;
    return Math.max(q, learnt());
  };
  const learn = (q) => { if (asked || q <= learnt()) return; try { localStorage.setItem(QKEY, JSON.stringify({ q: Math.min(3, q), t: Date.now() })); } catch {} };
  let noFilm = /[?&]film=0\b/.test(location.search) || location.protocol === "file:" || !document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"');
  let intro = 1, lastT = 0, warm = 0, born = 0, holdTill = 0, firsts = []; // the walk through the forest: 0 to 1, played by itself when the cave first appears; firsts: how long its first frames took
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
    const p = progress(), c = Math.min(1, p * 9.4), dt = Math.min(.1, (t - (lastT || t)) / 1000); lastT = t;
    if (cave.film) intro = free ? 1 : cave.introAt; // the film plays the forest walk itself, and says how far it has come (the skip link ends it at once)
    else if (intro < 1 && warm < 8 && t - (born || (born = t)) < 2500) { // it sets out once the pictures have reached the graphics card and frames come evenly
      warm = dt > 0 && dt < .04 ? warm + 1 : 0; if (dt > 0) firsts.push(dt);
      if (!asked && t - born > 1800 && firsts.length > 4) { const e = firsts.slice(2).sort((a, b) => a - b), m = e[e.length >> 1]; if (cave.q < 2 && m > .07) return lighter(); const d = cave.stats ? cave.stats.dpr : 1, f = Math.min(1, .5 / d); if (cave.q > 1 && m * (.35 + .65 * f * f) > .1) { learn(3); return endCave(); } } // under 14 frames a second: built lighter; at the lightest, under 10 even once its sharpness is at the least: the photograph
    }
    else if (intro < 1) intro = Math.min(1, intro + dt / INTRO); // nothing hurries it: the page holds still until the camera has reached the falls
    const fade = Math.max(0, 1 - p * 13.6) * (intro < 1 ? Math.max(1 - smooth(intro * INTRO / 1.6), smooth((intro - .74) / .24)) : 1); // the words of the loading page fade as the walk sets out, and return at the falls
    hero.style.opacity = shade.style.opacity = fade;
    hero.style.transform = fade < 1 ? `translateY(${-(1 - fade) * 40}px)` : "";
    hero.style.visibility = fade === 0 ? "hidden" : "";
    down.classList.toggle("away", intro < 1 || p > .0038);
    if (!unveiled && cave.now && cave.now.opened >= .999) reveal();
    if (leaves && leaves.lost) endLeaves(); else if (leaves) leaves.draw(t);
    ask();
    const rest = (cave.phone || cave.q > 0) && p === 1 && t - moved > 500; // a phone (or a lighter device) being read, not scrolled, draws the cave half as often and stays cool
    if (rest && (skip = !skip)) return;
    cave.render(p, t, c * c * (3 - 2 * c), rooms(), rest, intro);
    if (cave.film && cave.drive != null && !paused) follow(cave.drive); // while the film walks or stands at a stop, the page is where the film is
    if (told < 2) { if (!told) { told = 1; tell("first"); } if (intro > 0) { told = 2; tell("ready"); } } // the first picture is drawn (behind the photograph); then the walk sets out, and the photograph gives way to it
    if (soundOn && sound) sound.update(cave.now);
  };
  function ask() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  const follow = (d) => { const y = walk.offsetTop + d * (walk.offsetHeight - innerHeight); if (Math.abs(scrollY - y) > .5) scrollTo({ top: y, behavior: "instant" }); };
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
  document.querySelector(".skip").addEventListener("click", () => { if (cave) intro = 1; holdTill = 0; free = true; });

  // ---- Round 31: nobody passes the services by before the palm-leaf bundle has opened (the owner: "How can somebody accidentally scroll the services even
  // before the animation of the Thaalapathraas get completed??"). Until it has, the visitor's own scrolling stops where the walk ends, over the bundle; then the
  // services come up, and a button under them says that the way goes on down. A link into the page (the skip link, a page of services) is never held ----
  // and a scroll still going on when the bundle opens (a trackpad's glide, a fling) is held too, until the hand pauses: only a new scroll goes on down
  let input = 0, free = false, held = -1e9;
  const end = () => walk.offsetTop + walk.offsetHeight - innerHeight; // where the walk ends: the bundle before the eye
  const gated = () => !!cave && !paused && !free && root.classList.contains("path") && (!unveiled || performance.now() - held < 650);
  for (const e of ["wheel", "touchstart", "touchmove", "keydown", "pointerdown"]) addEventListener(e, () => { input = performance.now(); }, { passive: true, capture: true });
  addEventListener("wheel", (e) => { if (gated() && e.deltaY > 0 && scrollY >= end() - 1 && e.cancelable) { e.preventDefault(); held = performance.now(); } }, { passive: false });
  let touchY = 0;
  addEventListener("touchstart", (e) => { touchY = e.touches[0] ? e.touches[0].clientY : 0; }, { passive: true });
  addEventListener("touchmove", (e) => { const y = e.touches[0] ? e.touches[0].clientY : touchY, up = y < touchY; touchY = y; if (gated() && up && scrollY >= end() - 1 && e.cancelable) { e.preventDefault(); held = performance.now(); } }, { passive: false });
  addEventListener("keydown", (e) => { if (gated() && [" ", "PageDown", "ArrowDown", "End"].includes(e.key) && scrollY >= end() - 1 && !(e.target.closest && e.target.closest("a,button,input,textarea,select"))) { e.preventDefault(); held = performance.now(); } });
  addEventListener("scroll", () => { if (gated() && scrollY > end() + 1 && performance.now() - input < 1800) { scrollTo({ top: end(), behavior: "instant" }); held = performance.now(); } }, { passive: true }); // a fling or a key that went on past it
  still.addEventListener("change", () => { if (still.matches) { endCave(); setPath(false); } else beginCave(); });

  // ---- Round 34: while the film leads (it walks, or stands at a stop), the visitor's own scrolling does not move the page: a turn of the wheel, a swipe or a key
  // says "on" or "back", and the film walks on to the next stop or goes back to the one before. A long fling says it twice. After the bundle has opened the page is free again ----
  const driving = () => !!cave && cave.film && cave.drive != null && !paused && intro >= 1;
  let wAcc = 0, wLast = 0, wSent = 0, tY = null, tSent = 0;
  addEventListener("wheel", (e) => {
    if (!driving()) return; if (e.cancelable) e.preventDefault();
    const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (now - wLast > 320 || Math.sign(dy) !== Math.sign(wAcc)) { wAcc = 0; wSent = 0; } wLast = now; wAcc += dy; // one gesture: the turns of the wheel that follow each other closely
    const n = Math.abs(wAcc) < 24 ? 0 : 1 + Math.floor(Math.abs(wAcc) / 900); while (wSent < n) { wSent++; cave.intent(Math.sign(wAcc)); }
  }, { passive: false });
  addEventListener("touchstart", (e) => { tY = e.touches[0] ? e.touches[0].clientY : null; tSent = 0; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!driving() || tY === null || !e.touches[0]) return; if (e.cancelable) e.preventDefault();
    const dy = tY - e.touches[0].clientY, n = Math.abs(dy) < 28 ? 0 : 1 + Math.floor(Math.abs(dy) / 320); while (tSent < n) { tSent++; cave.intent(Math.sign(dy)); } // the finger going up: on
  }, { passive: false });
  addEventListener("keydown", (e) => {
    if (!driving() || e.key === " " && e.target.closest && e.target.closest("a,button,input,textarea,select")) return;
    const d = { ArrowDown: 1, PageDown: 1, End: 1, " ": e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1, Home: -1 }[e.key]; if (d) { e.preventDefault(); cave.intent(d); }
  });
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) addEventListener("pointermove", (e) => { if (cave) cave.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });

  // ---- The button at the falls: it walks the visitor in, through the water and up to the first rishi. Any scroll, key or touch of his own takes over ----
  const down = document.querySelector(".down"); let stroll = 0;
  const waiting = () => root.classList.contains("path") && !cave; // the picture of the forest is showing and the walk has not begun
  const cue = () => { down.hidden = false; down.classList.toggle("away", waiting() || !!cave && intro < 1 || scrollY > innerHeight * .15); };
  addEventListener("scroll", () => { if (!cave) cue(); }, { passive: true });
  for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, () => { stroll = 0; }, { passive: true });
  down.addEventListener("click", () => {
    if (!cave) return parts[0].scrollIntoView({ behavior: still.matches ? "instant" : "smooth" });
    if (cave.film) return cave.intent(1); // the film walks on to the first rishi by itself
    const [p, seconds] = cave.firstStop(), from = scrollY, way = walk.offsetTop + p * (walk.offsetHeight - innerHeight) - from, T = Math.max(1.5, seconds * 1.15) * 1000, mine = stroll = performance.now();
    const step = (t) => {
      if (stroll !== mine) return; const k = Math.min(1, Math.max(0, t - mine) / T), a = .14, e = k < a ? k * k / (2 * a) : k > 1 - a ? 1 - a - (1 - k) * (1 - k) / (2 * a) : k - a / 2; // sets out and comes to rest gently, and keeps an even pace between
      scrollTo({ top: from + way * e / (1 - a), behavior: "instant" }); if (k < 1) requestAnimationFrame(step); else stroll = 0;
    };
    requestAnimationFrame(step);
  });
  cue();
  // the button under the services, once they have come: the same words as the button at the falls
  const onward = down.cloneNode(true); onward.className = "down onward away"; onward.hidden = true; onward.removeAttribute("id"); document.body.append(onward);
  const onwardCue = () => { if (!cave || !unveiled) return; const e = end(); onward.hidden = false; onward.classList.toggle("away", paused || scrollY < e - innerHeight * .5 || scrollY > e + innerHeight * .12); root.classList.toggle("onward-on", !onward.classList.contains("away")); }; // while it shows, the assistant's button steps aside
  document.addEventListener("rishipeetam:open", () => setTimeout(onwardCue, 1200));
  addEventListener("scroll", onwardCue, { passive: true });
  for (const e of ["rishipeetam:pause", "rishipeetam:resume"]) document.addEventListener(e, () => setTimeout(onwardCue));
  onward.addEventListener("click", () => { held = -1e9; const box = offer || parts[0]; const top = box.getBoundingClientRect().top + scrollY - Math.min(innerHeight * .12, 90); scrollTo({ top, behavior: still.matches ? "instant" : "smooth" }); });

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
  // While it loads, loader.js shows that it is coming. main.js tells it how far the loading has come, by the event "rishipeetam:loading" (and window.__rpLoad, for a late reader):
  // state "fetch" (p: the share of the files that has arrived), "build" (p: the share of the cave that is built), "shaders", "first" (the first picture is drawn, still behind the photograph),
  // "ready" (the walk sets out), "none" (there will be no walk). paused: a page of the site is open over the walk
  let loading = false, told = 0, heard = { state: "", p: 0, paused: false }, filmStyle = null;
  const tell = (state, p = 0) => { heard = window.__rpLoad = { state, p, paused }; document.dispatchEvent(new CustomEvent("rishipeetam:loading", { detail: heard })); };
  for (const e of ["rishipeetam:pause", "rishipeetam:resume"]) document.addEventListener(e, () => { if (heard.state && heard.paused !== paused) tell(heard.state, heard.p); });
  const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  // The files of the 3D view are all asked for at once, and counted as they arrive; they run one after another, in the order given. Where fetch cannot be used (a page opened from a folder), a plain script tag loads the file
  const SIZE = { "vendor/three.min.js": 670e3, "cave-textures.js": 1520e3, "fire.js": 117e3, "fire-s.js": 66e3, "shrine3d.js": 60e3, "lens-water.js": 17e3, "cave3d.js": 230e3, "forest-kit.js": 5045e3, "forest-kit-s.js": 2199e3, "forest3d.js": 65e3, "animals3d.js": 44e3, "leaves3d.js": 12e3, "film.js": 30e3 }; // about how big each is, for its share of the loading line
  const fetchAll = (list, first) => {
    const got = list.map(() => 0), size = list.map((f) => SIZE[f] || 5e4); let last = 0;
    const count = (now) => { const t = performance.now(); if (heard.state !== "fetch" || !now && t - last < 120) return; last = t; tell("fetch", got.reduce((a, g, i) => a + Math.min(g, size[i]), 0) / size.reduce((a, b) => a + b, 0)); };
    const local = location.protocol === "file:"; // opened from a folder, where fetch cannot read the files: plain script tags load them
    const body = list.map((src, i) => local ? Promise.resolve(null) : fetch(src).then(async (r) => {
      if (!r.ok || !r.body) throw new Error(src);
      const n = +r.headers.get("content-length"); if (n > 0 && !r.headers.get("content-encoding")) size[i] = n; // sent packed, the length on the wire says nothing of the length read
      const parts = [], read = r.body.getReader();
      for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); got[i] += value.length; count(); }
      return URL.createObjectURL(new Blob(parts, { type: "text/javascript" }));
    }).catch(() => null));
    let chain = first; // nothing runs before the page has been shown once
    return list.map((src, i) => { const run = chain.then(() => body[i]).then((url) => url ? script(url).catch(() => script(src)).finally(() => URL.revokeObjectURL(url)) : script(src)).finally(() => { got[i] = size[i]; count(1); }); chain = run.catch(() => {}); return run; });
  };
  function endCave() {
    if (told < 2) tell("none");
    if (!cave) return;
    soundOn = false; soundBtn.setAttribute("aria-pressed", false); soundBtn.hidden = true; endLeaves();
    cave.stop(); cave.canvas.remove(); shade.remove(); cave = null; root.classList.remove("deep"); hero.removeAttribute("style"); hush(); setPath(false); cue(); reveal();
  }
  // The first frames, drawn while the photograph still covers the walk, came far too slowly for this build: it is taken down unseen and built lighter, and the device keeps that for its next visits
  function lighter() {
    const q = cave.q + 1, old = cave; learn(q); cave = null; old.stop(); old.canvas.remove(); if (shade) { shade.remove(); shade = null; } root.classList.remove("deep");
    holdTill = performance.now() + 8000; const again = () => loading ? setTimeout(again, 100) : beginCave(q); again(); // the first build may still be making the palm leaves
  }
  function endLeaves() { if (leaves) { leaves.stop(); leaves = null; root.classList.remove("leaves"); } }
  async function beginCave(q) {
    if (cave || loading) return;
    if (!able()) { tell("none"); setPath(false); reveal(); return cue(); }
    loading = true; if (scrollY < 2 && !location.hash) holdTill = performance.now() + 8000; setPath(true); // only a visitor who starts at the top is held while it loads: a link into the page, or a reload further down, is left where it is
    let c = document.createElement("canvas"); c.className = "deep-view"; c.setAttribute("aria-hidden", "true"); // the 3D draws on a canvas; the film plays in a div instead
    let view = null, film = false;
    try {
      const phone = matchMedia("(max-width:1024px),(pointer:coarse)").matches; if (typeof q !== "number") q = quality(phone); film = q >= 2 && !noFilm; if (q > 2 && !film) throw new Error("this device was too slow for the walk"); const small = q > 0; if (film) { c = document.createElement("div"); c.className = "deep-view film"; c.setAttribute("aria-hidden", "true"); } // small: the lighter build and its lighter files (called by the page's load event, q is that event, and the quality is chosen here)
      // [needed, file, may fail]: without the water on the lens, the animals or the palm leaves the page does well enough; without the forest it opens at the falls
      const need = film ? [[!window.makeFilm, "film.js"]].filter((f) => f[0]) : [[!window.THREE, "vendor/three.min.js"], [!window.CAVE_TEX, "cave-textures.js"], [!window.FIRE, small ? "fire-s.js" : "fire.js"], [!window.makeShrine, "shrine3d.js"], [!window.makeLensWater, "lens-water.js", 1], [!window.makeCave, "cave3d.js"],
        [!window.FOREST_KIT, small ? "forest-kit-s.js" : "forest-kit.js", 1], [!window.makeForest, "forest3d.js", 1], [!window.makeAnimals, "animals3d.js", 1], [!window.makeLeaves, "leaves3d.js", 1]].filter((f) => f[0]);
      tell("fetch", 0);
      const shown = new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok)); setTimeout(ok, 300); }).then(() => paused && new Promise((ok) => setTimeout(ok, 800))); // the page and its loading line are painted once before the long work begins; a page of the site opened by a link is first given the time to appear
      const runs = fetchAll(need.map((f) => f[1]), shown);
      await Promise.all(runs.map((r, i) => need[i][2] ? r.catch(() => {}) : r));
      const leafing = async () => { // the palm leaves have a small canvas of their own, so that they move exactly with the page
        try {
          if (!window.THREE) await script("vendor/three.min.js"); // the film needs no 3D of its own, but the palm leaves do: fetched beside the film's first clips, not before them
          if (!window.makeLeaves) await script("leaves3d.js");
          await document.fonts.ready;
          if ((loading || cave) && !(view && view.lost) && !still.matches && !leaves) {
            root.classList.add("leaves"); document.querySelectorAll(".leaf").forEach((l) => { l.classList.remove("shut"); opened.unobserve(l); });
            leaves = makeLeaves(parts[1], phone); new ResizeObserver(() => leaves && leaves.resize()).observe(parts[1]);
          }
        } catch (e) { root.classList.remove("leaves"); leaves = null; console.info("Palm leaves stay flat.", e && e.message); }
      };
      const r = parts[1].getBoundingClientRect(), early = (r.top > innerHeight * 1.5 || r.bottom < -innerHeight * .5) && leafing(); // made before the building, while the graphics card is idle, only where the visitor is not looking at them: they leave their flat drawing at once
      tell("build", 0);
      if (film) { if (!filmStyle) { filmStyle = document.createElement("link"); filmStyle.rel = "stylesheet"; filmStyle.href = "film.css"; document.head.append(filmStyle); } document.body.prepend(c); } // the film's pictures are under the photograph while they load
      view = film ? await makeFilm(c, { base: "film/", manifest: "manifest.json", built: (k) => tell("build", k) }) : await makeCave(c, small, (k) => tell("build", k), { q, strained: () => learn(q + 1) }); // a device that cannot keep up even at the least sharpness is built lighter at its next visit
      if (still.matches) { endLeaves(); view.stop(); loading = false; return tell("none"); }
      view.canvas = c; view.phone = phone; view.q = q;
      // While the graphics card prepares the shaders (view.ready), the carvings and the Siddha get under way, so that little is left to do once the walk sets out
      view.carve(async (k) => { if (!window.CARVINGS || !CARVINGS[k]) await script(`carvings/${k + 1}${small ? "s" : ""}.js`); return CARVINGS[k]; }); // the seven carvings arrive one by one, ahead of the visitor
      view.enshrine(async () => { if (!window.SIDDHA) await script(`carvings/siddha${small ? "-s" : ""}.js`); return SIDDHA; }, async () => { if (!window.BOOK_PICTURE) await script("book-picture.js"); return BOOK_PICTURE; }); // the Siddha at the end of the walk, and the picture on the book
      tell("shaders");
      await view.ready;
      if (still.matches || view.lost) { endLeaves(); view.stop(); loading = false; if (!still.matches) { setPath(false); cue(); reveal(); } return tell("none"); }
      shade = document.createElement("div"); shade.className = "shade"; hero.before(shade);
      document.body.prepend(c); // the cave stays behind the whole page, from the mouth to the last line
      cave = view; resize(); root.classList.add("deep"); if (view.forest && scrollY < innerHeight * .25) { intro = 0; lastT = warm = born = 0; firsts = []; if (!paused) scrollTo({ top: 0, behavior: "instant" }); } // under a page of the site that is open, the walk is not moved
      soundBtn.hidden = !(window.AudioContext || window.webkitAudioContext); ask();
      await (early || leafing());
    } catch (e) {
      if (view && !cave) view.stop(); c.remove(); cave = null;
      if (film && q === 2) { noFilm = true; loading = false; console.info("The film of the walk is not available; the lighter 3D walk instead.", e && e.message); return beginCave(q); } // keeps the palm leaves it has made
      endLeaves(); tell("none"); setPath(false); cue(); reveal(); console.info("3D cave not available; its photograph stays.", e && e.message);
    }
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
