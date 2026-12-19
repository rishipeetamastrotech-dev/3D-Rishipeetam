// Rishipeetam: the seven rishis of the cave, sculpted in code. Needs vendor/three.min.js (window.THREE).
// Each figure is one block of "clay": rounded forms melted together, then skinned once when the cave is built.
window.makeRishis = (T, small) => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  // Order of the traditional verse. Figures face +z; their right hand is at -x.
  const RISHIS = [
    { te: "కశ్యప", en: "KASHYAPA", right: "bless", left: "lap", beard: 1, bun: 1, pot: 1, stout: 1.06 },
    { te: "అత్రి", en: "ATRI", right: "lap", left: "lap", beard: .75, bun: 1.25, pot: 0, stout: .95, locks: 1 },
    { te: "భరద్వాజ", en: "BHARADVAJA", right: "knee", left: "book", beard: .9, bun: .9, pot: 0, stout: 1 },
    { te: "విశ్వామిత్ర", en: "VISHVAMITRA", right: "bless", left: "staff", beard: .85, bun: 1.35, pot: -1, stout: 1.1, locks: 1 },
    { te: "గౌతమ", en: "GAUTAMA", right: "knee", left: "knee", beard: 1.25, bun: .8, pot: 0, stout: .94 },
    { te: "జమదగ్ని", en: "JAMADAGNI", right: "mala", left: "knee", beard: 1.05, bun: 1.15, pot: 1, stout: 1, locks: 1 },
    { te: "వసిష్ఠ", en: "VASISHTHA", right: "bless", left: "book", beard: 1.35, bun: 1.1, pot: 1, stout: 1.03 },
  ];

  const sculptor = (post, small) => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, SKIN = 0, HAIR = 1, BEARD = 2, CLOTH = 3, CUT = 4;
  const clay = (o) => {
    const L = [], S = o.stout;
    const cap = (a, b, r0, r1, k, tag = SKIN) => L.push({ c: 1, a, b, r0, r1, k, tag, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] });
    const egg = (a, r, k, tag = SKIN) => L.push({ c: 0, a, r, k, tag });
    const two = (f) => { f(-1); f(1); };
    // seat, legs folded in the lotus, cloth drawn over them
    egg([0, .13, -.02], [.165 * S, .12, .13], .05, CLOTH); egg([0, .05, .12], [.23, .06, .16], .05, CLOTH);
    two((s) => { cap([s * .085, .11, -.01], [s * .325, .078, .145], .092, .07, .05, CLOTH); cap([s * .325, .074, .15], [s * -.02, .075 + (s > 0 ? .035 : 0), .25], .066, .047, .03, CLOTH); });
    two((s) => { const y = .085 + (s > 0 ? .045 : .012); egg([s * -.1, y, .235], [.062, .025, .032], .014); for (let i = 0; i < 5; i++) egg([s * -(.148 + (i ? 0 : .006)), y + .002, .213 + i * .0115], [.013, .0075, .006], .006); });
    egg([0, .045, .255], [.085, .02, .06], .03, CLOTH); // the cloth's end, spread before him
    // body
    egg([0, .255, .012], [.128 * S, .125, .105 * S], .06); egg([0, .4, -.002], [.152 * S, .135, .1], .07); two((s) => { egg([s * .062, .435, .06], [.072, .05, .042], .035); cap([s * .05, .525, -.015], [s * .168 * S, .492, -.005], .05, .054, .05); });
    cap([0, .52, -.01], [0, .645, .005], .054, .047, .035);
    // head
    egg([0, .732, .004], [.0775, .088, .087], .03); egg([0, .672, .034], [.058, .05, .057], .03); egg([0, .757, .045], [.06, .036, .046], .03);
    two((s) => {
      egg([s * .041, .694, .068], [.024, .022, .018], .02); cap([s * .012, .7395, .0915], [s * .05, .741, .074], .0062, .0045, .01); // cheek, brow
      L.push({ c: 0, a: [s * .03, .7225, .094], r: [.0205, .0105, .0135], k: .009, tag: CUT }); egg([s * .0295, .7205, .0785], [.0175, .0098, .0115], .003); cap([s * .0135, .7165, .0885], [s * .0455, .7172, .0765], .0017, .0015, .002); // closed eyes
      egg([s * .081, .712, .006], [.0095, .029, .017], .006); egg([s * .0825, .679, .01], [.0085, .017, .0085], .006); // long ears
      egg([s * .0098, .6875, .103], [.0068, .0062, .0085], .005);
      cap([s * .005, .6745, .1025], [s * .036, .662, .087], .0115, .009, .004, BEARD); cap([s * .036, .662, .087], [s * .052, .618, .088], .009, .0035, .004, BEARD); // moustache
      cap([s * .062, .7, .04], [s * .04, .645, .058], .016, .022, .012, BEARD);
    });
    cap([0, .742, .092], [0, .694, .1075], .0062, .0098, .009); egg([0, .6915, .109], [.0092, .0085, .0088], .006); egg([0, .6625, .092], [.016, .0048, .009], .003);
    const bl = .6 - .17 * o.beard; cap([0, .648, .064], [0, mix(.65, bl, .45), .103], .046, .051, .02, BEARD); cap([0, mix(.65, bl, .42), .102], [.006, bl, .12], .05, .008, .02, BEARD); two((s) => cap([s * .034, .625, .078], [s * .03, bl + .07, .112], .026, .008, .012, BEARD));
    // matted hair: a close cap, coils wound on the crown, locks on the shoulders
    egg([0, .785, -.01], [.0835, .061, .0895], .008, HAIR); for (let i = -4; i <= 4; i++) cap([Math.sin(i * .34) * .08, .797 - Math.pow(Math.abs(i), 1.5) * .0052, -.004 + Math.cos(i * .34) * .073], [Math.sin(i * .34) * .03, .845, -.012 + Math.cos(i * .34) * .03], .008, .0085, .003, HAIR); egg([0, .72, -.045], [.076, .078, .054], .02, HAIR); two((s) => cap([s * .074, .755, .012], [s * .069, .7, .03], .011, .012, .01, HAIR));
    const B = o.bun, by = .833; for (let i = 0; i < 4; i++) { const k = i / 3, R = .047 * (1 - k * .62) * (.75 + .25 * B); L.push({ c: 2, a: [0, by + i * .0215 * B, -.018 + k * .006], R, r: .0185 * (1 - k * .3), k: .007, tag: HAIR }); egg([0, by + i * .0215 * B, -.018], [R, .018, R], .006, HAIR); }
    egg([0, by + .085 * B, -.012], [.017, .024, .017], .01, HAIR);
    if (o.locks) two((s) => { cap([s * .066, .735, -.03], [s * .085, .6, -.03], .02, .017, .012, HAIR); cap([s * .085, .6, -.03], [s * .098, .545, .035], .017, .014, .012, HAIR); cap([s * .098, .545, .035], [s * .088, .43, .092], .014, .006, .01, HAIR); });
    cap([0, .74, -.06], [0, .5, -.085], .055, .04, .03, HAIR);
    // arms and what they do
    const hold = { arms: [] };
    const arm = (s, el, wr) => { const sh = [s * .176 * S, .487, -.004]; hold.arms.push([sh, el]); cap(sh, el, .047, .0375, .02); cap(el, [mix(el[0], wr[0], .4), mix(el[1], wr[1], .4), mix(el[2], wr[2], .4)], .0375, .036, .014); cap([mix(el[0], wr[0], .4), mix(el[1], wr[1], .4), mix(el[2], wr[2], .4)], wr, .036, .0245, .014); };
    const open = (s, w, up) => { // an open palm; up = fingers raised
      const q = up ? (x, y, z) => [w[0] + x * s, w[1] + y, w[2] + z] : (x, y, z) => [w[0] + x * s, w[1] - y * .32 + z * .4, w[2] + y * .9];
      L.push({ c: 0, a: q(0, .043, .004), r: up ? [.037, .044, .0175] : [.036, .02, .043], k: .014, tag: SKIN });
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .0192, l = [.052, .06, .057, .045][s > 0 ? i : 3 - i]; cap(q(x, .075, .003), q(x * 1.12, .078 + l * .55, .004), .0106, .0098, .003); cap(q(x * 1.12, .078 + l * .55, .004), q(x * 1.16, .078 + l, up ? .007 : -.004), .0098, .0082, .003); }
      cap(q(-.03, .03, .008), q(-.056, .07, .014), .0125, .0095, .006);
    };
    [[-1, o.right], [1, o.left]].forEach(([s, pose]) => {
      if (pose === "lap") { const w = [s * .085, .155, .165]; arm(s, [s * .262 * S, .275, .035], w); egg([s * .035, .148 + (s > 0 ? .012 : 0), .2], [.052, .015, .03], .01); for (let i = 0; i < 4; i++) cap([s * .01, .148 + (s > 0 ? .016 : 0), .183 + i * .0135], [s * -.055, .15 + (s > 0 ? .016 : 0), .186 + i * .0125], .0078, .006, .003); cap([s * .05, .165, .215], [s * .006, .188, .222], .0095, .0065, .005); }
      if (pose === "knee") { const w = [s * .298, .175, .135]; arm(s, [s * .272 * S, .31, .03], w); open(s, w, false); }
      if (pose === "bless") { const w = [s * .215, .425, .165]; arm(s, [s * .272 * S, .285, .075], w); open(s, w, true); }
      if (pose === "mala") { const w = [s * .125, .4, .165]; arm(s, [s * .268 * S, .285, .075], w); egg([s * .095, .428, .18], [.03, .032, .021], .012); for (let i = 0; i < 4; i++) cap([s * (.1 - .003 * i), .452 - i * .016, .185], [s * .068, .448 - i * .016, .2], .0085, .0075, .003); hold.mala = [s * .07, .435, .205]; }
      if (pose === "staff") { const w = [s * .3, .375, .14]; arm(s, [s * .275 * S, .27, .02], w); egg([s * .318, .4, .165], [.026, .034, .026], .012); for (let i = 0; i < 4; i++) cap([s * .338, .422 - i * .016, .158], [s * .318, .42 - i * .016, .192], .0085, .008, .003); hold.staff = [s * .325, .4, .168]; }
      if (pose === "book") { const w = [s * .12, .2, .19]; arm(s, [s * .27 * S, .275, .05], w); egg([s * .075, .205, .215], [.045, .016, .032], .012); for (let i = 0; i < 4; i++) cap([s * .05, .2, .192 + i * .0145], [s * -.004, .197, .196 + i * .0145], .0082, .0068, .003); hold.book = [s * .045, .232, .212]; }
    });

    const near = (q, x, y, z) => {
      const X = x - q.a[0], Y = y - q.a[1], Z = z - q.a[2];
      if (q.c === 1) { const d = q.d, t = clamp((X * d[0] + Y * d[1] + Z * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2])), a = X - d[0] * t, b = Y - d[1] * t, c = Z - d[2] * t; return Math.sqrt(a * a + b * b + c * c) - mix(q.r0, q.r1, t); }
      if (q.c === 2) { const a = Math.sqrt(X * X + Z * Z) - q.R; return Math.sqrt(a * a + Y * Y) - q.r; }
      const a = X / q.r[0], b = Y / q.r[1], c = Z / q.r[2], k0 = Math.sqrt(a * a + b * b + c * c), e = a / q.r[0], f = b / q.r[1], g = c / q.r[2], k1 = Math.sqrt(e * e + f * f + g * g); return k1 < 1e-6 ? -Math.min(...q.r) : k0 * (k0 - 1) / k1;
    };
    const field = (list, x, y, z) => {
      let d = 9, tag = SKIN, best = 9;
      for (let i = 0; i < list.length; i++) {
        const q = list[i], e = near(q, x, y, z);
        if (q.tag === CUT) { const h = clamp(.5 - .5 * (d + e) / q.k); d = mix(d, -e, h) + q.k * h * (1 - h); continue; }
        if (e < best) { best = e; tag = q.tag; }
        const h = clamp(.5 + .5 * (e - d) / q.k); d = mix(e, d, 1 - h === 1 ? 1 : h === 1 ? 1 : h) ; if (h > 0 && h < 1) d -= q.k * h * (1 - h); else d = Math.min(d, e);
      }
      // the chisel: strands, coils and folds
      if (Math.abs(d) < .03) {
        if (tag === HAIR) d += y > .81 ? Math.sin(Math.atan2(x, z + .018) * 9 + y * 520) * .0017 : Math.sin(Math.atan2(x, z + .02) * 34 + Math.sin(y * 60) * 1.2) * .0015;
        else if (tag === BEARD) d += (Math.sin(x * 560 + Math.sin(y * 62) * 1.9 + z * 90) * .6 + Math.sin(x * 260 - Math.sin(y * 41 + 1) * 1.6) * .6) * .0021;
        else if (tag === CLOTH) { const r = Math.hypot(x, z - .02); d += Math.sin(r * 150 + Math.abs(x) * 40 - y * 60) * .0026 * smooth((r - .1) / .1); }
      }
      return d;
    };
    return { L, near, field, hold };
  };

  // Skin the clay: fine squares over the surface, finer still on the face
  const skin = ({ L, near, field }, x0, y0, z0, x1, y1, z1, h, out) => {
    const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, V = new Float32Array(nx * ny * nz), BL = 6, bx = Math.ceil(nx / BL), by = Math.ceil(ny / BL), bz = Math.ceil(nz / BL), lists = new Array(bx * by * bz), half = BL * h * .87;
    for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
      const cx = x0 + (i + .5) * BL * h, cy = y0 + (j + .5) * BL * h, cz = z0 + (k + .5) * BL * h, D = L.map((q) => near(q, cx, cy, cz)); let m = 9; L.forEach((q, n) => { if (q.tag !== CUT) m = Math.min(m, D[n]); });
      const far = m > half * 1.5 + .06, deep = m < -half * 1.6 - .03, list = far || deep ? null : L.filter((q, n) => D[n] < Math.max(m, 0) + half * 2.3 + q.k + .04); lists[i + bx * (j + by * k)] = list;
      for (let c = k * BL; c < Math.min(nz, (k + 1) * BL); c++) for (let b = j * BL; b < Math.min(ny, (j + 1) * BL); b++) for (let a = i * BL; a < Math.min(nx, (i + 1) * BL); a++) V[a + nx * (b + ny * c)] = list ? field(list, x0 + a * h, y0 + b * h, z0 + c * h) : far ? 1 : -1;
    }
    const id = new Int32Array(nx * ny * nz).fill(-1), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], g = new Float32Array(8), { P, N, A, I } = out;
    for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
      const o = a + nx * (b + ny * c); let inside = 0; for (let q = 0; q < 8; q++) { g[q] = V[o + (q & 1) + nx * ((q >> 1 & 1) + ny * (q >> 2))]; if (g[q] < 0) inside++; } if (!inside || inside === 8) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [p, q] of E) { if (g[p] < 0 === g[q] < 0) continue; const t = g[p] / (g[p] - g[q]); x += (p & 1) + ((q & 1) - (p & 1)) * t; y += (p >> 1 & 1) + ((q >> 1 & 1) - (p >> 1 & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++; }
      x = x0 + (a + x / n) * h; y = y0 + (b + y / n) * h; z = z0 + (c + z / n) * h;
      const list = lists[Math.floor(a / BL) + bx * (Math.floor(b / BL) + by * Math.floor(c / BL))] || L, e = h * .45, f = (X, Y, Z) => field(list, X, Y, Z);
      let u = f(x + e, y, z) - f(x - e, y, z), v = f(x, y + e, z) - f(x, y - e, z), w = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(u, v, w) || 1; u /= l; v /= l; w /= l;
      const ao = clamp(.18 + .5 * clamp(f(x + u * .012, y + v * .012, z + w * .012) / .012) + .4 * clamp(field(L, x + u * .05, y + v * .05, z + w * .05) / .05));
      id[o] = P.length / 3; P.push(x, y, z); N.push(u, v, w); A.push(ao);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
    for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
      const o = a + nx * (b + ny * c), s = V[o] < 0;
      if (s !== V[o + 1] < 0) quad(id[o - nx - nx * ny], id[o - nx * ny], id[o], id[o - nx], !s);
      if (s !== V[o + nx] < 0) quad(id[o - 1 - nx * ny], id[o - 1], id[o], id[o - nx * ny], !s);
      if (s !== V[o + nx * ny] < 0) quad(id[o - 1 - nx], id[o - nx], id[o], id[o - 1], !s);
    }
  };

  const shape = (o) => {
    const c = clay(o), out = { P: [], N: [], A: [], I: [] }, cut = .6; let h = small ? .0125 : .0072;
    skin(c, -.46, -.02, -.2, .46, cut + h * 2, .4, h, out); h = small ? .0072 : .0042; skin(c, -.16, cut - h, -.17, .16, 1.02, .19, h, out);
    return { P: new Float32Array(out.P), N: new Float32Array(out.N), A: new Float32Array(out.A), I: new Uint32Array(out.I) };
  };
  if (post) onmessage = (e) => { const g = shape(e.data); post(g, [g.P.buffer, g.N.buffer, g.A.buffer, g.I.buffer]); };
  return { clay, shape };
  };
  const { clay, shape } = sculptor(null, small), waiting = []; let hand = null;
  try { hand = new Worker(URL.createObjectURL(new Blob([`(${sculptor})(postMessage.bind(self), ${!!small})`], { type: "text/javascript" }))); hand.onmessage = (e) => { waiting.shift()[0](e.data); if (!waiting.length) hand.terminate(); }; hand.onerror = () => { hand = null; waiting.splice(0).forEach(([ok, o]) => ok(shape(o))); }; } catch { hand = null; }
  const sculpt = (o) => new Promise((ok) => { if (!hand) return setTimeout(() => ok(shape(o)), 30); waiting.push([ok, o]); hand.postMessage(o); setTimeout(() => { if (hand && waiting.length === RISHIS.length) { hand.terminate(); hand = null; waiting.splice(0).reduce((p, [done1, r]) => p.then(() => new Promise((n) => setTimeout(() => { done1(shape(r)); n(); }, 60))), Promise.resolve()); } }, 15000); }); // if the helper never answers, the page does the work itself

  const M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), new T.Vector3(sx, sy, sz));
  const put = (out, g, m, ao = 1) => { if (m) g.applyMatrix4(m); const o = out.P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { out.P.push(p.getX(i), p.getY(i), p.getZ(i)); out.N.push(n.getX(i), n.getY(i), n.getZ(i)); out.A.push(typeof ao === "function" ? ao(p.getX(i), p.getY(i), p.getZ(i)) : ao); } if (g.index) for (let i = 0; i < g.index.count; i++) out.I.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) out.I.push(o + i); };
  const done = ({ P, N, A, I }) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("ao", new T.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeBoundingSphere(); return g; };
  const fresh = () => ({ P: [], N: [], A: [], I: [] }), seg = small ? .5 : 1, bead = (r) => new T.SphereGeometry(r, small ? 6 : 10, small ? 5 : 8), lathe = (l, n = 28) => { const g = new T.LatheGeometry(l.map(([r, y]) => new T.Vector2(r, y)), Math.round(n * (small ? .6 : 1))); return g; };

  const figure = async (o) => {
    const g0 = await sculpt(o), c = clay(o), out = fresh();
    const on = (x, y) => { let z = .34; for (let i = 0; i < 120 && c.field(c.L, x, y, z) > .001; i++) z -= Math.max(.0015, c.field(c.L, x, y, z) * .7); return z; };
    // rudraksha beads, the sacred thread, earrings, armlets
    for (const [w, top, low, n, r] of [[.07, .555, .455, 30, .0082], [.098, .548, .345, 44, .0095]]) for (let i = 0; i < n; i++) { const t = (i + .5) / n * 2 - 1, x = w * Math.sin(t * 1.5) * (1 + .12 * (1 - t * t)), y = low + (top - low) * Math.pow(Math.abs(t), 1.9); put(out, bead(r), M(x, y, on(x, y) + r * .45), .85); }
    { const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26, x = mix(.105, -.118, t) * o.stout, y = mix(.535, .2, t); pts.push(new T.Vector3(x, y, on(x, y) + .003)); } const curve = new T.CatmullRomCurve3(pts); for (const s of [-.0042, .0042]) put(out, new T.TubeGeometry(curve, small ? 30 : 70, .0032, 5).translate(s, s * .6, 0), null, .9); }
    for (const s of [-1, 1]) { put(out, new T.TorusGeometry(.0135, .0042, 6, 18), M(s * .085, .655, .012, 1, 1, 1, 0, 1.2 * s), .9); }
    for (const [a, b] of c.hold.arms) { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), m = new T.Matrix4().compose(A.addScaledVector(d, .42), q, new T.Vector3(1, 1, 1)); for (let i = 0; i < 18; i++) { const t = i / 18 * 6.283; put(out, bead(.0078), m.clone().multiply(M(Math.cos(t) * .0455, 0, Math.sin(t) * .0455)), .85); } put(out, bead(.016), m.clone().multiply(M(0, .004, .046, 1, 1.3, .5)), .9); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; put(out, bead(.0062), M(Math.sin(a) * .058, .828, -.018 + Math.cos(a) * .058), .85); }
    const k = c.hold;
    if (k.mala) { const [x, y, z] = k.mala; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, X = x + Math.sin(a) * .032, Y = y - .085 + Math.cos(a) * .085; put(out, bead(.0082), M(X, Y, Math.max(z - .01, on(X, Y) + .006)), .85); } }
    if (k.staff) { const [x, , z] = k.staff; put(out, lathe([[0, 0], [.013, .002], [.0125, .2], [.0145, .21], [.0125, .225], [.012, .5], [.0145, .51], [.012, .525], [.0118, .86], [.017, .868], [.02, .885], [.0165, .9], [.011, .906], [.026, .93], [.031, .955], [.024, .985], [.009, 1.005], [0, 1.02]], 16), M(x, -.005, z, 1, 1, 1, -.1)); }
    if (k.book) { const [x, y, z] = k.book; for (let i = 0; i < 9; i++) put(out, new T.BoxGeometry(.2 - (i % 2) * .004, .0042, .052 - (i % 3) * .002), M(x - .03, y + i * .0055, z, 1, 1, 1, .28, .1), i === 0 || i === 8 ? 1 : .62); for (const s of [-.055, .055]) put(out, new T.BoxGeometry(.007, .054, .058), M(x - .03 + s, y + .022, z, 1, 1, 1, .28, .1), .9); }
    if (o.pot) put(out, lathe([[0, 0], [.04, 0], [.043, .008], [.034, .016], [.055, .035], [.068, .065], [.066, .09], [.048, .115], [.025, .128], [.022, .145], [.036, .155], [.037, .162], [.02, .166], [.01, .176], [.013, .186], [0, .194]]), M(-.405 * o.pot, -.092, .275, .95)), put(out, new T.TorusGeometry(.052, .005, 6, 24, Math.PI), M(-.405 * o.pot, .052, .275, .95, 1.1, .95)), put(out, new T.CylinderGeometry(.006, .012, .06, 8), M(-.405 * o.pot - .07 * o.pot, .0, .285, 1, 1, 1, 0, 0, .75 * o.pot));
    const a = done(out), n0 = g0.P.length, n1 = g0.I.length, join = (A, B, K) => { const q = new K(A.length + B.length); q.set(A); q.set(B, A.length); return q; }, g = new T.BufferGeometry(), I = new Uint32Array(n1 + a.index.count); I.set(g0.I); for (let i = 0; i < a.index.count; i++) I[n1 + i] = a.index.getX(i) + n0 / 3;
    g.setAttribute("position", new T.BufferAttribute(join(g0.P, a.attributes.position.array, Float32Array), 3)); g.setAttribute("normal", new T.BufferAttribute(join(g0.N, a.attributes.normal.array, Float32Array), 3)); g.setAttribute("ao", new T.BufferAttribute(join(g0.A, a.attributes.ao.array, Float32Array), 1)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  };

  // The shrine every rishi sits in: moulded base, lotus seat, turned pillars, a pointed arch edged with flames, a halo
  const shrine = () => {
    const out = fresh();
    const ring = (list, w, d) => { // a moulding carried round a rectangle
      for (let i = 0; i < list.length - 1; i++) { const [a, y0, A0 = 1] = list[i], [b, y1, A1 = 1] = list[i + 1], c = (e, y) => [[-w - e, y, d + e], [w + e, y, d + e], [w + e, y, -d - e], [-w - e, y, -d - e]], p = c(a, y0), q = c(b, y1);
        for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, v = [p[k], p[n], q[n], q[k]], N = new T.Vector3().subVectors(new T.Vector3(...v[1]), new T.Vector3(...v[0])).cross(new T.Vector3().subVectors(new T.Vector3(...v[3]), new T.Vector3(...v[0]))).normalize(), o = out.P.length / 3; if (!N.length()) continue; v.forEach((e, m) => { out.P.push(...e); out.N.push(N.x, N.y, N.z); out.A.push(m < 2 ? A0 : A1); }); out.I.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
    };
    const arc = (a0, y0, a1, y1, bulge, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a0, a1, t) + Math.sin(t * Math.PI) * bulge, mix(y0, y1, t)]; });
    ring([[.11, -1.1], [.11, -.78], [.095, -.765], [.095, -.71], [.08, -.7, .6], ...arc(.075, -.69, .02, -.6, .03), [.012, -.59, .5], [.02, -.58], [.02, -.555], [.0, -.545, .45], [0, -.265, .45], [.02, -.255], [.02, -.23], [.012, -.222, .5], ...arc(.02, -.21, .075, -.14, .025), [.09, -.132], [.09, -.1], [.075, -.092], [-.5, -.092]], .52, .33);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(out, bead(.016), M(s * .5, -.5 + i * .062, .332, 1, 1, .5), .8);
    const petal = (a, rx, rz, y, w, h, tilt) => { const g = new T.SphereGeometry(1, small ? 8 : 12, small ? 6 : 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i), k = 1 - Math.pow(Math.max(0, Y), 2.2) * .62; p.setX(i, p.getX(i) * w * k); p.setZ(i, p.getZ(i) * .017 + Y * Y * .014); p.setY(i, Y * h); } g.computeVertexNormals(); const n = Math.atan2(Math.sin(a) / rx, Math.cos(a) / rz); put(out, g, M(Math.sin(a) * rx, y, Math.cos(a) * rz, 1, 1, 1, tilt, n), (x, q) => clamp(.45 + (q - y) / h * .6)); };
    const PN = small ? 20 : 26; for (let i = 0; i < PN; i++) { petal(i / PN * 6.283, .452, .318, -.052, .054, .046, .42); petal((i + .5) / PN * 6.283, .43, .298, -.03, .05, .05, .2); }
    put(out, new T.CylinderGeometry(1, 1.04, .075, 48), M(0, -.048, 0, .425, 1, .295), .8); for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283; put(out, bead(.0085), M(Math.sin(a) * .428, -.008, Math.cos(a) * .297), .8); }
    // the arch
    const line = (k) => { const s = new T.Shape(), w = .47 + k, t = 1.19 + k * 1.5; s.moveTo(-w, -.1); s.lineTo(-w, .62); s.bezierCurveTo(-w, .82, -w * .8, .93 + k, -w * .52, .985 + k); s.bezierCurveTo(-w * .26, 1.04 + k, -.07, 1.1 + k, 0, t); s.bezierCurveTo(.07, 1.1 + k, w * .26, 1.04 + k, w * .52, .985 + k); s.bezierCurveTo(w * .8, .93 + k, w, .82, w, .62); s.lineTo(w, -.1); s.closePath(); return s; };
    const slab = (s, d, z, b = .008, ao = 1) => put(out, new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: small ? 10 : 22 }), M(0, 0, z), ao);
    slab(line(.1), .07, -.33, .012, (x, y, z) => clamp(.35 + Math.hypot(x * 1.1, (y - .5) * .75) * .75));
    for (const [a, b, d, z] of [[.1, .062, .075, -.27], [.045, .022, .045, -.27]]) { const s = line(a); s.holes.push(line(b)); slab(s, d, z, .006); }
    const edge = line(.112).getSpacedPoints(small ? 60 : 92).filter((p) => p.y > .3), mid = line(.053).getSpacedPoints(small ? 90 : 150).filter((p) => p.y > 0);
    edge.forEach((p, i) => { const q = edge[Math.min(edge.length - 1, i + 1)], r = edge[Math.max(0, i - 1)], a = Math.atan2(q.y - r.y, q.x - r.x), big = i % 2 ? 1 : .72, g = new T.SphereGeometry(1, 8, 8), v = g.attributes.position; for (let j = 0; j < v.count; j++) { const Y = v.getY(j); v.setX(j, v.getX(j) * .019 * (1 - Math.max(0, Y) * .75) + Math.max(0, Y) * Y * .012 * Math.sign(-p.x || 1)); v.setZ(j, v.getZ(j) * .016); v.setY(j, Y * .042 * big); } g.computeVertexNormals(); put(out, g, M(p.x, p.y, -.235, 1, 1, 1, 0, 0, a + Math.PI * (q.x < r.x ? 1 : 0) * 0 + (q.x < r.x ? Math.PI : 0)), .9); });
    mid.forEach((p) => put(out, bead(.0078), M(p.x, p.y, -.222), .8));
    put(out, lathe([[0, 0], [.03, .005], [.045, .03], [.028, .055], [.018, .062], [.034, .08], [.04, .1], [.026, .13], [.008, .155], [0, .165]]), M(0, 1.335, -.265)); // the bud at its peak
    // the halo: a lotus opened behind the head
    const hy = .73 + .0, hz = -.262; put(out, new T.CylinderGeometry(.205, .205, .03, 56), M(0, hy, hz, 1, 1, 1, Math.PI / 2), .6); put(out, new T.TorusGeometry(.212, .012, 8, 64), M(0, hy, hz + .012)); put(out, new T.TorusGeometry(.118, .007, 8, 48), M(0, hy, hz + .018));
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, g = new T.SphereGeometry(1, 8, 8), v = g.attributes.position; for (let j = 0; j < v.count; j++) { const Y = v.getY(j); v.setX(j, v.getX(j) * .0215 * (1 - Math.max(0, Y) * .7)); v.setZ(j, v.getZ(j) * .012); v.setY(j, Y * .042); } g.computeVertexNormals(); put(out, g, M(Math.sin(a) * .163, hy + Math.cos(a) * .163, hz + .014, 1, 1, 1, 0, 0, -a), .85); }
    for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; put(out, bead(.0072), M(Math.sin(a) * .23, hy + Math.cos(a) * .23, hz + .012), .85); }
    // pillars
    const pil = [[.062, -.092], [.062, -.055], [.05, -.045], [.056, -.02], [.05, .0], [.034, .012], [.032, .03], [.036, .04], [.0345, .26], [.041, .27], [.043, .285], [.036, .3], [.03, .32], [.034, .4], [.048, .44], [.052, .465], [.042, .495], [.028, .51], [.028, .525], [.04, .54], [.056, .555], [.058, .572], [.044, .58], [.062, .6], [.066, .64], [.05, .645], [0, .645]];
    for (const s of [-1, 1]) { const g = lathe(pil, 32), v = g.attributes.position; for (let j = 0; j < v.count; j++) { const y = v.getY(j); if (y > .042 && y < .258) { const a = Math.atan2(v.getX(j), v.getZ(j)), k = 1 - .09 * Math.abs(Math.cos(a * 8)); v.setX(j, v.getX(j) * k); v.setZ(j, v.getZ(j) * k); } } g.computeVertexNormals(); put(out, g, M(s * .525, 0, -.16), .95); }
    return done(out);
  };

  // The name, cut into the stone: height map for the chisel, and a little old gold left in the letters
  const plaque = (o, rough) => {
    const W = small ? 768 : 1536, H = Math.round(W * .3), paint = (blur, grow) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#000"; x.fillRect(0, 0, W, H); x.filter = blur ? `blur(${blur * W / 1536}px)` : "none"; x.fillStyle = x.strokeStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.lineJoin = "round";
      const t = o.te + " మహర్షి"; let f = H * .5; x.font = `${f}px Ramaraja, "Noto Sans Telugu", sans-serif`; f *= Math.min(1, W * .84 / x.measureText(t).width); x.font = `${f}px Ramaraja, "Noto Sans Telugu", sans-serif`; x.lineWidth = grow * W / 1536; x.fillText(t, W / 2, H * .56); if (grow) x.strokeText(t, W / 2, H * .56);
      x.font = `700 ${H * .165}px Georgia, "Times New Roman", serif`; try { x.letterSpacing = H * .05 + "px"; } catch { /* plain spacing */ } x.fillText(o.en, W / 2, H * .88); return x.getImageData(0, 0, W, H).data; };
    const sharp = paint(0, 2), soft = paint(5, 5), wide = paint(11, 8), N = new Uint8Array(W * H * 4), n = (x, y) => { const i = (clamp(x, 0, W - 1) + clamp(y, 0, H - 1) * W) * 4; return soft[i] * .75 + wide[i] * .35; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (x + y * W) * 4, j = (x + (H - 1 - y) * W) * 4, k = 1536 / W; N[j] = clamp(128 + (n(x + 1, y) - n(x - 1, y)) * 1.5 / k, 0, 255); N[j + 1] = clamp(128 - (n(x, y + 1) - n(x, y - 1)) * 1.5 / k, 0, 255); N[j + 2] = sharp[i]; N[j + 3] = wide[i]; }
    const t = new T.DataTexture(N, W, H); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 4 : 16; t.needsUpdate = true; return t;
  };
  return { RISHIS, figure, shrine, plaque };
};
