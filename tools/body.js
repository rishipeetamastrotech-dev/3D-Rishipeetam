// The human form the rishis are carved from. The base body, its skeleton and its shapes are MakeHuman's, released as CC0 (public domain);
// `python tools/carve.py fetch` brings them to tools/anatomy. Here a body is aged and shaped, bent into a pose joint by joint, and its skin made smooth.
// Units are decimetres. x points to the figure's own left (the viewer's right), y up, z out towards the viewer. Poses are measured from the pelvis.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, RAD = Math.PI / 180;
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len3 = (a) => Math.hypot(a[0], a[1], a[2]), norm3 = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]], qrot = (q, v) => { const t = mul3(cross3(q, v), 2); return add3(add3(v, t, q[3]), cross3(q, t)); }, qaxis = (a, deg) => { const u = norm3(a), s = Math.sin(deg * RAD / 2); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(deg * RAD / 2)]; };
const qeuler = ([x = 0, y = 0, z = 0] = []) => qmul(qaxis([0, 1, 0], y), qmul(qaxis([1, 0, 0], x), qaxis([0, 0, 1], z)));
// the turn that carries direction a0 on to a1 and, round it, b0 on to b1
const qframe = (a0, b0, a1, b1) => {
  const base = (a, b) => { const x = norm3(a), y = norm3(add3(b, x, -dot3(b, x))); return [x, y, cross3(x, y)]; }, A = base(a0, b0), B = base(a1, b1), m = (i, j) => B[0][i] * A[0][j] + B[1][i] * A[1][j] + B[2][i] * A[2][j], t = m(0, 0) + m(1, 1) + m(2, 2); let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; }
  else if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) { const s = Math.sqrt(1 + m(0, 0) - m(1, 1) - m(2, 2)) * 2; q = [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s]; }
  else if (m(1, 1) > m(2, 2)) { const s = Math.sqrt(1 + m(1, 1) - m(0, 0) - m(2, 2)) * 2; q = [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s]; }
  else { const s = Math.sqrt(1 + m(2, 2) - m(0, 0) - m(1, 1)) * 2; q = [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s]; }
  const l = Math.hypot(...q); return q.map((v) => v / l);
};
const twistOf = (q, axis) => { let a = 2 * Math.atan2(dot3(q, axis), q[3]) / RAD; while (a > 180) a -= 360; while (a < -180) a += 360; return a; };

