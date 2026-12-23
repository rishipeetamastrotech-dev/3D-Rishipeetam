// The Siddha at the end of the walk: a yogi of immense age, worn to skin and bone by his penance, risen a little into the air. Nothing grows on him: he sits in a cave, not among trees.
// His face and hair are our own: sculpted on the MakeHuman head (CC0) and coloured from MakeHuman's photographed skin (CC0), with hair laid strand by strand.
// The rest is worked with the rishis' own tools (rishis.js, carve.js, body.js), but in flesh and hair instead of stone, so every place also has a colour.
// Runs as a worker: { W } in, finished maps out.
importScripts("rishis.js");
// ---- The one switch for a face taken from a picture (off: his face is the sculpted one) ----
// To put a licensed photograph or painting of the face on him later:
//   1. save it as tools/anatomy/<name>.png (a frontal face, eyes closed if possible);
//   2. set FACE_IMAGE = "anatomy/<name>.png" below;
//   3. in FACE (further down, "A face taken from a picture") give, for each landmark of his face, where the same place lies in the picture, in its pixels;
//   4. run: python tools/carve.py siddha
// The bake then bends the picture onto his face (a thin-plate spline through the landmarks) and records it in carvings/siddha*.js,
// so that shrine3d.js shows that part of the face in the picture's own colours. With FACE_IMAGE = null nothing of any picture is used.
const FACE_IMAGE = null;
const SKIN = 1, HAIR = 2, CLOTH = 3, VINE = 4, LEAF = 5, BEAD = 6, STRAW = 7, CAP = 8;
const readUV = async () => { // the skin's own pattern: which place of the photographed skin belongs to every corner of every face
  const t = await (await fetch("anatomy/3dobjs/base.obj")).text(), vt = [], out = []; let g = "";
  for (const l of t.split("\n")) if (l.startsWith("vt ")) { const p = l.split(/\s+/); vt.push([+p[1], +p[2]]); } else if (l.startsWith("g ")) g = l.slice(2).trim(); else if (g === "body" && l.startsWith("f ")) out.push(l.trim().split(/\s+/).slice(1).map((q) => vt[parseInt(q.split("/")[1]) - 1]));
  return out;
};
const halve = (F, n) => { for (; n--;) { const out = []; for (const f of F) { const m = f.length, c = [0, 1].map((k) => f.reduce((s, p) => s + p[k], 0) / m), e = f.map((p, i) => { const q = f[(i + 1) % m]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }); f.forEach((p, i) => out.push([p, e[i], c, e[(i + m - 1) % m]])); } F = out; } return F; };
const photo = async (p) => { const b = await createImageBitmap(await (await fetch(p)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext("2d"); x.drawImage(b, 0, 0); return { w: b.width, h: b.height, d: x.getImageData(0, 0, b.width, b.height).data }; };


// ---- Hair that has not been cut for lifetimes: grey-white, with a wave in it from the crown to the ends ----
// A lock swept along a path. Beside its form it leaves behind, for every place it covers, how far along the lock and how far round it that place lies, which lock it is and how light,
// and where in its wave that place is (phase), so that strands and the light on the crests of the waves can be laid on afterwards
let count = 0;
const cordOf = (S, path, r, { around = 14, flat = .9, form = null, mat = HAIR, tone = .5, up = [0, 0, 1], phase = null } = {}) => {
  const m = path.length, K = 7, id = ++count, A = new Float64Array((m * (around + 1) + 2) * K), faces = []; let side = null, run = 0;
  for (let i = 0; i < m; i++) {
    const t = i / (m - 1), d = norm3(sub3(path[Math.min(m - 1, i + 1)], path[Math.max(0, i - 1)])), s2 = cross3(d, up); if (i) run += len3(sub3(path[i], path[i - 1]));
    side = side ? norm3(add3(side, d, -dot3(side, d))) : norm3(len3(s2) > .2 ? s2 : [1, 0, 0]); if (len3(s2) > .25) side = norm3(mix3(side, dot3(s2, side) < 0 ? mul3(norm3(s2), -1) : norm3(s2), .5)); const u = cross3(side, d), R = r(t), ph = phase ? phase[i] : run * 12.566;
    for (let j = 0; j <= around; j++) { const a = j / around * 6.28319, k = R * (form ? form(t, a, run) : 1), c = Math.cos(a) * k, q = Math.sin(a) * k * flat, o = (i * (around + 1) + j) * K; for (let e = 0; e < 3; e++) A[o + e] = path[i][e] + side[e] * c + u[e] * q; A[o + 3] = run; A[o + 4] = j / around; A[o + 5] = id + clamp(tone, 0, .999); A[o + 6] = ph; if (i && j) { const b = i * (around + 1) + j; faces.push([b - around - 2, b - around - 1, b, b - 1]); } }
  }
  const a = m * (around + 1); [[0, 0], [m - 1, (m - 1) * (around + 1)]].forEach(([i, b], n) => { const o = (a + n) * K; for (let e = 0; e < 3; e++) A[o + e] = path[i][e]; A[o + 3] = n ? run : 0; A[o + 4] = .25; A[o + 5] = id + clamp(tone, 0, .999); A[o + 6] = phase ? phase[i] : (n ? run : 0) * 12.566; for (let j = 0; j < around; j++) faces.push([a + n, b + j, b + j + 1]); });
  S.draw(faces, A, K, { keep: S.lay, fig: mat });
};
// The wave of his hair: one wave in about half a decimetre. A course given by points is made even and set waving across itself, as seen from the front;
// it also returns, for every point, where it is in its wave (ph) and how far along (run)
const WAVE = .5;
const waveIt = (P, { amp = .04, lam = WAVE, ph = 0, grow = .25, n = 0 } = {}) => {
  const Q = curve(P, n || Math.max(30, P.length * 14)), run = [0]; for (let i = 1; i < Q.length; i++) run.push(run[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const sd = rnd(0, 99), phs = run.map((u) => 6.28319 * u / lam + ph + 1.3 * noise(u * .7, sd, 3)), out = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, e = amp * (.75 + .5 * smooth(.5 + noise(run[i] * .6, sd, 5))) * smooth(run[i] / grow) * Math.sin(phs[i]); return [q[0] - dy / l * e, q[1] + dx / l * e, q[2] ?? 0]; });
  out.ph = phs; out.run = run; return out;
};
// One lock of wavy hair along the course P ([x, y, z] each). From `free` on (0..1 along it) it lies on whatever is below it as it stood at the last S.still(), never sinking in;
// before that it keeps its own depth (where it comes out from under the hair of the head). Its crests stand a little forward, so that they catch the light
const lockW = (S, P, r, { amp = .04, lam = WAVE, ph = 0, deep = .5, tone = .5, tip = .12, root = .45, flat = .5, around = 12, lie = .55, free = 0, hold = .55, n = 0, grow = .25 } = {}) => {
  const Q = waveIt(P, { amp, lam, ph, n, grow }), m = Q.length, own = Q.map((q) => q[2]), e = rnd(0, 50);
  for (let i = 0; i < m; i++) { if (i / (m - 1) < free) continue; const f = S.calmFront(Q[i][0], Q[i][1], r * 1.6); if (f > -50) Q[i][2] = Math.max(own[i], f + r * lie); }
  const base = Q.map((q) => q[2]); for (let k = 0; k < 4; k++) for (let i = 1; i < m - 1; i++) Q[i][2] = Math.max(base[i] - r * .3, (Q[i - 1][2] + 2 * Q[i][2] + Q[i + 1][2]) / 4);
  for (let i = 0; i < m; i++) Q[i][2] += deep * amp * smooth(Q.run[i] / grow) * Math.cos(Q.ph[i]);
  cordOf(S, Q, (t) => r * Math.min(1, root + t * 6) * (t < hold ? 1 : mix(tip, 1, Math.pow(Math.max(0, 1 - Math.pow((t - hold) / (1 - hold), 2)), .7))) * (1 + .1 * noise(t * 8, e, 3)), { around, flat, tone, phase: Q.ph, form: (t, a, u) => 1 + .06 * Math.cos(3 * a + e + .4 * Math.sin(u * .9)) + .04 * Math.cos(5 * a + 2 * e) });
};
// where hair begins on his brow and temples, by the distance from the middle (the same line as figure() in rishis.js, with temples that recede only a little)
const hairline = (L, rec = .1) => { const up = L.line[1]; return table([[0, up + .04], [.2, up + .02], [.38, up - .05 + rec], [.52, up - .2 + rec * .8], [.62, up - .42], [.68, up - .66], [.74, up - .95], [.9, up - 1.05]]); };
// The hair of his head. The scalp is raised into the body of the hair: thin at the brow, fuller over the crown and over the ears. On it the hair is combed back in locks,
// from the brow over the crown and back above the ears: each lock runs round the line from his brow to his nape (through C) at its own angle w, s along it, and waves as it goes
const capHair = (S, F) => {
  const L = F.L, k = S.F().s, line = hairline(L), C = [0, L.eye[1] + .32, L.earTop[2] - .12], NL = 70, A0 = .022, LAM = .8;
  const deep = (x, y, z) => { const a = Math.abs(x), behind = smooth((y - line(a)) / .16), top = smooth((y - L.line[1] + .1) / .5), side = smooth((a - .45) / .35) * smooth((7.7 - y) / .9); return behind * (.05 + .12 * top + .2 * side + .035 * (top + side) * noise(x * 3.1, y * 2.7, z * 3 + 11)) + .04 * smooth((.95 - z) / .4); };
  const sk = F.skin((v, r, g) => g > .01 ? g * (.05 + deep(r[0], r[1], r[2])) * Math.max(smooth((r[1] - line(Math.abs(r[0]))) / .12), smooth((1.05 - r[2]) / .3)) : 0), keep = [0, 1, 2, 3].map(() => new Float32Array(S.n)), z0 = Float32Array.from(S.z), f0 = Float32Array.from(S.fig); /* the skin as it was, for the hairline */
  S.draw(sk.faces.filter((f) => sk.A[f[0] * 10 + 8] > .5 && sk.A[f[0] * 10 + 6] > .02), sk.A, 10, { keep, fig: CAP });
  for (let o = 0; o < S.n; o++) { if (S.fig[o] !== CAP) continue; S.fig[o] = HAIR;
    const x = keep[0][o], y = keep[1][o] - C[1], z = keep[2][o] - C[2], rho = Math.hypot(x, y), w = Math.atan2(x, y), sa = Math.atan2(rho, z) * .95, ph = 6.28319 * sa / LAM + 1.6 * w + .9 * noise(w * 2.3, 1, 7);
    const we = w + A0 / Math.max(.45, rho) * Math.sin(ph) * smooth((1.5 - sa) / .5) + .02 * noise(sa * 3, w * 6, 5), q = (we / 6.28319 + 1) * NL, i = Math.floor(q), fq = q - i, h = hash(i, 5);
    const lift = smooth(keep[3][o] * 1.5) * Math.max(smooth((keep[1][o] - line(Math.abs(x))) / .3), smooth((1.05 - keep[2][o]) / .3)); /* the locks stand out only a little way behind the hairline */
    S.z[o] += k * lift * ((.018 + .014 * h) * (Math.sqrt(Math.max(0, 1 - (2 * fq - 1) * (2 * fq - 1))) - .5) + .012 * Math.cos(ph));
    S.lay[0][o] = sa; S.lay[1][o] = fq * .5; S.lay[2][o] = 9000 + i + clamp(.42 + .45 * hash(i, 9), 0, .999); S.lay[3][o] = ph;
    /* at the hairline every fine strand begins at its own place, so that the hair grows out of the skin of the brow and does not begin at a line */
    const edge = keep[1][o] - line(Math.abs(x)), si = Math.floor(q * 7); if (keep[2][o] > 1.0 && edge < .01 + .035 * hash(si, 13) * hash(si, 17) && f0[o] === SKIN) { S.z[o] = z0[o]; S.fig[o] = SKIN; S.lay[3][o] = -7; } } /* -7: skin between the first strands, a little in their shade */
  return { line, C };
};
// one matted lock: thick, lumpy, felted, never quite round
const jata = (S, P, r, o = {}) => { const e = rnd(0, 99), n = Math.max(14, Math.round(o.n || 70)), path = curve(P, n), wob = o.wob ?? .05; for (let i = 0; i <= n; i++) { const t = i / n, w = wob * smooth(t * 5); path[i] = [path[i][0] + w * noise(t * 7, e, 1) * 2, path[i][1] + w * noise(t * 7, e, 5), path[i][2] + w * noise(t * 6, e, 9)]; }
  cordOf(S, path, (t) => r * Math.min(1, (o.root ?? .7) + t * 7) * (t < .6 ? 1 : mix(o.tip ?? .2, 1, Math.pow(1 - Math.pow((t - .6) / .4, 2.4), .8))) * (1 + .16 * noise(t * 9, e, 3) + .1 * noise(t * 23, e, 7)), { around: 18, flat: .92, tone: o.tone, form: (t, a, u) => 1 + .07 * Math.cos(2 * a + u * 3.2 + e) + .05 * Math.cos(3 * a - u * 5.1 + e) }); };
// lays a path down on whatever is there: x and y are kept, and it comes to rest on the highest thing below it, a little sunk in
const laid = (S, P, r, sink = .35, n = 26) => { const z0 = P[0][2] ?? -9, q = curve(P.map(([x, y]) => [x, y]), n).map(([x, y], i) => { const f = S.calmFront(x, y, r * 1.4); return [x, y, Math.max(i < n * .12 ? z0 - i * .06 : -9, f > -50 ? f + r * (1 - sink) : -9)]; }); let last = q.find((p) => p[2] > -5)?.[2] ?? 0; q.forEach((p) => { if (p[2] < -5) p[2] = last; last = p[2]; }); for (let k = 0; k < 3; k++) for (let i = 1; i < q.length - 1; i++) q[i][2] = Math.max(q[i][2] - r * .4, (q[i - 1][2] + q[i][2] * 2 + q[i + 1][2]) / 4); return q; };

const siddha = async (S, stage) => {
  S.lay = [0, 1, 2, 3].map(() => new Float32Array(S.n)); const plain = S.draw; S.mat = SKIN; S.draw = (f, A, k = 3, o = {}) => plain(f, A, k, { fig: S.mat, ...o });
  const long = { "measure/measure-upperarm-length-incr": .4, "measure/measure-lowerarm-length-incr": .45 }, hand = (s) => ({ to: [3.05 * s, .02, 2.85], pole: [.55 * s, -.1, -.8], dir: [.9 * s, -.3, .3], palm: [.25 * s, .95, .2], oppose: -10, curl: [[4, 44, 44], [54, 32, 21], [5, 9, 7], [7, 12, 8], [10, 16, 10]], fan: [0, 2, 2, -3, -9] });
  const F = await figure(S, { frame: { s: .285, x: 0, y: .59, z: -.02, deep: 1 }, hair: { thick: .05, recede: .1, high: 0 },
    build: { age: 1, muscle: .3, weight: .04, race: { caucasian: .55, african: .2, asian: .25 }, extra: { ...long, "nose/nose-hump-incr": .3, "nose/nose-scale-vert-incr": .2, "cheek/*-cheek-inner-decr": .3, "cheek/*-cheek-bones-incr": .5, "cheek/*-cheek-volume-decr": .45, "head/head-fat-decr": .5, "head/head-oval": .5, "forehead/forehead-scale-vert-decr": .3, "head/head-scale-vert-incr": -.15, "head/head-scale-horiz-decr": .05, "eyes/*-eye-trans-out": .4, "eyes/*-eye-bag-incr": .3, "expression/units/caucasian/mouth-corner-puller": .14, "chin/chin-prominent-incr": .2,
      "armslegs/*-upperarm-fat-decr": .5, "armslegs/*-lowerarm-fat-decr": .45, "armslegs/*-lowerarm-muscle-incr": .3, "measure/measure-shoulder-dist-incr": .6, "torso/torso-scale-horiz-incr": .15, "armslegs/*-upperleg-fat-decr": .8, "armslegs/*-lowerleg-fat-decr": 1, "armslegs/*-lowerleg-muscle-decr": .7, "armslegs/*-upperleg-muscle-decr": .5, "armslegs/*-hand-scale-incr": .25, "armslegs/*-foot-scale-incr": -.2, "stomach/stomach-tone-incr": .4, "stomach/stomach-pregnant-decr": .6, "torso/torso-muscle-pectoral-decr": .6, "ears/*-ear-lobe-incr": .7, "torso/torso-vshape-incr": .2 } },
    pose: { spine: [-1, 0, 0], neck: [1, 0, 0], head: [2, 0, 0], shrug: { L: [-1, -3], R: [-1, -3] }, legL: { to: [-.6, -.2, 1.5], pole: [1, -.3, .7], toe: [-1, -.1, .35], sole: [0, .8, .6] }, legR: { to: [.45, .1, 1.95], pole: [-1, -.3, .7], toe: [1, -.1, .35], sole: [0, .8, .6] }, armL: hand(1), armR: hand(-1) } });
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
    reseed(41); for (const [y, w, h] of [[.23, .4, -.012], [.33, .5, -.016], [.43, .52, -.014], [.53, .44, -.011], [.62, .3, -.007]]) { let x = -w + rnd(0, .06); while (x < w - .15) { const l = rnd(.45, .85), x1 = Math.min(w - rnd(0, .05), x + l), yy = (q) => br + y + .035 * Math.sin(q * 2.3 + y * 9) - .05 * q * q + .012 * noise(q * 4, y * 7, 3); line([[x, yy(x)], [(2 * x + x1) / 3, yy((2 * x + x1) / 3)], [(x + 2 * x1) / 3, yy((x + 2 * x1) / 3)], [x1, yy(x1)]], rnd(.03, .04), h * rnd(.75, 1.1)); x = x1 - rnd(.05, .12); } } /* the lines of his brow: shallow, broken and uneven, as age leaves them */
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

  // ---- Hair and beard: a full head of long grey-white hair, combed back and falling in waves over and behind his shoulders to his lap; beard, moustache and brows of the same hair ----
  reseed(17); const L = F.L, { line, C } = capHair(S, F);
  S.still(); for (let i = 0; i < 120; i++) { const x0 = rnd(-.66, .66), a = Math.abs(x0), y0 = line(a) + rnd(.03, .14), g = F.root(x0, y0); if (!g) continue; const dx = x0, dy = y0 - C[1], l = Math.hypot(dx, dy), D = rnd(.22, .5) * (1.1 - .3 * a), P = [0, .25, .5, .75, 1].map((t) => [x0 + dx / l * D * t + rnd(-.015, .015) * t, y0 + dy / l * D * t, 0]);
    lockW(S, P, rnd(.022, .042), { amp: .018, lam: .42, ph: 6.28 * (y0 - 6) / .42 + rnd(-.5, .5), tone: rnd(.45, .92), free: 0, lie: .45, n: 40, flat: .4, deep: .4, root: .2, tip: .05, hold: .4, grow: .08 }); } /* locks lying over the hair of his head, combed back from the brow */
  // the long hair. Curtains of it come down the sides of his head over his ears, hang beside his neck and come onto his shoulders; from there some locks fall over his chest to his lap,
  // some down the front of his arms, and more hang behind his shoulders down his back. Locks that hang side by side wave in step, as combed wavy hair does, so the phase is set by height
  const FW = .6, ph0 = (y, s) => 6.28319 * (7.6 - y) / FW + (s > 0 ? 0 : 1.7); /* the long hair waves a little longer than the beard */
  const curtain = (s, u, group) => { const j = (a = .05) => rnd(-a, a), root = [s * mix(.6, .9, u), mix(7.38, 6.6, u), 0], sp = rnd(), P = [root, [s * (mix(.82, 1.0, u) + j(.02)), mix(6.95, 6.3, u), .75], [s * (1.02 + .06 * u + j(.03)), 5.75, .78]];
    if (group === 0) { const end = rnd(.9, 2.6); P.push([s * (1.08 + .2 * sp + j(.03)), 5.05, .8], [s * (.72 + .5 * sp + j()), 4.05, .95], [s * (.6 + .6 * sp + j(.07)), 3.05, .95]); if (end < 2.6) P.push([s * (.55 + .62 * sp + j(.1)), Math.max(end, 2.05), .95]); if (end < 1.95) P.push([s * (.52 + .64 * sp + j(.12)), end, .95]); }
    else { const end = rnd(2.6, 3.8); P.push([s * (1.2 + .15 * sp + j(.03)), 5.1, .75], [s * (1.38 + .1 * sp + j()), 4.4, .85], [s * (1.46 + .08 * sp + j(.06)), end, .85]); }
    return P; };
  const behindP = (s) => { const j = (a = .05) => rnd(-a, a), u = rnd(), sp = rnd(), end = rnd(.4, 2.4); return [[s * mix(.72, .92, u), mix(6.95, 6.5, u), mix(.55, .3, u)], [s * (1 + .1 * u + j(.03)), 6.1, .3], [s * (1.12 + .35 * sp + j(.04)), 5.5, .15], [s * (1.22 + .75 * sp + j()), 4.6, -.05], [s * (1.32 + .8 * sp + j()), 3.4, -.25], [s * (1.42 + .65 * sp + j(.1)), end, -.4]]; };
  for (const s of [-1, 1]) for (let i = 0; i < 44; i++) { const P = behindP(s); lockW(S, P, rnd(.06, .1), { amp: rnd(.03, .045), lam: FW, ph: ph0(P[0][1], s) + rnd(-.4, .4), tone: rnd(.45, .85), free: 2, n: 110, deep: .3 }); }
  for (const pass of [0, 1, 2]) { S.still(); for (const s of [-1, 1]) for (let i = 0; i < [20, 26, 30][pass]; i++) { const g = rnd() < .66 ? 0 : 1, u = Math.pow(rnd(), .8), P = curtain(s, u, g); lockW(S, P, [rnd(.06, .09), rnd(.045, .07), rnd(.03, .05)][pass], { amp: rnd(.028, .046), lam: FW * rnd(.92, 1.08), ph: ph0(P[0][1], s) + rnd(-.45, .45), tone: [rnd(.25, .5), rnd(.4, .75), rnd(.55, .95)][pass], free: 0, lie: .5, n: 140, flat: .45, deep: .45, root: .25, grow: .35 }); } }
  // and the one lock that has come down onto his shins and lies coiled there: a few thin strands together, a little apart from one another
  { const coil = (d) => Array.from({ length: 10 }, (_, i) => { const a = i / 9 * 5.6; return [.34 - (.12 + d) * Math.sin(a), -.86 + (.12 + d) * Math.cos(a) - .015 * i, 1]; }); S.still();
    for (let i = 0; i < 6; i++) { const d = rnd(-.035, .035), x0 = -.08 + d; lockW(S, [[x0, 4.2, 1.2], [x0 - .05 + d * .5, 3, 1.2], [x0 + .02 + d, 1.8, 1.2], [.06 + d, .7, 1], [.16 + d * .7, -.2, 1], [.26 + d * .5, -.55, 1], [.34, -.74, 1], ...coil(d * .6)], rnd(.018, .03), { amp: .03, lam: .6, ph: rnd(0, 1), tone: rnd(.45, .85), free: 0, lie: .55, n: 170, tip: .3, flat: .6 }); } }
  // the beard: from cheek, jaw and chin, heavy below and finer on top, every strand waving with the rest. It grows from just under the lower lip and falls to the middle of his chest
  const strand = (x0, y0, len, r, tone, { out = .15, bulge = .1, pull = .12, keep = [.3, .62], amp = .04 } = {}) => { const g = F.root(x0, y0); if (!g) return; const N = 12, P = [add3(g.p, g.n, -.02), add3(add3(g.p, g.n, out * .6), [0, -.1, 0])], a = P[1], xe = x0 * rnd(keep[0], keep[1]) + rnd(-pull, pull) * .7; S.still();
    for (let i = 1; i <= N; i++) { const t = i / N, y = a[1] - len * t, x = mix(a[0], xe, smooth(t * 1.3)) + smooth(t * 4) * (.3 * noise(x0 * 1.6 + 3, y * .62, 7) + .1 * noise(x0 * 4, y * 1.5, 11)), z = S.calmFront(x, y, r * 1.2), on = z > -50 ? z + r * .55 + bulge * smooth(t * 5) * smooth((1 - t) * 3) * rnd(0, 1) : -9, free = mix(a[2] + out * .5, 1.35, smooth(t * 2.2)) - .5 * t, full = 1 - smooth((Math.abs(x) - .12) / .42) * smooth(t * 3); P.push([x, y, Math.max(on, on > -5 ? mix(on, free, full) : free)]); }
    for (let k = 0; k < 2; k++) for (let i = 2; i < P.length - 1; i++) P[i][2] = (P[i - 1][2] + 2 * P[i][2] + P[i + 1][2]) / 4;
    const Q = waveIt(P, { amp, ph: 6.28319 * (6.2 - y0) / WAVE * .3 + rnd(0, .9) + (x0 > 0 ? 0 : 1.1), grow: .2, n: 80 }), e = rnd(0, 50); for (let i = 0; i < Q.length; i++) Q[i][2] += .4 * amp * smooth(Q.run[i] / .2) * Math.cos(Q.ph[i]);
    cordOf(S, Q, (t) => r * Math.min(1, .5 + t * 5) * Math.pow(Math.max(.02, 1 - Math.pow(t, 3.5)), .7) * (1 + .15 * noise(t * 10, e, 1)), { around: 10, flat: .7, tone, phase: Q.ph, form: (t, q, u) => 1 + .08 * Math.cos(2 * q + e + .4 * Math.sin(u * 1.1)) }); };
  const spots = (N, f) => { for (let i = 0; i < N; i++) { const a = rnd(-1, 1), w = Math.abs(a), x = a * .74, top = mix(5.76, 6.26, Math.pow(w, 1.6)), low = mix(5.5, 5.88, Math.pow(w, 1.5)); f(x, mix(low, top, rnd()), w); } };
  spots(50, (x, y, w) => strand(x, y, rnd(1.9, 2.5) * (1 - .3 * w), rnd(.045, .065), rnd(.3, .55) + .1 * (1 - w), { out: .14, bulge: .2, keep: [.62, .92], amp: .045 }));
  spots(280, (x, y, w) => strand(x, y, rnd(1.6, 2.6) * (1 - .32 * w), rnd(.024, .04), rnd(.4, .75) + .15 * (1 - w), { out: .17, bulge: .15, keep: [.6, .95], amp: .04 }));
  spots(420, (x, y, w) => strand(x, y, rnd(1, 2.6) * (1 - .35 * w), rnd(.011, .02), rnd(.5, .95), { out: .19, bulge: .08, pull: .2, keep: [.55, 1], amp: .035 }));
  for (let i = 0; i < 260; i++) { const a = rnd(-1, 1), w = Math.abs(a); if (w < .35) continue; const top = mix(5.76, 6.26, Math.pow(w, 1.6)), y = top + rnd(-.06, .09); strand(a * .74, y, rnd(.2, .7), rnd(.007, .013), rnd(.4, .9), { out: .04, bulge: 0, keep: [.85, 1], pull: .04, amp: .012 }); } /* the edge of the beard on the cheeks: short, sparse hairs, so that it does not begin at a line */
  // the moustache: parted under the nose, it sweeps out over the corners of the mouth and droops beside them into the beard; the lips show between
  for (const s of [-1, 1]) for (let i = 0; i < 190; i++) { const u = Math.pow(rnd(), .85), x0 = mix(.025, .3, u), y0 = mix(L.base[1] - .035, L.lipTop[1] + .035, rnd()) - .04 * smooth((x0 - .18) / .12), g = F.root(s * x0, y0); if (!g) continue; S.still(); const r = rnd(.007, .015), d = rnd(-.04, .04), lay = (x, y, e) => { const f = S.calmFront(x, y, .03); return f > -50 ? f + e : g.p[2]; };
    const sw = rnd(), P = [add3(g.p, g.n, -.01), [s * (x0 + .08), y0 - .03], [s * (x0 * .45 + .2 + .06 * sw + d * .5), L.seam[1] + .02 + d * .3], [s * (x0 * .3 + .25 + .1 * sw + d * .6), L.seam[1] - .08 - rnd(0, .06)], [s * (x0 * .25 + .24 + .16 * sw + d + rnd(-.03, .04)), L.seam[1] - rnd(.18, .38)]].map((q, k) => k ? [q[0], q[1], lay(q[0], q[1], r * 1.1 + .004 * k)] : q);
    const Q = waveIt(P, { amp: .012, lam: .28, ph: rnd(0, 6.28), grow: .1, n: 30 }); cordOf(S, Q, (t) => r * Math.min(1, .5 + t * 4) * (1 - .75 * t), { around: 6, flat: .8, tone: rnd(.35, .9), phase: Q.ph }); }
  // the brows: long grey hairs, the inner ones rising, the outer ones lying out towards the temples and drooping a little, as an old man's do
  for (const s of [-1, 1]) for (let i = 0; i < 200; i++) { const u = Math.pow(rnd(), .9), x0 = mix(L.browIn[0] - .03, L.browOut[0] + .07, u), y0 = L.brow[1] + .045 * Math.sin(u * 2.6) - .05 * u + rnd(-.03, .03) * (1 - .4 * u), g = F.root(s * x0, y0); if (!g) continue; S.still();
    const len = mix(.07, .15, u) * rnd(.7, 1.3) + (rnd() < .08 ? .08 : 0), up = mix(.55, -.2, smooth(u * 1.4)) + rnd(-.12, .12), dx = s * mix(.6, 1, smooth(u * 2)), l = Math.hypot(dx, up), r = rnd(.003, .0055), lay = (x, y, e) => { const f = S.calmFront(x, y, .02); return f > -50 ? f + e : g.p[2]; };
    const P = [add3(g.p, g.n, -.005)]; for (let q = 1; q <= 3; q++) { const t = q / 3, x = s * x0 + dx / l * len * t, y = y0 + up / l * len * t - .25 * len * t * t * smooth(u * 2); P.push([x, y, lay(x, y, r * .9 + .002 * q)]); }
    cordOf(S, curve(P, 12), (t) => r * (1 - .6 * t), { around: 6, flat: .8, tone: rnd(.15, .7) }); }
  // fine short hairs along the hairline, combed back with the rest, so that the hair does not begin at a hard edge
  S.still(); for (let i = 0; i < 70; i++) { const xs = rnd(-.72, .72), a = Math.abs(xs), y0 = line(a) + rnd(-.02, .05), g = F.root(xs, y0); if (!g) continue; const l = rnd(.04, .11), sx = Math.sign(xs) * (.15 + .6 * smooth((a - .3) / .4)), q = add3(g.p, g.n, -.005), lay = (x, y, e) => { const f = S.calmFront(x, y, .02); return f > -50 ? f + e : q[2]; };
    const P = [q, [q[0] + sx * l * .4, q[1] + l * .5], [q[0] + sx * l * .9, q[1] + l]].map((p, k) => k ? [p[0], p[1], lay(p[0], p[1], .004 + .002 * k)] : p); cordOf(S, curve(P, 10), (t) => .0035 * (1.1 - t), { around: 5, tone: rnd(.3, .8) }); }
  // and hairs that fly loose at the edges of the falls
  for (let i = 0; i < 50; i++) { const s = i % 2 ? 1 : -1, u = rnd(), y = mix(7.2, 1.6, u), x = s * mix(.95, 1.9, smooth((7.2 - y) / 2.6)) * rnd(.92, 1.06), z = S.calmFront(x, y, .1), io = Math.round((x * S.F().s + PW / 2) * S.px) + Math.round((y * S.F().s + S.F().y) * S.px) * S.W; if (S.fig[io] !== HAIR) continue; const q = [x, y, z > -50 ? z + .04 : .3], l = rnd(.4, 1.2), P = waveIt([q, add3(q, [s * rnd(-.05, .16), -l * .4, .05]), add3(q, [s * rnd(-.1, .3), -l, .02])], { amp: .025, n: 20 }); cordOf(S, P, () => .0038, { around: 5, tone: rnd(.3, .75), phase: P.ph }); }
  S.face = F; return F;
};
// ---- Colour ----
const lin = (v) => Math.pow(v / 255, 2.2), srgb = (v) => 255 * Math.pow(clamp(v), 1 / 2.2);
const SKINC = [.2, .078, .038], HAIRC = [[.04, .04, .045], [.17, .17, .175], [.43, .425, .41]]; // his skin, a warm brown; his hair: dark, grey and white strands
const colour = async (S) => {
  const { W, H, n, px, z, fig, lay, uv } = S, F = S.face, k = S.F().s, fr = S.F(), T1 = await photo("anatomy/skins/old_darkskinned_male_diffuse.png"), C = new Float32Array(n * 3), L = F.L, [rx, ry, rz, hairy, arms, hd] = F.maps;
  const tex = (u, v) => { const x = u * T1.w - .5, y = (1 - v) * T1.h - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, at = (p, q, e) => T1.d[(clamp(q, 0, T1.h - 1) * T1.w + clamp(p, 0, T1.w - 1)) * 4 + e]; return [0, 1, 2].map((e) => lin((at(i, j, e) * (1 - a) + at(i + 1, j, e) * a) * (1 - b) + (at(i, j + 1, e) * (1 - a) + at(i + 1, j + 1, e) * a) * b)); };
  let skinL = 0, skinH = [0, 0, 0]; { let m = 0; for (let o = 0; o < n; o += 7) { if (fig[o] !== SKIN || z[o] < -5 || hd[o] > .3) continue; const t = tex(uv[0][o], uv[1][o]), l = t[0] * .3 + t[1] * .59 + t[2] * .11; skinL += l; for (let e = 0; e < 3; e++) skinH[e] += t[e] / l; m++; } skinL /= m; skinH = skinH.map((v) => v / m); }
  const HL = hairline(L); // the colour of his brow, for the skin under the edge of his hair (the photographed skin has a dark shaven scalp there)
  const brow = [0, 0, 0]; { let m = 0; for (let o = 0; o < n; o++) { if (fig[o] !== SKIN || z[o] < -5 || hd[o] < .5 || hairy[o] > .01 || Math.abs(rx[o]) > .35 || ry[o] < L.brow[1] + .12 || ry[o] > L.line[1] - .08) continue; const t = tex(uv[0][o], uv[1][o]); for (let e = 0; e < 3; e++) brow[e] += t[e]; m++; } for (let e = 0; e < 3; e++) brow[e] /= Math.max(1, m); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = i + j * W; if (z[o] < -5) continue; const X = ((i + .5) / px - PW / 2 - fr.x) / k, Y = ((j + .5) / px - fr.y) / k, m = fig[o]; let c;
    if (m === SKIN) {
      const t = tex(uv[0][o], uv[1][o]); if (hd[o] > .5 && hairy[o] > .01) { const b = smooth(hairy[o] * 1.2); for (let e = 0; e < 3; e++) t[e] = mix(t[e], brow[e], b); } const lum = (t[0] * .4 + t[1] * .5 + t[2] * .1) / .085, tl = t[0] * .3 + t[1] * .59 + t[2] * .11; c = SKINC.map((v, e) => v * Math.pow(tl / skinL, .9) * Math.pow(t[e] / tl / skinH[e], .35)); /* a natural warm brown, with the light and dark of the photographed skin and a little of its own hue */
      // a little ash and dust in the skin
      const p1 = fbm(X * 1.1 + 3, Y * .9, 20, 4), grain = noise(X * 38, Y * 38, 4) * .5 + noise(X * 90, Y * 90, 8) * .5; let a = .3 + .6 * smooth(p1 * 2.1 + .45) + .3 * grain; if (hd[o] > .4) a *= .7;
      a = clamp(a) * .06; c = c.map((v, e) => mix(v, [.31, .3, .285][e] * (.6 + .4 * lum), a)); /* only a trace of ash */
      if (lay[3][o] === -7) c = c.map((v) => v * .72);
    } else if (m === HAIR || m === VINE || m === STRAW) {
      const u = lay[0][o], v = lay[1][o], id = Math.floor(lay[2][o]), tone = lay[2][o] - id;
      if (m === HAIR) { const ph = lay[3][o], a1 = v * 22 + .7 * noise(u * .45, v * 3 + id * .13, 2), li = Math.floor(a1), fr = a1 - li, sh = hash(li, id % 977), light = clamp(tone * .7 + .45 * sh + .3 * noise(u * .9, id * .37, 6) - .12), gap = .8 + .2 * Math.pow(Math.sin(fr * 3.14159), .6);
        const b0 = light > .5 ? mix3(HAIRC[1], HAIRC[2], smooth((light - .5) * 2)) : mix3(HAIRC[0], HAIRC[1], smooth(light * 2)), crest = Math.pow(Math.max(0, Math.cos(ph + .6 * (sh - .5))), 3); c = b0.map((q) => q * (.8 + .42 * crest) * gap); } /* each strand its own grey or white, a little dark between strands, and light along the crests of the waves */
      else if (m === VINE) { const f = noise(u * 9, v * 12 + id, 3); c = [0, 1, 2].map((e) => mix([.075, .05, .03][e], [.1, .115, .045][e], tone) * (1 + .7 * f)); }
      else { const f = noise(u * 20, id, 3); c = [.33, .25, .13].map((q) => q * (.35 + .9 * tone) * (1 + .4 * f)); }
    } else if (m === LEAF) { const u = lay[0][o], v = lay[1][o], id = Math.floor(lay[2][o]), tone = lay[2][o] - id, rib = Math.max(smooth((.09 - Math.abs(v)) / .07), smooth((.13 - Math.abs(((u * 7 - Math.abs(v) * 2.2) % 1 + 1) % 1 - .5) * 1.0) / .1) * .5) , dry = smooth((tone - .72) * 5), brown = smooth(noise(u * 5, v * 4 + id, 7) * 2.2 - .25 + dry * .5); c = [0, 1, 2].map((e) => mix(mix([.035, .085, .022][e], [.085, .15, .035][e], tone), [.23, .15, .05][e], Math.max(dry * .8, brown * .7)) * (1 + .6 * rib)); }
    else if (m === BEAD) { const f = fbm(X * 24, Y * 24, 3, 3); c = [.13 * (1 + f), .055 * (1 + f), .03 * (1 + f)]; }
    else { const weave = .5 + .5 * Math.sin(X * 190) * Math.sin(Y * 190), old = smooth(fbm(X * 1.6, Y * 1.9, 14, 4) * 1.8 + .5); c = [0, 1, 2].map((e) => mix([.15, .145, .13][e], [.3, .29, .265][e], old) * (.9 + .14 * weave)); }
    C[o * 3] = c[0]; C[o * 3 + 1] = c[1]; C[o * 3 + 2] = c[2];
  }
  // strands cut into the hair, grain into bark and cloth, pores into skin
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, m = fig[o]; if (z[o] < -5) continue; const X = i / px, Y = j / px;
    if (m === HAIR || m === VINE) { const u = lay[0][o], v = lay[1][o], id = Math.floor(lay[2][o]), s1 = Math.abs(Math.sin((v * (m === HAIR ? 22 : 9) + .6 * noise(u * (m === HAIR ? .45 : 1.4), v * 5 + id, 3) + (m === HAIR ? 0 : u * .25)) * 3.14159)), s2 = noise(u * 5, v * 34 + id, 4), s3 = noise(u * 14, v * 16 + id, 9); z[o] += k * (m === HAIR ? .011 * (s1 - .6) + .012 * s2 + .009 * s3 : .01 * s2 + .012 * s3); }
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
// ---- A face taken from a picture: used only when FACE_IMAGE is set (see the top of this file) ----
// Places on his face (by their name in F.L, on side s; or as x, y) and where the same places lie in the picture, in its pixels. The numbers below were measured on a
// 368 x 208 picture of a head; measure them again on the picture you use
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
// Only when FACE_IMAGE is set: the picture is bent onto his face with its own colours: shrine3d.js shows them so, with only a little of the lights of the cave on them. His body takes the picture's colouring
const portrait = (B, S, P) => {
  const { w, h, alpha, what, col } = B, F = S.face, L = F.L, [rx, ry, , , , hd] = F.maps, W2 = S.W, H2 = S.H;
  const pairs = FACE.map((f) => typeof f[0] === "string" ? [[f[3] ? f[3] * Math.abs(L[f[0]][0]) : 0, L[f[0]][1]], [f[1], f[2]]] : [f[0], [f[1], f[2]]]), map = tps(pairs.map((q) => q[0]), pairs.map((q) => q[1]));
  { const d = Float32Array.from(P.d), at = (i, j, e) => d[(clamp(j, 0, P.h - 1) * P.w + clamp(i, 0, P.w - 1)) * 4 + e]; // a little sharpening, so that its lines hold when it is spread over his face
    for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) for (let e = 0; e < 3; e++) { let b = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) b += at(i + p, j + q, e) * (p ? .5 : 1) * (q ? .5 : 1) / 4; P.d[(j * P.w + i) * 4 + e] = clamp(at(i, j, e) + .9 * (at(i, j, e) - b), 0, 255); } }
  const pix = (u, v) => { const x = clamp(u, 0, P.w - 1.001), y = clamp(v, 0, P.h - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (p, r, e) => P.d[(r * P.w + p) * 4 + e]; return [0, 1, 2].map((e) => lin((q(i, j, e) * (1 - a) + q(i + 1, j, e) * a) * (1 - b) + (q(i, j + 1, e) * (1 - a) + q(i + 1, j + 1, e) * a) * b)); };
  const m = new Float32Array(w * h), paint = new Float32Array(w * h * 3); let Ms = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; if (alpha[o] < .3 || what[o] > .1) continue; const O = Math.min(2 * i, W2 - 1) + Math.min(2 * j, H2 - 1) * W2; if (hd[O] < .5) continue;
    const x = rx[O], y = ry[O], k = smooth((.74 - Math.abs(x)) / .1) * smooth((y - 5.45) / .12) * smooth((7.95 - y) / .15); if (k <= 0) continue; m[o] = k; const [u, v] = map(x, y); let c = pix(u, v); if (y > 7.1) for (let d = 1; d < 30 && !(c[0] > c[2] * 1.12 && c[0] > .1); d++) c = pix(u, v + d * .5); paint.set(c, o * 3); Ms += k; } // his crown stands a little above the painted one: where it would take the night or the beam of light over the painted head, it takes the skin just below
  if (!Ms) return;
  const pm = [0, 0, 0], bm = [0, 0, 0]; let pn = 0, bn = 0;
  for (let o = 0; o < w * h; o++) { if (m[o] > 0) { if (m[o] > .9) { for (let e = 0; e < 3; e++) pm[e] += paint[o * 3 + e]; pn++; } } else if (alpha[o] > .5 && what[o] < .05) { for (let e = 0; e < 3; e++) bm[e] += col[o * 3 + e]; bn++; } }
  const lum = (c) => .3 * c[0] + .6 * c[1] + .1 * c[2]; for (let e = 0; e < 3; e++) { pm[e] /= pn; bm[e] /= bn; } const bl = lum(bm), tan = [162, 120, 82].map((v) => lin(v)); // the picture's body, in the middle of its light: warmer and darker than his face, as painted
  for (let o = 0; o < w * h; o++) { if (alpha[o] < .02) continue; const sk = 1 - smooth(what[o] * 3), grain = Math.pow(lum([col[o * 3], col[o * 3 + 1], col[o * 3 + 2]]) / bl, .8); for (let e = 0; e < 3; e++) { const c = mix(col[o * 3 + e], tan[e] * grain, sk); col[o * 3 + e] = m[o] > 0 ? mix(c, paint[o * 3 + e], m[o]) : c; } }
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
  // For the net of points, whatever stands in front keeps its height a little beyond its own edge, and falls away from there in a slope: seen from the side, its colours then never smear down the drop
  const tall = new Float32Array(N), far = Float32Array.from(from, (f) => z[f]), drop = 6 / B.p2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = -9; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) { const v = far[clamp(i + p, 0, w - 1) + clamp(j + q, 0, h - 1) * w]; if (v > m && p * p + q * q < 6) m = v; } tall[i + j * w] = m; }
  const slope = (o, e, d) => { const v = tall[e] - drop * d; if (v > tall[o]) tall[o] = v; }; for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const o = i + j * w; slope(o, o - 1, 1); slope(o, o - w, 1); slope(o, o - w - 1, 1.41); slope(o, o - w + 1, 1.41); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const o = i + j * w; slope(o, o + 1, 1); slope(o, o + w, 1); slope(o, o + w + 1, 1.41); slope(o, o + w - 1, 1.41); }
  // the colour, with his outline in its alpha. Inside him the alpha also tells where the net only stands in for a drop behind something in front (a lock, the beard, a hand): 1 there is 191,
  // elsewhere 255. Seen from aside such a drop is a wall, which shrine3d.js lays in shadow instead of stretching the colour over it
  const skin = new Uint8ClampedArray(N * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, q = ((h - 1 - j) * w + i) * 4, f = from[o]; for (let e = 0; e < 3; e++) skin[q + e] = srgb(col[f * 3 + e]); const wall = alpha[o] > .98 && tall[o] - z[o] > .028 ? 1 : 0; skin[q + 3] = alpha[o] * 255 - 64 * wall + .5; }
  const nets = [[705, 753], [353, 377]].map(([W, H]) => { const a = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const I = Math.round(i / (W - 1) * (w - 1)), J = Math.round(j / (H - 1) * (h - 1)), q = (i + (H - 1 - j) * W) * 4; let on = 0, sum = 0, many = 0; const reach = Math.ceil(w / W) + 2; for (let q = -reach; q <= reach; q++) for (let p = -reach; p <= reach; p++) { const o = clamp(I + p, 0, w - 1) + clamp(J + q, 0, h - 1) * w; if (alpha[o] > .02) on = 1; if (Math.abs(p) < 2 && Math.abs(q) < 2) { sum += tall[o]; many++; } } a[q] = (sum / many + .6) / 1.9 * 255 + .5; a[q + 1] = on * 255; a[q + 2] = 0; a[q + 3] = 255; } return { a, w: W, h: H }; });
  return { sheet: { a: sheet, w: w * 2, h: h * 4 }, skin: { a: skin, w, h }, nets };
};
onmessage = async ({ data: { W, stage } }) => {
  try { KIT = KIT || await anatomy("anatomy/"); const S = bench(W); worn.cloth = new Uint8Array(S.n); const F = await siddha(S, stage); const at = (n) => n + " " + (n[0] === "~" ? F.end(n.slice(1)) : F.at(n)).map((v) => v.toFixed(2)); const ink = stage === 'bare' || stage === 'clay' ? null : await colour(S), B = ink && bake(S, ink, W < 2000); const painted = !!(B && FACE_IMAGE); if (painted) portrait(B, S, await photo(FACE_IMAGE)); postMessage({ look: B ? lit(B) : clay(S), ...(B && stage === 'finish' ? { ...pack(B), painted } : {}), log: stage === 'finish' ? '' : ["wrist.L", "lowerleg01.L", "foot.L", "foot.R", "upperarm01.L", "lowerarm01.L", "upperleg01.L", "head", "lowerleg01.R", "~finger1-3.L", "~finger2-3.L", "~finger3-3.L", "~finger4-3.L", "~finger5-3.L", "toe1-1.L", "toe5-1.L", "toe1-1.R", "toe5-1.R"].map(at).join(" | ") + Object.entries(F.L).map(([k, v]) => k + " " + v.map((e) => e.toFixed(2))).join("; ") }); }
  catch (e) { postMessage({ error: e.message + "\n" + e.stack }); }
};
