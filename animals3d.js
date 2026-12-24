// Rishipeetam: the animals of the forest (used by forest3d.js). Spotted deer, hares, a peacock, parakeets and butterflies.
// Every body is modelled here from its bones and muscles, as a sculptor would build it up in clay, and is then covered with one skin.
// They run as animals run: each hoof is set down, stands still on the ground while the body passes over it, and is folded up and thrown forward again.
// Everyone has a way through the trees: [second, metres to the right of the path (less than 0: to the left), z, and which way he faces at first]
const ANIMAL_WAYS = [
  [[0, -.35, 33.4, 1.15], [3.1, -.35, 33.4], [3.7, .5, 32.4], [4.6, 3.2, 28.4], [5.6, 7.5, 23.6], [6.6, 14, 20]],
  [[0, 1.25, 35.2, -1.9], [2.7, 1.25, 35.2], [3.2, .4, 34.6], [4, -2.6, 32.2], [4.9, -7, 28.5], [6, -13.5, 25]],
  [[0, -1.7, 34.9, 2.2], [2.9, -1.7, 34.9], [3.5, -.9, 33.9], [4.4, 1.9, 30.6], [5, 2.7, 29.3], [6.1, 2.75, 29.2], [6.8, 5.4, 26.6], [7.8, 13, 23]],
  [[0, -.9, 35.7, .5], [3, -.9, 35.7], [3.6, -.3, 34.4], [4.5, 1.6, 31.2], [5.6, 5.6, 26.6], [6.8, 12, 23.4]],
  [[0, 3.1, 32, -2.6], [2.8, 3.1, 32], [3.4, 2, 31], [4.3, -1.2, 27.9], [5.2, -5.4, 24.2], [6.3, -12, 21.5]],
  [[0, -11, 24, 1.4], [6.1, -11, 24], [7, -4.4, 24.6], [7.6, -.4, 23.6], [8.3, 4.6, 21.6], [9.4, 12.5, 20]],
  [[0, -12, 25.2, 1.4], [6.4, -12, 25.2], [7.4, -4.7, 25.4], [8.05, -.6, 24.3], [8.8, 4.2, 22.2], [10, 12, 20.6]],
  [[0, -1.1, 38.2, 1.9], [1, -1.1, 38.2], [1.45, -.1, 37.2], [2.1, .55, 33.6], [2.8, -.3, 30.4], [3.5, -2.4, 27.8], [4.4, -7, 25]],
  [[0, 1.4, 27.4, -1.7], [5.1, 1.4, 27.4], [5.5, .5, 26.6], [6.2, -.4, 23.2], [6.9, .8, 20.6], [7.9, 5, 18.8]],
  [[0, 12.5, 28, -1.7], [4.7, 12.5, 28], [5.5, 5, 27.2], [6.05, .7, 26.4], [6.7, -4.2, 25.2], [7.7, -12, 24.4]],
  [[0, 13.6, 29, -1.7], [5, 13.6, 29], [5.95, 5, 28.1], [6.5, .8, 27.2], [7.15, -4, 26.1], [8.2, -12, 25.4]],
  [[0, 2.9, 24.5, -1.4], [2.5, 2.9, 24.5], [4.6, 1.5, 24.3], [6.3, .55, 23.2], [7.2, .1, 21.4], [8, -.9, 19.9], [9, -4.2, 18.9], [10, -9, 18.6]],
];
window.makeAnimals = async (C) => {
  const { T, small, ground, noise, clamp, mix, smooth, lit, N2 } = C, things = [], add = (m) => { m.frustumCulled = false; C.scene.add(m); things.push(m); return m; };

  // ---- Clay ----
  // A lump of clay lies along a line from one point to another, thick or thin at each end: [bone, how softly it joins, how wide for its height, [x, y, z, r], [x, y, z, r]]. x: to its left, y: up, z: forward
  const lumpAt = (p, x, y, z) => { const [ax, ay, az, ar] = p[3], [bx, by, bz, br] = p[4], w = p[2], X = (x - ax) / w, Y = y - ay, Z = z - az, dx = (bx - ax) / w, dy = by - ay, dz = bz - az, h = clamp((X * dx + Y * dy + Z * dz) / (dx * dx + dy * dy + dz * dz + 1e-9)), a = X - dx * h, b = Y - dy * h, c = Z - dz * h; return (Math.sqrt(a * a + b * b + c * c) - ar - (br - ar) * h) * (w < 1 ? (w + 1) / 2 : 1); };
  const clay = (P) => (x, y, z) => { let d = 9; x = Math.abs(x); for (const p of P) { const e = lumpAt(p, x, y, z), k = p[1], h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * .25; } return d; };
  // one skin over all the clay
  const skinOver = (P, cell, lo, hi) => {
    const f = clay(P), n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), B = 5, at = (i, j, k) => i + nx * (j + ny * k);
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const d = f(lo[0] + (i + 2) * cell, lo[1] + (j + 2) * cell, lo[2] + (k + 2) * cell), near = Math.abs(d) < cell * 6.5; for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) F[at(a, b, c)] = near ? f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell) : d; }
    const id = new Int32Array(F.length).fill(-1), pos = [], idx = [], O = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const v = O.map(([a, b, c]) => F[at(i + a, j + b, k + c)]); let s = 0; for (const q of v) if (q < 0) s++; if (!s || s === 8) continue; let X = 0, Y = 0, Z = 0, m = 0;
      for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); X += mix(O[a][0], O[b][0], t); Y += mix(O[a][1], O[b][1], t); Z += mix(O[a][2], O[b][2], t); m++; }
      id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + X / m) * cell, lo[1] + (j + Y / m) * cell, lo[2] + (k + Z / m) * cell);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[at(i, j, k)] < 0;
      if (a !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
      if (a !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
      if (a !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a); }
    const nor = []; for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], e = cell * .8, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; nor.push(a / l, b / l, c / l); }
    return { pos, nor, idx, kind: Array(pos.length / 3).fill(0) };
  };
  // parts that are not clay: horns, ears, eyes, feathers. "kind" tells the colouring what it is looking at
  const rod = (S, pts, seg, kind) => { const o = S.pos.length / 3, a = new T.Vector3(), u = new T.Vector3(.3, .2, .9), v = new T.Vector3(); pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)]; a.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]).normalize(); u.addScaledVector(a, -u.dot(a)).normalize(); v.crossVectors(a, u);
    for (let k = 0; k < seg; k++) { const c = Math.cos(k / seg * 6.2832), s = Math.sin(k / seg * 6.2832), n = [0, 1, 2].map((e) => u.getComponent(e) * c + v.getComponent(e) * s); S.pos.push(p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3]); S.nor.push(...n); S.kind.push(kind); if (i) { const x = o + (i - 1) * seg + k, y = o + (i - 1) * seg + (k + 1) % seg; S.idx.push(x, y, x + seg, y, y + seg, x + seg); } } }); };
  const bend3 = (P, n) => new T.CatmullRomCurve3(P.map((p) => new T.Vector3(p[0], p[1], p[2]))).getPoints(n).map((v, i) => { const t = i / n * (P.length - 1), k = Math.min(P.length - 2, t | 0); return [v.x, v.y, v.z, mix(P[k][3], P[k + 1][3], t - k)]; });
  const ball = (S, x, y, z, r, kind) => { const g = new T.SphereGeometry(r, 10, 8), o = S.pos.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) { S.pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); S.nor.push(p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); S.kind.push(kind); } for (const i of g.index.array) S.idx.push(i + o); };
  // an ear: a cupped blade from root to tip, opening to the front and side
  const ear = (S, side, root, tip, width, cup, kind) => { const o = S.pos.length / 3, A = new T.Vector3(...tip).sub(new T.Vector3(...root)), L = A.length(); A.normalize(); const F = new T.Vector3(.55, .1, 1).normalize(); F.addScaledVector(A, -F.dot(A)).normalize(); const X = new T.Vector3().crossVectors(A, F), n = 8, m = 6;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, a = j / m * 2 - 1, w = width * Math.pow(Math.sin(Math.PI * Math.pow(t, .62) * .97 + .06), .75), d = -cup * w * Math.cos(a * 1.5), q = new T.Vector3(...root).addScaledVector(A, t * L).addScaledVector(X, a * w).addScaledVector(F, d + cup * w * .3), N = F.clone().addScaledVector(X, -a * .9).normalize(); S.pos.push(q.x * side, q.y, q.z); S.nor.push(N.x * side, N.y, N.z); S.kind.push(kind + Math.min(.4, Math.abs(a) * .2 + t * .2)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; side > 0 ? S.idx.push(a, b, a + 1, b, b + 1, a + 1) : S.idx.push(a, a + 1, b, b, a + 1, b + 1); } };

  // ---- Bones ----
  // 0 hips, 1 chest, 2 neck, 3 upper neck, 4 head, 5 and 6 ears, 7 tail, then four each for: left foreleg, right foreleg, left hind leg, right hind leg
  const PAIR = (b, right) => b === 5 ? right ? 6 : 5 : b >= 8 && b < 12 || b >= 16 && b < 20 ? right ? b + 4 : b : b, BONES = 24;
  const dress = (S, P, soft, own) => { // every point of the skin follows the bones nearest to it
    const n = S.pos.length / 3, bi = new Float32Array(n * 4), bw = new Float32Array(n * 4), byBone = new Map(); for (const p of P) byBone.has(p[0]) ? byBone.get(p[0]).push(p) : byBone.set(p[0], [p]); const lists = [...byBone];
    for (let i = 0; i < n; i++) { const x = S.pos[i * 3], y = S.pos[i * 3 + 1], z = S.pos[i * 3 + 2], fix = own && own(S.kind[i], x, y, z); if (fix !== undefined && fix !== false) { bi[i * 4] = fix; bw[i * 4] = 1; continue; }
      const l = lists.map(([b, ps]) => { let d = 9; for (const p of ps) { const e = lumpAt(p, Math.abs(x), y, z); if (e < d) d = e; } return [b, d]; }).sort((a, b) => a[1] - b[1]).slice(0, 4), d0 = l[0][1]; let sum = 0; l.forEach((e) => { e[1] = Math.exp(-(e[1] - d0) / soft); sum += e[1]; }); l.forEach((e, k) => { bi[i * 4 + k] = PAIR(e[0], x < 0); bw[i * 4 + k] = e[1] / sum; }); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(S.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(S.nor, 3)); g.setAttribute("kind", new T.Float32BufferAttribute(S.kind, 1)); g.setAttribute("bi", new T.BufferAttribute(bi, 4)); g.setAttribute("bw", new T.BufferAttribute(bw, 4)); g.setIndex(S.idx); return g;
  };
  const coat = (colour, { rough = .78, side = T.FrontSide } = {}) => { // a hide: its colouring is worked out from the place on the resting body
    const own = { value: new Float32Array(BONES * 16) }, m = lit(new T.MeshStandardMaterial({ roughness: rough, side }), (s) => { s.uniforms.B = own;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nuniform mat4 B[${BONES}]; attribute vec4 bi,bw; attribute float kind; varying vec3 vP,vNr; varying float vK;`)
        .replace("#include <beginnormal_vertex>", "vP=position; vNr=normal; vK=kind; mat4 Bm=B[int(bi.x)]*bw.x+B[int(bi.y)]*bw.y+B[int(bi.z)]*bw.z+B[int(bi.w)]*bw.w; vec3 objectNormal=mat3(Bm)*normal;")
        .replace("#include <begin_vertex>", "vec3 transformed=(Bm*vec4(position,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP,vNr; varying float vK; float sheen;").replace("#include <map_fragment>", `{ vec3 p=vP, n=normalize(vNr), c=vec3(.3); sheen=0.; gloss=.12; ${colour} diffuseColor.rgb*=c; }`)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n{ float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.4); reflectedLight.directDiffuse+=min(diffuseColor.rgb,vec3(.3))*vec3(1.6,1.35,.9)*edge*(.05+sunAt(vFw)*.6)*sunK; }"); }); // hairs stand out from the hide and catch the light behind it
    m.customProgramCacheKey = () => colour; m.bones = own; return m; };

  // ---- Movement ----
  // One turn of a leg: [when, foot forward or back, foot up, how far the shank is folded back]. From 0 to the third row the foot stands on the ground
  const GAITS = {
    walk: { duty: .62, reach: .44, when: [.25, .75, 0, .5], fore: [[0, .22, 0, -.16], [.31, 0, 0, 0], [.62, -.22, 0, .34], [.72, -.19, .07, .95], [.82, -.02, .1, 1], [.92, .2, .05, .1]], hind: [[0, .22, 0, -.38], [.31, 0, 0, 0], [.62, -.22, 0, .34], [.72, -.16, .06, .45], [.82, .03, .09, .1], [.92, .21, .04, -.36]] },
    run: { duty: .2, reach: .6, when: [.5, .6, 0, .1], fore: [[0, .3, 0, -.3], [.1, 0, 0, .02], [.2, -.3, .02, .55], [.32, -.4, .22, 1.35], [.5, -.12, .37, 2], [.68, .22, .42, 1.5], [.84, .5, .32, .25], [.94, .43, .1, -.3]], hind: [[0, .32, 0, -.75], [.1, .02, 0, -.1], [.2, -.3, .02, .45], [.32, -.56, .2, 1.1], [.5, -.32, .36, 1.05], [.68, .12, .36, .15], [.84, .5, .25, -.75], [.94, .46, .08, -.95]] },
  };
  const turnOf = (K, u) => { u -= Math.floor(u); let i = K.length - 1; for (let k = 0; k < K.length - 1; k++) if (u >= K[k][0] && u < K[k + 1][0]) { i = k; break; } const b = K[i], c = K[(i + 1) % K.length], a = K[(i + K.length - 1) % K.length], d = K[(i + 2) % K.length], t1 = (c[0] - b[0] + 1) % 1, t = ((u - b[0] + 1) % 1) / t1, t0 = (b[0] - a[0] + 1) % 1, t2 = (d[0] - c[0] + 1) % 1;
    return [1, 2, 3].map((e) => { const m1 = ((b[e] - a[e]) / t0 + (c[e] - b[e]) / t1) * .5 * t1, m2 = ((c[e] - b[e]) / t1 + (d[e] - c[e]) / t2) * .5 * t1, q = t * t, r = q * t; return (2 * r - 3 * q + 1) * b[e] + (r - 2 * q + t) * m1 + (3 * q - 2 * r) * c[e] + (r - q) * m2; }); };
  const M = Array.from({ length: BONES }, () => new T.Matrix4()), mA = new T.Matrix4(), mB = new T.Matrix4(), eul = new T.Euler(), v0 = new T.Vector3();
  const pivot = (out, at, rx, ry = 0, rz = 0, parent = null) => { out.makeRotationFromEuler(eul.set(rx, ry, rz, "YXZ")); mA.makeTranslation(-at[0], -at[1], -at[2]); out.multiply(mA); mA.makeTranslation(...at); out.premultiply(mA); if (parent) out.premultiply(parent); return out; };
  const ang = (a, b) => Math.atan2(b[1] - a[1], -(b[0] - a[0])); // of a bone hanging from a to b, both [y, z]; 0: straight down, more: towards the front
  const segment = (out, a, b, A, th, x) => { const r = -(th - ang(a, b)); out.makeRotationX(r); mA.makeTranslation(0, -a[0], -a[1]); out.multiply(mA); mA.makeTranslation(x, A[0], A[1]); out.premultiply(mA); };
  // sets all the bones of a four-legged body. s: { phase, run (0 walk, 1 run), stir (0 stands, 1 full step), neck, nod, turn, ears, tail, breath, lean }
  const pose = (R, s, to) => {
    const L = R.leg, wave = s.phase * 6.2832, run = s.run, k = s.stir, up = L * k * run * R.bound * (Math.max(0, Math.sin(wave - 5.1)) * .16 + Math.max(0, Math.sin(wave - 2.2)) * .07) - L * .03 * run * k + L * .012 * k * (1 - run) * Math.sin(wave * 2), pitch = k * run * .13 * R.bound * Math.sin(wave - 1.1), flex = k * run * R.flex * Math.sin(wave + .35), mid = R.mid;
    pivot(mB, [0, mid[1], mid[2]], pitch, 0, (s.lean || 0)); mB.elements[13] += up; pivot(M[0], mid, -flex, 0, 0, mB); pivot(M[1], mid, flex + (s.breath || 0) * .004, 0, 0, mB);
    pivot(M[2], R.neck, s.neck - pitch * .7 - flex * .5, s.turn * .3, 0, M[1]); pivot(M[3], R.neck2, s.neck * R.curl + s.nod * .3, s.turn * .35, 0, M[2]); pivot(M[4], R.head, s.nod - pitch * .3, s.turn * .45, 0, M[3]);
    pivot(M[5], R.ear, -(s.ears[2] || 0), s.ears[0], 0, M[4]); pivot(M[6], [-R.ear[0], R.ear[1], R.ear[2]], -(s.ears[2] || 0), -s.ears[1], 0, M[4]); pivot(M[7], R.tail, s.tail, s.wag || 0, 0, M[0]);
    for (let i = 0; i < 4; i++) {
      const hind = i > 1, J = hind ? R.hind : R.fore; if (!J) { for (let b = 0; b < 4; b++) M[8 + i * 4 + b].copy(M[1]); continue; }
      const side = hind ? "hind" : "fore", w = turnOf(GAITS.walk[side], s.phase + R.when.walk[i]), r = turnOf(GAITS.run[side], s.phase + R.when.run[i]), z = mix(w[0], r[0], run) * k * L, h = mix(w[1], r[1], run) * k * L * R.lift, fold = mix(w[2], r[2], run) * k;
      const [a, b, c, d, e] = J, base = M[hind ? 0 : 1]; v0.set(0, a[0], a[1]).applyMatrix4(base); const A = [v0.y, v0.z], th3 = ang(c, d) - fold - (z / L) * .12, foot = [d[0] + h, d[1] + z + (s.set ? s.set[i] * L : 0)], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), l3 = Math.hypot(d[0] - c[0], d[1] - c[1]);
      const H = [foot[0] + Math.cos(th3) * l3, foot[1] - Math.sin(th3) * l3]; let dy = H[0] - A[0], dz = H[1] - A[1], q = Math.hypot(dy, dz); const far = (l1 + l2) * .995; if (q > far) { dy *= far / q; dz *= far / q; q = far; H[0] = A[0] + dy; H[1] = A[1] + dz; }
      const mid0 = Math.atan2(dz, -dy), in1 = Math.acos(clamp((l1 * l1 + q * q - l2 * l2) / (2 * l1 * q), -1, 1)), th1 = mid0 + (hind ? in1 : -in1), K = [A[0] - Math.cos(th1) * l1, A[1] + Math.sin(th1) * l1], th2 = ang(K, H), D = [H[0] - Math.cos(th3) * l3, H[1] + Math.sin(th3) * l3], tip = smooth(h / (.05 * L)) * (fold * .5 + .55) + Math.max(0, -z / L - .12) * 1.6 * k * (1 - run), o = 8 + i * 4;
      const x = v0.x; segment(M[o], a, b, A, th1, x); segment(M[o + 1], b, c, K, th2, x); segment(M[o + 2], c, d, H, th3, x); segment(M[o + 3], d, e, D, ang(d, e) - tip, x);
    }
    M.forEach((m, i) => m.toArray(to, i * 16));
  };

  // ---- Spotted deer (chital) ----
  const deerClay = [
    [0, .05, .8, [0, .8, -.4, .112], [0, .785, -.12, .125]], [0, .05, .85, [.035, .735, -.44, .1], [.04, .72, -.33, .12]],
    [1, .05, .78, [0, .752, -.16, .138], [0, .728, .1, .17]], [1, .05, .74, [0, .728, .1, .17], [0, .735, .3, .16]], [1, .06, .8, [0, .868, .1, .046], [0, .885, .27, .05]], [0, .06, .85, [0, .862, -.36, .05], [0, .862, .1, .047]], [1, .05, .85, [0, .67, .35, .085], [0, .77, .42, .085]],
    [8, .05, .72, [.075, .8, .26, .075], [.088, .675, .335, .068]], [8, .035, .8, [.088, .675, .335, .062], [.084, .6, .265, .05]],
    [2, .06, .72, [0, .835, .33, .118], [0, .985, .5, .076]], [3, .05, .76, [0, .985, .5, .076], [0, 1.15, .6, .056]],
    [4, .035, .88, [0, 1.203, .64, .064], [0, 1.198, .705, .057]], [4, .03, .86, [0, 1.178, .735, .048], [0, 1.116, .872, .028]], [4, .025, .9, [.018, 1.152, .665, .04], [.006, 1.1, .82, .019]], [4, .015, 1, [.037, 1.212, .7, .017], [.034, 1.202, .735, .014]], [4, .012, 1.1, [0, 1.111, .884, .025], [0, 1.106, .886, .024]],
    [7, .03, .9, [0, .85, -.5, .032], [0, .65, -.56, .022]],
    [9, .03, .82, [.082, .6, .266, .056], [.079, .45, .272, .0315]], [9, .02, .9, [.079, .46, .272, .031], [.078, .36, .279, .0225]], [9, .015, 1, [.078, .345, .28, .025], [.078, .33, .281, .0245]], [10, .015, 1, [.078, .325, .28, .0185], [.078, .12, .278, .0135]], [10, .012, 1, [.078, .108, .276, .019], [.078, .104, .277, .019]], [11, .012, 1.15, [.078, .095, .281, .0155], [.078, .024, .303, .0185]], [11, .008, 1.3, [.078, .014, .3, .015], [.078, .01, .325, .01]],
    [16, .06, .66, [.072, .765, -.355, .118], [.086, .61, -.28, .074]], [16, .05, .7, [.066, .7, -.445, .078], [.08, .55, -.39, .046]], [17, .035, .8, [.086, .58, -.288, .058], [.08, .42, -.435, .027]], [17, .03, .8, [.082, .52, -.4, .024], [.078, .395, -.478, .016]],
    [18, .018, 1, [.078, .385, -.468, .0255], [.078, .33, -.458, .0205]], [18, .015, 1, [.078, .33, -.458, .018], [.078, .12, -.426, .0145]], [18, .012, 1, [.078, .108, -.424, .02], [.078, .104, -.423, .02]], [19, .012, 1.15, [.078, .095, -.42, .0165], [.078, .024, -.398, .019]], [19, .008, 1.3, [.078, .014, -.4, .0155], [.078, .01, -.376, .01]],
  ];
  const DEER = { leg: .7, bound: 1, flex: .16, lift: 1, mid: [0, .77, -.06], neck: [0, .85, .34], neck2: [0, .99, .5], curl: .55, head: [0, 1.17, .62], ear: [.045, 1.245, .625], tail: [0, .85, -.5], when: { walk: GAITS.walk.when, run: GAITS.run.when }, fore: [[.8, .29], [.6, .262], [.335, .28], [.105, .277], [.01, .31]], hind: [[.79, -.35], [.575, -.28], [.385, -.468], [.105, -.423], [.01, -.39]] };
  const deerSkin = `float side=abs(p.x), low=smoothstep(.62,.52,p.y), leg=smoothstep(.56,.4,p.y);
    vec3 red=mix(vec3(.21,.092,.036),vec3(.3,.145,.064),vn(p.zy*5.+3.)); red=mix(red,vec3(.17,.075,.03),smoothstep(.45,1.,n.y)*step(p.y,1.02)*.65); c=red;
    c=mix(c,vec3(.07,.035,.02),smoothstep(.022,.006,side)*smoothstep(.55,.9,n.y)*step(p.z,.5)*.8); // the dark line down the back
    float belly=smoothstep(-.15,-.72,n.y)*smoothstep(.78,.6,p.y)*step(p.z,.42); c=mix(c,vec3(.62,.54,.43),belly);
    c=mix(c,vec3(.3,.18,.09),leg*.75); c=mix(c,vec3(.6,.5,.38),leg*smoothstep(.1,.8,-n.x*sign(p.x))*.8); // pale inside the legs
    // white spots, in lines along the flanks
    float rows=(atan(p.y-.74,side*1.25+.02)+1.6)*5.2, body=smoothstep(-.52,-.46,p.z)*smoothstep(.56,.36,p.z-(p.y-.74)*.35)*smoothstep(.555,.63,p.y)*(1.-belly)*smoothstep(.55,.2,n.z)*smoothstep(.97,.86,p.y); { vec2 g=vec2(p.z*17.+floor(rows)*.47+step(p.x,0.)*.3,rows), i=floor(g), f=fract(g)-.5; f-=(vec2(h21(i),h21(i+7.))-.5)*.42; float r=.17+.09*h21(i+3.); c=mix(c,vec3(.78,.72,.62),smoothstep(r+.09,r-.05,length(f*vec2(.92,1.)))*body*step(.1,h21(i+11.))); }
    // neck, throat and face
    float neck=smoothstep(.86,1.,p.y)*step(.3,p.z); c=mix(c,vec3(.32,.18,.09),neck*.5); c=mix(c,vec3(.7,.64,.54),neck*smoothstep(1.02,1.1,p.y)*smoothstep(-.05,-.6,n.y)*smoothstep(.86,.8,p.z));
    float face=smoothstep(.7,.76,p.z)*step(1.03,p.y); c=mix(c,vec3(.23,.14,.08),face*smoothstep(-.1,.5,n.y)*.7); float mz=smoothstep(.835,.855,p.z); c=mix(c,vec3(.13,.08,.055),mz*smoothstep(.885,.865,p.z)*step(-.35,n.y)); c=mix(c,vec3(.55,.48,.4),mz*smoothstep(-.3,-.6,n.y)); float nose=smoothstep(.882,.892,p.z)*step(1.1,p.y); c=mix(c,vec3(.012,.01,.01),nose); gloss=mix(gloss,.8,nose);
    c=mix(c,vec3(.5,.4,.3),smoothstep(.034,.016,length(p-vec3(.045*sign(p.x),1.207,.722)))*.6);
    float rump=smoothstep(-.47,-.52,p.z)*smoothstep(-.35,-.8,n.z); c=mix(c,vec3(.72,.68,.6),rump*.75*smoothstep(.55,.7,p.y)*smoothstep(-.1,.2,-n.y+.2)); if(p.z<-.51&&n.z>0.) c=vec3(.75,.7,.62);
    c*=.74+.5*vn(vec2(p.z*46.+p.y*20.,p.y*170.-p.z*60.)); c=mix(c,vec3(.02,.016,.014),smoothstep(.038,.028,p.y)); // hooves
    if(vK>3.5){ float e=(vK-4.)/.4; c=gl_FrontFacing?mix(vec3(.62,.5,.42),vec3(.3,.16,.08),smoothstep(.35,.95,e)):mix(vec3(.33,.17,.07),vec3(.09,.05,.03),smoothstep(.6,1.,e)); }
    else if(vK>1.5){ c=vec3(.008,.005,.004); gloss=5.; } else if(vK>.5){ float g=vn(vec2(atan(n.x,n.z)*4.,p.y*60.)); c=mix(vec3(.2,.12,.065),vec3(.5,.38,.25),smoothstep(1.55,1.95,p.y))*(.6+.6*g); gloss=.4; }`;
  const deerBox = [[-.2, -.02, -.63], [.2, 1.31, .93]];
  let hide = null; const deerBody = (horns) => { hide = hide || skinOver(deerClay, small ? .0145 : .0115, ...deerBox); const S = Object.fromEntries(Object.entries(hide).map(([k, v]) => [k, v.slice()])); for (const s of [1, -1]) { ear(S, s, [.043, 1.236, .625], [.152, 1.35, .572], .041, .55, 4); ball(S, s * .0425, 1.207, .725, .0145, 2);
      if (horns) { rod(S, bend3([[s * .028, 1.24, .652, .017], [s * .06, 1.36, .575, .0155], [s * .15, 1.53, .49, .0145], [s * .225, 1.72, .455, .0125], [s * .215, 1.9, .5, .009], [s * .165, 2.02, .56, .003]], 26), 7, 1); rod(S, bend3([[s * .036, 1.275, .632, .0125], [s * .055, 1.34, .7, .011], [s * .07, 1.44, .745, .007], [s * .07, 1.51, .745, .002]], 12), 6, 1); rod(S, bend3([[s * .222, 1.7, .456, .0115], [s * .2, 1.82, .4, .008], [s * .155, 1.93, .39, .002]], 10), 6, 1); } }
    return dress(S, deerClay, .02, (k, x) => k > 3.5 ? x > 0 ? 5 : 6 : k > .5 ? 4 : false); };

  // ---- Hare ----
  const hareClay = [
    [0, .03, .8, [0, .185, -.12, .062], [0, .2, -.02, .066]], [1, .03, .8, [0, .2, -.02, .066], [0, .175, .09, .05]], [2, .025, .85, [0, .19, .1, .045], [0, .225, .135, .036]], [3, .02, .85, [0, .225, .135, .035], [0, .24, .15, .034]],
    [4, .02, .85, [0, .256, .165, .039], [0, .242, .203, .03]], [4, .012, .95, [0, .234, .215, .023], [0, .227, .233, .015]], [7, .015, 1, [0, .2, -.18, .02], [0, .225, -.205, .016]],
    [8, .02, .8, [.026, .165, .085, .03], [.03, .125, .07, .02]], [9, .01, 1, [.03, .125, .07, .016], [.03, .07, .085, .011]], [10, .008, 1, [.03, .07, .085, .011], [.03, .028, .085, .009]], [11, .008, 1, [.03, .022, .087, .0095], [.03, .01, .11, .0085]],
    [16, .025, .7, [.032, .165, -.11, .055], [.042, .12, -.06, .035]], [17, .015, .85, [.042, .115, -.058, .028], [.04, .07, -.125, .014]], [18, .01, 1, [.04, .068, -.128, .013], [.04, .025, -.1, .0105]], [19, .008, 1, [.04, .018, -.1, .011], [.04, .01, -.045, .009]],
  ];
  const HARE = { leg: .19, bound: 1.5, flex: .34, lift: 1, mid: [0, .19, -.02], neck: [0, .19, .1], neck2: [0, .225, .135], curl: .3, head: [0, .245, .155], ear: [.014, .28, .16], tail: [0, .2, -.175], when: { walk: [.5, .5, 0, 0], run: [.46, .56, 0, .04] }, fore: [[.17, .075], [.125, .07], [.07, .085], [.025, .086], [.01, .11]], hind: [[.17, -.1], [.115, -.055], [.07, -.128], [.022, -.1], [.01, -.045]] };
  const hareSkin = `float g=vn(vec2(p.z*90.+p.y*40.,p.y*260.)); c=mix(vec3(.13,.082,.046),vec3(.29,.2,.12),g); c=mix(c,vec3(.07,.045,.03),smoothstep(.3,1.,n.y)*.55*vn(p.zx*90.)); c=mix(c,vec3(.6,.53,.44),smoothstep(-.1,-.7,n.y)); c=mix(c,vec3(.3,.17,.085),smoothstep(.08,.12,p.z)*smoothstep(.2,.17,p.y)*.5); if(p.z<-.19) c=n.y>0.?vec3(.03,.025,.02):vec3(.7,.66,.6);
    if(vK>3.5){ float e=(vK-4.)/.4; c=gl_FrontFacing?vec3(.32,.2,.16):vec3(.18,.12,.075); c=mix(c,vec3(.02,.015,.012),smoothstep(.72,.9,e)); } else if(vK>1.5){ c=vec3(.012,.007,.004); gloss=5.; }`;
  const hareBody = () => { const S = skinOver(hareClay, small ? .0072 : .0058, [-.08, -.01, -.24], [.08, .31, .26]); for (const s of [1, -1]) { ear(S, s, [.013, .283, .16], [.048, .412, .095], .021, .6, 4); ball(S, s * .0285, .257, .191, .0082, 2); } return dress(S, hareClay, .009, (k, x) => k > 3.5 ? x > 0 ? 5 : 6 : k > .5 ? 4 : false); };

  // ---- Peacock ----
  const birdClay = [
    [0, .05, .85, [0, .44, -.16, .06], [0, .43, .02, .105]], [1, .05, .85, [0, .43, .02, .105], [0, .47, .13, .085]], [1, .03, .5, [.075, .47, .06, .07], [.06, .46, -.14, .045]],
    [2, .06, .9, [0, .5, .14, .062], [0, .64, .195, .037]], [3, .05, .95, [0, .62, .19, .039], [0, .8, .215, .023]], [4, .015, .9, [0, .82, .22, .027], [0, .822, .238, .022]], [4, .008, .8, [0, .816, .255, .011], [0, .808, .288, .003]],
    [16, .03, .85, [.05, .4, -.0, .06], [.055, .31, .035, .038]], [17, .012, 1, [.055, .31, .035, .028], [.055, .215, -.045, .012]], [18, .008, 1, [.055, .21, -.047, .0105], [.055, .03, -.005, .0085]], [19, .006, 1, [.055, .014, -.03, .007], [.055, .008, .07, .0055]], [19, .006, 1, [.055, .012, .0, .007], [.078, .008, .055, .0055]], [19, .006, 1, [.055, .012, .0, .007], [.032, .008, .055, .0055]],
  ];
  const BIRD = { leg: .36, bound: .35, flex: .02, lift: .8, mid: [0, .43, 0], neck: [0, .5, .13], neck2: [0, .64, .2], curl: -.3, head: [0, .81, .217], ear: [0, .85, .22], tail: [0, .46, -.2], when: { walk: [0, 0, 0, .5], run: [0, 0, 0, .5] }, fore: null, hind: [[.41, 0], [.31, .035], [.213, -.047], [.03, -.005], [.01, .07]] };
  const birdSkin = `float f=vn(vec2(p.z*60.,p.y*60.+p.x*40.)); vec3 v=normalize(vViewPosition); float s=pow(1.-max(0.,dot(normalize(vNormal),v)),1.3); vec3 blue=mix(vec3(.004,.03,.23),vec3(.0,.2,.34),s*.9+f*.15)*(.7+.6*f); c=blue; float back=smoothstep(.02,-.08,p.z)*smoothstep(-.1,.5,n.y);
    vec2 q=vec2(atan(p.x,p.y-.3)*9.,p.z*42.); q.x+=step(.5,fract(q.y*.5))*.5; float sc=length(fract(q)-.5); c=mix(c,mix(vec3(.28,.2,.03),vec3(.01,.16,.06),smoothstep(.2,.5,sc)),back);
    float wing=step(.052,abs(p.x))*smoothstep(.09,.05,p.z)*smoothstep(.4,.43,p.y)*step(p.y,.56); c=mix(c,mix(vec3(.4,.32,.21),vec3(.045,.038,.034),smoothstep(-.25,.35,sin(p.z*150.+p.y*60.+vn(p.zy*34.)*9.)))*(.7+.5*f),wing); if(p.y<.39&&p.z<.12) c=vec3(.05,.04,.035); if(p.y<.24) c=vec3(.2,.17,.14); gloss=.7;
    if(p.y>.8){ float w=step(abs(p.y-.838),.006)+step(abs(p.y-.806),.007)*step(p.z,.24); c=mix(c,vec3(.75),w*step(.014,abs(p.x))); if(p.z>.262) c=vec3(.16,.14,.12); }
    if(vK>4.5&&vK<8.){ float e=vK-5.; c=mix(vec3(.02,.05,.09),vec3(.0,.2,.42),smoothstep(.8,1.,e)); } else if(vK>1.5&&vK<3.){ c=vec3(.01); gloss=5.; }`;
  const birdBody = () => { const S = skinOver(birdClay, small ? .0105 : .0082, [-.13, -.01, -.24], [.13, .87, .31]); for (const s of [1, -1]) ball(S, s * .0205, .826, .236, .0052, 2); for (let i = 0; i < 9; i++) { const a = (i - 4) * .16, z = i % 2 * .006; rod(S, [[0, .843, .218, .0016], [Math.sin(a) * .035, .845 + .04 * Math.cos(a), .205 + z, .001], [Math.sin(a) * .055, .845 + .062 * Math.cos(a), .198 + z, .0052], [Math.sin(a) * .064, .845 + .074 * Math.cos(a), .194 + z, .0006]], 4, 5); } return dress(S, birdClay, .014, (k) => k > .5 ? 4 : false); };
  // his train: a hundred long feathers laid over one another, trailing behind him; each ends in an eye
  const trainMat = () => { const wave = { value: 0 }, lag = { value: 0 }, m = lit(new T.MeshStandardMaterial({ roughness: .45, side: T.DoubleSide }), (s) => { s.uniforms.wave = wave; s.uniforms.lag = lag;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float wave,lag; attribute vec3 fe; varying vec2 vU; varying float vF,vL;").replace("#include <begin_vertex>", "vU=uv; vF=fe.x; vL=fe.z; float al=fe.y; vec3 transformed=position; transformed.y+=sin(wave*6.2832-al*5.+fe.x*2.)*.012*al; transformed.x+=lag*al*al*.5+sin(wave*3.1416-al*3.+fe.x)*.02*al;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vU; varying float vF,vL;").replace("#include <map_fragment>", `{ float x=abs(vU.x*2.-1.), y=vU.y, comb=mix(vn(vec2(vU.x*70.+y*9.,y*30.+vF*9.)),.5,smoothstep(.15,.6,fwidth(vU.x)*22.)); vec2 e=vec2(x*.72,(y*vL-vL+.05)/.04); float r=length(e), w=mix(.34+.22*comb,.98,smoothstep(1.2,.55,r)); if(x>w+smoothstep(.85,.0,y)*.1||y>.985+.015*comb-x*x*.05) discard;
      vec3 sh=normalize(vViewPosition); float ir=pow(1.-abs(dot(normalize(vNormal),sh)),1.2); vec3 c=mix(vec3(.022,.07,.028),vec3(.1,.085,.028),comb)*mix(vec3(1.),vec3(.75,1.12,1.),ir); c=mix(c,vec3(.1,.07,.03),smoothstep(.06,.02,x)); c=mix(c,vec3(.28,.16,.035),smoothstep(.95,.85,r)); c=mix(c,vec3(.012,.2,.17),smoothstep(.62,.55,r)); c=mix(c,vec3(.012,.012,.11),smoothstep(.4,.34,length(e-vec2(0.,-.06))-smoothstep(.1,0.,x)*.06*step(e.y,0.))); diffuseColor.rgb=c*(.55+.7*comb); gloss=.5; }`); });
    m.wave = wave; m.lag = lag; m.customProgramCacheKey = () => "train"; return m; };
  const trainGeo = () => { const P = [], N = [], U = [], F = [], I = [], n = small ? 70 : 140, m = small ? 10 : 14; for (let i = 0; i < n; i++) { const a = (i * .618 % 1) * 2 - 1, far = Math.pow((i + .5) / n, .8), L = .35 + 1.05 * far, w = .017 + .009 * far, id = i * .37 % 1, o = P.length / 3, up = (1 - far) * .05;
      for (let k = 0; k <= m; k++) { const t = k / m, d = L * t, z = -.16 - d, spread = a * (.04 + .17 * smooth(d / .85)) * (1 - .5 * smooth((d - .7) / .75)), y = .022 + .03 * (1 - far) + .44 * (1 - smooth(d / .7)) - spread * spread * .9; for (const s of [-1, 1]) { const W = s * w * (.7 + .6 * smooth((t - .7) / .2)), roll = -spread * .8 + (id - .5) * .25; P.push(spread + W, y - .006 * i / n + W * roll, z); N.push(-roll, 1, -.12 * (1 - smooth(d / .7))); U.push(s * .5 + .5, t); F.push(id, d / 1.4, L); } if (k) { const q = o + (k - 1) * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setAttribute("fe", new T.Float32BufferAttribute(F, 3)); g.setIndex(I); return g; };

  // ---- The company ----
  // Between two places of his way everyone goes smoothly; how fast he goes decides whether he stands, walks or runs
  const { trail } = C, P = (z, off) => [trail(z) + off, z], herd = [], shades = [];
  const shadeMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: .62 } }, vertexShader: "varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform float k; varying vec2 u; void main(){ float r=dot(u,u); gl_FragColor=vec4(.01,.012,.008,k*smoothstep(1.,.1,r)); }" });
  const beast = (rig, geo, skin, scale, way, o = {}) => { const m = coat(skin, { side: T.DoubleSide, ...o.coat }), body = add(new T.Mesh(geo, m)), dark = add(new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadeMat)); body.scale.setScalar(scale); dark.layers.set(2); dark.renderOrder = 1; dark.scale.set(rig.leg * scale * .75, 1, rig.leg * scale * 2.1);
    const b = { rig, m, body, dark, scale, way: way.map((w) => [w[0], ...P(w[2], w[1])]), phase: herd.length * .31, neck: 0, nod: 0, turn: 0, run: 0, stir: 0, head: way[0][3] ?? 0, id: herd.length * 1.7, ...o }; b.yaw = b.head; herd.push(b); return b; };
  const placeOf = (w, t) => { if (t <= w[0][0]) return [w[0][1], w[0][2]]; const n = w.length - 1; if (t >= w[n][0]) return [w[n][1], w[n][2]]; let i = 0; while (t > w[i + 1][0]) i++; const a = w[Math.max(0, i - 1)], b = w[i], c = w[i + 1], d = w[Math.min(n, i + 2)], h = c[0] - b[0], u = (t - b[0]) / h, q = u * u, r = q * u, tan = (e, f, g, k) => { const l = g[0] - f[0], x = f[0] - e[0], y = l && (g[k] - f[k]) / l; return !x || !l ? 0 : (g[k] - e[k]) / (g[0] - e[0]) * (Math.hypot(f[1] - e[1], f[2] - e[2]) < .02 || Math.hypot(g[1] - f[1], g[2] - f[2]) < .02 ? 0 : 1); };
    return [1, 2].map((k) => { const m1 = tan(a, b, c, k) * h, m2 = i + 2 > n ? (c[k] - b[k]) : tan(b, c, d, k) * h; return (2 * r - 3 * q + 1) * b[k] + (r - 2 * q + u) * m1 + (3 * q - 2 * r) * c[k] + (r - q) * m2; }); };
  const rest = () => new Promise((r) => setTimeout(r)), CLOCK = matchMedia("(max-width:760px)").matches ? 14 / 16 : 1; // the walk takes 14 seconds on a phone, 16 elsewhere: everyone keeps step with it
  const stag = deerBody(true); await rest(); const doe = deerBody(false); await rest(); const hare = hareBody(); await rest();
  // the herd grazes in the glade; one looks up, then all look up, and they are gone
  beast(DEER, stag, deerSkin, 1, ANIMAL_WAYS[0], { graze: [-9, .4], alarm: 1.2 });
  beast(DEER, doe, deerSkin, .87, ANIMAL_WAYS[1], { graze: [-9, 1.3], alarm: 1.5 });
  beast(DEER, doe, deerSkin, .84, ANIMAL_WAYS[2], { graze: [-9, 1.8], alarm: 1.9 });
  beast(DEER, doe, deerSkin, .56, ANIMAL_WAYS[3], { graze: [-9, 2], alarm: 2.1 });
  beast(DEER, doe, deerSkin, .9, ANIMAL_WAYS[4], { graze: [-9, .9], alarm: 1.3 });
  // a hind and her calf that were deeper in the wood run over the path later on
  beast(DEER, doe, deerSkin, .88, ANIMAL_WAYS[5], { alarm: 0 });
  beast(DEER, doe, deerSkin, .55, ANIMAL_WAYS[6], { alarm: 0 });
  // another stag and a hind come the other way
  beast(DEER, stag, deerSkin, .97, ANIMAL_WAYS[9], { alarm: 0 }); beast(DEER, doe, deerSkin, .86, ANIMAL_WAYS[10], { alarm: 0 });
  // hares break from the ferns and run along the path before they turn off
  beast(HARE, hare, hareSkin, 1.15, ANIMAL_WAYS[7], { alarm: 0, ears: 1 });
  beast(HARE, hare, hareSkin, 1.05, ANIMAL_WAYS[8], { alarm: 0, ears: 1 });
  // the peacock walks out on the path, sees who is coming, and runs
  const train = trainMat(), cock = beast(BIRD, birdBody(), birdSkin, 1.12, ANIMAL_WAYS[11], { alarm: 5, coat: { rough: .4 }, bird: 1 });
  { const m = new T.Mesh(trainGeo(), train); m.frustumCulled = false; cock.body.add(m); things.push(m); }

  // ---- Parakeets: a flock that crosses under the leaves, screaming green ----
  const wingGeo = () => { const P = [], K = [], I = [], put = (l, k) => { const o = P.length / 3; for (const p of l) { P.push(...p); K.push(k); } for (let i = 1; i < l.length - 1; i++) I.push(o, o + i, o + i + 1); };
    const ring = [[.16, .004], [.13, .018], [.07, .026], [0, .024], [-.06, .014], [-.12, .008], [-.24, .003]]; for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < 6; k++) { const a = k * 1.0472, b = a + 1.0472, [z, r] = ring[i], [y, q] = ring[i + 1]; put([[Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * q, Math.sin(a) * q, y], [Math.cos(b) * q, Math.sin(b) * q, y], [Math.cos(b) * r, Math.sin(b) * r, z]], 0); }
    for (const s of [1, -1]) put([[s * .015, .012, .06], [s * .1, .014, .075], [s * .2, .012, .035], [s * .255, .01, -.03], [s * .16, .01, -.045], [s * .07, .01, -.055], [s * .015, .012, -.05]], s);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("side", new T.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const now = { value: 0 }, FLOCK = small ? 7 : 13, birdsM = lit(new T.MeshStandardMaterial({ roughness: .55, side: T.DoubleSide }), (s) => { s.uniforms.now = now;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float now; attribute float side; varying vec3 vP; varying float vS;").replace("#include <begin_vertex>", "vP=position; vS=side; vec3 transformed=position; float id=float(gl_InstanceID), flap=sin(now*(27.+fract(id*.37)*5.)+id*2.); if(side!=0.){ float r=abs(position.x)-.015, a=flap*.75+.12+r*flap*1.6; transformed.x=side*(.015+cos(a)*r); transformed.y+=sin(a)*r; } else transformed.y-=flap*.006;\n#ifdef USE_INSTANCING\nvFw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#endif");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP; varying float vS;").replace("#include <map_fragment>", "{ vec3 c=mix(vec3(.018,.1,.012),vec3(.05,.15,.02),vn(vP.xz*60.)); if(vS!=0.) c=mix(c,vec3(.008,.045,.035),smoothstep(.12,.24,abs(vP.x))); if(vP.z>.14) c=vec3(.3,.03,.02); if(vP.z<-.1) c=mix(c,vec3(.04,.2,.25),.6); diffuseColor.rgb=c; gloss=.3; }"); }); birdsM.customProgramCacheKey = () => "parakeet"; 
  const flock = add(new T.InstancedMesh(wingGeo(), birdsM, FLOCK)), spot = new T.Object3D();
  // ---- Butterflies in the sunlit glade ----
  const flyGeo = () => { const g = new T.PlaneGeometry(1, 1, 2, 1); g.rotateX(-Math.PI / 2); return g; }, FLIES = small ? 9 : 18, flyM = lit(new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide }), (s) => { s.uniforms.now = now;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float now; varying vec2 vU; varying float vI;").replace("#include <begin_vertex>", "vU=position.xz*2.; vec3 transformed=position; vI=float(gl_InstanceID); float a=.35+1.05*abs(sin(now*(9.+fract(vI*.41)*4.)+vI*2.)), r=abs(position.x); transformed.x=sign(position.x)*cos(a)*r; transformed.y=sin(a)*r;\n#ifdef USE_INSTANCING\nvFw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#endif");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vU; varying float vI;").replace("#include <map_fragment>", "{ vec2 q=vec2(abs(vU.x),vU.y); float a=atan(q.y+.05,q.x), r=length(q-vec2(0.,-.05)), fore=.98*pow(max(0.,sin(a*1.35+.62)),.55), hind=.66*pow(max(0.,sin(-a*1.7+.35)),.5), R=max(q.y>-.05?fore:0.,q.y<.12?hind:0.); if(q.x>.045&&r>R||q.x<=.045&&abs(q.y+.02)>.34) discard; float k=fract(vI*.618); vec3 c=k<.4?vec3(.012,.07,.26):k<.75?vec3(.42,.17,.012):vec3(.42,.4,.3); c*=.7+.5*smoothstep(.1,.5,r); float v=smoothstep(.06,.0,abs(fract(a*2.6)-.5)); c=mix(c,vec3(.012),max(smoothstep(R-.2,R-.08,r),v*.7)); if(r>R-.13) c=mix(c,vec3(.4),step(.62,fract(a*5.))*.8); if(q.x<.05) c=vec3(.02,.015,.012); diffuseColor.rgb=c; gloss=.05; }"); }); flyM.customProgramCacheKey = () => "butterfly"; 
  const flies = add(new T.InstancedMesh(flyGeo(), flyM, FLIES)); flies.userData.homes = Array.from({ length: FLIES }, (_, i) => { const z = i < FLIES * .6 ? 31 + (i * .618 % 1) * 10 : 18 + (i * .618 % 1) * 10; return [...P(z, ((i * .381 % 1) - .5) * 4.4), z, .5 + (i * .27 % 1) * 1.1]; });

  // c: how far the walk has come, in sixteenths. s: seconds that never stop
  const st = { ears: [0, 0, 0] }; let was = null;
  const live = (s, dt, eye, c) => {
    const jump = was === null || Math.abs(c - was) > .5; was = c; now.value = s;
    for (const b of herd) {
      const [x, z] = placeOf(b.way, c), [x1, z1] = placeOf(b.way, c + .06), [x0, z0] = placeOf(b.way, c - .06), v = Math.hypot(x1 - x0, z1 - z0) / .12 / CLOCK, L = b.rig.leg * b.scale, gone = c > b.way[b.way.length - 1][0]; b.body.visible = b.dark.visible = !gone; if (gone) continue;
      const pace = v / Math.sqrt(9.8 * L), run = smooth((pace - .9) / .7), stir = smooth(pace / .28), e = jump ? 1 : 1 - Math.exp(-dt * 9); b.run += (run - b.run) * e; b.stir += (stir - b.stir) * e;
      const W = GAITS.walk, R = GAITS.run, turns = mix(v / (W.reach / W.duty * L * 1.02), Math.min(v / (R.reach / R.duty * L), (b.bird ? 3.6 : 2.6) / Math.sqrt(L / .7)), b.run); b.phase = jump ? c * 2.2 + b.id : b.phase + turns * dt;
      if (v > .15) { const want = Math.atan2(x1 - x0, z1 - z0), d = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)); b.yaw += d * (jump ? 1 : 1 - Math.exp(-dt * 7)); b.lean = clamp(-d * .5 * b.run, -.22, .22); } else b.lean = 0;
      const y = ground(x, z), hx = Math.sin(b.yaw) * L * .6, hz = Math.cos(b.yaw) * L * .6, tilt = Math.atan2(ground(x - hx, z - hz) - ground(x + hx, z + hz), L * 1.2) * .7; b.body.position.set(x, y, z); b.body.rotation.set(tilt, b.yaw, 0, "YXZ"); b.dark.position.set(x, y + .05, z); b.dark.rotation.copy(b.body.rotation);
      // heads: grazing, then up and turned to whoever is coming; stretched forward in flight
      const to = Math.atan2(eye.x - x, eye.z - z) - b.yaw, side = clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1.5, 1.5), graze = b.graze && c < b.graze[1] && !b.run, look = c >= b.alarm && b.run < .4, near = Math.sin(s * .7 + b.id) * .5 + Math.sin(s * .31 + b.id * 2);
      const neck = b.bird ? mix(look ? -.02 : .12 + .1 * Math.sin(b.phase * 12.566) * b.stir, .5, b.run) : mix(graze ? 1.12 + .05 * Math.sin(s * 1.1 + b.id) : look ? -.12 : .12, .34, b.run), nod = b.bird ? mix(0, -.3, b.run) : mix(graze ? -.42 + .07 * Math.sin(s * 5.2 + b.id) : look ? .06 : 0, -.3, b.run), turn = look ? side : graze ? near * .18 : near * .2 * (1 - b.run), k = jump ? 1 : 1 - Math.exp(-dt * (graze ? 2.5 : 5.5));
      b.neck += (neck - b.neck) * k; b.nod += (nod - b.nod) * k; b.turn += (turn - b.turn) * k; st.phase = b.phase; st.run = b.run; st.stir = b.stir; st.neck = b.neck; st.nod = b.nod; st.turn = b.turn; st.lean = b.lean; st.breath = Math.sin(s * 2.1 + b.id);
      const flick = (q) => Math.pow(Math.max(0, Math.sin(s * (1.3 + q * .4) + b.id * (2 + q))), 24) * .8; st.ears[0] = look ? -.15 : .3 * flick(0); st.ears[1] = look ? -.15 : .3 * flick(1); st.ears[2] = b.ears ? -.1 - .75 * b.run : -.3 * b.run + .5 * flick(2); st.tail = b.bird ? 0 : b.ears ? -.2 : -mix(look ? .5 : .15 * flick(3), 2, b.run); st.wag = b.graze && !b.run ? Math.sin(s * 9 + b.id) * .5 * flick(1.5) : 0; pose(b.rig, st, b.m.bones.value);
      if (b.bird) { train.wave.value = b.phase; train.lag.value = clamp(-b.lean * 2, -.4, .4); }
    }
    for (let i = 0; i < FLOCK; i++) { const u = (c + (i * .37 % 1) * 1.1 - (c > 6 ? 7.4 : .7)) / 3.4, a = (i * .618 % 1), z = (c > 6 ? 21 : 34) + (a - .5) * 6 - u * 3, x = mix(-13, 13, c > 6 ? 1 - u : u) + trail(z); spot.position.set(x, 4.3 + (i * .27 % 1) * 2.2 + Math.sin(s * 2.1 + i) * .25 + Math.pow(u - .5, 2) * 3, z); spot.rotation.set(-.05, (c > 6 ? -1 : 1) * 1.75, Math.sin(s * 1.7 + i * 2) * .25, "YXZ"); spot.scale.setScalar(u > 0 && u < 1 ? 1.15 : 0); spot.updateMatrix(); flock.setMatrixAt(i, spot.matrix); } flock.instanceMatrix.needsUpdate = true;
    flies.userData.homes.forEach(([hx, , hz, h], i) => { const q = s * (.55 + (i % 5) * .06) + i * 2.4, x = hx + Math.sin(q) * .7 + Math.sin(q * 2.7) * .22, z = hz + Math.cos(q * .83) * .6; spot.position.set(x, ground(x, z) + h + Math.sin(q * 1.9) * .22 + Math.sin(s * 9 + i) * .03, z); spot.rotation.set(-.35, Math.atan2(Math.cos(q), -Math.sin(q * .83)), 0, "YXZ"); spot.scale.setScalar(.075 + (i % 3) * .012); spot.updateMatrix(); flies.setMatrixAt(i, spot.matrix); }); flies.instanceMatrix.needsUpdate = true;
  };
  return { things, live, GAITS, DEER, HARE, BIRD, pose, coat, deerBody, deerSkin, hareBody, hareSkin, birdBody, birdSkin, trainGeo, trainMat };
};
makeAnimals.ways = ANIMAL_WAYS;
