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
// ---- His likeness: the owner's painting of the Swamy (private previews only, until its painter agrees) ----
// With LIKENESS set, his face, hair, beard, body and cloth take the painting's own colours, laid on the sculpted figure, which is bent first so that every part of it
// lies where the painter put it; the painting's outline is his outline. His hands stay sculpted: the painting is too small to show their fingers.
// Not taken from the painting: the creepers on his right arm and side (his clean left side, mirrored, stands in for them; what is left of the plants over his belly
// turns to the grey of his locks), the beam of light from his crown (his crown gets grey hair, combed back from a high brow), and everything round him.
// null gives the figure of round 26, with a sculpted face and hair.
const LIKENESS = "anatomy/painting-whole.png";
const PPD = 66, PAX = 331, PTOP = 253, CROWN = 7.57; // the painting's measure: 66 of its pixels to a decimetre of him (a little smaller than the sculpted figure, so that the whole of him is seen at the stop), his middle at x 331, the top of his head at y 253 (his crown, 7.57 dm up)
const toPaint = (x, y) => [PAX + x * PPD, PTOP + (CROWN - y) * PPD];
const FACEBOX = [282, 236, 100, 150], FACESHARP = .75, EYES = [[316, 300.3, 11], [348.5, 299.8, 11]], BROW = [1.08, .97, .86]; // his closed eyes in the painting (middle x, y and half width), and the hue of his brow (to its brightness) // where his face lies in the painting (x, y, width, height), made larger by itself; and how much crispness it is given back
const KNEES = { L: [[96, 650], [125, 646], [152, 648], [172, 658], [178, 690], [172, 718], [152, 740], [100, 744], [68, 737], [66, 700], [78, 668]], R: [[514, 648], [555, 644], [590, 655], [604, 686], [610, 716], [606, 743], [560, 750], [520, 740], [503, 700], [502, 668]] }; // the painter's hands on his knees, which his own hands have left: there his knees are laid anew
// an edge-keeping filter: every place takes the mean of the places round it (within rad, by a bell of width ss) whose colour is close to its own (by a bell of width sr)
const bilateral = (src, W, H, rad, ss, sr) => { const out = Float32Array.from(src), ks = [], k2 = -1 / (6 * sr * sr); for (let q = -rad; q <= rad; q++) for (let p = -rad; p <= rad; p++) if (p * p + q * q <= rad * rad) ks.push([p, q, Math.exp(-(p * p + q * q) / (2 * ss * ss))]);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 3, r0 = src[o], g0 = src[o + 1], b0 = src[o + 2]; let s0 = 0, s1 = 0, s2 = 0, sw = 0;
    for (const [p, q, g] of ks) { const x = i + p, y = j + q; if (x < 0 || y < 0 || x >= W || y >= H) continue; const e = (y * W + x) * 3, dr = src[e] - r0, dg = src[e + 1] - g0, db = src[e + 2] - b0, wv = g * Math.exp((dr * dr + dg * dg + db * db) * k2); s0 += src[e] * wv; s1 += src[e + 1] * wv; s2 += src[e + 2] * wv; sw += wv; }
    out[o] = s0 / sw; out[o + 1] = s1 / sw; out[o + 2] = s2 / sw; } return out; };
const HANDT = [.72, .6, 1.1, .3], KNEET = [.18, .9]; // how the light on his sculpted hands and knees is laid into the tones of his skin: from where, over how much
const LOW = 470; // in the painting, the height of his armpits: below it his outline is the bent figure's own, which is clean, and not the painting's, which runs through the dark between his arms and sides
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
  const long = { "measure/measure-upperarm-length-incr": .4, "measure/measure-lowerarm-length-incr": .45 }, hand = (s) => LIKENESS ? ({ to: [3.35 * s, .25, 3.05], pole: [.25 * s, -.25, -1], dir: [.78 * s, -.52, .3], palm: [.1 * s, .68, .72], oppose: -10, curl: [[4, 40, 40], [50, 40, 26], [6, 8, 5], [8, 10, 6], [10, 12, 7]], fan: [0, 2, -2, -7, -13] })
    : ({ to: [3.05 * s, .02, 2.85], pole: [.55 * s, -.1, -.8], dir: [.9 * s, -.3, .3], palm: [.25 * s, .95, .2], oppose: -10, curl: [[4, 44, 44], [54, 32, 21], [5, 9, 7], [7, 12, 8], [10, 16, 10]], fan: [0, 2, 2, -3, -9] }); /* as painted: the forearms come forward and the hands lie on the knees, palm up and turned a little towards the eye */
  const F = await figure(S, { frame: { s: .285, x: 0, y: .59, z: -.02, deep: 1 }, hair: { thick: .05, recede: .1, high: 0 },
    build: { age: 1, muscle: .3, weight: .04, race: { caucasian: .55, african: .2, asian: .25 }, extra: { ...long, "nose/nose-hump-incr": .3, "nose/nose-scale-vert-incr": .2, "cheek/*-cheek-inner-decr": .3, "cheek/*-cheek-bones-incr": .5, "cheek/*-cheek-volume-decr": .45, "head/head-fat-decr": .5, "head/head-oval": .5, "forehead/forehead-scale-vert-decr": .3, "head/head-scale-vert-incr": -.15, "head/head-scale-horiz-decr": .05, "eyes/*-eye-trans-out": .4, "eyes/*-eye-bag-incr": .3, "expression/units/caucasian/mouth-corner-puller": .14, "chin/chin-prominent-incr": .2,
      ...(LIKENESS ? { "armslegs/*-upperarm-fat-decr": -.9, "armslegs/*-lowerarm-fat-decr": -.6, "armslegs/*-upperarm-muscle-incr": .7, "armslegs/*-lowerarm-muscle-incr": .6 } : { "armslegs/*-upperarm-fat-decr": .5, "armslegs/*-lowerarm-fat-decr": .45, "armslegs/*-lowerarm-muscle-incr": .3 }), /* as painted, his arms are sinewy but broad */ "measure/measure-shoulder-dist-incr": .6, "torso/torso-scale-horiz-incr": .15, "armslegs/*-upperleg-fat-decr": .8, "armslegs/*-lowerleg-fat-decr": 1, "armslegs/*-lowerleg-muscle-decr": .7, "armslegs/*-upperleg-muscle-decr": .5, "armslegs/*-hand-scale-incr": LIKENESS ? .8 : .25, ...(LIKENESS ? { "armslegs/*-hand-fingers-diameter-decr": .45, "armslegs/*-hand-fingers-length-incr": .3 } : {}), "armslegs/*-foot-scale-incr": -.2, "stomach/stomach-tone-incr": .4, "stomach/stomach-pregnant-decr": .6, "torso/torso-muscle-pectoral-decr": .6, "ears/*-ear-lobe-incr": .7, "torso/torso-vshape-incr": .2 } },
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
  if (LIKENESS) { S.face = F; return F; } /* his hair, beard and the rest come from the painting */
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
const LIGHTS = { key: [[-1.9, 3.7, 2.7], .55], fill: [[1.9, 2.4, 2.6], .9], rim: [[1.5, 3.6, -1.1], .6] }; // round 30: a torch high on his left, the light his own glow throws back from the rock on his right, and a torch behind him on his right; the same places as LIGHT in shrine3d.js
const SHADE = { key: [[3.5, 3.2, 2.9], 2.4], fill: [[.45, .5, .6], 2.4], rim: [[2.4, 1.7, 1.05], 2.4] }; // their tint and reach, for the workshop's picture (shrine3d.js has its own)
const bake = (S, C, coarse) => {
  const { W, H, px, z: Z, fig: FIG } = S, w = W >> 1, h = H >> 1, N = w * h, p2 = px / 2, z = new Float32Array(N).fill(-9), nx = new Float32Array(N), ny = new Float32Array(N), alpha = new Float32Array(N), what = new Float32Array(N), col = new Float32Array(N * 3), gl = new Float32Array(N), tn = new Float32Array(N), pt = new Float32Array(N), hc = new Float32Array(N), hs = new Float32Array(N), at = (i, j, z0) => { const v = Z[clamp(i, 0, W - 1) + clamp(j, 0, H - 1) * W]; return v < -5 ? z0 : v; }, kind = [0, 0, 1, .5, .55, .5, .5, .6];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; let a = 0, b = 0, c = 0, m = 0, cv = 0, top = -9; for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) { const I = i * 2 + p, J = j * 2 + q, O = I + J * W, z0 = Z[O]; if (z0 < -5) continue; m++; cv += S.cover ? S.cover[O] : 1; if (S.gloss) { gl[o] += S.gloss[O]; tn[o] += S.thin[O]; pt[o] += S.paint ? S.paint[O] : 0; const fa = S.fx[O], fb = S.fy[O]; hc[o] += fa * fa - fb * fb; hs[o] += 2 * fa * fb; } top = Math.max(top, z0); const x = clamp(at(I - 1, J, z0) - at(I + 1, J, z0), -8 / px, 8 / px), y = clamp(at(I, J - 1, z0) - at(I, J + 1, z0), -8 / px, 8 / px), l = Math.hypot(x, y, 2 / px); a += x / l; b += y / l; c += 2 / px / l; what[o] += kind[FIG[O]]; for (let e = 0; e < 3; e++) col[o * 3 + e] += C[O * 3 + e]; } if (!m) continue; const l = Math.hypot(a, b, c); nx[o] = a / l; ny[o] = b / l; z[o] = top; alpha[o] = cv / 4; what[o] /= m; gl[o] /= m; tn[o] /= m; pt[o] /= m; for (let e = 0; e < 3; e++) col[o * 3 + e] /= m; }
  const ao = new Float32Array(N), R = [1, 2, 3, 5, 8, 12, 18, 27, 40, 60, 90, 135], D = Array.from({ length: 16 }, (_, i) => R.map((r) => [Math.round(Math.cos(i * .3927) * r * p2 / 400), Math.round(Math.sin(i * .3927) * r * p2 / 400), p2 / Math.max(1, r * p2 / 400)]));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, z0 = z[o]; if (z0 < -5) continue; let s = 0; for (const d of D) { let m = 0; for (const [a, b, q] of d) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= w || y >= h) break; const g = (z[x + y * w] - z0) * q; if (g > m) m = g; } s += 1 / (1 + m * m); } ao[o] = s / 16; }
  const seen = ([[lx0, ly0, lz0], big]) => { const out = new Float32Array(N), many = coarse ? 6 : 14, spots = Array.from({ length: many }, (_, i) => { const a = i * 2.4, r = big * Math.sqrt((i + .5) / many); return [Math.cos(a) * r, Math.sin(a) * r, .5 * r * Math.sin(i * 1.7)]; });
    for (const [ax, ay, az] of spots) { const lx = lx0 + ax, ly = ly0 + ay, lz = lz0 + az, X = (lx + PW / 2) * p2, Y = ly * p2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w; if (z[o] < -5) continue; const z0 = z[o] + .003, dx = X - i, dy = Y - j, far = Math.hypot(dx, dy) || 1, dz = (lz - z0) / far, ux = dx / far, uy = dy / far; let m = 9; for (let t = 1.6; t < far * .97; t *= 1.08) { const x = Math.round(i + ux * t), y = Math.round(j + uy * t); if (x < 0 || y < 0 || x >= w || y >= h) break; const v = z[x + y * w]; if (v < -5) continue; const c = (z0 + dz * t - v) / t * p2; if (c < m) { m = c; if (m < -.13) break; } } out[o] += smooth((m + .1) / .2) / many; } } return out; };
  const [key, fill, rim] = ["key", "fill", "rim"].map((q) => seen(LIGHTS[q])), lung = new Float32Array(N); if (S.lung) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let v = 0; for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) v += S.lung[Math.min(W - 1, i * 2 + p) + Math.min(H - 1, j * 2 + q) * W]; lung[i + j * w] = v / 4; }
  const hand = new Uint8Array(N); if (S.own) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let v = 0; for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) v |= S.own[Math.min(W - 1, i * 2 + p) + Math.min(H - 1, j * 2 + q) * W]; hand[i + j * w] = v; }
  return { w, h, p2, z, nx, ny, alpha, what, col, ao, key, fill, rim, gloss: gl, thin: tn, paint: pt, hc, hs, lung, hand };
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
// How he will look in the cave, near enough: the same lights and the same kinds of surface as shrine3d.js
const lit = (B) => {
  const { w, h, p2, z, nx, ny, alpha, what, col, ao, gloss } = B, a = new Uint8ClampedArray(w * h * 4), Ls = Object.keys(LIGHTS).map((q) => [LIGHTS[q][0], B[q], ...SHADE[q]]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, q = ((h - 1 - j) * w + i) * 4; a[q + 3] = 255; const X = i / p2 - PW / 2, Y = j / p2; let c = [.01, .01, .012];
    if (alpha[o] > .02) { const n = [nx[o], ny[o], Math.sqrt(Math.max(0, 1 - nx[o] * nx[o] - ny[o] * ny[o]))], hair = smooth((what[o] - .66) / .34), skin = 1 - smooth(what[o] / .33), P = [X, Y, z[o]], v = norm3(sub3([0, 2.2, 6], P)), d0 = [0, 0, 0], s0 = [0, 0, 0];
      for (const [p, vis, I, r] of Ls) { const dd = sub3(p, P), f = 1 / (.35 + dot3(dd, dd) / r), d = norm3(dd), nl = dot3(n, d), vv = vis[o];
        for (let e = 0; e < 3; e++) { const Wr = skin * [.42, .2, .12][e] + hair * .3 + (1 - skin - hair) * .2; d0[e] += I[e] * f * Math.max(0, (nl + Wr) / (1 + Wr)) * Math.pow(vv, skin > .5 ? [.5, .9, 1.15][e] : 1); }
        const nh = Math.max(0, dot3(n, norm3(add3(d, v)))), sp = Math.pow(nh, mix(14, 60, gloss[o])) * mix(.02, .14, gloss[o]) * skin * vv * f * Math.max(0, nl); for (let e = 0; e < 3; e++) s0[e] += I[e] * sp; }
      const f = [0, 1, 2].map((e) => col[o * 3 + e] * (d0[e] * (.35 + .65 * ao[o]) + ([.075, .085, .105][e] * (.55 + .45 * n[1]) + [.05, .038, .028][e] * (.45 - .45 * n[1])) * ao[o]) + s0[e]); c = c.map((x, e) => mix(x, f[e], Math.min(1, alpha[o]))); }
    for (let e = 0; e < 3; e++) { const v = c[e] * 1.25; a[q + e] = srgb(v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14)); } }
  return { a, w, h };
};
const clay = (S) => { const { W, H, z, px } = S, a = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, q = ((H - 1 - j) * W + i) * 4; a[q + 3] = 255; if (z[o] < -5) continue; const at = (x, y) => { const v = z[clamp(x, 0, W - 1) + clamp(y, 0, H - 1) * W]; return v < -5 ? z[o] : v; }, nx = at(i - 1, j) - at(i + 1, j), ny = at(i, j - 1) - at(i, j + 1), nz = 2 / px, l = Math.hypot(nx, ny, nz), v = Math.max(0, (nx * -.55 + ny * .5 + nz * .67) / l); a[q] = a[q + 1] = a[q + 2] = 30 + 215 * v; if (S.need && S.need[o]) a[q + 1] = a[q + 2] = 20 + 150 * v; else if (S.own && S.own[o]) a[q] = a[q + 1] = 20 + 150 * v; } return { a, w: W, h: H }; }; // in the bent figure, red: filled, blue: the sculpted hands
const pack = (B) => { // the sheet, his colour, and his height for two nets
  const { w, h, z, nx, ny, alpha, what, col, ao, key, fill, rim, gloss, thin, paint, hc, hs } = B, N = w * h, sheet = new Uint8ClampedArray(w * 2 * h * 5), put = (a, b, f) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) sheet[i + a * w + (h - 1 - j + b * h) * w * 2] = f(i + j * w) * 255 + .5; };
  // past his outline every map runs on a little, so that no dark or light rim creeps in where the pictures are shrunk
  const order = [], from = new Int32Array(N).fill(-1); for (let o = 0; o < N; o++) if (alpha[o] > .02) { from[o] = o; order.push(o); } for (let q = 0; q < order.length; q++) { const o = order[q], i = o % w, j = (o / w) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, e = x + y * w; if (x < 0 || y < 0 || x >= w || y >= h || from[e] >= 0) continue; from[e] = from[o]; order.push(e); } }
  put(0, 0, (o) => .5 + .5 * nx[from[o]]); put(1, 0, (o) => .5 + .5 * ny[from[o]]); put(0, 1, (o) => ao[from[o]]); put(1, 1, (o) => key[from[o]]); put(0, 2, (o) => fill[from[o]]); put(1, 2, (o) => rim[from[o]]); put(0, 3, (o) => gloss[from[o]]); put(1, 3, (o) => what[from[o]]);
  put(0, 4, (o) => ((Math.atan2(hs[from[o]], hc[from[o]]) / 2 + Math.PI) % Math.PI) / Math.PI); put(1, 4, (o) => { const p = paint ? paint[from[o]] : 0; return p > .02 ? .5 + .5 * p : .48 * thin[from[o]]; }); // round 30: the run of his hair (0 to 1 for a half turn); and, below .5, where light comes through his skin, over .5 how much he keeps the painting's own colours (his face, hair and beard)
  // For the net of points, whatever stands in front keeps its height a little beyond its own edge, and falls away from there in a slope: seen from the side, its colours then never smear down the drop
  const tall = new Float32Array(N), drop = 6 / B.p2, far = Float32Array.from(from, (f, o) => alpha[o] > .02 ? z[o] : z[f] - drop * Math.max(0, Math.hypot(o % w - f % w, ((o / w) | 0) - ((f / w) | 0)) - 4)); /* past his outline the height carries on for a few points and then falls away: a lock that stands out at his edge then never draws the net round it forward, which seen from below would rise over him in a horn */ for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = -9; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) { const v = far[clamp(i + p, 0, w - 1) + clamp(j + q, 0, h - 1) * w]; if (v > m && p * p + q * q < 6) m = v; } tall[i + j * w] = m; }
  const slope = (o, e, d) => { const v = tall[e] - drop * d; if (v > tall[o]) tall[o] = v; }; for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const o = i + j * w; slope(o, o - 1, 1); slope(o, o - w, 1); slope(o, o - w - 1, 1.41); slope(o, o - w + 1, 1.41); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const o = i + j * w; slope(o, o + 1, 1); slope(o, o + w, 1); slope(o, o + w + 1, 1.41); slope(o, o + w - 1, 1.41); }
  // the colour, with his outline in its alpha. Inside him the alpha also tells where the net only stands in for a drop behind something in front (a lock, the beard, a hand): 1 there is 191,
  // elsewhere 255. Seen from aside such a drop is a wall, which shrine3d.js lays in shadow instead of stretching the colour over it
  const din = new Float32Array(N); { for (let o = 0; o < N; o++) din[o] = alpha[o] > .5 ? 1e6 : 0; const go = (o, e, d) => { if (din[e] + d < din[o]) din[o] = din[e] + d; }; /* how far each point lies inside his outline */
    for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const o = i + j * w; if (din[o]) { go(o, o - 1, 1); go(o, o - w, 1); go(o, o - w - 1, 1.41); go(o, o - w + 1, 1.41); } }
    for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const o = i + j * w; if (din[o]) { go(o, o + 1, 1); go(o, o + w, 1); go(o, o + w + 1, 1.41); go(o, o + w - 1, 1.41); } } }
  const nearHand = new Uint8Array(N); if (B.hand) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!B.hand[i + j * w]) continue; for (let q = -6; q <= 6; q++) for (let p = -6; p <= 6; p++) { const x = i + p, y = j + q; if (x >= 0 && y >= 0 && x < w && y < h) nearHand[x + y * w] = 1; } }
  const skin = new Uint8ClampedArray(N * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = i + j * w, q = ((h - 1 - j) * w + i) * 4, f = from[o]; for (let e = 0; e < 3; e++) skin[q + e] = srgb(col[f * 3 + e]); const wall = alpha[o] > .98 && tall[o] - z[o] > .028 && !nearHand[o] ? 1 : 0; skin[q + 3] = (alpha[o] * 255 - 64 * wall) * mix(1, smooth(din[o] / 4), smooth((what[o] - .5) / .4)) + .5; } /* at the edge of his hair the alpha falls off over a few points, so that hair ends softly against his light (shrine3d.js shows hair by its alpha, his skin with a crisp edge) */
  const nets = [[705, 753], [353, 377]].map(([W, H]) => { const a = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const I = Math.round(i / (W - 1) * (w - 1)), J = Math.round(j / (H - 1) * (h - 1)), q = (i + (H - 1 - j) * W) * 4; let on = 0, sum = 0, many = 0; const reach = Math.ceil(w / W) + 2; for (let q = -reach; q <= reach; q++) for (let p = -reach; p <= reach; p++) { const o = clamp(I + p, 0, w - 1) + clamp(J + q, 0, h - 1) * w; if (alpha[o] > .02) on = 1; if (Math.abs(p) < 2 && Math.abs(q) < 2) { sum += tall[o]; many++; } } a[q] = (sum / many + .6) / 1.9 * 255 + .5; a[q + 1] = on * 255; a[q + 2] = B.lung[clamp(I, 0, w - 1) + clamp(J, 0, h - 1) * w] * 255 + .5; a[q + 3] = 255; } /* blue: how much of his trunk the place is, which shrine3d.js lifts with each breath */ return { a, w: W, h: H }; });
  return { sheet: { a: sheet, w: w * 2, h: h * 5 }, skin: { a: skin, w, h }, nets };
};
// ---- His likeness, from the painting ----
// His outline in the painting (his right side, from the armpit down, is his left side mirrored), where his mirrored left side stands in for his right, and his left hand
const PAINT = { axis: 332,
  left: [[331, 251], [320, 252], [310, 255], [301, 260], [293, 269], [286, 281], [279, 296], [272, 312], [266, 329], [260, 345], [254, 360], [248, 374], [241, 387], [232, 398], [221, 406], [211, 413],
    [205, 423], [202, 437], [203, 452], [204, 470], [202, 490], [199, 510], [196, 530], [192, 548], [187, 565], [181, 580], [173, 595], [164, 608], [154, 620], [144, 632], [134, 642], [123, 651],
    [110, 658], [96, 666], [86, 678], [80, 694], [80, 710], [85, 722], [96, 731], [118, 735], [150, 735], [200, 734], [250, 734], [300, 735], [332, 736]],
  top: [[342, 252], [352, 255], [362, 261], [370, 270], [377, 283], [383, 298], [389, 314], [395, 330], [402, 347], [409, 363], [417, 377], [427, 390], [438, 401], [449, 410], [456, 420], [460, 432], [461, 447], [460, 462]],
  mirror: [[366, 522], [390, 514], [402, 498], [400, 470], [398, 440], [404, 404], [472, 404], [474, 468], [500, 540], [530, 600], [578, 640], [578, 668], [480, 664], [420, 659], [366, 657]],
  hand: [[24, 618], [152, 618], [178, 662], [168, 758], [24, 758]],
  trunk: [[332, 372], [304, 376], [280, 390], [262, 404], [253, 424], [249, 452], [247, 490], [247, 530], [249, 570], [253, 610], [258, 648], [332, 654]] };
