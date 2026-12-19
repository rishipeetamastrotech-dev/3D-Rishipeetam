// The sculptor's workshop. Runs on our computer only (see carve.html); visitors get the finished carvings in cave-carvings.js.
// Each rishi is a deep relief: rounded forms melted into one block of wall, then ornament, then wear. Metres; x right, y up, z out of the wall.
const PW = 2.1, PH = 2.8, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, { sin, cos, abs, sqrt, PI, max, min, hypot, atan2, floor, pow, exp } = Math;
const h2 = (i, j) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5453; return v - floor(v); };
const vn = (x, y) => { const i = floor(x), j = floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), f), mix(h2(i, j + 1), h2(i + 1, j + 1), f), g) * 2 - 1; };
const fbm = (x, y, n = 4) => { let a = .5, v = 0; for (let i = 0; i < n; i++) { v += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return v; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], addv = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const SKIN = 0, HAIR = 1, BEARD = 2, CLOTH = 3, CUT = 4, PLAIN = 5, SCALES = 6, PLEAT = 7, SHELL = 8, WRAP = 9, FUR = 10;
const studio = () => {
  const G = [], decals = [];
  // a group of forms with a frame of its own: origin, y axis, z axis, size
  const group = (name, o, y, z, s, k) => {
    y = unit(y); z = unit(addv(z, y, -dot(z, y))); const x = cross(y, z), g = { name, o, x, y, z, s, k, L: [] }; G.push(g);
    const cap = (a, b, r0, r1 = r0, k = .01, tag = SKIN) => { g.L.push({ c: 1, a, d: sub(b, a), r0, r1, k, tag }); return g; }, egg = (a, r, k = .01, tag = SKIN) => { g.L.push({ c: 0, a, r: typeof r === "number" ? [r, r, r] : r, k, tag }); return g; }, box = (a, r, e, k = .004, tag = PLAIN) => { g.L.push({ c: 3, a, r, e, k, tag }); return g; }, ring = (a, R, r, k, tag) => { g.L.push({ c: 2, a, R, r, k, tag }); return g; };
    const line = (pts, r0, r1, k, tag) => pts.forEach((p, i) => i && cap(pts[i - 1], p, mix(r0, r1, (i - 1) / (pts.length - 1)), mix(r0, r1, i / (pts.length - 1)), k, tag));
    const out = (p) => [0, 1, 2].map((i) => o[i] + s * (p[0] * x[i] + p[1] * g.y[i] + p[2] * g.z[i]));
    return { g, cap, egg, box, ring, line, out };
  };
  return { G, decals, group };
};
const UP = [0, 1, 0], OUT = [0, 0, 1];

// ---- Hands and feet ----
const hand = (S, name, w, dir, nrm, thumb, type, s) => {
  const { cap, egg, out } = S.group(name, w, dir, nrm, s * 1.16, .016 * s), q = (x, y, z) => [x * thumb, y, z], L = [.056, .066, .06, .046];
  cap([0, -.02, 0], [0, .02, 0], .026, .027, .01);
  if (type === "open" || type === "mudra") {
    egg(q(0, .045, 0), [.04, .05, .018], .014); egg(q(.02, .03, .012), [.018, .028, .01], .012); egg(q(-.02, .035, .011), [.014, .03, .009], .012);
    for (let i = 0; i < 4; i++) { const x = (1.5 - i) * .0195, l = L[i]; if (type === "mudra" && !i) { cap(q(x, .08, 0), q(x + .004, .108, .02), .0108, .01, .003); cap(q(x + .004, .108, .02), q(x + .014, .086, .04), .01, .0085, .002); continue; } const e = type === "mudra" ? i * .004 : 0; cap(q(x, .078, 0), q(x * 1.1, .08 + l * .55, .003 + e), .0108, .0102, .003); cap(q(x * 1.1, .08 + l * .55, .003 + e), q(x * 1.14, .08 + l, .001 + e * 2), .0102, .0082, .002); }
    if (type === "mudra") { cap(q(.03, .03, .008), q(.052, .06, .03), .0135, .011, .006); cap(q(.052, .06, .03), q(.042, .084, .043), .011, .0088, .002); } else { cap(q(.028, .028, .006), q(.05, .056, .012), .0135, .0115, .008); cap(q(.05, .056, .012), q(.06, .086, .013), .0115, .0088, .002); }
  }
  if (type === "rest") { egg(q(0, .042, 0), [.039, .05, .019], .014); for (let i = 0; i < 4; i++) { const x = (1.5 - i) * .0192; cap(q(x, .075, .002), q(x * 1.05, .105, -.004), .0112, .0105, .003); cap(q(x * 1.05, .105, -.004), q(x * 1.05, .09 + L[i] * .7, -.022), .0105, .0085, .002); } cap(q(.028, .02, .002), q(.05, .065, -.002), .013, .0095, .008); }
  if (type === "fist") { egg(q(0, .04, -.004), [.041, .04, .02], .012); for (let i = 0; i < 4; i++) { const x = (1.5 - i) * .0195; cap(q(x, .07, .002), q(x, .088, .024), .0118, .0112, .003); cap(q(x, .088, .024), q(x, .058, .046), .0112, .0105, .002); cap(q(x, .058, .046), q(x, .04, .034), .0105, .009, .002); } cap(q(.034, .03, .012), q(.036, .062, .052), .0135, .0105, .005); }
  return out;
};
const foot = (S, name, heel, dir, up, inner, s) => {
  const { cap, egg } = S.group(name, heel, dir, up, s * 1.12, .02 * s);
  egg([0, 0, 0], [.032, .036, .032], .01); cap([0, .01, .012], [.004 * inner, .1, -.006], .031, .026, .02); egg([.006 * inner, .115, -.008], [.042, .036, .019], .016); egg([0, .05, .018], [.026, .05, .02], .02);
  for (let i = 0; i < 5; i++) { const x = inner * (.033 - i * .0155), y = .142 - i * i * .0034 + (i ? 0 : .004), r = i ? .0098 - i * .0006 : .0145; cap([x, y - .02, -.008], [x * 1.04, y + .022, -.012], r, r * .92, .003); egg([x * 1.04, y + .025, -.0035], [r * .55, r * .6, .0035], .001); }
};

// ---- The head, in the manner of the old temples: calm lidded eyes, full lips, long ears, a crown of matted hair ----
const head = (S, o, at, { yaw = 0, pitch = 0, roll = 0, s = 1 }, name = "head") => {
  const z = [sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch)], y0 = [sin(roll), cos(roll), 0], g = S.group(name, at, addv(y0, z, -dot(y0, z)), z, s * 1.24, .012 * s), { cap, egg, ring, line } = g, two = (f) => { f(-1); f(1); }, old = o.old || 0;
  egg([0, .02, -.004], [.077, .088, .087], .03); egg([0, -.043, .03], [.058, .05, .056], .03); egg([0, .046, .044], [.06, .036, .046], .03);
  two((q) => {
    egg([q * .04, -.022, .064], [.025, .022, .02], .02); // cheek
    line([[q * .008, .0265, .0935], [q * .019, .0325, .0935], [q * .034, .0345, .0895], [q * .049, .0285, .078], [q * .06, .0165, .066]], .0032, .0032, .007, SKIN); // bow of the brow
    g.g.L.push({ c: 0, a: [q * .031, .0085, .0965], r: [.0235, .0112, .0135], k: .008, tag: CUT });
    egg([q * .031, .007, .079], [.0205, .0115, .0135], .002); cap([q * .0115, .003, .0905], [q * .031, -.0015, .0935], .0022, .0024, .002); cap([q * .031, -.0015, .0935], [q * .052, .0045, .0785], .0024, .0018, .002); cap([q * .012, .0085, .0905], [q * .032, .0165, .0925], .0016, .0018, .002); cap([q * .032, .0165, .0925], [q * .053, .0075, .078], .0018, .0014, .002); // heavy lids
    egg([q * .082, 0, .004], [.0105, .032, .018], .006); ring([q * .088, .012, .006], .011, .0035, .003, SKIN); cap([q * .084, -.026, .008], [q * .085, -.062, .012], .0085, .0075, .006); // ears drawn long
    egg([q * .0105, -.029, .104], [.0078, .007, .009], .005);
    if (old) { cap([q * .017, -.028, .1], [q * .034, -.048, .084], .003, .002, .006); }
  });
  cap([0, .026, .094], [0, -.02, .109], .0066, .0102, .008); egg([0, -.0245, .1115], [.0105, .0092, .0095], .006);
  egg([0, -.0455, .0965], [.0185, .0055, .009], .004); egg([0, -.0555, .0945], [.0155, .0062, .0095], .003);
  if (o.mark !== 0) for (const y of [.047, .054, .061]) cap([-.026, y, .086], [.026, y, .086], .0016, .0016, .001); // three lines on the brow
  if (o.beard) beards[o.beard](g, o); if (o.hair) hairs[o.hair](g, o); return g;
};
const beards = {
  // long, parted in waves, coming to a point
  long: ({ cap, line }, o) => { const L = o.bl || .17; [-1, 1].forEach((q) => { line([[q * .006, -.0385, .105], [q * .026, -.044, .098], [q * .044, -.064, .086], [q * .05, -.095, .088]], .0105, .004, .003, BEARD); cap([q * .063, -.012, .042], [q * .046, -.07, .058], .017, .022, .012, BEARD); }); for (let i = -3; i <= 3; i++) { const x = i * .0165, e = abs(i) / 3; line([[x, -.066 - (1 - e) * .006, .088 - e * .022], [x * 1.2, -.07 - L * .4, .1 - e * .012], [x * .75 + sin(i) * .004, -.07 - L * (.8 - e * .18), .108 - e * .01], [x * .25, -.07 - L * (1.06 - e * .3), .108]], .0155, .0045, .006, BEARD); } },
  // broad and full, like a king's
  broad: ({ cap, egg, line }, o) => { const L = o.bl || .1; [-1, 1].forEach((q) => { line([[q * .005, -.0385, .105], [q * .028, -.042, .098], [q * .05, -.036, .084], [q * .062, -.02, .074]], .0115, .004, .003, BEARD); cap([q * .064, -.01, .04], [q * .05, -.075, .05], .019, .026, .012, BEARD); }); egg([0, -.078, .06], [.054, .036, .04], .015, BEARD); for (let i = -4; i <= 4; i++) { const x = i * .0145, e = abs(i) / 4, b = -.074 - L * (1 - e * e * .42); line([[x, -.068 + e * e * .028, .094 - e * e * .03], [x * 1.22, -.074 - L * .5, .104 - e * .022], [x * 1.18, b + .012, .104 - e * .02], [x * .98, b, .112 - e * .02], [x * .84, b + .012, .116 - e * .02]], .0135, .007, .005, BEARD); } },
  // two long locks, parted
  forked: ({ cap, line }, o) => { const L = o.bl || .15; [-1, 1].forEach((q) => { line([[q * .006, -.0385, .105], [q * .03, -.047, .096], [q * .046, -.075, .084], [q * .062, -.13, .088]], .0105, .004, .003, BEARD); cap([q * .063, -.012, .042], [q * .046, -.07, .058], .017, .023, .012, BEARD); for (let i = 0; i < 3; i++) line([[q * (.008 + i * .016), -.07, .09 - i * .012], [q * (.018 + i * .013), -.07 - L * .5, .1 - i * .006], [q * (.026 + i * .006), -.07 - L * (1 - i * .12), .104], [q * (.021), -.08 - L * (1.1 - i * .1), .102]], .0155, .005, .005, BEARD); }); },
  short: ({ cap, egg }, o) => { [-1, 1].forEach((q) => { cap([q * .005, -.0385, .105], [q * .04, -.052, .088], .0095, .006, .004, BEARD); cap([q * .063, -.015, .042], [q * .04, -.075, .062], .016, .024, .012, BEARD); }); egg([0, -.086, .075], [.032, .03, .03], .012, BEARD); },
};
const hairs = {
  // the matted crown: ropes of hair drawn up, bound, and folded over
  tall: ({ cap, egg, ring, line }, o) => { const H = o.bun || .15; cap_(egg, cap); for (let i = -5; i <= 5; i++) { const a = i / 5 * 1.45, X = sin(a) * .058, Z = cos(a) * .056 - .012; line([[sin(a) * .08, .058, cos(a) * .078], [X, .098, Z], [X * 1.12, .1 + H * .4, Z * 1.08], [X * .95, .1 + H * .75, Z * .95], [X * .5, .1 + H, Z * .55]], .0115, .0095, .003, HAIR); } egg([0, .1 + H * .5, -.014], [.056, H * .55, .05], .006, HAIR); for (const y of [.094, .106]) ring([0, y, -.012], .064, .0075, .002, PLAIN); ring([0, .1 + H * .62, -.012], .062, .006, .002, PLAIN); for (const i of [-1, 0, 1]) ring([i * .03, .1 + H * 1.02, -.004], .017, .0105, .004, HAIR); egg([0, .115, .062], [.014, .02, .008], .002, PLAIN); egg([0, .146, .06], [.008, .013, .006], .002, PLAIN); },
  // one heavy coil upon another
  coil: ({ cap, egg, ring }, o) => { const n = o.coils || 3; cap_(egg, cap); for (let i = 0; i < n; i++) { const k = i / n, R = (o.wide || .055) * (1 - k * .5); ring([0, .096 + i * .029, -.016], R, .0195 * (1 - k * .2), .004, HAIR); egg([0, .096 + i * .029, -.016], [R, .02, R], .006, HAIR); } egg([0, .098 + n * .029, -.014], [.018, .022, .018], .008, HAIR); },
  // a bun to one side, locks let loose
  loose: ({ cap, egg, ring, line }) => { cap_(egg, cap); egg([.0, .112, -.008], [.052, .036, .046], .008, HAIR); ring([0, .098, -.01], .047, .009, .003, HAIR); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) line([[q * (.07 - i * .003), .03 - i * .014, -.004 - i * .01], [q * (.094 + i * .009), -.04, -.01 - i * .008], [q * (.094 + i * .019), -.11 - i * .012, .004], [q * (.112 + i * .024), -.17 - i * .006, .022], [q * (.098 + i * .026), -.215 + i * .016, .028]], .0145, .0075, .004, HAIR); },
};
const cap_ = (egg, cap) => { egg([0, .064, -.012], [.084, .05, .09], .006, HAIR); egg([0, .01, -.05], [.079, .08, .05], .02, HAIR); for (let i = -5; i <= 5; i++) { const a = i / 5 * 1.35; cap([sin(a) * .0805, .0565 - pow(abs(i) / 5, 2) * .03, cos(a) * .079 - .006], [sin(a) * .05, .096, cos(a) * .05 - .012], .0105, .0095, .003, HAIR); } };

