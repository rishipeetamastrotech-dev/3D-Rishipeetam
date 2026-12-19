// The seven carvings themselves, and the step from clay to worn stone. Uses the toolkit in carve.js.
importScripts("carve.js");

// ---- Companions and belongings ----
const cow = (S, at, q, s) => {
  const { cap, egg, line } = S.group("cow", at, UP, OUT, s, .01), x = (p) => [p[0] * q, p[1], p[2]];
  egg([0, .15, 0], [.27, .135, .11], .05, PLAIN); egg(x([-.2, .16, .02]), [.12, .14, .11], .05, PLAIN); egg(x([.15, .29, 0]), [.075, .07, .06], .05, PLAIN); cap(x([.17, .2, .01]), x([.31, .37, .05]), .1, .065, .05, PLAIN); cap(x([.3, .4, .06]), x([.41, .3, .1]), .06, .034, .02, PLAIN);
  egg(x([.425, .285, .105]), [.036, .03, .032], .01, PLAIN); egg(x([.33, .385, .115]), [.013, .009, .01], .002, PLAIN); cap(x([.28, .43, .07]), x([.2, .42, .1]), .02, .012, .01, PLAIN);
  line([x([.31, .45, .04]), x([.33, .52, .05]), x([.39, .55, .06])], .016, .006, .006, PLAIN); line([x([.28, .45, .08]), x([.26, .52, .09]), x([.29, .57, .1])], .016, .006, .006, PLAIN);
  cap(x([.2, .08, .08]), x([.36, .035, .12]), .04, .03, .02, PLAIN); cap(x([.36, .035, .12]), x([.22, .02, .14]), .026, .022, .01, PLAIN); cap(x([-.2, .07, .1]), x([.0, .04, .13]), .06, .03, .03, PLAIN); cap(x([0, .04, .13]), x([.1, .025, .13]), .026, .022, .01, PLAIN);
  line([x([-.31, .2, .03]), x([-.35, .1, .04]), x([-.3, .03, .08]), x([-.22, .02, .13])], .014, .011, .006, PLAIN);
  for (let i = 0; i < 9; i++) { const e = i / 8; egg(x([mix(.17, .33, e), mix(.31, .24, e) - sin(e * PI) * .05, .085 + sin(e * PI) * .03]), .012, .002, PLAIN); }
  egg(x([.265, .2, .13]), [.018, .022, .018], .002, PLAIN);
};
const deer = (S, at, q, s) => {
  const { cap, egg, line } = S.group("deer" + q, at, UP, OUT, s, .01), x = (a, b, c) => [a * q, b, c];
  egg([0, .1, 0], [.17, .075, .06], .03, PLAIN); egg(x(-.12, .11, .01), [.07, .08, .06], .03, PLAIN); line([x(.11, .12, .02), x(.17, .22, .03), x(.16, .31, .04)], .05, .027, .02, PLAIN); cap(x(.16, .325, .045), x(.23, .3, .07), .03, .015, .01, PLAIN); cap(x(.14, .35, .05), x(.08, .39, .06), .014, .007, .006, PLAIN);
  line([x(.15, .35, .03), x(.13, .44, .02), x(.17, .52, .02)], .009, .005, .004, PLAIN); line([x(.17, .35, .05), x(.18, .43, .05), x(.24, .48, .05)], .009, .005, .004, PLAIN); cap(x(.1, .05, .04), x(.2, .02, .06), .026, .016, .01, PLAIN); cap(x(-.1, .05, .05), x(.04, .02, .07), .035, .016, .01, PLAIN);
};
const tortoise = (S, at, s) => {
  const { cap, egg } = S.group("tortoise", at, UP, OUT, s, .01);
  egg([0, .05, 0], [.17, .085, .12], .01, SHELL); egg([0, .02, .01], [.185, .03, .13], .01, PLAIN); cap([0, .03, .1], [0, .055, .17], .032, .026, .02, PLAIN); egg([0, .066, .185], [.034, .03, .034], .015, PLAIN);
  for (const q of [-1, 1]) { egg([q * .017, .075, .21], .006, .001, PLAIN); cap([q * .11, .015, .07], [q * .16, .0, .13], .03, .026, .01, PLAIN); }
};
const pot = (S, at, s) => {
  const { cap, egg, ring } = S.group("pot", at, UP, OUT, s, .01);
  egg([0, .06, 0], [.065, .058, .065], .01, PLAIN); ring([0, .006, 0], .034, .009, .004, PLAIN); cap([0, .11, 0], [0, .145, 0], .026, .022, .01, PLAIN); ring([0, .15, 0], .029, .0075, .004, PLAIN); egg([0, .166, 0], [.02, .018, .02], .005, PLAIN); cap([.05, .075, .02], [.095, .125, .035], .016, .009, .008, PLAIN); ring([0, .07, 0], .066, .004, .002, PLAIN);
};
const book = (S, at, y, z, s) => { const { box } = S.group("book", at, y, z, s, .003); for (let i = 0; i < 7; i++) box([0, 0, i * .007 - .02], [.125 - (i % 2) * .004, .03 - (i % 3) * .0015, .0022], .001, .0004); for (const q of [-.06, .06]) box([q, 0, 0], [.004, .034, .026], .002, .0004); };
const ribs = (S, b, s) => { for (let i = 0; i < 5; i++) for (const q of [-1, 1]) S.decals.push({ t: "cord", soft: 1, pts: Array.from({ length: 12 }, (_, n) => { const e = n / 11; return b.w(b.R(q * (.022 + e * .105), -.035 - i * .031 - e * e * .03, 0)); }), r: .0125 * s, h: .0075 * s, on: /^torso$/ }); };