// His bare belly, where the painting covers it with plants: how far his sides lie from his middle, from the last ribs to the lap (in to a narrow waist, out again over the hips),
// and the few locks that hang down it: each a path, a half width and a strength; the second is the tail of his beard, which runs on into the knot in his lap
const BELLY = { side: table([[540, 90], [558, 86], [576, 75], [594, 65], [610, 65], [626, 73], [642, 86], [650, 90]]),
  locks: [[[[320, 506], [315, 546], [318, 590], [325, 628], [330, 650]], 4.2, .9], [[[333, 508], [338, 552], [335, 598], [332, 636], [333, 656]], 5, 1], [[[346, 506], [350, 548], [345, 592], [338, 628]], 3.6, .85],
    [[[305, 500], [299, 540], [298, 576]], 3, .7], [[[360, 502], [365, 536], [362, 566]], 2.8, .65]] }; // what rises and falls with his breath: his chest and belly, with the beard and locks that lie on them
// The painting made ready: its colours (sRGB, 0..255) with the creepers and the beam put right, and maps of his outline, his hair and his hands
const prepare = async () => {
  const P = await photo(LIKENESS), w = P.w, h = P.h, A = PAINT.axis, m = w * h;
  const shape = (polys, blur = 0) => { const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); if (blur) g.filter = `blur(${blur}px)`; g.fillStyle = "#fff"; for (const Q of polys) { g.beginPath(); Q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); } const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(m); for (let i = 0; i < m; i++) out[i] = d[i * 4 + 3] / 255; return out; };
  const flip = (Q) => Q.map(([x, y]) => [2 * A - x, y]), outline = [...PAINT.left, ...flip(PAINT.left.filter(([, y]) => y >= 470)).reverse(), ...PAINT.top.slice().reverse()];
  const fig = shape([outline], .6), mir = shape([PAINT.mirror], 3), hand = shape([PAINT.hand, flip(PAINT.hand)], 1.5), trunk = shape([[...PAINT.trunk, ...flip(PAINT.trunk).reverse()]], 9);
  const hsl = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hu = 0; if (d > 0) { hu = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hu *= 60; } return [hu, d === 0 ? 0 : d / (255 - Math.abs(mx + mn - 255)), (mx + mn) / 2]; };
  const vn = (x, y) => .5 + .5 * noise(x, y, 3.7), c = new Float32Array(m * 3), hair = new Float32Array(m);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x, wm = mir[o], xm = clamp(2 * A - x, 0, w - 1); let q = [0, 1, 2].map((e) => P.d[o * 4 + e] * (1 - wm) + P.d[(y * w + xm) * 4 + e] * wm);
    if (fig[o] > 0) { const [hu, sa, l] = hsl(...q);
      const plant = smooth((hu - 36) / 6) * smooth((172 - hu) / 10) * smooth((sa - .1) / .08) * smooth((150 - l) / 20) * smooth((y - 445) / 10); if (plant > 0) { const g = (q[0] * .3 + q[1] * .59 + q[2] * .11) * 1.05; q = q.map((v, e) => mix(v, g * [.97, 1, 1.04][e], plant)); } /* what is left of the plants turns to the grey of his locks in shade */
      const line = 266 + .0125 * (x - 331) * (x - 331) + 2.2 * noise(x * .45, 3, 1) + 1.6 * noise(x * 1.7, 5, 2), cr = smooth((line - y) / 3.2) * smooth((y - 238) / 3) * smooth((40 - Math.abs(x - 331)) / 5);
      if (cr > 0) { const th = Math.atan2(x - 331, 300 - y), rr = Math.hypot(x - 331, 300 - y), s1 = .5 + .5 * Math.sin(th * 38 + 2.2 * noise(rr * .15, th * 3, 4)), s2 = .5 + .5 * noise(th * 70, rr * .25, 6), L0 = .8 - .2 * smooth((Math.abs(th) - .35) / .5) - .22 * smooth((rr - 47) / 6), v = L0 * (.84 + .14 * s1 + .1 * s2), edge = smooth((line - y) / 7), cv = cr * (edge + (1 - edge) * (.45 + .55 * s1)); q = q.map((u, e) => mix(u, v * [232, 238, 244][e], cv)); } /* his crown: grey hair combed back from a high brow, where the painting has a bald crown under its beam of light */
    }
    c.set(q, o * 3); const [, sa, l] = hsl(...q); let hy = smooth((.22 - sa) / .1) * smooth((l - 38) / 25) * (1 - smooth((q[0] - q[2] - 20) / 16)); /* grey and cool, never the warm white of the light on his skin */ if (y > 652 && !(x > 248 && x < 338 && y < 738)) hy = 0; if (y < 266 + .0125 * (x - 331) * (x - 331) + 3 && Math.abs(x - 331) < 38) hy = 1; hair[o] = hy * fig[o]; }
  // His belly, bare as it is under the plants: sunken under the last ribs, which fade into the hollow, lit again low down where it turns up to the light, in the tones of the skin
  // over his ribs (their lights, middles and shadows as the painter laid them), with the tail of his beard and a few locks down its middle in soft grey. bowl: how deep it sinks
  const bowl = new Float32Array(m), luma = (q) => q[0] * .3 + q[1] * .59 + q[2] * .11;
  { const hw = BELLY.side, yt = (dx) => 516 + .0075 * dx * dx, yc = (dx) => 632 + .0015 * dx * dx, seen = [];
    for (let y = 470; y < 566; y++) for (let x = A - 88; x <= A + 88; x++) { const o = y * w + x, ad = Math.abs(x - A), q = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]]; if (ad > 22 && fig[o] > .9 && hair[o] < .2 && q[0] - q[2] > 14 && y < yt(ad) - 2) seen.push(q); }
    seen.sort((p, q) => luma(p) - luma(q)); const at = (t) => { const i = Math.floor(t * (seen.length - 1)), j = Math.max(0, i - 40), k = Math.min(seen.length, i + 40), out = [0, 0, 0]; for (let e = j; e < k; e++) for (let d = 0; d < 3; d++) out[d] += seen[e][d] / (k - j); return out; };
    const ramp = seen.length > 400 ? [[0, at(.02)], [.3, at(.22)], [.55, at(.5)], [.8, at(.78)], [1, at(.96)]] : [[0, [70, 38, 26]], [.3, [120, 70, 50]], [.55, [170, 128, 104]], [.8, [206, 178, 156]], [1, [226, 208, 190]]]; /* his own skin, from the ribs and sides above it: its deepest shadow to its highest light */
    const tone = (v) => { let i = 0; while (i < ramp.length - 2 && v > ramp[i + 1][0]) i++; const [a, p] = ramp[i], [b, q] = ramp[i + 1], t = clamp((v - a) / (b - a)); return p.map((x, e) => mix(x, q[e], t)); };
    const form = (dx, y) => { const ad = Math.abs(dx), t = yt(ad), b = yc(ad), v = (y - t) / (b - t), u = dx / hw(clamp(y, 540, 650)), au = Math.min(1.2, Math.abs(u)); let z = -14 * au * au * au;
      z -= 15 * Math.exp(-((v - .3) / .28) * ((v - .3) / .28)) * (1 - .55 * u * u); z += 2.5 * Math.exp(-((v - .8) / .16) * ((v - .8) / .16)) * (1 - .8 * u * u); /* the hollow under the ribs, and the low belly turned up to the light */
      for (let r = 0; r < 3; r++) { const e = (v * (b - t) - 4 - 9 * r) / 3.2; z += 3.2 * (1 - .32 * r) * Math.exp(-e * e) * smooth((au - .18) / .3) * smooth((.98 - au) / .15); } /* the last ribs, going down into the hollow */
      return z - 1.6 * Math.exp(-dx * dx / 12) * smooth((v - .1) / .15) - 2.4 * Math.exp(-(dx * dx / 7 + (y - 603) * (y - 603) / 5)); };
    const L = norm3([-.2, -.62, .76]), locks = BELLY.locks.map(([P, r, k], n) => { const pts = []; for (let i = 0; i < P.length - 1; i++) { const len = Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])); for (let j = 0; j < len; j++) { const t = j / len, y = mix(P[i][1], P[i + 1][1], t), g = (i + t) / (P.length - 1); pts.push([mix(P[i][0], P[i + 1][0], t) + 1.4 * Math.sin(y * .1 + n * 2.1) + .8 * noise(y * .05, n, 13), y, g]); } } pts.push([...P[P.length - 1], 1]);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return { pts, r, k, n, x0: Math.min(...xs) - r - 4, x1: Math.max(...xs) + r + 4, y0: Math.min(...ys) - r - 4, y1: Math.max(...ys) + r + 4 }; });
    for (let y = 492; y < 664; y++) for (let x = A - 104; x <= A + 104; x++) { const o = y * w + x, dx = x - A, ad = Math.abs(dx), t = yt(ad), b = yc(ad), h0 = hw(clamp(y, 540, 650));
      const B = smooth((y - t + 3) / 16) * smooth((b + 6 - y) / 10) * smooth((h0 + 3 - ad) / 7) * (fig[o] > .5 ? 1 : 0); let la = 0, lg = null, near = 9, nf = 0;
      for (const K of locks) { if (x < K.x0 || x > K.x1 || y < K.y0 || y > K.y1) continue; let d = 1e9, tt = 0, sx = 0; for (const p of K.pts) { const e = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (e < d) { d = e; tt = p[2]; sx = x - p[0]; } } d = Math.sqrt(d);
        const r = K.r * (1 - .55 * tt * tt) * (1 + .22 * noise(y * .13, K.n * 5, 21)); if (d - r < near) { near = d - r; nf = smooth(tt / .1) * smooth((1 - tt) / .3) * K.k; } if (d > r + 1.5) continue; const side = clamp(sx / r, -1, 1), p = clamp(1 - side * side), f = .5 + .5 * noise(sx * 1.1 + K.n * 7, y * .06, 11), g = .5 + .5 * noise(sx * 2.3 + K.n * 3, y * .11, 17);
        const a = smooth((r + .6 - d) / 1.3) * K.k * smooth(tt / .1) * smooth((1 - tt) / .3); /* a lock, thinning to its end: darker at its edges, lit on the side towards the light, its strands running down it */
        if (a > la) { la = a; const lit = Math.pow(p, .6) * (.78 + .22 * smooth((-side + .5) / .8)) * (.25 + .5 * f + .35 * smooth(.5 + 1.6 * Math.sin(side * 4 + y * .32 + 3 * g + K.n))); lg = [52, 52, 55].map((v, e) => mix(v, [206, 206, 204][e], clamp(lit))); } } /* the twist of a matted lock: creases across it, darker between them */
      if (B <= 0 && la <= 0) continue; let q = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]];
      if (B > 0) { const zx = form(dx + .5, y) - form(dx - .5, y), zy = form(dx, y + .5) - form(dx, y - .5), n = norm3([-zx, -zy, 1]), z0 = form(dx, y), au = Math.abs(dx / h0);
        let sh = (.2 + .92 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2])) * (1 - .4 * smooth(-z0 / 14)) * (1 - .35 * smooth((au - .72) / .3)); /* lit from above as his chest is; deeper is darker, and his flanks turn away */
        sh -= .16 * nf * Math.exp(-((near - 1) / 1.8) * ((near - 1) / 1.8)); const k = tone(clamp(sh + .03 * noise(dx * .3, y * .3, 7) + .04 * fbm(dx * .12, y * .05, 9, 3))); q = q.map((v2, e) => mix(v2, k[e], B));
        const v = clamp((y - t) / (b - t)); bowl[o] = B * Math.sin(Math.PI * v) * (1 - .6 * (dx / h0) * (dx / h0)); hair[o] *= 1 - B; }
      if (la > 0) { q = q.map((v2, e) => mix(v2, lg[e], la)); hair[o] = Math.max(hair[o], la); }
      c.set(q, o * 3); } }
  // the hair, closed over the dark between its locks, and the colours a little sharpened, so that their lines hold when they are spread over him
  const box = (a, r) => { const t = new Float32Array(m), out = new Float32Array(m); for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w + r; x++) { if (x + r < w) s += a[y * w + clamp(x + r, 0, w - 1)]; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0 && x < w) t[y * w + x] = s / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h + r; y++) { if (y + r < h) s += t[clamp(y + r, 0, h - 1) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0 && y < h) out[y * w + x] = s / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } } return out; };
  // His face, made four times larger before anything is sharpened: by a smooth (bicubic) curve; then evened out where its tones lie close together (a filter that keeps edges),
  // so that the blotches of the small picture go and its lines stay; then given back a little crispness. Only his face: it is so small in the painting that it needs it most
  const face = (() => { const [x0, y0, fw, fh] = FACEBOX, s = 4, W4 = fw * s, H4 = fh * s, up = new Float32Array(W4 * H4 * 3), wt = (t) => [((-.5 * t + 1) * t - .5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + .5) * t, (.5 * t - .5) * t * t];
    for (let j = 0; j < H4; j++) for (let i = 0; i < W4; i++) { const u = x0 + (i + .5) / s - .5, v = y0 + (j + .5) / s - .5, a0 = Math.floor(u), b0 = Math.floor(v), A = wt(u - a0), B = wt(v - b0); for (let e = 0; e < 3; e++) { let q = 0; for (let r = 0; r < 4; r++) for (let cc = 0; cc < 4; cc++) q += c[((b0 - 1 + r) * w + (a0 - 1 + cc)) * 3 + e] * A[cc] * B[r]; up[(j * W4 + i) * 3 + e] = clamp(q, 0, 255); } }
    const bl = bilateral(bilateral(up, W4, H4, 7, 3.2, 12), W4, H4, 9, 5, 7), one = new Uint8Array(W4 * H4).fill(1), out = new Float32Array(W4 * H4 * 3);
    // his closed eyes, as the painter laid them but a little clearer, so that they read as lids and not as white slits: each lid takes the warm hue of his brow, a shade less
    // bright, and the line where the lid meets the cheek (already darker in the painting) is drawn a little deeper and finer
    for (const [cx, cy, rx] of EYES) for (let j = 0; j < H4; j++) for (let i = 0; i < W4; i++) { const u = x0 + (i + .5) / s, v = y0 + (j + .5) / s, dx = (u - cx) / rx, e = dx * dx + ((v - cy + 1) / 6) * ((v - cy + 1) / 6); if (e > 1.4) continue;
      const o = (j * W4 + i) * 3, p = [bl[o], bl[o + 1], bl[o + 2]], L = luma(p), k = smooth((1.4 - e) / .5), lid = k * smooth((L - 200) / 25) * smooth((cy + 2 - v) / 1.5), yl = cy + 2.2 - 2.6 * dx * dx, line = k * Math.exp(-((v - yl) / .75) * ((v - yl) / .75)) * clamp(1.15 - dx * dx);
      for (let e2 = 0; e2 < 3; e2++) bl[o + e2] = mix(p[e2], L * BROW[e2], lid * .85) * mix(1, .93, lid) * mix(1, [.74, .64, .56][e2], line * .8); } /* the line warm and dark, as a lash line is, fading out to the corners */
    for (let e = 0; e < 3; e++) { let ch = new Float32Array(W4 * H4); for (let o = 0; o < W4 * H4; o++) ch[o] = bl[o * 3 + e]; let b = ch; for (let p = 0; p < 3; p++) b = boxIn(W4, H4, b, one, 2); for (let o = 0; o < W4 * H4; o++) out[o * 3 + e] = clamp(ch[o] + FACESHARP * (ch[o] - b[o]), 0, 255); }
    return { x0, y0, s, w: W4, h: H4, c: out }; })();
  // The night and ground of the painting are taken out of his colours: what is dark and reached from outside his outline through dark (the background his painted outline
  // takes in at its edges, and the painter's soft edge next to it) gets the colours of his body just inside, carried out smoothly; and so does everything outside his outline,
  // so that wherever his own (sculpted) outline reaches a little beyond the painter's, it finds his skin there and not the night. Beside his hair it is a darker grey, as the
  // ends of hair are against the light. Done before anything is sharpened, so that no light rim rises along his outline
  { const bg = new Uint8Array(m), dist = new Float32Array(m).fill(1e9), q = [], dk = (o) => { const p = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]]; return luma(p) < 52 && p[0] - p[2] < 30; };
    const dm = new Float32Array(m); for (let o = 0; o < m; o++) dm[o] = dk(o) ? 1 : 0; const wide = box(dm, 4); /* below his armpits the wide dark between his arms and sides, and round his legs, is night too */
    const gap = new Uint8Array(m); for (let o = 0; o < m; o++) if (fig[o] < .5 || (o / w >= LOW - 10 && o / w < 615 && dm[o] && wide[o] > .9)) { bg[o] = 1; dist[o] = 0; gap[o] = fig[o] < .5 ? 0 : 1; q.push(o); } /* the dark folds of his cloth, lower down, are his */
    for (let k = 0; k < q.length; k++) { const o = q[k], x = o % w, y = (o / w) | 0; if (fig[o] >= .5 && dist[o] >= 18) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + a, yy = y + b; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const e = yy * w + xx; if (bg[e] || !dk(e) || (gap[o] && yy >= 625)) continue; bg[e] = 1; gap[e] = gap[o]; dist[e] = dist[o] + 1; q.push(e); } }
    let soft = Uint8Array.from(bg); for (let pass = 0; pass < 2; pass++) { const was = Uint8Array.from(soft); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x; if (was[o] || luma([c[o * 3], c[o * 3 + 1], c[o * 3 + 2]]) > 150) continue; if (was[o - 1] || was[o + 1] || was[o - w] || was[o + w]) soft[o] = 1; } } /* the painter's soft edge, half night: two pixels deep */
    const ok = new Uint8Array(m), one = new Uint8Array(m).fill(1); for (let o = 0; o < m; o++) ok[o] = soft[o] ? 0 : 1; const hz = box(hair, 6);
    for (const r of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89]) { const f = boxIn(w, h, Float32Array.from(ok), one, r), ch = [0, 1, 2].map((e) => { const a = new Float32Array(m); for (let o = 0; o < m; o++) a[o] = c[o * 3 + e]; return boxIn(w, h, a, ok, r); }), add = [];
      for (let o = 0; o < m; o++) if (!ok[o] && f[o] > 0) { for (let e = 0; e < 3; e++) c[o * 3 + e] = ch[e][o]; add.push(o); } for (const o of add) ok[o] = 1; }
    for (const r of [8, 5, 3, 2, 1, 1]) { const ch = [0, 1, 2].map((e) => { const a = new Float32Array(m); for (let o = 0; o < m; o++) a[o] = c[o * 3 + e]; return boxIn(w, h, a, one, r); }); for (let o = 0; o < m; o++) if (soft[o]) for (let e = 0; e < 3; e++) c[o * 3 + e] = ch[e][o]; } /* what was filled in is evened out from coarse to fine, so that it shows no squares, while what the painter painted stays as it is */
    for (let o = 0; o < m; o++) if (soft[o]) { const p = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]], grey = 1 - smooth((p[0] - p[2] - 8) / 22), k = 1 - .38 * grey * smooth((hz[o] - .08) / .2); for (let e = 0; e < 3; e++) c[o * 3 + e] *= k; } } /* only where it carries the grey of his hair */
  // the skin and hair of the rest of him evened out a little in the same way: the blotches of the small picture go, his ribs, veins and the painter's shading stay
  { const sm = bilateral(c, w, h, 2, 1.1, 9); for (let o = 0; o < m; o++) if (fig[o] > .3) for (let e = 0; e < 3; e++) c[o * 3 + e] = sm[o * 3 + e]; }
  // the tones of his skin, from its deepest shadow to its highest light: of his shins and knees, and of his forearms. His hands and the knees under the painted hands are laid in them
  const rampOf = (rects) => { const seen = []; for (const [x0, y0, x1, y1] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const o = y * w + x, q = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]]; if (fig[o] > .9 && hair[o] < .2 && q[0] - q[2] > 12 && luma(q) > 25) seen.push(q); }
    seen.sort((p, q) => luma(p) - luma(q)); const at = (t) => { const i = Math.floor(t * (seen.length - 1)), j = Math.max(0, i - 30), k = Math.min(seen.length, i + 30), out = [0, 0, 0]; for (let e = j; e < k; e++) for (let d = 0; d < 3; d++) out[d] += seen[e][d] / (k - j); return out; };
    return [[0, at(.02)], [.25, at(.2)], [.5, at(.5)], [.75, at(.8)], [1, at(.98)]]; };
  const handRamp = rampOf([[95, 660, 150, 725], [525, 660, 590, 725]]); /* the painter's hands: warmer and redder than his forearms */
  const legRamp = rampOf([[185, 684, 300, 732], [362, 690, 470, 734]]), armRamp = rampOf([[140, 560, 215, 650]]).map(([t, q], i) => [t, q.map((x, e) => mix(x, handRamp[i][1][e], .2))]), knees = shape([KNEES.L, KNEES.R], 4);
  const hb = box(hair, 2); for (let o = 0; o < m; o++) hair[o] = Math.max(hair[o], smooth((hb[o] - .3) / .3)) * (fig[o] > .5 ? 1 : 0);
  const lum = new Float32Array(m); for (let o = 0; o < m; o++) lum[o] = (c[o * 3] * .3 + c[o * 3 + 1] * .59 + c[o * 3 + 2] * .11) / 255; const lb = box(lum, 1), lw = box(lum, 3), hp = new Float32Array(m); for (let o = 0; o < m; o++) hp[o] = lum[o] - lw[o];
  for (let e = 0; e < 3; e++) { const ch = new Float32Array(m); for (let o = 0; o < m; o++) ch[o] = c[o * 3 + e]; const b = box(ch, 1); for (let o = 0; o < m; o++) if (fig[o] > 0) c[o * 3 + e] = clamp(ch[o] + .45 * (ch[o] - b[o]), 0, 255); }
  const dk = new Float32Array(m); for (let o = 0; o < m; o++) dk[o] = lb[o] < .15 ? 1 : 0; const dark = box(dk, 2);
  const warm = new Float32Array(m); for (let o = 0; o < m; o++) warm[o] = smooth((c[o * 3] - c[o * 3 + 2] - 10) / 15) * smooth((lum[o] - .25) / .1); /* his skin, warm and in the light, as against his locks and the dark behind them */
  const out = new Float32Array(m); { for (let o = 0; o < m; o++) out[o] = fig[o] >= .5 ? 0 : 1e6; const go = (o, e, d) => { if (out[e] + d < out[o]) out[o] = out[e] + d; };
    for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x; if (out[o]) { go(o, o - 1, 1); go(o, o - w, 1); go(o, o - w - 1, 1.41); go(o, o - w + 1, 1.41); } }
    for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x > 0; x--) { const o = y * w + x; if (out[o]) { go(o, o + 1, 1); go(o, o + w, 1); go(o, o + w + 1, 1.41); go(o, o + w - 1, 1.41); } } } /* how far each place lies outside his painted outline, in the painting's pixels */
  // his body as the painter coloured it: inside his outline, but not the night or ground that the outline takes in at its edges (dark and not warm), small dark specks within closed over;
  // and how far each place lies outside it, in the painting's pixels, so that the bake can give such places the colour from just inside him
  const outB = new Float32Array(m); { const bm = new Float32Array(m); for (let o = 0; o < m; o++) { const q = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]]; bm[o] = fig[o] >= .5 && !(luma(q) < 46 && q[0] - q[2] < 26) ? 1 : 0; } const bc = box(box(bm, 2), 1);
    for (let o = 0; o < m; o++) outB[o] = fig[o] >= .5 && (bc[o] > .45 || bm[o]) ? 0 : 1e6; const go = (o, e, d) => { if (outB[e] + d < outB[o]) outB[o] = outB[e] + d; };
    for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x; if (outB[o]) { go(o, o - 1, 1); go(o, o - w, 1); go(o, o - w - 1, 1.41); go(o, o - w + 1, 1.41); } }
    for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x > 0; x--) { const o = y * w + x; if (outB[o]) { go(o, o + 1, 1); go(o, o + w, 1); go(o, o + w + 1, 1.41); go(o, o + w - 1, 1.41); } } }
  return { w, h, c, fig, hair, hand, hp, trunk, dark, bowl, warm, out, outB, face, legRamp, armRamp, knees };
};
// a picture's value at (u, v), for maps of one number to a place
const boxIn = (W, H, a, ok, r) => { const t = new Float32Array(W * H), tc = new Float32Array(W * H), out = new Float32Array(W * H); for (let j = 0; j < H; j++) { let s = 0, c = 0; for (let i = -r; i < W + r; i++) { const p = i + r, q = i - r - 1; if (p < W && ok[p + j * W]) { s += a[p + j * W]; c++; } if (q >= 0 && ok[q + j * W]) { s -= a[q + j * W]; c--; } if (i >= 0 && i < W) { t[i + j * W] = s; tc[i + j * W] = c; } } }
  for (let i = 0; i < W; i++) { let s = 0, c = 0; for (let j = -r; j < H + r; j++) { const p = j + r, q = j - r - 1; if (p < H) { s += t[i + p * W]; c += tc[i + p * W]; } if (q >= 0) { s -= t[i + q * W]; c -= tc[i + q * W]; } if (j >= 0 && j < H) out[i + j * W] = c > 0 ? s / c : 0; } } return out; }; // the mean of a over the places marked in ok, within r
