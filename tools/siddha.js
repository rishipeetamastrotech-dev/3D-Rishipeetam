// The Siddha at the end of the walk: a yogi of immense age, worn to skin and bone by his penance, with creepers grown over him, risen a little into the air.
// His face is the face of the painting the owner chose (anatomy/painting.png, which is kept out of the repository), laid over the sculpted head. The rest is worked
// with the rishis' own tools (rishis.js, carve.js, body.js), but in flesh and hair instead of stone, so every place also has a colour.
// Runs as a worker: { W } in, finished maps out.
importScripts("rishis.js");
const SKIN = 1, HAIR = 2, CLOTH = 3, VINE = 4, LEAF = 5, BEAD = 6, STRAW = 7;
const readUV = async () => { // the skin's own pattern: which place of the photographed skin belongs to every corner of every face
  const t = await (await fetch("anatomy/3dobjs/base.obj")).text(), vt = [], out = []; let g = "";
  for (const l of t.split("\n")) if (l.startsWith("vt ")) { const p = l.split(/\s+/); vt.push([+p[1], +p[2]]); } else if (l.startsWith("g ")) g = l.slice(2).trim(); else if (g === "body" && l.startsWith("f ")) out.push(l.trim().split(/\s+/).slice(1).map((q) => vt[parseInt(q.split("/")[1]) - 1]));
  return out;
};
const halve = (F, n) => { for (; n--;) { const out = []; for (const f of F) { const m = f.length, c = [0, 1].map((k) => f.reduce((s, p) => s + p[k], 0) / m), e = f.map((p, i) => { const q = f[(i + 1) % m]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }); f.forEach((p, i) => out.push([p, e[i], c, e[(i + m - 1) % m]])); } F = out; } return F; };
const photo = async (p) => { const b = await createImageBitmap(await (await fetch(p)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext("2d"); x.drawImage(b, 0, 0); return { w: b.width, h: b.height, d: x.getImageData(0, 0, b.width, b.height).data }; };


// ---- Hair that has not been cut or combed for lifetimes ----
// A lock swept along a path. Beside its form it leaves behind, for every place it covers, how far along the lock and how far round it that place lies, so that strands can be drawn there afterwards
let count = 0;
const cordOf = (S, path, r, { around = 14, flat = .9, form = null, mat = HAIR, tone = .5, up = [0, 0, 1] } = {}) => {
  const m = path.length, K = 6, id = ++count, A = new Float64Array((m * (around + 1) + 2) * K), faces = []; let side = null, run = 0;
  for (let i = 0; i < m; i++) {
    const t = i / (m - 1), d = norm3(sub3(path[Math.min(m - 1, i + 1)], path[Math.max(0, i - 1)])), s2 = cross3(d, up); if (i) run += len3(sub3(path[i], path[i - 1]));
    side = side ? norm3(add3(side, d, -dot3(side, d))) : norm3(len3(s2) > .2 ? s2 : [1, 0, 0]); if (len3(s2) > .25) side = norm3(mix3(side, dot3(s2, side) < 0 ? mul3(norm3(s2), -1) : norm3(s2), .5)); const u = cross3(side, d), R = r(t);
    for (let j = 0; j <= around; j++) { const a = j / around * 6.28319, k = R * (form ? form(t, a, run) : 1), c = Math.cos(a) * k, q = Math.sin(a) * k * flat, o = (i * (around + 1) + j) * K; for (let e = 0; e < 3; e++) A[o + e] = path[i][e] + side[e] * c + u[e] * q; A[o + 3] = run; A[o + 4] = j / around; A[o + 5] = id + clamp(tone, 0, .999); if (i && j) { const b = i * (around + 1) + j; faces.push([b - around - 2, b - around - 1, b, b - 1]); } }
  }
  const a = m * (around + 1); [[0, 0], [m - 1, (m - 1) * (around + 1)]].forEach(([i, b], n) => { const o = (a + n) * K; for (let e = 0; e < 3; e++) A[o + e] = path[i][e]; A[o + 3] = n ? run : 0; A[o + 4] = .25; A[o + 5] = id + clamp(tone, 0, .999); for (let j = 0; j < around; j++) faces.push([a + n, b + j, b + j + 1]); });
  S.draw(faces, A, K, { keep: S.lay, fig: mat });
};
// one matted lock: thick, lumpy, felted, never quite round
const jata = (S, P, r, o = {}) => { const e = rnd(0, 99), n = Math.max(14, Math.round(o.n || 70)), path = curve(P, n), wob = o.wob ?? .05; for (let i = 0; i <= n; i++) { const t = i / n, w = wob * smooth(t * 5); path[i] = [path[i][0] + w * noise(t * 7, e, 1) * 2, path[i][1] + w * noise(t * 7, e, 5), path[i][2] + w * noise(t * 6, e, 9)]; }
  cordOf(S, path, (t) => r * Math.min(1, (o.root ?? .7) + t * 7) * (t < .6 ? 1 : mix(o.tip ?? .2, 1, Math.pow(1 - Math.pow((t - .6) / .4, 2.4), .8))) * (1 + .16 * noise(t * 9, e, 3) + .1 * noise(t * 23, e, 7)), { around: 18, flat: .92, tone: o.tone, form: (t, a, u) => 1 + .07 * Math.cos(2 * a + u * 3.2 + e) + .05 * Math.cos(3 * a - u * 5.1 + e) }); };
// lays a path down on whatever is there: x and y are kept, and it comes to rest on the highest thing below it, a little sunk in
const laid = (S, P, r, sink = .35, n = 26) => { const z0 = P[0][2] ?? -9, q = curve(P.map(([x, y]) => [x, y]), n).map(([x, y], i) => { const f = S.calmFront(x, y, r * 1.4); return [x, y, Math.max(i < n * .12 ? z0 - i * .06 : -9, f > -50 ? f + r * (1 - sink) : -9)]; }); let last = q.find((p) => p[2] > -5)?.[2] ?? 0; q.forEach((p) => { if (p[2] < -5) p[2] = last; last = p[2]; }); for (let k = 0; k < 3; k++) for (let i = 1; i < q.length - 1; i++) q[i][2] = Math.max(q[i][2] - r * .4, (q[i - 1][2] + q[i][2] * 2 + q[i + 1][2]) / 4); return q; };

const siddha = async (S, stage) => {
  S.lay = [0, 1, 2].map(() => new Float32Array(S.n)); const plain = S.draw; S.mat = SKIN; S.draw = (f, A, k = 3, o = {}) => plain(f, A, k, { fig: S.mat, ...o });
  const long = { "measure/measure-upperarm-length-incr": .4, "measure/measure-lowerarm-length-incr": .45 }, hand = (s) => ({ to: [3.05 * s, .02, 2.85], pole: [.55 * s, -.1, -.8], dir: [.4 * s, -.5, .77], palm: [.12 * s, .66, .74], oppose: 30, curl: [[14, 26, 24], [38, 54, 28], [5, 9, 7], [7, 12, 8], [10, 16, 10]], fan: [0, 2, 2, -3, -9] });
  const F = await figure(S, { frame: { s: .285, x: 0, y: .59, z: -.02, deep: 1 }, hair: { thick: .05, recede: .3, high: 0 },
    build: { age: 1, muscle: .3, weight: .04, race: { caucasian: .55, african: .2, asian: .25 }, extra: { ...long, "nose/nose-hump-incr": .4, "nose/nose-scale-vert-incr": .25, "cheek/*-cheek-inner-decr": .35, "cheek/*-cheek-bones-incr": .55, "cheek/*-cheek-volume-decr": .35, "head/head-fat-decr": .35, "head/head-oval": .5, "forehead/forehead-scale-vert-decr": .5, "eyes/*-eye-trans-out": .6, "eyes/*-eye-bag-incr": .25, "expression/units/caucasian/mouth-corner-puller": .35, "expression/units/caucasian/eyebrows-#-inner-up": .15,
      "armslegs/*-upperarm-fat-decr": .8, "armslegs/*-lowerarm-fat-decr": .7, "armslegs/*-upperleg-fat-decr": .8, "armslegs/*-lowerleg-fat-decr": 1, "armslegs/*-lowerleg-muscle-decr": .7, "armslegs/*-upperleg-muscle-decr": .5, "armslegs/*-hand-scale-incr": .25, "stomach/stomach-tone-incr": .4, "stomach/stomach-pregnant-decr": .6, "torso/torso-muscle-pectoral-decr": .6, "ears/*-ear-lobe-incr": .7, "torso/torso-vshape-incr": .2 } },
    pose: { spine: [-1, 0, 0], neck: [1, 0, 0], head: [2, 0, 0], shrug: { L: [-1, -3], R: [-1, -3] }, legL: { to: [-1, .12, 2.75], pole: [1, -.3, .7], toe: [-.8, -.1, -.5], sole: [0, 1, .4] }, legR: { to: [1.05, -.3, 3], pole: [-1, -.3, .7], toe: [.8, -.1, -.5], sole: [0, 1, .4] }, armL: hand(1), armR: hand(-1) } });
  const { W, H, n, px } = S, k = S.F().s, fr = S.F(), X = (i) => ((i + .5) / px - PW / 2 - fr.x) / k, Y = (j) => ((j + .5) / px - fr.y) / k, [rx, ry, rz, hairy, arms, hd, grown] = F.maps;
  // the photographed skin is laid over the same body
  { const uvs = halve(await readUV(), 2), A3 = F.skin((v, r, g, b) => g * .05 + b * .07), m = A3.A.length / 10, B = new Float64Array(uvs.length * 4 * 5), faces = []; let o = 0, c = 0; A3.faces.forEach((f, i) => { const q = []; f.forEach((v, j) => { B[o] = A3.A[v * 10]; B[o + 1] = A3.A[v * 10 + 1]; B[o + 2] = A3.A[v * 10 + 2]; B[o + 3] = uvs[i][j][0]; B[o + 4] = uvs[i][j][1]; o += 5; q.push(c++); }); faces.push(q); }); S.uv = [new Float32Array(n), new Float32Array(n)]; S.draw(faces, B, 5, { into: S.sheet(), keep: S.uv }); }
  const bare = Float32Array.from(S.z), skin = (o) => S.fig[o] === SKIN && S.z[o] > -5;

  // ---- Skin and bone ----
  const d = new Float32Array(n), both2 = (f) => { for (const s of [-1, 1]) f(s); }, arch = (x) => 2.5 - 1.02 * (Math.sqrt(Math.pow(x / 1.2, 2) + .05) - .2236), hump = (h) => (q, t) => h * k * Math.pow(Math.cos(q * 1.5708), 1.5) * smooth(t * 5) * smooth((1 - t) * 5);
  both2((s) => {
    for (let i = 0; i < 9; i++) { const y0 = 4.5 - .29 * i, xj = .8 + .075 * i, yj = y0 - .36 - .035 * i, x0 = i < 6 ? .24 : xj * .62, a = i < 6 ? y0 : yj + .2; S.ridge(d, curve([[s * x0, a], [s * (x0 + xj) / 2, (a + yj) / 2 - .05], [s * xj, yj], [s * (xj + .42), yj + .06], [s * 1.62, yj + .34], [s * 1.86, yj + .72]], 40), (t) => .165, hump(.1 * (.45 + .55 * smooth((i - .5) / 3)))); }
    S.ridge(d, curve([[s * .08, 2.52], [s * .5, 2.22], [s * .95, 1.8], [s * 1.35, 1.45], [s * 1.6, 1.32]], 40), () => .17, hump(.11)); // the lower edge of the ribs
    S.ridge(d, curve([[s * .16, 4.86], [s * .6, 4.86], [s * 1.1, 5], [s * 1.55, 4.98], [s * 1.85, 4.88]], 40), () => .17, hump(.17)); // collar bone, with the hollows above and below it
    S.ridge(d, curve([[s * .35, 5.12], [s * .8, 5.18], [s * 1.25, 5.2]], 30), () => .26, hump(-.17)); S.ridge(d, curve([[s * .5, 4.62], [s * 1, 4.68], [s * 1.5, 4.62]], 30), () => .24, hump(-.09));
    S.ridge(d, curve([[s * .12, 4.9], [s * .3, 5.35], [s * .55, 5.95]], 30), () => .12, hump(.12));
  });
  S.ridge(d, [[0, 4.8], [0, 3.6], [0, 2.7]], () => .3, hump(-.05));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (!skin(o)) continue; const x = X(i), y = Y(j), trunk = smooth((.35 - arms[o]) / .3) * smooth((.4 - hd[o]) / .3) * smooth((ry[o] - .1) / .3); let q = d[o] * trunk;
    q -= k * trunk * .3 * smooth((arch(x) - y) / .55) * smooth((y - .35) / .8) * smooth((1.55 - Math.abs(x)) / .5); // the belly drawn in under the ribs
    // loose old skin: a net of fine creases, and long soft folds
    const calm = hd[o] > .5 ? .35 : 1, a1 = x * .8 + y * .6 + .1 * noise(x * 3, y * 3, 1), b1 = y * .8 - x * .6 + .1 * noise(x * 3, y * 3, 2), c1 = 1 - Math.abs(noise(a1 * 9, b1 * 12, 3)) * 2, c2 = 1 - Math.abs(noise(a1 * 21 + 5, b1 * 25, 6)) * 2; q += k * calm * (.0045 * c1 * c1 + .003 * c2 + .03 * fbm(x * 1.9, y * 2.6, 8, 3)); S.z[o] += q; }
  // veins, sinews and bones of the arms and shins
  { const e = new Float32Array(n), arm = (s) => ["upperarm01", "lowerarm01", "wrist"].map((b) => F.at(b + (s > 0 ? ".L" : ".R"))); reseed(31);
    both2((s) => { const [a, b, c] = arm(s), on = (t, off) => { const p = t < 1 ? mix3(a, b, t) : mix3(b, c, t - 1), q = t < 1 ? sub3(b, a) : sub3(c, b), l = Math.hypot(q[0], q[1]); return [p[0] - q[1] / l * off, p[1] + q[0] / l * off]; };
      S.ridge(e, curve([on(.35, .1 * s), on(.75, .06 * s), on(1.02, .02), on(1.4, -.03 * s), on(1.95, -.05 * s)], 60), () => .2, hump(.05)); S.ridge(e, curve([on(1.1, .16 * s), on(1.5, .13 * s), on(1.95, .08 * s)], 40), () => .1, hump(.045)); S.ridge(e, curve([on(1.35, .03 * s), on(1.7, .02 * s), on(1.97, .01 * s)], 40), () => .09, hump(-.05));
      for (const [t0, t1, o0] of [[.45, 1.15, -.06], [1.05, 1.9, .07], [1.1, 1.85, -.13], [1.3, 1.93, .0]]) S.ridge(e, Array.from({ length: 40 }, (_, i) => { const t = mix(t0, t1, i / 39); return on(t, o0 * s + .07 * noise(t * 5, o0 * 30, s)); }), () => .042, hump(.032)); });
    both2((s) => { const q = s > 0 ? "L" : "R", a = F.at("lowerleg01." + q), b = F.at("foot." + q); S.ridge(e, curve([[a[0] - s * .1, a[1] + .22], [mix(a[0], b[0], .4), mix(a[1], b[1], .4) + .14], [mix(a[0], b[0], .85), mix(a[1], b[1], .85) + .1]], 50), () => .13, hump(.055)); for (const u of [-.12, .1]) S.ridge(e, Array.from({ length: 40 }, (_, i) => { const t = mix(.15, .8, i / 39); return [mix(a[0], b[0], t), mix(a[1], b[1], t) + u + .1 * noise(t * 5, u * 9, s + 3)]; }), () => .045, hump(.03)); });
    for (let o = 0; o < n; o++) if (skin(o) && e[o] && Math.abs(bare[o] - S.z[o]) < .1) S.z[o] += e[o]; }
  // the face: lines of age, gentle, for he is at peace
  { const L = F.L, e = new Float32Array(n), line = (P, w, h) => { const q = curve(P, 24).map(([x, y]) => F.root(x, y)?.p).filter(Boolean); if (q.length > 3) S.ridge(e, q, () => w, (a, t) => h * k * Math.cos(a * 1.5708) * smooth(t * 4) * smooth((1 - t) * 4)); }, br = L.brow[1];
    for (const [y, w, h] of [[.24, .5, -.02], [.36, .56, -.026], [.49, .5, -.022], [.6, .4, -.014]]) line([[-w, br + y - .05], [-w * .5, br + y + .02], [0, br + y - .015], [w * .5, br + y + .025], [w, br + y - .04]], .035, h);
    both2((s) => { const cx = L.browOut[0] + .02, ey = L.eye[1]; for (const a of [.13, .03, -.07, -.16]) line([[s * cx, ey + a * .35 - .02], [s * (cx + .12), ey + a * .8 - .02], [s * (cx + .22), ey + a * 1.5 - .04]], .022, -.017); line([[s * .16, L.nose[1] + .06], [s * .3, L.nose[1] - .08], [s * .4, L.seam[1] + .02]], .05, -.03); line([[s * .12, ey - .17], [s * .27, ey - .23], [s * .42, ey - .16]], .03, -.018); });
    for (let o = 0; o < n; o++) if (skin(o) && hd[o] > .4) S.z[o] += e[o]; }
  if (stage === "bare") return F;

  // ---- Cloth, beads, the grass he sits on ----
  S.mat = CLOTH;
  { const lap = legs(S, F, .07, -3.6, 1.25), m = belted(S, either(seen(lap), S.mask([[-1.3, 1], [1.3, 1], [1.9, -.6], [0, -1], [-1.9, -.6]])), 1.02, { dip: .12 });
    cloth(S, lap, m, { thick: .05, reach: 22, folds: [[fan([[-1.4, .9], [-.7, .3], [.5, .1], [1.6, .2]], [[-2.9, -.7], [-1, -.75], [.9, -.8], [2.9, -.7]], 13, .1, { early: .3, late: .2 }), .15, .07], [fan([[-1.4, .95], [-1.9, .3], [-2.6, -.2]], [[-.4, .5], [-1.2, -.2], [-2.6, -.8]], 6, .1, { seed: 4 }), .12, .05], [fan([[1.4, .95], [1.9, .3], [2.6, -.2]], [[.4, .5], [1.2, -.2], [2.6, -.8]], 6, .1, { seed: 6 }), .12, .05]] });
    girdle(S, F, .72, 1.06, { n: 3, thick: .07, half: 1.75, dip: .12 });
    for (let o = 0; o < n; o++) if (worn.cloth[o] && S.fig[o] === 1) S.fig[o] = CLOTH; }
  S.mat = BEAD; reseed(3); beads(S, [[.55, 4.85], [.95, 4], [.8, 2.9], [0, 2.15], [-.8, 2.9], [-.95, 4], [-.55, 4.85]], .085, { big: 9, gold: 0 }); beads(S, [[.5, 4.9], [.7, 4.2], [.45, 3.5], [0, 3.2], [-.45, 3.5], [-.7, 4.2], [-.5, 4.9]], .075, { big: 12, gold: 0 });
  for (const q of ["L", "R"]) { beadRing(S, F.at("lowerarm01." + q), F.at("wrist." + q), .9, .205, .05, { gold: 0 }); beadRing(S, F.at("upperarm01." + q), F.at("lowerarm01." + q), .6, .29, .055, { gold: 0 }); }

  // ---- Creepers and roots that have grown over him ----
  const leafAt = (c, dir, out, l, tone) => { // one leaf of the creeper: heart-shaped, its midrib sunk, its tip drawn out
    const D = norm3(dir), N1 = norm3(add3(out, D, -dot3(out, D))), Q = cross3(D, N1), nu = 14, nv = 12, K = 6, A = new Float64Array((nu + 1) * (nv + 1) * K), faces = [], id = ++count, bow = rnd(.1, .35), cup = rnd(.05, .3), tw = rnd(-.3, .3);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const t = i / nu, v = j / nv * 2 - 1, w = .5 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .85) * (1 - .35 * t) + .004, o = (i * (nv + 1) + j) * K, lift = -bow * t * t + cup * v * v * w * 1.6 + .02 * Math.sin(v * 9 + t * 11) + .05 * Math.abs(v) * w, back = t < .12 ? -.1 * Math.abs(v) * (1 - t / .12) : 0, p = add3(add3(add3(c, D, l * (t + back)), Q, l * w * v), N1, l * (lift + tw * v * w)); A.set(p, o); A[o + 3] = t; A[o + 4] = v; A[o + 5] = id + clamp(tone, 0, .999); if (i && j) { const b = i * (nv + 1) + j; faces.push([b - nv - 2, b - nv - 1, b, b - 1]); } }
    S.draw(faces, A, K, { keep: S.lay, fig: LEAF }); };
  const vine = (path, r, every, size, o = {}) => { const e = rnd(0, 50); cordOf(S, path, (t) => r * (1 - .6 * t) * (1 + .2 * noise(t * 14, e, 2)), { around: 12, mat: VINE, tone: rnd(.2, .8), form: (t, a, u) => 1 + .08 * Math.cos(3 * a + u * 4) }); let run = rnd(0, every), k = 0;
    for (let i = 1; i < path.length - 1; i++) { run += len3(sub3(path[i], path[i - 1])); if (run < every) continue; run -= every * rnd(.75, 1.2); k++; const d = norm3(sub3(path[i + 1], path[i - 1])), s = k % 2 ? 1 : -1, side = norm3(cross3(d, [0, 0, 1])), dir = [side[0] * s * .8 + d[0] * .4 + rnd(-.3, .3), side[1] * s * .8 + d[1] * .4 - .35 + rnd(-.3, .2), rnd(.2, .6)], c = add3(path[i], norm3(dir), r + .03), l = size * rnd(.7, 1.25) * (o.small ? 1 - .4 * i / path.length : 1); cordOf(S, [path[i], mix3(path[i], c, .5), c, add3(c, norm3(dir), .05)], () => .012, { around: 6, mat: VINE, tone: .6 }); leafAt(c, dir, [rnd(-.45, .45), rnd(.0, .7), 1], l, rnd()); } };
  reseed(21); S.still();
  { const [a, b, c] = ["upperarm01.L", "lowerarm01.L", "wrist.L"].map(F.at), coilOn = (t0, t1, turns, ph, r0) => Array.from({ length: 150 }, (_, i) => { const t = mix(t0, t1, i / 149), p = t < 1 ? mix3(a, b, t) : mix3(b, c, t - 1), ax = norm3(t < 1 ? sub3(b, a) : sub3(c, b)), e1 = norm3(cross3(ax, [0, 0, 1])), e2 = cross3(e1, ax), g = ph + (t - t0) / (t1 - t0) * turns * 6.28319 + .4 * noise(t * 5, ph, 2), R = r0 + mix(.47, .25, smooth((t - .2) / 1.5)) + .03 * noise(t * 9, 3, ph); return add3(add3(p, e1, Math.cos(g) * R), e2, Math.sin(g) * R); });
    vine(coilOn(1.93, .35, 3.6, .4, .02), .05, .42, .33, { small: 1 }); vine(coilOn(1.6, .1, 2.3, 2.6, .03), .032, .5, .28);
    const up = laid(S, [[2.5, -1.95, 2.3], [2.42, -1.35], [2.2, -.55], [1.75, .35], [1.5, 1.2], [1.42, 2.1], [1.6, 3], [1.5, 3.9], [1.72, 4.45]], .06, .2, 150); vine(up, .062, .4, .34); S.still();
    vine(laid(S, [[-3.05, -1.98, 2.2], [-2.95, -1.2], [-2.75, -.55], [-2.3, .1], [-1.7, .75], [-1.6, 1.5]], .05, .2, 130), .055, .46, .3); S.still(); }

  // ---- Hair and beard ----
  reseed(17); const L = F.L, hl = curve([[.55, 7.36], [.62, 7.22], [.68, 7.05], [.72, 6.88], [.75, 6.7]], 40), root = (s, u) => { const [x, y] = hl[Math.round(clamp(u) * 40)], q = F.root(s * x, y); return q ? add3(q.p, q.n, -.02) : F.head([s * x, y, 1.1]); };
  const behind = (s) => { for (let i = 0; i < 15; i++) { const u = i / 14, j = rnd(-.08, .08); jata(S, [F.head([s * (.45 + .3 * u), 7.45 - .8 * u, .6]), [s * (.98 + .1 * u + j), 6.75 - .3 * u, .55], [s * (1.12 + .5 * u + j), 5.7 - .25 * u, .3], [s * (1.2 + .95 * u + j), 4.75, .05], [s * (1.3 + .75 * u + j), 3.4, -.25], [s * (1.45 + .55 * u + 2 * j), rnd(.4, 2.4), -.4]], rnd(.1, .15), { tone: rnd(.25, .6), n: 80 }); } };
  // the locks in front: from the hairline down beside the face, over the collar bones and in towards the lap, so that the ribs stay to be seen on both sides
  const front = (s, N, lift, u0, u1, r0, r1, t0, t1) => { S.still(); for (let i = 0; i < N; i++) { const u = mix(u0, u1, (i + rnd(.1, .9)) / N), p = root(s, u), [hx, hy] = hl[Math.round(clamp(u) * 40)], w = smooth(u), j = (a = .07) => rnd(-a, a), low = Math.max(.62, mix(.3, 2.9, Math.pow(u, 1.1)) + rnd(-.5, 1)), up2 = rnd(0, .06), h1 = F.head([s * (hx + .1 + .04 * w + lift), hy - .17, mix(1.3, 1.16, w) + lift]), h2 = F.head([s * (.85 + .18 * w + lift + j(.04)), 6.4, 1.2 + lift]), r = rnd(r0, r1);
      const P = [p, h1, h2, [s * (.86 + .34 * w + j(.05)), 5.55], [s * (.8 + .26 * w + j(.05)), 4.75], [s * (.7 + .22 * w + j(.05)), 3.8], [s * (.58 + .26 * w + j(.1)), 2.8]]; for (const y of [1.9, 1.1, .4]) if (y > low + .3) P.push([s * (.5 + .3 * w + j(.14)), y]); P.push([s * (.48 + .32 * w + j(.16)), Math.min(low, 2.3)]);
      const Q = curve(P.map(([x, y]) => [x, y]), 64), M = P.length - 1, z = Q.map(([x, y], q) => { const t = q / 64 * M, a = Math.min(2, Math.floor(t)), f = S.calmFront(x, y, .1), own = t < 3 ? mix(P[a][2], (P[a + 1] || [])[2] ?? 1.15, t - a) : 1.15 - (t - 3) * .4; return Math.max(own, f > -50 ? f + r * .62 : -9) + up2 * smooth(q / 12); }); for (let q = 0; q < 6; q++) for (let e = 1; e < 64; e++) z[e] = Math.max(z[e] - .03, (z[e - 1] + 2 * z[e] + z[e + 1]) / 4);
      jata(S, Q.map(([x, y], q) => [x, y, z[q]]).filter((_, q) => q % 4 === 0), r, { tone: rnd(t0, t1), n: 130, wob: .05, tip: .1, root: .3 }); } };
  for (const s of [-1, 1]) behind(s); for (const s of [-1, 1]) front(s, 7, .0, .2, 1, .085, .12, .2, .6); for (const s of [-1, 1]) front(s, 8, .05, .05, .95, .06, .1, .3, .75);
  // the beard: heavy cords first, then finer and finer ones over them
  const strand = (x0, y0, len, r, tone, { out = .15, wave = .05, bulge = .1, pull = .12 } = {}) => { const g = F.root(x0, y0); if (!g) return; const s = Math.sign(x0) || 1, f = rnd(1.6, 3.2), ph = rnd(0, 6.28), N = 11, P = [add3(g.p, g.n, -.02), add3(add3(g.p, g.n, out * .6), [0, -.1, 0])]; const a = P[1], xe = x0 * rnd(.3, .62) + rnd(-pull, pull) * .7; S.still();
      for (let i = 1; i <= N; i++) { const t = i / N, y = a[1] - len * t, x = mix(a[0], xe, smooth(t * 1.3)) + smooth(t * 4) * (wave * .35 * Math.sin(y * f + ph) * (1 + t) + .3 * noise(x0 * 1.6 + 3, y * .62, 7) + .12 * noise(x0 * 4, y * 1.5, 11)), z = S.calmFront(x, y, r * 1.2), free = mix(a[2] + out * .5, 1.35, smooth(t * 2.2)); P.push([x, y, Math.max(free - .5 * t, z > -50 ? z + r * .55 + bulge * smooth(t * 5) * smooth((1 - t) * 3) * rnd(0, 1) : -9)]); }
      for (let k = 0; k < 2; k++) for (let i = 2; i < P.length - 1; i++) P[i][2] = (P[i - 1][2] + 2 * P[i][2] + P[i + 1][2]) / 4;
      const e = rnd(0, 50); cordOf(S, curve(P, 70), (t) => r * Math.min(1, .5 + t * 5) * Math.pow(Math.max(.02, 1 - Math.pow(t, 3.5)), .7) * (1 + .15 * noise(t * 10, e, 1)), { around: 10, flat: .8, tone, form: (t, q, u) => 1 + .08 * Math.cos(2 * q + u * 4 + e) }); };
  const spots = (N, f) => { for (let i = 0; i < N; i++) { const a = rnd(-1, 1), w = Math.abs(a), x = a * .62, top = mix(5.72, 6.08, Math.pow(w, 2.2)), low = mix(5.5, 5.8, Math.pow(w, 1.5)); f(x, mix(low, top, rnd()), w); } };
  spots(60, (x, y, w) => strand(x, y, rnd(3, 4.6) * (1 - .35 * w), rnd(.06, .095), rnd(.15, .45), { out: .12, wave: .06, bulge: .16 }));
  spots(150, (x, y, w) => strand(x, y, rnd(2.2, 4.9) * (1 - .4 * w), rnd(.032, .055), rnd(.25, .7), { out: .15, wave: .075, bulge: .12 }));
  spots(120, (x, y, w) => strand(x, y, rnd(1, 4.4) * (1 - .4 * w), rnd(.016, .028), rnd(.4, .9), { out: .17, wave: .08, bulge: .06, pull: .25 }));
  for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const u = i / 33, g = F.root(s * mix(.03, .3, u), mix(6, 5.93, u) - rnd(0, .07)); if (!g) continue; S.still(); const c = [s * rnd(.33, .46), 5.62 + rnd(-.06, .08)], e = [s * rnd(.34, .52), rnd(5, 5.4)], P = [add3(g.p, g.n, -.01), add3(add3(g.p, g.n, .13), [s * .08, -.03, 0])]; for (const [x, y] of [[mix(P[1][0], c[0], .55), mix(P[1][1], c[1], .4)], c, [mix(c[0], e[0], .5), mix(c[1], e[1], .5)], e]) P.push([x, y, S.calmFront(x, y, .06) + .06]); cordOf(S, curve(P, 40), (t) => rnd(.02, .03) * Math.min(1, .5 + 4 * t) * Math.pow(1.02 - t * t * t, .8), { around: 8, tone: rnd(.4, .85) }); }
  for (const s of [-1, 1]) for (let i = 0; i < 44; i++) { const u = i / 43, g = F.root(s * mix(.02, .34, u), mix(6, 5.95, u) - rnd(0, .06)); if (!g) continue; S.still(); const c = [s * (mix(.1, .47, u) + rnd(-.03, .03)), 5.6], e = [s * (mix(.12, .5, u) + rnd(-.05, .05)), rnd(5.1, 5.45)], P = [add3(g.p, g.n, -.01), add3(add3(g.p, g.n, .15), [s * .03, -.05, 0])]; for (const [x, y] of [c, [mix(c[0], e[0], .5), mix(c[1], e[1], .5)], e]) P.push([x, y, S.calmFront(x, y, .06) + .055]); cordOf(S, curve(P, 34), (t) => rnd(.018, .028) * Math.min(1, .5 + 4 * t) * Math.pow(1.02 - t * t * t, .8), { around: 8, tone: rnd(.45, .9) }); }
  for (const s of [-1, 1]) for (let i = 0; i < 60; i++) { const u = rnd(), p = root(s, u), l = rnd(.2, .45); cordOf(S, curve([p, add3(p, [s * l * .45, .0, .03]), add3(p, [s * l * .75, -l * .6, .02])], 10), (t) => .011 * (1.1 - t), { around: 6, tone: rnd(.3, .8) }); } // short hairs along the hairline
  for (let i = 0; i < 130; i++) { const s = i % 2 ? 1 : -1, u = rnd(), y = mix(7.4, 1.4, u), x = s * mix(.8, 1.95, smooth((7.4 - y) / 2.6)) * rnd(.92, 1.06), z = S.calmFront(x, y, .1), io = Math.round((x * k + PW / 2) * px) + Math.round((y * k + fr.y) * px) * W, q = [x, y, z > -50 ? z + .04 : .3], l = rnd(.4, 1.3); if (S.fig[io] !== HAIR) continue; const P = [q, add3(q, [s * rnd(-.05, .16), -l * .4, .05]), add3(q, [s * rnd(-.1, .3), -l, .02])]; cordOf(S, curve(P, 12), () => .006, { around: 5, tone: rnd(.4, 1) }); } // and hairs that fly loose
  S.face = F; return F;
};
// ---- Colour ----
const lin = (v) => Math.pow(v / 255, 2.2), srgb = (v) => 255 * Math.pow(clamp(v), 1 / 2.2);
const colour = async (S) => {
  const { W, H, n, px, z, fig, lay, uv } = S, F = S.face, k = S.F().s, fr = S.F(), T1 = await photo("anatomy/skins/old_darkskinned_male_diffuse.png"), C = new Float32Array(n * 3), L = F.L, [rx, ry, rz, hairy, arms, hd] = F.maps;
  const tex = (u, v) => { const x = u * T1.w - .5, y = (1 - v) * T1.h - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, at = (p, q, e) => T1.d[(clamp(q, 0, T1.h - 1) * T1.w + clamp(p, 0, T1.w - 1)) * 4 + e]; return [0, 1, 2].map((e) => lin((at(i, j, e) * (1 - a) + at(i + 1, j, e) * a) * (1 - b) + (at(i, j + 1, e) * (1 - a) + at(i + 1, j + 1, e) * a) * b)); };
  const arm = ["L", "R"].map((q) => ["upperarm01", "lowerarm01", "wrist"].map((b) => F.at(b + "." + q)));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = i + j * W; if (z[o] < -5) continue; const X = ((i + .5) / px - PW / 2 - fr.x) / k, Y = ((j + .5) / px - fr.y) / k, m = fig[o]; let c;
    if (m === SKIN) {
      const t = tex(uv[0][o], uv[1][o]), lum = (t[0] * .4 + t[1] * .5 + t[2] * .1) / .085; if (hd[o] > .5) { const b = smooth((ry[o] - 6.95) / .3) * .75 + smooth((.72 - rz[o]) / .2) * .5; [.15, .05, .019].forEach((v, e) => { t[e] = mix(t[e], v, Math.min(1, b)); }); } c = [.165 * Math.pow(t[0] / .165, 1.15), .09 * Math.pow(t[1] / .056, 1.05), .058 * Math.pow(t[2] / .021, .85)];
      // a little ash and dust in the skin
      const p1 = fbm(X * 1.1 + 3, Y * .9, 20, 4), grain = noise(X * 38, Y * 38, 4) * .5 + noise(X * 90, Y * 90, 8) * .5; let a = .3 + .6 * smooth(p1 * 2.1 + .45) + .3 * grain; if (hd[o] > .4) a *= .7;
      a = clamp(a) * .2; c = c.map((v, e) => mix(v, [.31, .3, .285][e] * (.6 + .4 * lum), a));
    } else if (m === HAIR || m === VINE || m === STRAW) {
      const u = lay[0][o], v = lay[1][o], id = Math.floor(lay[2][o]), tone = lay[2][o] - id;
      if (m === HAIR) { const f = noise(u * 1.1, v * 26 + id, 2) * .5 + noise(u * 3.7, v * 60 + id, 5) * .4, old = clamp(tone + .5 * noise(u * .8, id * 3.3, 6) + f * .55); c = [0, 1, 2].map((e) => mix(mix([.018, .021, .028][e], [.1, .11, .135][e], smooth(old * 1.7)), [.33, .35, .4][e], smooth(old * 1.6 - .72))); }
      else if (m === VINE) { const f = noise(u * 9, v * 12 + id, 3); c = [0, 1, 2].map((e) => mix([.075, .05, .03][e], [.1, .115, .045][e], tone) * (1 + .7 * f)); }
      else { const f = noise(u * 20, id, 3); c = [.33, .25, .13].map((q) => q * (.35 + .9 * tone) * (1 + .4 * f)); }
    } else if (m === LEAF) { const u = lay[0][o], v = lay[1][o], id = Math.floor(lay[2][o]), tone = lay[2][o] - id, rib = Math.max(smooth((.09 - Math.abs(v)) / .07), smooth((.13 - Math.abs(((u * 7 - Math.abs(v) * 2.2) % 1 + 1) % 1 - .5) * 1.0) / .1) * .5) , dry = smooth((tone - .72) * 5), brown = smooth(noise(u * 5, v * 4 + id, 7) * 2.2 - .25 + dry * .5); c = [0, 1, 2].map((e) => mix(mix([.035, .085, .022][e], [.085, .15, .035][e], tone), [.23, .15, .05][e], Math.max(dry * .8, brown * .7)) * (1 + .6 * rib)); }
    else if (m === BEAD) { const f = fbm(X * 24, Y * 24, 3, 3); c = [.13 * (1 + f), .055 * (1 + f), .03 * (1 + f)]; }
    else { const weave = .5 + .5 * Math.sin(X * 190) * Math.sin(Y * 190), old = smooth(fbm(X * 1.6, Y * 1.9, 14, 4) * 1.8 + .5); c = [0, 1, 2].map((e) => mix([.2, .075, .025][e], [.2, .14, .09][e], old) * (.9 + .14 * weave)); }
    C[o * 3] = c[0]; C[o * 3 + 1] = c[1]; C[o * 3 + 2] = c[2];
  }
  // strands cut into the hair, grain into bark and cloth, pores into skin
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, m = fig[o]; if (z[o] < -5) continue; const X = i / px, Y = j / px;
    if (m === HAIR || m === VINE) { const u = lay[0][o], v = lay[1][o], id = Math.floor(lay[2][o]), s1 = Math.abs(Math.sin((v * 9 + .8 * noise(u * 1.4, v * 5 + id, 3) + u * .25) * 3.14159)), s2 = noise(u * 5, v * 34 + id, 4), s3 = noise(u * 14, v * 16 + id, 9); z[o] += k * (m === HAIR ? .011 * (s1 - .6) + .012 * s2 + .009 * s3 : .01 * s2 + .012 * s3); }
    else if (m === CLOTH) z[o] += k * .0016 * Math.sin(X * 700) * Math.sin(Y * 700); else if (m === SKIN) { const t = (C[o * 3] + C[o * 3 + 1]) / .46; z[o] += k * .009 * (Math.min(1.6, t) - 1); } }
  return C;
};