// ---- The body, joint by joint ----
const body = (S, o) => {
  const s = o.s, J = (p) => [o.at[0] + p[0] * s, o.at[1] + p[1] * s, o.at[2] + p[2] * s], k = o.name || "", f = o.stout || 1, W = o.lean || 1, two = (g) => { g(-1); g(1); };
  const P = o.pelvis, C = o.chest, roll = o.roll || 0, R = (x, y, z) => [C[0] + x * cos(roll) + y * sin(roll), C[1] - x * sin(roll) + y * cos(roll), C[2] + z], N = R(0, .15, -.005), B = lerp(P, C, .48), t = S.group(k + "torso", o.at, UP, OUT, s, .02 * s);
  t.egg([P[0], P[1], P[2]], [.152 * f, .1, .1], .05, CLOTH); t.egg(B, [.118 * f, .13, .094 * f], .07); t.egg([B[0], B[1] - .05, B[2] + .035 * f], [.095 * f, .07, .07 * f], .06); t.egg(C, [.152 * W, .145, .1], .08);
  two((q) => { t.egg(R(q * .07, .03, .062), [.079 * W, .058, .045], .035); t.cap(R(q * .035, .122, .012), R(q * .165 * W, .098, -.004), .04, .056, .05); t.egg(R(q * .074, .022, .106), [.007, .007, .005], .002); t.cap(R(q * .025, .118, .05), R(q * .13, .128, .025), .009, .008, .02); });
  t.g.L.push({ c: 0, a: [B[0], B[1] - .045, B[2] + .035 * f + .07 * f], r: [.009, .012, .02], k: .012, tag: CUT });
  const H = o.head, hc = H.at; t.cap(N, addv(hc, [0, -.07, -.01]), .058, .05, .03, WRAP);
  const arms = (o.arms || []).map((a, i) => { const q = i ? 1 : -1, sh = R(q * .205 * W, .085, 0), g = S.group(k + "arm" + i, o.at, UP, OUT, s, .02 * s), m = lerp(a.el, a.wr, .35); g.egg(sh, [.062, .064, .058], .03); g.cap(sh, a.el, .053 * f, .04, .03); g.egg(lerp(sh, a.el, .5), [.052 * f, .06, .05 * f], .04); g.cap(a.el, m, .04, .042, .012); g.cap(m, a.wr, .042, .0265, .014); const u = a.hand && hand(S, k + "hand" + i, J(a.wr), a.dir, a.nrm || OUT, a.thumb ?? -q, a.hand, s); return { sh, el: a.el, wr: a.wr, u, i }; });
  const legs = (o.legs || []).map((a, i) => { const q = i ? 1 : -1, hip = [P[0] + q * .078, P[1] - .02, P[2] + .02], g = S.group(k + "leg" + i, o.at, UP, OUT, s, .024 * s); g.cap(hip, a.kn, .096 * f, .064, .03, CLOTH); g.egg(a.kn, [.062, .062, .06], .02, o.bareKnee ? SKIN : CLOTH); const m = lerp(a.kn, a.an, .34); g.cap(a.kn, m, .058, .056, .02, a.bare ? SKIN : CLOTH); g.cap(m, a.an, .056, .034, .02, a.bare ? SKIN : CLOTH); if (a.toe) foot(S, k + "foot" + i, J(a.an), a.toe, a.up || OUT, a.inner ?? -q, s); return { hip, kn: a.kn, an: a.an, i }; });
  const hd = head(S, o, J(hc), { ...H, s: s * (H.s || 1) }, k + "head");
  // ornament drawn over the finished surface
  const w = (p) => { const e = J(p); return [e[0], e[1]]; }, torso = new RegExp(`^${k}torso$`);
  if (o.beads !== 0) {
    const U = (hw, drop, n, r) => { const pts = []; for (let i = 0; i <= n; i++) { const a = (i / n * 2 - 1); pts.push(w(R(hw * sin(a * 1.5) * (1 + .1 * (1 - a * a)), .125 - drop * (1 - pow(abs(a), 2.1)), 0))); } S.decals.push({ t: "beads", pts, r: r * s, on: torso }); };
    U(.074, .085, 34, .0082); if (o.beads !== 1) U(.1, .18, 46, .0098); if (o.beads > 2) U(.088, .13, 40, .006);
    S.decals.push({ t: "gem", p: w(R(0, o.beads === 1 ? .03 : -.068, 0)), r: .017 * s, on: torso });
  }
  if (o.thread !== 0) { const pts = []; for (let i = 0; i <= 40; i++) { const e = i / 40; pts.push(w([mix(R(.125, .13, 0)[0], P[0] - .125 * f, e) + sin(e * PI) * .018, mix(R(.125, .13, 0)[1], P[1] + .045, e) - sin(e * PI) * .035, 0])); } for (const d of [-.0075, 0, .0075]) S.decals.push({ t: "cord", pts: pts.map((p) => [p[0] + d * s, p[1] + d * s * .7]), r: .0036 * s, h: .0045 * s, on: torso }); }
  if (o.belt !== 0) { const y = P[1] + .062, pts = (dy, sag) => Array.from({ length: 41 }, (_, i) => { const a = i / 20 - 1; return w([P[0] + a * .155 * f, y + dy - sag * (1 - a * a), 0]); }); S.decals.push({ t: "cord", pts: pts(.008, .016), r: .0065 * s, h: .006 * s, on: torso }, { t: "beads", pts: pts(-.009, .016), r: .0072 * s, on: torso }, { t: "cord", pts: pts(-.026, .016), r: .0065 * s, h: .006 * s, on: torso }, { t: "gem", p: w([P[0], y - .025, 0]), r: .021 * s, on: torso }); }
  const band = (a, b, e, r, on, kind = 1) => { const A = w(a), D = w(b), d = [D[0] - A[0], D[1] - A[1]], l = hypot(...d) || 1, n = [-d[1] / l, d[0] / l], c = [mix(A[0], D[0], e), mix(A[1], D[1], e)], at = (q, off) => [c[0] + n[0] * q * r * s * 1.25 + d[0] / l * (off * s + (1 - q * q) * r * s * .22), c[1] + n[1] * q * r * s * 1.25 + d[1] / l * (off * s + (1 - q * q) * r * s * .22)], row = (off, n2) => Array.from({ length: n2 }, (_, i) => at(i / (n2 - 1) * 2 - 1, off)); if (kind) S.decals.push({ t: "cord", pts: row(-.011, 15), r: .0045 * s, h: .005 * s, on }, { t: "cord", pts: row(.011, 15), r: .0045 * s, h: .005 * s, on }); S.decals.push({ t: "beads", pts: row(0, 15), r: .0068 * s, on }); if (kind > 1) S.decals.push({ t: "gem", p: at(0, -.012), r: .019 * s, on }); };
  if (o.bands !== 0) { arms.forEach((a) => { const on = new RegExp(`^${k}(arm|hand)${a.i}$`); band(a.sh, a.el, .5, .056 * f, on, 2); band(a.el, a.wr, .9, .032, on, 1); }); legs.forEach((a) => o.legs[a.i].bare && band(a.kn, a.an, .92, .042, new RegExp(`^${k}(leg|foot)${a.i}$`), 1)); }
  return { J, R, arms, legs, hd, w };
};