const pick = (Q, a, u, v) => { const x = clamp(u, 0, Q.w - 1.001), y = clamp(v, 0, Q.h - 1.001), i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, o = j * Q.w + i; return (a[o] * (1 - p) + a[o + 1] * p) * (1 - q) + (a[o + Q.w] * (1 - p) + a[o + Q.w + 1] * p) * q; };
// The sculpted figure is bent so that its parts lie where the painter put them (a thin-plate spline through places on both), cut to the painting's outline and filled out to it;
// the hair the painting shows is raised over him in its locks. Afterwards S.own marks what keeps its sculpted colour: his hands
const likeness = (S, F, Q) => {
  const { W, H, n, px } = S, k = S.F().s, fr = S.F(), L = F.L, A = PAINT.axis, gx = (i) => ((i + .5) / px - PW / 2 - fr.x) / k, gy = (j) => ((j + .5) / px - fr.y) / k, si = (x) => (x * k + PW / 2 + fr.x) * px - .5, sj = (y) => (y * k + fr.y) * px - .5;
  const pairs = [], pt = (u, v) => [(u - PAX) / PPD, CROWN - (v - PTOP) / PPD], hd = (q, s) => { const r = L[q]; return F.head([s * Math.abs(r[0]), r[1], r[2]]); };
  for (const [q, u, v, u2, v2] of [["eye", 313, 302, 350, 302], ["brow", 312, 292, 352, 292], ["corner", 324, 335, 346, 335], ["cheek", 307, 318, 358, 318], ["temple", 299, 285, 364, 285], ["jaw", 307, 346, 358, 346]]) { pairs.push([pt(u, v), hd(q, -1)], [pt(u2, v2), hd(q, 1)]); }
  for (const [q, u, v] of [["glab", 331, 295], ["nose", 333, 322], ["seam", 335, 335], ["chin", 335, 353], ["crown", 331, 253]]) pairs.push([pt(u, v), hd(q, 0)]);
  for (const [q, u, v] of [["upperarm01", 224, 440], ["lowerarm01", 195, 590], ["wrist", 143, 664], ["lowerleg01", 135, 722]]) pairs.push([pt(u, v), F.at(q + ".R")], [pt(2 * A - u, v), F.at(q + ".L")]);
  pairs.push([pt(262, 672), F.at("foot.L")], [pt(405, 668), F.at("foot.R")], [pt(332, 600), L.navel], [pt(332, 748), [0, -1.3]]);
  const sc = PPD / 55, map0 = tps(pairs.map((q) => [q[0][0] * sc, q[0][1] * sc]), pairs.map((q) => [q[1][0], q[1][1]]), .05), map = (x, y) => map0(x * sc, y * sc); // worked in the measure of 55 to a decimetre, for which its stiffness was chosen
  // the bending, worked out on a coarse grid
  const G = 8, gw = Math.ceil(W / G) + 1, gh = Math.ceil(H / G) + 1, mx = new Float32Array(gw * gh), my = new Float32Array(gw * gh);
  for (let b = 0; b < gh; b++) for (let a = 0; a < gw; a++) { const [x, y] = map(gx(a * G), gy(b * G)); mx[a + b * gw] = si(x); my[a + b * gw] = sj(y); }
  const Z0 = S.z, F0 = S.fig, U0 = S.uv[0], V0 = S.uv[1], arm0 = F.maps[4], z = new Float32Array(n).fill(-9), fig = new Float32Array(n), uv = [new Float32Array(n), new Float32Array(n)], own = new Uint8Array(n), ownW = new Float32Array(n), need = new Uint8Array(n), hair = new Float32Array(n), hpv = new Float32Array(n), lung = new Float32Array(n), armP = new Uint8Array(n);
  { const bent = new Uint8Array(n); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = i / G, b = j / G, a0 = Math.min(gw - 2, Math.floor(a)), b0 = Math.min(gh - 2, Math.floor(b)), fa = a - a0, fb = b - b0, g0 = a0 + b0 * gw, I = (mx[g0] * (1 - fa) + mx[g0 + 1] * fa) * (1 - fb) + (mx[g0 + gw] * (1 - fa) + mx[g0 + gw + 1] * fa) * fb, J = (my[g0] * (1 - fa) + my[g0 + 1] * fa) * (1 - fb) + (my[g0 + gw] * (1 - fa) + my[g0 + gw + 1] * fa) * fb, i0 = Math.floor(I), j0 = Math.floor(J), p = I - i0, q = J - j0; let sw = 0; for (const [di, dj, ww] of [[0, 0, (1 - p) * (1 - q)], [1, 0, p * (1 - q)], [0, 1, (1 - p) * q], [1, 1, p * q]]) { const ii = i0 + di, jj = j0 + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue; if (S.z[ii + jj * W] > -5) sw += ww; } if (sw >= .3) bent[i + j * W] = 1; } S.bent = bent; }
  const wl = F.at("wrist.L"), wr = F.at("wrist.R"), up = (w, e) => { const a = e[0] - w[0], b = e[1] - w[1], l = Math.hypot(a, b) || 1; return [a / l, b / l]; }, ul = up(wl, F.at("lowerarm01.L")), ur = up(wr, F.at("lowerarm01.R")); // from each wrist up the forearm
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, x = gx(i), y = gy(j), [u, v] = toPaint(x, y); if (u < 0 || v < 0 || u > Q.w - 1 || v > Q.h - 1) continue;
    const qf = pick(Q, Q.fig, u, v), qh = pick(Q, Q.hand, u, v), low = v >= LOW, reach = 40 * smooth((v - LOW + 45) / 110); if (qf < .5 && qh < .5 && pick(Q, Q.out, u, v) > reach) continue; /* below his armpits his outline is his own (the bent figure's), not the painting's; above them it gives way to the painting's gradually, so that no step shows */
    const a = i / G, b = j / G, a0 = Math.min(gw - 2, Math.floor(a)), b0 = Math.min(gh - 2, Math.floor(b)), fa = a - a0, fb = b - b0, g0 = a0 + b0 * gw, I = (mx[g0] * (1 - fa) + mx[g0 + 1] * fa) * (1 - fb) + (mx[g0 + gw] * (1 - fa) + mx[g0 + gw + 1] * fa) * fb, J = (my[g0] * (1 - fa) + my[g0 + 1] * fa) * (1 - fb) + (my[g0 + gw] * (1 - fa) + my[g0 + gw + 1] * fa) * fb;
    const i0 = Math.floor(I), j0 = Math.floor(J), p = I - i0, q = J - j0; let sz = 0, sw = 0, su = 0, sv = 0, best = -1, bw = -1;
    for (const [di, dj, ww] of [[0, 0, (1 - p) * (1 - q)], [1, 0, p * (1 - q)], [0, 1, (1 - p) * q], [1, 1, p * q]]) { const ii = i0 + di, jj = j0 + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue; const e = ii + jj * W; if (Z0[e] < -5) continue; sz += Z0[e] * ww; su += U0[e] * ww; sv += V0[e] * ww; sw += ww; if (ww > bw) { bw = ww; best = e; } }
    if (qh >= .5 || low) { if (sw < .3) continue; } else if (sw < .3) { need[o] = 1; continue; }
    z[o] = sz / sw; uv[0][o] = su / sw; uv[1][o] = sv / sw; fig[o] = F0[best]; armP[o] = arm0[best] > .5 ? 1 : 0;
    if (qh >= .5 && arm0[best] > .5 && F0[best] === SKIN) { const sx = (I + .5) / px - PW / 2, sy = (J + .5) / px, fx = (sx - fr.x) / k, fy = (sy - fr.y) / k; const dl = Math.hypot(fx - wl[0], fy - wl[1]), dr = Math.hypot(fx - wr[0], fy - wr[1]), dw2 = Math.min(dl, dr), t = dl < dr ? (fx - wl[0]) * ul[0] + (fy - wl[1]) * ul[1] : (fx - wr[0]) * ur[0] + (fy - wr[1]) * ur[1]; if (dw2 < 2.4) { own[o] = 1; ownW[o] = smooth((2.4 - dw2) / .8) * smooth((.5 - t) / .55); } } /* the hand is all his own; up the forearm it gives way to the painting, so that no cuff shows at the wrist */
    if (qh < .5) { hair[o] = pick(Q, Q.hair, u, v); hpv[o] = pick(Q, Q.hp, u, v); } lung[o] = pick(Q, Q.trunk, u, v); }
  // filled out to his painted outline. Where the bent figure does not reach (mostly the dark hair that hangs behind his arms), a smooth surface is carried in from the heights round about
  // (a membrane, worked out on a coarse grid), set back the further it lies from them; next to them it carries on from the nearest
  for (let o = 0; o < n; o++) if (isNaN(z[o])) { z[o] = -9; need[o] = 1; }
  { const ok = new Uint8Array(n); for (let o = 0; o < n; o++) ok[o] = own[o] && z[o] > -5 ? 1 : 0; const zb = boxIn(W, H, z, ok, Math.round(px * .04)); for (let o = 0; o < n; o++) if (ok[o]) z[o] = zb[o] + (z[o] - zb[o]) * (1 - .45 * ownW[o]); } /* his hands are carved a little shallower than they stand, as in any relief: every finger keeps its form, but the steps from one to the next are smaller, so that seen from aside no finger stands on a wall */ /* a place the bent figure gives no height for is filled like any other */
  const drop = .25 / px; for (let o = 0; o < n; o++) if (need[o]) z[o] = -9;
  const dist = new Float32Array(n).fill(1e6); for (let o = 0; o < n; o++) if (z[o] > -5) dist[o] = 0;
  const pass = (o, e, d) => { const v = z[e] - drop * d; if (v > z[o]) z[o] = v; if (dist[e] + d < dist[o]) dist[o] = dist[e] + d; };
  for (let r = 0; r < 2; r++) { for (let j = 1; j < H; j++) for (let i = 1; i < W - 1; i++) { const o = i + j * W; if (need[o]) { pass(o, o - 1, 1); pass(o, o - W, 1); pass(o, o - W - 1, 1.41); pass(o, o - W + 1, 1.41); } }
    for (let j = H - 2; j >= 0; j--) for (let i = W - 2; i > 0; i--) { const o = i + j * W; if (need[o]) { pass(o, o + 1, 1); pass(o, o + W, 1); pass(o, o + W + 1, 1.41); pass(o, o + W - 1, 1.41); } } }
  const D = 8, dw = Math.ceil(W / D), dh = Math.ceil(H / D), cz = new Float32Array(dw * dh), cn = new Float32Array(dw * dh), mem = new Float32Array(dw * dh), fixd = new Uint8Array(dw * dh);
  for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) { const o = i + j * W; if (z[o] < -5 || need[o]) continue; const e = Math.floor(i / D) + Math.floor(j / D) * dw; cz[e] += z[o]; cn[e]++; }
  { let s = 0, c = 0; for (let e = 0; e < dw * dh; e++) if (cn[e] > 2) { mem[e] = cz[e] / cn[e]; fixd[e] = 1; s += mem[e]; c++; } for (let e = 0; e < dw * dh; e++) if (!fixd[e]) mem[e] = s / c;
    for (let it = 0; it < 700; it++) for (let q = 1; q < dh - 1; q++) for (let p = 1; p < dw - 1; p++) { const e = p + q * dw; if (!fixd[e]) mem[e] = (mem[e - 1] + mem[e + 1] + mem[e - dw] + mem[e + dw]) / 4; } }
  const cell = (A2, i, j) => { const a = i / D - .5, b = j / D - .5, a0 = clamp(Math.floor(a), 0, dw - 2), b0 = clamp(Math.floor(b), 0, dh - 2), fa = clamp(a - a0, 0, 1), fb = clamp(b - b0, 0, 1), e = a0 + b0 * dw; return (A2[e] * (1 - fa) + A2[e + 1] * fa) * (1 - fb) + (A2[e + dw] * (1 - fa) + A2[e + dw + 1] * fa) * fb; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (!need[o] || z[o] < -5) continue; fig[o] = SKIN; const [u, v] = toPaint(gx(i), gy(j)); hair[o] = pick(Q, Q.hair, u, v); hpv[o] = pick(Q, Q.hp, u, v);
    const d = dist[o]; z[o] = mix(z[o], cell(mem, i, j) - k * .32 * smooth(d / 110), smooth(d / 36)); if (v > LOW - 70 && d > 70 * smooth((LOW - v) / 70)) z[o] = -9; } /* towards his armpits the hair behind his arms tapers away into his own outline. The hair round his head is filled whole, to the painting's outline: no holes are cut where it is dark, for they tore his outline */
  // how far every place lies inside his outline, so that hair and fill round off towards it instead of ending in a wall
  const inside = new Float32Array(n); for (let o = 0; o < n; o++) inside[o] = z[o] > -5 ? 1e6 : 0;
  { const go = (o, e, d) => { if (inside[e] + d < inside[o]) inside[o] = inside[e] + d; }; for (let j = 1; j < H; j++) for (let i = 1; i < W - 1; i++) { const o = i + j * W; if (inside[o]) { go(o, o - 1, 1); go(o, o - W, 1); go(o, o - W - 1, 1.41); go(o, o - W + 1, 1.41); } }
    for (let j = H - 2; j >= 0; j--) for (let i = W - 2; i > 0; i--) { const o = i + j * W; if (inside[o]) { go(o, o + 1, 1); go(o, o + W, 1); go(o, o + W + 1, 1.41); go(o, o + W - 1, 1.41); } } }
  // the hair lies over whatever is under it, over the hollows too (an envelope of him, wide and soft), but never far out from him; only a little of the painted locks' light and dark
  // stands out in it, and it thins out towards his outline. The skin takes a trace of the painter's light and dark as relief, so that the painted ribs and sinews have a little body
  const ez = new Float32Array(dw * dh), ec = new Float32Array(dw * dh);
  for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) { const o = i + j * W; if (z[o] < -5) continue; const e = Math.floor(i / D) + Math.floor(j / D) * dw; ez[e] += z[o]; ec[e]++; }
  const blur = (a, r) => { const t = new Float32Array(dw * dh); for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { let s = 0; for (let q = -r; q <= r; q++) s += a[clamp(i + q, 0, dw - 1) + j * dw]; t[i + j * dw] = s; } const out = new Float32Array(dw * dh); for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { let s = 0; for (let q = -r; q <= r; q++) s += t[i + clamp(j + q, 0, dh - 1) * dw]; out[i + j * dw] = s; } return out; };
  let bz = ez, bc = ec; for (let r = 0; r < 3; r++) { bz = blur(bz, 4); bc = blur(bc, 4); } const envm = new Float32Array(dw * dh); for (let e = 0; e < dw * dh; e++) envm[e] = bc[e] > 0 ? bz[e] / bc[e] : -9;
  const zs = Float32Array.from(z), hs = new Float32Array(n), ps = new Float32Array(n), hb = new Float32Array(n), hb2 = new Float32Array(n);
  { const sm = (src, dst, r) => { const t = new Float32Array(n); for (let j = 0; j < H; j++) { let s = 0, c = 0; for (let i = -r; i < W + r; i++) { const a = i + r, b = i - r - 1; if (a < W && zs[a + j * W] > -5) { s += src[a + j * W]; c++; } if (b >= 0 && zs[b + j * W] > -5) { s -= src[b + j * W]; c--; } if (i >= 0 && i < W) t[i + j * W] = c ? s / c : 0; } }
      for (let i = 0; i < W; i++) { let s = 0, c = 0; for (let j = -r; j < H + r; j++) { const a = j + r, b = j - r - 1; if (a < H && zs[i + a * W] > -5) { s += t[i + a * W]; c++; } if (b >= 0 && zs[i + b * W] > -5) { s -= t[i + b * W]; c--; } if (j >= 0 && j < H) dst[i + j * W] = c ? s / c : 0; } } };
    sm(hair, hs, 12); sm(hpv, ps, 6); sm(hair, hb2, 30); sm(hb2, hb, 30); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5 || own[o]) continue; const hh = smooth((hs[o] - .1) / .8), e = cell(envm, i, j), edge = smooth(inside[o] / 70), skin = z[o] + k * .028 * ps[o];
    const lift = clamp((e > -5 ? e : z[o]) - z[o], 0, k * .25) * smooth((hb[o] - .35) / .4), top = z[o] + (lift + k * (.045 + .04 * ps[o])) * (.35 + .65 * edge); z[o] = mix(skin, top, hh); if (hair[o] > .5) fig[o] = HAIR; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5 || own[o]) continue; const [u, v] = toPaint(gx(i), gy(j)); if (v < 495 || v > 662) continue; const b = pick(Q, Q.bowl, u, v); if (b > 0) z[o] -= k * .08 * b; } /* his belly sinks in under the ribs */
  // and last, the hair and the filled places are smoothed a little, so that no step of the painting's small pixels shows as a ridge
  { const zz = Float32Array.from(z), r = 4, wt = (o) => z[o] > -5 && !own[o] && (hs[o] > .2 || need[o]); for (let j = r; j < H - r; j++) for (let i = r; i < W - r; i++) { const o = i + j * W; if (!wt(o)) continue; let s = 0, c = 0; for (let q = -r; q <= r; q += 2) for (let p = -r; p <= r; p += 2) { const e = o + p + q * W; if (zz[e] > -5) { s += zz[e]; c++; } } z[o] = s / c; } }
  // last, his outline is smoothed: torn bits, notches and steps are rounded off (nothing finer than about half a centimetre of him is kept), so that every edge runs
  // in a clean line. Within a centimetre of his hands nothing is touched, so that every finger keeps its form
  { const r = Math.max(2, Math.round(px * .008)), one = new Uint8Array(n).fill(1), m = new Float32Array(n), ok = new Uint8Array(n); for (let o = 0; o < n; o++) { m[o] = z[o] > -5 ? 1 : 0; ok[o] = m[o]; }
    let g = m; for (let p = 0; p < 3; p++) g = boxIn(W, H, g, one, r); const near = boxIn(W, H, Float32Array.from(own), one, Math.round(px * .012)), zf = boxIn(W, H, z, ok, r * 3), R = r * 3;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (near[o] > 0) continue; const want = g[o] >= .5;
      if (!want && z[o] > -5) z[o] = -9;
      else if (want && z[o] < -5) { let best = -1, bd = 1e9; for (let q = -R; q <= R; q += 1) for (let p = -R; p <= R; p += 1) { const x = i + p, y = j + q; if (x < 0 || y < 0 || x >= W || y >= H) continue; const e = x + y * W; if (!ok[e]) continue; const dd = p * p + q * q; if (dd < bd) { bd = dd; best = e; } }
        if (best < 0) continue; z[o] = zf[o]; fig[o] = fig[best]; hs[o] = hs[best]; const [u, v] = toPaint(gx(i), gy(j)); lung[o] = pick(Q, Q.trunk, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01)); } } }
  S.z = z; S.fig = fig; S.uv = uv; S.own = own; S.ownW = ownW; S.lung = lung; S.need = need; S.hairK = hs; S.armP = armP; return pairs;
};
// for judging only: the painting at every place of him (dimmed outside its outline), his outline in red, the bent figure's own outline in green, the places filled out to the painting in blue
// Over his lap the painting shows his cloth and hands, where the sculpted figure under it has its crossed legs and feet: the steps between them, which the painting does not
// have, would catch the light as thin pale lines across the cloth. So below his waist his height is smoothed into one gentle form, away from his hands
const flatLap = (S) => { const { W, H, n, px, z, own } = S, k = S.F().s, fr = S.F(), ok = new Uint8Array(n), near = new Float32Array(n), one = new Uint8Array(n).fill(1); for (let o = 0; o < n; o++) { ok[o] = z[o] > -5 ? 1 : 0; near[o] = own[o] ? 1 : 0; }
  const r = Math.round(px * .025), zb = boxIn(W, H, boxIn(W, H, boxIn(W, H, z, ok, r), ok, r), ok, r), hn = boxIn(W, H, near, one, Math.round(px * .02));
  for (let j = 0; j < H; j++) { const w0 = smooth((toPaint(0, ((j + .5) / px - fr.y) / k)[1] - 575) / 25); if (w0 <= 0) continue; for (let i = 0; i < W; i++) { const o = i + j * W; if (ok[o]) z[o] = mix(z[o], zb[o], w0 * (1 - smooth(hn[o] * 4))); } } };