// ---- Finishing ----
// Worked at twice the size and brought down to half. Gives his colour with his outline, and eight grey pictures: slope across | slope up; shade in the hollows | light from the star over his crown;
// light of his aura before him, on the left | on the right; light of the torches on the way in | what it is: 0 skin, half cloth, leaf and bead, 1 hair
const LIGHTS = { star: [[0, 4.2, 1.75], .5], left: [[-1.15, 2.95, 2.5], .35], right: [[1.15, 2.95, 2.5], .35], torch: [[-1.2, 2.7, 3.6], .4] }; // the same places as LIGHT in shrine3d.js
const SHADE = { left: [[1.66, 1.66, 1.76], 1.6], right: [[1.52, 1.54, 1.66], 1.6], torch: [[1.09, .8, .5], 2.4], star: [[2.48, 2.48, 2.56], 1.9] }; // their tint and reach, as shrine3d.js lays them on at the middle of a breath
const bake = (S, C, coarse) => {
  const { W, H, px, z: Z, fig: FIG } = S, w = W >> 1, h = H >> 1, N = w * h, p2 = px / 2, z = new Float32Array(N).fill(-9), nx = new Float32Array(N), ny = new Float32Array(N), alpha = new Float32Array(N), what = new Float32Array(N), col = new Float32Array(N * 3), at = (i, j, z0) => { const v = Z[clamp(i, 0, W - 1) + clamp(j, 0, H - 1) * W]; return v < -5 ? z0 : v; }, kind = [0, 0, 1, .5, .55, .5, .5, .6];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; let a = 0, b = 0, c = 0, m = 0, top = -9; for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) { const I = i * 2 + p, J = j * 2 + q, O = I + J * W, z0 = Z[O]; if (z0 < -5) continue; m++; top = Math.max(top, z0); const x = clamp(at(I - 1, J, z0) - at(I + 1, J, z0), -8 / px, 8 / px), y = clamp(at(I, J - 1, z0) - at(I, J + 1, z0), -8 / px, 8 / px), l = Math.hypot(x, y, 2 / px); a += x / l; b += y / l; c += 2 / px / l; what[o] += kind[FIG[O]]; for (let e = 0; e < 3; e++) col[o * 3 + e] += C[O * 3 + e]; } if (!m) continue; const l = Math.hypot(a, b, c); nx[o] = a / l; ny[o] = b / l; z[o] = top; alpha[o] = m / 4; what[o] /= m; for (let e = 0; e < 3; e++) col[o * 3 + e] /= m; }
  const ao = new Float32Array(N), R = [1, 2, 3, 5, 8, 12, 18, 27, 40, 60, 90, 135], D = Array.from({ length: 16 }, (_, i) => R.map((r) => [Math.round(Math.cos(i * .3927) * r * p2 / 400), Math.round(Math.sin(i * .3927) * r * p2 / 400), p2 / Math.max(1, r * p2 / 400)]));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, z0 = z[o]; if (z0 < -5) continue; let s = 0; for (const d of D) { let m = 0; for (const [a, b, q] of d) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= w || y >= h) break; const g = (z[x + y * w] - z0) * q; if (g > m) m = g; } s += 1 / (1 + m * m); } ao[o] = s / 16; }
  const seen = ([[lx0, ly0, lz0], big]) => { const out = new Float32Array(N), many = coarse ? 6 : 14, spots = Array.from({ length: many }, (_, i) => { const a = i * 2.4, r = big * Math.sqrt((i + .5) / many); return [Math.cos(a) * r, Math.sin(a) * r, .5 * r * Math.sin(i * 1.7)]; });
    for (const [ax, ay, az] of spots) { const lx = lx0 + ax, ly = ly0 + ay, lz = lz0 + az, X = (lx + PW / 2) * p2, Y = ly * p2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; if (z[o] < -5) continue; const z0 = z[o] + .003, dx = X - i, dy = Y - j, far = Math.hypot(dx, dy) || 1, dz = (lz - z0) / far, ux = dx / far, uy = dy / far; let m = 9; for (let t = 1.6; t < far * .97; t *= 1.08) { const x = Math.round(i + ux * t), y = Math.round(j + uy * t); if (x < 0 || y < 0 || x >= w || y >= h) break; const v = z[x + y * w]; if (v < -5) continue; const c = (z0 + dz * t - v) / t * p2; if (c < m) { m = c; if (m < -.13) break; } } out[o] += smooth((m + .1) / .2) / many; } } return out; };
  const [star, left, right, torch] = ["star", "left", "right", "torch"].map((q) => seen(LIGHTS[q]));
  return { w, h, p2, z, nx, ny, alpha, what, col, ao, star, left, right, torch };
};
// ---- His face, as the painting shows it ----
// Places on his face (by their name in F.L, on side s; or as x, y) and where the same places lie in the painting, in its pixels
const FACE = [["eye", 201, 148, 1], ["eye", 166, 148, -1], ["brow", 201, 141, 1], ["brow", 166, 141, -1], ["browIn", 190, 143, 1], ["browIn", 177, 143, -1], ["browOut", 212, 143, 1], ["browOut", 155, 143, -1], ["glab", 183.5, 144, 0],
  ["nose", 184, 168, 0], ["base", 184, 172, 0], ["seam", 184, 182, 0], ["lipLow", 184, 186, 0], ["corner", 193, 182, 1], ["corner", 175, 182, -1], ["cheek", 212, 162, 1], ["cheek", 156, 162, -1], ["temple", 218, 136, 1], ["temple", 149, 136, -1],
  ["sideburn", 220, 160, 1], ["sideburn", 147, 160, -1], ["jaw", 211, 186, 1], ["jaw", 157, 186, -1], ["chin", 184, 197, 0], ["line", 183.5, 121, 0], ["crown", 183.5, 106, 0], [[.55, 7.3], 209, 117], [[-.55, 7.3], 158, 117]];
