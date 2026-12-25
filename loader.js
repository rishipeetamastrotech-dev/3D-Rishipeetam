// Rishipeetam: what the visitor sees while the 3D forest loads (round 27). Wordless.
// The forest photograph comes alive: it draws slowly nearer, as the walk soon will. At the foot of the first page a thin line of gold fills as the files
// arrive and the cave is built, with a small ember at its tip and a glint running along it. When the walk sets out the line fills and fades, and the
// photograph dissolves into the moving forest at the very size it had reached, so nothing jumps. If there will be no walk, the line simply fades away.
// Everything here moves by transform and opacity only, which the browser animates by itself: it keeps moving even while the cave is being built.
// main.js tells how far the loading has come: the event "rishipeetam:loading" ({ state, p, paused }), and window.__rpLoad for a late reader. Without this file the page works as before.
// It lives inside the walk's first screen, under any page of the site opened over the cave (html.svc-on), and is hidden while one is open.
(() => {
  const root = document.documentElement, stage = document.querySelector(".walk .stage"), first = window.__rpLoad;
  if (!stage || !root.classList.contains("path") || first && (first.state === "none" || first.state === "ready")) return; // no walk is coming
  const box = document.createElement("div"); box.className = "rp-load"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = '<i class="rp-fill"><b class="rp-glint"></b></i><i class="rp-tip"></i>';
  stage.append(box); root.classList.add("rp-live", "rp-wait");
  box.getBoundingClientRect(); box.classList.add("rp-on"); // it fades in
  const fill = box.firstChild, tip = box.lastChild;
  // Where each state lies on the line, [start, end]. Within a state the line goes by its share p; between messages it creeps on towards the end of that state, never past it
  const SPAN = { fetch: [.03, .3], build: [.3, .82], shaders: [.84, .93], first: [.94, .985] };
  let want = .03, cap = .3, shown = 0, done = false, quiet = false, away = false, heard = performance.now(), born = heard, last = heard;
  const put = (v, secs, ease = "linear") => {
    shown = v; const w = box.clientWidth;
    for (const e of [fill, tip]) e.style.transition = `transform ${secs}s ${ease}`;
    fill.style.transform = `scaleX(${v.toFixed(4)})`; tip.style.transform = `translateX(${(v * w).toFixed(1)}px)`;
  };
  const tick = setInterval(() => {
    if (done) return clearInterval(tick);
    const t = performance.now(), dt = t - last; last = t;
    if (away || document.hidden) { heard += dt; born += dt; } // time under an open page of the site, or in a tab not looked at, is not counted
    if (!quiet && (t - heard > 45000 || t - born > 150000)) { quiet = true; box.classList.add("rp-off"); } // never left on a loader for ever: the line goes, the photograph stays, and the walk still begins if it comes
    const to = Math.max(want, shown + (cap - shown) * .012); if (to > shown + 1e-4) put(shown + (to - shown) * .45, .45);
  }, 250);
  // The photograph has drawn a little nearer: the 3D view starts at that same size, and settles to its own once the photograph has gone
  const match = () => {
    const c = document.querySelector(".deep-view"), b = getComputedStyle(stage, "::before"); // the 3D canvas, or the film's box
    if (!c || !b.transform || b.transform === "none") return;
    const k = new DOMMatrixReadOnly(b.transform).a; if (!(k > 1.002)) return;
    const r = stage.getBoundingClientRect(), q = c.getBoundingClientRect(), o = b.transformOrigin.split(" ").map(parseFloat);
    c.style.transition = "none"; c.style.transformOrigin = `${(r.left + o[0] - q.left).toFixed(1)}px ${(r.top + o[1] - q.top).toFixed(1)}px`; c.style.transform = `scale(${k.toFixed(4)})`;
    getComputedStyle(c).transform; // this size first, then the way back to its own
    c.style.transition = "transform 2.6s cubic-bezier(.45,0,.3,1) 1.2s"; c.style.transform = "scale(1)";
    setTimeout(() => { c.style.transition = c.style.transform = c.style.transformOrigin = ""; }, 4200);
  };
  const end = (walk) => {
    if (done) return; done = true;
    if (walk) { put(1, .5, "cubic-bezier(.3,.7,.3,1)"); match(); }
    root.classList.remove("rp-wait"); box.classList.add(walk ? "rp-out" : "rp-off");
    setTimeout(() => box.remove(), 2000);
  };
  const hear = (d) => {
    if (!d || done) return;
    heard = performance.now(); away = !!d.paused; box.classList.toggle("rp-hide", away);
    if (d.state === "none") return end(false);
    if (d.state === "ready") return end(true);
    const s = SPAN[d.state]; if (!s) return;
    want = Math.max(want, s[0] + (s[1] - s[0]) * Math.min(1, Math.max(0, d.p || 0))); cap = Math.max(cap, s[1]);
  };
  document.addEventListener("rishipeetam:loading", (e) => hear(e.detail));
  if (first) hear(first);
  addEventListener("resize", () => { if (!done) put(shown, 0); });
})();
