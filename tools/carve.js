// The sculptor's bench. A slab of rock PW wide and PH tall is seen straight from the front; every form is a real surface in space,
// and whatever stands nearest to the viewer is what the chisel leaves. Figures are worked in decimetres (see body.js) and set into the slab by a frame.
importScripts("body.js");
const PW = 2.9, PH = 3.1;
let seed = 1; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647), reseed = (s) => { seed = s * 7919 + 13; };
const perm = new Uint8Array(512); { reseed(5); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
const noise = (x, y, z = 0) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x), v = f(y), w = f(z), A = perm[X & 255] + (Y & 255), B = perm[(X + 1) & 255] + (Y & 255), a = perm[A & 255] + (Z & 255), b = perm[B & 255] + (Z & 255), c = perm[(A + 1) & 255] + (Z & 255), d = perm[(B + 1) & 255] + (Z & 255);
  const i = (p, q, t) => p + (q - p) * t; return i(i(i(grad(perm[a], x, y, z), grad(perm[b], x - 1, y, z), u), i(grad(perm[c], x, y - 1, z), grad(perm[d], x - 1, y - 1, z), u), v), i(i(grad(perm[a + 1], x, y, z - 1), grad(perm[b + 1], x - 1, y, z - 1), u), i(grad(perm[c + 1], x, y - 1, z - 1), grad(perm[d + 1], x - 1, y - 1, z - 1), u), v), w);
};
const fbm = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += noise(x, y, z + i * 7.3) * a; x *= 2.03; y *= 2.03; a *= .5; } return s; }, hash = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
// a curve through points
const curve = (P, n) => { const out = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const u = i / n * m, k = Math.min(m - 1, Math.floor(u)), t = u - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(m, k + 2)]; out.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } return out; };
const table = (T) => (v) => { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; const a = T[i], b = T[i + 1]; return mix(a[1], b[1], smooth((v - a[0]) / (b[0] - a[0]))); };

