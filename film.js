// Rishipeetam: the walk as a film (round 34), for the devices that should not draw the cave themselves. The walk was filmed in advance at full quality
// (tools/film.py makes the clips, film/manifest.json lists them), so every visitor sees the same walk and no device has to work for it: it only plays a video.
// window.makeFilm(el, { base, manifest, built }) gives a view with the names main.js uses for the 3D view (ready, render, resize, now, firstStop, stop ...), and two more:
//   drive: null, or the page position (0..1 through the walk) the page must show right now. main.js scrolls the page there, and while it is not null holds the visitor's
//   own wheel, touch and keys and passes them on as intent(+1) (on) or intent(-1) (back). The film then walks to the next stop, or goes back to the last.
// The clips: intro (through the forest to the falls); stop0..stop9, a loop at each stop (the falls, the seven rishis, the Siddha, the open bundle); walk0..walk7, from stop k
// to stop k+1; change (the Siddha turns to light, the bundle lands and opens); round (the eye goes round the bundle, moved by the page below the walk, never played).
// Each clip is fetched whole and played from memory; only the clips near the visitor are kept. A walk ends exactly where its stop's loop begins, so that join is cut
// without a crossfade; leaving a stop, going back, and a jump of the page are crossfades, in which only the light of the fires changes.
// Round 35: the film comes in two sharpnesses from the same recording (manifest v2: "hd" and "sd", frame for frame alike, so a clip of one may follow a clip of the other).
// Each clip is fetched in the tier chosen when it is asked for: the sharper one, unless the visitor saves data, the line is too slow for it, the device would not play it
// smoothly, or the screen is too small to show the difference. And the lens grain of the 3D view, which the film is recorded without, is laid back over the pictures.
window.makeFilm = async (el, { base = "film/", manifest = "manifest.json", built = () => {} } = {}) => {
  const TALL = "(max-width:760px),(max-aspect-ratio:1/1)"; // phones and upright tablets get the tall film; keep in step with main.js's stacked
  const LEAVE = .35, BACK = .5, ON = .25, SWAP = .25; // crossfades, in seconds: out of a stop's loop; back, or after a jump; from a walk into the next one asked for; between the wide and the tall film
  const NEAR = .002; // how far the page may be from where the film put it before that counts as a move of the visitor's own (the scrollbar, a link)
  const AHEAD = 2; // seconds before the end of a walk that the loop it leads into is made ready
  const FAST = 3, FILMED = 1.15; // a walk catches up as the 3D does (cave3d.js, stride): the further ahead the visitor has asked, the faster it plays, up to three times its pace, and it slows to its own pace before a stop. FILMED: the walks were filmed 15% slower than the 3D's easy pace (tools/film.py)
  const SEQ = ["intro", "stop0"]; for (let k = 0; k < 8; k++) SEQ.push(`walk${k}`, `stop${k + 1}`); SEQ.push("change", "stop9", "round"); // the clips in the order of the walk
  const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype; // tells when each frame reaches the screen, so a clip is followed exactly at its last frame
  const UNLOCK = ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown", "wheel"]; // where playing was refused, the visitor's first touch of any kind starts it
  const GRAIN = 512; // the grain's tile, in device pixels
  const SLOW = /^(slow-2g|2g|3g)$/; // lines too slow for the sharper tier, as the browser names them
  const smooth = (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
  const kindOf = (id) => id === "intro" ? "intro" : id === "change" ? "change" : id === "round" ? "scrub" : id[0] === "s" ? "loop" : "walk";
  const stopOf = (id) => id === "intro" ? 0 : id === "change" ? 8 : id === "round" ? 9 : +id.slice(4); // the stop a clip stands at, or sets out from
  if (base && !base.endsWith("/")) base += "/";
  const addr = (p) => /^(\/|[a-z][a-z0-9+.-]*:)/i.test(p) ? p : base + p; // a file's address: in the film's folder, unless the manifest gives it one of its own (the preview keeps some clips in the link's file store)

  const now = { p: 0, u: 0, z: 0, step: 0, soaked: 0, here: 0, breath: 0, phase: 0, change: 0, thuds: 0, strikes: 0, opened: 0, IN: 0, fires: [] }; // the current frame's data, as the 3D view's now
  let ok, no; const ready = new Promise((a, b) => { ok = a; no = b; }); ready.catch(() => {}); // main.js awaits it a little later; meanwhile a failure is not reported as unhandled
  const view = { film: true, forest: true, lost: false, ready, now, introAt: 0, drive: null, canvas: el, stats: { dpr: 1, triangles: 0, calls: 0 }, clip: "", frame: 0 };
  let man = null, F = null, fps = 30, fmt = matchMedia(TALL).matches ? "tall" : "wide", wantFmt = "";
  let stopped = false, hidden = document.hidden, idle = false, blocked = false, armed = false, started = false, isReady = false, lastRender = 0, pace = 1, paceT = 0; const fastCap = { wide: FAST, tall: FAST }; // pace: how fast the walk on top plays; fastCap: the most this device keeps up with
  let top = null, under = [], cur = null, pend = null, queue = 0, wantOn = 0, jumpTo, opened = false, atEnd = false, sent = null, sent2 = null, Z = 1, busy = 0;
  let lastIn = 0, tookIn = 0, inDir = 0;
  let save = false, guess = false, slow = false, px = { w: 0, h: 0 }, rate = 0, rates = [], need = 0, chosen = { tier: "", why: [] }, walkDrops = null; const weak = { wide: false, tall: false }; // why the lower tier: the visitor saves data; the browser's guess of the line, until it is measured; the line, measured too slow for what was asked; the device (per film); the screen's size in device pixels
  const store = new Map(), layers = [], seen = { dropped: 0, total: 0 }; // store: the clips fetched ("wide/walk3" → its object URL and frame data); layers: the video elements
  const fail = (e) => { // a clip that cannot be fetched or played even the second time: main.js then shows the photograph
    if (view.lost || stopped) return;
    view.lost = true; for (const L of layers) L.v.pause(); grainOn();
    console.info("The filmed walk is not available.", e && e.message); // main.js says what shows instead
    if (!isReady) no(e || new Error("film"));
  };

  // ---- Fetching: each clip whole (its video and its frame data), kept as an object URL while it is near the visitor ----
  const has = (id) => { const s = store.get(fmt + "/" + id); return !!(s && s.ok); };
  const entry = (k) => Math.round((F.clips[`stop${k}`].entry || 0) * fps) / fps; // where a stop's loop starts: just after the frames that the walk into it ends with
  const tierList = (f) => { const T = man.formats[f].tiers; return T ? Object.keys(T) : [""]; }; // in the order of preference; a v1 manifest has one tier, ""
  const tierInfo = (f, t) => (man.formats[f].tiers || {})[t] || {};
  const lowOf = (f) => { const L = tierList(f); return L[L.length - 1]; };
  const kbpsOf = (f, t) => tierInfo(f, t).kbps || 0;
  const fileOf = (c, t) => c.files && c.files[t] ? c.files[t] : { file: c.file, bytes: c.bytes };
  const codecOf = (t, i) => i.codec || (t === "hd" ? "avc1.64002A" : "avc1.640028"); // H.264 High: level 4.2 for 1080p at 60 frames a second, 4.0 for the smaller tier
  const small = (f) => { const L = tierList(f), lo = tierInfo(f, lowOf(f)); return L.length > 1 && px.w > 0 && px.w <= (lo.w || 0) * 1.1 && px.h <= (lo.h || 0) * 1.1; }; // the screen shows no more than the lower tier holds
  const needOf = (f, id, t) => { const c = man.formats[f].clips[id], b = fileOf(c, t).bytes || 0; return (c.frames > 0 && b > 0 ? b * 8 * fps / c.frames / 1000 : kbpsOf(f, t)) * (kindOf(id) === "walk" ? 2 : 1); }; // the kbit/s a clip takes to come as fast as it plays (the forest's clips take far more than the cave's; a walk mostly plays faster than its own pace)
  const pick = (f, id) => { // the tier for this clip, and why not the sharper: [tier, why]
    const L = tierList(f), hi = L[0], lo = L[L.length - 1]; if (L.length < 2) return [hi, []];
    const why = [save && "save-data", guess && "guess", weak[f] && "device", small(f) && "screen"].filter(Boolean); if (why.length) return [lo, why];
    if (!rates.length) return [hi, []]; // nothing measured yet
    const n = needOf(f, id, hi), r = rates[rates.length - 1];
    if (slow) return rates.length === 2 && rates[0] > 3 * n && rates[1] > 3 * n ? [hi, []] : [lo, ["line"]]; // after a slow line, the sharper tier again only when the line is plainly fast enough for it, twice running
    return r >= 1.3 * n ? [hi, []] : [lo, ["line"]];
  };
  const sizeUp = (w, h) => { const d = devicePixelRatio || 1; if (w > 0 && h > 0) px = { w: Math.round(w * d), h: Math.round(h * d) }; };
  const usable = (f) => {
    const M = man && man.formats && man.formats[f]; if (!M || !M.clips || !M.stops || M.stops.length < 10) return false;
    const L = M.tiers ? Object.keys(M.tiers) : [""]; return SEQ.every((id) => { const c = M.clips[id]; return !!(c && c.data && L.every((t) => fileOf(c, t).file)); });
  };
  // ---- How fast the clips come: all the fetches together (two run at once), leaving out what the browser already had in its cache. Each clip asked for comes in the sharper tier
  // when the last measurement is 1.3 times what that clip itself takes (its bytes over its seconds). Once the line has been too slow for a clip asked for, the sharper tier comes
  // again only when it is 3 times what the clip takes, twice running. The browser's own word that the line is slow (2g, 3g) counts only until the line is measured ----
  const meter = { n: 0, t: 0, bytes: 0, ms: 0, win: 0 };
  const run = (t) => { if (meter.n > 0) meter.ms += t - meter.t; meter.t = t; };
  const judge = (k) => { // need: what the clip asked for last takes, in the tier it was asked in
    rate = Math.round(k); rates = [...rates, rate].slice(-2); guess = false; // measured: the browser's guess no longer counts
    if (need && k < 1.3 * need) slow = true;
  };
  const measure = (end) => { // a measurement once enough has come: every two seconds of fetching, or at the end of a burst of fetches (one that came in a moment says the line is fast); a little is too little to tell
    if (meter.bytes >= 262144 && (meter.ms >= 2000 || end)) judge(meter.bytes * 8 / Math.max(50, meter.ms));
    else if (!end) return;
    meter.bytes = meter.ms = 0; meter.win++;
  };
  const whole = async (url, s) => {
    const r = await fetch(url, { signal: s.ctl.signal });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const n = +r.headers.get("content-length"); if (n > 0 && !r.headers.get("content-encoding")) s.size = n;
    if (!r.body || !r.body.getReader) return r.blob();
    const parts = [], read = r.body.getReader(), t0 = performance.now(); let mine = 0, wb = 0, win = meter.win; // wb: what this fetch has added to the measurement under way
    run(t0); meter.n++;
    try {
      for (;;) {
        const { done, value } = await read.read(); if (done) break;
        parts.push(value); s.got += value.length; if (s.count) s.count();
        run(performance.now()); if (win !== meter.win) { win = meter.win; wb = 0; }
        meter.bytes += value.length; wb += value.length; mine += value.length; measure(false);
      }
    } finally { run(performance.now()); meter.n--; }
    const e = performance.getEntriesByName && performance.getEntriesByName(new URL(url, location.href).href).pop(), ms = performance.now() - t0;
    if (e ? e.transferSize === 0 && e.decodedBodySize > 0 : mine > 65536 && mine * 8 / Math.max(1, ms) > 4e5) { if (win === meter.win) meter.bytes = Math.max(0, meter.bytes - wb); } // the browser had it already: that says nothing of the line
    if (!meter.n) measure(true);
    return new Blob(parts, { type: "video/mp4" });
  };
  const rowsOf = (d, c) => { const fields = d.fields || [], rows = d.rows || []; return { fields, rows, n: Math.max(1, Math.min(rows.length, c.frames || rows.length)), U: fields.indexOf("u"), IN: d.IN || 0, fires: d.fires || [], fired: fields.includes("fires") }; };
  const load = (f, id, want) => { // want: the tier, if it is not to be chosen
    const key = f + "/" + id; let s = store.get(key); if (s) return s;
    const c = man.formats[f].clips[id], [tier, why] = want ? [want, ["line"]] : pick(f, id), file = fileOf(c, tier); // the tier is chosen now, for this clip; clips fetched before keep theirs
    if (slow && tier === tierList(f)[0]) slow = false; // the line is fast again
    need = needOf(f, id, tier); chosen = { tier, why };
    s = { key, f, id, c, tier, file: file.file, url: "", d: null, ok: false, got: 0, size: file.bytes || 0, ctl: new AbortController(), count: null, again: false, gone: false };
    store.set(key, s); busy++;
    s.p = (async () => {
      for (let tries = 0; ; tries++) {
        try {
          const json = fetch(addr(c.data), { signal: s.ctl.signal }).then((r) => { if (!r.ok) throw new Error(`${c.data}: ${r.status}`); return r.json(); });
          const [blob, d] = await Promise.all([whole(addr(s.file), s), json]);
          if (s.gone) return;
          s.url = URL.createObjectURL(blob); s.d = rowsOf(d, c); s.ok = true; return;
        } catch (e) {
          if (s.gone || stopped) return;
          if (tries) { const lo = lowOf(f), g = fileOf(c, lo); if (s.tier === lo || !g.file) throw e; s.tier = lo; s.file = g.file; s.size = g.bytes || 0; weak[f] = true; tries = -1; } // once more after a moment; then the lighter tier (and for the clips after it too), if this was the sharper; then the film is lost
          s.got = 0; await new Promise((r) => setTimeout(r, 800));
        }
      }
    })().finally(() => { busy--; if (!stopped && (!s.gone || isReady)) { tend(); kick(); } }); // a fetch let go frees its place too: else a jump while two clips were coming would leave the clip asked for never fetched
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

  // ---- The lens grain. The 3D view lays a fine grain over its picture, a new one every frame; the film is recorded without it (grain costs a film its sharpness), so it is laid back
  // on here: a tile of noise, one value for each device pixel around mid-grey, blended over the videos by "overlay", which moves mid-tones by about 1% and leaves black black.
  // An animation that the compositor runs by itself puts the tile somewhere else every sixtieth of a second, so it costs the page nothing per frame; where motion is reduced it stays still ----
  const reel = document.createElement("div"), grain = document.createElement("div"); reel.className = "reel"; grain.className = "grain"; el.append(reel, grain); // reel: the videos
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let grainUrl = "", grainDpr = 0, shake = null;
  const tile = () => {
    const c = document.createElement("canvas"); c.width = c.height = GRAIN; const g = c.getContext("2d"); if (!g || !c.toBlob) return;
    const d = g.createImageData(GRAIN, GRAIN), a = d.data;
    const P = [.03, .18, .38, .5, .62, .82, .97, 1]; // how often each value from 124 to 131 comes: even about 127.5, so nothing is lightened or darkened, and as strong on the screen as the 3D view's grain
    for (let i = 0; i < a.length; i += 4) { const r = Math.random(); let v = 124; while (r >= P[v - 124]) v++; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    c.toBlob((b) => { if (stopped || !b) return; grainUrl = URL.createObjectURL(b); grain.style.backgroundImage = `url(${grainUrl})`; lay(); }, "image/png");
  };
  const lay = () => { // sized for this screen's device pixels, and set moving
    if (!grainUrl || stopped) return;
    const d = devicePixelRatio || 1;
    if (d !== grainDpr) { grainDpr = d; const g = GRAIN / d; Object.assign(grain.style, { width: `calc(100% + ${g}px)`, height: `calc(100% + ${g}px)`, backgroundSize: `${g}px ${g}px` }); if (shake) { shake.cancel(); shake = null; } }
    if (calm.matches) { if (shake) { shake.cancel(); shake = null; } }
    else if (!shake && grain.animate) { // 600 places, a sixtieth of a second each, whole device pixels apart, so the tile is never smeared
      const k = []; for (let i = 0; i < 600; i++) k.push({ transform: `translate3d(${-Math.floor(Math.random() * GRAIN) / d}px,${-Math.floor(Math.random() * GRAIN) / d}px,0)`, easing: "step-end" });
      k.push({ transform: k[0].transform }); shake = grain.animate(k, { duration: 10000, iterations: Infinity });
    }
    grainOn();
  };
  const grainOn = () => { const on = started && !stopped && !view.lost; el.classList.toggle("grainy", on); if (shake) { if (on && !idle && !hidden) shake.play(); else shake.pause(); } }; // shown with the film; still while the film rests
  if (calm.addEventListener) calm.addEventListener("change", lay);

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
    reel.append(v); layers.push(L); return L;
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
    const v = L.v; L.s = s; L.at = at; L.to = at > 0 ? at + .02 / fps : 0; L.ok = L.go = L.scrub = L.done = L.ending = L.near = L.fast = false; L.pf = L.pt = 0; L.pl = null; v.playbackRate = 1; L.mt = at; L.shown = Math.round(at * fps); L.want = -1;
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
  const catchUp = (g) => Math.max(1, 1 + .6 * Math.max(0, g - .8) + .7 * Math.max(0, g - 5)); // the 3D's pace with g seconds of easy walking still to go (cave3d.js, stride)
  const ahead = (i) => { // seconds of film still to walk: the rest of this walk, and the walks asked for after it (not the change: that keeps its own time)
    let sec = Math.max(0, top.s.d.n - 1 - i) / fps; const k = cur.k, q = pend ? 0 : queue;
    for (let j = 1; j <= q && k + j < 8; j++) { const c = F.clips[`walk${k + j}`]; if (c) sec += c.frames / fps; }
    return sec;
  };
  const shownAt = (L, m) => { // a frame of this element has reached the screen
    if (!L.s) return;
    L.mt = m.mediaTime;
    if (L === top && L.go && !L.v.paused && !hidden && !idle && cur && cur.kind === "walk") { const n = m.presentedFrames, at = m.presentationTime; if (L.pl != null && at - L.tl < 250) { L.pf += n - L.pl; L.pt += (at - L.tl) / 1000; } L.pl = n; L.tl = at; } // the frames that reached the screen while a walk played (by the count the browser keeps: on a phone, at speed, it calls back for only every other frame), and over how long, leaving out pauses
    if (L === top && !L.scrub && !L.ending && Math.round(m.mediaTime * fps) >= L.s.d.n - 1) { // its last frame: the next clip (or the loop's twin) follows when that frame's time is over
      L.ending = true; const at = m.expectedDisplayTime + 1000 / fps / Math.max(.25, L.v.playbackRate || 1) - 12;
      const tick = (t) => { if (!L.ending || L !== top || stopped) return; if (t < at) requestAnimationFrame(tick); else if (L.loop) wrap(L); else end(L); };
      requestAnimationFrame(tick);
    }
  };
  const broke = (L) => { // a clip that will not play is fetched again once; the second time the film is lost
    const s = L.s; if (!s || stopped || view.lost) return;
    if (s.again) return fail(new Error(`${s.file} cannot be played`));
    s.again = true; L.ok = false; const v = L.v; v.removeAttribute("src"); v.load(); v.src = s.url;
  };
  const play = (L) => { const r = L.v.play(); if (r && r.then) r.then(() => { if (!blocked) disarm(); }, (e) => { if (e && e.name === "NotAllowedError") { blocked = true; arm(); } }); };
  const syncPlay = () => { // playing: the clip on top and, while it fades in, the one under it; never while the page is hidden, or not drawn (a page of the site is open over the walk)
    for (const L of layers) { const want = !!L.s && L.go && L.ok && started && !hidden && !idle && !stopped && !view.lost; if (want && L.v.paused && !blocked) play(L); else if (!want && !L.v.paused) L.v.pause(); }
  };
  const unlock = () => { blocked = false; syncPlay(); }; // inside the visitor's own gesture, where playing is allowed
  const arm = () => { if (armed || stopped) return; armed = true; for (const e of UNLOCK) addEventListener(e, unlock, { capture: true, passive: true }); };
  const disarm = () => { if (!armed) return; armed = false; for (const e of UNLOCK) removeEventListener(e, unlock, { capture: true }); };
  const vis = () => { hidden = document.hidden; syncPlay(); grainOn(); };
  document.addEventListener("visibilitychange", vis);
  const watch = setInterval(() => { if (started && !idle && !stopped && performance.now() - lastRender > 800) { idle = true; syncPlay(); grainOn(); } }, 400); // main.js has stopped drawing: the film rests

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
    L.q0 = null; if (cur.kind === "walk" && tierList(fmt).length > 1 && L.s.tier === tierList(fmt)[0] && L.v.getVideoPlaybackQuality) { const q = L.v.getVideoPlaybackQuality(); L.q0 = [q.droppedVideoFrames, q.totalVideoFrames]; } // a walk in the sharper tier: are its frames kept up with?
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
    if (RVFC && cur.kind === "walk" && L.pt > 1.5) { const shown = L.pf / L.pt; walkDrops = [L.s.id, Math.round(shown), L.s.tier, Math.round(L.v.playbackRate * 100) / 100]; if (shown < 48) { if (tierList(L.s.f).length > 1 && L.s.tier === tierList(L.s.f)[0]) weak.wide = weak.tall = true; else fastCap.wide = fastCap.tall = Math.max(1.5, fastCap[L.s.f] - .75); } } // too few frames reached the screen: the device could not keep up, so further clips come in the lower tier (or, already there, play less fast)
    else if (L.q0 && !L.fast) { const q = L.v.getVideoPlaybackQuality(), d = q.droppedVideoFrames - L.q0[0], n = q.totalVideoFrames - L.q0[1]; walkDrops = [L.s.id, d, n]; if (n >= 30 && d > n * .05) weak.wide = weak.tall = true; } // without frame callbacks: dropped frames, of a walk that kept its own pace
    L.q0 = null;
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
      lastRender = performance.now(); if (idle) { idle = false; syncPlay(); grainOn(); }
      if (!started) { started = true; grainOn(); if (wantFmt && wantFmt !== fmt) swap(wantFmt); if (p > NEAR || intro >= 1) begin(p); syncPlay(); }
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
        { const dt = Math.min(.1, Math.max(0, (t - (paceT || t)) / 1000)), walking = cur.kind === "walk" && top.go && !top.v.paused; paceT = t;
          const want = walking ? Math.min(fastCap[top.s.f] || FAST, catchUp(ahead(i) / FILMED)) : 1; pace += (want - pace) * (1 - Math.exp(-dt * 6)); if (Math.abs(pace - want) < .01) pace = want;
          const r = cur.kind === "walk" ? pace : 1; if (Math.abs(top.v.playbackRate - r) > .01) top.v.playbackRate = r; if (r > 1.05) top.fast = true; } // a walk asked on from a stop sets out, quickens and slows again into the next stop; one asked on again during it keeps the pace into the next walk
        if (cur.kind === "intro") view.introAt = Math.min(.999, i / Math.max(1, d.n - 1));
        if (!top.near && !top.scrub && d.n - i <= AHEAD * fps * Math.max(1, top.v.playbackRate)) { top.near = true; standbys(); }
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
      sizeUp(w, h); lay(); // the grain follows the device pixels (a zoom changes them)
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
      if (shake) shake.cancel(); shake = null; if (grainUrl) URL.revokeObjectURL(grainUrl); grainUrl = ""; if (calm.removeEventListener) calm.removeEventListener("change", lay); el.classList.remove("grainy"); reel.remove(); grain.remove();
    },
    debug: () => ({ fmt, tier: chosen.tier, why: chosen.why, slow, guess, rate, rates, need: Math.round(need), px, walkDrops, pace: Math.round(pace * 100) / 100, fastCap: { ...fastCap },
      tiers: Object.fromEntries([...store.values()].map((s) => [s.key, s.tier])), grain: { on: el.classList.contains("grainy"), moving: shake ? shake.playState : "none", dpr: grainDpr, tile: !!grainUrl },
      cur: cur && cur.id, pend: pend && pend.id, queue, wantOn, jumpTo, opened, blocked, idle, hidden, started, drive: view.drive, frame: view.frame,
      layers: layers.map((L) => ({ id: L.s ? L.s.id : null, f: L.s ? L.s.f : null, tier: L.s ? L.s.tier : null, role: L === top ? "top" : under.includes(L) ? "under" : L.s ? "ready" : "free", alpha: L.alpha, z: +L.v.style.zIndex || 0, paused: L.v.paused, ok: L.ok, time: L.v.currentTime, dropped: L.s && L.v.getVideoPlaybackQuality ? L.v.getVideoPlaybackQuality().droppedVideoFrames : 0 })),
      urls: [...store.values()].filter((s) => s.url).length, fetching: busy, videos: layers.length, inPage: el.querySelectorAll("video").length, kept: [...store.keys()],
      quality: layers.reduce((q, L) => { const g = L.s && L.v.getVideoPlaybackQuality && L.v.getVideoPlaybackQuality(); if (g) { q.dropped += g.droppedVideoFrames; q.total += g.totalVideoFrames; } return q; }, { dropped: seen.dropped, total: seen.total }) }),
  });

  // The tier to set out in: the sharper, unless the visitor saves data, the browser knows the line to be slow, or this device says it would not decode it smoothly (or at all)
  const choose = async () => {
    const c = navigator.connection;
    if (c) { save = !!c.saveData; if (SLOW.test(c.effectiveType || "")) guess = true; } // only the browser's plain word that the line is slow: its figure for the speed is often far too low on a fast line, and the intro's own fetch tells within 1.5 s
    await Promise.all(["wide", "tall"].filter(usable).map(async (f) => {
      const L = tierList(f); if (L.length < 2) return;
      const t = tierInfo(f, L[0]), type = `video/mp4; codecs="${codecOf(L[0], t)}"`;
      if (!document.createElement("video").canPlayType(type)) { weak[f] = true; return; }
      const mc = navigator.mediaCapabilities; if (!mc || !mc.decodingInfo || !t.w || !t.h) return;
      try {
        const r = await Promise.race([mc.decodingInfo({ type: "file", video: { contentType: type, width: t.w, height: t.h, bitrate: Math.round((t.kbps || 8000) * 1000), framerate: fps } }), new Promise((ok) => setTimeout(ok, 1000, null))]);
        if (r && (!r.supported || !r.smooth)) weak[f] = true;
      } catch (e) { weak[f] = false; } // no answer: as if it could
    }));
  };

  // ---- Setting out: the list of clips, then the intro, whole; then its first frame. The falls' loop comes while the intro plays (it holds its last frame if that loop is late) ----
  try {
    if (!document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"')) throw new Error("this browser cannot play the film");
    const r = await fetch(base + manifest, { cache: "no-cache" }); if (!r.ok) throw new Error(`${manifest}: ${r.status}`);
    man = await r.json(); fps = man.fps || 30;
    if (!usable(fmt)) fmt = fmt === "tall" ? "wide" : "tall";
    if (!usable(fmt)) throw new Error("the film is incomplete");
    F = man.formats[fmt];
    sizeUp(el.clientWidth || innerWidth, el.clientHeight || innerHeight); await choose(); tile();
    let first = [load(fmt, "intro")], last = 0, shown = 0; const t0 = performance.now();
    const count = () => { const t = performance.now(); if (t - last < 100) return; last = t; shown = Math.max(shown, Math.min(.99, first.reduce((n, s) => n + s.got, 0) / Math.max(1, first.reduce((n, s) => n + (s.size || 2e6), 0)))); built(shown); };
    for (const s of first) s.count = count;
    const all = () => Promise.all(first.map((s) => s.p));
    if (!(await Promise.race([all().then(() => true, () => true), new Promise((ok) => setTimeout(ok, 1500, false))])) && !view.lost && first[0].tier !== lowOf(fmt)) {
      const s = first[0], spent = performance.now() - t0;
      if (!s.ok && (s.got <= 0 || spent * (s.size || 4e6) / s.got > 6000)) { drop(s); first = [load(fmt, "intro", lowOf(fmt))]; for (const x of first) x.count = count; } // too slow for the walk to set out soon: the intro in the lower tier (what follows, as the line is measured)
    }
    await all();
    if (view.lost) return view;
    built(1);
    go("intro", 0, 0);
    setTimeout(() => { if (!isReady) fail(new Error("the film did not start")); }, 20000);
  } catch (e) { fail(e); }
  return view;
};