// ---- Ornament cut into the flat of the wall ----
const rowBeads = (u, v, w, r) => { const f = ((u / w) % 1 + 1) % 1 - .5, d = hypot(f * w, v); return d < r ? sqrt(r * r - d * d) : 0; };
const ridge2 = (d, w) => d < w ? sqrt(1 - d * d / (w * w)) : 0;
const petals = (u, v, w, h) => { // a row of lotus petals standing up from v = 0
  let z = 0; for (const [o, k] of [[.5, .62], [0, 1]]) { const f = (((u / w + o) % 1 + 1) % 1 - .5) * 2, e = v / h; if (e < 0 || e > 1) continue; const b = sqrt(max(0, 1 - pow(e, 2.6))) * (1 - .12 * e), d = abs(f) / max(.01, b * (o ? 1 : .94)); if (d < 1) z = max(z, k * (.45 + .55 * sqrt(1 - d * d)) - (d < .55 && k === 1 ? .2 * (1 - d / .55) : 0) + (d > .8 ? .12 : 0)); } return z;
};
const curl = (x, y, cx, cy, R, dir, a0) => { // a tendril rolled into itself, leafed on the outside
  const X = x - cx, Y = y - cy, r = hypot(X, Y); if (r > R * 1.18) return 0; const a = atan2(Y, X) * dir + a0, w = R * .36, f = ((r / w + a / (2 * PI)) % 1 + 1) % 1, stem = r < R * .98 && r > R * .16 ? pow(sin(f * PI), .7) * .85 : 0, bud = r < R * .22 ? sqrt(1 - pow(r / R / .22, 2)) * 1.1 : 0, lobe = 1 + .13 * abs(sin(a * 5)), e = r / R / lobe, leaf = e > .72 && e < 1.02 ? .9 * pow(sin((e - .72) / .3 * PI), .6) * (.7 + .3 * abs(cos(a * 5))) : 0; return max(stem, bud, leaf);
};
const scroll = (u, v, w) => { // running vine in a band |v| < w
  const L = w * 1.95, i = floor(u / L), f = u - (i + .5) * L, q = i & 1 ? 1 : -1, e = curl(f, v, 0, q * w * .1, w * .86, q, i * 1.7), stem = ridge2(abs(v - w * .8 * cos(u / L * PI) * 1), w * .13) * .7; return max(e, stem);
};
const canopy = (x, y, d) => { // leaves and tendrils filling a whole field, as at Belur
  const D = d, j0 = floor(y / (D * .86)); let z = 0; for (let j = j0 - 1; j <= j0 + 1; j++) { const i0 = floor(x / D - (j & 1) * .5); for (let i = i0 - 1; i <= i0 + 1; i++) { const cx = (i + .5 + (j & 1) * .5) * D + (h2(i, j) - .5) * D * .12, cy = (j + .5) * D * .86 + (h2(j, i) - .5) * D * .1; z = max(z, curl(x, y, cx, cy, D * .5, (i + j) & 1 ? 1 : -1, h2(i + 9, j) * 6)); } } return z;
};
const leaves = (x, y, d) => { // overlapping leaves, each with its rib
  let z = 0; const j0 = floor(y / (d * .7)); for (let j = j0 - 1; j <= j0 + 2; j++) { const i0 = floor(x / d); for (let i = i0 - 1; i <= i0 + 1; i++) { const a = (h2(i, j) - .5) * 1.9 + x * .5, cx = (i + .5 + (j & 1) * .5 - .25) * d + (h2(j, i + 3) - .5) * d * .4, cy = (j + .5) * d * .7, X = (x - cx) * cos(a) - (y - cy) * sin(a), Y = (x - cx) * sin(a) + (y - cy) * cos(a), e = -Y / (d * .66); if (e < -.45 || e > 1) continue; const b = d * .34 * sqrt(max(0, 1 - pow(abs(e - .1) / .9, 1.7))), q = abs(X) / max(1e-4, b); if (q < 1) z = max(z, .35 + .5 * sqrt(1 - q * q) + .12 * h2(i, j * 3) - (abs(X) < d * .022 ? .25 : 0) - .1 * pow(sin((Y * 1.4 + abs(X) * 1.5) / d * 24), 2)); } } return z;
};
const flameEdge = (u, v, w, h) => { let z = 0; for (const o of [0, .5]) { const f = ((u / w + o) % 1 + 1) % 1 - .5, e = v / h / (o ? .78 : 1); if (e < -.1 || e > 1) continue; const c = .22 * sin(e * 3.4) * e, b = .44 * pow(1 - e, .72) * (1 + .25 * sin(e * 6)), d = abs(f - c) / max(.02, b); if (d < 1) z = max(z, (o ? .7 : 1) * (.35 + .65 * sqrt(1 - d * d)) - .25 * pow(abs(sin((f - c) * 34)), 6)); } return z; };
// a pillar of the temple: pot, fluted shaft, cushion, bracket
const pillar = (x, y, cx, y0, y1, w) => {
  const X = x - cx, H = y1 - y0, e = (y - y0) / H; if (e < 0 || e > 1 || abs(X) > w * 1.75) return -1; const m = [[0, 1.5], [.055, 1.5], [.06, 1.3], [.1, 1.3], [.105, 1.1], [.12, 1.35], [.17, 1.48], [.215, 1.2], [.23, .92], [.245, 1.1], [.255, .86], [.5, .84], [.505, .98], [.525, .98], [.53, .84], [.7, .82], [.705, 1.02], [.725, 1.02], [.735, .8], [.76, 1], [.8, 1.34], [.835, 1.3], [.86, .9], [.87, 1.08], [.885, 1.08], [.89, 1.2], [.925, 1.62], [.93, 1.7], [1, 1.7]]; let i = 0; while (i < m.length - 2 && e > m[i + 1][0]) i++; const r = w * mix(m[i][1], m[i + 1][1], clamp((e - m[i][0]) / (m[i + 1][0] - m[i][0]))); if (abs(X) > r) return -1;
  const square = e < .1 || e > .925, q = X / r; let z = square ? .9 * r : r * sqrt(1 - q * q); const A = Math.asin(clamp(q, -1, 1)); if (e > .26 && e < .7 && !(e > .5 && e < .535)) z -= .13 * w * pow(abs(cos(A * 8)), 3); if (e > .12 && e < .215) z -= .1 * w * pow(abs(sin(A * 7)), 4); if (e > .76 && e < .84) z -= .12 * w * pow(abs(sin(A * 9)), 3);
  const mid = abs(e - .6) * H; if (e > .535 && e < .7) { const d = hypot(X, (e - .617) * H); if (d < w * .62) z += w * .16 * (abs(d - w * .5) < w * .09 ? 1 : petalsRound(X, (e - .617) * H, w * .42, 8)); } return z + w * .35;
};
const petalsRound = (x, y, R, n) => { const r = hypot(x, y) / R; if (r > 1) return 0; if (r < .26) return sqrt(1 - pow(r / .26, 2)) * .7 + .4; const a = abs(((atan2(y, x) / (2 * PI) * n) % 1 + 1) % 1 - .5) * 2, b = 1 - a, w = sqrt(max(0, 1 - pow(abs(r - .62) / .38, 2))); return b > 1 - w ? .3 + .6 * sqrt(clamp((b - 1 + w) / max(.01, w))) : 0; };