const anatomy = async (base) => {
  const text = async (p) => { const r = await fetch(base + p); if (!r.ok) throw Error("missing " + p + " (run: python tools/carve.py fetch)"); return r.text(); };
  const [obj, rigT, wtT] = await Promise.all([text("3dobjs/base.obj"), text("rigs/default.mhskel"), text("rigs/default_weights.mhw")]), rig = JSON.parse(rigT), wt = JSON.parse(wtT).weights;
  const V = [], body = [], eyes = []; let g = "";
  for (const l of obj.split("\n")) {
    if (l.startsWith("v ")) { const p = l.split(/\s+/); V.push(+p[1], +p[2], +p[3]); } else if (l.startsWith("g ")) g = l.slice(2).trim();
    else if (l.startsWith("f ")) { const f = l.trim().split(/\s+/).slice(1).map((q) => parseInt(q) - 1); if (g === "body") body.push(f); else if (/^helper-[lr]-eye$/.test(g)) eyes.push(f); }
  }
  const N = 13380, names = Object.keys(rig.bones), order = [], put = (n) => { if (order.includes(n)) return; const p = rig.bones[n].parent; if (p) put(p); order.push(n); }; names.forEach(put);
  const id = new Map(order.map((n, i) => [n, i])), parent = order.map((n) => rig.bones[n].parent ? id.get(rig.bones[n].parent) : -1);
  const W = Array.from({ length: N }, () => []); for (const [n, l] of Object.entries(wt)) for (const [v, w] of l) if (v < N && w > 1e-4) W[v].push([id.get(n), w]);
  W.forEach((l) => { if (!l.length) l.push([0, 1]); const s = l.reduce((k, q) => k + q[1], 0); l.forEach((q) => (q[1] /= s)); });
  const kin = (re) => { const on = order.map((n) => re.test(n)); return Float32Array.from({ length: N }, (_, v) => W[v].reduce((k, [b, w]) => k + (on[b] ? w : 0), 0)); };
  const ARM = /^(upperarm|lowerarm|wrist|metacarpal|finger)/, LEG = /^(upperleg|lowerleg|foot|toe)/, side = (re, s) => new RegExp(re.source + ".*\\." + s + "$");
  const parts = { armL: kin(side(ARM, "L")), armR: kin(side(ARM, "R")), legL: kin(side(LEG, "L")), legR: kin(side(LEG, "R")), head: kin(/^(head|jaw|eye|levator|oculi|orbicularis|oris|risorius|special|temporalis|tongue)/) };
  const near = Array.from({ length: N }, () => new Set()); body.forEach((f) => f.forEach((v, i) => { const q = f[(i + 1) % f.length]; near[v].add(q); near[q].add(v); })); const ring = near.map((s) => [...s]);

  const cache = new Map(), target = (n) => { if (!cache.has(n)) cache.set(n, text("targets/" + n + ".target").then((t) => { const I = [], D = []; for (const l of t.split("\n")) { if (!l || l[0] === "#") continue; const p = l.trim().split(/\s+/); I.push(+p[0]); D.push(+p[1], +p[2], +p[3]); } return { I, D }; })); return cache.get(n); };
  // age, muscle and weight run from 0 to 1; extra names any of the finer shapes
  const shape = async ({ age = .5, muscle = .5, weight = .5, race = { caucasian: .62, african: .2, asian: .18 }, ideal = .5, extra = {} }) => {
    const P = Float64Array.from(V), use = async (n, w) => { if (Math.abs(w) < 1e-3) return; const { I, D } = await target(n); for (let i = 0; i < I.length; i++) for (let k = 0; k < 3; k++) P[I[i] * 3 + k] += D[i * 3 + k] * w; };
    const ages = { young: 1 - age, old: age }, three = (v) => ({ min: clamp(1 - 2 * v), average: 1 - Math.abs(2 * v - 1), max: clamp(2 * v - 1) }), m = three(muscle), w = three(weight);
    for (const a in ages) { for (const r in race) await use(`macrodetails/${r}-male-${a}`, ages[a] * race[r]); for (const i in m) for (const j in w) { const k = ages[a] * m[i] * w[j]; await use(`macrodetails/universal-male-${a}-${i}muscle-${j}weight`, k); await use(`macrodetails/proportions/male-${a}-${i}muscle-${j}weight-idealproportions`, k * ideal); } }
    for (const n in extra) for (const q of n.includes("*") ? [n.replace("*", "l"), n.replace("*", "r")] : n.includes("#") ? [n.replace("#", "left"), n.replace("#", "right")] : [n]) await use(q, extra[n]);
    return P;
  };

  const calm = (P, n, k = .5) => { let a = Float64Array.from(P.subarray(0, N * 3)), b = new Float64Array(N * 3); for (let t = 0; t < n; t++) { for (let v = 0; v < N; v++) { let x = 0, y = 0, z = 0; const r = ring[v]; for (const q of r) { x += a[q * 3]; y += a[q * 3 + 1]; z += a[q * 3 + 2]; } const c = r.length || 1; b[v * 3] = mix(a[v * 3], x / c, k); b[v * 3 + 1] = mix(a[v * 3 + 1], y / c, k); b[v * 3 + 2] = mix(a[v * 3 + 2], z / c, k); } [a, b] = [b, a]; } return a; };
  const normals = (P) => { const M = new Float64Array(N * 3); for (const f of body) { const [a, b, c, d = f[0]] = f, ux = P[c * 3] - P[a * 3], uy = P[c * 3 + 1] - P[a * 3 + 1], uz = P[c * 3 + 2] - P[a * 3 + 2], wx = P[d * 3] - P[b * 3], wy = P[d * 3 + 1] - P[b * 3 + 1], wz = P[d * 3 + 2] - P[b * 3 + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const v of f) { M[v * 3] += x; M[v * 3 + 1] += y; M[v * 3 + 2] += z; } } for (let v = 0; v < N; v++) { const l = Math.hypot(M[v * 3], M[v * 3 + 1], M[v * 3 + 2]) || 1; M[v * 3] /= l; M[v * 3 + 1] /= l; M[v * 3 + 2] /= l; } return M; };

  const pose = (P, s) => {
    const J = {}; for (const n in rig.joints) { const l = rig.joints[n], p = [0, 0, 0]; l.forEach((v) => { for (let k = 0; k < 3; k++) p[k] += P[v * 3 + k] / l.length; }); J[n] = p; }
    const O = J["root____head"], H0 = order.map((n) => sub3(J[rig.bones[n].head], O)), T0 = order.map((n) => sub3(J[rig.bones[n].tail], O)), at0 = (n) => H0[id.get(n)], end0 = (n) => T0[id.get(n)];
    const local = {}, fixed = {}, G = [], X = [], go = () => order.forEach((n, i) => { const p = parent[i]; X[i] = p < 0 ? [0, 0, 0] : add3(X[p], qrot(G[p], sub3(H0[i], H0[p]))); G[i] = fixed[n] || (p < 0 ? (local[n] || [0, 0, 0, 1]) : local[n] ? qmul(G[p], local[n]) : G[p]); }), at = (n) => X[id.get(n)], turn = (n) => G[id.get(n)];
    const spread = (list, e) => list.forEach((n) => (local[n] = qeuler((e || []).map((v) => v / list.length))));
    local.root = qeuler(s.root); spread(["spine05", "spine04", "spine03", "spine02", "spine01"], s.spine); spread(["neck01", "neck02", "neck03"], s.neck); local.head = qeuler(s.head);
    for (const q of ["L", "R"]) { const k = q === "L" ? 1 : -1, [up = 0, fwd = 0] = (s.shrug || {})[q] || []; local["clavicle." + q] = qmul(qaxis([0, 1, 0], -fwd * k), qaxis([0, 0, 1], up * k)); } go();
    const bendTo = (S, a, b, to, pole) => { const D = sub3(to, S), d = Math.min(len3(D), (a + b) * .998), u = norm3(D), c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), p = norm3(add3(pole, u, -dot3(pole, u))), E = add3(add3(S, u, a * c), p, a * Math.sqrt(1 - c * c)); return [E, add3(S, u, d)]; };
    for (const q of ["L", "R"]) {
      const leg = s["leg" + q], arm = s["arm" + q], n = (b) => b + "." + q;
      if (leg) {
        const h0 = at0(n("upperleg01")), k0 = at0(n("lowerleg01")), a0 = at0(n("foot")), S = at(n("upperleg01")), [K, A] = bendTo(S, len3(sub3(k0, h0)), len3(sub3(a0, k0)), leg.to, leg.pole), hinge = norm3(cross3(sub3(K, S), sub3(A, K)));
        const U = qframe(sub3(k0, h0), [1, 0, 0], sub3(K, S), hinge), L = qframe(sub3(a0, k0), [1, 0, 0], sub3(A, K), hinge), base = turn(n("pelvis")), ax = norm3(sub3(k0, h0)), tw = twistOf(qmul(qinv(base), U), ax);
        fixed[n("upperleg01")] = qmul(U, qaxis(ax, -tw * .45)); fixed[n("upperleg02")] = U; fixed[n("lowerleg01")] = L; const toe0 = sub3(at0(n("toe2-1")), a0), F = leg.toe ? qframe([toe0[0], 0, toe0[2]], [0, -1, 0], leg.toe, leg.sole) : L, lx = norm3(sub3(a0, k0)), ft = twistOf(qmul(qinv(L), F), lx); fixed[n("lowerleg02")] = qmul(L, qaxis(lx, ft * .5)); fixed[n("foot")] = F;
      }
      if (arm) {
        const h0 = at0(n("upperarm01")), k0 = at0(n("lowerarm01")), a0 = at0(n("wrist")), S = at(n("upperarm01")), [K, A] = bendTo(S, len3(sub3(k0, h0)), len3(sub3(a0, k0)), arm.to, arm.pole), hinge = norm3(cross3(sub3(K, S), sub3(A, K))), u0 = sub3(k0, h0), w0 = sub3(a0, k0), z = [0, 0, 1];
        const U = qframe(u0, cross3(u0, z), sub3(K, S), hinge), L = qframe(w0, cross3(w0, z), sub3(A, K), hinge), ax = norm3(u0), tw = twistOf(qmul(qinv(turn(n("shoulder01"))), U), ax); fixed[n("upperarm01")] = qmul(U, qaxis(ax, -tw * .5)); fixed[n("upperarm02")] = U;
        const f0 = sub3(at0(n("finger3-1")), a0), i0 = sub3(at0(n("finger2-1")), a0), p0 = sub3(at0(n("finger5-1")), a0); let palm = norm3(cross3(i0, p0)); if (palm[1] > 0) palm = mul3(palm, -1);
        const HND = arm.dir ? qframe(f0, palm, arm.dir, arm.palm) : L, lx = norm3(w0), ft = twistOf(qmul(qinv(L), HND), lx); fixed[n("lowerarm01")] = qmul(L, qaxis(lx, ft * .3)); fixed[n("lowerarm02")] = qmul(L, qaxis(lx, ft * .82)); fixed[n("wrist")] = HND;
        const curl = arm.curl || [[0, 10, 10], [8, 12, 8], [10, 14, 8], [12, 16, 10], [14, 18, 10]], fan = arm.fan || [0, 6, 2, -3, -8], across = norm3(sub3(p0, i0));
        for (let f = 1; f <= 5; f++) { const d = norm3(sub3(end0(n(`finger${f}-1`)), at0(n(`finger${f}-1`)))), m = f > 1 ? palm : norm3(add3(mul3(across, .8), palm, .55)), flex = norm3(cross3(d, m)); for (let j = 1; j <= 3; j++) { let r = qaxis(flex, curl[f - 1][j - 1]); if (j === 1 && fan[f - 1]) r = qmul(qaxis(palm, fan[f - 1] * Math.sign(dot3(cross3(palm, d), across))), r); if (f === 1 && j === 1) r = qmul(qaxis(norm3(cross3(d, palm)), arm.oppose ?? 12), r); local[n(`finger${f}-${j}`)] = r; } }
      }
      const toes = s["toes" + q] || 0; if (toes) for (let f = 1; f <= 5; f++) local[n(`toe${f}-1`)] = qaxis([1, 0, 0], toes);
    }
    go();
    const D = G.map((r, i) => { const t = sub3(X[i], qrot(r, H0[i])), d = qmul([t[0], t[1], t[2], 0], r); return d.map((v) => v / 2); }), out = new Float64Array(N * 3);
    for (let v = 0; v < N; v++) { const l = W[v], a = G[l[0][0]]; let r = [0, 0, 0, 0], d = [0, 0, 0, 0]; for (const [b, w] of l) { const k = (a[0] * G[b][0] + a[1] * G[b][1] + a[2] * G[b][2] + a[3] * G[b][3] < 0 ? -1 : 1) * w; for (let i = 0; i < 4; i++) { r[i] += G[b][i] * k; d[i] += D[b][i] * k; } }
      const m = Math.hypot(...r); r = r.map((q) => q / m); d = d.map((q) => q / m); const p = [P[v * 3] - O[0], P[v * 3 + 1] - O[1], P[v * 3 + 2] - O[2]], t = qmul(d, qinv(r)), w = qrot(r, p); out[v * 3] = w[0] + 2 * t[0]; out[v * 3 + 1] = w[1] + 2 * t[1]; out[v * 3 + 2] = w[2] + 2 * t[2]; }
    // where joints fold hard the skin is smoothed and its own relief laid back on top
    const R = new Float64Array(N * 3); for (let v = 0; v < N; v++) for (let k = 0; k < 3; k++) R[v * 3 + k] = P[v * 3 + k] - O[k];
    const S0 = calm(R, 9), S1 = calm(out, 9), n0 = normals(S0), n1 = normals(S1), frame = (S, M, v) => { const n = [M[v * 3], M[v * 3 + 1], M[v * 3 + 2]], q = ring[v][0], e = [S[q * 3] - S[v * 3], S[q * 3 + 1] - S[v * 3 + 1], S[q * 3 + 2] - S[v * 3 + 2]], t = norm3(add3(e, n, -dot3(e, n))); return [t, n, cross3(t, n)]; }, done = new Float64Array(N * 3);
    for (let v = 0; v < N; v++) { const a = frame(S0, n0, v), b = frame(S1, n1, v), d = [R[v * 3] - S0[v * 3], R[v * 3 + 1] - S0[v * 3 + 1], R[v * 3 + 2] - S0[v * 3 + 2]], c = a.map((q) => dot3(q, d)), keep = smooth(parts.head[v] * 1.4 - .2); for (let k = 0; k < 3; k++) done[v * 3 + k] = mix(S1[v * 3 + k] + b[0][k] * c[0] + b[1][k] * c[1] + b[2][k] * c[2], out[v * 3 + k], keep); }
    const carry = (bone) => { const i = id.get(bone), r = G[i], x = X[i], h = H0[i]; return (p) => add3(x, qrot(r, sub3(p, h))); }; // takes a point of the resting body along with a bone
    return { P: done, rest: R, at: (n) => at(n), at0: (n) => at0(n), end: (n) => { const i = id.get(n); return add3(X[i], qrot(G[i], sub3(T0[i], H0[i]))); }, turn, carry, N, faces: body, parts };
  };
  // Catmull-Clark: every face becomes four, every edge rounder. `A` holds `n` numbers for each corner.
  const refine = (faces, A, n, times) => {
    for (let pass = 0; pass < times; pass++) {
      const nv = A.length / n, E = new Map(), ends = [], touch = [], out = []; faces.forEach((f, i) => f.forEach((a, j) => { const b = f[(j + 1) % f.length], k = a < b ? a * nv + b : b * nv + a; let e = E.get(k); if (e === undefined) { E.set(k, e = ends.length / 2); ends.push(a, b); touch.push([]); } touch[e].push(i); }));
      const ne = ends.length / 2, nf = faces.length, B = new Float64Array((nv + ne + nf) * n), F = (nv + ne) * n; faces.forEach((f, i) => { for (const v of f) for (let k = 0; k < n; k++) B[F + i * n + k] += A[v * n + k] / f.length; });
      const sumF = new Float64Array(nv * n), sumE = new Float64Array(nv * n), cF = new Uint16Array(nv), cE = new Uint16Array(nv), rim = new Uint8Array(nv), sumR = new Float64Array(nv * n);
      faces.forEach((f, i) => { for (const v of f) { cF[v]++; for (let k = 0; k < n; k++) sumF[v * n + k] += B[F + i * n + k]; } });
      for (let e = 0; e < ne; e++) { const a = ends[e * 2], b = ends[e * 2 + 1], t = touch[e], edge = t.length < 2; for (let k = 0; k < n; k++) { const m = (A[a * n + k] + A[b * n + k]) / 2; B[(nv + e) * n + k] = edge ? m : m / 2 + (B[F + t[0] * n + k] + B[F + t[1] * n + k]) / 4; sumE[a * n + k] += m; sumE[b * n + k] += m; if (edge) { sumR[a * n + k] += m; sumR[b * n + k] += m; } } cE[a]++; cE[b]++; if (edge) { rim[a]++; rim[b]++; } }
      for (let v = 0; v < nv; v++) { const c = cF[v]; for (let k = 0; k < n; k++) { const p = A[v * n + k]; B[v * n + k] = !c ? p : rim[v] ? p * .5 + sumR[v * n + k] / rim[v] * .5 : (sumF[v * n + k] / c + 2 * sumE[v * n + k] / cE[v] + (c - 3) * p) / c; } }
      faces.forEach((f, i) => f.forEach((a, j) => { const b = f[(j + 1) % f.length], z = f[(j + f.length - 1) % f.length], key = (p, q) => nv + E.get(p < q ? p * nv + q : q * nv + p); out.push([a, key(a, b), nv + ne + i, key(z, a)]); })); faces = out; A = B;
    }
    return { faces, A };
  };
  return { shape, pose, refine, normals, parts, N, eyes, V };
};
