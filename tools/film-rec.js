// film-rec.js: put into the page by tools/film.py before any of the site's own scripts, only while the film of the walk is being recorded. Never served to visitors.
// It gives the page a clock of its own: the walk is drawn only when __filmStep is called, never by the browser's own frames, so every frame of the film is
// exactly one frame (1/60 of a second) after the last, however long it took to draw and to read back.
(() => {
  window.__film = true; // main.js and cave3d.js, as patched by tools/film.py, look for this: no frames of their own, the full sharpness, no ladder
  // Chance in the page (drops on the lens, the cobra's strikes) follows a seed, so that the same take gives the same film every time. What is drawn in a frame
  // draws on a stream of its own: whatever the page does meanwhile in the background (three.js names every new object with chance) never shifts it
  const stream = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let inFrame = false, framed = stream(20261224), aside = stream(4711);
  Math.random = () => inFrame ? framed() : aside();
  window.__seed = (v) => { framed = stream(v | 0); aside = stream((v | 0) + 4711); };
  // Only the 3D view is filmed: everything else is hidden, but keeps its place, since the walk reads where the parts of the page are
  const hide = () => { const s = document.createElement("style"); s.textContent = "*{visibility:hidden!important}canvas.deep-view{visibility:visible!important}"; document.head.append(s); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hide); else hide();

  let gl = null, px = null;
  // One frame. o: {t: the clock in ms, p: the page position for the walk (null: from the page's own scroll), y: scroll the page there first (or null),
  // idle: 0..1, how much of the camera's idle sway, n: the frame's number, capture: read the frame back and post it to /__frame}
  window.__filmStep = async (o) => {
    if (window.__writing) await window.__writing; // the words of the palm leaves are written in the background: they are always done before the next frame
    window.__p = o.p === null ? undefined : o.p; window.__idle = o.idle;
    if (o.y !== null && o.y !== undefined) scrollTo({ top: o.y, behavior: "instant" });
    const before = window.__renders || 0;
    inFrame = true;
    try { window.__draw(o.t); } finally { inFrame = false; }
    const rendered = (window.__renders || 0) - before;
    let size = null;
    if (o.capture && rendered === 1) {
      const c = document.querySelector("canvas.deep-view");
      gl = gl || c.getContext("webgl2");
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      if (!px || px.length !== w * h * 4) px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); // in the same task as the drawing, so it is this frame, whole
      let r = null;
      for (let k = 0; !r; k++) { // a connection that fails is tried again: the recorder keeps a frame only once
        try { r = await fetch(`/__frame?n=${o.n}&w=${w}&h=${h}`, { method: "POST", body: px }); } catch (e) { if (k > 4) throw e; window.__retries = (window.__retries || 0) + 1; await new Promise((ok) => setTimeout(ok, 250)); }
      }
      if (r.status !== 204) throw new Error("the frame was not taken: " + r.status);
      size = [w, h];
      if (window.gc && o.n % 30 === 29) gc(); // each post leaves a copy of the frame behind until the garbage is collected, which the page alone would do too late
    }
    return { rendered, size, retries: window.__retries || 0, renders: window.__renders || 0, f: window.__f, mj: window.__mj, wetK: window.__wetK, rooms: window.__rooms ? window.__rooms() : null, y: scrollY };
  };
})();
