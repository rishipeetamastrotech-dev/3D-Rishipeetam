// Rishipeetam: the walk as a film (round 34), for the devices that should not draw the cave themselves. The walk was filmed in advance at full quality
// (tools/film.py makes the clips, film/manifest.json lists them), so every visitor sees the same walk and no device has to work for it: it only plays a video.
// window.makeFilm(el, { base, manifest, built }) gives a view with the names main.js uses for the 3D view (ready, render, resize, now, firstStop, stop ...).
// Round 36 (the owner: "I want the exact experience I get on a powerful pc 3d ... exact time & exact experience"): the page scrolls as it does over the 3D, and the film
// moves its own walker exactly as cave3d.js moves the 3D's (the same effort table, from the take, and the same stride), so the same scrolling brings the visitor to the
// same place at the same moment. It shows the frame that was filmed at that place: every walk says, frame by frame, where its walker stood ("at", in seconds of easy
// walking, and "mv", how far the eye had gone along its path). The video plays faster or slower so that its frame keeps up with the walker, waits when he stands
// still, and jumps ahead when he hurries further than the device can play. Going back plays the walks that were filmed going back (walk0b ... walk7b), so time goes
// on as in the 3D. Where the eye stands at a stop (closer than a centimetre), the stop's loop plays, so the torches and the water live while the visitor looks.
// The clips: intro (through the forest to the falls); stop0..stop9, a loop at each stop (the falls, the seven rishis, the Siddha, the open bundle); walk0..walk7, from stop k
// to stop k+1, and walk0b..walk7b back from stop k+1 to stop k; change (the Siddha turns to light, the bundle lands and opens); round (the eye goes round the bundle,
// moved by the page below the walk, never played). Each clip is fetched whole and played from memory; only the clips near the visitor are kept.
// Round 35: the film comes in two sharpnesses from the same recording (manifest v2: "hd" and "sd", frame for frame alike, so a clip of one may follow a clip of the other).
// Each clip is fetched in the tier chosen when it is asked for: the sharper one, unless the visitor saves data, the line is too slow for it, the device would not play it
// smoothly, or the screen is too small to show the difference. And the lens grain of the 3D view, which the film is recorded without, is laid back over the pictures.
window.makeFilm = async (el, { base = "film/", manifest = "manifest.json", built = () => {} } = {}) => {
  const TALL = "(max-width:760px),(max-aspect-ratio:1/1)"; // phones and upright tablets get the tall film; keep in step with main.js's stacked
  const LEAVE = .35, BACK = .5, TURN = .2, JUMP = .1, ARRIVE = .4, SWAP = .25; // crossfades, in seconds: out of a stop's loop into a walk; back to a stop after a jump of the page; turning round in a walk; a jump ahead in the same walk; the end of a walk back into its stop's loop; between the wide and the tall film
  const NEAR = .002; // how close to the end of the page counts as there
  const AHEAD = 2; // seconds before the end of a clip that the loop it leads into is made ready
  const EPS = .01; // closer than this (metres along the eye's path, a radian of turn counting as a metre) the eye stands at the stop: its loop shows
  const TAU = .25; // the video aims at where the walker will be this many seconds on: it keeps pace with him, and makes up a lag within about this time
  const MINR = .0625, CAP0 = 4, CAPMAX = 8; // the slowest a video may play (the browser's own limit); how much faster than filmed it may play at first, and at most once the device has shown it keeps every frame
  const SEQ = ["intro", "stop0"]; for (let k = 0; k < 8; k++) SEQ.push(`walk${k}`, `stop${k + 1}`); SEQ.push("change", "stop9", "round"); for (let k = 0; k < 8; k++) SEQ.push(`walk${k}b`); // every clip
  const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype; // tells when each frame reaches the screen, so a clip is followed exactly at its last frame
  const UNLOCK = ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown", "wheel"]; // where playing was refused, the visitor's first touch of any kind starts it
  const GRAIN = 512; // the grain's tile, in device pixels
  const SLOW = /^(slow-2g|2g|3g)$/; // lines too slow for the sharper tier, as the browser names them
  const smooth = (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
  const numOf = (id) => parseInt(id.replace(/\D/g, ""), 10);
  const baseOf = (id) => id.endsWith("~") ? id.slice(0, -1) : id; // "walk0~": walk0 filmed dry (the lens without its drops), the same frames
  const kindOf = (id) => (id = baseOf(id)) === "intro" ? "intro" : id === "change" ? "change" : id === "round" ? "scrub" : id[0] === "s" ? "loop" : id.endsWith("b") ? "back" : "walk";
  const stopOf = (id) => id === "intro" ? 0 : id === "change" ? 8 : id === "round" ? 9 : numOf(id); // a stop's number; a walk's (or a walk back's) own number k: it goes between stop k and stop k+1
  const arrivesAt = (c) => c.kind === "intro" ? 0 : c.kind === "walk" ? c.k + 1 : c.kind === "back" ? c.k : c.kind === "change" ? 9 : -1; // the stop a clip comes to
  const steered = (kind) => kind === "walk" || kind === "back" || kind === "change";
  if (base && !base.endsWith("/")) base += "/";
  const addr = (p) => /^(\/|[a-z][a-z0-9+.-]*:)/i.test(p) ? p : base + p; // a file's address: in the film's folder, unless the manifest gives it one of its own (the preview keeps some clips in the link's file store)

  const now = { p: 0, u: 0, z: 0, step: 0, soaked: 0, here: 0, breath: 0, phase: 0, change: 0, thuds: 0, strikes: 0, opened: 0, IN: 0, fires: [] }; // the current frame's data, as the 3D view's now
  let ok, no; const ready = new Promise((a, b) => { ok = a; no = b; }); ready.catch(() => {}); // main.js awaits it a little later; meanwhile a failure is not reported as unhandled
  const view = { film: true, forest: true, lost: false, ready, now, introAt: 0, drive: null, canvas: el, stats: { dpr: 1, triangles: 0, calls: 0 }, clip: "", frame: 0 };
  let man = null, F = null, fps = 30, fmt = matchMedia(TALL).matches ? "tall" : "wide", wantFmt = "";
  let stopped = false, hidden = document.hidden, idle = false, blocked = false, armed = false, started = false, isReady = false, lastRender = 0, lastT = 0, lastStand = 0, cap = CAP0, plan = null, seekT = .1, dry = { id: "", on: false, still: 0, fade: 1, done: false }, dryL = null; // seekT: how long this device takes, in seconds, to show a clip from a new frame (measured as it goes), so that a jump lands where the walker is by then
  let top = null, under = [], cur = null, pend = null, opened = false, atEnd = false, Z = 1, busy = 0;
  let save = false, guess = false, slow = false, px = { w: 0, h: 0 }, rate = 0, rates = [], need = 0, chosen = { tier: "", why: [] }, keptUp = null; const weak = { wide: false, tall: false }; // why the lower tier: the visitor saves data; the browser's guess of the line, until it is measured; the line, measured too slow for what was asked; the device (per film); the screen's size in device pixels
  const store = new Map(), layers = [], seen = { dropped: 0, total: 0 }; // store: the clips fetched ("wide/walk3" → its object URL and frame data); layers: the video elements
  const fail = (e) => { // a clip that cannot be fetched or played even the second time: main.js then shows the photograph
    if (view.lost || stopped) return;
    view.lost = true; for (const L of layers) L.v.pause(); grainOn();
    console.info("The filmed walk is not available.", e && e.message); // main.js says what shows instead
    if (!isReady) no(e || new Error("film"));
  };

  // ---- The walker: the 3D's own (cave3d.js, stride). The page says where he should be; he goes there at a walker's pace, faster the further behind he is. His place is
  // "at", seconds of easy walking from the start, read from the 3D's own table (the effort it takes to come to each point of the scrolling, filmed with the walk) ----
  let A = null, V = 0, dir = 1, changeState = 0, rearm = true, goalA = 0; // A: where he is (seconds of easy walking); V: how fast he goes; dir: the way he last went; changeState: 0 the Siddha sits, 1 he turns to light and the visitor is held, 2 the visitor goes on to the bundle, 3 it is open; rearm: after coming back from the open bundle, the change waits until he is back before the Siddha
  const W = () => F.walk;
  // dry: the walk whose lens is drying (id), whether its dry film is wanted (on), how long the walker has stood (still), and how long its drying takes (fade, seconds)
  const share = (p) => { const C = W().CAVE; return p < C ? p * .82 / C : .82 + (p - C) * .18 / (1 - C); }; // the first part of the scrolling leads through the cave, the rest belongs to the Siddha and the book
  const spent = (x, w = W()) => { const E = w.effort, n = w.PACES, e = Math.min(1, Math.max(0, x)) * n, i = Math.min(n - 1, Math.floor(e)); return E[i] + (E[i + 1] - E[i]) * (e - i); };
  const effortAt = (p) => spent(share(p));
  const shareOf = (a, w = W()) => { const E = w.effort, n = w.PACES; let lo = 0, hi = n; while (hi - lo > 1) { const m = lo + hi >> 1; if (E[m] <= a) lo = m; else hi = m; } return (lo + Math.min(1, Math.max(0, (a - E[lo]) / ((E[lo + 1] - E[lo]) || 1)))) / n; };
  const holdP = () => { const w = W(); return w.CAVE + (w.HOLDS - .82) * (1 - w.CAVE) / .18; }; // while the Siddha turns to light the visitor goes no further than this
  let AK = [], Atrig = 0, Aback = 0, Ahold = 0; // where each stop is, where the change begins, where going back undoes it, where the visitor is held
  const marks = () => { AK = F.stops.map((s) => effortAt(s.p)); const w = W(); Atrig = spent(w.CHANGE); Aback = spent(w.CHANGE - .006); Ahold = effortAt(holdP()); };
  const reach = (t) => { const x = A + V * t; return V >= 0 ? Math.min(x, Math.max(A, goalA)) : Math.max(x, Math.min(A, goalA)); }; // where the walker will be in t seconds at his present speed, but never past where he is going: braking, he is slower than his speed says
  const stride = (p, dt) => {
    const goal = goalA = effortAt(p); if (A === null) { A = goal; V = 0; return; }
    for (let left = dt; left > 1e-4; left -= .02) { const h = Math.min(left, .02), gap = goal - A, want = Math.sign(gap) * Math.min(Math.abs(gap) * 3.2, 1 + .6 * Math.max(0, Math.abs(gap) - .8) + .7 * Math.max(0, Math.abs(gap) - 5)); V += (want - V) * (1 - Math.exp(-h * 13)); A += V * h; if ((goal - A) * gap < 0) { A = goal; V = 0; } }
    if (V > .03) dir = 1; else if (V < -.03) dir = -1;
  };

  // ---- Fetching: each clip whole (its video and its frame data), kept as an object URL while it is near the visitor ----
  const has = (id) => { const s = store.get(fmt + "/" + id); return !!(s && s.ok); };
  const dataOf = (id) => { const s = store.get(fmt + "/" + id); return s && s.ok ? s.d : null; };
  const entry = (k) => Math.round((F.clips[`stop${k}`].entry || 0) * fps) / fps; // where a stop's loop starts: just after the frames that the walk into it ends with
  const tierList = (f) => { const T = man.formats[f].tiers; return T ? Object.keys(T) : [""]; }; // in the order of preference; a v1 manifest has one tier, ""
  const tierInfo = (f, t) => (man.formats[f].tiers || {})[t] || {};
  const lowOf = (f) => { const L = tierList(f); return L[L.length - 1]; };
  const kbpsOf = (f, t) => tierInfo(f, t).kbps || 0;
  const fileOf = (c, t) => c.files && c.files[t] ? c.files[t] : { file: c.file, bytes: c.bytes };
  const codecOf = (t, i) => i.codec || (t === "hd" ? "avc1.64002A" : "avc1.640028"); // H.264 High: level 4.2 for 1080p at 60 frames a second, 4.0 for the smaller tier
  const small = (f) => { const L = tierList(f), lo = tierInfo(f, lowOf(f)); return L.length > 1 && px.w > 0 && px.w <= (lo.w || 0) * 1.1 && px.h <= (lo.h || 0) * 1.1; }; // the screen shows no more than the lower tier holds
  const needOf = (f, id, t) => { const c = man.formats[f].clips[id], b = fileOf(c, t).bytes || 0; return (c.frames > 0 && b > 0 ? b * 8 * fps / c.frames / 1000 : kbpsOf(f, t)) * (steered(kindOf(id)) ? 2 : 1); }; // the kbit/s a clip takes to come as fast as it plays (the forest's clips take far more than the cave's; a walk is often walked faster than it was filmed)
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
    const M = man && man.formats && man.formats[f]; if (!M || !M.clips || !M.stops || M.stops.length < 10 || !M.walk || !M.walk.effort) return false;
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
  const rowsOf = (d, c) => { // the clip's frame data; for a walk, a walk back and the change, where its walker stands in each frame
    const fields = d.fields || [], rows = d.rows || [], n = Math.max(1, Math.min(rows.length, c.frames || rows.length));
    const SK = fields.indexOf("soaked"), wet = (r) => SK >= 0 && r[SK] > .01;
    const o = { ws: rows.findIndex(wet), we: rows.length - 1 - [...rows].reverse().findIndex(wet), fields, rows, n, U: fields.indexOf("u"), IN: d.IN || 0, fires: d.fires || [], fired: fields.includes("fires"), AT: fields.indexOf("at"), MV: fields.indexOf("mv") };
    if (o.AT >= 0 && o.MV >= 0) {
      const R = rows, M = o.MV, T = o.AT; o.mv0 = R[0][M]; o.mvE = R[n - 1][M];
      let i = 0; while (i < n - 1 && R[i + 1][M] - o.mv0 < EPS) i++; o.lead = i; // the first frames, in which the eye has not yet left the stop
      let j = n - 1; while (j > 0 && Math.abs(R[j - 1][T] - R[n - 1][T]) < 1e-4) j--; o.settle = j; // from here the walker stands where the clip ends: the rest is time (the lens dries, the eye comes still)
      const C = fields.indexOf("change"); if (C >= 0 && kindOf(c.id || "") === "change") { o.trig = Math.max(0, R.findIndex((r) => r[C] > 0)); const land = (W().land || 5.95) + .35; o.free = R.findIndex((r) => r[C] >= land); if (o.free < 0) o.free = o.trig; } // the change: where he begins to turn to light, and where the visitor may go on
    }
    return o;
  };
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
          s.url = URL.createObjectURL(blob); s.d = rowsOf(d, { ...c, id }); s.ok = true; return;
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
  // Kept near: what shows and what is asked for; in the walk, the stretch the walker is on (both ways, and its two stops), then the next stretch the way he goes; past the
  // Siddha, the change, the open bundle and the round. Two are fetched at a time, the nearest first. The rest is let go
  const tend = () => {
    if (!man || stopped || view.lost) return;
    const need = [], add = (id) => { if (F.clips[id] && !need.includes(id)) need.push(id); };
    if (pend) add(pend.id); if (cur) add(cur.id);
    if (!cur || cur.kind === "intro" || A === null) ["intro", "stop0", "walk0", "stop1", "walk0b"].forEach(add);
    else if (opened || cur.k === 9 && cur.kind !== "walk" && cur.kind !== "back") ["stop9", "round", "stop8", "change", "walk7b"].forEach(add);
    else if (A >= AK[8] || changeState > 0) ["stop8", "change", "stop9", "walk7b", "stop7", "round"].forEach(add);
    else {
      let k = 0; while (k < 7 && A >= AK[k + 1]) k++;
      if (dir >= 0) { add(`walk${k}`); add(`stop${k + 1}`); add(`stop${k}`); add(`walk${k}b`); add(k < 7 ? `walk${k + 1}` : "change"); add(k < 7 ? `stop${k + 2}` : "stop9"); }
      else { add(`walk${k}b`); add(`stop${k}`); add(`stop${k + 1}`); add(`walk${k}`); if (k > 0) { add(`walk${k - 1}b`); add(`stop${k - 1}`); } }
    }
    if (cur && steered(cur.kind)) add(baseOf(cur.id) + "~"); // the walk he is on, filmed dry: last, once the rest is here
    for (const L of layers) if (L.s && L.s.f === fmt) add(L.s.id);
    const keep = new Set(need.map((id) => fmt + "/" + id));
    for (const s of [...store.values()]) if (!keep.has(s.key) && !layers.some((L) => L.s === s)) drop(s);
    for (const id of need) { if (busy >= 2) break; if (!store.has(fmt + "/" + id)) { const w = id.endsWith("~") && store.get(fmt + "/" + baseOf(id)); load(fmt, id, w ? w.tier : undefined); } } // the dry film in the tier of the wet, so that one fades into the other unseen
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

  // ---- The pictures: a few video elements, stacked. On top the clip shown; under it, while a crossfade lasts, the one it leaves; unseen, the next ones made ready ----
  const make = () => {
    const v = document.createElement("video"), L = { v, s: null, at: 0, to: 0, ok: false, go: false, loop: false, scrub: false, alpha: 0, f0: 0, fl: 0, mt: 0, want: -1, shown: 0, done: false, ending: false, near: false, pf: 0, pt: 0, pl: null, tl: 0 };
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
    const v = L.v; L.s = s; L.at = at; L.to = at > 0 ? at + .02 / fps : 0; L.ok = L.go = L.scrub = L.done = L.ending = L.near = false; L.pf = L.pt = 0; L.pl = null; v.playbackRate = 1; L.mt = at; L.shown = Math.round(at * fps); L.want = -1;
    L.loop = s.c.kind === "loop"; v.loop = false; v.dataset.clip = s.id; v.style.zIndex = 0; v.style.opacity = 0; L.alpha = 0; // a loop goes round by its twin (wrap), never by itself
    if (v.getAttribute("src") !== s.url) v.src = s.url; else check(L);
  };
  const check = (L) => { // is it showing the frame it was asked for?
    const v = L.v; if (v.readyState < 1 || v.seeking) return;
    if (v.duration > 0 && L.to > v.duration - .5 / fps) L.to = Math.max(0, v.duration - .5 / fps);
    if (Math.abs(v.currentTime - L.to) > .001) { v.currentTime = L.to; return; }
    if (v.readyState >= 2) { L.ok = true; kick(); syncPlay(); }
  };
  const layerFor = (s, at, tol = 0) => { // a layer of this clip made ready at this second, or a little before it (tol): the walker's frame is soon reached from there
    let L = layers.find((l) => l.s === s && l !== top && !under.includes(l) && l.at <= at + 1e-6 && at - l.at <= tol + 1e-6);
    if (!L && (L = spare())) prep(L, s, at); return L;
  };
  const frameOf = (L) => L.scrub ? L.shown : RVFC ? Math.round(L.mt * fps) : Math.floor(L.v.currentTime * fps + .001);
  const shownAt = (L, m) => { // a frame of this element has reached the screen
    if (!L.s) return;
    L.mt = m.mediaTime;
    if (L === top && L.go && !L.v.paused && !hidden && !idle && cur && steered(cur.kind) && L.v.playbackRate > 1.05) { const n = m.presentedFrames, at = m.presentationTime; if (L.pl != null && at - L.tl < 250) { L.pf += n - L.pl; L.pt += (at - L.tl) / 1000; } L.pl = n; L.tl = at; } else L.pl = null; // the frames that reached the screen while a walk played faster than filmed (by the count the browser keeps: on a phone, at speed, it calls back for only every other frame), and over how long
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
  const go = (id, at, fade, tol = 0, timed = false) => { pend = { id, at, fade, tol, L: null, t0: performance.now(), timed }; tend(); kick(); }; // at: the second it starts from (or a function that gives it once the clip is here); tol: a layer made ready up to this much earlier will do
  const kick = () => {
    if (stopped || view.lost || !man) return;
    if (pend) {
      const s = store.get(fmt + "/" + pend.id);
      if (s && s.ok) {
        if (!pend.L) { if (typeof pend.at === "function") pend.at = pend.at(); pend.L = layerFor(s, pend.at, pend.tol); if (pend.L && pend.L.ok) pend.timed = false; } // one made ready before tells nothing of how long a seek takes
        if (pend.L && pend.L.ok) commit();
      }
    }
    standbys();
  };
  const commit = () => {
    const P = pend, L = P.L; pend = null;
    if (P.timed) seekT += (Math.min(.4, (performance.now() - P.t0) / 1000) - seekT) * .35;
    if (top) under.push(top);
    if (under.length > 2) { for (const l of under.splice(0, under.length - 2)) free(l); } // many changes at once: only the last two stay under it
    top = L; L.v.style.zIndex = ++Z; L.f0 = performance.now(); L.fl = P.fade * 1000; L.alpha = P.fade > 0 ? 0 : 1; L.v.style.opacity = L.alpha;
    cur = { id: L.s.id, kind: kindOf(L.s.id), k: stopOf(L.s.id) };
    L.scrub = cur.kind === "scrub"; L.go = !L.scrub && !steered(cur.kind); // a walk is set going by the walker (drive), so that it never runs a frame past where he stands
    if (cur.kind === "loop") opened = cur.k === 9; else if (cur.kind !== "scrub") opened = false; // the open bundle is open; elsewhere the frames say
    if (cur.k !== 9 || cur.kind === "walk" || cur.kind === "back") atEnd = false;
    if (cur.kind === "loop" && cur.k === 9) changeState = 3;
    if (cur.kind !== "intro") view.introAt = 1;
    if (!isReady && cur.kind === "intro") { isReady = true; ok(view); } // the intro's first frame is showing
    syncPlay();
    if (P.fade > 0 || !started) { tend(); kick(); }
    else setTimeout(() => { if (!stopped) { tend(); kick(); } }, 300); // a seamless join: the clip starts playing on its own before the next one is made ready beside it
  };
  // Made ready unseen, paused where they would start: at a stop, the walk on and the walk back, each where the eye leaves the stop; in a walk, the stop it comes to, near its end,
  // and while the walker stands or goes slowly, the same stretch the other way, at his place
  const standbys = () => {
    if (!cur || stopped) return;
    const want = [], add = (id, frame, tol = 0) => { if (has(id)) { const L = layerFor(store.get(fmt + "/" + id), frame / fps, tol); if (L) want.push(L); } };
    const leadOf = (id) => { const d = dataOf(id); return d && d.lead >= 0 ? Math.min(d.n - 1, d.lead + 1) : 0; };
    if (pend) want.push(pend.L);
    if (cur.kind === "loop") {
      const k = cur.k;
      if (k < 8) add(`walk${k}`, leadOf(`walk${k}`)); else if (k === 8) add("change", leadOf("change")); else add("round", 0);
      if (k > 0 && k <= 8) add(`walk${k - 1}b`, leadOf(`walk${k - 1}b`));
      if (top && top.near) add(cur.id, 0); // and near its end, the loop's twin
    } else if (cur.kind === "scrub") add("stop9", entry(9) * fps);
    else if (cur.kind === "intro") { if (top && top.near) add("stop0", entry(0) * fps); }
    else {
      const j = arrivesAt(cur); if (top && top.near && j >= 0) add(`stop${j}`, entry(j) * fps);
      if ((cur.kind === "walk" || cur.kind === "back") && A !== null && Math.abs(V) < .3) { const o = cur.kind === "walk" ? `walk${cur.k}b` : `walk${cur.k}`, d = dataOf(o); if (d && d.AT >= 0) add(o, targetIn(d, A, o.endsWith("b")), .5); }
    }
    for (const L of layers) if (L.s && L !== top && !under.includes(L) && !want.includes(L)) free(L);
  };
  // A clip that leads on has shown its last frame: the stop it comes to. Out of a walk (and the intro, and the change) seamlessly, as its last frames are the loop's first;
  // out of a walk back by a crossfade, as it was filmed at another time
  const end = (L) => {
    if (L.done || L !== top) return; L.done = true; L.go = false;
    if (pend) return; // something else was asked meanwhile; this clip holds its last frame until that shows
    const j = arrivesAt(cur); if (j < 0) return;
    if (cur.kind === "intro") view.introAt = 1;
    go(`stop${j}`, entry(j), cur.kind === "back" ? ARRIVE : 0);
  };
  // A loop at its last frame: its twin, made ready at frame 0 shortly before, takes over exactly then. (An element left to loop by itself skips a frame or two at the seam)
  const wrap = (L) => {
    if (L.done || L !== top) return; L.done = true;
    const T2 = layers.find((l) => l.s === L.s && l.at === 0 && l !== L && l.ok && !under.includes(l));
    if (!T2) { L.done = L.ending = false; L.go = true; L.v.currentTime = 0; syncPlay(); return; } // no twin ready: it goes round by itself this once
    under.push(L); L.go = false; top = T2; T2.v.style.zIndex = ++Z; T2.alpha = 1; T2.v.style.opacity = 1; T2.f0 = performance.now(); T2.fl = 0; T2.go = true;
    syncPlay(); standbys();
  };

  // ---- Following the walker ----
  const mvAt = (d, i) => d.rows[Math.min(d.n - 1, Math.max(0, i))][d.MV];
  const targetIn = (d, a, back) => { // the frame filmed nearest where the clip's walker is at a (of frames where he stands, the first); past the end, the frame from which he stands there
    const R = d.rows, T = d.AT, n = d.settle + 1; let lo = 0, hi = n - 1;
    if (!back) { if (a <= R[0][T]) return 0; if (a >= R[hi][T]) return hi; while (lo < hi) { const m = lo + hi >> 1; if (R[m][T] >= a) hi = m; else lo = m + 1; } }
    else { if (a >= R[0][T]) return 0; if (a <= R[hi][T]) return hi; while (lo < hi) { const m = lo + hi >> 1; if (R[m][T] <= a) hi = m; else lo = m + 1; } }
    return lo > 0 && Math.abs(R[lo - 1][T] - a) < Math.abs(R[lo][T] - a) ? lo - 1 : lo; // lo: the first frame at or past him; the one before may be nearer
  };
  // What should show: the stop's loop where the eye stands at a stop; the walk (or the walk back, as he goes) at his frame; at the end of a walk, its last frames as they
  // come; past the Siddha the change: up to where he turns to light it follows the walker, then it plays as it was filmed while the visitor is held, then follows him again
  const edge = (id) => cur && cur.id === id ? EPS * 1.5 : EPS; // a little further to leave a stop than to come to it, so that a walker at its edge does not flicker between the two
  const planOf = () => {
    if (A >= AK[8] || changeState > 0) {
      const d = dataOf("change"); if (!d || d.AT < 0) return null;
      if (changeState === 0) {
        if (!rearm || dir < 0) return { id: "stop8", mode: "loop" };
        if (A >= Atrig) changeState = 1;
        else { const T = targetIn(d, A, false); return mvAt(d, T) - d.mv0 < edge("stop8") ? { id: "stop8", mode: "loop" } : { id: "change", mode: "play", T, Tp: targetIn(d, reach(TAU), false) }; }
      }
      if (A < Aback) { changeState = 0; return { id: "stop8", mode: "loop", fade: BACK }; } // going back, he returns out of the light
      if (changeState === 1) { if (cur && cur.id === "change" && top && frameOf(top) >= d.free) changeState = 2; else return { id: "change", mode: "time", T: d.trig }; }
      const T = Math.max(d.free, targetIn(d, A, false)); if (d.mvE - mvAt(d, T) < edge("stop9")) return { id: "stop9", mode: "loop", via: "change", T };
      return { id: "change", mode: "play", T, Tp: Math.max(d.free, targetIn(d, reach(TAU), false)) };
    }
    let k = 0; while (k < 7 && A >= AK[k + 1]) k++;
    const back = dir < 0, id = back ? `walk${k}b` : `walk${k}`, d = dataOf(id); if (!d || d.AT < 0) return null;
    const T = targetIn(d, A, back), m = mvAt(d, T), from = `stop${back ? k + 1 : k}`, to = `stop${back ? k : k + 1}`;
    if (m - d.mv0 < edge(from)) return { id: from, mode: "loop" };
    if (d.mvE - m < edge(to)) return { id: to, mode: "loop", via: id, T };
    return { id, mode: "play", T, Tp: targetIn(d, reach(TAU), back) };
  };
  const speed = (L, r) => { r = Math.min(16, Math.max(MINR, r)); if (Math.abs(L.v.playbackRate - r) > .01 * r) L.v.playbackRate = r; if (!L.go) { L.go = true; syncPlay(); } };
  const halt = (L) => { if (L.go) { L.go = false; syncPlay(); } };
  const lead = (r) => Math.min(.3, (seekT + 1 / fps) * (1 + .5 * Math.max(0, 1 - cap / Math.max(cap, r)))); // how far ahead a jump aims, in seconds of the walker's going: the time a seek takes; in a flight faster than the film can play, half again, so that it is as much ahead on landing as behind before the next
  const drive = (L, P) => { // the video keeps up with the walker: faster or slower, waiting while he stands, jumping ahead when he is further on than it can play
    const d = L.s.d, f = frameOf(L);
    if (L.done || L.v.seeking) return;
    if (P.mode !== "play") { speed(L, f < P.T ? Math.min(cap, Math.max(1, (P.T - f) / (TAU * fps))) : 1); return; } // the end of a walk, and the change while it holds the visitor, play as filmed
    const lag = P.Tp - f;
    if (lag <= 0 || !L.go && lag < 1.5) { halt(L); return; }
    const r = lag / (TAU * fps);
    if (r > cap && !pend && P.Tp - f > Math.max(12, cap * fps * .1) && mvAt(d, P.T) - mvAt(d, f) > EPS) go(L.s.id, targetIn(d, reach(lead(r)), kindOf(L.s.id) === "back") / fps, JUMP, 0, true);
    speed(L, Math.min(cap, r));
  };
  const apply = (P) => {
    const s = store.get(fmt + "/" + P.id); if (!s || !s.ok) return; // not here yet: what shows stays until it comes
    if (top && top.done && pend) return; // a clip at its end, and the stop it comes to on its way
    const mine = top && cur && top.s && top.s.f === fmt;
    if (P.mode === "loop") {
      const k = stopOf(P.id);
      if (mine && cur.id === P.id || pend && pend.id === P.id) return;
      if (P.via && mine && cur.id === P.via && !top.done) { drive(top, { mode: "end", T: P.T }); return; } // he has come to the stop: the walk's last frames lead into its loop
      if (!P.via && mine && steered(cur.kind) && arrivesAt(cur) === k && !top.done && top.s.d.mvE - mvAt(top.s.d, frameOf(top)) < EPS) { drive(top, { mode: "end", T: frameOf(top) }); return; }
      if (mine && cur.kind === "loop" && pend) pend = null;
      go(P.id, entry(k), P.fade || (mine && cur.kind === "loop" ? BACK : LEAVE));
      return;
    }
    if (mine && cur.id === P.id) { if (pend && pend.id !== P.id) pend = null; drive(top, P); return; }
    const back = kindOf(P.id) === "back", d = s.d;
    if (pend && pend.id === P.id) { if (typeof pend.at === "number" && pend.at * fps - P.T <= fps * .25 && P.T - pend.at * fps <= fps) return; pend = null; } // on its way, and near enough the walker's frame: once it shows it makes up the rest
    if (mine && cur.id !== P.id && baseOf(cur.id) === baseOf(P.id)) { if (pend && pend.id === P.id) return; go(P.id, frameOf(top) / fps, P.id.endsWith("~") ? dry.fade : .3); return; } // the same walk, wet or dry: the same frame
    const from = mine ? cur.kind : "", fade = !from ? SWAP : from === "loop" ? LEAVE : (from === "walk" || from === "back") && cur.k === stopOf(P.id) && cur.kind !== kindOf(P.id) ? TURN : steered(from) ? LEAVE : BACK;
    const T = P.mode === "play" ? targetIn(d, reach(lead(0)), back) : P.T;
    go(P.id, T / fps, fade, from === "loop" || P.mode !== "play" ? .5 : .25, P.mode === "play");
  };
  // The lens dries. In the 3D the drops a fall leaves on the lens dry within seconds wherever the visitor stops; a film that stops keeps them as they were filmed. So once the
  // walker has stood a moment on a frame with water on the lens, the same frame filmed dry fades in, over the time the drops of that frame took to dry when it was filmed.
  // If he walks on before it is half done, the wet film comes back; past half, the drying ends at once. Once dry, the walk goes on in its dry film until he leaves it:
  // dryL is the picture the drying fades in on, so that the quick fades of a jump within the dry film, as he hurries on, are never taken for a drying half done
  const drying = (dt) => {
    if (!cur || !top || !top.s) return;
    if (!steered(cur.kind)) { if (dry.id) { dry = { id: "", on: false, still: 0, fade: 1, done: false }; dryL = null; } return; } // at a stop: the next walk sets out wet again if it passes water
    const id = baseOf(cur.id); if (dry.id !== id) { dry = { id, on: false, still: 0, fade: 1, done: false }; dryL = null; }
    dry.still = Math.abs(V) < .01 ? dry.still + dt : 0; // the walker comes to rest only by degrees: below a hundredth of his easy pace he stands
    if (!F.clips[id + "~"]) return;
    const d = top.s.d, f = frameOf(top);
    if (!dry.on) { if (dry.still > .4 && d.ws >= 0 && f >= d.ws && f <= d.we && has(id + "~")) { dry.on = true; dry.done = false; dryL = null; dry.fade = Math.min(5, Math.max(1, (d.we - f) / fps + .8)); } return; }
    if (cur.id === id + "~") { if (!dryL) dryL = top; if (top === dryL && top.alpha >= 1) dry.done = true; } // the first picture of the dry film is the drying; once it is fully shown, the lens is dry
    if (Math.abs(V) < .05 || dry.done) return;
    if (pend && pend.id === id + "~" && cur.id !== id + "~") { dry.on = false; return; } // he walks on before the dry film was even shown
    if (top === dryL && top.alpha < 1) {
      if (top.alpha < .5) { dry.on = false; return; }
      let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (smooth(m) < top.alpha) lo = m; else hi = m; } // the rest of the fade in a quarter of a second, from where it is
      const t = performance.now(); top.fl = 250 / Math.max(.05, 1 - lo); top.f0 = t - lo * top.fl;
    }
  };
  const steer = () => {
    if (A === null || !AK.length) return;
    plan = planOf();
    if (plan && dry.on && dry.id) { if (plan.id === dry.id) plan.id += "~"; if (plan.via === dry.id) plan.via += "~"; } // the lens has dried on this walk: its dry film from here
    if (plan) apply(plan);
    const t = performance.now(); if (t - lastStand > 250) { lastStand = t; standbys(); } // the way back made ready at the walker's place, as he goes
  };
  const keepUp = () => { // too few frames reached the screen while a walk played faster than filmed: the device could not keep up, so further clips come in the lower tier, or play less fast; if it kept every frame, it may play faster
    if (!top || top.pt < 2) return;
    const shown = top.pf / top.pt, r = top.v.playbackRate; keptUp = [top.s.id, Math.round(shown), top.s.tier, Math.round(r * 100) / 100, cap]; top.pf = top.pt = 0;
    if (shown < 48) { const L = tierList(top.s.f); if (L.length > 1 && top.s.tier === L[0] && !weak[top.s.f]) weak.wide = weak.tall = true; else cap = Math.max(1.5, cap - .75); }
    else if (shown >= 56 && r >= cap - .5) cap = Math.min(CAPMAX, cap + 1);
  };

  const frameAt = (d, u) => { const R = d.rows, U = d.U; if (U < 0 || !R.length || u <= R[0][U]) return 0; let lo = 0, hi = d.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m][U] <= u) lo = m; else hi = m - 1; } return lo; }; // the last frame of the round with its u at or below u
  const chase = (L) => { if (L.v.seeking) return; L.shown = Math.floor(L.v.currentTime * fps + .001); if (L.want >= 0 && L.want !== L.shown) L.v.currentTime = (L.want + .25) / fps; }; // one seek at a time, always on to the last asked
  const back = (p) => { atEnd = opened = false; changeState = 0; rearm = false; go("stop8", entry(8), BACK); }; // from the open bundle back up into the walk: the Siddha, and the walker goes on back from there
  const begin = (p, keep = false) => { // the page was opened further down: no forest walk; the film starts where the page is. keep: the page leapt there during the forest walk (the skip link), whose picture holds until the stop's film is here
    view.introAt = 1;
    if (keep) { if (top) { top.go = false; syncPlay(); } }
    else { if (top) free(top); top = null; cur = null; for (const L of under) free(L); under = []; }
    if (p > .97) { opened = true; changeState = 3; A = effortAt(p); V = 0; go("stop9", entry(9), BACK); return; } // as the 3D: whoever opens the page further down finds the book already there, and open
    A = effortAt(Math.min(p, holdP())); V = 0;
    const k = Math.max(0, AK.findIndex((a, i) => i === AK.length - 1 || AK[i + 1] > A)); go(`stop${Math.min(8, k)}`, entry(Math.min(8, k)), BACK); // its stop shows first, and the walk takes over as soon as its frames are here
  };
  const swap = (f) => { // the other shape of screen: the walker keeps his place on the path; the same clip from the other film, at the moment it has reached by then
    const P = pend, was = top, c = cur, q = A !== null ? shareOf(A) : null; fmt = f; F = man.formats[f]; marks(); if (q !== null) A = spent(q);
    if (P) { go(P.id, P.at, P.fade); return; }
    if (!c || !was) return;
    if (c.kind === "scrub") { go("round", was.shown / fps, SWAP); return; }
    if (steered(c.kind)) { tend(); return; } // the walker's frame in the other film, as soon as it is here (steer)
    go(c.id, () => { if (!was.s) return 0; const d = was.v.duration || was.s.d.n / fps; let x = was.v.currentTime + (was.v.paused ? 0 : .1); x = was.loop ? x % d : Math.min(x, d - 1 / fps); return Math.floor(x * fps) / fps; }, SWAP);
  };

  // ---- The view, with the names main.js uses ----
  Object.assign(view, {
    render(p, t, ease, rooms, rest, intro = 1) { // only state, the frame's data and the opacity of a crossfade: no layout is read and nothing is drawn
      if (stopped || view.lost || !isReady) return;
      const dt = Math.min(.1, Math.max(0, (t - (lastT || t)) / 1000)); lastT = t; // as the 3D: never more than a tenth of a second at once
      lastRender = performance.now(); if (idle) { idle = false; syncPlay(); grainOn(); }
      if (!started) { started = true; grainOn(); if (wantFmt && wantFmt !== fmt) swap(wantFmt); if (p > NEAR || intro >= 1) begin(p); syncPlay(); }
      if (cur && cur.kind === "intro" && (intro >= 1 || p > NEAR) && (!pend || pend.id === "intro")) begin(p, true); // the skip link, or a link further down, during the forest walk
      const a = aimId();
      if (cur && cur.kind !== "intro") stride(changeState < 2 ? Math.min(p, holdP()) : p, dt); // the walker goes where the page says; while the Siddha has not yet turned to light, no further than before him
      if (a === "stop9" || a === "round") { // the page is free: the round goes with the page below the walk, and the walk takes over again when the page goes back up into it
        if (p >= 1 - NEAR) atEnd = true;
        if (p < 1 - NEAR && (atEnd || p < F.stops[8].p - NEAR)) back(p);
        else if (!pend && cur && rooms) {
          const u = (rooms[0] + rooms[1] + rooms[2] + rooms[3] + rooms[4]) / 5;
          if (cur.kind === "loop" && u > NEAR && has("round")) { const i = frameAt(store.get(fmt + "/round").d, u); go("round", i <= 3 ? 0 : i / fps, LEAVE); }
          else if (cur.kind === "scrub") { if (u < .001) go("stop9", entry(9), LEAVE); else { const i = frameAt(top.s.d, u); if (i !== top.want) { top.want = i; chase(top); } } }
        }
      } else if (cur && cur.kind !== "intro") { if (A < Aback) rearm = true; drying(dt); steer(); }
      if (top && top.s) {
        const d = top.s.d, i = Math.min(d.n - 1, Math.max(0, frameOf(top))), r = d.rows[i];
        if (r) for (let j = 0; j < d.fields.length; j++) now[d.fields[j]] = r[j];
        now.IN = d.IN; if (!d.fired) now.fires = d.fires;
        view.clip = top.s.id; view.frame = i;
        if (cur.kind === "intro") view.introAt = Math.min(.999, i / Math.max(1, d.n - 1));
        if (!top.near && !top.scrub && d.n - i <= AHEAD * fps * Math.max(1, top.v.playbackRate)) { top.near = true; standbys(); }
        if (!RVFC && !top.scrub && !top.done && top.ok && (top.v.ended || top.v.currentTime >= top.v.duration - .5 / fps)) { if (top.loop) wrap(top); else end(top); } // without frame callbacks: by its clock
        if (top.alpha < 1) { top.alpha = top.fl > 0 ? smooth((t - top.f0) / top.fl) : 1; top.v.style.opacity = top.alpha; }
        else if (under.length && t - top.f0 > top.fl + 100) { for (const L of under) free(L); under = []; tend(); kick(); } // the crossfade is over: what it left is let go
        keepUp();
      }
      if (opened) now.opened = 1;
      view.drive = null;
    },
    intent() {}, // round 34's steps from stop to stop: the page now scrolls as it does over the 3D
    resize(w, h, stacked) {
      sizeUp(w, h); lay(); // the grain follows the device pixels (a zoom changes them)
      const f = stacked ? "tall" : "wide";
      if (!man) { fmt = f; return; }
      if (!usable(f)) return;
      if (!started) { wantFmt = f; return; } // still setting out: the first frame chooses
      if (f !== fmt) swap(f);
    },
    point() {},
    carve: async () => {},
    enshrine: async () => {},
    firstStop: () => F && AK.length ? [F.stops[1].p, Math.abs(AK[1] - (A === null ? 0 : A))] : [.17, 6], // where the scrolling must be for the first rishi, and how many seconds of easy walking that is from here (the button at the falls)
    stop() { // everything let go: the clips, their object URLs, the elements and the listeners
      if (stopped) return; stopped = true; clearInterval(watch); document.removeEventListener("visibilitychange", vis); disarm();
      for (const s of [...store.values()]) drop(s);
      for (const L of layers) { L.v.pause(); L.v.removeAttribute("src"); L.v.load(); L.v.remove(); }
      layers.length = 0; top = pend = cur = null; under = [];
      if (shake) shake.cancel(); shake = null; if (grainUrl) URL.revokeObjectURL(grainUrl); grainUrl = ""; if (calm.removeEventListener) calm.removeEventListener("change", lay); el.classList.remove("grainy"); reel.remove(); grain.remove();
    },
    debug: () => ({ fmt, tier: chosen.tier, why: chosen.why, slow, guess, rate, rates, need: Math.round(need), px, keptUp, cap, seekT: Math.round(seekT * 1000), dry: { ...dry, still: Math.round(dry.still * 100) / 100 },
      walker: { A: A === null ? null : Math.round(A * 1e4) / 1e4, V: Math.round(V * 1e3) / 1e3, dir, changeState, rearm, plan: plan ? { id: plan.id, mode: plan.mode, T: plan.T, Tp: plan.Tp } : null },
      tiers: Object.fromEntries([...store.values()].map((s) => [s.key, s.tier])), grain: { on: el.classList.contains("grainy"), moving: shake ? shake.playState : "none", dpr: grainDpr, tile: !!grainUrl },
      cur: cur && cur.id, pend: pend && pend.id, opened, blocked, idle, hidden, started, frame: view.frame, rateNow: top ? top.v.playbackRate : 0, playing: top ? !top.v.paused : false,
      layers: layers.map((L) => ({ id: L.s ? L.s.id : null, f: L.s ? L.s.f : null, tier: L.s ? L.s.tier : null, role: L === top ? "top" : under.includes(L) ? "under" : L.s ? "ready" : "free", alpha: L.alpha, z: +L.v.style.zIndex || 0, paused: L.v.paused, ok: L.ok, time: L.v.currentTime, at: L.at, dropped: L.s && L.v.getVideoPlaybackQuality ? L.v.getVideoPlaybackQuality().droppedVideoFrames : 0 })),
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
    for (const f of Object.values(man.formats || {})) for (const [id, c] of Object.entries(f.clips || {})) if (c.dry && c.dry.hd) f.clips[id + "~"] = { ...c, files: c.dry, file: c.dry.hd.file, bytes: c.dry.hd.bytes }; // each walk filmed dry is a clip of its own, with the walk's frame data
    if (!usable(fmt)) fmt = fmt === "tall" ? "wide" : "tall";
    if (!usable(fmt)) throw new Error("the film is incomplete");
    F = man.formats[fmt]; marks();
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