const bench = (W) => {
  const H = Math.round(W * PH / PW), px = W / PW, n = W * H, sheet = () => new Float32Array(n).fill(-9), S = { W, H, px, n, z: sheet(), gold: new Float32Array(n), fig: new Float32Array(n), sheet };
  let F = { s: .2, x: 0, y: .9, z: 0, deep: 1 }; S.frame = (f) => (F = { deep: 1, ...f }); S.F = () => F;
  S.to = (p) => [(p[0] * F.s + F.x + PW / 2) * px, (p[1] * F.s + F.y) * px]; S.zOf = (z) => z * F.s * F.deep + F.z; S.dm = (z) => (z - F.z) / F.s / F.deep;

  // Draw a surface. A holds k numbers for each corner, place first; what follows can be kept as maps of its own.
  S.draw = (faces, A, k = 3, { into = S.z, gold = 0, fig = 1, keep = null, flat = false } = {}) => {
    const nv = A.length / k, X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv), all = into === S.z; let hit = 0;
    for (let v = 0; v < nv; v++) { const x = A[v * k], y = A[v * k + 1], z = A[v * k + 2]; if (flat) { X[v] = (x + PW / 2) * px - .5; Y[v] = y * px - .5; Z[v] = z; } else { X[v] = (x * F.s + F.x + PW / 2) * px - .5; Y[v] = (y * F.s + F.y) * px - .5; Z[v] = z * F.s * F.deep + F.z; } }
    const tri = (a, b, c) => {
      const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-7) return;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy))), ux = (cy - ay) / D, uy = -(cx - ax) / D, vx = -(by - ay) / D, vy = (bx - ax) / D;
      for (let j = y0; j <= y1; j++) for (let i = x0, o = i + j * W; i <= x1; i++, o++) { const u = (i - ax) * ux + (j - ay) * uy, v = (i - ax) * vx + (j - ay) * vy; if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue; const w = 1 - u - v, q = Z[a] * w + Z[b] * u + Z[c] * v; if (q <= into[o]) continue; into[o] = q; hit++; if (all) { S.gold[o] = gold; S.fig[o] = fig; } if (keep) for (let e = 0; e < keep.length; e++) keep[e][o] = A[a * k + 3 + e] * w + A[b * k + 3 + e] * u + A[c * k + 3 + e] * v; }
    };
    for (const f of faces) for (let q = 2; q < f.length; q++) tri(f[0], f[q - 1], f[q]); return hit;
  };
  // How far forward the work stands at a place, in the figure's own measure; `still` remembers it as it is now
  let ref = S.z; S.still = () => (ref = Float32Array.from(S.z)); S.live = () => (ref = S.z); S.refer = (z) => (ref = z);
  S.front = (x, y) => { const u = (x * F.s + F.x + PW / 2) * px - .5, v = (y * F.s + F.y) * px - .5, i = Math.round(u), j = Math.round(v); if (i < 0 || j < 0 || i >= W || j >= H) return -99; const z = ref[i + j * W]; return z < -5 ? -99 : S.dm(z); };
  S.calmFront = (x, y, r = .12) => { let s = 0, c = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const z = S.front(x + i * r / 2, y + j * r / 2); if (z > -50) { s += z; c++; } } return c > 8 ? s / c : S.front(x, y); };

  // A cord or lock of hair swept along a path. r gives its thickness, `form` carves its surface.
  S.tube = (path, r, { around = 10, flat = 1, form = null, ...o } = {}) => {
    const m = path.length, P = new Float64Array((m * around + 2) * 3), faces = []; let side = null;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1), d = norm3(sub3(path[Math.min(m - 1, i + 1)], path[Math.max(0, i - 1)])), front = o.up || [0, 0, 1]; side = side ? norm3(add3(side, d, -dot3(side, d))) : norm3(cross3(d, Math.abs(dot3(d, front)) > .95 ? [1, 0, 0] : front)); if (!o.twist) { const s2 = cross3(d, front); if (len3(s2) > .25) side = norm3(mix3(side, dot3(s2, side) < 0 ? mul3(norm3(s2), -1) : norm3(s2), .6)); }
      const up = cross3(side, d), R = r(t);
      for (let j = 0; j < around; j++) { const a = j / around * Math.PI * 2, k = R * (form ? form(t, a, i) : 1), c = Math.cos(a) * k, s = Math.sin(a) * k * flat, q = (i * around + j) * 3; for (let e = 0; e < 3; e++) P[q + e] = path[i][e] + side[e] * c + up[e] * s; if (i) { const b = (j + 1) % around; faces.push([(i - 1) * around + j, (i - 1) * around + b, i * around + b, i * around + j]); } }
    }
    const a = m * around; for (let e = 0; e < 3; e++) { P[a * 3 + e] = path[0][e]; P[(a + 1) * 3 + e] = path[m - 1][e]; } for (let j = 0; j < around; j++) { const b = (j + 1) % around; faces.push([a, j, b], [a + 1, (m - 1) * around + j, (m - 1) * around + b]); }
    return S.draw(faces, P, 3, o);
  };
  // Any closed form given as a grid: at(u, v) in space, v running right round
  S.form = (nu, nv, at, o = {}) => { const P = new Float64Array((nu + 1) * (nv + 1) * 3), faces = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = at(i / nu, j / nv), q = (i * (nv + 1) + j) * 3; P[q] = p[0]; P[q + 1] = p[1]; P[q + 2] = p[2]; if (i && j) { const a = i * (nv + 1) + j; faces.push([a - nv - 2, a - nv - 1, a, a - 1]); } } return S.draw(faces, P, 3, o); };
  S.ball = (c, r, o = {}) => S.form(o.fine || 10, o.round || 16, (u, v) => { const a = u * Math.PI, b = v * Math.PI * 2, k = o.form ? o.form(a, b) : 1, R = Array.isArray(r) ? r : [r, r, r]; return [c[0] + Math.sin(a) * Math.sin(b) * R[0] * k, c[1] + Math.cos(a) * R[1] * k, c[2] + Math.sin(a) * Math.cos(b) * R[2] * k]; }, o);

  // ---- Working the surface itself ----
  S.mask = (pts, grow = 0) => { const c = new OffscreenCanvas(W, H), x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = x.strokeStyle = "#fff"; x.beginPath(); pts.forEach((p, i) => { const [u, v] = S.to(p); x[i ? "lineTo" : "moveTo"](u, H - v); }); x.closePath(); x.fill(); if (grow) { x.lineWidth = grow * F.s * px * 2; x.lineJoin = "round"; x.stroke(); } const d = x.getImageData(0, 0, W, H).data, m = new Uint8Array(n); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m[i + j * W] = d[((H - 1 - j) * W + i) * 4 + 3] > 127 ? 1 : 0; return m; };
  // Distance (in slab units) from every place to the nearest place where m is 0
  S.inward = (m) => {
    const INF = 1e12, f = new Float64Array(n), L = Math.max(W, H), v = new Int32Array(L), z = new Float64Array(L + 1), g = new Float64Array(L), h = new Float64Array(L); for (let i = 0; i < n; i++) f[i] = m[i] ? INF : 0;
    const line = (len) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; h[q] = (q - v[k]) * (q - v[k]) + g[v[k]]; } };
    for (let i = 0; i < W; i++) { for (let j = 0; j < H; j++) g[j] = f[i + j * W]; line(H); for (let j = 0; j < H; j++) f[i + j * W] = h[j]; } for (let j = 0; j < H; j++) { for (let i = 0; i < W; i++) g[i] = f[i + j * W]; line(W); for (let i = 0; i < W; i++) f[i + j * W] = h[i]; } const out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = Math.sqrt(f[i]) / px; return out;
  };
  S.blur = (a, r) => { // three box passes: close to a gaussian. r in slab units
    const w = Math.max(1, Math.round(r * px)), b = Float32Array.from(a), t = new Float32Array(n), k = 1 / (2 * w + 1); for (let p = 0; p < 3; p++) { for (let j = 0; j < H; j++) { const o = j * W; let s = 0; for (let i = -w; i <= w; i++) s += b[o + Math.min(W - 1, Math.max(0, i))]; for (let i = 0; i < W; i++) { t[o + i] = s * k; s += b[o + Math.min(W - 1, i + w + 1)] - b[o + Math.max(0, i - w)]; } } for (let i = 0; i < W; i++) { let s = 0; for (let j = -w; j <= w; j++) s += t[i + Math.min(H - 1, Math.max(0, j)) * W]; for (let j = 0; j < H; j++) { b[i + j * W] = s * k; s += t[i + Math.min(H - 1, j + w + 1) * W] - t[i + Math.max(0, j - w) * W]; } } } return b;
  };
  // Cloth laid over forms: it touches the high places and stretches across the hollows between them
  S.drape = (under, m, reach = 60, pull = 1) => {
    const f = Math.max(2, Math.round(px * .011)), w = Math.ceil(W / f), h = Math.ceil(H / f), b = new Float32Array(w * h).fill(-9), on = new Uint8Array(w * h); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, q = Math.floor(i / f) + Math.floor(j / f) * w; if (m[o]) { on[q] = 1; if (under[o] > b[q]) b[q] = under[o]; } }
    let lo = 9; for (let q = 0; q < w * h; q++) if (on[q] && b[q] > -5) lo = Math.min(lo, b[q]); const u = Float32Array.from(b, (v, q) => on[q] && v < -5 ? lo : v); for (let t = 0; t < reach; t++) for (const back of [0, 1]) for (let e = 0; e < w * h; e++) { const q = back ? w * h - 1 - e : e; if (!on[q]) continue; const i = q % w, j = (q / w) | 0; let s = 0, c = 0; if (i && on[q - 1]) { s += u[q - 1]; c++; } if (i < w - 1 && on[q + 1]) { s += u[q + 1]; c++; } if (j && on[q - w]) { s += u[q - w]; c++; } if (j < h - 1 && on[q + w]) { s += u[q + w]; c++; } if (c) u[q] = Math.max(b[q], mix(u[q], s / c, pull)); }
    const out = sheet(), at = (i, j) => { i = clamp(i, 0, w - 1); j = clamp(j, 0, h - 1); return u[i + j * w]; }; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (!m[o]) continue; const x = (i + .5) / f - .5, y = (j + .5) / f - .5, a = Math.floor(x), c = Math.floor(y); let s = 0, k = 0; for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) { const v = at(a + p, c + q); if (v < -5) continue; const e = (p ? x - a : 1 - x + a) * (q ? y - c : 1 - y + c) + 1e-6; s += v * e; k += e; } out[o] = Math.max(under[o], k ? s / k : -9); } return out;
  };
  // One ridge along a line: d runs -1..1 across it, t 0..1 along it. Added to `buf` by `shape`.
  S.ridge = (buf, line, w, shape, how = "add") => {
    const P = line.map((p) => S.to(p)), k = F.s * px, len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const all = len[len.length - 1] || 1; let wm = 0; for (let i = 0; i <= 20; i++) wm = Math.max(wm, w(i / 20) * k); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; P.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); x0 = Math.max(0, Math.floor(x0 - wm)); y0 = Math.max(0, Math.floor(y0 - wm)); x1 = Math.min(W - 1, Math.ceil(x1 + wm)); y1 = Math.min(H - 1, Math.ceil(y1 + wm)); if (x1 < x0 || y1 < y0) return; const bw = x1 - x0 + 1, best = new Float32Array(bw * (y1 - y0 + 1)).fill(1e9), tt = new Float32Array(best.length);
    for (let s = 1; s < P.length; s++) { const [ax, ay] = P[s - 1], [bx, by] = P[s], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9, l = Math.sqrt(L2), R = Math.max(w(len[s - 1] / all), w(len[s] / all)) * k + 1; for (let j = Math.max(y0, Math.floor(Math.min(ay, by) - R)); j <= Math.min(y1, Math.ceil(Math.max(ay, by) + R)); j++) for (let i = Math.max(x0, Math.floor(Math.min(ax, bx) - R)); i <= Math.min(x1, Math.ceil(Math.max(ax, bx) + R)); i++) { const e = clamp(((i - ax) * dx + (j - ay) * dy) / L2), qx = i - ax - dx * e, qy = j - ay - dy * e, d = Math.hypot(qx, qy), o = i - x0 + (j - y0) * bw; if (d < Math.abs(best[o])) { best[o] = (dx * qy - dy * qx) / l < 0 ? -d : d; tt[o] = (len[s - 1] + l * e) / all; } } }
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const o = i - x0 + (j - y0) * bw, d = best[o]; if (d > 1e8) continue; const t = tt[o], q = d / (w(t) * k); if (Math.abs(q) >= 1) continue; const v = shape(q, t), e = i + j * W; if (how === "add") buf[e] += v; else if (how === "max") buf[e] = Math.max(buf[e], v); else how(e, v, q, t); }
  };
  return S;
};

// ---- Dressing a figure ----
// One fold of cloth: rises slowly, turns over sharply, and dies away at both ends
const foldShape = (h, lean = .35, sharp = 1.4) => (d, t) => { const q = clamp(d + lean * (1 - d * d), -1, 1); return h * Math.pow(Math.cos(q * Math.PI / 2), sharp) * smooth(t * 5) * smooth((1 - t) * 4); };
// Lines between two lines, each with a will of its own
const fan = (A, B, n, stray = .06, o = {}) => Array.from({ length: n }, (_, i) => { const u = clamp((i + .5 + (hash(i, 3 + (o.seed || 0)) - .5) * .8) / n), a = curve(A, 26), b = curve(B, 26), t0 = hash(i, 11 + (o.seed || 0)) * (o.late ?? .25), t1 = 1 - hash(i, 17 + (o.seed || 0)) * (o.early ?? .25), q = a.map((p, j) => { const w = u + stray * Math.sin(j * .31 + i * 2.1) * .5 + stray * noise(i * 3.1, j * .16, 4); return p.map((v, e) => mix(v, b[j][e], w)); }); return q.slice(Math.floor(t0 * 24), Math.ceil(t1 * 26) + 1); });
