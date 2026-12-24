// Rishipeetam: the forest before the cave (loaded with forest-kit.js, used by cave3d.js).
// Everything that stands here is one piece of growth: roots leave the trunk and run over the ground, limbs leave the trunk, branches leave the limbs, leaves leave the branches.
// Light: the whole forest is drawn once from the sun and once from straight above. From those two pictures every leaf, stone and hand of soil knows
// how much sun falls through the leaves on it, and how much open sky is over it. The same picture lights the mist, which gives the shafts of sun.
window.makeForest = async (C) => {
  const { T, gl, scene, small, lite = false, time, ground, brook, wall, noise, clamp, mix, smooth, many, grid, stretches, kitTex, kitGeo, KIT, N2, trail, FZ, floorTex, floorNor, animals } = C;
  const few = (n) => lite ? Math.round(n * .6) : n; // the lightest build (main.js quality 2) has fewer plants, bushes and grasses
  let seed = 4242; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const before = scene.children.length, NEAR = 14.6, pause = () => new Promise((r) => setTimeout(r)); // NEAR: nothing of the forest stands closer to the falls than this, so all of it lies behind the visitor once he has arrived
  // Two glades, where the trees stand back, the sun comes down and only grass and low leaves grow: there the animals are. 0 outside, 1 in the middle
  const GLADES = [[34.6, .4, 4.4, 6.4], [23.2, .2, 3.1, 3]], glade = (x, z) => { let k = 0; for (const [gz, off, rx, rz] of GLADES) k = Math.max(k, smooth((1.12 - Math.hypot((x - trail(gz) - off) / rx, (z - gz) / rz)) / .4)); return k; };
  const ways = (animals && animals.ways) || [], tracks = ways.map((w) => w.map(([, off, z]) => [trail(z) + off, z])), track = (x, z) => { let d = 99; for (const w of tracks) for (let i = 1; i < w.length; i++) { const [ax, az] = w[i - 1], [bx, bz] = w[i], X = bx - ax, Z = bz - az, t = clamp(((x - ax) * X + (z - az) * Z) / (X * X + Z * Z + 1e-6)); d = Math.min(d, Math.hypot(x - ax - X * t, z - az - Z * t)); } return d; }; // how far from where an animal will run
  const open = (x, z) => z < 16.5 ? Math.max(0, 7.5 - Math.abs(x)) * smooth((16.5 - z) / 3) : 0; // keep the clearing before the falls
  const bed = (x, z) => { const [aside, slant] = brook(z); return z < 28 ? Math.abs((x + 1.3 + aside) * slant) : 99; }, wet = (o) => o.x < -1.2 && bed(o.x, o.z) < 1.4, dry = (l) => l.filter((o) => !wet(o)); // nothing grows in the bed of the stream

  // ---- Light ----
  const SUN = new T.Vector3(-10, 30, -12).normalize(), LEAN = [SUN.x / SUN.y, SUN.z / SUN.y], X0 = -18, XW = 36, Z0 = 12, ZW = FZ + 6 - Z0;
  const shade = { value: null }, sunK = { value: 0 }, eyeW = { value: new T.Vector3(0, -99, 0) };
  const SHADE = `uniform sampler2D tS; uniform float sunK;
    float part1(vec2 m,float y){ float d=m.x-y; if(d<=0.) return 1.; float v=max(m.y-m.x*m.x,.03); return v/(v+d*d); }
    float sunAt(vec3 w){ vec2 u=(w.xz-vec2(${LEAN[0].toFixed(4)},${LEAN[1].toFixed(4)})*w.y-vec2(${X0.toFixed(1)},${Z0.toFixed(1)}))/vec2(${XW.toFixed(1)},${ZW.toFixed(1)}); return smoothstep(.05,.62,part1(texture2D(tS,u).rg,w.y+.12)); }
    float skyAt(vec3 w){ vec2 u=(w.xz-vec2(${X0.toFixed(1)},${Z0.toFixed(1)}))/vec2(${XW.toFixed(1)},${ZW.toFixed(1)}); return part1(texture2D(tS,u).ba,w.y+.3); }`;
  // what the light does to every surface of the forest. LEAF: light also comes through it from behind
  const LIGHT = `{ float fz=smoothstep(12.5,15.5,vFw.z); vec3 stir=vFw+vec3(sin(t*.8+vFw.z*.5),0.,cos(t*.7+vFw.x*.6))*.05; vec3 wN=inverseTransformDirection(normal,viewMatrix), wV=normalize(cameraPosition-vFw); float sp=sunAt(stir+wN*.14), sk=skyAt(vFw+vec3(wN.x,.5,wN.z)*.7), low=mix(.56,1.,smoothstep(.0,3.2,vFw.y)); sk=mix(.42,1.,sk)*low;
    reflectedLight.directDiffuse*=mix(1.,sp*1.5,fz); reflectedLight.directSpecular*=mix(1.,sp*1.1,fz); reflectedLight.indirectDiffuse*=mix(1.,sk*1.55,fz); reflectedLight.indirectSpecular*=mix(1.,sk,fz);
    #ifdef LEAF
    float through=max(0.,-dot(wN,vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(",")}))); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,1.35,.28)*through*sp*sunK*.5*fz; reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.2,.26,.08)*sk*fz;
    #endif
    #ifdef LEAF
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.3,.38,.36)*smoothstep(22.,15.8,vFw.z)*fz*(.3+.7*abs(wN.z)); // the clearing shines through the last thicket
    #endif
    float nv=max(0.,dot(wN,wV)), F=.03+(gloss>1.25?.6:.36)*pow(1.-nv,5.); vec3 r=reflect(-wV,wN); vec3 over=mix(vec3(.012,.02,.014),vec3(.5,.6,.55),smoothstep(-.1,.95,r.y+r.z*-.35)*(.35+.65*vn(r.xz*5.+vFw.xz*.7)));
    reflectedLight.directSpecular*=min(1.,gloss*2.); reflectedLight.indirectSpecular+=over*F*gloss*sk*fz; reflectedLight.directSpecular=mix(reflectedLight.directSpecular,vec3(.85,.96,1.)*reflectedLight.directSpecular.g/(1.+2.6*reflectedLight.directSpecular.g),fz);
    #ifdef LEAF
    reflectedLight.directSpecular*=mix(1.,.16,fz); // a leaf glints, it does not turn white
    #endif
    }`;
  // no torch reaches the forest: its surfaces do not ask for them
  const noTorches = T.ShaderChunk.lights_fragment_begin.replace(/NUM_POINT_LIGHTS\b/g, "0").replace(/#if defined\( USE_SHADOWMAP \) && NUM_POINT_LIGHT_SHADOWS > 1\nfloat lit0[\s\S]*?#endif/, "");
  const lit = (m, more = (s) => s) => { const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { if (base) base(s); s.uniforms.t = time; s.uniforms.tS = shade; s.uniforms.sunK = sunK;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFw;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvFw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvFw=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vFw; uniform float t; float gloss=.5; ${N2} ${SHADE}`).replace("#include <lights_fragment_begin>", noTorches).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + LIGHT); more(s); }; return m; };

  // ---- Leaves ----
  // Whatever comes within an arm's length of the eye is pushed aside, the way a walker parts leaves with his shoulders
  const PART = "uniform vec3 eyeW; vec3 part(vec3 w){ vec3 d=w-eyeW; float ahead=smoothstep(2.6,.5,abs(-d.z-.5)); vec2 r=vec2(d.x,(d.y+.12)*.85); float l=length(r)+.001, k=max(0.,1.55-l)*ahead; return vec3(r.x/l*k*1.3,r.y/l*k*.9,k*.3); }";
  // "mid": the point of the plant that is pushed aside; "shades": colours a plant may take, one for each
  const foliage = (map, { nor = null, lo = [.7, .8, .56], hi = [1.22, 1.16, .88], own = false, mid = 0, rough = .42, gloss = .9, dead = false, still = false } = {}) => {
    const m = lit(new T.MeshStandardMaterial({ map, alphaTest: .4, side: T.DoubleSide, roughness: rough }), (s) => {
      s.uniforms.eyeW = eyeW; s.uniforms.lo = { value: new T.Vector3(...lo) }; s.uniforms.hi = { value: new T.Vector3(...hi) }; s.uniforms.shine = { value: gloss }; s.uniforms.mid = { value: mid };
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nuniform float t,mid; varying float vTint,vSh; ${PART}${own ? "\nattribute float sh;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvSh=${own ? "sh" : "1."}; vTint=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453);`)
        .replace("#include <project_vertex>", `vec4 mvPosition=instanceMatrix*vec4(transformed,1.); ${still ? "" : `mvPosition.xz+=vec2(sin(t*1.2+mvPosition.x*1.7+mvPosition.y),cos(t*.9+mvPosition.x*2.1))*.02*(1.+transformed.y); mvPosition.xyz+=part((instanceMatrix*vec4(0.,mid,0.,1.)).xyz);`} mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vTint,vSh; uniform vec3 lo,hi; uniform float shine;")
        .replace("#include <map_fragment>", dead
          ? "#include <map_fragment>\n{ float g=dot(diffuseColor.rgb,vec3(.3,.6,.1)), k=fract(vTint*7.3); vec3 c=k<.4?vec3(.24,.15,.085):k<.62?vec3(.32,.21,.11):k<.78?vec3(.36,.25,.1):k<.9?vec3(.27,.13,.07):vec3(.2,.25,.1); diffuseColor.rgb=c*(.35+3.*g)*(.5+.6*vTint); }"
          : `#include <map_fragment>\ndiffuseColor.rgb*=mix(lo,hi,vTint)*vSh; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.15,1.03,.66),smoothstep(.9,1.,fract(vTint*13.7))*.5); gloss=shine${own ? "*smoothstep(.33,.42,vSh)" : ""};`)
        // the edge of a leaf is as sharp as the screen allows, and leaves do not thin out in the distance; beyond ten metres the edge is cut sharp instead of being shared out among the samples of the pixel, so that every leaf keeps its distance for the mist (alpha holds the distance of everything solid)
        .replace("#include <alphatest_fragment>", "{ vec2 e=fwidth(vMapUv)*1024.; diffuseColor.a*=1.+.22*max(0.,log2(max(e.x,e.y))); } float cover=(diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),.0001)+.5; if(cover<=0.) discard;")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${nor ? "" : "{ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), rx=cross(dy,normal), ry=cross(normal,dx); float k=dot(dx,rx), h=dot(texture2D(map,vMapUv).rgb,vec3(.4,.5,.1))*.02; vec3 g=sign(k)*(dFdx(h)*rx+dFdy(h)*ry); g*=min(1.,abs(k)*.6/(length(g)+1e-9)); normal=normalize(abs(k)*normal-g); }"}`)
        .replace("#include <opaque_fragment>", lite ? "#include <opaque_fragment>\nif(cover<.5) discard;" : "#include <opaque_fragment>\nif(cover<1.){ if(gl_FragCoord.w>.1) gl_FragColor.a=cover; else if(cover<.5) discard; }"); // lite: no samples to share an edge out among, so every edge is cut sharp
    });
    m.customProgramCacheKey = () => `leaf ${!!nor} ${own} ${dead} ${still} ${lite}`; // three.js cannot see that these shaders differ, and would draw them all with the first one
    m.defines = { LEAF: 1 }; m.alphaToCoverage = !lite; if (nor) { m.normalMap = nor; m.normalScale.set(.8, .8); } return m; };

  // One branch: a twig that bends under its own weight, with leaves on either side, each folded along its midrib and drooping at the tip
  const sheet = kitTex["leaves.col"], LEAVES = [[10, 15, 160, 415], [165, 15, 350, 405], [522, 42, 670, 375], [12, 640, 192, 1005], [215, 588, 368, 1022], [705, 15, 842, 428]].map(([a, b, c, d]) => [a / 1024, 1 - d / 1024, (c - a) / 1024, (d - b) / 1024]);
  const sprig = (n, len, width, rows, { twigR = .006, spreadLo = .75, spreadHi = 1.15, droop = 1 } = {}) => {
    const P = [], U = [], S = [], I = [], at = (t) => [Math.sin(t * 4 + n) * .035 * t, t * (1 - .1 * t), .3 * t * t], stem = [.0957, .64];
    for (let i = 0; i <= 4; i++) { const t = i / 4, [x, y, z] = at(t), r = twigR * (1 - .75 * t); for (let k = 0; k < 3; k++) { const a = k * 2.094; P.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); U.push(...stem); S.push(.3); } if (i) for (let k = 0; k < 3; k++) { const a = (i - 1) * 3 + k, b = (i - 1) * 3 + (k + 1) % 3; I.push(a, b, a + 3, b, b + 3, a + 3); } }
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, t = last ? .98 : .14 + .82 * i / (n - 1), [bx, by, bz] = at(t), side = last ? 0 : i % 2 ? 1 : -1, L = len * (1 - .35 * Math.abs(t - .45)) * rnd(.75, 1.2), W = L * width * rnd(.88, 1.1), spread = side * rnd(spreadLo, spreadHi), rect = LEAVES[(i * 5 + n) % LEAVES.length], roll = rnd(-.55, .55), sag = rnd(.25, .7) * droop, sh = (.62 + .38 * t) * rnd(.66, 1.14);
      const dx = Math.sin(spread), dy = Math.cos(spread), o = P.length / 3; // along the blade; across it is (dy, -dx) tipped by the roll
      for (let r = 0; r <= rows; r++) for (let c = -1; c <= 1; c++) { const v = r / rows, a = c * W * .5, d = v * L; P.push(bx + dx * d + dy * a * Math.cos(roll), by + dy * d - dx * a * Math.cos(roll) - sag * .12 * d * v, bz + sag * d * v * .9 - Math.abs(a) * .42 + a * Math.sin(roll)); U.push(rect[0] + rect[2] * (c * .5 + .5), rect[1] + rect[3] * v); S.push(sh); }
      for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) { const a = o + r * 3 + c; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setAttribute("sh", new T.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  // four kinds of growth: a common shrub, a finer one, one with broad dark leaves, and one with long narrow ones
  const rows = small ? 2 : 3, KINDS = [
    { geo: sprig(9, .34, .42, rows), mat: foliage(sheet, { own: true, mid: .5, lo: [.42, .56, .34], hi: [.9, .98, .58] }) },
    { geo: sprig(12, .26, .4, rows), mat: null },
    { geo: sprig(6, .5, .56, rows, { spreadLo: .6, spreadHi: 1.05, droop: 1.3 }), mat: foliage(sheet, { own: true, mid: .5, lo: [.24, .4, .27], hi: [.46, .68, .4], rough: .3, gloss: 1.2 }) },
    { geo: sprig(15, .3, .2, 2, { spreadLo: .9, spreadHi: 1.25, droop: 1.5 }), mat: foliage(sheet, { own: true, mid: .5, lo: [.5, .66, .3], hi: [.95, 1.02, .5] }) },
  ];
  KINDS[1].mat = KINDS[0].mat; const leafS = KINDS[0].mat, far3 = sprig(14, .3, .52, 2), twigs = KINDS.map(() => []), roof = [], crest = [];
  const twig = (o, kind = rnd() < .5 ? 0 : 1) => twigs[kind].push(o);
  await pause();

  // ---- Wood: trunks, roots, limbs, lianas and stems, all skin of one bark ----
  // built in stretches along the path, so that only what is near is drawn
  const STEP = 13, piles = new Map(), pile = (z) => { const k = Math.floor(z / STEP); if (!piles.has(k)) piles.set(k, { P: [], N: [], U: [], H: [], I: [] }); return piles.get(k); };
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
  // a round, tapering, bending limb through the given points: [x, y, z, radius]
  const tube = (pts, seg, thick = .4, wide = 1.1, lump = 0) => {
    const { P, N, U, H, I } = pile(pts[0][2]), o = P.length / 3, n = pts.length, turns = Math.max(1, Math.round(6.283 * pts[0][3] / wide)); let along = rnd(0, 9);
    v2.set(.31, .2, .93);
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (i) along += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) / wide;
      v2.addScaledVector(v1, -v2.dot(v1)); if (v2.lengthSq() < 1e-6) v2.set(v1.y, -v1.x, .01).addScaledVector(v1, 0); v2.normalize(); v3.crossVectors(v1, v2);
      for (let k = 0; k <= seg; k++) { const c = Math.cos(k / seg * 6.2832), s = Math.sin(k / seg * 6.2832), x = v2.x * c + v3.x * s, y = v2.y * c + v3.y * s, z = v2.z * c + v3.z * s; let R = p[3]; if (lump) R *= 1 + lump * (.14 * noise(p[0] * 1.7 + x * .5, p[1] * 1.7 + y * .5, p[2] * 1.7 + z * .5) + .55 * Math.pow(Math.max(0, y), 1.5) * (.5 + .5 * noise(p[0] * 3.9 + x * 1.3, p[1] * 3.9 + y, p[2] * 3.9 + z * 1.3))); P.push(p[0] + x * R, p[1] + y * R, p[2] + z * R); N.push(x, y, z); U.push(k / seg * turns, along); H.push(thick); }
      if (i) for (let k = 0; k < seg; k++) { const q = o + (i - 1) * (seg + 1) + k, w = q + seg + 1; I.push(q, q + 1, w, q + 1, w + 1, w); }
    }
  };
  const spine = (o, y) => { const e = Math.min(1, y / 5), k = (o.k || 0) * Math.min(1, y / 2.5); return [o.x + o.lx * y + Math.sin(y * .23 + o.p1) * o.b * e + k * Math.sin(y * .62 + o.p2), o.y + y, o.z + o.lz * y + Math.sin(y * .19 + o.p2) * o.b * e + k * Math.cos(y * .55 + o.p1)]; }; // o.k: the S of an old crooked trunk
  const girth = (o, a, y) => { // the outline of a trunk: flared foot, buttresses that run into the roots, knots and hollows
    let r = o.r * (.6 + .4 * Math.exp(-y / (.9 + o.r))) * (1 - .62 * y / o.h); const foot = Math.exp(-y / (.5 + .75 * o.r));
    for (const k of o.roots) r += o.r * .85 * k[1] * foot * Math.pow(Math.max(0, Math.cos(a - k[0])), 9);
    for (const k of o.knots) { const d = Math.atan2(Math.sin(a - k[0]), Math.cos(a - k[0])); r += o.r * k[2] * Math.exp(-d * d / .1 - Math.pow((y - k[1]) / (.3 * o.r + .08), 2)); }
    return r + o.r * (.09 * noise(Math.cos(a) * 1.4 + o.p1, y * .45, Math.sin(a) * 1.4) + .045 * noise(Math.cos(a) * 4 + o.p1, y * 1.3, Math.sin(a) * 4)) * (1 + foot);
  };
  const skinAt = (o, a, y) => { const [x, h, z] = spine(o, y), r = girth(o, a, y); return [x + Math.sin(a) * r, h, z + Math.cos(a) * r]; };
  const trunk = (o, seg, rings) => {
    const { P, N, U, H, I } = pile(o.z), at = P.length / 3, turns = Math.max(1, Math.round(6.283 * o.r / 1.15));
    for (let i = 0; i <= rings; i++) { const y = -.35 + ((o.top || o.h) + .35) * Math.pow(i / rings, 1.75); for (let k = 0; k <= seg; k++) { const a = k / seg * 6.2832, p = skinAt(o, a, y), q = skinAt(o, a + .03, y), w = skinAt(o, a, y + .05); v1.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); v2.set(w[0] - p[0], w[1] - p[1], w[2] - p[2]); v3.crossVectors(v1, v2).normalize(); P.push(...p); N.push(v3.x, v3.y, v3.z); U.push(k / seg * turns, y / 1.15); H.push(clamp(o.r * 1.3, .45, 1)); }
      if (i) for (let k = 0; k < seg; k++) { const q = at + (i - 1) * (seg + 1) + k, w = q + seg + 1; I.push(q, q + 1, w, q + 1, w + 1, w); } }
  };
  // Where the sun comes through: over the glades, and here and there over the path, the roof has gaps, cut along the way the light falls. Even over the glades some leaves still hang, so that the sky shows only in patches
  const gap = (X, Y, Z) => { if (Y < 6) return 0; const x = X - LEAN[0] * Y, z = Z - LEAN[1] * Y; return Math.max(glade(x, z) * .82, glade(X, Z) * .45, smooth((noise(x * .3, 9, z * .3) - .02) / .12) * smooth((4.5 - Math.abs(x - trail(z))) / 2) * .92); };
  const trees = [], lianas = [], ferns = [], limbTips = [], oldTips = [], spare = [];
  // Old trees, as in a cloud forest: the trunk leans and bends, and forks low, between four and seven metres up (o.top). Near the way no trunk leans over it below head height. o0 keeps the tree as it was first drawn, straight, for the numbers drawn after it
  const bend = (o, far) => { const near = Math.abs(o.x - trail(o.z)), toward = Math.sign(trail(o.z) - o.x), f = Math.abs(Math.sin(o.p1 * 12.9898 + o.p2 * 78.233) * 43758.5453) % 1; o.o0 = { ...o };
    o.lx *= 2.4; o.lz *= 2.4; o.b = Math.min(o.b * 1.7, near < 4.5 ? .42 : .8); if (o.lx * toward > 0) o.lx = toward * Math.min(Math.abs(o.lx), Math.max(0, (near - o.r * 1.3 - 1.7) / 4));
    o.k = near < 4.5 ? .28 : .55 + .25 * f; o.hf = f; o.top = Math.min(o.h * .42, far ? 6.5 + 3 * f : o.giant ? 4 + 2.2 * f : near < 15 ? 3.3 + 2.4 * f : 5 + 3 * f); };
  // Its crown: two or three leaders leave the fork and wander up and out, crooked, each forking again, and again near the way, tapering but never to a thin stick; the backs of the limbs are thick with moss, with small ferns and tufts on them, and the leaves of the roof hang from the last of them.
  // Near the way one leader reaches out over it, well above the head, so that limbs and leaves close over the path and the sky shows only in patches. Each crown draws its own random numbers (from where the tree stands), so nothing after it moves
  const crown = (o, near, far = false) => {
    const sw = seed; seed = 1 + Math.floor(o.hf * 2147480000 + 7) % 2147483645;
    const F = o.top, R = o.r * (.6 + .4 * Math.exp(-F / (.9 + o.r))) * (1 - .62 * F / o.h), to = Math.atan2(trail(o.z) - o.x, 0), deep = !far && near < 12, tips = [], edge = !far && o.z < 19.5 && near < 8; // the last trees by the way, at the edge of the clearing
    const fits = (pts, lo = 3.5) => pts.every(([x, y, z, r]) => z > NEAR - 1 && (open(x, z) <= 0 || y - r - ground(x, z) > (z > 13.8 ? lo + .5 : 5.5)) && (Math.abs(x - trail(z)) > 1.7 + r || y - r - ground(x, z) > lo)); // over the edge of the clearing only high up
    const leaf = (x, y, z, h, n) => { for (let c = 0; c < n; c++) { const X = x + rnd(-.35, .35), Y = y + rnd(-.25, .2), Z = z + rnd(-.35, .35), w = { x: X, y: Y, z: Z, s: small ? rnd(1.5, 2.5) : rnd(1.25, 2.3), ry: h + rnd(-1.7, 1.7), rx: rnd(.6, 1.7), rz: rnd(-.35, .35) }; if (rnd() < gap(X, Y, Z) * .35 || Math.abs(X - trail(Z)) < 2.4 && Y - ground(X, Z) < (edge && Z < 21.5 ? 3.3 : 5.3) || edge && Z < 16.2 && Y - ground(X, Z) < 7) continue; /* none hang low in front of the falls */ roof.push(w); } };
    const grow = (p, h, el, L, r0, lv, dr = 0) => { // dr: the limb bows down as it goes, and so do its branches
      const m = [0, small ? 8 : 9, small ? 5 : 6, small ? 4 : 4][lv], seg = far ? [0, small ? 6 : 7, 5, 4][lv] : [0, small ? 8 : 11, small ? 6 : 8, small ? 4 : 6][lv], r1 = Math.max(far ? .13 : lv === 3 ? .06 : .1, r0 * (lv === 1 ? .58 : lv === 2 ? .55 : .42));
      let pts = null, H = h, E = el; const last = lv >= (deep ? 3 : 2); // the last limbs close to a rounded tip
      for (let k = 0; k < 4 && !pts; k++) {
        const q = []; let x = p[0], y = p[1], z = p[2], hh = h + (k ? rnd(-.9, .9) : 0), ee = el + (k ? rnd(0, .35) : 0);
        for (let i = 0; i <= m; i++) { q.push([x, y, z, mix(r0, r1, Math.pow(i / m, .85)) * (1 + .16 * noise(x * .9 + lv, y * .9, z * .9)) * (last && i === m ? .22 : 1)]); const kink = rnd() < .35 ? rnd(-.7, .7) : 0; hh += rnd(-.3, .3) + kink; ee = clamp(ee + rnd(-.22, .24) - kink * .3 + (dr ? -.1 : (ee < .2 ? .16 : 0) - (ee > 1.1 ? .12 : 0)), dr ? -.45 : -.08, 1.3); /* limbs rise as they go, never lying level; those that bow, bow more and more */ x += Math.sin(hh) * Math.cos(ee) * L / m; y += Math.sin(ee) * L / m; z += Math.cos(hh) * Math.cos(ee) * L / m; }
        if (fits(q.slice(1), dr ? 3.1 : 3.5)) { pts = q; H = hh; E = ee; }
      }
      if (!pts) return false;
      tube(pts, seg, [0, .58, .52, .46][lv], 1.1, far ? .5 : [0, 1, .95, .8][lv]); if (pts.length >= 5) tips.push(pts);
      const end = pts[m];
      if (lv < (deep ? 3 : 2)) {
        let kids = 0; for (let c = 0; c < 2; c++) kids += grow(end, H + (c ? 1 : -1) * rnd(.35, .85), dr ? Math.max(-.45, E + rnd(-.28, .12)) : E + rnd(-.28, .12), L * rnd(.5, .68), r1 * .97, lv + 1, dr) ? 1 : 0;
        if (!kids) { const a = pts[m - 1], r = end[3], d = Math.hypot(end[0] - a[0], end[1] - a[1], end[2] - a[2]) || 1, sv = seed; tube([0, .8, 1.8, 2.6].map((t, i) => [end[0] + (end[0] - a[0]) / d * t * r, end[1] + (end[1] - a[1]) / d * t * r, end[2] + (end[2] - a[2]) / d * t * r, r * [1, .78, .45, .12][i]]), seg, [0, .58, .52, .46][lv], 1.1, far ? .5 : [0, 1, .95, .8][lv]); seed = sv; } // no branch found room: the limb closes in a rounded tip
        if (lv === 1 && rnd() < .7) { const b = pts[Math.round(m * rnd(.4, .65))]; grow(b, H + (rnd() < .5 ? 1 : -1) * rnd(.9, 1.7), dr ? rnd(-.1, .25) : rnd(.15, .6), L * rnd(.45, .6), b[3] * .62, 2, dr); }
      } else if (!far || near < 7) { leaf(end[0], end[1], end[2], H, small ? 2 : 3); if (!small && lv === 3) { const b = pts[Math.round(m * .5)]; leaf(b[0], b[1], b[2], H, 1); } }
      if (dr && lv === 1) for (let i = m >> 1; i < m; i += 2) { const b = pts[i]; leaf(b[0], b[1] - .15, b[2], H + 1.2, 1); } // the bowing limbs are leafy from halfway out
      if (!far && lv === 2) for (let i = 1; i < m; i += 2) { const b = pts[i]; leaf(b[0], b[1] - .1, b[2], H + (i % 2 ? 1.2 : -1.2), 1); } // leaves hang along the outer limbs too, so that the roof is closed but for patches
      if (!far && near < 10 && lv < 3 && !dr) for (let i = 2; i < m; i += small ? 3 : 2) { const b = pts[i]; if (b[1] - ground(b[0], b[2]) < 3.4 && Math.abs(b[0] - trail(b[2])) < 2.2) continue; if (lv === 1 && i === 4 && near < 8 && (!small || o.giant)) ferns.push({ x: b[0], y: b[1] + b[3] * .85, z: b[2], s: rnd(.45, .8), ry: rnd(0, 6.3), rx: rnd(-.2, .2) }); else twig({ x: b[0], y: b[1] + b[3] * .9, z: b[2], s: rnd(.24, .42), ry: rnd(0, 6.3), rx: rnd(.1, .6), rz: rnd(-.3, .3) }, 1); } // ferns and tufts on its back
      return true;
    };
    const cap = [F - .5, F - .15, F + .15, F + .32, F + .4].map((y, i) => [...spine(o, y), R * [1.03, .94, .7, .32, .06][i]]); tube(cap, far ? 7 : small ? 9 : 14, .6, 1.1, .4); // the crotch of the fork, rounded, under the leaders
    const n = o.giant || o.hf > .62 ? 3 : 2, a0 = to + rnd(-.5, .5), reach = !far && near < 9;
    for (let k = 0; k < n; k++) { const over = reach && (k === 0 || k === 1 && o.z < 30), h = over ? to + (k ? (rnd() < .5 ? -1 : 1) * rnd(.6, 1) : rnd(-.55, .55)) : a0 + k * 6.2832 / n + rnd(-.45, .45), el = over ? rnd(.32, .62) : rnd(.55, .95), sp = spine(o, F - .55); grow([sp[0] + Math.sin(h) * R * .18, sp[1], sp[2] + Math.cos(h) * R * .18], h, el, o.giant ? rnd(6.5, 9) : rnd(5, 7.5), R * .8, 1); }
    if (edge) for (let k = 0; k < 1; k++) { const y0 = rnd(3.2, Math.max(3.3, Math.min(F - .5, 4.6))), h = to * 1.35 + rnd(-.4, .4), sp = spine(o, y0); grow([sp[0] + Math.sin(h) * R * .3, sp[1], sp[2] + Math.cos(h) * R * .3], h, rnd(.12, .3), rnd(6, 9), R * .5, 1); } // at the edge of the clearing they reach out over the way and towards the falls
    if (edge) for (let k = 0; k < 2; k++) { const y0 = Math.min(F - .3, rnd(3.8, 4.6)), h = to * (1.15 + .4 * k) + rnd(-.2, .2), sp = spine(o, y0); grow([sp[0] + Math.sin(h) * R * .3, sp[1], sp[2] + Math.cos(h) * R * .3], h, rnd(.3, .45), rnd(5, 7), R * .45, 1, 1); } // and lower, a roof of limbs and leaves over the last thicket, which the visitor passes under before the falls show
    if (!far && near < 7.5 && o.r > .4) for (let k = 0; k < (o.giant ? 2 : 1); k++) { const y0 = rnd(2.5, Math.max(2.6, Math.min(F - .7, 4.2))), h = to + rnd(-.6, .6) + (k ? (rnd() < .5 ? -1 : 1) * .9 : 0), sp = spine(o, y0); grow([sp[0] + Math.sin(h) * R * .3, sp[1], sp[2] + Math.cos(h) * R * .3], h, rnd(.28, .5), o.giant ? rnd(6, 8.5) : rnd(4.5, 7), R * .5, 1); } // a heavy limb leaves low, below the fork, and rises out over the way
    if (!tips.length) tips.push(cap);
    seed = sw; return tips;
  };
  for (let tries = 0; trees.length < (small ? 84 : 158) && tries < 16000; tries++) { // the first few are giants, close beside the path; many stand far ahead of him, where the path ends
    const n = trees.length, giant = n < (small ? 11 : 14), z = !giant && n % 4 === 0 ? rnd(17.4, 31) : rnd(17, FZ), back = n % 4 === 0, r = giant ? rnd(1, 1.5) : back ? rnd(.42, .7) : .5 + Math.pow(rnd(), 1.5) * .55, x = giant ? trail(z) + (n % 2 ? -1 : 1) * rnd(1.5 + r * 1.7, small ? 5 : 7.2) : back ? trail(z) + (n % 2 ? -1 : 1) * rnd(1.5, 8) : small ? rnd(-13, 13) : trail(z) + (rnd() < .5 ? -1 : 1) * Math.pow(rnd(), .8) * 27;
    if (Math.abs(x - trail(z)) < 1.35 + r * 1.7 || glade(x, z) > .1 || track(x, z) < r * 1.5 + (back ? .4 : .7) || open(x, z) > 0 || z < 27 && bed(x, z) < 1.6 + r * 1.6) continue;
    if (trees.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r + r) * 1.55 + (back ? .4 : .8))) continue;
    const o = { x, z, y: ground(x, z), r, giant, h: (small ? rnd(23, 32) : rnd(17, 27)) * (.75 + Math.min(r, 1) * .35), lx: rnd(-.09, .09), lz: rnd(-.07, .07), b: rnd(.12, .5), p1: rnd(0, 9), p2: rnd(0, 9), roots: [], knots: [] };
    const m = r > .4 ? 5 + (rnd() * 3 | 0) : 3; for (let k = 0; k < m; k++) o.roots.push([(k + rnd(-.3, .3)) / m * 6.2832, rnd(.55, 1.15)]); for (let k = 0; k < (r > .4 ? 4 : 1); k++) o.knots.push([rnd(0, 6.3), rnd(.8, 9), rnd(-.14, .24)]);
    bend(o, false); trees.push(o);
  }
  for (const [i, o] of trees.entries()) {
    const near = Math.abs(o.x - trail(o.z)); trunk(o, small ? (o.giant ? 22 : 11) : o.giant ? 44 : near < 9 ? 20 : 12, small ? (o.giant ? 14 : 8) : o.giant ? 26 : near < 9 ? 14 : 9);
    if (near < 10) for (const [a, k] of o.roots) { // roots: out from the foot, over the ground, down into it
      const L = o.r * rnd(2.2, 4.4) + .5, n = small ? 7 : 11, pts = []; let x = o.x + Math.sin(a) * o.r * .55, z = o.z + Math.cos(a) * o.r * .55, h = a; const r0 = o.r * .27 * k + .02;
      for (let j = 0; j <= n; j++) { const t = j / n, r = r0 * Math.pow(1 - t, .75) + .012; pts.push([x, ground(x, z) + r * (.55 - 1.5 * t * t) + o.r * .3 * Math.pow(1 - t, 5), z, r]); h += rnd(-.34, .34); x += Math.sin(h) * L / n; z += Math.cos(h) * L / n; }
      tube(pts, small ? 6 : 9, .6); if (o.giant && rnd() < .7) { const f = pts[3 + (rnd() * 3 | 0)], b = h + rnd(-1.3, 1.3), q = []; for (let j = 0; j <= 6; j++) { const t = j / 6, X = f[0] + Math.sin(b) * t * L * .5, Z = f[2] + Math.cos(b) * t * L * .5, r = f[3] * .62 * (1 - t) + .01; q.push([X, ground(X, Z) + r * (.5 - 1.6 * t * t), Z, r]); } tube(q, small ? 5 : 7, .5); }
    }
    // limbs that rise into the roof, branches that leave them, and leaves on every branch
    const n = (small ? 2 : 3) + (o.r > .75 ? 1 : 0) + (o.r > 1.1 ? 1 : 0), reach = [];
    for (let j = 0; j < n; j++) {
      const over = j < (small ? 3 : 1) && near < 6, up = over ? rnd(.2, .38) : rnd(.18, .7), y = o.h * up, [sx, sy, sz] = spine(o.o0 || o, y), a = over ? Math.atan2(trail(o.z) - o.x, rnd(-3, 5)) : rnd(0, 6.3), L = rnd(3.2, 6.8) * (.7 + Math.min(o.r, 1) * .6), r0 = Math.min(girth(o, a, y) * .55, .05 + o.r * .2), pts = [];
      let el = rnd(.15, .7), h = a, x = sx, Y = sy, z = sz; const m = small ? 5 : 7;
      for (let q = 0; q <= m; q++) { pts.push([x, Y, z, r0 * (1 - .82 * q / m) * (q === m ? .12 : 1)]); h += rnd(-.22, .22); el = clamp(el + rnd(-.12, .2), -.1, 1.1); x += Math.sin(h) * Math.cos(el) * L / m; Y += Math.sin(el) * L / m; z += Math.cos(h) * Math.cos(el) * L / m; }
      if (o.top) rnd(); else tube(pts, small ? 5 : 7, .45); reach.push(pts);
      const B = small ? 3 : 4; for (let b = 0; b < B; b++) {
        const f = pts[Math.min(m, 2 + Math.round(b / B * (m - 1)))], ba = h + (b % 2 ? 1 : -1) * rnd(.5, 1.2), be = rnd(-.1, .7), bl = rnd(1.1, 2.4), q = [0, .35, .7, 1].map((t) => [f[0] + Math.sin(ba) * Math.cos(be) * bl * t, f[1] + Math.sin(be) * bl * t - .18 * bl * t * t, f[2] + Math.cos(ba) * Math.cos(be) * bl * t, Math.max(.006, f[3] * .5 * (1 - .85 * t))]);
        if (o.top) rnd(); else tube(q, 4, .3); for (let c = 0; c < (small ? 5 : 5); c++) { const t = rnd(.2, 1) * 3, k = Math.min(2, t | 0), g = t - k, u = q[k], w = q[k + 1]; const X = mix(u[0], w[0], g), Y = mix(u[1], w[1], g), Z = mix(u[2], w[2], g); if (rnd() < gap(X, Y, Z)) continue; (o.top ? spare : roof).push({ x: X, y: Y, z: Z, s: (small ? rnd(1.6, 2.7) : rnd(1.3, 2.4)), ry: ba + (c % 2 ? 1 : -1) * rnd(.2, 1.3), rx: rnd(.7, 1.75), rz: rnd(-.3, .3) }); }
      }
    }
    // climbers on the bark, and ferns that have found a hold in it
    if (near < 9 && o.r > .3) {
      for (let q = 0; q < (small ? 14 : 34) * (o.giant ? 1.6 : .7); q++) { const y = Math.pow(rnd(), 1.4) * (o.giant ? 6.5 : 4) + .15, a = o.roots[q % o.roots.length][0] + rnd(-.55, .55) + y * .12, p = skinAt(o, a, y); const tw = { x: p[0], y: p[1], z: p[2], s: rnd(.28, .62), ry: a + rnd(-.8, .8), rx: rnd(.15, .8), rz: rnd(-.7, .7) }; if (!o.top || y < o.top - .3) twig(tw, q % 3 ? 1 : 0); }
      if (o.giant) for (let q = 0; q < 4; q++) { const y = rnd(1.8, 7), a = rnd(0, 6.3), p = skinAt(o, a, y); const fe = { x: p[0], y: p[1], z: p[2], s: rnd(.8, 1.4), ry: a, rx: rnd(.7, 1.15) }; if (!o.top || y < o.top - .4) ferns.push(fe); }
    }
    oldTips.push(reach); limbTips.push(o.top ? crown(o, near) : reach); if (i % 24 === 23) await pause();
  }
  // lianas: some hang in long loops from one limb to another, some straight down; none in the visitor's face
  const clear = (pts) => pts.every(([x, y, z]) => Math.abs(x - trail(z)) > 1.15 || y - ground(x, z) > 2.9);
  const hang = (tips, build) => {
  for (let i = 0, made = 0; i < 900 && made < (small ? 14 : 30); i++) {
      const A = tips[rnd() * trees.length | 0], a = A[rnd() * A.length | 0][2 + (rnd() * 3 | 0)], pts = []; if (Math.abs(a[0] - trail(a[2])) > 11) continue;
      if (rnd() < .75) { const B = tips[rnd() * trees.length | 0], b = B[rnd() * B.length | 0][2 + (rnd() * 3 | 0)], far = Math.hypot(a[0] - b[0], a[2] - b[2]); if (far < 2.5 || far > 10) continue; const sag = rnd(1.5, 4.5); for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push([mix(a[0], b[0], t) + noise(t * 6, i, 1) * .22, mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t) + noise(t * 6, i, 7) * .22, rnd(.022, .032) * (1 + (i % 3) * .35)]); } }
      else { const low = ground(a[0], a[2]), end = low + (rnd() < .4 ? -.05 : rnd(1, 3)), tw = rnd(.15, .5), wd = rnd(3, 9); for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push([a[0] + (Math.sin(t * wd + i) + .35 * Math.sin(t * wd * 2.7 + i)) * tw * Math.min(1, t * 2), mix(a[1], end, t), a[2] + (Math.cos(t * wd * .9 + i) + .3 * Math.sin(t * wd * 3.1)) * tw * Math.min(1, t * 2), mix(.03, .016, t * t) * (1 + (i % 4) * .3) * (k === 16 ? .3 : 1)]); } }
      if (!clear(pts) || pts.some((p) => p[1] < ground(p[0], p[2]) - .1)) continue; made++; if (build) tube(pts, small ? 4 : 5, .2); else rnd();
      if (i % 2) for (let k = 0; k < 5; k++) { const p = pts[2 + (rnd() * 11 | 0)]; const tw = { x: p[0], y: p[1], z: p[2], s: rnd(.3, .55), ry: rnd(0, 6.3), rx: rnd(1.4, 2.6), rz: 0 }; if (build) twig(tw, 1); }
    }
  };
  hang(oldTips, false); { const sw = seed; seed = 271828; hang(limbTips, true); seed = sw; } // drawn once in numbers only, from the limbs the trees once had, and then hung from the crowns
  // further off, trunk after trunk as far as the eye goes into the green dark: old trees whose crowns are lost in the roof
  for (let tries = 0, k = 0; k < (small ? 80 : 110) && tries < 9000; tries++) {
    const ahead = k % 3 === 0, z = ahead ? rnd(17.5, 31) : rnd(17, FZ), r = rnd(.45, 1.05), x = trail(z) + (rnd() < .5 ? -1 : 1) * (ahead ? rnd(1.9 + r * 1.2, 5.5) : rnd(3.2 + r, small ? 12 : 24)); // a third of them stand nearer the way, ahead, where it goes on into the trees
    if (glade(x, z) > .05 || track(x, z) < r * 1.5 + .6 || open(x, z) > 0 || z < 27 && bed(x, z) < 1.6 + r * 1.6 || trees.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r + r) * 1.4 + .6)) continue;
    const o = { x, z, y: ground(x, z), r, h: rnd(16, 24), lx: rnd(-.06, .06), lz: rnd(-.05, .05), b: rnd(.1, .4), p1: rnd(0, 9), p2: rnd(0, 9), roots: [], knots: [[rnd(0, 6.3), rnd(1, 8), rnd(-.1, .2)]] };
    for (let q = 0; q < 5; q++) o.roots.push([(q + rnd(-.3, .3)) / 5 * 6.2832, rnd(.5, 1.1)]); trees.push(o); k++; bend(o, true); trunk(o, small ? 9 : 12, small ? 7 : 9); crown(o, Math.abs(x - trail(z)), Math.abs(x - trail(z)) > 7); // those by the way have whole crowns, the rest are lost in the mist
  }
  // a bush: shoots from the root and from low stems hidden in its own leaves, the lowest spreading wide, the highest standing up, so that no bare stem shows
  const bush = (x, z, H, n, size = 1, kind = null) => { if (wet({ x, z })) return; const y0 = ground(x, z) - .05, k = kind ?? [0, 1, 1, 2, 3][rnd() * 5 | 0];
    for (let q = 0; q < n; q++) { const v = Math.pow(rnd(), .85), r = rnd(0, .22) * H * (1 - v), a = rnd(0, 6.3); twig({ x: x + Math.sin(a) * r, y: y0 + v * H * .72, z: z + Math.cos(a) * r, s: rnd(.72, 1.1) * size * (1.05 - .3 * v), ry: q * 2.4 + rnd(-.4, .4), rx: mix(1.35, .3, v) + rnd(-.2, .2), rz: rnd(-.25, .25) }, q % 3 ? k : [0, 1, 1, 2, 3][rnd() * 5 | 0]); } };
  for (let i = 0, k = 0; k < few(small ? 64 : 120) && i < 4000; i++) { const z = rnd(18, FZ), off = (small ? 1.3 : 1.8) + Math.pow(rnd(), 1.4) * (small ? 5.5 : 12), x = trail(z) + (rnd() < .5 ? -1 : 1) * off; if (open(x, z) > 0 || glade(x, z) > .15 || small && off < 2.4 && z > 34) continue; k++; const H = rnd(1.4, 3.6) * Math.min(1, .45 + off * .2); bush(x, z, H, Math.round((small ? 8 : 11) + H * (small ? 3 : 4.5)), off < 3 ? .85 : 1); }
  // bushes: many branches from one root
  const shrub = (x, z, n, s, kind) => { if (wet({ x, z })) return; const y = ground(x, z) - .04, k = kind ?? [0, 1, 2, 3][rnd() * 4 | 0]; for (let q = 0; q < n; q++) twig({ x: x + rnd(-.08, .08), y, z: z + rnd(-.08, .08), s: s * rnd(.7, 1.2), ry: q * 2.4 + rnd(-.4, .4), rx: rnd(.12, 1.15), rz: rnd(-.2, .2) }, k); };
  for (let i = 0; i < few(small ? 250 : 400); i++) { const z = rnd(NEAR, FZ - 1), off = (small ? .85 : 1.4) + Math.pow(rnd(), small ? 1.7 : 1.35) * (small ? 5 : 12), x = trail(z) + (rnd() < .5 ? -1 : 1) * off; if (open(x, z) > .5) continue; const low = glade(x, z); if (rnd() < low * .45) continue; shrub(x, z, small ? 6 : 8, mix(Math.min(rnd(.7, 1.7), off - (small ? .35 : .55)), rnd(.22, .42), low)); }
  // seedlings, hardly a hand high, all over the floor
  for (let i = 0; i < few(small ? 260 : 900); i++) { const z = rnd(NEAR, FZ - 1), off = .75 + Math.pow(rnd(), 1.6) * 7, x = trail(z) + (rnd() < .5 ? -1 : 1) * off; if (open(x, z) > .5) continue; twig({ x, y: ground(x, z) - .02, z, s: rnd(.16, .38), ry: rnd(0, 6.3), rx: rnd(0, .7), rz: rnd(-.3, .3) }, [0, 1, 3][i % 3]); }
  // The last thicket: branches from the ground to well above the head, right across the way. The cave stays hidden behind it until the visitor pushes through, and they part round him as he does
  const TZ = 16.8; for (let i = 0; i < (small ? 36 : 64); i++) { const side = i % 2 ? 1 : -1, z = TZ + rnd(-1.3, 1.3), x = trail(z) + side * (i < (small ? 20 : 28) ? .85 + Math.pow(rnd(), 1.2) * 2.6 : rnd(3, 11)); bush(x, z, rnd(3.8, 5.6), small ? 24 : 34, .95, [0, 1, 0, 2][i % 4]); }
  for (let i = 0; i < (small ? 14 : 26); i++) { const z = TZ + rnd(-1.4, 1.4); shrub(trail(z) + (i % 2 ? 1 : -1) * rnd(.7, 9), z, 11, rnd(1.1, 1.8)); }
  // The crest of the falls and the cliff over the mouth are overgrown; lower down, where the visitor will stand, the rock stays bare
  for (let i = 0; i < (small ? 110 : 300); i++) { const w = wall(-rnd(.34, .78), rnd(.25, 2.9)); if (w.y < 9.5) continue; for (let q = 0; q < 3; q++) crest.push({ x: w.x, y: w.y, z: w.z + .1, s: rnd(1.4, 2.8), ry: rnd(-1.2, 1.2), rx: rnd(.6, 2), rz: rnd(-.4, .4) }); }
  // Grass: thick in the glades, in a few dark tufts along the path
  { const P = [], U = [], S = [], I = [], [ux, uy, uw, uh] = LEAVES[2]; for (let b = 0; b < (small ? 7 : 11); b++) { const a = b * 2.4 + rnd(-.4, .4), L = rnd(.6, 1.1), lean = rnd(.12, .55), w = rnd(.011, .019), r = rnd(0, .07), o = P.length / 3, cx = Math.sin(a), cz = Math.cos(a), sh = rnd(.7, 1.2); for (let k = 0; k <= 4; k++) { const t = k / 4, d = r + lean * L * t * t, y = L * t * (1 - .35 * lean * t); for (const s of [-1, 1]) { P.push(cx * d + cz * s * w * (1 - t * t * .95), y, cz * d - cx * s * w * (1 - t * t * .95)); U.push(ux + uw * (.5 + s * .1), uy + uh * (.25 + t * .5)); S.push(sh * (.5 + .7 * t)); } if (k) { const q = o + (k - 1) * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setAttribute("sh", new T.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i) * .5, z = n.getZ(i) * .5, l = Math.hypot(x, 1, z); n.setXYZ(i, x / l, 1 / l, z / l); } } // lit as the ground is lit
    const l = []; for (let i = 0, k = 0; k < few(small ? 700 : 2300) && i < 30000; i++) { const z = rnd(NEAR + .5, FZ - 4), off = Math.pow(rnd(), 1.3) * 6, x = trail(z) + (rnd() < .5 ? -1 : 1) * off, gl = glade(x, z); if (rnd() > gl * .9 + .06 || off < .55 && rnd() < .85 || noise(x * .9, 4, z * .9) < -.12 || wet({ x, z }) || open(x, z) > .5) continue; k++; l.push({ x, y: ground(x, z) - .02, z, s: rnd(.14, .34) * (off < 1 ? .6 : 1), ry: rnd(0, 6.3), rx: rnd(-.12, .12), rz: rnd(-.12, .12) }); }
    many(g, foliage(sheet, { own: true, lo: [.5, .64, .27], hi: [.92, .92, .42], mid: .1, gloss: .5, rough: .5 }), l); }
  // twigs and dead branches on the floor
  for (let i = 0; i < few(small ? 60 : 170); i++) { const z = rnd(NEAR + 1, FZ - 2), off = rnd(.3, 6), x = trail(z) + (rnd() < .5 ? -1 : 1) * off, a = rnd(0, 6.3), L = off < 1.4 ? rnd(.25, .7) : rnd(.5, 2.4), r = rnd(.008, .014) * (1 + L * .7); if (open(x, z) > .5 || wet({ x, z })) continue; let h = a, X = x, Z = z; const pts = []; for (let k = 0; k <= 5; k++) { pts.push([X, ground(X, Z) + r * .8 + rnd(0, .02), Z, r * (1 - .6 * k / 5)]); h += rnd(-.4, .4); X += Math.sin(h) * L / 5; Z += Math.cos(h) * L / 5; } tube(pts, 5, .3, .5); }
  // a few great trees lying where they fell, none across the way
  for (let i = 0, k = 0; k < (small ? 3 : 7) && i < 300; i++) { const z = rnd(TZ + 5, FZ - 6), x = trail(z) + (rnd() < .5 ? -1 : 1) * rnd(2.6, 9), r = rnd(.22, .48), L = rnd(5, 9), a = rnd(0, 6.3), pts = []; for (let q = 0; q <= 9; q++) { const X = x + Math.sin(a) * L * q / 9, Z = z + Math.cos(a) * L * q / 9; pts.push([X, ground(X, Z) + r * .55, Z, r * (1 - .35 * q / 9) * (1 + .08 * noise(q, i, 3))]); } if (pts.some(([X, , Z]) => Math.abs(X - trail(Z)) < 1.5 || Z < TZ + 3 || track(X, Z) < r + .5 || wet({ x: X, z: Z }))) continue; k++; pts.unshift([...pts[0].slice(0, 3), .01]); pts.push([...pts.at(-1).slice(0, 3), .01]); tube(pts, small ? 10 : 18, .8);
    for (let q = 0; q < 12; q++) { const p = pts[1 + (rnd() * 9 | 0)]; twig({ x: p[0] + rnd(-.2, .2), y: p[1] + p[3] * .8, z: p[2], s: rnd(.2, .5), ry: rnd(0, 6.3), rx: rnd(0, .9), rz: 0 }, q % 2); } }
  await pause();
  // Bark: the photograph of real bark, darkened by damp, with moss low down, on ledges and on the side that stays wet
  const bark = lit(new T.MeshStandardMaterial({ map: kitTex["bark.col"], normalMap: kitTex["bark.nor"], roughness: .82 }), (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float th; varying float vTh; varying vec3 vNw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTh=th; vNw=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vTh; varying vec3 vNw; float mossK, crack;")
      .replace("#include <map_fragment>", `{ vec2 uv=vMapUv; vec3 a=texture2D(map,uv).rgb, b=texture2D(map,uv*vec2(.37,.31)+.4).rgb; float l=dot(a,vec3(.3,.55,.15)), big=vn(vFw.xy*.7+vFw.z*.9);
        // furrows that run up the trunk, broken and never quite straight
        vec2 f=vec2(uv.x*7.+(vn(uv*vec2(2.,1.3))-.5)*1.6,uv.y*1.1); float fu=abs(vn(f)*2.-1.), f2=abs(vn(f*vec2(2.3,2.6)+5.)*2.-1.); crack=smoothstep(.02,.34,fu)*(.55+.45*smoothstep(.02,.3,f2)); crack=mix(crack,.72,smoothstep(.2,.8,fwidth(f.x))); crack=mix(1.,crack,smoothstep(.3,.7,vTh));
        vec3 c=mix(a,a*b*3.4,.55)*mix(vec3(1.02,.9,.74),vec3(.78,.74,.68),big)*mix(.26,1.12,crack); c*=.7+.75*l;
        vec3 n=normalize(vNw); float tuft=vn(vFw.xy*11.+vFw.z*7.)*.55+vn(vFw.zy*27.+vFw.x*13.)*.45;
        mossK=smoothstep(.34,.64,vn(vFw.xz*.9+vFw.y*.55)*.4+vn(vec2((vFw.x+vFw.z)*2.3,vFw.y*.2))*.24+smoothstep(4.5,.1,vFw.y)*.3+max(0.,n.y)*.8+max(0.,n.z*.6+n.x*.3)*.2+(tuft-.5)*.22+(1.-crack)*.08+.1)*smoothstep(.12,.45,vTh+.1);
        vec3 mo=mix(vec3(.012,.03,.008),vec3(.085,.18,.038),tuft*tuft*1.4)*(1.+.6*max(0.,n.y)); mo=mix(mo,vec3(.1,.14,.04),smoothstep(.6,.8,vn(vFw.xz*2.3+vFw.y))*.3*tuft); c=mix(c,mo,mossK*.95);
        float li=smoothstep(.66,.8,vn(vFw.xy*3.1+vFw.z*2.7))*smoothstep(.45,.7,vn(vFw.zy*9.))*(1.-mossK); c=mix(c,vec3(.17,.2,.16),li*.5);
        c*=mix(vec3(1.9,1.95,1.5),vec3(1.),smoothstep(.2,.45,vTh)); diffuseColor.rgb*=c; gloss=mix(.22,.06,mossK)*crack*crack*smoothstep(.15,.4,vTh); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float h=crack*.035*vTh+mossK*(.02+.03*(vn(vFw.xy*11.+vFw.z*7.)*.55+vn(vFw.zy*27.+vFw.x*13.)*.45)); vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), rx=cross(dy,normal), ry=cross(normal,dx); float k=dot(dx,rx); vec3 g=sign(k)*(dFdx(h)*rx+dFdy(h)*ry); g*=min(1.,abs(k)*.9/(length(g)+1e-9)); normal=normalize(abs(k)*normal-g); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.72,.92,vn(vFw.xz*1.3+vFw.y*.6)),1.,mossK);");
  });
  for (const { P, N, U, H, I } of piles.values()) {
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setAttribute("th", new T.Float32BufferAttribute(H, 1)); g.setIndex(I); g.computeBoundingBox();
    const m = new T.Mesh(g, bark); m.frustumCulled = false; scene.add(m); stretches.push([m, g.boundingBox.min.z, g.boundingBox.max.z]);
  }
  KINDS.forEach((k, i) => twigs[i].length && many(k.geo, k.mat, dry(twigs[i]))); many(far3, leafS, roof);
  await pause();

  // ---- Photographed plants of the forest floor: ferns, broad round leaves, glossy heart-shaped leaves and shrubs, thickest along the path, so that the visitor walks between them ----
  const kitMat = {}, kitPlant = (name) => kitMat[name] || (kitMat[name] = foliage(kitTex[name + ".col"], { nor: kitTex[name + ".nor"], lo: [.46, .58, .4], hi: [.9, .98, .7], mid: .2, gloss: name[0] === "f" ? .5 : 1.1, rough: name[0] === "f" ? .6 : .34 }));
  const sow = (name, n, near, far, s0, s1, pow = 1) => {
    if (!kitGeo[name]) return; const sh = KIT.models[name].shapes, lists = sh.map(() => []);
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      const z = rnd(NEAR, FZ - 1), off = near + Math.pow(rnd(), pow) * (far - near), x = trail(z) + (rnd() < .5 ? -1 : 1) * off, k = rnd() * sh.length | 0, low = glade(x, z), s = rnd(s0, s1) * (1 - .55 * low), half = Math.max(sh[k].span[0], sh[k].span[2]) * .5 * s;
      if (open(x, z) > .5 || wet({ x, z }) || low > .2 && name[0] !== "f" || off - half < .45 && sh[k].span[1] * s > .45) continue; // nothing tall reaches across the path
      lists[k].push({ x, y: ground(x, z) - .04, z, s, ry: rnd(0, 6.3), rx: rnd(-.1, .1), rz: rnd(-.1, .1) }); i++;
    }
    if (name === "fern_02") ferns.forEach((o, i) => lists[i % lists.length].push(o));
    lists.forEach((l, k) => l.length && many(kitGeo[name][k], kitPlant(name), l));
  };
  sow("fern_02", few(small ? 170 : 330), small ? .5 : .6, small ? 4 : 9, .8, 2, 1.7); sow("calathea_orbifolia_01", few(small ? 80 : 85), small ? .7 : .8, small ? 3.4 : 6, 1.3, 2.6, 1.5);
  sow("anthurium_botany_01", few(small ? 60 : 80), .8, 5, 1.6, 3, 1.5); sow("shrub_02", few(small ? 80 : 150), 1.3, 10, 1.1, 2.2, 1.2);

  // ---- Stones: scanned rocks. Far and small ones are the same rocks with fewer corners ----
  const thin = (g, cell) => { // corners that fall in one small cube become one; the picture on the rock keeps its seams
    const p = g.attributes.position, u = g.attributes.uv, I = g.index.array, at = new Map(), sum = [], own = new Map(), pos = [], uv = [], cnt = [], of = [], tri = [];
    const pk = new Int32Array(p.count), vk = new Int32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x / cell) + "," + Math.round(y / cell) + "," + Math.round(z / cell); let a = at.get(k); if (a === undefined) { a = sum.length; at.set(k, a); sum.push([0, 0, 0, 0]); } const s = sum[a]; s[0] += x; s[1] += y; s[2] += z; s[3]++; pk[i] = a;
      const q = a + "," + Math.round(u.getX(i) * 9) + "," + Math.round(u.getY(i) * 9); let b = own.get(q); if (b === undefined) { b = of.length; own.set(q, b); of.push(a); uv.push(0, 0); cnt.push(0); } uv[b * 2] += u.getX(i); uv[b * 2 + 1] += u.getY(i); cnt[b]++; vk[i] = b;
    }
    const seen = new Set(); for (let i = 0; i < I.length; i += 3) { const a = pk[I[i]], b = pk[I[i + 1]], c = pk[I[i + 2]]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((m, n) => m - n).join(); if (seen.has(k)) continue; seen.add(k); tri.push(vk[I[i]], vk[I[i + 1]], vk[I[i + 2]]); }
    of.forEach((a, b) => { const s = sum[a]; pos.push(s[0] / s[3], s[1] / s[3], s[2] / s[3]); uv[b * 2] /= cnt[b]; uv[b * 2 + 1] /= cnt[b]; });
    const n = new T.BufferGeometry(); n.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); n.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); n.setIndex(tri); n.computeVertexNormals();
    const N = n.attributes.normal, S = sum.map(() => [0, 0, 0]); of.forEach((a, b) => { S[a][0] += N.getX(b); S[a][1] += N.getY(b); S[a][2] += N.getZ(b); }); of.forEach((a, b) => { const s = S[a], l = Math.hypot(...s) || 1; N.setXYZ(b, s[0] / l, s[1] / l, s[2] / l); }); return n;
  };
  if (kitGeo.rock_moss_set_01) {
    const sh = KIT.models.rock_moss_set_01.shapes, name = "rock_moss_set_01", big = kitGeo[name].map((g) => thin(g, small ? .15 : .075)), little = kitGeo[name].map((g) => thin(g, small ? .34 : .21)), lists = [sh.map(() => []), sh.map(() => [])];
    const stone = lit(new T.MeshStandardMaterial({ map: kitTex[name + ".col"], normalMap: kitTex[name + ".nor"], roughness: .6 }), (s) => { // wet from the spray, mossy on top
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNw; varying float vId;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvNw=mat3(instanceMatrix)*normal; vId=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*43758.5);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vNw; varying float vId; float mossK;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          { vec3 n=normalize(vNw); float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)), tuft=vn(vFw.xz*13.+vFw.y*9.)*.55+vn(vFw.xz*31.+vFw.y*17.)*.45, path=smoothstep(1.7,.7,abs(vFw.x-(sin(vFw.z*.13+.4)*2.4*smoothstep(14.,23.,vFw.z))));
            vec3 grey=mix(vec3(l),diffuseColor.rgb,.5)*mix(vec3(.72,.76,.78),vec3(.95,.86,.74),vId); grey*=.42+.72*l;
            mossK=smoothstep(.42,.66,n.y*.5+vn(vFw.xz*1.9+vId*9.)*.4+(tuft-.5)*.25+vId*.12-path*.34);
            vec3 mo=mix(vec3(.012,.022,.005),vec3(.11,.15,.028),tuft*tuft*1.4); diffuseColor.rgb=mix(grey*mix(1.,.8,path),mo,mossK*.92); gloss=mix(mix(.6,1.3,path),.08,mossK); }`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.6,.42,smoothstep(1.8,.8,abs(vFw.x-sin(vFw.z*.13+.4)*2.4*smoothstep(14.,23.,vFw.z)))),1.,mossK);");
    });
    const grit = [], lay = (x, z, s, k, flat, lvl, sink) => { if (wet({ x, z }) && lvl) return; lists[lvl][k].push({ x, y: ground(x, z) - sh[k].span[1] * s * flat * sink, z, sx: s, sy: s * flat, sz: s, ry: rnd(0, 6.3), rx: rnd(-.12, .12), rz: rnd(-.12, .12) }); };
    for (let i = 0; i < (small ? 170 : 300); i++) { const z = rnd(NEAR, FZ - 2), x = trail(z) + rnd(-1.5, 1.5) * (.45 + rnd() * .55); lay(x, z, rnd(.09, .27), i % sh.length, rnd(.42, .75), 1, rnd(.22, .46)); } // the path itself: worn stones, sunk in the earth
    for (let i = 0; i < (small ? 70 : 170); i++) { const z = rnd(NEAR, FZ - 2), x = trail(z) + rnd(-1, 1) * rnd(.4, 4.5); if (wet({ x, z })) continue; const s = rnd(.018, .062); grit.push({ x, y: ground(x, z) + s * .15, z, sx: s * rnd(.8, 1.3), sy: s * rnd(.5, .85), sz: s, ry: rnd(0, 6.3), rx: rnd(-.3, .3) }); } // pebbles
    for (let i = 0; i < (small ? 18 : 52); i++) { const z = rnd(NEAR + .6, FZ - 2), k = i % sh.length, s = rnd(.2, .62), half = Math.max(sh[k].span[0], sh[k].span[2]) * .5 * s, x = trail(z) + (rnd() < .5 ? -1 : 1) * rnd(.85 + half, 6.5); if (open(x, z) > .5 || track(x, z) < half + .5) continue; lay(x, z, s, k, rnd(.75, 1.05), 0, rnd(.15, .32)); } // boulders beside it
    for (let i = 0; i < (small ? 14 : 34); i++) { const z = rnd(13.5, 26), [a, sl] = brook(z), x = -1.3 - a + (i % 2 ? 1 : -1) * rnd(1.1, 1.9) / sl; if (Math.abs(x - trail(z)) > 1.1) lists[i % 3 ? 1 : 0][i % sh.length].push({ x, y: ground(x, z) - .08, z, s: rnd(.12, .34), ry: rnd(0, 6.3) }); } // along the stream
    lists.forEach((ls, lvl) => ls.forEach((l, k) => l.length && many((lvl ? little : big)[k], stone, l)));
    { const g = new T.IcosahedronGeometry(1, small ? 1 : 2), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 1.3, y * 1.3, z * 1.3) * .5; n.setXYZ(i, x, y, z); p.setXYZ(i, x * k, y * k, z * k); u.setXY(i, .3 + x * .05, .3 + z * .05 + y * .02); } many(g, stone, grit); }
  }
  await pause();

  // ---- The floor: fallen leaves under the trees, and some on the path too; the path is dark, damp trodden earth and stones, with a little grey sand and water standing in the hollows; sand by the stream ----
  const zs = []; for (let z = FZ + 4; z > 12.4; z -= small ? .42 : .24) zs.push(z);
  const hollow = (x, z) => { let m = 0; for (let k = 0; k < 8; k++) m += ground(x + Math.sin(k * .785) * .55, z + Math.cos(k * .785) * .55); return m / 8 - ground(x, z); };
  const fg = grid(zs, small ? 64 : 130, (z, t) => { const half = 24 + Math.max(0, z - 20) * .3, x = trail(z) + Math.sign(t - .5) * Math.pow(Math.abs(t * 2 - 1), 1.75) * half, off = Math.abs(x - trail(z)); const hole = off < 2.4 ? hollow(x, z) : 0; return { x, y: ground(x, z) + .02 + Math.max(0, hole - .022) + (hole > .022 ? 0 : off < 6 ? (noise(x * 3.1, 5, z * 3.1) * .035 + noise(x * 8, 2, z * 8) * .014) * smooth((z - 15) / 2) : 0), z }; });
  { const p = fg.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), off = x - trail(z); a[i * 3] = off; a[i * 3 + 1] = Math.min(9, bed(x, z)); a[i * 3 + 2] = Math.abs(off) < 2.4 ? hollow(x, z) : 0; } fg.setAttribute("gd", new T.BufferAttribute(a, 3)); }
  const floor = lit(new T.MeshStandardMaterial({ roughness: 1, side: T.DoubleSide }), (s) => {
    Object.assign(s.uniforms, { tG: { value: kitTex["ground.col"] }, tGN: { value: kitTex["ground.nor"] }, tC: { value: floorTex }, tN: { value: floorNor } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 gd; varying vec3 vGd;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGd=gd;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tG,tGN,tC,tN; varying vec3 vGd; float leafy, sandy, pool, mossK, cover;")
      .replace("#include <map_fragment>", `{ vec2 p=vFw.xz; 
        // towards the falls the soil thins out to single grains on the moss, and it stays away from the stream there
        float rim=(vFw.z-12.5-.9*vn(p*1.3)-.5*vn(p*3.)-1.*smoothstep(1.9,.9,vGd.y))/1.5, gr=rim-vn(p*19.)*.5-vn(p*47.)*.5; cover=rim>1.1?1.:gr/max(fwidth(gr),.03)+.5; if(cover<=0.) discard;
        float n1=vn(p*.9), n2=vn(p*3.1), n3=vn(p*.33+7.), n4=vn(p*9.);
        float pd=abs(vGd.x)+(n1-.5)*1.3+(n2-.5)*.6, path=smoothstep(1.75,.7,pd);
        vec2 q=mat2(.8,.6,-.6,.8)*p; vec3 l1=texture2D(tG,p*.55).rgb, l2=texture2D(tG,q*.43+.31).rgb, le=mix(l1,l2,smoothstep(.4,.6,vn(p*.5+3.))); float ll=dot(le,vec3(.3,.55,.15));
        vec3 e1=texture2D(tC,p*.42).rgb, e2=texture2D(tC,q*1.3+.2).rgb; float el=dot(e1,vec3(.3,.55,.15));
        sandy=max(path*smoothstep(.6,.76,n3+(n2-.5)*.3)*.55,smoothstep(3.1,1.5,vGd.y+(n1-.5)*1.4))*smoothstep(.6,2.2,rim+(n2-.5)*.8);
        vec3 earth=mix(e1,e2,.4)*vec3(.44,.33,.24)*(.55+.9*el), sand=mix(vec3(.2,.165,.12),vec3(.28,.23,.17),n1)*(.62+.5*n4+.35*dot(e2,vec3(.33)))*(.82+.3*vn(p*41.));
        leafy=smoothstep(.36,.6,(1.-path*.8)*.85+(ll-.35)*.55+(n2-.5)*.3+smoothstep(.62,.8,n1)*.3-sandy*.25);
        vec3 c=mix(mix(earth,sand,sandy*.9),le*vec3(.62,.54,.4)*(.45+.85*ll),leafy);
        mossK=smoothstep(.58,.74,vn(p*.7+11.)*.6+n2*.4)*(1.-path)*(1.-sandy)*.8; float tu=vn(p*17.)*.6+vn(p*43.)*.4; c=mix(c,mix(vec3(.014,.026,.006),vec3(.1,.14,.026),tu*tu*1.3),mossK*(1.-leafy*.5));
        pool=smoothstep(.02,.034,vGd.z+(n4-.5)*.006+(n2-.5)*.008)*smoothstep(.35,.6,n3+.1); float damp=clamp(path*.75+smoothstep(.008,.022,vGd.z)*.6+pool+smoothstep(2.4,1.2,vGd.y),0.,1.); c*=mix(1.,.55,damp); c=mix(c,c*.5,pool);
        c=mix(c,c*vec3(.5,.47,.4),pool); c*=mix(.55,1.,smoothstep(.1,1.8,rim)); diffuseColor.rgb*=c; gloss=mix(.25,1.1,damp*.6)*(1.-pool)+pool*(.75+.5*vn(p*2.3+t*.1)); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.95,.6,leafy*.4),.07,pool);")
      .replace("#include <normal_fragment_maps>", `{ vec2 p=vFw.xz, q=mat2(.8,.6,-.6,.8)*p; vec2 a=texture2D(tGN,p*.55).xy*2.-1., b=texture2D(tN,p*.42).xy*2.-1., c=texture2D(tN,q*1.3+.2).xy*2.-1.; vec2 g=mix(b*1.1+c*.7,a*1.3,leafy); g=mix(g,c*.35+(vec2(vn(p*vec2(5.,16.)),vn(p*vec2(5.,16.)+9.))-.5)*.5,sandy*(1.-leafy)*.8)*(1.-pool*.96);
        vec3 w=inverseTransformDirection(normal,viewMatrix); w=normalize(w+vec3(g.x,0.,g.y)*.8); w=mix(w,vec3(0.,1.,0.),pool*.9); normal=normalize((viewMatrix*vec4(w,0.)).xyz); }`)
      .replace("#include <opaque_fragment>", lite ? "#include <opaque_fragment>\nif(cover<.5) discard;" : "#include <opaque_fragment>\nif(cover<1.){ if(gl_FragCoord.w>.1) gl_FragColor.a=cover; else if(cover<.5) discard; }"); // lite: no samples to share an edge out among, so every edge is cut sharp
  }); floor.alphaToCoverage = !lite;
  { const m = new T.Mesh(fg, floor); m.frustumCulled = false; scene.add(m); }
  // leaves that have fallen, each one lying as it came down
  { const P = [], U = [], I = []; LEAVES.slice(0, 1).forEach(([x, y, w, h]) => { for (let r = 0; r <= 3; r++) for (let c = -1; c <= 1; c++) { const v = r / 3; P.push(c * .034, v * .16, Math.abs(c) * .012 + Math.sin(v * 3.1) * .022); U.push(x + w * (c * .5 + .5), y + h * v); } }); for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const a = r * 3 + c; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const l = [];
    for (let i = 0; i < (small ? 1500 : 5200); i++) { const z = rnd(NEAR, FZ - 1), off = Math.pow(rnd(), 1.25) * 6, x = trail(z) + (rnd() < .5 ? -1 : 1) * off; if (wet({ x, z }) || off < 1.2 && rnd() < .55) continue; l.push({ x, y: ground(x, z) + .034, z, sx: rnd(.7, 1.5), sy: rnd(.7, 1.3), sz: rnd(.6, 2), ry: rnd(0, 6.3), rx: 1.57 + rnd(-.32, .32), rz: rnd(-.3, .3) }); }
    many(g, foliage(sheet, { dead: true, rough: .6, still: true }), l); }

  // ---- The two pictures of the forest that give it its light ----
  const wood = scene.children.slice(before), casts = wood.slice(); many(far3, leafS, crest); // everything of the forest, to be put away once it is behind him; only the growth over the falls stays
  const bake = () => {
    const w = small ? 512 : 1024, h = w * 2, rt = (W, H, depth) => new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: depth, generateMipmaps: false, minFilter: T.LinearFilter }), one = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), mats = new Map(), lean = { value: new T.Vector2() };
    const mat = (map, inst) => { const k = (map ? map.uuid : "-") + inst; if (!mats.has(k)) mats.set(k, new T.ShaderMaterial({ uniforms: { map: { value: map }, lean }, side: T.DoubleSide, vertexShader: `uniform vec2 lean; varying vec2 u; varying float y; void main(){ u=uv; vec4 p=${inst ? "instanceMatrix*" : ""}vec4(position,1.); y=p.y; vec2 g=(p.xz-lean*p.y-vec2(${X0.toFixed(1)},${Z0.toFixed(1)}))/vec2(${XW.toFixed(1)},${ZW.toFixed(1)}); gl_Position=vec4(g*2.-1.,1.-2.*(p.y+6.)/60.,1.); }`, fragmentShader: `uniform sampler2D map; varying vec2 u; varying float y; void main(){ ${map ? "if(texture2D(map,u).a<.4) discard;" : ""} gl_FragColor=vec4(y,y*y,0.,1.); }` })); return mats.get(k); };
    for (const m of casts) { if (!m.isMesh || m.geometry === fg) continue; const cut = m.material.alphaTest > 0 ? m.material.map : null, k = m.isInstancedMesh ? new T.InstancedMesh(m.geometry, mat(cut, true), 1) : new T.Mesh(m.geometry, mat(cut, false)); if (m.isInstancedMesh) { k.instanceMatrix = m.instanceMatrix; k.count = m.count; } k.frustumCulled = false; one.add(k); }
    const lens = new T.Scene(), card = new T.Mesh(new T.PlaneGeometry(2, 2)); card.frustumCulled = false; lens.add(card);
    const pass = (u, f) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: "varying vec2 u;" + f }), run = (m, to) => { card.material = m; gl.setRenderTarget(to); gl.render(lens, eye); };
    const soft = pass({ a: { value: null }, s: { value: new T.Vector2() } }, "uniform sampler2D a; uniform vec2 s; void main(){ vec4 c=texture2D(a,u)*.2; for(int i=1;i<=3;i++){ float w=i==1?.18:i==2?.13:.09; c+=(texture2D(a,u+s*float(i))+texture2D(a,u-s*float(i)))*w; } gl_FragColor=c; }");
    const blur = (r, k) => { const o = rt(r.width, r.height, false); for (const q of k) { soft.uniforms.a.value = r.texture; soft.uniforms.s.value.set(q / r.width, 0); run(soft, o); soft.uniforms.a.value = o.texture; soft.uniforms.s.value.set(0, q / r.height); run(soft, r); } o.dispose(); };
    const old = [gl.getClearColor(new T.Color()), gl.getClearAlpha()], sun = rt(w, h, true), sky = rt(w >> 1, h >> 1, true), out = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    gl.setClearColor(0, 1); lean.value.set(LEAN[0], LEAN[1]); gl.setRenderTarget(sun); gl.clear(); gl.render(one, eye); lean.value.set(0, 0); gl.setRenderTarget(sky); gl.clear(); gl.render(one, eye);
    blur(sun, [1]); blur(sky, [1, 2, 4]);
    run(pass({ a: { value: sun.texture }, b: { value: sky.texture } }, "uniform sampler2D a,b; void main(){ gl_FragColor=vec4(texture2D(a,u).rg,texture2D(b,u).rg); }"), out); gl.setRenderTarget(null); gl.setClearColor(old[0], old[1]);
    sun.dispose(); sky.dispose(); mats.forEach((m) => m.dispose()); shade.value = out.texture;
  };

  // ---- Shafts of sun: the mist is lit wherever the sun comes through the leaves, most of all low down between the trunks; where the roof is wide open, or high above it, the air takes little light, so the sun shows in shafts and not as a milky haze ----
  const beams = { uniforms: { a: { value: null }, tS: shade, sunK, t: time, at: { value: new T.Vector3() }, turn: { value: new T.Matrix3() }, lens: { value: new T.Vector4() } },
    fragmentShader: `uniform sampler2D a; uniform float t; uniform vec3 at; uniform mat3 turn; uniform vec4 lens; ${N2} ${SHADE.replaceAll("texture2D(tS,u)", "textureLod(tS,u,1.)")}
      void main(){ vec2 p=u*2.-1.; vec3 d=turn*vec3((p+lens.zw)/lens.xy,-1.); float l=length(d), k=texture2D(a,u).a, far=k>1.02?(k-1.)*l:k>.999?40.:7.; d/=l; far=min(far,36.);
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0., dt=far/26.; for(int i=0;i<26;i++){ float r=(float(i)+j)*dt; vec3 w=at+d*r; if(w.z<13.||w.y<-.5) continue; float e=smoothstep(13.,18.,w.z)*smoothstep(0.,3.,r)*exp(-r*.035)*(.08+.92*exp(-max(0.,w.y)*.2)); float q=sunAt(w), o=skyAt(w); s+=q*q*q*(1.-.75*o)*e*(.45+.9*vn(w.xz*.45+vec2(t*.09,w.y*.4-t*.05)))*dt; }
        float ph=.22+1.5*pow(max(0.,dot(d,vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(",")}))*.5+.5),5.); gl_FragColor=vec4(vec3(1.,.9,.66)*s*ph*sunK*.024,1.); }` };
  const aim = (cam, full) => { const e = cam.projectionMatrix.elements; beams.uniforms.a.value = full.texture; beams.uniforms.at.value.copy(cam.position); beams.uniforms.turn.value.setFromMatrix4(cam.matrixWorld); beams.uniforms.lens.value.set(e[0], e[5], e[8], e[9]); };

  // ---- Motes in the sun, and leaves coming down ----
  { const n = small ? 260 : 900, a = new Float32Array(n * 4), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const z = rnd(16, FZ - 14); a.set([trail(z) + rnd(-5, 5), rnd(.2, 5), z, rnd(0, 9)], i * 4); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("a", new T.BufferAttribute(a, 4));
    const m = new T.Points(g, new T.ShaderMaterial({ uniforms: { t: time, tS: shade, sunK }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `uniform float t; attribute vec4 a; varying float o; ${SHADE} void main(){ vec3 w=a.xyz+vec3(sin(t*.21+a.w*7.)*.5,sin(t*.17+a.w*3.)*.4,cos(t*.19+a.w*5.)*.5); vec4 c=viewMatrix*vec4(w,1.); o=sunAt(w)*smoothstep(.4,1.5,-c.z)*smoothstep(16.,6.,-c.z)*(.4+.6*sin(t*1.3+a.w*20.))*min(1.,sunK); gl_PointSize=clamp(14./max(.3,-c.z),1.5,7.); gl_Position=projectionMatrix*c; }`, fragmentShader: "varying float o; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.9,.62)*o*exp(-r*r*3.5)*.5,1.); }" })); m.frustumCulled = false; m.layers.set(2); m.renderOrder = 10; scene.add(m); wood.push(m); }
  { const g = new T.PlaneGeometry(.06, .13, 2, 3), p = g.attributes.position, [x, y, w, h] = LEAVES[1], u = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setZ(i, Math.abs(p.getX(i)) * .35 + Math.sin((p.getY(i) + .065) * 20) * .012); u.setXY(i, x + w * u.getX(i), y + h * u.getY(i)); } g.computeVertexNormals();
    const l = []; for (let i = 0; i < (small ? 26 : 70); i++) { const z = rnd(17, FZ - 16); l.push({ x: trail(z) + rnd(-4.5, 4.5), y: rnd(0, 9), z, s: rnd(.7, 1.3) }); }
    const m = foliage(sheet, { lo: [1, .8, .3], hi: [1.5, 1.1, .35], still: true }), old = m.onBeforeCompile; m.onBeforeCompile = (s) => { old(s); const spin = "float f=mod(instanceMatrix[3].y+instanceMatrix[3].z*3.-t*.55,9.), q=t*2.1+instanceMatrix[3].x*9.; float ca=cos(q),sa=sin(q); transformed.yz=mat2(ca,-sa,sa,ca)*transformed.yz; ca=cos(q*.6); sa=sin(q*.6); transformed.xy=mat2(ca,-sa,sa,ca)*transformed.xy; transformed+=vec3(sin(q*.5)*.5,f-instanceMatrix[3].y,cos(q*.4)*.4)/length(instanceMatrix[0].xyz);"; s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + spin); };
    const o = many(g, m, l.map((v) => ({ ...v, y: v.y }))); wood.push(...scene.children.filter((c) => c.geometry === g && !wood.includes(c))); }

  bake(); const beasts = animals ? await animals({ ...C, lit }) : null; if (beasts) wood.push(...beasts.things);
  return { wood, bake, beams, aim, sunK, eyeW, beasts };
};
