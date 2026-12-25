// Rishipeetam: the walk as a film (round 34), for the devices that should not draw the cave themselves. The walk was filmed in advance at full quality
// (tools/film.py makes the clips, film/manifest.json lists them), so every visitor sees the same walk and no device has to work for it: it only plays a video.
// window.makeFilm(el, { base, manifest, built }) gives a view with the names main.js uses for the 3D view (ready, render, resize, now, firstStop, stop ...), and two more:
//   drive: null, or the page position (0..1 through the walk) the page must show right now. main.js scrolls the page there, and while it is not null holds the visitor's
//   own wheel, touch and keys and passes them on as intent(+1) (on) or intent(-1) (back). The film then walks to the next stop, or goes back to the last.
// The clips: intro (through the forest to the falls); stop0..stop9, a loop at each stop (the falls, the seven rishis, the Siddha, the open bundle); walk0..walk7, from stop k
// to stop k+1; change (the Siddha turns to light, the bundle lands and opens); round (the eye goes round the bundle, moved by the page below the walk, never played).
// Each clip is fetched whole and played from memory; only the clips near the visitor are kept. A walk ends exactly where its stop's loop begins, so that join is cut
// without a crossfade; leaving a stop, going back, and a jump of the page are crossfades, in which only the light of the fires changes.
window.makeFilm = async (el, { base = "film/", manifest = "manifest.json", built = () => {} } = {}) => {
  const TALL = "(max-width:760px),(max-aspect-ratio:1/1)"; // phones and upright tablets get the tall film; keep in step with main.js's stacked
  const LEAVE = .35, BACK = .5, ON = .25, SWAP = .25; // crossfades, in seconds: out of a stop's loop; back, or after a jump; from a walk into the next one asked for; between the wide and the tall film
  const NEAR = .002; // how far the page may be from where the film put it before that counts as a move of the visitor's own (the scrollbar, a link)
  const AHEAD = 2; // seconds before the end of a walk that the loop it leads into is made ready
  const SEQ = ["intro", "stop0"]; for (let k = 0; k < 8; k++) SEQ.push(`walk${k}`, `stop${k + 1}`); SEQ.push("change", "stop9", "round"); // the clips in the order of the walk
  const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype; // tells when each frame reaches the screen, so a clip is followed exactly at its last frame
  const UNLOCK = ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown", "wheel"]; // where playing was refused, the visitor's first touch of any kind starts it
  const smooth = (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
  const kindOf = (id) => id === "intro" ? "intro" : id === "change" ? "change" : id === "round" ? "scrub" : id[0] === "s" ? "loop" : "walk";
  const stopOf = (id) => id === "intro" ? 0 : id === "change" ? 8 : id === "round" ? 9 : +id.slice(4); // the stop a clip stands at, or sets out from
  if (base && !base.endsWith("/")) base += "/";

  const now = { p: 0, u: 0, z: 0, step: 0, soaked: 0, here: 0, breath: 0, phase: 0, change: 0, thuds: 0, strikes: 0, opened: 0, IN: 0, fires: [] }; // the current frame's data, as the 3D view's now
  let ok, no; const ready = new Promise((a, b) => { ok = a; no = b; }); ready.catch(() => {}); // main.js awaits it a little later; meanwhile a failure is not reported as unhandled
  const view = { film: true, forest: true, lost: false, ready, now, introAt: 0, drive: null, canvas: el, stats: { dpr: 1, triangles: 0, calls: 0 }, clip: "", frame: 0 };
  let man = null, F = null, fps = 30, fmt = matchMedia(TALL).matches ? "tall" : "wide", wantFmt = "";
  let stopped = false, hidden = document.hidden, idle = false, blocked = false, armed = false, started = false, isReady = false, lastRender = 0;
  let top = null, under = [], cur = null, pend = null, queue = 0, wantOn = 0, jumpTo, opened = false, atEnd = false, sent = null, sent2 = null, Z = 1, busy = 0;
  let lastIn = 0, tookIn = 0, inDir = 0;
  const store = new Map(), layers = [], seen = { dropped: 0, total: 0 }; // store: the clips fetched ("wide/walk3" → its object URL and frame data); layers: the video elements
  const fail = (e) => { // a clip that cannot be fetched or played even the second time: main.js then shows the photograph
    if (view.lost || stopped) return;
    view.lost = true; for (const L of layers) L.v.pause();
    console.info("The filmed walk is not available.", e && e.message); // main.js says what shows instead
    if (!isReady) no(e || new Error("film"));
  };

  // ---- Fetching: each clip whole (its video and its frame data), kept as an object URL while it is near the visitor ----
  const has = (id) => { const s = store.get(fmt + "/" + id); return !!(s && s.ok); };
  const entry = (k) => Math.round((F.clips[`stop${k}`].entry || 0) * fps) / fps; // where a stop's loop starts: just after the frames that the walk into it ends with
  const usable = (f) => !!(man && man.formats && man.formats[f] && man.formats[f].clips && man.formats[f].stops && man.formats[f].stops.length >= 10 && SEQ.every((id) => man.formats[f].clips[id] && man.formats[f].clips[id].file && man.formats[f].clips[id].data));
  const whole = async (url, s) => {
    const r = await fetch(url, { signal: s.ctl.signal });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const n = +r.headers.get("content-length"); if (n > 0 && !r.headers.get("content-encoding")) s.size = n;
    if (!r.body || !r.body.getReader) return r.blob();
    const parts = [], read = r.body.getReader();
    for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); s.got += value.length; if (s.count) s.count(); }
    return new Blob(parts, { type: "video/mp4" });
  };
  const rowsOf = (d, c) => { const fields = d.fields || [], rows = d.rows || []; return { fields, rows, n: Math.max(1, Math.min(rows.length, c.frames || rows.length)), U: fields.indexOf("u"), IN: d.IN || 0, fires: d.fires || [], fired: fields.includes("fires") }; };
  const load = (f, id) => {
    const key = f + "/" + id; let s = store.get(key); if (s) return s;
    const c = man.formats[f].clips[id];
    s = { key, f, id, c, url: "", d: null, ok: false, got: 0, size: c.bytes || 0, ctl: new AbortController(), count: null, again: false, gone: false };
    store.set(key, s); busy++;
    s.p = (async () => {
      for (let tries = 0; ; tries++) {
        try {
          const json = fetch(base + c.data, { signal: s.ctl.signal }).then((r) => { if (!r.ok) throw new Error(`${c.data}: ${r.status}`); return r.json(); });
          const [blob, d] = await Promise.all([whole(base + c.file, s), json]);
          if (s.gone) return;
          s.url = URL.createObjectURL(blob); s.d = rowsOf(d, c); s.ok = true; return;
        } catch (e) {
          if (s.gone || stopped) return;
          if (tries) throw e; // once more after a moment; then the film is lost
          s.got = 0; await new Promise((r) => setTimeout(r, 800));
        }
      }
    })().finally(() => { busy--; if (!s.gone && !stopped) { tend(); kick(); } });
    s.p.catch(fail);
    return s;
  };
  const drop = (s) => { s.gone = true; s.ctl.abort(); if (s.url) URL.revokeObjectURL(s.url); s.url = ""; store.delete(s.key); };
  // Kept near: the clip shown (and the one asked for), the next three in the walk's order, back to the stop before, and the round once past the Siddha. The rest is let go
  const tend = () => {
    if (!man || stopped || view.lost) return;
    const a = aimId() || "intro", i = SEQ.indexOf(a), k = stopOf(a), kind = kindOf(a), need = [a];
    for (let j = i + 1; j <= i + 3 && j < SEQ.length; j++) need.push(SEQ[j]);
    if (kind === "loop" && k > 0 && k < 9) need.push(`walk${k - 1}`, `stop${k - 1}`);
    if (kind === "walk" || kind === "change") need.push(`stop${k}`);
    if (k === 9) need.push("stop8");
    for (const L of layers) if (L.s && L.s.f === fmt) need.push(L.s.id);
    const keep = new Set(need.map((id) => fmt + "/" + id));
    for (const s of [...store.values()]) if (!keep.has(s.key) && !layers.some((L) => L.s === s)) drop(s);
    for (const id of need) { if (busy >= 2) break; if (!store.has(fmt + "/" + id)) load(fmt, id); } // two at a time, the nearest first
  };

  // ---- The pictures: a few video elements, stacked. On top the clip shown; under it, while a crossfade lasts, the one it leaves; unseen, the next one made ready ----
  const make = () => {
    const v = document.createElement("video"), L = { v, s: null, at: 0, to: 0, ok: false, go: false, loop: false, scrub: false, alpha: 0, f0: 0, fl: 0, mt: 0, want: -1, shown: 0, done: false, ending: false, near: false };
    v.muted = v.defaultMuted = true; v.playsInline = true; v.preload = "auto"; v.disablePictureInPicture = true; v.disableRemotePlayback = true;
    for (const a of ["muted", "playsinline", "webkit-playsinline", "disablepictureinpicture", "disableremoteplayback"]) v.setAttribute(a, "");
    v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    const on = () => { if (!L.s || stopped) return; if (!L.ok) check(L); else if (L.scrub) chase(L); };
    for (const e of ["loadedmetadata", "loadeddata", "canplay", "seeked"]) v.addEventListener(e, on);
    v.addEventListener("ended", () => { L.go = false; if (L === top && L.s && !L.scrub) (L.loop ? wrap(L) : end(L)); }); // an ended clip holds its last frame: playing it again would rewind it
    v.addEventListener("error", () => broke(L));
    if (RVFC) { const cb = (t, m) => { if (stopped) return; shownAt(L, m); v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
    el.append(v); layers.push(L); return L;
  };
  const free = (L) => { // the element is emptied, which also lets its decoder go
    const v = L.v, q = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality(); if (q && L.s) { seen.dropped += q.droppedVideoFrames; seen.total += q.totalVideoFrames; }
    L.s = null; L.ok = L.go = L.scrub = false; L.alpha = 0; v.pause(); v.style.opacity = 0; v.style.zIndex = 0; delete v.dataset.clip;
    if (v.hasAttribute("src")) { v.removeAttribute("src"); v.load(); }
  };
  const spare = () => {
    let L = layers.find((l) => !l.s); if (L) return L;
    if (layers.length < 6) return make();
    L = layers.find((l) => l !== top && !under.includes(l) && !(pend && pend.L === l)); if (L) free(L); return L || null;
  };
  const prep = (L, s, at) => { // made ready unseen: the clip, paused at the frame it will start from (just inside that frame, so that once it plays the next frame is a whole frame away)
    const v = L.v; L.s = s; L.at = at; L.to = at > 0 ? at + .02 / fps : 0; L.ok = L.go = L.scrub = L.done = L.ending = L.near = false; L.mt = at; L.shown = Math.round(at * fps); L.want = -1;
    L.loop = s.c.kind === "loop"; v.loop = false; v.dataset.clip = s.id; v.style.zIndex = 0; v.style.opacity = 0; L.alpha = 0; // a loop goes round by its twin (wrap), never by itself
    if (v.getAttribute("src") !== s.url) v.src = s.url; else check(L);
  };
  const check = (L) => { // is it showing the frame it was asked for?
    const v = L.v; if (v.readyState < 1 || v.seeking) return;
    if (v.duration > 0 && L.to > v.duration - .5 / fps) L.to = Math.max(0, v.duration - .5 / fps);
    if (Math.abs(v.currentTime - L.to) > .001) { v.currentTime = L.to; return; }
    if (v.readyState >= 2) { L.ok = true; kick(); syncPlay(); }
  };
  const layerFor = (s, at) => { let L = layers.find((l) => l.s === s && l.at === at && l !== top && !under.includes(l)); if (!L && (L = spare())) prep(L, s, at); return L; };
  const frameOf = (L) => L.scrub ? L.shown : RVFC ? Math.round(L.mt * fps) : Math.floor(L.v.currentTime * fps + .001);
  const shownAt = (L, m) => { // a frame of this element has reached the screen
    if (!L.s) return;
    L.mt = m.mediaTime;
    if (L === top && !L.scrub && !L.ending && Math.round(m.mediaTime * fps) >= L.s.d.n - 1) { // its last frame: the next clip (or the loop's twin) follows when that frame's time is over
      L.ending = true; const at = m.expectedDisplayTime + 1000 / fps - 12;
      const tick = (t) => { if (!L.ending || L !== top || stopped) return; if (t < at) requestAnimationFrame(tick); else if (L.loop) wrap(L); else end(L); };
      requestAnimationFrame(tick);
    }
  };
  const broke = (L) => { // a clip that will not play is fetched again once; the second time the film is lost
    const s = L.s; if (!s || stopped || view.lost) return;
    if (s.again) return fail(new Error(`${s.c.file} cannot be played`));
    s.again = true; L.ok = false; const v = L.v; v.removeAttribute("src"); v.load(); v.src = s.url;
  };
  const play = (L) => { const r = L.v.play(); if (r && r.then) r.then(() => { if (!blocked) disarm(); }, (e) => { if (e && e.name === "NotAllowedError") { blocked = true; arm(); } }); };
  const syncPlay = () => { // playing: the clip on top and, while it fades in, the one under it; never while the page is hidden, or not drawn (a page of the site is open over the walk)
    for (const L of layers) { const want = !!L.s && L.go && L.ok && started && !hidden && !idle && !stopped && !view.lost; if (want && L.v.paused && !blocked) play(L); else if (!want && !L.v.paused) L.v.pause(); }
  };
  const unlock = () => { blocked = false; syncPlay(); }; // inside the visitor's own gesture, where playing is allowed
  const arm = () => { if (armed || stopped) return; armed = true; for (const e of UNLOCK) addEventListener(e, unlock, { capture: true, passive: true }); };
  const disarm = () => { if (!armed) return; armed = false; for (const e of UNLOCK) removeEventListener(e, unlock, { capture: true }); };
  const vis = () => { hidden = document.hidden; syncPlay(); };
  document.addEventListener("visibilitychange", vis);
  const watch = setInterval(() => { if (started && !idle && !stopped && performance.now() - lastRender > 800) { idle = true; syncPlay(); } }, 400); // main.js has stopped drawing: the film rests

  // ---- What plays: the clip shown (cur), and the one asked for (pend), which shows once it is fetched and its first frame is ready ----
  const aimId = () => pend ? pend.id : cur ? cur.id : "";
  const go = (id, at, fade, q = 0) => { pend = { id, at, fade, q, L: null }; tend(); kick(); }; // at: the second it starts from (or a function that gives it once the clip is here)
  const toward = (id, at, fade) => { if (cur && cur.id === id && top) { pend = null; jumpTo = undefined; standbys(); } else go(id, at, fade); }; // already there: nothing is asked
  const kick = () => {
    if (stopped || view.lost || !man) return;
    if (pend) {
      const s = store.get(fmt + "/" + pend.id);
      if (s && s.ok) {
        if (!pend.L) { if (typeof pend.at === "function") pend.at = pend.at(); pend.L = layerFor(s, pend.at); }
        if (pend.L && pend.L.ok) commit();
      }
    }
    if (!pend && cur && cur.kind === "loop" && wantOn > 0) forward();
    standbys();
  };
  const commit = () => {
    const P = pend, L = P.L; pend = null; jumpTo = undefined;
    if (top) under.push(top);
    if (under.length > 2) { for (const l of under.splice(0, under.length - 2)) free(l); } // many changes at once: only the last two stay under it
    top = L; L.v.style.zIndex = ++Z; L.f0 = performance.now(); L.fl = P.fade * 1000; L.alpha = P.fade > 0 ? 0 : 1; L.v.style.opacity = L.alpha;
    cur = { id: L.s.id, kind: kindOf(L.s.id), k: stopOf(L.s.id) };
    L.scrub = cur.kind === "scrub"; L.go = !L.scrub; queue = P.q || 0;
    if (cur.kind !== "change") opened = cur.k === 9; // the open bundle is open; elsewhere the frames say
    if (cur.k !== 9) atEnd = false;
    if (cur.kind !== "intro") view.introAt = 1;
    if (!isReady && cur.kind === "intro") { isReady = true; ok(view); } // the intro's first frame is showing
    syncPlay();
    if (P.fade > 0 || !started) { tend(); kick(); }
    else setTimeout(() => { if (!stopped) { tend(); kick(); } }, 300); // a seamless join: the clip starts playing on its own before the next one is made ready beside it
  };
  // The clip likely to come next is made ready unseen, paused at its first frame: the walk, at a stop; near the end of a walk, the loop it leads into
  const standbys = () => {
    if (!cur || stopped) return;
    const want = [], add = (id, at) => { if (has(id)) want.push(layerFor(store.get(fmt + "/" + id), at)); };
    if (pend) want.push(pend.L);
    else if (cur.kind === "loop") { add(cur.k < 8 ? `walk${cur.k}` : cur.k === 8 ? "change" : "round", 0); if (top && top.near) add(cur.id, 0); } // and near its end, the loop's twin
    else if (cur.kind === "scrub") add("stop9", entry(9));
    else {
      const k = cur.kind === "intro" ? 0 : cur.k + 1;
      if (top && top.near) add(`stop${k}`, entry(k));
      if (cur.kind === "walk" && queue > 0) add(k < 8 ? `walk${k}` : "change", 0);
    }
    for (const L of layers) if (L.s && L !== top && !under.includes(L) && !want.includes(L)) free(L);
  };
  const forward = () => { // on from the stop: its walk (or the change), once it and the stop after it are here; until then the stop's loop goes on
    const k = cur.k, id = k < 8 ? `walk${k}` : "change";
    if (k > 8 || !has(id) || !has(`stop${k + 1}`)) return;
    const q = k < 8 ? Math.min(2, wantOn - 1) : 0; wantOn = 0; go(id, 0, LEAVE, q);
  };
  const next = () => { // what follows the intro, a walk or the change: [clip, second, crossfade, walks still asked for]
    if (cur.kind === "intro") return ["stop0", entry(0), 0, 0];
    if (cur.kind === "change") return ["stop9", entry(9), 0, 0];
    const k = cur.k + 1, nx = k < 8 ? `walk${k}` : k === 8 ? "change" : "";
    if (queue > 0 && nx && has(nx) && has(`stop${k + 1}`)) return [nx, 0, ON, k < 8 ? queue - 1 : 0]; // asked on again during the walk: on it goes
    return [`stop${k}`, entry(k), 0, 0]; // at rest at the next stop: its loop takes over where the walk's last frames leave off
  };
  const end = (L) => { // a clip that leads on has shown its last frame
    if (L.done || L !== top) return; L.done = true; L.go = false;
    if (pend) return; // something else was asked meanwhile; this clip holds its last frame until that shows
    const [id, at, fade, q] = next();
    if (cur.kind === "intro") view.introAt = 1;
    if (fade === 0 && cur.kind === "walk") wantOn = queue; // walks asked for that could not go on yet: they go from the stop
    queue = 0; go(id, at, fade, q);
  };
  // A loop at its last frame: its twin, made ready at frame 0 shortly before, takes over exactly then. (An element left to loop by itself skips a frame or two at the seam)
  const wrap = (L) => {
    if (L.done || L !== top) return; L.done = true;
    const T2 = layers.find((l) => l.s === L.s && l.at === 0 && l !== L && l.ok && !under.includes(l));
    if (!T2) { L.done = L.ending = false; L.go = true; L.v.currentTime = 0; syncPlay(); return; } // no twin ready: it goes round by itself this once
    under.push(L); L.go = false; top = T2; T2.v.style.zIndex = ++Z; T2.alpha = 1; T2.v.style.opacity = 1; T2.f0 = performance.now(); T2.fl = 0; T2.go = true;
    syncPlay(); standbys();
  };
  const stopAt = (p) => { const S = F.stops; if (p > S[8].p + NEAR) return 9; let j = 0; while (j < 8 && S[j + 1].p <= p + NEAR) j++; return j; }; // the last stop at or before p
  const jump = (p) => { // the page was moved by something else: the film goes to the stop the page is at
    const j = stopAt(p); queue = wantOn = 0;
    if (j === 9) { opened = true; atEnd = false; jumpTo = null; const a = aimId(); if (a !== "stop9" && a !== "round") go("stop9", entry(9), BACK); return; }
    if (aimId() === `stop${j}`) return;
    jumpTo = F.stops[j].p; toward(`stop${j}`, entry(j), BACK);
  };
  const back = (p) => { // from the open bundle back up into the walk: to the Siddha, or to wherever further up the page went
    const j = p >= F.stops[8].p - NEAR ? 8 : stopAt(p); atEnd = opened = false; queue = wantOn = 0; jumpTo = F.stops[j].p; go(`stop${j}`, entry(j), BACK);
  };
  const begin = (p) => { // the page was opened further down: no forest walk; the film starts at the stop the page is at
    view.introAt = 1; if (top) free(top); top = null; cur = null; for (const L of under) free(L); under = [];
    const j = stopAt(p); if (j === 9) { opened = true; jumpTo = null; go("stop9", entry(9), BACK); } else { jumpTo = F.stops[j].p; go(`stop${j}`, entry(j), BACK); }
  };
  const frameAt = (d, u) => { const R = d.rows, U = d.U; if (U < 0 || !R.length || u <= R[0][U]) return 0; let lo = 0, hi = d.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m][U] <= u) lo = m; else hi = m - 1; } return lo; }; // the last frame of the round with its u at or below u
  const chase = (L) => { if (L.v.seeking) return; L.shown = Math.floor(L.v.currentTime * fps + .001); if (L.want >= 0 && L.want !== L.shown) L.v.currentTime = (L.want + .25) / fps; }; // one seek at a time, always on to the last asked
  const swap = (f) => { // the other shape of screen: the same clip from the other film, at the moment it has reached by then
    const P = pend, was = top, c = cur; fmt = f; F = man.formats[f];
    if (P) { go(P.id, P.at, P.fade, P.q); return; }
    if (!c || !was) return;
    if (c.kind === "scrub") { go("round", was.shown / fps, SWAP); return; }
    go(c.id, () => { if (!was.s) return 0; const d = was.v.duration || was.s.d.n / fps; let x = was.v.currentTime + (was.v.paused ? 0 : .1); x = was.loop ? x % d : Math.min(x, d - 1 / fps); return Math.floor(x * fps) / fps; }, SWAP, queue);
  };

  // ---- The view, with the names main.js uses ----
  Object.assign(view, {
    render(p, t, ease, rooms, rest, intro = 1) { // only state, the frame's data and the opacity of a crossfade: no layout is read and nothing is drawn
      if (stopped || view.lost || !isReady) return;
      lastRender = performance.now(); if (idle) { idle = false; syncPlay(); }
      if (!started) { started = true; if (wantFmt && wantFmt !== fmt) swap(wantFmt); if (p > NEAR || intro >= 1) begin(p); syncPlay(); }
      const S = F.stops, a = aimId();
      if (a === "stop9" || a === "round") { // the page is free: the round goes with the page below the walk, and the walk takes over again when the page goes back up into it
        if (p >= 1 - NEAR) atEnd = true;
        if (p < 1 - NEAR && (atEnd || p < S[8].p - NEAR)) back(p);
        else if (!pend && cur && rooms) {
          const u = (rooms[0] + rooms[1] + rooms[2] + rooms[3] + rooms[4]) / 5;
          if (cur.kind === "loop" && u > NEAR && has("round")) { const i = frameAt(store.get(fmt + "/round").d, u); go("round", i <= 3 ? 0 : i / fps, LEAVE); }
          else if (cur.kind === "scrub") { if (u < .001) go("stop9", entry(9), LEAVE); else { const i = frameAt(top.s.d, u); if (i !== top.want) { top.want = i; chase(top); } } }
        }
      } else if (sent !== null && Math.abs(p - sent) > NEAR && (sent2 === null || Math.abs(p - sent2) > NEAR)) jump(p);
      if (top && top.s) {
        const d = top.s.d, i = Math.min(d.n - 1, Math.max(0, frameOf(top))), r = d.rows[i];
        if (r) for (let j = 0; j < d.fields.length; j++) now[d.fields[j]] = r[j];
        now.IN = d.IN; if (!d.fired) now.fires = d.fires;
        view.clip = top.s.id; view.frame = i;
        if (cur.kind === "intro") view.introAt = Math.min(.999, i / Math.max(1, d.n - 1));
        if (!top.near && !top.scrub && d.n - i <= AHEAD * fps) { top.near = true; standbys(); }
        if (!RVFC && !top.scrub && !top.done && top.ok && (top.v.ended || top.v.currentTime >= top.v.duration - .5 / fps)) { if (top.loop) wrap(top); else end(top); } // without frame callbacks: by its clock
        if (top.alpha < 1) { top.alpha = top.fl > 0 ? smooth((t - top.f0) / top.fl) : 1; top.v.style.opacity = top.alpha; }
        else if (under.length && t - top.f0 > top.fl + 100) { for (const L of under) free(L); under = []; tend(); kick(); } // the crossfade is over: what it left is let go
      }
      if (opened) now.opened = 1;
      const drive = jumpTo !== undefined ? jumpTo : !cur ? null : cur.kind === "intro" ? 0 : cur.kind === "loop" ? (cur.k < 9 ? S[cur.k].p : null) : cur.kind === "scrub" ? null : now.p;
      view.drive = drive; sent2 = sent; sent = drive;
    },
    intent(dir) { // the visitor wants on (+1) or back (-1). A quick burst of them (a held key repeats every 30 ms or so) counts once, and again after each second it goes on
      dir = dir > 0 ? 1 : -1; const t = performance.now(), fresh = dir !== inDir || t - lastIn > 150 || t - tookIn > 1000; lastIn = t; inDir = dir;
      if (!fresh) return; tookIn = t;
      if (!isReady || view.lost || stopped || jumpTo !== undefined) return;
      const a = aimId(), kind = kindOf(a), k = stopOf(a);
      if (!a || kind === "intro" || kind === "scrub" || k === 9 && kind === "loop") return;
      if (dir > 0) {
        if (kind === "loop") { wantOn = Math.min(2, wantOn + 1); kick(); }
        else if (kind === "walk") { if (pend) pend.q = Math.min(2, pend.q + 1); else { queue = Math.min(2, queue + 1); standbys(); } }
      } else {
        wantOn = queue = 0;
        if (kind === "loop" && k > 0) toward(`stop${k - 1}`, entry(k - 1), BACK);
        else if (kind === "walk" || kind === "change") toward(`stop${k}`, entry(k), BACK);
      }
    },
    resize(w, h, stacked) {
      const f = stacked ? "tall" : "wide"; sent = sent2 = null; // a new size moves the page under the film (the walk's height is in screens): that is no move of the visitor's, and main.js puts the page back at drive
      if (!man) { fmt = f; return; }
      if (!usable(f)) return;
      if (!started) { wantFmt = f; return; } // still setting out: the first frame chooses
      if (f !== fmt) swap(f);
    },
    point() {},
    carve: async () => {},
    enshrine: async () => {},
    firstStop: () => F ? [F.stops[1].p, F.clips.walk0.frames / fps] : [.17, 6],
    stop() { // everything let go: the clips, their object URLs, the elements and the listeners
      if (stopped) return; stopped = true; clearInterval(watch); document.removeEventListener("visibilitychange", vis); disarm();
      for (const s of [...store.values()]) drop(s);
      for (const L of layers) { L.v.pause(); L.v.removeAttribute("src"); L.v.load(); L.v.remove(); }
      layers.length = 0; top = pend = cur = null; under = [];
    },
    debug: () => ({ fmt, cur: cur && cur.id, pend: pend && pend.id, queue, wantOn, jumpTo, opened, blocked, idle, hidden, started, drive: view.drive, frame: view.frame,
      layers: layers.map((L) => ({ id: L.s ? L.s.id : null, f: L.s ? L.s.f : null, role: L === top ? "top" : under.includes(L) ? "under" : L.s ? "ready" : "free", alpha: L.alpha, z: +L.v.style.zIndex || 0, paused: L.v.paused, ok: L.ok, time: L.v.currentTime, dropped: L.s && L.v.getVideoPlaybackQuality ? L.v.getVideoPlaybackQuality().droppedVideoFrames : 0 })),
      urls: [...store.values()].filter((s) => s.url).length, fetching: busy, videos: layers.length, inPage: el.querySelectorAll("video").length, kept: [...store.keys()],
      quality: layers.reduce((q, L) => { const g = L.s && L.v.getVideoPlaybackQuality && L.v.getVideoPlaybackQuality(); if (g) { q.dropped += g.droppedVideoFrames; q.total += g.totalVideoFrames; } return q; }, { dropped: seen.dropped, total: seen.total }) }),
  });

  // ---- Setting out: the list of clips, then the intro, whole; then its first frame. The falls' loop comes while the intro plays (it holds its last frame if that loop is late) ----
  try {
    if (!document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"')) throw new Error("this browser cannot play the film");
    const r = await fetch(base + manifest, { cache: "no-cache" }); if (!r.ok) throw new Error(`${manifest}: ${r.status}`);
    man = await r.json(); fps = man.fps || 30;
    if (!usable(fmt)) fmt = fmt === "tall" ? "wide" : "tall";
    if (!usable(fmt)) throw new Error("the film is incomplete");
    F = man.formats[fmt];
    const first = [load(fmt, "intro")]; let last = 0;
    const count = () => { const t = performance.now(); if (t - last < 100) return; last = t; built(Math.min(.99, first.reduce((n, s) => n + s.got, 0) / Math.max(1, first.reduce((n, s) => n + (s.size || 2e6), 0)))); };
    for (const s of first) s.count = count;
    await Promise.all(first.map((s) => s.p));
    if (view.lost) return view;
    built(1);
    go("intro", 0, 0);
    setTimeout(() => { if (!isReady) fail(new Error("the film did not start")); }, 20000);
  } catch (e) { fail(e); }
  return view;
};