const overlay = (S, Q) => { const { W, H, n, px, z } = S, k = S.F().s, fr = S.F(), a = new Uint8ClampedArray(n * 4), B = S.bent;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, q = ((H - 1 - j) * W + i) * 4, x = ((i + .5) / px - PW / 2 - fr.x) / k, y = ((j + .5) / px - fr.y) / k, [u, v] = toPaint(x, y); let c = [20, 20, 20];
    if (u >= 1 && v >= 1 && u < Q.w - 2 && v < Q.h - 2) { const o2 = Math.round(v) * Q.w + Math.round(u); c = [Q.c[o2 * 3], Q.c[o2 * 3 + 1], Q.c[o2 * 3 + 2]]; if (Q.fig[o2] < .5) c = c.map((t) => t * .45); }
    const m = z[o] > -5, i1 = Math.min(W - 1, i + 1), j1 = Math.min(H - 1, j + 1), e = (z[i1 + j * W] > -5) !== m || (z[i + j1 * W] > -5) !== m, b = B[o], eb = B[i1 + j * W] !== b || B[i + j1 * W] !== b;
    if (S.need[o] && m) c = [c[0] * .6, c[1] * .6, c[2] * .6 + 100]; if (!m) c = c.map((t) => t * .6); if (S.own[o] && m) { const w = S.ownW[o]; c = [mix(c[0], 255, w), mix(c[1], 0, w), mix(c[2], 255, w)]; }
    if (eb) c = [0, 255, 0]; if (e) c = [255, 0, 0]; a[q] = c[0]; a[q + 1] = c[1]; a[q + 2] = c[2]; a[q + 3] = 255; }
  return { a, w: W, h: H }; };