const seatPose = { pelvis: [0, .1, 0], chest: [0, .37, 0] };
const lotusLegs = [{ kn: [-.39, .07, .13], an: [.05, .055, .25], toe: [1, -.06, -.06], up: [0, .5, 1] }, { kn: [.39, .07, .13], an: [-.06, .1, .27], toe: [-1, .0, -.08], up: [0, .6, 1] }];
const pupil = (S, x, q) => body(S, { name: "pupil" + (q > 0 ? "R" : "L"), at: [x, .615, .14], s: .56, ...seatPose, head: { at: [0, .675, .03], yaw: -q * .55, pitch: -.12, s: 1.12 }, hair: "coil", coils: 2, wide: .035, mark: 0, beads: 1, belt: 0, bands: 0, lean: .9, stout: .9, legs: lotusLegs,
  arms: [{ el: [-.25, .23, .08], wr: [-.04, .31, .2], dir: [.18, 1, .1], nrm: [1, 0, .55], hand: "open" }, { el: [.25, .23, .08], wr: [.04, .31, .2], dir: [-.18, 1, .1], nrm: [-1, 0, .55], hand: "open" }] });

// ---- Frames ----
const rock = (x, y) => .1 + fbm(x * 2.1 + 3, y * 2.1, 5) * .1 - .02 * pow(abs(fbm(x * 4 + 9, y * 5, 3)) * 2, .5);
const tool = (x, y) => -.0035 * pow(max(0, sin((x * .8 + y + fbm(x * 3, y * 3, 2) * .12) * 150)), 2) * ss(-.2, .3, fbm(x * 3 + 5, y * 3, 2));
const plinth = (x, y, hw, style) => { // the base that carries the name
  const X = abs(x), e = X - hw; if (y < .03 || y > .56 || e > .05) return -1;
  let z = .245, step = 0; if (y < .105) { z = .285; step = .035; } else if (y < .13) z = .262; else if (y > .5) { z = .285; step = .03; } else if (y > .425) { step = .012; z = .25 + .035 * petals(x, y - .425, .075, .075); }
  if (e > step) return -1;
  if (y > .145 && y < .41) { const n = max(X - hw + .055, abs(y - .2775) - .118); z = n < 0 ? .238 : n < .012 ? .256 : .248; if (n > .012 && X > hw - .05) z += rowBeads(y, 0, .03, .01) * .6; }
  if (y < .1 && y > .04) z += style % 2 ? .012 * scroll(x, y - .07, .028) : abs(((x / .07) % 1 + 1) % 1 - .5) < .32 ? .012 : 0; if (y > .51 && y < .55) z += rowBeads(x, y - .53, .028, .011); return z;
};
const archSD = (x, y, hw, ya, kind) => {
  const X = abs(x), Y = y - ya; if (kind === "flat") return max(X - hw, Y); if (Y < 0) return X - hw;
  if (kind === "tre") return min(hypot(X, Y) - hw * .62, hypot(X - hw * .42, Y * 1.04) - hw * .58, hypot(X, Y - hw * .58) - hw * .5);
  if (kind === "ogee") { const t = clamp(Y / (hw * 1.3)); return (X - hw * (t < .8 ? sqrt(1 - t * t * .88) : .661 * pow((1 - t) / .2, 1.7))) * mix(1, .6, t * t); } return hypot(X, Y) - hw;
};
const archU = (x, y, hw, ya) => y < ya ? (x < 0 ? -1 : 1) * (hw * PI / 2 + ya - y) : atan2(x, max(1e-4, y - ya)) * hw;
const bands = (e, u, list) => { let a = 0; for (const [w, z, f] of list) { if (e < a + w) return z + (f ? f(u, e - a - w / 2, w / 2) : 0); a += w; } return null; };
const fillet = (w, z) => [w, z], beadBand = (w, z, r) => [w, z, (u, v) => rowBeads(u, v, r * 2.25, r) * .95], vineBand = (w, z, h = .022) => [w, z, (u, v, b) => h * scroll(u, v, b * .94)], petalBand = (w, z, h = .02) => [w, z, (u, v, b) => h * petals(u, b - v, w * .95, w)];
const gem = (u, v, b, w) => { const f = ((u / (w * 1.5)) % 1 + 1) % 1 - .5, d = abs(f * w * 1.5) / (w * .42) + abs(v) / (b * .85); return d < 1 ? .012 * (1 - d) + .004 : abs(f) > .42 ? .01 * ridge2(abs(v), b * .4) : 0; }, gemBand = (w, z) => [w, z, (u, v, b) => gem(u, v, b, w)];
const haloAt = (x, y, cx, cy, R, kind) => {
  const r = hypot(x - cx, y - cy), a = atan2(x - cx, y - cy), u = a * R; if (r > R * 1.2) return 0;
  if (kind === "rays") return r > R ? .02 * pow(abs(cos(a * 14)), 1.5) * (1 - (r - R) / (R * .2)) : .022 + (r > R * .58 ? .012 * pow(abs(cos(a * 14)), .8) : 0) + (abs(r - R * .97) < .009 ? .012 : 0);
  if (kind === "flames") return r > R * .86 ? max(.016, .03 * flameEdge(u, r - R * .86, R * 2 * PI / 28, R * .34)) : .026 + (abs(r - R * .8) < .02 ? rowBeads(u, r - R * .8, .03, .012) : 0);
  return r > R ? 0 : .024 + .018 * (r > R * .6 ? petals(a * R * .8, r - R * .6, R * .8 * 2 * PI / 20, R * .36) : 0) + (abs(r - R * .57) < .014 ? rowBeads(a * R * .57, r - R * .57, R * .57 * 2 * PI / 34, .011) : 0);
};