// a smooth bending of the plane that carries each of the first points onto its partner (thin-plate spline)
const tps = (from, to, lam = 1e-3) => {
  const n = from.length, N = n + 3, U = (r2) => r2 > 1e-12 ? .5 * r2 * Math.log(r2) : 0, M = Array.from({ length: N }, () => new Float64Array(N)), B = [new Float64Array(N), new Float64Array(N)];
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] = U((from[i][0] - from[j][0]) ** 2 + (from[i][1] - from[j][1]) ** 2) + (i === j ? lam : 0); M[i][n] = M[n][i] = 1; M[i][n + 1] = M[n + 1][i] = from[i][0]; M[i][n + 2] = M[n + 2][i] = from[i][1]; B[0][i] = to[i][0]; B[1][i] = to[i][1]; }
  const sol = B.map((b0) => { const m = M.map((r) => Float64Array.from(r)), b = Float64Array.from(b0);
    for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r; [m[c], m[p]] = [m[p], m[c]]; [b[c], b[p]] = [b[p], b[c]]; for (let r = c + 1; r < N; r++) { const f = m[r][c] / m[c][c]; if (f) { for (let k = c; k < N; k++) m[r][k] -= f * m[c][k]; b[r] -= f * b[c]; } } }
    for (let c = N - 1; c >= 0; c--) { let v = b[c]; for (let k = c + 1; k < N; k++) v -= m[c][k] * b[k]; b[c] = v / m[c][c]; } return b; });
  return (x, y) => sol.map((w) => { let v = w[n] + w[n + 1] * x + w[n + 2] * y; for (let i = 0; i < n; i++) v += w[i] * U((x - from[i][0]) ** 2 + (y - from[i][1]) ** 2); return v; });
};
// how bright the page's lights make each place, as one number: the same sum as shrine3d.js at the middle of a breath
const sunOf = (B) => { const { w, h, p2, z, nx, ny, alpha, what, ao } = B, out = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; if (alpha[o] < .02) continue; const X = i / p2 - PW / 2, Y = j / p2, n = [nx[o], ny[o], Math.sqrt(Math.max(.03, 1 - nx[o] * nx[o] - ny[o] * ny[o]))], flesh = 1 - smooth(what[o] * 3), s = [0, 0, 0];
    for (const q in SHADE) { const p = LIGHTS[q][0], [tint, r] = SHADE[q], d = [p[0] - X, p[1] - Y, p[2] - z[o]], l = len3(d), u = mul3(d, 1 / l), f = 1 / (.35 + l * l / r), k = dot3(n, u), seen = B[q][o]; for (let e = 0; e < 3; e++) { const ww = flesh * [.2, .12, .08][e]; s[e] += tint[e] * f * Math.max(0, (k + ww) / (1 + ww)) * mix(seen, 1, flesh * [.05, .015, 0][e]); } }
    out[o] = [.3, .6, .1].reduce((a, q, e) => a + q * (s[e] * (.35 + .65 * ao[o]) + [.06, .055, .05][e] * ao[o]), 0); }
  return out; };