// The hair on his crown, combed back from a high brow in locks that wave a little, where the painting has a bald crown under its beam of light. Worked at full size, strand by
// strand (in the painting's measure x, y), so that it reads as hair and not as a grey cap: each lock its own grey, darker between the locks, lighter where the dome of his head
// meets the light, and at his brow each lock begins at its own place. Gives the colour (sRGB) and how much of it there is, or null
const crown = (x, y) => { const dx = x - 331; if (Math.abs(dx) > 47 || y > 300 || y < 234) return null;
  const line = 266 + .0125 * dx * dx + 2.2 * noise(x * .45, 3, 1) + 1.6 * noise(x * 1.7, 5, 2), K = smooth((line - y + 1.5) / 3) * smooth((45 - Math.abs(dx)) / 6); if (K <= 0) return null;
  const th = Math.atan2(dx, 300 - y), rr = Math.hypot(dx, 300 - y), wv = .05 * Math.sin(rr * .34 + 1.7 * noise(th * 4, 2, 9)) * smooth((rr - 30) / 6), a = (th + wv) * 6.5 + .3 * noise(rr * .06, th * 3, 4), li = Math.floor(a), f = a - li, h1 = hash(li, 3), h2 = hash(li, 11);
  const prof = Math.pow(Math.sin(Math.PI * f), .5), strands = .5 + .5 * Math.sin((th + wv) * 140 + 2.5 * noise(rr * .2, th * 9, 6)), fine = .5 + .5 * noise(th * 110, rr * .12, 8);
  const dome = 1 - .4 * smooth((Math.abs(dx) - 20) / 24) - .25 * smooth((rr - 47) / 6), sheen = .16 * smooth((rr - 37) / 5) * smooth((50 - rr) / 5) * prof;
  const lit = clamp((.4 + .45 * h1) * (.25 + .75 * prof) * (.78 + .15 * strands + .1 * fine) * dome + sheen), root = smooth((line - y) / (1.2 + 3.5 * h2));
  return [[mix(48, 222, lit), mix(50, 224, lit), mix(54, 228, lit)], K * root]; };