// ---- The seven, each a work of its own ----
const WORKS = [
  { // KASHYAPA: seated in ease on a coiled serpent, a tortoise below; father of many kinds of life
    make(S) {
      body(S, { at: [0, .9, .17], s: 1.22, pelvis: [0, .1, 0], chest: [.012, .37, .01], roll: .05, head: { at: [0, .675, .035], yaw: -.1, roll: -.03 }, hair: "tall", bun: .17, beard: "long", bl: .15, beads: 3,
        arms: [{ el: [-.31, .2, .07], wr: [-.262, .37, .18], dir: [.05, 1, .05], hand: "open" }, { el: [.315, .215, .05], wr: [.335, .12, .23], dir: [.15, -.8, .45], hand: "rest" }],
        legs: [{ kn: [-.29, .1, .23], an: [-.25, -.235, .17], bare: 1, toe: [-.25, -.55, .8], up: [0, .8, .6] }, { kn: [.385, .075, .14], an: [.0, .06, .27], toe: [-1, -.05, -.05], up: [0, .5, 1] }] });
      for (let r = 0; r < 3; r++) { const w = .62 - r * .035, n = 14; S.group("serpent" + r, [0, .63 + r * .115, .05], UP, OUT, 1, .004).line(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n * 2 - 1) * 1.62; return [sin(a) * w, 0, cos(a) * .2 - .02]; }), .064, .064, .002, SCALES); }
      const t = S.group("serpenthead", [0, 0, 0], UP, OUT, 1, .006); t.line([[.6, .84, .06], [.68, .92, .07], [.7, 1.06, .07], [.67, 1.2, .1]], .056, .04, .01, SCALES); t.egg([.67, 1.27, .1], [.085, .1, .035], .03, SCALES); t.egg([.67, 1.31, .14], [.034, .045, .04], .015, PLAIN); for (const q of [-1, 1]) t.egg([.67 + q * .017, 1.325, .172], .008, .001, PLAIN);
      tortoise(S, [-.63, .565, .3], .72);
    },
    back(x, y) {
      const hw = .8, ya = 1.58, e = archSD(x, y, hw, ya, "round"), u = archU(x, y, hw, ya);
      if (e < 0) return -.02 + haloAt(x, y, .0, 1.73, .3, "petals") + .016 * canopy(x, y, .155) * ss(.31, .37, hypot(x, y - 1.73)) * ss(.95, 1.1, y) * ss(0, -.04, e);
      return bands(e, u, [fillet(.018, .07), beadBand(.034, .075, .013), vineBand(.105, .085), fillet(.014, .115), petalBand(.05, .1)]) ?? -9;
    } },
  { // ATRI: on one leg, arms raised in the great penance, sun and moon looking on
    open: 1,
    make(S) {
      const b = body(S, { at: [0, .575, .13], s: .99, pelvis: [.02, .9, 0], chest: [.0, 1.19, .005], lean: .88, stout: .78, head: { at: [0, 1.515, .035], pitch: -.04 }, hair: "coil", coils: 2, wide: .05, beard: "long", bl: .25, old: 1, beads: 1, belt: 0,
        arms: [{ el: [-.285, 1.5, .03], wr: [-.026, 1.765, .07], dir: [.06, 1, 0], nrm: [1, 0, .5], hand: "open" }, { el: [.285, 1.5, .03], wr: [.026, 1.765, .07], dir: [-.06, 1, 0], nrm: [-1, 0, .5], hand: "open" }],
        legs: [{ kn: [-.36, .64, .13], an: [.0, .58, .17], bare: 1, toe: [.45, -1, -.05], up: [.2, .1, 1] }, { kn: [.085, .49, .06], an: [.06, .075, .035], bare: 1, toe: [.12, -.5, .85], up: [0, .85, .5] }] });
      ribs(S, b, 1); S.group("cloth", [.0, 1.44, .16], UP, OUT, 1, .02).box([.02, -.13, .05], [.05, .15, .02], .015, .02, PLEAT); deer(S, [-.66, .575, .15], 1, .95); deer(S, [.68, .575, .15], -1, .8); pot(S, [.36, .575, .2], .8);
    },
    back(x, y) { // no temple round him: only the mountain, split by a river, and the sky
      let z = -.02 + .05 * fbm(x * 2.3 + 4, y * 1.7, 3) + .07 * ss(.42, .8, abs(x) + .08 * vn(y * 3, 2)); z += ss(.35, .55, abs(x)) * abs(((x * 2.3 + vn(y * 2, 1) * .5) % 1 + 1) % 1 - .5) * .02;
      for (const q of [-1, 1]) { const rx = q * (.46 + .05 * sin(y * 5 + q)), d = abs(x - rx); if (d < .07 && y > .56 && y < 2.2) z = mix(z, .01 + .014 * pow(abs(sin((x - rx) * 95 + sin(y * 14 + q) * 1.1)), 1.2), ss(.07, .05, d)); }
      for (const q of [-1, 1]) { const d = abs(x - q * .755 - .02 * sin(y * 13)); if (d < .034 && y > .56 && y < 1.4) z = max(z, .05 + .035 * ridge2(d, .034) + .004 * sin(y * 90 + x * 120)); }
      for (const [tx, ty, R] of [[-.74, 1.42, .2], [.76, 1.3, .18], [-.82, 1.72, .17], [.83, 1.62, .16], [-.64, 1.64, .13], [.65, 1.5, .12]]) { const r = hypot(x - tx, (y - ty) * 1.15); if (r < R) z = max(z, .07 + .05 * sqrt(1 - r * r / R / R) + .022 * leaves(x, y, .062)); }
      const s = hypot(x + .55, y - 2.28); if (s < .2) z = max(z, .03 + (s < .12 ? .05 * sqrt(1 - pow(s / .125, 2)) + .01 : .03 * pow(abs(cos(atan2(y - 2.28, x + .55) * 9)), .7) * ss(.2, .13, s)));
      const m = hypot(x - .55, y - 2.28), m2 = hypot(x - .59, y - 2.325); if (m < .15) z = max(z, m2 > .112 ? .085 - .02 * m2 : .035); if (abs(m - .165) < .01) z = max(z, .05);
      const c = y - 2.06 - .03 * sin(x * 14); if (c > -.06 && c < .04 && abs(x) > .3 && abs(x) < .85) z = max(z, .035 + .02 * sin((c + .06) * 31) + .008 * cos(x * 60)); return z;
    } },
  { // BHARADVAJA: the teacher, palm leaves in hand, his pupils at his knees
    make(S) {
      body(S, { at: [0, .84, .16], s: 1.16, ...seatPose, stout: 1.12, lean: 1.02, head: { at: [0, .675, .04], pitch: -.06 }, hair: "coil", coils: 3, wide: .064, beard: "broad", bl: .12, beads: 2, legs: lotusLegs,
        arms: [{ el: [-.3, .19, .09], wr: [-.2, .335, .21], dir: [.02, 1, .08], hand: "mudra" }, { el: [.31, .2, .06], wr: [.18, .175, .25], dir: [-1, .06, .1], nrm: [0, .8, .6], hand: "open" }] });
      book(S, [.08, .84 + .235 * 1.16, .16 + .3 * 1.16], [.05, .8, .6], [0, -.5, .85], 1.08); pupil(S, -.7, -1); pupil(S, .7, 1);
    },
    back(x, y) {
      const hw = .7, ya = 1.6, e = archSD(x, y, hw, ya, "tre"), u = archU(x, y, .8, ya), X = abs(x); let z;
      if (e < 0) { z = -.03 + haloAt(x, y, 0, 1.67, .3, "rays") + .015 * canopy(x, y, .125) * ss(.37, .42, hypot(x, y - 1.67)) * ss(1.46, 1.5, y); if (y < 1.45) { if (X < .5 && y > 1.36) z = max(z, .05 + .012 * petals(x, 1.45 - y, .06, .08)); else if (X < .47) z = max(z, .02 + gem(x + floor(y / .07) * .0525, ((y / .07) % 1 - .5) * .07, .035, .07)); } }
      else z = bands(e, u, [beadBand(.03, .06, .011), petalBand(.06, .07), fillet(.012, .11), gemBand(.05, .095), vineBand(.08, .085), fillet(.014, .1)]) ?? -9;
      if (y < 1.72 && y > .56) { const p = max(pillar(x, y, -.9, .56, 1.72, .058), pillar(x, y, .9, .56, 1.72, .058)); if (p > 0) z = max(z, .06 + p); else if (X > .7) z = min(max(z, 0), .03); }
      if (y > .56 && y < .615 && abs(X - .7) < .2) z = max(z, .2 + .01 * sin((y - .56) * 110));
      if (y > .56 && y < .86 && X < .5) { const q = y - .56, f = (((x / .125) % 1 + 1) % 1 - .5) * .125; z = max(z, q < .05 ? .24 : q < .18 ? .2 + (abs(f) < .048 ? .02 * (petalsRound(f, q - .115, .045, 8) + .3) : .02) : q < .21 ? .235 : .2 + .035 * petals(x, q - .21, .07, .09)); } return z;
    } },
  { // VISHVAMITRA: the king who became a seer; tall, broad, staff in hand
    make(S) {
      body(S, { at: [0, .575, .14], s: .97, pelvis: [.045, .9, .0], chest: [-.012, 1.19, .005], roll: .08, lean: 1.12, stout: 1.02, head: { at: [-.045, 1.515, .035], roll: -.07, yaw: .12 }, hair: "tall", bun: .12, beard: "broad", bl: .13, beads: 3,
        arms: [{ el: [-.35, 1.03, .05], wr: [-.315, 1.215, .16], dir: [.05, 1, .05], hand: "open" }, { el: [.36, 1.09, .02], wr: [.405, 1.295, .13], dir: [.35, 1, .1], nrm: [-.2, 0, 1], hand: "fist" }],
        legs: [{ kn: [-.07, .49, .08], an: [-.065, .075, .03], bare: 1, toe: [-.35, -.5, .8], up: [0, .85, .5] }, { kn: [.185, .5, .11], an: [.2, .075, .045], bare: 1, toe: [.4, -.5, .8], up: [0, .85, .5] }] });
      const c = S.group("cloth", [.045 * .97, .575 + .9 * .97, .17], UP, OUT, .97, .02); c.box([0, -.3, .085], [.05, .3, .016], .014, .02, PLEAT); c.box([0, -.63, .082], [.075, .045, .016], .014, .05, PLEAT);
      for (const q of [-1, 1]) { c.line([[q * .15, .03, .06], [q * .2, -.14, .07], [q * .225, -.36, .06], [q * .25, -.5, .05]], .024, .034, .03, PLEAT); c.line([[q * .13, .0, .1], [q * .05, -.11, .14], [-q * .05, -.12, .14]], .012, .012, .01, PLEAT); }
      const st = S.group("staff", [.444, .57, .3], [-.02, 1, 0], OUT, 1, .004); st.cap([0, 0, 0], [0, 1.5, 0], .0155, .0145, .002, PLAIN); for (const y of [.35, .72, 1.02, 1.48]) st.ring([0, y, 0], .016, .007, .002, PLAIN); st.egg([0, 1.54, 0], [.034, .04, .034], .004, PLAIN); st.egg([0, 1.59, 0], [.022, .032, .022], .006, PLAIN); pot(S, [-.43, .575, .2], 1.1);
    },
    back(x, y) {
      const hw = .68, e = archSD(x, y, hw, 2.5, "flat"), X = abs(x); let z = e < 0 ? -.03 : .05;
      if (e < 0) { const a = hypot(x / .42, (y - 1.7) / .62), u = atan2(x / .42, (y - 1.7) / .62) * .5; if (a < 1.2 && y > .56) z = a < .86 ? .0 : max(.012, .04 * flameEdge(u, (a - .86) * .5, PI / 50, .17)); z += .014 * canopy(x, y, .13) * ss(1.2, 1.28, a) * ss(1.45, 1.55, y); if (X > .58) z = max(z, .05 + rowBeads(y, X - .62, .034, .013)); }
      const p = max(pillar(x, y, -.8, .56, 2.2, .08), pillar(x, y, .8, .56, 2.2, .08)); if (p > 0) z = max(z, .06 + p);
      if (y > 2.2 && X < .95) { const q = y - 2.2; z = q < .03 ? .17 : q < .075 ? .15 + rowBeads(x, q - .052, .035, .015) : q < .19 ? .14 + .026 * scroll(x, q - .1325, .054) : q < .21 ? .175 : q < .3 ? .15 + .03 * petals(x, .3 - q, .075, .09) : .2; }
      const l = hypot(x, y - 2.41); if (l < .125) z = max(z, l > .105 ? .2 : .16 + .045 * petalsRound(x, y - 2.41, .105, 10)); return z;
    } },
  { // GAUTAMA: old and thin, knees bound with the yoga band, lost in meditation under a banyan
    open: 1,
    make(S) {
      const b = body(S, { at: [0, .84, .14], s: 1.2, pelvis: [0, .1, 0], chest: [0, .365, .0], lean: .9, stout: .8, old: 1, head: { at: [0, .665, .06], pitch: .16 }, hair: "coil", coils: 2, wide: .076, beard: "long", bl: .27, beads: 1, belt: 0,
        arms: [{ el: [-.33, .29, .13], wr: [-.315, .325, .345], dir: [-.1, -.85, .35], nrm: [0, .35, 1], hand: "rest" }, { el: [.33, .29, .13], wr: [.315, .325, .345], dir: [.1, -.85, .35], nrm: [0, .35, 1], hand: "rest" }],
        legs: [{ kn: [-.275, .265, .235], an: [.055, .045, .25], bare: 1, toe: [1, -.12, .1], up: [0, .6, 1] }, { kn: [.275, .265, .235], an: [-.05, .05, .29], bare: 1, toe: [-1, -.12, .1], up: [0, .6, 1] }] });
      ribs(S, b, 1.2); const y = S.group("band", [0, .84, .14], UP, OUT, 1.2, .004); for (const d of [-.024, -.008, .008, .024]) y.line([[-.335, .225 + d, .18], [-.29, .222 + d, .285], [-.2, .212 + d, .315], [0, .2 + d, .3], [.2, .212 + d, .315], [.29, .222 + d, .285], [.335, .225 + d, .18]], .0105, .0105, .002, PLAIN);
      pot(S, [.62, .6, .2], 1.1); const t = S.group("tree", [0, 0, 0], UP, OUT, 1, .02);
      for (const q of [-1, 1]) { t.line([[q * .86, .56, .03], [q * .8, .95, .04], [q * .86, 1.35, .04], [q * .74, 1.75, .06], [q * .4, 2.08, .07], [0, 2.2, .07]], .085, .04, .03, WRAP); t.line([[q * .97, .56, .02], [q * .92, 1, .03], [q * .84, 1.5, .03]], .04, .03, .03, WRAP); t.line([[q * .72, .57, .04], [q * .78, .85, .05]], .05, .03, .04, WRAP); for (const [a, l] of [[.56, 1.5], [.64, 1.28], [.5, 1.72]]) t.line([[q * a, 2.02, .06], [q * (a + .015), mix(2, l, .5), .045], [q * (a - .01), l, .03]], .015, .008, .01, WRAP); }
    },
    back(x, y) {
      let z = -.03 + .03 * fbm(x * 2, y * 2 + 7, 3), c = -1; for (let i = -4; i <= 4; i++) { const r = hypot(x - i * .225, (y - 2.25 + .05 * abs(i) - .06 * (i & 1)) * 1.05); if (r < .23) c = max(c, sqrt(1 - r * r / .053)); } if (c > 0) z = max(z, .05 + .09 * c + .034 * leaves(x, y, .078));
      if (y > .56 && y < .86) { const q = y - .56; if (abs(x) < .6 - q * .12) { z = max(z, .21 + .02 * fbm(x * 7, y * 7, 3)); if (q > .2) z += .012 * pow(abs(sin(x * 120 + sin(x * 9) * 4)), 1.5) - .004; } }
      const r = hypot(x, y - 1.66); if (r < .27) z = max(z, r > .235 ? .03 + rowBeads(atan2(x, y - 1.66) * .25, r - .25, .5 * PI / 46, .014) : .018); return z;
    } },
  { // JAMADAGNI: one knee raised beside the fire altar, locks flying, pouring the offering
    make(S) {
      body(S, { at: [.2, .7, .16], s: 1.2, pelvis: [0, .1, 0], chest: [-.02, .37, .012], roll: -.09, lean: 1.02, stout: .96, head: { at: [-.055, .67, .045], yaw: -.42, roll: -.05, pitch: .04 }, hair: "loose", beard: "forked", bl: .15, beads: 2,
        arms: [{ el: [-.33, .36, .15], wr: [-.47, .26, .27], dir: [-.75, .1, .3], nrm: [.1, .3, 1], hand: "fist" }, { el: [.33, .24, .03], wr: [.36, .12, .2], dir: [.2, -.85, .4], hand: "rest" }],
        legs: [{ kn: [-.235, .345, .235], an: [-.205, .015, .2], bare: 1, toe: [-.35, -.5, .8], up: [0, .85, .5] }, { kn: [.4, .075, .13], an: [.0, .05, .25], toe: [-1, -.05, 0], up: [0, .5, 1] }] });
      const l = S.group("ladle", [.2 - .52 * 1.2, .7 + .285 * 1.2, .16 + .31 * 1.2], [-.95, .16, -.1], OUT, 1, .004); l.cap([0, -.16, 0], [0, .2, 0], .0115, .011, .002, PLAIN); l.egg([0, .225, 0], [.03, .042, .022], .008, PLAIN);
      const a = S.group("axe", [.8, .565, .17], [-.05, 1, 0], OUT, 1, .004); a.egg([.075, .9, 0], [.1, .12, .02], .01, PLAIN); a.egg([.06, 1.04, 0], [.08, .06, .05], .01, CUT); a.egg([.06, .76, 0], [.08, .06, .05], .01, CUT); a.cap([0, 0, 0], [0, 1.02, 0], .019, .0165, .002, PLAIN); a.box([0, .9, 0], [.03, .05, .026], .005, .004); for (const y of [.15, .5, .78]) a.ring([0, y, 0], .019, .006, .002, PLAIN); pot(S, [-.33, .565, .24], .8);
    },
    back(x, y) {
      const hw = .86, ya = 1.55, e = archSD(x, y, hw, ya, "round"), u = archU(x, y, hw, ya); let z;
      if (e < 0) { z = -.03 + haloAt(x, y, .13, 1.5, .27, "flames") + .014 * canopy(x, y, .14) * ss(.36, .42, hypot(x - .13, y - 1.5)) * ss(1.05, 1.5, y) * ss(-.06, -.1, e); if (e > -.08 && y > .56) z = max(z, .02 + rowBeads(u, e + .04, .04, .016)); } else z = e < .2 ? .03 + .075 * flameEdge(u, e, .105, .19) : -9;
      const X = abs(x + .66), q = y - .56; if (q > 0 && q < .34) { const w = .25 - (q > .07 ? .03 : 0) - (q > .15 ? .035 : 0) + (q > .27 ? .05 : 0); if (X < w) z = max(z, q < .07 ? .3 : q < .15 ? .27 : q < .27 ? .235 + 1.6 * gem(x, q - .21, .05, .1) : .285 + rowBeads(x, q - .3, .035, .013)); }
      if (y > .88 && y < 1.5) { const h = (y - .88) / .62; let f = 0; for (const [o, H, w, s] of [[0, 1, .15, 1], [-.1, .66, .09, 2], [.1, .72, .09, 3], [-.15, .42, .06, 4], [.155, .46, .06, 5]]) { const t = h / H; if (t > 1) continue; const c = -.66 + o * (1 - t * .35) + .035 * sin(t * 6 + s) * t, b = w * pow(1 - t, .75) * (.75 + .6 * sin(min(1, t * 1.9 + .25) * PI * .5)), d = abs(x - c) / max(.004, b); if (d < 1) f = max(f, (.45 + .55 * sqrt(1 - d * d)) * (1 - .25 * t) - .22 * pow(abs(sin((x - c) / b * 3.1 + sin(h * 12))), 5)); } if (f > 0) z = max(z, .04 + .15 * f); }
      if (y > .56 && y < .72 && x > -.28 && x < .74) z = max(z, y < .6 ? .27 : .23 + .03 * petals(x, y - .6, .085, .11)); return z;
    } },
  { // VASISHTHA: the elder on his high seat beneath a parasol, Nandini resting at his feet
    make(S) {
      body(S, { at: [.04, 1.1, .2], s: 1.12, pelvis: [0, .1, 0], chest: [0, .375, 0], stout: 1.04, lean: 1, old: 1, head: { at: [0, .685, .035], pitch: -.03 }, hair: "tall", bun: .115, beard: "long", bl: .24, beads: 2,
        arms: [{ el: [-.315, .2, .08], wr: [-.27, .365, .19], dir: [.03, 1, .05], hand: "mudra" }, { el: [.315, .21, .06], wr: [.235, .145, .28], dir: [-.2, -.75, .5], hand: "rest" }],
        legs: [{ kn: [-.175, .085, .25], an: [-.12, -.345, .2], bare: 1, toe: [-.25, -.5, .85], up: [0, .85, .5] }, { kn: [.175, .085, .25], an: [.12, -.345, .2], bare: 1, toe: [.25, -.5, .85], up: [0, .85, .5] }] });
      cow(S, [-.6, .575, .19], 1, .72); S.group("cloth", [.04, 1.14, .46], UP, OUT, 1, .015).box([0, -.2, -.02], [.055, .2, .016], .012, .02, PLEAT);
      const d = S.group("danda", [.64, .565, .2], [.02, 1, 0], OUT, 1, .004); d.cap([0, 0, 0], [0, 1.4, 0], .017, .0155, .002, PLAIN); for (let i = 1; i < 8; i++) d.ring([0, i * .18, 0], .0165, .0055, .002, PLAIN); d.box([.0, 1.43, 0], [.05, .008, .012], .004, .004); d.egg([0, 1.46, 0], [.02, .03, .02], .004, PLAIN); pot(S, [.8, .565, .2], 1.1);
    },
    back(x, y) {
      const hw = .84, ya = 1.46, e = archSD(x, y, hw, ya, "ogee"), u = archU(x, y, hw, ya), X = abs(x - .04); let z;
      if (e < 0) { z = -.03 + .018 * canopy(x, y, .12) * ss(1.2, 1.35, y); if (X < .36 && y > .9 && y < 1.62) { const b = min(.36 - X, 1.62 - y); z = b < .05 ? .065 + rowBeads(.36 - X < 1.62 - y ? y : x, b - .025, .032, .0125) : .045; } const h = haloAt(x, y, .04, 1.87, .22, "petals"); if (h > 0) z = max(z, .02 + h); }
      else z = bands(e, u, [beadBand(.032, .07, .012), vineBand(.09, .08), fillet(.014, .115), petalBand(.05, .095)]) ?? -9;
      const p = (y - 2.2) / .17; if (p > 0 && p < 1 && X < .4 * sqrt(1 - p * p * .95)) z = max(z, .12 + .07 * sqrt(1 - p * p) - .014 * pow(abs(sin(X / sqrt(1.02 - p * p) * 34)), 6)); if (y > 2.15 && y < 2.205 && X < .41) z = max(z, .19 + rowBeads(x, y - 2.185, .034, .013)); if (hypot(X, (y - 2.4) * .8) < .03) z = max(z, .17);
      if (y > .56 && y < 1.14 && X < .46) { const q = y - .56, w = q < .1 ? .3 : q > .5 ? .46 : .4; if (X < w) z = max(z, q < .03 ? .4 : q < .1 ? .37 + .03 * petals(x, q - .03, .07, .07) : q > .55 ? .3 : q > .5 ? .28 + rowBeads(x, q - .525, .036, .014) : q > .44 ? .25 + .02 * petals(x, .5 - q, .06, .06) : X > .3 ? .24 + .02 * scroll(q, X - .35, .045) : .15); } return z;
    } },
];