// The painting is bent onto his face. What the page's lights will lay on it is taken out first, so that under them it looks as it was painted; and his body takes the painting's colouring
const portrait = (B, S, P) => {
  const { w, h, alpha, what, col } = B, F = S.face, L = F.L, [rx, ry, , , , hd] = F.maps, W2 = S.W, H2 = S.H;
  const pairs = FACE.map((f) => typeof f[0] === "string" ? [[f[3] ? f[3] * Math.abs(L[f[0]][0]) : 0, L[f[0]][1]], [f[1], f[2]]] : [f[0], [f[1], f[2]]]), map = tps(pairs.map((q) => q[0]), pairs.map((q) => q[1]));
  const pix = (u, v) => { const x = clamp(u, 0, P.w - 1.001), y = clamp(v, 0, P.h - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (p, r, e) => P.d[(r * P.w + p) * 4 + e]; return [0, 1, 2].map((e) => lin((q(i, j, e) * (1 - a) + q(i + 1, j, e) * a) * (1 - b) + (q(i, j + 1, e) * (1 - a) + q(i + 1, j + 1, e) * a) * b)); };
  const sun = sunOf(B), m = new Float32Array(w * h), paint = new Float32Array(w * h * 3); let Ls = 0, Ms = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; if (alpha[o] < .3 || what[o] > .1) continue; const O = Math.min(2 * i, W2 - 1) + Math.min(2 * j, H2 - 1) * W2; if (hd[O] < .5) continue;
    const x = rx[O], y = ry[O], k = smooth((.74 - Math.abs(x)) / .1) * smooth((y - 5.45) / .12) * smooth((7.95 - y) / .15); if (k <= 0) continue; m[o] = k; const [u, v] = map(x, y); paint.set(pix(u, v), o * 3); Ls += sun[o] * k; Ms += k; }
  if (!Ms) return;
  const Lref = Ls / Ms, pm = [0, 0, 0], bm = [0, 0, 0]; let pn = 0, bn = 0;
  for (let o = 0; o < w * h; o++) { if (m[o] > 0) { const d = Math.pow(Math.max(.3, sun[o] / Lref), .75); for (let e = 0; e < 3; e++) paint[o * 3 + e] /= d; if (m[o] > .9) { for (let e = 0; e < 3; e++) pm[e] += paint[o * 3 + e]; pn++; } } else if (alpha[o] > .5 && what[o] < .05) { for (let e = 0; e < 3; e++) bm[e] += col[o * 3 + e]; bn++; } }
  const lum = (c) => .3 * c[0] + .6 * c[1] + .1 * c[2]; for (let e = 0; e < 3; e++) { pm[e] /= pn; bm[e] /= bn; } const pl = lum(pm), bl = lum(bm), K = bl * 1.12 / pl, hue = pm.map((v, e) => Math.pow(v / pl / (bm[e] / bl), .4) * 1.06);
  for (let o = 0; o < w * h; o++) { if (alpha[o] < .02) continue; const sk = 1 - smooth(what[o] * 3); for (let e = 0; e < 3; e++) { const c = col[o * 3 + e] * mix(1, hue[e], sk); col[o * 3 + e] = m[o] > 0 ? mix(c, paint[o * 3 + e] * K, m[o]) : c; } }
};
// How he will look in the cave: the same sum of lights the page uses
const lit = (B, { breath = .6 } = {}) => {
  const { w, h, p2, z, nx, ny, alpha, what, col, ao } = B, a = new Uint8ClampedArray(w * h * 4), Ls = Object.keys(SHADE).map((q) => [LIGHTS[q][0], B[q], ...SHADE[q]]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, q = ((h - 1 - j) * w + i) * 4; a[q + 3] = 255; const X = i / p2 - PW / 2, Y = j / p2, halo = Math.exp(-Math.hypot(X, (Y - 2.45) * .9) * 1.9) * .5; let c = [halo * .82, halo * .86, halo * .95];
    if (alpha[o] > .02) { const n = [nx[o], ny[o], Math.sqrt(Math.max(.0, 1 - nx[o] * nx[o] - ny[o] * ny[o]))], hair = smooth(what[o] * 2 - 1), skin = 1 - smooth(what[o] * 3), s = [0, 0, 0], g = [0, 0, 0];
      for (const [p, v, I, r] of Ls) { const d = [p[0] - X, p[1] - Y, p[2] - z[o]], l = len3(d), u = mul3(d, 1 / l), f = 1 / (.35 + l * l / r), dt = dot3(n, u); for (let e = 0; e < 3; e++) { const wrap = skin * [.32, .13, .06][e] + hair * .25; s[e] += I[e] * f * Math.max(0, (dt + wrap) / (1 + wrap)) * mix(v[o], 1, skin * [.12, .02, 0][e]); } const hv = norm3([u[0], u[1], u[2] + 1]), sp = Math.pow(Math.max(0, dot3(n, hv)), hair > .5 ? 14 : 22) * v[o] * f * (hair > .5 ? .05 : .035 + .03 * skin); for (let e = 0; e < 3; e++) g[e] += I[e] * sp; }
      const rim = Math.pow(1 - n[2], 2.2) * smooth(n[1] * .8 + .7) * (.25 + .75 * ao[o]) * (.35 + .5 * breath); const base = [.03, .032, .036]; const f = [0, 1, 2].map((e) => col[o * 3 + e] * (s[e] * (.35 + .65 * ao[o]) + base[e] * ao[o]) + g[e] + rim * [1, .97, .93][e] * (.25 + col[o * 3 + e])); c = c.map((v, e) => mix(v, f[e], alpha[o])); }
    for (let e = 0; e < 3; e++) { const v = c[e] * 1.25; a[q + e] = srgb(v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14)); } }
  return { a, w, h };
};
const clay = (S) => { const { W, H, z, px } = S, a = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, q = ((H - 1 - j) * W + i) * 4; a[q + 3] = 255; if (z[o] < -5) continue; const at = (x, y) => { const v = z[clamp(x, 0, W - 1) + clamp(y, 0, H - 1) * W]; return v < -5 ? z[o] : v; }, nx = at(i - 1, j) - at(i + 1, j), ny = at(i, j - 1) - at(i, j + 1), nz = 2 / px, l = Math.hypot(nx, ny, nz), v = Math.max(0, (nx * -.55 + ny * .5 + nz * .67) / l); a[q] = a[q + 1] = a[q + 2] = 30 + 215 * v; } return { a, w: W, h: H }; };
const pack = (B) => { // the sheet, his colour, and his height for two nets
  const { w, h, z, nx, ny, alpha, what, col, ao, star, left, right, torch } = B, N = w * h, sheet = new Uint8ClampedArray(w * 2 * h * 4), put = (a, b, f) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) sheet[i + a * w + (h - 1 - j + b * h) * w * 2] = f(i + j * w) * 255 + .5; };
  // past his outline every map runs on a little, so that no dark or light rim creeps in where the pictures are shrunk
  const order = [], from = new Int32Array(N).fill(-1); for (let o = 0; o < N; o++) if (alpha[o] > .02) { from[o] = o; order.push(o); } for (let q = 0; q < order.length; q++) { const o = order[q], i = o % w, j = (o / w) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, e = x + y * w; if (x < 0 || y < 0 || x >= w || y >= h || from[e] >= 0) continue; from[e] = from[o]; order.push(e); } }
  put(0, 0, (o) => .5 + .5 * nx[from[o]]); put(1, 0, (o) => .5 + .5 * ny[from[o]]); put(0, 1, (o) => ao[from[o]]); put(1, 1, (o) => star[from[o]]); put(0, 2, (o) => left[from[o]]); put(1, 2, (o) => right[from[o]]); put(0, 3, (o) => torch[from[o]]); put(1, 3, (o) => what[from[o]]);
  const skin = new Uint8ClampedArray(N * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, q = ((h - 1 - j) * w + i) * 4, f = from[o]; for (let e = 0; e < 3; e++) skin[q + e] = srgb(col[f * 3 + e]); skin[q + 3] = alpha[o] * 255 + .5; }
  // For the net of points, whatever stands in front keeps its height a little beyond its own edge, and falls away from there in a slope: seen from the side, its colours then never smear down the drop
  const tall = new Float32Array(N), far = Float32Array.from(from, (f) => z[f]), drop = 6 / B.p2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = -9; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) { const v = far[clamp(i + p, 0, w - 1) + clamp(j + q, 0, h - 1) * w]; if (v > m && p * p + q * q < 6) m = v; } tall[i + j * w] = m; }
  const slope = (o, e, d) => { const v = tall[e] - drop * d; if (v > tall[o]) tall[o] = v; }; for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const o = i + j * w; slope(o, o - 1, 1); slope(o, o - w, 1); slope(o, o - w - 1, 1.41); slope(o, o - w + 1, 1.41); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const o = i + j * w; slope(o, o + 1, 1); slope(o, o + w, 1); slope(o, o + w + 1, 1.41); slope(o, o + w - 1, 1.41); }
  const nets = [[705, 753], [353, 377]].map(([W, H]) => { const a = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const I = Math.round(i / (W - 1) * (w - 1)), J = Math.round(j / (H - 1) * (h - 1)), q = (i + (H - 1 - j) * W) * 4; let on = 0, sum = 0, many = 0; const reach = Math.ceil(w / W) + 2; for (let q = -reach; q <= reach; q++) for (let p = -reach; p <= reach; p++) { const o = clamp(I + p, 0, w - 1) + clamp(J + q, 0, h - 1) * w; if (alpha[o] > .02) on = 1; if (Math.abs(p) < 2 && Math.abs(q) < 2) { sum += tall[o]; many++; } } a[q] = (sum / many + .6) / 1.9 * 255 + .5; a[q + 1] = on * 255; a[q + 2] = 0; a[q + 3] = 255; } return { a, w: W, h: H }; });
  return { sheet: { a: sheet, w: w * 2, h: h * 4 }, skin: { a: skin, w, h }, nets };
};
onmessage = async ({ data: { W, stage } }) => {
  try { KIT = KIT || await anatomy("anatomy/"); const S = bench(W); worn.cloth = new Uint8Array(S.n); const F = await siddha(S, stage); const at = (n) => n + " " + F.at(n).map((v) => v.toFixed(2)); const ink = stage === 'bare' || stage === 'clay' ? null : await colour(S), B = ink && bake(S, ink, W < 2000); if (B) portrait(B, S, await photo("anatomy/painting.png")); postMessage({ look: B ? lit(B) : clay(S), ...(B && stage === 'finish' ? pack(B) : {}), log: stage === 'finish' ? '' : ["wrist.L", "lowerleg01.L", "foot.L", "foot.R", "upperarm01.L", "lowerarm01.L", "upperleg01.L", "head"].map(at).join(" | ") + Object.entries(F.L).map(([k, v]) => k + " " + v.map((e) => e.toFixed(2))).join("; ") }); }
  catch (e) { postMessage({ error: e.message + "\n" + e.stack }); }
};