// His colours, from the painting. His sculpted hands, and his knees where the painter's hands lay on them, are laid in the painting's own tones of his skin (from its deepest
// shadow to its highest light) by the light on their sculpted form, so that they sit with the rest of him and nothing looks pasted on. Last, at his outline no colour of the
// painting's night or ground is left: there nothing is much darker than his skin or hair just inside, nor of another hue
const colourLike = async (S, Q) => {
  const { W, H, n, px, z, uv, own } = S, k = S.F().s, fr = S.F(), C = new Float32Array(n * 3), T1 = await photo("anatomy/skins/old_darkskinned_male_diffuse.png"), armP = S.armP, lum = (c) => c[0] * .3 + c[1] * .59 + c[2] * .11;
  const gx = (i) => ((i + .5) / px - PW / 2 - fr.x) / k, gy = (j) => ((j + .5) / px - fr.y) / k, at2 = (A2, u, v) => pick(Q, A2, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01));
  const tex = (u, v) => { const x = u * T1.w - .5, y = (1 - v) * T1.h - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, at = (p, q, e) => T1.d[(clamp(q, 0, T1.h - 1) * T1.w + clamp(p, 0, T1.w - 1)) * 4 + e]; return [0, 1, 2].map((e) => lin((at(i, j, e) * (1 - a) + at(i + 1, j, e) * a) * (1 - b) + (at(i, j + 1, e) * (1 - a) + at(i + 1, j + 1, e) * a) * b)); };
  const wt = (t) => [((-.5 * t + 1) * t - .5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + .5) * t, (.5 * t - .5) * t * t];
  const cub0 = (u, v) => { const x = clamp(u, 1, Q.w - 3), y = clamp(v, 1, Q.h - 3), i = Math.floor(x), j = Math.floor(y), a = wt(x - i), b = wt(y - j), out = [0, 0, 0];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const w = a[c] * b[r], o = ((j - 1 + r) * Q.w + (i - 1 + c)) * 3; for (let e = 0; e < 3; e++) out[e] += Q.c[o + e] * w; } return out; };
  const FQ = Q.face, fx1 = FQ.x0 + FQ.w / FQ.s, fy1 = FQ.y0 + FQ.h / FQ.s;
  const fpix = (u, v) => { const x = clamp((u - FQ.x0) * FQ.s - .5, 0, FQ.w - 1.001), y = clamp((v - FQ.y0) * FQ.s - .5, 0, FQ.h - 1.001), i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, at = (a, b, e) => FQ.c[(b * FQ.w + a) * 3 + e]; return [0, 1, 2].map((e) => (at(i, j, e) * (1 - p) + at(i + 1, j, e) * p) * (1 - q) + (at(i, j + 1, e) * (1 - p) + at(i + 1, j + 1, e) * p) * q); };
  const cub = (u, v) => { let q = cub0(u, v); const f = smooth((u - FQ.x0 - 2) / 6) * smooth((fx1 - 2 - u) / 6) * smooth((v - FQ.y0 - 2) / 6) * smooth((fy1 - 2 - v) / 6); if (f > 0) { const p = fpix(u, v); q = q.map((x, e) => mix(x, p[e], f)); } const cr = crown(u, v); if (cr) q = q.map((x, e) => mix(x, cr[0][e], cr[1])); return q.map((x) => lin(clamp(x, 0, 255))); };
  const rampL = (R) => R.map(([t, q]) => [t, q.map(lin)]), toneOf = (R, t) => { let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++; const [a, p] = R[i], [b, q] = R[i + 1], s = clamp((t - a) / (b - a)); return p.map((x, e) => mix(x, q[e], s)); };
  const ARM = rampL(Q.armRamp), LEG = rampL(Q.legRamp), Lt = norm3([-.1, .5, .86]), Lk = norm3([-.2, .8, .56]), ownW = S.ownW;
  let tl = 0, tn = 0; for (let o = 0; o < n; o += 13) if (own[o]) { const t = tex(uv[0][o], uv[1][o]); tl += lum(t); tn++; } tl = tl / Math.max(1, tn) || .1;
  const okA = new Uint8Array(n); for (let o = 0; o < n; o++) okA[o] = z[o] > -5 ? 1 : 0; const one = new Uint8Array(n).fill(1), zN = boxIn(W, H, z, okA, Math.round(px * .012)), cover = boxIn(W, H, okA, one, Math.round(px * .008)), zS = boxIn(W, H, boxIn(W, H, z, okA, 6), okA, 6), zF = boxIn(W, H, boxIn(W, H, z, okA, Math.round(px * .014)), okA, Math.round(px * .014)); /* the height round about, how much of the place round about is him, and his height smoothed, for the broad form of his knees */
  const kneeS = new Float32Array(n * 3), kneeW = new Float32Array(n), handS = new Float32Array(n * 3);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5) continue; const x = gx(i), y = gy(j), [u, v] = toPaint(x, y); let c;
    if (own[o]) { const t = tex(uv[0][o], uv[1][o]), l = lum(t) / tl, at = (e) => z[e] < -5 ? zS[o] : zS[e], dx = (at(o + 1) - at(o - 1)) * px / 2, dy = (at(o + W) - at(o - W)) * px / 2, nn = norm3([-dx, -dy, 1]), sh = Math.max(0, dot3(nn, Lt)), cav = Math.max(0, zN[o] - zS[o]) * px, form = (zS[o] - zF[o]) / k, round = smooth((cover[o] - .35) / .55);
      c = toneOf(ARM, clamp(HANDT[0] + HANDT[1] * (sh - .8) + HANDT[2] * form - HANDT[3] * cav - .08 * (1 - round) + .06 * (clamp(l, .75, 1.25) - 1), .3, 1)); /* lit where it faces the light, lighter where it stands out (the mounds of the palm, the fingers), darker in its hollows and creases and where it turns away at its edges; the grain of the photographed skin over it */ handS.set(c, o * 3); c = ownW[o] < 1 ? cub(u, v) : c; }
    else { c = cub(u, v); const kw = armP[o] ? 0 : at2(Q.knees, u, v); if (kw > .001) { const as = (e) => z[e] < -5 ? zS[o] : zS[e], dx = (as(o + 1) - as(o - 1)) * px / 2, dy = (as(o + W) - as(o - W)) * px / 2, nn = norm3([-dx, -dy, 1]), sh = (.15 + .95 * Math.max(0, dot3(nn, Lk))) * clamp(1 - Math.max(0, zN[o] - z[o]) * px * .04, .6, 1);
        const g = S.fig[o] === SKIN ? Math.pow(lum(tex(uv[0][o], uv[1][o])) / tl, .3) : 1; kneeS.set(toneOf(LEG, clamp((sh * g - KNEET[0]) / KNEET[1] + .05 * fbm(x * 4, y * 4, 7, 3))), o * 3); kneeW[o] = kw; } }
    C[o * 3] = c[0]; C[o * 3 + 1] = c[1]; C[o * 3 + 2] = c[2]; }
  { const a = [0, 0, 0], b = [0, 0, 0]; for (let o = 0; o < n; o++) if (own[o] && ownW[o] > .1 && ownW[o] < .9 && z[o] > -5) for (let e = 0; e < 3; e++) { a[e] += C[o * 3 + e]; b[e] += handS[o * 3 + e]; } const r0 = a.map((x, e) => b[e] > 0 ? x / b[e] : 1), l0 = lum(r0), r = r0.map((x) => clamp(x / l0, .8, 1.25)); /* his hands in the very hue of his forearms where they meet; their light stays as the tones give it, for there the forearm also carries its outline and veins */
    for (let o = 0; o < n; o++) if (own[o] && z[o] > -5) for (let e = 0; e < 3; e++) C[o * 3 + e] = mix(C[o * 3 + e], handS[o * 3 + e] * r[e], ownW[o]); S.handTone = r; }
  { let a = 0, b = 0; for (let o = 0; o < n; o++) if (kneeW[o] > .05 && kneeW[o] < .5) { a += lum([C[o * 3], C[o * 3 + 1], C[o * 3 + 2]]); b += lum([kneeS[o * 3], kneeS[o * 3 + 1], kneeS[o * 3 + 2]]); } const r = b > 0 ? clamp(a / b, .75, 1.3) : 1; /* as light as the painting round about */
    for (let o = 0; o < n; o++) if (kneeW[o] > 0) for (let e = 0; e < 3; e++) C[o * 3 + e] = mix(C[o * 3 + e], kneeS[o * 3 + e] * r, kneeW[o]); }
  return C;
};
// ---- Round 30: a living man ----
// His colours as they are in themselves (an albedo), so that the light of the cave, and not the painter's, gives him his light and shade (shrine3d.js lights him).
// The painting gives his likeness: the fine marks of his face (lids, brows, lines, lips) nearly as painted, the forms of his face and body at a lower strength, his hue,
// and the run of his locks. Its light, its orange and its brushwork are taken out. The photographed skin (MakeHuman, CC0) gives the grain of his body and hands, but not
// of his face, which stays the painting's; his hair is drawn strand by strand along the run of the painted locks (a line integral convolution of fine noise), and loose
// strands break its outline. For the shader it also leaves where his skin is oily (S.gloss: where the painter laid his highlights), where it is thin enough for light to
// come through (S.thin), the run of every hair (S.fx, S.fy) and how much of a place is covered, which is less than all only for the loose strands and the ends of his hair (S.cover)
const TONE = [.25, .185, .14], HAIRW = [.175, .168, .155], ASH = [.19, .182, .165]; // linear: his skin in itself, the sun-darkened brown of an old sadhu; his grey-white hair; his ash-grey cloth
const chamfer = (d, W, H) => { const go = (o, e, s) => { if (d[e] + s < d[o]) d[o] = d[e] + s; }; // the distance to the nearest place that is 0, in place
  for (let j = 1; j < H; j++) for (let i = 1; i < W - 1; i++) { const o = i + j * W; if (d[o]) { go(o, o - 1, 1); go(o, o - W, 1); go(o, o - W - 1, 1.41); go(o, o - W + 1, 1.41); } }
  for (let j = H - 2; j >= 0; j--) for (let i = W - 2; i > 0; i--) { const o = i + j * W; if (d[o]) { go(o, o + 1, 1); go(o, o + W, 1); go(o, o + W + 1, 1.41); go(o, o + W - 1, 1.41); } } return d; };