// ---- From clay to stone ----
self.onmessage = ({ data: { k, W, H, text } }) => {
  const S = studio(), work = WORKS[k]; work.make(S); const G = S.G, px = PW / W, X0 = -PW / 2, Z = new Float32Array(W * H), who = new Int16Array(W * H).fill(-1);
  const near = (q, x, y, z) => {
    const X = x - q.a[0], Y = y - q.a[1], Q = z - q.a[2];
    if (q.c === 1) { const d = q.d, l = dot(d, d), t = l ? clamp((X * d[0] + Y * d[1] + Q * d[2]) / l) : 0; q.t = t; const a = X - d[0] * t, b = Y - d[1] * t, c = Q - d[2] * t; return sqrt(a * a + b * b + c * c) - mix(q.r0, q.r1, t); }
    if (q.c === 2) return hypot(hypot(X, Q) - q.R, Y) - q.r;
    if (q.c === 3) { const a = abs(X) - q.r[0] + q.e, b = abs(Y) - q.r[1] + q.e, c = abs(Q) - q.r[2] + q.e; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - q.e; }
    const r = q.r, a = X / r[0], b = Y / r[1], c = Q / r[2], k0 = sqrt(a * a + b * b + c * c), e = a / r[0], f = b / r[1], g = c / r[2], k1 = sqrt(e * e + f * f + g * g); return k1 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1;
  };
  const chisel = (g, q, x, y, z) => {
    const t = q.tag, l = q.c === 1 ? (q.t || 0) * hypot(...q.d) : hypot(x, y * 1.3);
    if (t === HAIR) return q.c === 1 ? .0017 * sin(l * 420 + atan2(y - q.a[1], x - q.a[0]) * 2) : .0017 * sin(atan2(x, z) * 30 + y * 240);
    if (t === BEARD) return .0013 * sin((x + sin(y * 46) * .0055) * 900) + .0008 * sin((x - sin(y * 31) * .007) * 410);
    if (t === CLOTH) return .0021 * pow(abs(sin(l * 128)), .55) - .0021 + .0016 * sin(l * 32);
    if (t === PLEAT) return .0045 * pow(abs(sin((x - (q.c === 1 ? q.a[0] + q.d[0] * q.t : 0)) * 115 / (1 + max(0, -y) * .5))), .6) - .0045;
    if (t === SCALES) { const L = atan2(x, z + .02) * 14, v = y * 34, f = sin((L + v) * 1.55), e = sin((L - v) * 1.55); return -.0042 * max(pow(1 - abs(f), 5), pow(1 - abs(e), 5)) + .0025 * abs(f * e); }
    if (t === SHELL) { const u = atan2(x, .07) * 7, v = y * 34, c = abs(((u + (floor(v) & 1) * .5) % 1 + 1) % 1 - .5), d = abs((v % 1 + 1) % 1 - .5); return -.006 * max(ss(.4, .48, c), ss(.38, .47, d)) + .004 * (1 - max(c, d) * 2); }
    if (t === WRAP) return g.name === "tree" ? .006 * sin(x * 120 + sin(y * 11) * 3 + z * 60) + .004 * vn(x * 60, y * 14) : -.0014 * pow(max(0, sin((y - x * x * 4) * 190)), 6); return 0;
  };
  // which forms can touch which patch of the stone
  const BL = 12, gx = Math.ceil(W / BL), lists = new Map(), bound = G.map((g) => g.L.map((q) => { const e = q.c === 1 ? addv(q.a, q.d, .5) : q.a, r = (q.c === 1 ? hypot(...q.d) / 2 + max(q.r0, q.r1) : q.c === 2 ? q.R + q.r : q.c === 3 ? hypot(...q.r) : max(...q.r)) + q.k * 1.5 + .012; return [g.o[0] + g.s * (e[0] * g.x[0] + e[1] * g.y[0] + e[2] * g.z[0]), g.o[1] + g.s * (e[0] * g.x[1] + e[1] * g.y[1] + e[2] * g.z[1]), r * g.s + g.k]; }));
  const listAt = (i, j) => { const a = floor(i / BL) + gx * floor(j / BL); let l = lists.get(a); if (l) return l; const cx = X0 + (floor(i / BL) + .5) * BL * px, cy = (floor(j / BL) + .5) * BL * px, h = BL * px * .72; l = []; G.forEach((g, n) => { const L = g.L.filter((q, m) => hypot(bound[n][m][0] - cx, bound[n][m][1] - cy) < bound[n][m][2] + h); if (L.some((q) => q.tag !== CUT)) l.push([g, L, n]); }); lists.set(a, l); return l; };
  let won = -1; const field = (list, x, y, z) => {
    let D = 9, wb = 9; won = -1;
    for (const [g, L, n] of list) {
      const dx = x - g.o[0], dy = y - g.o[1], dz = z - g.o[2], u = (dx * g.x[0] + dy * g.x[1] + dz * g.x[2]) / g.s, v = (dx * g.y[0] + dy * g.y[1] + dz * g.y[2]) / g.s, w = (dx * g.z[0] + dy * g.z[1] + dz * g.z[2]) / g.s; let d = 9, best = 9, bq = null;
      for (const q of L) { const e = near(q, u, v, w); if (q.tag === CUT) { const h = clamp(.5 - .5 * (d + e) / q.k); d = mix(d, -e, h) + q.k * h * (1 - h); continue; } if (e < best) { best = e; bq = q; } const h = clamp(.5 + .5 * (e - d) / q.k); d = mix(e, d, h) - q.k * h * (1 - h); }
      if (bq && abs(d) < .03) d += chisel(g, bq, u, v, w); d *= g.s; if (d < wb) { wb = d; won = n; } const h = clamp(.5 + .5 * (d - D) / g.k); D = mix(d, D, h) - g.k * h * (1 - h);
    } return D;
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = i + j * W, x = X0 + (i + .5) * px, y = (j + .5) * px, X = abs(x), r = rock(x, y) + tool(x, y), p = plinth(x, y, .86, k), edge = min(.985 - X, 2.62 - .5 * max(0, X - .45) - y) + .05 * fbm(x * 5 + k, y * 5, 3); let b = work.back(x, y);
    if (b < -5 || y < .56) b = r; else if (work.open) b = mix(r, b, ss(0, .16, min(.95 - X, 2.52 - y))); b = max(b, p); b = mix(b, r - .02, ss(.07, 0, edge)); b -= 1.15 * pow(ss(.06, -.16, edge), 1.4); Z[o] = b;
    const l = listAt(i, j); if (!l.length) continue; let z = .66; for (let n = 0; n < 90 && z > b - .03; n++) { const d = field(l, x, y, z); if (d < .0006) break; z -= max(.0006, d * .78); }
    if (z > b - .03) { const h = clamp(.5 + .5 * (z - b) / .014); Z[o] = mix(b, z, h) + .014 * h * (1 - h); if (z > b) { field(l, x, y, z); who[o] = won; } }
  }
  // ornament laid on the body: beads, cords, jewels
  const base = Z.slice(), cell = (x, y) => [floor((x - X0) / px), floor(y / px)], nameAt = (x, y) => { const [a, b] = cell(x, y), n = a < 0 || b < 0 || a >= W || b >= H ? -1 : who[a + b * W]; return n < 0 ? "" : G[n].name; }, zAt = (x, y) => { const [a, b] = cell(x, y); return base[a + b * W]; };
  const splat = (x, y, R, f) => { const [a, b] = cell(x, y), n = Math.ceil(R / px) + 1; for (let j = max(0, b - n); j <= min(H - 1, b + n); j++) for (let i = max(0, a - n); i <= min(W - 1, a + n); i++) { const d = hypot(X0 + (i + .5) * px - x, (j + .5) * px - y); if (d < R) f(i + j * W, d); } };
  for (const d of S.decals) {
    if (d.t === "gem") { const [x, y] = d.p; if (!d.on.test(nameAt(x, y))) continue; const z = zAt(x, y); splat(x, y, d.r, (o, e) => { const v = e / d.r; Z[o] = max(Z[o], z + d.r * (v < .55 ? .5 * sqrt(1 - v * v / .31) + .22 : v > .62 ? .34 : .12)); }); continue; }
    const pts = d.pts, len = pts.slice(1).reduce((a, p, i) => a + hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0), gap = d.t === "beads" ? len / Math.max(1, Math.round(len / (d.r * 2.06))) : d.r * .4; let far = 0, next = 0;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = hypot(b[0] - a[0], b[1] - a[1]); while (next <= far + l + 1e-6) { const t = l ? (next - far) / l : 0, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t); next += gap; if (!d.on.test(nameAt(x, y))) continue; const z = zAt(x, y); splat(x, y, d.r, d.t === "beads" ? (o, e) => { Z[o] = max(Z[o], z + sqrt(d.r * d.r - e * e) * .95 - d.r * .05); } : (o, e) => { const c = 1 - e * e / d.r / d.r; Z[o] = max(Z[o], base[o] + d.h * (d.soft ? c * c : sqrt(c))); }); } far += l; }
  }
  if (text) for (let i = 0; i < W * H; i++) Z[i] -= text[i] * .0105; // the name, cut with a chisel
  // centuries: edges rounded, the skin of the stone pitted, here and there a flake gone
  const soft = (A, r) => { const t = new Float32Array(W * H), O = new Float32Array(W * H), w = [], R = Math.ceil(r * 2); let n = 0; for (let i = -R; i <= R; i++) { const e = exp(-i * i / (1.43 * r * r)); w.push(e); n += e; } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = 0; for (let q = -R; q <= R; q++) v += A[clamp(i + q, 0, W - 1) + j * W] * w[q + R]; t[i + j * W] = v / n; } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = 0; for (let q = -R; q <= R; q++) v += t[i + clamp(j + q, 0, H - 1) * W] * w[q + R]; O[i + j * W] = v / n; } return O; };
  const S1 = soft(Z, max(1, Math.round(.0024 / px))), S2 = soft(Z, max(1, Math.round(.011 / px)));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = i + j * W, x = X0 + i * px, y = j * px, X9 = abs(x), worn = clamp(.35 + .75 * fbm(x * 2.6 + k * 7, y * 2.6, 3)), prow = clamp((Z[o] - S2[o]) / .012), fine = who[o] >= 0 && /head|hand/.test(G[who[o]].name) ? .35 : 1, letter = text && text[o] > .02; let z = mix(Z[o], S1[o], (.2 + .5 * worn) * fine);
    if (!letter) z -= prow * worn * .0035 * fine; z += (fbm(x * 38, y * 38, 3) * .0016 + fbm(x * 130, y * 130, 2) * .0007) * (fine < 1 ? .45 : 1);
    if (fine === 1) { const ch = fbm(x * 7.5 + k * 3.1, y * 7.5 + 11, 4); const sign = abs(y - .25) < .14 && X9 < .78; if (ch > .41 && !sign) z -= ss(.41, .47, ch) * .011 * (.6 + prow); const cr = abs(fbm(x * 2.2 + k * 5, y * 1.7 + 3, 5)); if (cr < .004 && !sign && fbm(x + 4, y * 1.3 + k, 2) > .2) z -= .006 * (1 - cr / .004); }
    const pit = vn(x * 210, y * 210); if (pit > .72) z -= .0022 * fine * (pit - .72) / .28; Z[o] = z;
  }
  // shade gathered in the hollows
  const A = new Float32Array(W * H), dirs = Array.from({ length: 14 }, (_, i) => [cos(i / 7 * PI), sin(i / 7 * PI)]), steps = [.004, .009, .017, .03, .05, .08, .125, .19];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const z = Z[i + j * W]; let a = 0; for (const [dx, dy] of dirs) { let m = 0; for (const s of steps) { const I = clamp(Math.round(i + dx * s / px), 0, W - 1), J = clamp(Math.round(j + dy * s / px), 0, H - 1), q = (Z[I + J * W] - z) / s; if (q > m) m = q; } a += 1 - m / sqrt(1 + m * m); } A[i + j * W] = a / 14; }
  self.postMessage({ k, Z, A }, [Z.buffer, A.buffer]);
};