// a picture's luminance at three scales (its fine marks, its forms, its light), its hue, and the run of its strokes (as cos 2a, sin 2a, and how clear it is). R: its pixels to one of the painting's
const study = (w, h, c, R) => {
  const m = w * h, one = new Uint8Array(m).fill(1), L = new Float32Array(m), hu = [0, 1, 2].map(() => new Float32Array(m)), r = (v) => Math.max(1, Math.round(v * R)), blur = (a, q) => boxIn(w, h, boxIn(w, h, a, one, q), one, q);
  for (let o = 0; o < m; o++) { const p = [lin(c[o * 3]), lin(c[o * 3 + 1]), lin(c[o * 3 + 2])], l = .3 * p[0] + .59 * p[1] + .11 * p[2] + 3e-4; L[o] = l; for (let e = 0; e < 3; e++) hu[e][o] = p[e] / l; }
  const L1 = blur(L, r(1)), L2 = blur(L, r(3)), L3 = blur(L, r(8)), hue = hu.map((a) => blur(a, r(4))), xx = new Float32Array(m), xy = new Float32Array(m), yy = new Float32Array(m);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x, k = 1 / (L2[o] + .01), gx = (L1[o + 1] - L1[o - 1]) * k, gy = (L1[o + w] - L1[o - w]) * k; xx[o] = gx * gx; xy[o] = gx * gy; yy[o] = gy * gy; }
  const sx = blur(xx, r(2.5)), sy = blur(yy, r(2.5)), sxy = blur(xy, r(2.5)), dc = new Float32Array(m), ds = new Float32Array(m), coh = new Float32Array(m);
  for (let o = 0; o < m; o++) { const a = sx[o] - sy[o], b = 2 * sxy[o], l = Math.hypot(a, b) + 1e-12; coh[o] = l / (sx[o] + sy[o] + 1e-12); dc[o] = -a / l; ds[o] = -b / l; } // a stroke runs across the way its light changes
  return { L, L1, L2, L3, hue, dc, ds, coh };
};
const colourReal = async (S, Q) => {
  const { W, H, n, px, z, uv, own, ownW, armP } = S, fig = S.fig, k = S.F().s, fr = S.F(), C = new Float32Array(n * 3), lum = (c) => c[0] * .3 + c[1] * .59 + c[2] * .11;
  const SP = study(Q.w, Q.h, Q.c, 1), FQ = Q.face, SF = study(FQ.w, FQ.h, FQ.c, FQ.s), QF = { w: FQ.w, h: FQ.h }, fx1 = FQ.x0 + FQ.w / FQ.s, fy1 = FQ.y0 + FQ.h / FQ.s;
  const faceW = (u, v) => smooth((u - FQ.x0 - 2) / 6) * smooth((fx1 - 2 - u) / 6) * smooth((v - FQ.y0 - 2) / 6) * smooth((fy1 - 2 - v) / 6);
  const at = (a, b, u, v, f) => { const p = pick(Q, a, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01)); return f > 0 ? mix(p, pick(QF, b, clamp((u - FQ.x0) * FQ.s - .5, 0, FQ.w - 1.01), clamp((v - FQ.y0) * FQ.s - .5, 0, FQ.h - 1.01)), f) : p; };
  const place = (i, j) => { const x = ((i + .5) / px - PW / 2 - fr.x) / k, y = ((j + .5) / px - fr.y) / k, [u, v] = toPaint(x, y); return [x, y, u, v, faceW(u, v)]; };
  // the mean hue of his painted skin, against which its own shifts of hue are measured
  const mh = [0, 0, 0]; { let m = 0; for (let o = 0; o < Q.w * Q.h; o++) if (Q.fig[o] > .9 && Q.hair[o] < .2 && Q.hand[o] < .5 && SP.L[o] > .02) { for (let e = 0; e < 3; e++) mh[e] += SP.hue[e][o]; m++; } for (let e = 0; e < 3; e++) mh[e] /= Math.max(1, m); }
  // the photographed skin's grain: each place against the mean of the skin round it (pores, creases, veins, marks and nails, but not its light)
  const T1 = await photo("anatomy/skins/old_darkskinned_male_diffuse.png"), TQ = { w: T1.w, h: T1.h }, TL = new Float32Array(T1.w * T1.h); for (let o = 0; o < TL.length; o++) TL[o] = lin(T1.d[o * 4]) * .3 + lin(T1.d[o * 4 + 1]) * .59 + lin(T1.d[o * 4 + 2]) * .11 + 1e-4;
  const one = new Uint8Array(TL.length).fill(1), TB = boxIn(T1.w, T1.h, boxIn(T1.w, T1.h, TL, one, 12), one, 12), grain = (u, v) => { const x = clamp(u * T1.w - .5, 0, T1.w - 1.01), y = clamp((1 - v) * T1.h - .5, 0, T1.h - 1.01); return pick(TQ, TL, x, y) / pick(TQ, TB, x, y); };
  const din = new Float32Array(n); for (let o = 0; o < n; o++) din[o] = z[o] > -5 ? 1e6 : 0; chamfer(din, W, H); // how far inside his outline
  // his hair: the painted locks, and the dark between them (which is the shade between locks, not skin)
  const reg = (() => { const m = Q.w * Q.h, one = new Uint8Array(m).fill(1), hm = new Float32Array(m); for (let o = 0; o < m; o++) hm[o] = Q.hair[o] > .45 && SP.hue[0][o] < 1.35 * SP.hue[2][o] ? 1 : 0; /* grey, not the pale cream of a lit shoulder */ const d = boxIn(Q.w, Q.h, hm, one, 6); for (let o = 0; o < m; o++) d[o] = d[o] > .04 ? 1 : 0; const e = boxIn(Q.w, Q.h, d, one, 6), out = new Float32Array(m); for (let o = 0; o < m; o++) out[o] = Math.max(hm[o], e[o] > .9 && SP.L1[o] < .1 ? 1 : 0); return out; })();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5 || fig[o] !== SKIN || own[o]) continue; const [, , u, v] = place(i, j); if (pick(Q, reg, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01)) > .5) fig[o] = HAIR; } S.regP = reg;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5 || fig[o] !== HAIR) continue; const y = ((j + .5) / px - fr.y) / k; if (y < 1.8) { fig[o] = CLOTH; continue; } const [, , u, v] = place(i, j), cu = clamp(u, 0, Q.w - 1.01), cv = clamp(v, 0, Q.h - 1.01); const p = (Math.round(cv) * Q.w + Math.round(cu)) * 3; if ((pick(Q, Q.fig, cu, cv) < .5 && y < 5.2) || (y < 5.6 && lin(Q.c[p]) > 1.3 * lin(Q.c[p + 2]))) fig[o] = SKIN; } /* and where the painting is warm skin below his chin */ /* his lap: cloth, not locks; and on his shoulders, where the painting has no hair, skin */
  const Lh = (() => { let a = 0, m = 0; for (let o = 0; o < Q.w * Q.h; o++) if (Q.hair[o] > .6) { a += SP.L1[o]; m++; } return a / Math.max(1, m); })(); /* the mean light of his painted hair */
  { const hm = new Float32Array(n), all = new Uint8Array(n); for (let o = 0; o < n; o++) { hm[o] = fig[o] === HAIR ? 1 : 0; all[o] = z[o] > -5 ? 1 : 0; } const r = Math.max(4, Math.round(12 * W / 2560)), d = boxIn(W, H, hm, all, r);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (fig[o] === SKIN && !own[o] && d[o] > .68 && ((j + .5) / px - fr.y) / k > 1.8) fig[o] = HAIR; } } /* a little skin wholly among his locks is the dark between them */
  { const r = Math.max(8, Math.round(40 * W / 2560)), all = new Uint8Array(n), hm = new Float32Array(n), cm = new Float32Array(n); for (let o = 0; o < n; o++) { all[o] = z[o] > -5 ? 1 : 0; hm[o] = fig[o] === HAIR ? 1 : 0; cm[o] = fig[o] === CLOTH ? 1 : 0; } const dh = boxIn(W, H, hm, all, r), dc = boxIn(W, H, cm, all, Math.round(r * 1.6));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5 || own[o]) continue; const x = ((i + .5) / px - PW / 2 - fr.x) / k, y = ((j + .5) / px - fr.y) / k;
      if (fig[o] === HAIR && y < 5.4 && Math.abs(x) > .6 && dh[o] < .4) fig[o] = SKIN; /* stray bits of painted lock on his chest: skin */
      else if (fig[o] === SKIN && y < 1.8 && Math.abs(x) < 2.4 && dc[o] > .42) fig[o] = CLOTH; } } /* patches of skin in the middle of his cloth: cloth */
  const hairy = new Uint8Array(n), lock = new Float32Array(n), gloss = new Float32Array(n), thin = new Float32Array(n);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5) continue; const [x, y, u, v, f] = place(i, j), m = fig[o]; let c;
    const L = at(SP.L, SF.L, u, v, f), L1 = at(SP.L1, SF.L1, u, v, f), L3 = at(SP.L3, SF.L3, u, v, f);
    if (m === HAIR) { hairy[o] = 1; lock[o] = clamp(L1 / L3, .4, 1.8); const t = mix(.8, clamp(Math.pow(L1 / Lh, .7), .3, 1.35) * Math.pow(clamp(L3 / Lh, .4, 1.6), -.3), smooth((pick(Q, Q.fig, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01)) - .3) / .5)); c = HAIRW.map((q) => q * t); } /* as light as the painted locks are, the dark between them too, without the painter's light over all */
    else if (m === CLOTH) { const weave = Math.sin(x * 700 + 2 * noise(x * 30, y * 30, 5)) * Math.sin(y * 700), old = fbm(x * 1.4, y * 1.7, 14, 4), dirt = smooth((noise(x * 3.1, y * 2.3, 17) + .1) / .5); c = ASH.map((q, e) => q * (.85 + .32 * old) * (1 + .06 * weave) * mix(1, [.82, .78, .72][e], .35 * dirt) * Math.pow(clamp(L1 / L3, .35, 1.5), .12)); } /* a little of the painted folds */
    else { const kw = armP[o] ? 0 : pick(Q, Q.knees, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01)), pk = (1 - kw) * (1 - (own[o] ? ownW[o] : 0)), feat = clamp(L / L1, .3, 1.9), form = clamp(L1 / L3, .4, 1.9);
      const sh = Math.pow(feat, mix(.55, 1, f) * pk) * Math.pow(form, mix(.15, .38, f) * pk), hq = [0, 1, 2].map((e) => mix(1, clamp(at(SP.hue[e], SF.hue[e], u, v, f) / mh[e], .8, 1.25), mix(.4, .65, f) * pk)), hl = lum(hq);
      const g = (uv[0][o] || uv[1][o]) && f < 1 ? Math.pow(clamp(grain(uv[0][o], uv[1][o]), .45, 1.9), (own[o] ? 1.1 : .85) * (1 - f)) : 1;
      const spot = 1 - .16 * smooth((noise(x * 17, y * 17, 41) - .42) / .1) * smooth((noise(x * 2.3, y * 2.3, 43) + .1) / .3); // the brown marks of age, here and there
      c = TONE.map((q, e) => q * hq[e] / hl * sh * g * spot);
      gloss[o] = clamp(.12 + .45 * smooth((form - 1.04) / .4) * pk + (own[o] ? .08 * ownW[o] : 0)); thin[o] = smooth((9 - din[o]) / 7) * (own[o] ? 1 : .5); }
    C[o * 3] = c[0]; C[o * 3 + 1] = c[1]; C[o * 3 + 2] = c[2]; }
  // the run of every hair: as the painter's strokes run where they are clear; else down and a little outwards, as long hair falls, and on his crown back from his brow
  const fx = new Float32Array(n), fy = new Float32Array(n), near = new Uint8Array(n); let hn = 0;
  { const dh = new Float32Array(n); for (let o = 0; o < n; o++) { dh[o] = hairy[o] ? 0 : 1e6; hn += hairy[o]; } chamfer(dh, W, H); for (let o = 0; o < n; o++) near[o] = dh[o] < 140 ? 1 : 0; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (!near[o]) continue; const [x, y, u, v, f] = place(i, j), c2 = at(SP.dc, SF.dc, u, v, f), s2 = at(SP.ds, SF.ds, u, v, f), ch = at(SP.coh, SF.coh, u, v, f), a = Math.atan2(-s2, c2) / 2;
    const top = smooth((y - 6.75) / .35) * smooth((1.05 - Math.abs(x)) / .2), rr = Math.hypot(x, y - 6.2) || 1, px0 = mix(.16 * Math.sign(x) * smooth((Math.abs(x) - .2) / .5), x / rr, top), py0 = mix(-1, (y - 6.2) / rr, top);
    let ax = Math.cos(a), ay = Math.sin(a); if (ax * px0 + ay * py0 < 0) { ax = -ax; ay = -ay; } const w = smooth((ch - .12) / .4), qx = mix(px0, ax, w), qy = mix(py0, ay, w), l = Math.hypot(qx, qy) || 1; fx[o] = qx / l; fy[o] = qy / l; }
  const nz = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cell = (i, j) => { const a = i / 5, b = j / 5, I = Math.floor(a), J = Math.floor(b), p = a - I, q = b - J; return mix(mix(nz(I + 7001, J), nz(I + 7002, J), p), mix(nz(I + 7001, J + 1), nz(I + 7002, J + 1), p), q); };
  const lic = (o, L, f) => { const I0 = o % W, J0 = (o / W) | 0; let s = f(I0, J0), c = 1; // the mean of f along the run of the hair through o, L steps either way, the nearer the more
    for (const sg of [1, -1]) { let x = I0 + .5, y = J0 + .5, dx = fx[o] * sg, dy = fy[o] * sg;
      for (let t = 1; t <= L; t++) { x += dx; y += dy; const I = x | 0, J = y | 0; if (I < 0 || J < 0 || I >= W || J >= H) break; const e = I + J * W; if (!hairy[e]) break; let ex = fx[e], ey = fy[e]; if (ex * dx + ey * dy < 0) { ex = -ex; ey = -ey; } dx = ex; dy = ey; const wt = 1 - t / (L + 1); s += f(I, J) * wt; c += wt; } }
    return s / c; };
  const list = new Int32Array(hn); { let q = 0; for (let o = 0; o < n; o++) if (hairy[o]) list[q++] = o; }
  const real = !S.hybrid, fine = new Float32Array(n), clump = new Float32Array(n); if (real) for (const o of list) { fine[o] = lic(o, 22, nz); clump[o] = lic(o, 40, cell); }
  const norm = (a) => { let s = 0, s2 = 0; for (const o of list) { s += a[o]; s2 += a[o] * a[o]; } const m = s / Math.max(1, list.length), sd = Math.sqrt(Math.max(1e-12, s2 / Math.max(1, list.length) - m * m)); for (const o of list) a[o] = clamp(.5 + .24 * (a[o] - m) / sd); };
  if (real) { norm(fine); norm(clump); }
  const cover = new Float32Array(n); for (let o = 0; o < n; o++) cover[o] = z[o] > -5 ? 1 : 0;
  if (real) for (const o of list) { const st = clamp(.7 * fine[o] + .3 * clump[o]), lk = lock[o], tone = (.7 + .55 * st) * (.75 + .5 * clump[o]);
    for (let e = 0; e < 3; e++) C[o * 3 + e] *= tone; z[o] += k * (.04 * (lk - 1) + .01 * (st - .5)); // each lock stands out from the dark between the locks, and every strand a little from the next
    if (din[o] < 8) cover[o] = clamp(smooth(din[o] / 8) + (fine[o] - .5) * 1.5 * (1 - smooth(din[o] / 8))); } // the ends of his hair thin out strand by strand, never in a cut edge
  // loose strands: out from just inside the edge of his hair, past it, with its run and a little outwards, each curling a little; past his outline they are all there is of him
  { const was = Uint8Array.from(z, (v) => v > -5 ? 1 : 0), edge = []; for (const o of list) if (din[o] > 1.5 && din[o] < 10 && ((o / W) | 0) / px - fr.y > 4.3 * k) edge.push(o); reseed(77); /* round his head, beard and shoulders */
    for (let q = 0; q < (edge.length && real ? 300 : 0); q++) { const o0 = edge[Math.floor(rnd() * edge.length)], I0 = o0 % W, J0 = (o0 / W) | 0;
      let ox = din[o0 - 1] - din[o0 + 1], oy = din[o0 - W] - din[o0 + W]; const ol = Math.hypot(ox, oy) || 1; ox /= ol; oy /= ol; // outwards
      let dx = fx[o0], dy = fy[o0]; if (dx * ox + dy * oy < 0) { dx = -dx; dy = -dy; } const out = rnd(.2, .65); dx = mix(dx, ox, out); dy = mix(dy, oy, out);
      const len = rnd(10, 75), op = rnd(.2, .5), curl = rnd(-.02, .02), z0 = z[o0], tone = rnd(.8, 1.25), ph = rnd(0, 6); let x = I0 + .5, y = J0 + .5, ang = Math.atan2(dy, dx);
      for (let t = 0; t < len; t += .5) { ang += curl * .5 + .01 * Math.sin(t * .09 + ph); x += Math.cos(ang) * .5; y += Math.sin(ang) * .5 - .04 * t / len; const I = Math.floor(x), J = Math.floor(y); if (I < 1 || J < 1 || I >= W - 1 || J >= H - 1) break;
        const e = I + J * W, a = op * (1 - t / len) * Math.min(1, t / 6); if (was[e]) { for (let c = 0; c < 3; c++) C[e * 3 + c] = mix(C[e * 3 + c], HAIRW[c] * tone, a * .45); continue; }
        if (z[e] < -5) { z[e] = z0 - k * .03 * t / len; fig[e] = HAIR; for (let c = 0; c < 3; c++) C[e * 3 + c] = HAIRW[c] * tone; } cover[e] = Math.max(cover[e], a); } } }
  { const ds = new Float32Array(n); for (let o = 0; o < n; o++) ds[o] = fig[o] === SKIN && z[o] > -5 ? 0 : 1e6; chamfer(ds, W, H); const from = []; for (const o of list) if (ds[o] < 3 && ((o / W) | 0) / px - fr.y > 4.6 * k) from.push(o); reseed(91);
    for (let q = 0; q < (from.length && real ? Math.round(900 * W / 2560) : 0); q++) { const o0 = from[Math.floor(rnd() * from.length)], I0 = o0 % W, J0 = (o0 / W) | 0; let ox = ds[o0 + 1] - ds[o0 - 1], oy = ds[o0 + W] - ds[o0 - W]; const ol = Math.hypot(ox, oy) || 1; ox /= -ol; oy /= -ol; // towards the skin
      let dx = fx[o0], dy = fy[o0]; if (dx * ox + dy * oy < 0) { dx = -dx; dy = -dy; } dx = mix(dx, ox, .35); dy = mix(dy, oy, .35); const len = rnd(6, 36) * W / 2560, op = rnd(.25, .65), tone = rnd(.6, 1.1), c0 = [C[o0 * 3], C[o0 * 3 + 1], C[o0 * 3 + 2]]; let x = I0 + .5, y = J0 + .5; const l0 = Math.hypot(dx, dy) || 1; dx /= l0; dy /= l0;
      for (let t = 0; t < len; t += .5) { x += dx * .5; y += dy * .5; const I = Math.floor(x), J = Math.floor(y); if (I < 1 || J < 1 || I >= W - 1 || J >= H - 1) break; const e = I + J * W; if (fig[e] !== SKIN || own[e]) continue; const a = op * (1 - t / len); for (let c = 0; c < 3; c++) C[e * 3 + c] = mix(C[e * 3 + c], c0[c] * tone, a); } } }
  S.cover = cover; S.gloss = gloss; S.thin = thin; S.fx = fx; S.fy = fy;
  return C;
};
// Round 30, second pass: his head (face, hair, beard, moustache) and the locks over his chest keep the painting's own colours and marks, coloured as in round 29 (colourLike), so that his face is
// the painting's; his body, arms, hands and cloth are coloured as a living man's (colourReal). S.paint says how much of each place is the painting's, softly across the border; shrine3d.js shows those places
// in the painting's colours, as round 29 did. HYBRID = false gives round 30's first pass (all of him coloured as a living man)
const HYBRID = true;
// Round 31 (the owner, about round 30's Swamy: "more realistic & intact ... Check the face & lower part of body, like beard, sitting posture ... He should be slightly
// levitating in air ... Where's the White glowing aura"): all of him in the painting's own colours again, as in round 29 (colourLike): his face, beard and locks, the
// striped cloth over his lap and the lock coiled on his shins, as painted. Below his head the fine grain of a photographed skin (MakeHuman, CC0) lies over the painted
// skin, lightly (GRAIN), so that close to he reads as skin and not as paint; his colours and the painter's light and shade stay. S.paint is 1 everywhere: shrine3d.js shows
// all of him in the painting's colours. PAINTED = false gives round 30 (HYBRID)
const PAINTED = true, GRAIN = .5;
const colourPainted = async (S, Q) => {
  const C = await colourLike(S, Q), { W, H, n, px, z, uv, fig } = S, k = S.F().s, fr = S.F();
  const T1 = await photo("anatomy/skins/old_darkskinned_male_diffuse.png"), TQ = { w: T1.w, h: T1.h }, TL = new Float32Array(T1.w * T1.h);
  for (let o = 0; o < TL.length; o++) TL[o] = lin(T1.d[o * 4]) * .3 + lin(T1.d[o * 4 + 1]) * .59 + lin(T1.d[o * 4 + 2]) * .11 + 1e-4;
  const one = new Uint8Array(TL.length).fill(1), TB = boxIn(T1.w, T1.h, boxIn(T1.w, T1.h, TL, one, 12), one, 12);
  const grain = (u, v) => { const x = clamp(u * T1.w - .5, 0, T1.w - 1.01), y = clamp((1 - v) * T1.h - .5, 0, T1.h - 1.01); return pick(TQ, TL, x, y) / pick(TQ, TB, x, y); }; // each place against the skin round it: pores, creases, veins, not its light
  const gloss = new Float32Array(n), thin = new Float32Array(n), fx = new Float32Array(n), fy = new Float32Array(n).fill(-1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5 || fig[o] !== SKIN) continue; const y = ((j + .5) / px - fr.y) / k, w = 1 - smooth((y - 5.05) / .35); gloss[o] = .16;
    if (w <= 0 || !(uv[0][o] || uv[1][o])) continue; const g = Math.pow(clamp(grain(uv[0][o], uv[1][o]), .6, 1.6), GRAIN * w); for (let e = 0; e < 3; e++) C[o * 3 + e] *= g; }
  S.gloss = gloss; S.thin = thin; S.fx = fx; S.fy = fy; S.paint = new Float32Array(n).fill(1); return C;
};
const colourHybrid = async (S, Q) => {
  if (PAINTED) return colourPainted(S, Q);
  if (!HYBRID) return colourReal(S, Q);
  const P = await colourLike(S, Q); S.hybrid = true; const C = await colourReal(S, Q), { W, H, n, px, z, fig, own } = S, k = S.F().s, fr = S.F(), pm = new Float32Array(n), all = new Uint8Array(n);
  const mQ = Q.w * Q.h, one = new Uint8Array(mQ).fill(1), d1 = boxIn(Q.w, Q.h, S.regP, one, 4); for (let o = 0; o < mQ; o++) d1[o] = d1[o] > .05 ? 1 : 0; const lk = boxIn(Q.w, Q.h, d1, one, 4); for (let o = 0; o < mQ; o++) lk[o] = lk[o] > .95 ? 1 : 0; /* the painted locks with the dark between them, closed */
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W; if (z[o] < -5) continue; all[o] = 1; const x = ((i + .5) / px - PW / 2 - fr.x) / k, y = ((j + .5) / px - fr.y) / k; const [u, v] = toPaint(x, y), q = (clamp(Math.round(v), 0, Q.h - 1) * Q.w + clamp(Math.round(u), 0, Q.w - 1)) * 3, warm = lin(Q.c[q]) > 1.3 * lin(Q.c[q + 2]); pm[o] = ((fig[o] === HAIR || pick(Q, lk, clamp(u, 0, Q.w - 1.01), clamp(v, 0, Q.h - 1.01)) > .5) && y > 1.8 && !own[o] && !warm) || /* not the painted skin beside his locks */ (fig[o] !== CLOTH && !own[o] && y > 5.35 && Math.abs(x) < .85) ? 1 : 0; }
  const m = boxIn(W, H, pm, all, Math.max(2, Math.round(5 * W / 2560))); for (let o = 0; o < n; o++) { if (!all[o]) { m[o] = 0; continue; } for (let e = 0; e < 3; e++) C[o * 3 + e] = mix(C[o * 3 + e], P[o * 3 + e], m[o]); }
  S.paint = m; return C;
};
onmessage = async ({ data: { W, stage } }) => {
  try { KIT = KIT || await anatomy("anatomy/"); const S = bench(W); worn.cloth = new Uint8Array(S.n); if (LIKENESS && stage === "face") { const Q = await prepare(), f = Q.face, a = new Uint8ClampedArray(f.w * f.h * 4); for (let o = 0; o < f.w * f.h; o++) { for (let e = 0; e < 3; e++) a[o * 4 + e] = f.c[o * 3 + e]; a[o * 4 + 3] = 255; } postMessage({ look: { a, w: f.w, h: f.h } }); return; } /* for judging only: his face, made larger */
    if (LIKENESS && (stage === "paint" || stage === "pmask")) { const Q = await prepare(), a = new Uint8ClampedArray(Q.w * Q.h * 4); for (let o = 0; o < Q.w * Q.h; o++) { if (stage === "paint") for (let e = 0; e < 3; e++) a[o * 4 + e] = Q.c[o * 3 + e]; else { a[o * 4] = Q.fig[o] * 255; a[o * 4 + 1] = Q.hair[o] * 255; a[o * 4 + 2] = Q.hand[o] * 255; } a[o * 4 + 3] = 255; } postMessage({ look: { a, w: Q.w, h: Q.h } }); return; }
    const F = await siddha(S, stage); const Q = LIKENESS && stage !== "bare" && stage !== "clay" ? await prepare() : null; if (Q) likeness(S, F, Q); if (stage === "ov") { postMessage({ look: overlay(S, Q), log: "" }); return; } if (stage === "warp") { const { W, H, n, z, px } = S, k = S.F().s, fr = S.F(), a = new Uint8ClampedArray(n * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = i + j * W, q = ((H - 1 - j) * W + i) * 4; a[q + 3] = 255; if (z[o] < -5) continue; const x = ((i + .5) / px - PW / 2 - fr.x) / k, y = ((j + .5) / px - fr.y) / k, [u, v] = toPaint(x, y), p = (clamp(Math.round(v), 0, Q.h - 1) * Q.w + clamp(Math.round(u), 0, Q.w - 1)) * 3, m = S.fig[o], t = m === HAIR ? [80, 120, 255] : m === CLOTH ? [60, 255, 60] : null; for (let e = 0; e < 3; e++) a[q + e] = t ? mix(Q.c[p + e], t[e], .3) : Q.c[p + e]; } postMessage({ look: { a, w: W, h: H }, log: "" }); return; } /* for judging only: the painting as it lies on him, his hair blue, his cloth green */ if (stage === "dz") { flatLap(S); const { W, H, n, z, px } = S, a = new Uint8ClampedArray(n * 4); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const o = i + j * W, q = ((H - 1 - j) * W + i) * 4; if (z[o] < -5) { a[q + 3] = 255; continue; } let m = 0; for (const e of [o + 1, o - 1, o + W, o - W]) if (z[e] > -5) m = Math.max(m, Math.abs(z[e] - z[o]) * px); a[q] = clamp(m / 4) * 255; a[q + 1] = 40 + 60 * clamp(z[o] + .5); a[q + 2] = S.own[o] ? 160 : 40; a[q + 3] = 255; } postMessage({ look: { a, w: W, h: H }, log: "" }); return; } /* for judging only: where his height steps (red) */ const at = (n) => n + " " + (n[0] === "~" ? F.end(n.slice(1)) : F.at(n)).map((v) => v.toFixed(2)); const ink = stage === 'bare' || stage === 'clay' || stage === 'lclay' ? null : Q ? await colourHybrid(S, Q) : await colour(S), B = ink && (Q && flatLap(S), bake(S, ink, W < 2000)); const painted = !!(B && (FACE_IMAGE || Q)), alike = !!(B && Q); if (B && FACE_IMAGE && !Q) portrait(B, S, await photo(FACE_IMAGE)); postMessage({ look: B ? lit(B) : clay(S), ...(B && stage === 'finish' ? { ...pack(B), painted, likeness: alike } : {}), log: stage === 'finish' ? '' : ["wrist.L", "lowerleg01.L", "foot.L", "foot.R", "upperarm01.L", "lowerarm01.L", "upperleg01.L", "head", "lowerleg01.R", "~finger1-3.L", "~finger2-3.L", "~finger3-3.L", "~finger4-3.L", "~finger5-3.L", "toe1-1.L", "toe5-1.L", "toe1-1.R", "toe5-1.R"].map(at).join(" | ") + Object.entries(F.L).map(([k, v]) => k + " " + v.map((e) => e.toFixed(2))).join("; ") }); }
  catch (e) { postMessage({ error: e.message + "\n" + e.stack }); }
};
