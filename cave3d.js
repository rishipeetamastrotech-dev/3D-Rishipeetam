// Rishipeetam: the cave (guha). Needs vendor/three.min.js (window.THREE) and cave-textures.js (window.CAVE_TEX).
// The visitor passes under a waterfall, walks a natural cave, and reaches a lit deepam in a cavern.
// main.js loads this after the page is showing. If anything fails, the drawn corridor stays.
window.makeCave = async (canvas, small) => {
  const T = THREE;
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  // Many fires burn at once: light out of reach is skipped, and one loop serves them all so the shaders stay quick to prepare
  T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace(/#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS[\s\S]*?#pragma unroll_loop_end/, "for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) { pointLight = pointLights[ i ]; vec3 gap = pointLight.position - geometryPosition; if ( dot( gap, gap ) > pointLight.distance * pointLight.distance ) continue; getPointLightInfo( pointLight, geometryPosition, directLight ); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }");
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .08, 90);
  const time = { value: 0 };

  // ---- Small maths ----
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  let seed = 9; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const perm = new Uint8Array(512);
  { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
  const noise = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x), v = f(y), w = f(z);
    const A = perm[X & 255] + (Y & 255), B = perm[(X + 1) & 255] + (Y & 255);
    const a0 = perm[A & 255] + (Z & 255), a1 = perm[(A + 1) & 255] + (Z & 255), b0 = perm[B & 255] + (Z & 255), b1 = perm[(B + 1) & 255] + (Z & 255);
    return mix(mix(mix(grad(perm[a0], x, y, z), grad(perm[b0], x - 1, y, z), u), mix(grad(perm[a1], x, y - 1, z), grad(perm[b1], x - 1, y - 1, z), u), v),
      mix(mix(grad(perm[a0 + 1], x, y, z - 1), grad(perm[b0 + 1], x - 1, y, z - 1), u), mix(grad(perm[a1 + 1], x, y - 1, z - 1), grad(perm[b1 + 1], x - 1, y - 1, z - 1), u), v), w);
  };
  const ridge = (x, y, z) => 1 - Math.abs(noise(x, y, z)) * 2;

  // Broken rock: space split into blocks, each with its own height and tilt, meeting at sharp joints. Gives [height, distance to the joint].
  const cell = (i, j, k, n) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 ^ 1274126177) ^ Math.imul(n, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
  const shatter = (x, y, z, o) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = 9, b = 9, v = 0;
    for (let i = X - 1; i < X + 2; i++) for (let j = Y - 1; j < Y + 2; j++) for (let k = Z - 1; k < Z + 2; k++) {
      const dx = x - i - cell(i, j, k, o), dy = y - j - cell(i, j, k, o + 1), dz = z - k - cell(i, j, k, o + 2), d = dx * dx + dy * dy + dz * dz;
      if (d < a) { b = a; a = d; v = cell(i, j, k, o + 3) - .5 + (dx * (cell(i, j, k, o + 4) - .5) + dy * (cell(i, j, k, o + 5) - .5) + dz * (cell(i, j, k, o + 6) - .5)) * 1.5; } else if (d < b) b = d;
    }
    return [v, Math.sqrt(b) - Math.sqrt(a)];
  };

  // ---- The shape of the cave. Depth d = metres in from the mouth. ----
  const END = 57, LAMP_D = 45, CY = 1.25;
  const keys = [[0, 4.3, 4.1], [2, 3.6, 3.7], [8, 2.6, 3], [14, 3.2, 3.7], [20, 2.45, 2.8], [27, 3.6, 4.4], [33, 2.7, 3.1], [38, 5.2, 5], [44, 8, 7.2], [50, 7.4, 6.6], [55, 4, 4], [END, .2, .2]];
  const size = (d) => { let i = 0; while (i < keys.length - 2 && d > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = smooth((d - a[0]) / (b[0] - a[0])); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  const bend = (d) => smooth(d / 9) * (1.7 * Math.sin(d * .135) + .5 * Math.sin(d * .31));
  // u < 0 is the cliff outside (0 = mouth, -1 = far edge); u >= 0 is depth in metres.
  const wall = (u, a) => {
    let rx, ry, z, x0 = 0, amp = 1;
    if (u < 0) { const e = -u, r = Math.pow(9, e); rx = 4.3 * r; ry = 4.1 * r; z = 5.5 * Math.pow(e, 1.4); amp = 1 + e * 2.4; }
    else { [rx, ry] = size(u); z = -u; x0 = bend(u); if (u > 36) amp = 1.5 * clamp((END - u) / 6); }
    const ca = Math.cos(a), sa = Math.sin(a), x = x0 + ca * rx, y = CY + sa * ry;
    const big = noise(x * .33, y * .33, z * .33) * 1.5, mid = ridge(x * .85 + 9, y * .85, z * .85) * .42 - .2;
    const crack = Math.pow(Math.max(0, ridge(x * .55, y * .9 + 4, z * .55)), 6) * .5;
    const layer = Math.sin(y * 4.3 + noise(x * .5, y * .5, z * .5) * 5) * .07, fine = noise(x * 2.9, y * 2.9, z * 2.9) * .17;
    const wx = noise(x * .8, y * .8, z * .8) * .5, A = shatter(x * .72 + wx, y * .95, z * .72, 3), B = shatter(x * 2.1, y * 2.6 + wx, z * 2.1, 17), joint = (1 - smooth(A[1] / .13)) * .12 + (1 - smooth(B[1] / .16)) * .035, broke = A[0] * .42 + B[0] * .15 + joint;
    const k = Math.max((big - mid * .8 + layer * .6 + fine * .6 + crack + broke) * amp, -.24 * Math.min(rx, ry));
    return { x: x + ca * k, y: y + sa * k, z: z - (u < 0 ? k * .7 : 0), ao: clamp(1 - (joint * 4.2 + Math.max(0, A[0]) * .35 + crack * 1.5 + Math.max(0, fine) * 2.2 + Math.max(0, -mid) * 1.2)) };
  };
  const FALLS = [[15.5, 2.35, .35], [27.5, .75, -.45]].map(([d, a, o]) => { const w = wall(d, a); return { x: w.x + o, y: w.y, z: w.z }; });
  const brook = (x, z) => { const f = FALLS[1], a = bend(-f.z) - 1.3, k = clamp((x - a) / (f.x - a)), line = f.z + .75 + Math.sin(k * 5) * .3; return x < a || x > f.x + .3 ? 0 : Math.exp(-Math.pow((z - line) / .42, 2)) * .34; };
  const ground = (x, z) => {
    const d = -z, c = d > 0 ? bend(d) : 0, off = x - c, stream = Math.exp(-Math.pow((off + 1.3) / 1.02, 2)) * (d > 36 ? .4 : 1);
    const pool = Math.exp(-Math.pow((z - 1.8) / 2.1, 2) - Math.pow(x / 5, 2)) * .5;
    const tarn = Math.exp(-(Math.pow((x - bend(LAMP_D) + 3.6) / 2, 2) + Math.pow((z + LAMP_D + .5) / 3, 2))) * .7;
    return .14 + noise(x * .6, 3, z * .6) * .2 + noise(x * 1.9, 8, z * 1.9) * .1 + noise(x * 5, 1, z * 5) * .03 + Math.min(1.6, off * off * .018) - stream * .46 - pool - tarn - FALLS.reduce((k, f) => k + Math.exp(-(Math.pow(x - f.x, 2) + Math.pow(z - f.z, 2)) / 1.1) * .5, 0) - brook(x, z);
  };

  // ---- Real rock on every surface: photographs projected from three sides, so nothing stretches ----
  const load = (src, colour) => new Promise((ok, no) => {
    const i = new Image(); i.onerror = no;
    i.onload = () => { const t = new T.Texture(i); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = small ? 2 : 8; if (colour) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; ok(t); };
    i.src = src;
  });
  const [wc, wn, fc, fn] = await Promise.all([load(CAVE_TEX.wall_c, 1), load(CAVE_TEX.wall_n), load(CAVE_TEX.floor_c, 1), load(CAVE_TEX.floor_n)]);
  // Cheap moving noise, shared by water, mist and fire
  const N2 = "float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}";
  const rock = ({ c = wc, n = wn, scale = .42, tint = 0xffffff, moss = 0, wet = .5, bump = 1.25, ao = false, soak = false, ...rest }) => {
    const m = new T.MeshStandardMaterial({ color: tint, roughness: .9, metalness: 0, ...rest });
    if (ao) m.defines = { ...m.defines, HAS_AO: 1 };
    if (!small) m.defines = { ...m.defines, RICH: 1 };
    if (soak) m.defines = { ...m.defines, SOAK: 1 };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tt: time, tC: { value: c }, tN: { value: n }, sc: { value: scale }, moss: { value: moss }, wet: { value: wet }, bmp: { value: bump } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW,vL; varying float vAo;\n#ifdef HAS_AO\nattribute float ao;\n#endif\n#ifdef SOAK\nattribute float soak; varying float vSoak;\n#endif")
        .replace("#include <project_vertex>", `#include <project_vertex>
          vec4 w4=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          w4=instanceMatrix*w4;
          #endif
          vW=(modelMatrix*w4).xyz; vL=transformed;
          #ifdef SOAK
          vSoak=soak;
          #endif
          #ifdef HAS_AO
          vAo=ao;
          #else
          vAo=1.;
          #endif`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
          uniform sampler2D tC,tN; uniform float sc,moss,wet,bmp,tt; ${N2}
          varying vec3 vL;
          #ifdef SOAK
          varying float vSoak;
          #endif
          varying vec3 vW; varying float vAo;
          vec3 triC(vec3 p,vec3 w){ return texture2D(tC,p.zy).rgb*w.x+texture2D(tC,p.xz).rgb*w.y+texture2D(tC,p.xy).rgb*w.z; }`)
        .replace("#include <map_fragment>", `
          vec3 gN=inverseTransformDirection(normalize(vNormal)*(gl_FrontFacing?1.:-1.),viewMatrix);
          vec3 tw=pow(abs(gN),vec3(5.)); tw/=tw.x+tw.y+tw.z;
          vec3 tp=vW*sc, rc=triC(tp,tw);
          #ifdef RICH
          float broad=dot(triC(tp*.19+.37,tw),vec3(.333));
          #else
          float broad=dot(texture2D(tC,(vW.xz+vW.yx)*sc*.17).rgb,vec3(.333));
          #endif
          rc*=.55+broad*2.6;
          rc=mix(vec3(dot(rc,vec3(.3,.55,.15))),rc,.42);
          #ifdef RICH
          rc*=.5+2.2*dot(triC(tp*3.9+.2,tw),vec3(.333));
          #endif
          float damp=clamp(wet*(smoothstep(.75,.0,vW.y)*.8+smoothstep(.2,.09,broad)*.9+smoothstep(-5.,2.,vW.z)*.45),0.,1.);
          #ifdef SOAK
          damp=max(damp,vSoak);
          #endif
          // the life of old stone: pale lime where water has seeped, rust in bands, soot-dark hollows
          float vein=vn(vec2((vW.x+vW.z)*1.7+broad*5.,vW.y*.35)), band=vn(vec2(vW.y*1.6+broad*4.,(vW.x-vW.z)*.22)); float lime=smoothstep(.62,.86,vein)*smoothstep(.9,.2,abs(gN.y));
          rc=mix(rc,rc*vec3(1.45,1.42,1.34)+.015,lime*.6); rc*=mix(vec3(1.),vec3(1.12,.86,.66),smoothstep(.55,.85,band)*.55); rc*=mix(1.,.62,smoothstep(.42,.12,band)*.7); rc*=.62+.75*smoothstep(.03,.22,broad);
          float green=moss*smoothstep(-15.,-1.,vW.z)*smoothstep(-.05,.6,gN.y+(broad-.2)*3.+rc.g*.6);
          rc=mix(rc,vec3(.035,.062,.014)+rc*vec3(.28,.5,.12),clamp(green,0.,.9));
          rc*=mix(1.,.5,damp);
          diffuseColor.rgb*=rc;
`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,mix(.46,.28,smoothstep(-8.,0.,vW.z)),damp*(1.-green*.7));")
        .replace("#include <normal_fragment_maps>", `
          vec3 n1=texture2D(tN,tp.zy).xyz*2.-1., n2=texture2D(tN,tp.xz).xyz*2.-1., n3=texture2D(tN,tp.xy).xyz*2.-1.;
          n1=vec3(n1.xy*bmp+gN.zy,abs(n1.z)*gN.x); n2=vec3(n2.xy*bmp+gN.xz,abs(n2.z)*gN.y); n3=vec3(n3.xy*bmp+gN.xy,abs(n3.z)*gN.z);
          vec3 wn=n1.zyx*tw.x+n2.xzy*tw.y+n3*tw.z;
          #ifdef RICH
          float seep=smoothstep(.75,.3,abs(gN.y))*smoothstep(-6.,1.,vW.z);
          #ifdef SOAK
          seep=max(seep,vSoak*.9);
          #endif
          if(seep>.01){ float ax=vW.x+vW.z, r1=vn(vec2(ax*9.,vW.y*1.1+tt*1.6)), r2=vn(vec2(ax*21.+r1,vW.y*2.3+tt*2.7)); float run=smoothstep(.52,.8,r1*.6+r2*.5)*seep; wn.xz+=(r2-.5)*run*1.1; roughnessFactor=mix(roughnessFactor,.12,run); }
          #endif
          normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
        .replace("#include <aomap_fragment>", `
          reflectedLight.indirectDiffuse*=vAo*mix(vec3(.27,.31,.35),vec3(1.),smoothstep(-10.,1.5,vW.z));
          reflectedLight.directDiffuse*=mix(.4,1.,vAo); reflectedLight.directDiffuse/=1.+1.5*smoothstep(1.,-3.,vW.z)*max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g); 
          reflectedLight.directSpecular*=vAo*mix(.4,1.,smoothstep(-8.,0.,vW.z));`);
    };
    return m;
  };
  const add = (geo, mat, cast = false) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const dummy = new T.Object3D();
  const many = (geo, mat, list, cast = false) => {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length;
    list.forEach((o, i) => {
      dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ");
      dummy.scale.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const grid = (us, n, at, ao) => {
    const P = [], A = [], I = [];
    us.forEach((u) => { for (let j = 0; j <= n; j++) { const p = at(u, j / n); P.push(p.x, p.y, p.z); A.push(p.ao ?? 1); } });
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); if (ao) g.setAttribute("ao", new T.Float32BufferAttribute(A, 1));
    g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const pause = () => new Promise((r) => setTimeout(r)); // let the page breathe between heavy steps

  // ---- Cliff and tunnel as one skin of rock ----
  const us = [], EDGE = small ? 34 : 60;
  for (let i = EDGE; i > 0; i--) us.push(-i / EDGE);
  for (let d = 0; d <= END; d += small ? .3 : .19) us.push(d);
  add(grid(us, small ? 104 : 176, (u, t) => wall(u, t * Math.PI * 2 - Math.PI / 2), true), rock({ scale: .36, tint: 0xd6cdc2, moss: .95, wet: .75, ao: true, side: T.DoubleSide }), true);
  await pause();

  // ---- Ground ----
  const zs = []; for (let z = 24; z > -END; z -= small ? .34 : .2) zs.push(z);
  add(grid(zs, small ? 70 : 130, (z, t) => {
    const half = z > 0 ? 24 : 10, x = (z < 0 ? bend(-z) : 0) + Math.sign(t - .5) * Math.pow(Math.abs(t * 2 - 1), 1.5) * half;
    return { x, y: ground(x, z), z };
  }), rock({ c: fc, n: fn, scale: .5, tint: 0xc9bdb0, moss: .6, wet: 1, bump: 1.1, side: T.DoubleSide }));
  await pause();

  // ---- Boulders, stalactites, stalagmites ----
  // Smooth the shading across faces that share a corner.
  const weld = (g) => {
    const p = g.attributes.position, map = new Map(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), N = new Float32Array(p.count * 3);
    const key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); n.crossVectors(b, c);
      for (let k = 0; k < 3; k++) { const q = key(i + k), v = map.get(q); if (v) v.add(n); else map.set(q, n.clone()); }
    }
    for (let i = 0; i < p.count; i++) map.get(key(i)).clone().normalize().toArray(N, i * 3);
    g.setAttribute("normal", new T.BufferAttribute(N, 3)); return g;
  };
  const lumpR = (x, y, z, k, o) => 1 + noise(x * 1.3 + o, y * 1.3, z * 1.3) * k + ridge(x * 2.6 + o, y * 2.6, z * 2.6) * k * .22 + noise(x * 7 + o, y * 7, z * 7) * k * .1;
  const lump = (detail, k, sy = 1, o = 0) => {
    const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = lumpR(x, y, z, k, o);
      p.setXYZ(i, x * r, y * r * sy, z * r);
    }
    return weld(g);
  };
  // A block split from the cliff: a rough ball cut by many planes, then chipped and weathered
  const faces = {}, cragR = (x, y, z, o) => {
    const P = faces[o] || (faces[o] = Array.from({ length: 15 }, (_, i) => {
      const h = (k) => { const v = Math.sin(o * 12.99 + i * 78.23 + k * 37.7) * 43758.5453; return v - Math.floor(v); };
      const a = i ? i * 2.4 + h(1) * 1.6 : 1.1 + h(1) * .9, up = i ? h(2) * 2 - 1 : .88, q = Math.sqrt(1 - up * up); return [Math.cos(a) * q, up, Math.sin(a) * q, i ? .66 + h(3) * .34 : .68];
    }));
    let d = 1.12 + noise(x * 1.4 + o, y * 1.4, z * 1.4) * .3; for (const p of P) { const c = x * p[0] + y * p[1] + z * p[2]; if (c > .2) d = Math.min(d, p[3] / c); }
    return d * 1.14 * (1 + noise(x * 3.1 + o, y * 3.1, z * 3.1) * .1 + noise(x * 8 + o, y * 8, z * 8) * .035) - Math.pow(Math.max(0, ridge(x * 2.3 + o, y * 3.4, z * 2.3)), 6) * .07;
  };
  const crag = (detail, sy, o) => {
    const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = cragR(x, y, z, o); p.setXYZ(i, x * q, y * q * sy, z * q); }
    return weld(g);
  };
  const boulderMat = rock({ scale: .62, tint: 0xcfc4b8, moss: 1, wet: .9 });
  const det = small ? 4 : 8, shapes = [crag(det + 3, .78, 11), crag(det + 3, .62, 23), crag(det + 3, .95, 37)], piles = [[], [], []], pebbles = [];
  for (let i = 0; i < (small ? 90 : 150); i++) {
    const out = i < 34, z = out ? rnd(.2, 10) : -rnd(1, 52), c = out ? 0 : bend(-z), rx = out ? 7 : size(-z)[0], side = rnd() > .5 ? 1 : -1;
    const off = out ? rnd(2.7, 10) : mix(1.5, rx * 1.05, Math.sqrt(rnd())), s = out ? rnd(.2, 1.15) * clamp(off / 5, .35, 1.2) : rnd(.1, .55) * clamp(off / 2.2, .4, 1.3);
    const x = c + side * off; if (z < -LAMP_D + 4.6 && Math.hypot(x - bend(LAMP_D), z + LAMP_D) < 4.4) continue;
    piles[i % 3].push({ x, y: ground(x, z) + s * .12, z, s, ry: rnd(0, 6), rx: rnd(-.3, .3) });
  }
  for (let i = 0; i < 130; i++) { const z = rnd(-40, 8), x = (z < 0 ? bend(-z) : 0) + rnd(-2.2, 2.2); pebbles.push({ x, y: ground(x, z), z, s: rnd(.02, .085), ry: rnd(0, 6) }); }
  many(lump(2, .5, .7, 9), boulderMat, pebbles);
  for (let i = 0, z = 4.6; z > -37; i++) { // stones standing in the stream, for the water to break on
    const h = (k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, q = .15 + .2 * h(1) * h(2) + .06 * h(3);
    z -= .55 + h(4) * 1.5; const x = (z < 0 ? bend(-z) : 0) - 1.3 + (h(5) - .5) * 1.7; if (FALLS.some((f) => Math.hypot(f.x - x, f.z - z) < 1.1)) continue;
    piles[i % 3].push({ x, y: Math.max(ground(x, z) + q * .1, -q * .42), z, s: q, ry: h(6) * 6, rx: (h(7) - .5) * .5, wake: 1 });
  }
  shapes.forEach((g, i) => many(g, boulderMat, piles[i], true));
  const ROWS = small ? 12 : 20;
  const spike = (o) => { // one unit long, hanging down
    const pts = []; for (let i = 0; i <= ROWS; i++) { const t = i / ROWS; pts.push(new T.Vector2(Math.pow(1 - t, 1.5) * .2 + .016 * (1 - t) + .004, -t)); }
    const g = new T.LatheGeometry(pts, small ? 8 : 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 9 + o, y * 7, z * 9) * .7 + Math.sin(y * 34 + o) * .07;
      p.setX(i, x * k + noise(o, y * 2.2, 0) * .1 * -y); p.setZ(i, z * k + noise(0, y * 2.2, o) * .1 * -y);
    }
    g.computeVertexNormals(); return g;
  };
  const spikes = [spike(1), spike(5), spike(11)], hang = [[], [], []], drips = [];
  const spikeMat = rock({ scale: .8, tint: 0xd9cbb8, wet: 1.3, moss: .5, bump: .7 });
  for (let i = 0; i < (small ? 150 : 270); i++) {
    const cavern = i % 3 === 0, d = cavern ? rnd(37, 53) : rnd(.6, 37), a = Math.PI / 2 + rnd(-.85, .85), w = wall(d, a), big = Math.pow(rnd(), 2.2);
    const clear = Math.abs(w.x - bend(d)) < 1.25 ? 2.75 : 1.5, len = Math.min(mix(.18, cavern ? 2.9 : 1.5, big), w.y - clear); if (len < .12) continue;
    hang[i % 3].push({ x: w.x, y: w.y + .12, z: w.z, sx: .55 + len * .62, sz: .55 + len * .62, sy: len + .12, ry: rnd(0, 6) });
    if (len > .5 && drips.length < 26) drips.push([w.x, w.y - len, w.z]);
    if (big > .25 && (Math.abs(w.x - bend(d)) > 1.7 || d > 48) && Math.hypot(w.x - bend(LAMP_D), w.z + LAMP_D) > 4.4) {
      const h = len * rnd(.35, .75); hang[(i + 1) % 3].push({ x: w.x, y: ground(w.x, w.z) - .1, z: w.z, sx: .9 + h, sz: .9 + h, sy: h, rx: Math.PI, ry: rnd(0, 6) });
    }
  }
  spikes.forEach((g, i) => many(g, spikeMat, hang[i], true));
  await pause();

  // ---- Plants round the mouth ----
  const paint = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const leafTex = paint(64, 128, (x) => {
    const g = x.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, "#22400f"); g.addColorStop(1, "#5d8a2c"); x.fillStyle = g;
    x.beginPath(); x.moveTo(32, 126); x.bezierCurveTo(-8, 96, 2, 40, 32, 2); x.bezierCurveTo(62, 40, 72, 96, 32, 126); x.fill();
    x.strokeStyle = "#86ad52"; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 126); x.lineTo(32, 8);
    for (let i = 0; i < 6; i++) { x.moveTo(32, 110 - i * 16); x.lineTo(12, 92 - i * 16); x.moveTo(32, 110 - i * 16); x.lineTo(52, 92 - i * 16); } x.stroke();
  });
  const fernTex = paint(128, 256, (x) => {
    x.strokeStyle = "#3d5a1e"; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 256); x.lineTo(64, 6); x.stroke();
    for (let i = 0; i < 30; i++) {
      const y = 240 - i * 7.8, L = 58 * Math.sin(Math.PI * Math.min(1, (i + 5) / 35)) + 3;
      for (const s of [-1, 1]) { x.fillStyle = `hsl(${88 + (i * 37 % 14)},48%,${23 + (i * 13 % 12)}%)`; x.beginPath(); x.moveTo(64, y + 4); x.quadraticCurveTo(64 + s * L * .5, y - 9, 64 + s * L, y - 13); x.quadraticCurveTo(64 + s * L * .5, y + 5, 64, y + 5); x.fill(); }
    }
  });
  const plant = (map) => {
    const m = new T.MeshStandardMaterial({ map, alphaTest: .45, side: T.DoubleSide, roughness: .55 });
    m.onBeforeCompile = (s) => { // sway in the falling air
      s.uniforms.t = time;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t;").replace("#include <project_vertex>", "vec4 mvPosition=instanceMatrix*vec4(transformed,1.); mvPosition.xz+=vec2(sin(t*1.2+mvPosition.x*1.7+mvPosition.y),cos(t*.9+mvPosition.x*2.1))*.022*(1.+transformed.y); mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;");
    };
    return m;
  };
  const leaves = [], cords = [];
  for (let i = 0; i < (small ? 46 : 84); i++) {
    const w = wall(-rnd(0, .16), Math.PI / 2 + rnd(-1.25, 1.25)), L = rnd(.5, 2.9) * (Math.abs(w.x) < 1 ? .5 : 1), sway = rnd(0, 6);
    cords.push({ x: w.x, y: w.y + .15, z: w.z + .1, sx: 1, sz: 1, sy: L });
    for (let y = 0; y < L; y += small ? .13 : .085) leaves.push({ x: w.x + Math.sin(y * 2 + sway) * .04, y: w.y + .15 - y, z: w.z + .1 + Math.cos(y * 3 + sway) * .04, s: rnd(.6, 1.25) * (1 - .4 * y / L), ry: rnd(0, 6.3), rx: rnd(1.7, 2.9), rz: rnd(-.5, .5) });
  }
  many(new T.CylinderGeometry(.006, .004, 1, 4).translate(0, -.5, 0), new T.MeshStandardMaterial({ color: 0x2d3317, roughness: .9 }), cords);
  many(new T.PlaneGeometry(.1, .17).translate(0, .085, 0), plant(leafTex), leaves);
  const frond = new T.PlaneGeometry(.34, 1, 2, 10).translate(0, .5, 0);
  { const p = frond.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * .55 + Math.abs(p.getX(i)) * .25); p.setY(i, y - y * y * .32); } frond.computeVertexNormals(); }
  const fronds = [], fern = (x, y, z, s) => { for (let k = 0; k < 8; k++) fronds.push({ x, y, z, s: s * rnd(.7, 1.15), ry: k / 8 * 6.28 + rnd(-.3, .3), rx: rnd(.25, .75) }); };
  for (let i = 0; i < (small ? 26 : 46); i++) { const z = rnd(-5, 8), x = (i % 2 ? 1 : -1) * (z < 0 ? rnd(2, 3.2) : rnd(3, 8)); fern(x, ground(x, z) - .03, z, rnd(.45, 1.05)); }
  for (let i = 0; i < (small ? 14 : 30); i++) { const w = wall(-rnd(.02, .4), Math.PI / 2 + rnd(-1.3, 1.3)); fern(w.x, w.y, w.z + .05, rnd(.4, .9)); }
  many(frond, plant(fernTex), fronds);

  // ---- Water ----
  const lampX = bend(LAMP_D), lampZ = -LAMP_D;
  // Layers: 0 solid things, 1 falls and fire (also seen in the water), 2 water, spray and mist.
  const on = (m, layer, order) => { m.layers.set(layer); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; };
  const landings = [0, 1, 2].map(() => new T.Vector2());
  const grab = { value: null }, mirror = { value: null }, res = { value: new T.Vector2(1, 1) }, inMirror = { value: 0 };
  const LIT = 16, lampPos = { value: Array.from({ length: LIT }, () => new T.Vector3(0, -99, 0)) }, lampCol = { value: Array.from({ length: LIT }, () => new T.Vector3()) };
  // How bright the air is at a point: daylight at the mouth, fire within.
  const AIR = `uniform sampler2D tF,tP,tL,tO; vec4 cf(vec2 p){ vec4 a=texture2D(tF,p); return vec4(a.x,(a.yz-.5)*2.,a.w); } uniform vec3 lp[${LIT}], lc[${LIT}]; vec3 airLight(vec3 w){ vec3 l=vec3(.74,.9,1.)*(smoothstep(-8.,3.,w.z)*.8+.11); for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-w; l+=lc[i]/(1.2+dot(d,d)); }
    l+=vec3(.5,.75,.9)*.55*exp(-dot(w.xz-vec2(${(lampX - 3.3).toFixed(2)},${(lampZ - 1.2).toFixed(2)}),w.xz-vec2(${(lampX - 3.3).toFixed(2)},${(lampZ - 1.2).toFixed(2)}))*.22); return l/(1.+.42*max(l.g,l.b)); }
    vec3 glaze(vec3 r,vec3 w,vec3 L){ float day=smoothstep(-9.,3.,w.z); vec3 c=L*(.05+.5*smoothstep(.45,.95,r.y))+vec3(.72,.88,1.)*day*1.15*smoothstep(.25,.7,r.z*.8+r.y*.4);
      for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-w; float q=dot(d,d), k=max(0.,dot(r,d/sqrt(q+.01))); c+=lc[i]/(1.+q)*(pow(k,160.)*9.+pow(k,14.)*.5); } return c; }`;
  const bake = (fragmentShader) => {
    const n = small ? 512 : 1024, to = new T.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, anisotropy: small ? 2 : 8 });
    const sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader }));
    q.frustumCulled = false; sc.add(q); gl.setRenderTarget(to); gl.render(sc, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); gl.setRenderTarget(null); return to.texture;
  };
  const churn = bake(`varying vec2 u; vec2 h2(vec2 p,float n){ p=mod(p,n)+n*.37; vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
        float vp(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+vec2(1,1),n).x,f.x),f.y); }
        float lump(vec2 p,float n){ vec2 i=floor(p),f=fract(p); float d=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=g+h2(i+g,n)-f; d=min(d,dot(o,o)); } return 1.-min(1.,d*1.15); }
        float H(vec2 u){ vec2 w=vec2(vp(u*6.,6.),vp(u*6.+3.,6.))-.5, v=vec2(vp(u*17.,17.),vp(u*17.+8.,17.))-.5; u+=w*.13+v*.035; return .52*lump(u*5.,5.)+.29*lump(u*11.+.3,11.)+.135*lump(u*23.+.6,23.)+.055*lump(u*47.,47.); }
        void main(){ float e=1./600., h=H(u); vec2 g=vec2(H(u+vec2(e,0.))-h,H(u+vec2(0.,e))-h)/e; gl_FragColor=vec4(clamp((h-.3)/.66,0.,1.),clamp(g*.05+.5,0.,1.),lump(u*61.,61.)); }`);
  const plume = bake(`varying vec2 u; vec3 h3(vec2 p,vec2 n){ p=mod(p,n)+n*.37; vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
        float vp(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(i,n).x,h3(i+vec2(1,0),n).x,f.x),mix(h3(i+vec2(0,1),n).x,h3(i+vec2(1,1),n).x,f.x),f.y); }
        float comet(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); float v=1.; for(int y=-1;y<=3;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=h3(i+g,n); vec2 d=g+h.xy-f; float k=d.y, w=.1+.3*sqrt(max(k,0.)); v*=1.-(.45+.5*h.z)*smoothstep(-.04,.16,k)*exp(-max(k,0.)*1.15)*smoothstep(3.,2.,k)*exp(-d.x*d.x/(w*w)); } return 1.-v; }
        float drops(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); float v=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=h3(i+g,n); vec2 d=g+h.xy-f; v=max(v,h.z*smoothstep(.5,.05,length(d))); } return v; }
        void main(){ vec2 w=vec2(vp(u*vec2(9.,7.),vec2(9.,7.)),vp(u*vec2(23.,17.),vec2(23.,17.)))-.5, q=u+vec2(w.x*.035+w.y*.018,w.y*.02);
          float big=comet(q*vec2(5.,4.),vec2(5.,4.)), mid=comet(q*vec2(12.,9.)+.4,vec2(12.,9.)), small=comet(q*vec2(29.,21.)+.7,vec2(29.,21.));
          gl_FragColor=vec4(big*.5+mid*.32+small*.18,drops(u*vec2(110.,80.),vec2(110.,80.)),drops(u*vec2(54.,38.)+.3,vec2(54.,38.)),vp(u*vec2(7.,5.),vec2(7.,5.))*.6+vp(u*vec2(19.,13.),vec2(19.,13.))*.4); }`);
  const lace = bake(`varying vec2 u; vec2 h2(vec2 p,float n){ p=mod(p,n)+n*.37; vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
        float vp(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+vec2(1,1),n).x,f.x),f.y); }
        float web(vec2 p,float n){ vec2 i=floor(p),f=fract(p); float d=9.,e=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=g+h2(i+g,n)-f; float q=length(o); if(q<d){ e=d; d=q; } else e=min(e,q); } return 1.-smoothstep(0.,.42,e-d); }
        void main(){ vec2 w=vec2(vp(u*7.,7.),vp(u*7.+3.,7.))-.5, v=vec2(vp(u*19.,19.),vp(u*19.+8.,19.))-.5, q=u+w*.11+v*.045; float m=vp(u*9.+2.,9.)*.6+vp(u*21.,21.)*.4;
          float A=web(q*9.,9.), B=web(q*21.+.3,21.), C=web(q*47.+v*.4,47.); gl_FragColor=vec4(clamp((A*.5+B*.34+C*.2)*(.45+1.1*m),0.,1.),C*.6+web(u*97.,97.)*.4,clamp((B*.55+C*.45)*(.5+m),0.,1.),m); }`);
  const pour = bake(`varying vec2 u; float h1(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
        float w1(float y,float n,float k){ y*=n; float i=floor(y),f=y-i; f=f*f*(3.-2.*f); return mix(h1(vec2(mod(i,n),k)),h1(vec2(mod(i+1.,n),k)),f); }
        float ropes(vec2 p,float n,float k){ float x=p.x*n,i=floor(x),s=0.; for(int j=-2;j<=2;j++){ float c=i+float(j),id=mod(c,n)+k; float mid=c+.5+(w1(p.y,5.,id)-.5)*1.5+(w1(p.y,14.,id+50.)-.5)*.5, w=(.2+.3*h1(vec2(id,9.)))*(.45+1.1*w1(p.y,9.,id+99.)); float d=(x-mid)/w; s+=pow(sqrt(max(0.,1.-d*d))*w*2.,3.); } return pow(s,.3333); }
        float H(vec2 p){ p.x+=(w1(p.y,4.,3.)-.5)*.05; return ropes(p,7.,0.)*.74+ropes(p,16.,200.)*.26+ropes(p,35.,400.)*.035; }
        void main(){ float e=1./900.,h=H(u); vec2 g=vec2(H(u+vec2(e,0.))-H(u-vec2(e,0.)),H(u+vec2(0.,e))-H(u-vec2(0.,e)))/(2.*e)*vec2(.11,.11); g/=1.+abs(g); gl_FragColor=vec4(clamp(h,0.,1.),g*.5+.5,1.); }`);
  // Broken water: round swellings of every size, untwisted [height, slope x, slope y, torn net]
  const burst = bake(`varying vec2 u; vec2 h2(vec2 p,vec2 n){ p=mod(p,n)+n*.37; vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
        vec2 cel(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); float d=9.,e=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=g+h2(i+g,n)-f; float q=dot(o,o); if(q<d){ e=d; d=q; } else e=min(e,q); } return vec2(sqrt(d),sqrt(e)); }
        float vp(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+vec2(1,1),n).x,f.x),f.y); }
        float B(vec2 u,vec2 n,float o){ float d=cel(u*n+o,n).x; return exp(-d*d*3.2); }
        float H(vec2 u){ return .42*B(u,vec2(6.,8.),0.)+.27*B(u,vec2(13.,17.),.3)+.2*B(u,vec2(27.,34.),.6)+.11*B(u,vec2(55.,66.),.1); }
        void main(){ float e=1./900.; vec2 g=vec2(H(u+vec2(e,0.))-H(u-vec2(e,0.)),H(u+vec2(0.,e))-H(u-vec2(0.,e)))/(2.*e); g*=.075; g/=1.+length(g)*.6;
          vec2 a=cel(u*vec2(9.,13.),vec2(9.,13.)), b=cel(u*vec2(22.,30.)+.4,vec2(22.,30.)); float m=vp(u*vec2(7.,9.),vec2(7.,9.)), k=vp(u*vec2(16.,21.),vec2(16.,21.));
          float net=(1.-smoothstep(.0,.34,a.y-a.x))*smoothstep(.25,.7,m)*.65+(1.-smoothstep(0.,.36,b.y-b.x))*smoothstep(.3,.75,k)*.55; gl_FragColor=vec4(clamp(H(u)*1.15,0.,1.),clamp(g*.5+.5,0.,1.),clamp(net,0.,1.)); }`);
  const lightU = { lp: lampPos, lc: lampCol, tF: { value: churn }, tP: { value: plume }, tL: { value: lace }, tO: { value: pour } };

  // Ripples: many small waves added together, made once, tiling without a seam.
  const rippleTex = (() => {
    const n = 128, waves = [], data = new Uint8Array(n * n * 4), tau = Math.PI * 2;
    while (waves.length < 44) { const a = Math.round(rnd(-9, 9)), b = Math.round(rnd(-9, 9)), k = Math.hypot(a, b); if (k > 1 && k < 10) waves.push([a, b, rnd(0, tau), 1 / Math.pow(k, 1.15), k]); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let h = 0, gx = 0, gy = 0;
      for (const [a, b, p, w, k] of waves) { const q = (a * x + b * y) / n * tau + p, s = Math.sin(q), c = Math.cos(q) * w; h += s * w; gx += c * a / 3.2; gy += c * b / 3.2; }
      const i = (y * n + x) * 4; data[i] = clamp(gx * .16 + .5) * 255; data[i + 1] = clamp(gy * .16 + .5) * 255; data[i + 2] = clamp(h * .14 + .5) * 255; data[i + 3] = 255;
    }
    const t = new T.DataTexture(data, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 2 : 8; t.needsUpdate = true; return t;
  })();

  // ---- The stream and pools: they mirror the cave, bend what lies beneath, and carry foam ----
  {
    const wz = []; for (let z = 14; z > -54; z -= small ? .3 : .13) wz.push(z);
    const stones = piles.flat().filter((o) => o.s > .16), n = small ? 56 : 120, A = [];
    const g = grid(wz, n, (z, t) => {
      const half = z > 0 ? 13 : 9, x = (z < 0 ? bend(-z) : 0) + Math.sign(t - .5) * Math.pow(Math.abs(t * 2 - 1), 1.4) * half; let rk = 0, wake = 0;
      for (const o of stones) { const dz = o.z - z; if (dz > 1.6 || dz < -2.6) continue; if (o.wake && dz < 0) wake = Math.max(wake, (1 + dz / 2.6) * clamp(1.25 - Math.abs(o.x - x) / (o.s * .9 - dz * .16)) * Math.min(1, o.s * 4)); if (dz < -1.6) continue; const l = Math.hypot(o.x - x, dz) / o.s; rk = Math.max(rk, 1 - clamp((l - .75) / .6)); }
      A.push(-ground(x, z), rk, x - (z < 0 ? bend(-z) : 0), wake); return { x, y: 0, z };
    });
    g.setAttribute("w", new T.Float32BufferAttribute(A, 4));
    on(new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { t: time, tG: grab, tR: mirror, res, tW: { value: rippleTex }, ...lightU, fl: { value: landings } },
      transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec4 w; varying vec3 vW; varying vec4 vI; uniform float t; uniform vec2 fl[3]; ${AIR} float stir(vec3 w){ float q=w.z-2.45, k=exp(-abs(q)*.7)*max(smoothstep(2.2,.7,abs(w.x+3.4)),smoothstep(2.2,.7,abs(w.x-3.9))); for(int i=0;i<3;i++){ vec2 e=w.xz-fl[i]; k=max(k,exp(-dot(e,e)*.75)); } return k; }
        void main(){ vW=position; vI=w; float k=stir(position); vec2 s=vec2(w.z,position.z); float a=cf(vec2(s.x*.3,s.y*.21-t*.2)).x-.45, b=cf(vec2(s.x*.62+.4,s.y*.5-t*.55)).x-.45;
          vW.y+=((a*.13+b*.07)*(.3+2.4*k+w.w*.5)+w.y*.02)*smoothstep(0.,.45,w.x); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `uniform float t; uniform sampler2D tG,tR,tW; uniform vec2 res,fl[3]; varying vec3 vW; varying vec4 vI; ${N2} ${AIR} float stir(vec3 w){ float q=w.z-2.45, k=exp(-abs(q)*.7)*max(smoothstep(2.2,.7,abs(w.x+3.4)),smoothstep(2.2,.7,abs(w.x-3.9))); for(int i=0;i<3;i++){ vec2 e=w.xz-fl[i]; k=max(k,exp(-dot(e,e)*.75)); } return k; }
        vec3 wv(vec2 p){ return texture2D(tW,p).xyz*2.-1.; }
        void main(){
          float d=vI.x; if(d<-.04) discard;
          vec3 toEye=cameraPosition-vW; float dist=length(toEye); vec3 v=toEye/dist;
          // the big fall beats on the pool in a line; the inner falls beat on a point
          float q=vW.z-2.45, side=max(smoothstep(2.2,.7,abs(vW.x+3.4)),smoothstep(2.2,.7,abs(vW.x-3.9))), k=exp(-abs(q)*.62)*side, wob=vn(vec2(vW.x*1.3,t*1.7));
          vec2 g=vec2(wob-.5,sign(q)*cos(abs(q)*6.5-t*7.+wob*5.+vW.x*.7))*.2*k; float turb=k*1.05;
          for(int i=0;i<3;i++){ vec2 e=vW.xz-fl[i]; float l=length(e)+.001; g+=e/l*cos(l*12.-t*8.5+vn(e*3.)*2.)*.26*exp(-l*.85); turb=max(turb,exp(-l*l*.95)); }
          // current: three sizes of ripple carried toward the mouth, quicker over the shallows
          vec2 s=vec2(vI.z,vW.z); vec3 a=wv(vec2(s.x*.31,s.y*.2-t*.09)), b=wv(vec2(s.x*.83+.3,s.y*.5-t*.3)), c=wv(vec2(s.x*2.1+a.x*.1,s.y*1.35-t*.95));
          turb=max(turb,stir(vW)); float riff=1.+1.6*smoothstep(.22,.04,d)+vI.y*1.5+turb*2.;
          vec4 m1=cf(vec2(s.x*.3,s.y*.21-t*.2)), m2=cf(vec2(s.x*.62+.4,s.y*.5-t*.55)+m1.yz*.03), m3=cf(vec2(s.x*1.5+.2,s.y*1.15-t*1.3)+m2.yz*.025); float hh=m1.x*.4+m2.x*.35+m3.x*.25;
          float rough=clamp(turb+vI.w*.6+vI.y*.5,0.,1.); g+=(m1.yz*.16+m2.yz*.2+m3.yz*.16)*(.22+1.*rough)*smoothstep(0.,.3,d);
          g+=(a.xy*.1+b.xy*.085*riff+c.xy*.05*riff);
          // drops from the roof open rings
          vec2 cell=floor(vW.xz*.8), f=fract(vW.xz*.8)-.5; float h=h21(cell), life=fract(t*.45+h*7.); f-=(vec2(h21(cell+3.),h21(cell+7.))-.5)*.5;
          float l=length(f)*1.25, ring=sin((l-life*.55)*48.)*smoothstep(.09,0.,abs(l-life*.55))*(1.-life)*step(.45,h21(cell+floor(t*.45+h*7.)));
          g+=f/(l+.01)*ring*.3*smoothstep(0.,-4.,vW.z);
          g/=1.+dist*.035; vec3 n=normalize(vec3(-g.x,1.,-g.y)); float nv=max(dot(n,v),0.);
          vec2 uv=gl_FragCoord.xy/res;
          vec3 L=airLight(vW);
          // beneath: bent, greener and darker with depth
          float thick=max(d,0.)*(1.+.55/max(.22,v.y));
          vec3 under=texture2D(tG,clamp(uv-vec2(g.x,g.y*.6)*min(1.,d*3.5)*min(.2,.5/dist),.001,.999)).rgb*exp(-thick*vec3(1.5,.62,.6));
          // foam rides the current, curling as it goes; webs when thin, solid white where the falls beat and behind stones
          vec2 go=vec2(s.x,s.y-t*1.05), curl=(wv(go*.21+t*.013).xy+wv(go*.47-t*.02).yx*.5)*.11; vec4 l1=texture2D(tL,go*vec2(.3,.2)+curl), l2=texture2D(tL,go*vec2(.78,.55)+curl*1.7+.31), l3=texture2D(tL,go*vec2(1.9,1.45)+curl*2.6+.63);
          float web=l1.r*.45+l2.r*.33+l3.r*.3, drift=smoothstep(.5,.85,vn(go*vec2(1.1,.3)+curl*4.)), patchy=.6+.75*vn(go*1.4+curl*6.);
          float beat=(turb*.95+vI.w*.62+vI.y*.4+drift*.4+smoothstep(.16,.03,d)*.14+.1)*mix(patchy,1.,turb*.7), foam=smoothstep(1.06-beat*.92,1.4-beat*.92,web+(l3.g-.35)*.3)*smoothstep(.005,.05,d)*mix(.45,1.,max(turb,smoothstep(.1,.35,d))), air2=smoothstep(.25,1.1,beat);
          under+=mix(vec3(.012,.05,.052),vec3(.03,.12,.125),smoothstep(.25,.75,hh))*L*(1.-exp(-thick*1.3)); under=mix(under,L*vec3(.2,.34,.36),air2*.5*smoothstep(.02,.2,d));
          // above: the cave upside down
          vec2 ru=vec2(1.-uv.x,uv.y)+vec2(-g.x,-abs(g.y)*1.3)*.13; vec3 refl=texture2D(tR,clamp(ru,.001,.999)).rgb;
          float F=.025+.975*pow(1.-nv,4.2); vec3 col=mix(under,refl,clamp(F*1.25,0.,1.));
          col+=vec3(.5,.62,.68)*smoothstep(-3.,4.,vW.z)*pow(1.-nv,3.)*(.25+.75*smoothstep(-.1,.5,g.y+b.z*.5))*.35; // open sky behind the visitor
          float fl2=pow(dot(normalize(n+vec3(l3.r-l2.r,0.,l3.b-.35)*1.1),normalize(vec3(-.42,.66,.62)))*.5+.5,2.); col=mix(col,L*mix(vec3(.62,.73,.77),vec3(.97,1.,1.),l3.b)*(.3+.75*fl2)*(.62+.5*l3.g+.25*l2.b),foam*(.72+.24*air2));
          // tiny glints where a ripple catches the light
          col+=L*pow(max(0.,dot(n,normalize(normalize(vec3(-.42,.5,-.62))+v))),140.)*1.1*(1.-foam);
          gl_FragColor=vec4(col,smoothstep(-.015,.03,d));
        }` })), 2, 1);
  }

  // ---- Rock and water from one shape: each fall has its own broken face, worn into a channel, and the water lies in that channel. ----
  const faceMat = rock({ scale: .5, tint: 0xd2c8bc, moss: .8, wet: .9, bump: 1.4, ao: true, soak: true, side: T.DoubleSide }), dryMat = rock({ scale: .62, tint: 0xcfc4b8, moss: .9, wet: 2 }), segs = [], hits = [], lands = [];
  const chance = (o) => { let q = Math.floor(o * 7919) | 1; return (a = 0, b = 1) => a + (b - a) * ((q = (q * 16807) % 2147483647) / 2147483647); };
  const carve = (o) => { // o: x, z (foot of the cliff), top, half, run, wide(y), lane(y), step, seed
    const face = (x, y, part) => {
      const v = clamp(y / o.top), rr = (x - o.lane(y)) / o.wide(y), ch = Math.exp(-rr * rr * 2.4), rough = 1 - .8 * ch, big = o.size || 1;
      const t = y * o.step + noise(x * .55, y * .3, o.seed) * 1.1 + noise(x * 1.9, o.seed, 2) * .3, fl = Math.floor(t), st = fl + smooth((t - fl - .7) / .3);
      const wx = noise(x * 1.3, y * 1.3, o.seed) * .35, A = shatter(x * 1.05 / big + wx, y * 1.25 / big, o.seed, 31), B = shatter(x * 2.9 / big, y * 3.3 / big + wx, o.seed, 47);
      const e = Math.max(0, Math.abs(x - o.x) / o.half + noise(x * .4, y * .75, o.seed + 5) * .5 + noise(x, y * 2.1, o.seed + 9) * .2 + A[0] * .28 - .42) / .58;
      const drop = Math.pow(e, 1.6) * (o.back || 1.5) * 1.5, z = o.z + o.run * Math.pow(1 - v, 1.15) - (st - t) * o.shelf + (A[0] * .62 * big + B[0] * .24 * big - (1 - smooth(A[1] / .12)) * .1 - (1 - smooth(B[1] / .15)) * .035) * rough
        + noise(x * 2.4, y * 2.4, o.seed) * .12 + noise(x * 7, y * 7, o.seed) * .03 - ch * o.deep + Math.exp(-Math.pow((Math.abs(rr) - 1.25) / .4, 2)) * o.deep * .8;
      if (part) { part.z = z - 1.35 * (1 - Math.exp(-drop / 1.35)); part.x = x + o.side * Math.max(0, drop - .35) * .8 + (o.side * Math.min(1, drop) * noise(x * 2, y * 2.3, o.seed + 3) * .3); }
      return z - drop;
    };
    const nx = Math.round(o.half * (small ? 26 : 56)), ny = Math.round((o.top + .5) * (small ? 14 : 30)), Z = [], XX = [], P = [], A = [], K = [], I = [], part = {};
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { face(o.x + (i / nx * 2 - 1) * o.half, o.top - j / ny * (o.top + .5), part); Z.push(part.z); XX.push(part.x); } // the flanks turn back into the cave wall
    const zAt = (i, j) => Z[clamp(j, 0, ny) * (nx + 1) + clamp(i, 0, nx)], R = small ? 2 : 4;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = o.x + (i / nx * 2 - 1) * o.half, y = o.top - j / ny * (o.top + .5), z = zAt(i, j), open = (zAt(i - R, j) + zAt(i + R, j) + zAt(i, j - R) + zAt(i, j + R)) / 4 - z;
      P.push(XX[j * (nx + 1) + i], y, z); A.push(clamp(1 - Math.max(0, open) * 4.5, .12, 1)); K.push(smooth(1.75 - Math.abs(x - o.lane(y)) / o.wide(y) + noise(x * 2, y * 1.2, 4) * .7));
      if (i < nx && j < ny) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("ao", new T.Float32BufferAttribute(A, 1)); g.setAttribute("soak", new T.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals();
    add(g, faceMat, true); return face;
  };
  // The water levels itself across the channel: it fills the hollows, and the higher stone stands out of it.
  const flow = (o, face) => {
    const rd = chance(o.seed), cols = small ? 22 : 48, rows = Math.round(o.top * (small ? 13 : 26)), y0 = o.from ?? o.top, P = [], A = [], B = [], I = []; let prev = null, imp = new Float32Array(cols + 1), far = 0;
    for (let i = 0; i <= rows; i++) {
      const y = y0 - i / rows * (y0 + .08), dy = (y0 + .08) / rows, W = o.wide(y), X = [], F = [];
      for (let j = 0; j <= cols; j++) { const u = j / cols; X.push(o.lane(y) + (u - .5) * 2.15 * W + noise(u * 2.5, y * 1.7, o.seed) * .16 * W + noise(u * 7, y * 4, o.seed) * .03); F.push(face(X[j], y)); }
      const row = X.map((x, j) => { let m = 0, n = 0; for (let k = -4; k <= 4; k++) { const q = F[j + k * (small ? 1 : 2)]; if (q !== undefined) { m += q; n++; } } return mix(F[j], m / n, .72) + .035; });
      const out = row.map((z, j) => { if (!prev) return z; const held = prev[j] - .1 * dy, hit = z - held; if (hit > .03 && imp[j] < .5) { imp[j] = Math.min(1, .35 + hit * 4); } else imp[j] *= .93; return Math.max(z, held); });
      if (prev) far += Math.hypot(dy, out.reduce((k, z, j) => k + z - prev[j], 0) / (cols + 1)); // the whole width falls together
      for (let j = 0; j <= cols; j++) {
        const z = (out[Math.max(0, j - 1)] + out[j] * 2 + out[Math.min(cols, j + 1)]) / 4; P.push(X[j], y, z); A.push((j / cols - .5) * 2.15 * mix(W, o.wide(0), .5) + o.seed * 3.1, far, z - F[j], imp[j]); B.push(Math.min(j, cols - j) / cols * 2, y);
        if (i && rd() < (small ? .02 : .012)) segs.push({ x: X[j], y, z: z + .03, vx: rd(-.35, .35), vy: -rd(.4, 1.6), vz: rd(.1, .6), n: 0, T: Math.min(.75, Math.sqrt(y / 4.9) + .05), k: .6 });
        if (imp[j] > .5 && rd() < .16) hits.push([X[j], y, z, rd(-.4, .4), .6, .7, rd(2.4, 5.5)]);
        if (i < rows && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
        if (i === rows && j > 1 && j < cols - 1) { lands.push([X[j], z + .06, 1, o.id]); if (rd() < .4) hits.push([X[j], .04, z + .05, 0, .8, .6, 5]); }
      }
      prev = out;
    }
    const C = cols + 1; for (let pass = 0; pass < 3; pass++) { const z = P.filter((_, i) => i % 3 === 2); for (let i = C; i < z.length - C; i++) { const q = (z[i - C] + 2 * z[i] + z[i + C]) / 4; A[i * 4 + 2] += q - z[i]; P[i * 3 + 2] = q; } }
    for (let i = 0; i < A.length / 4; i++) { const d = A[i * 4 + 2], up = d < .022 && d > -.13 ? .022 + .012 * noise(P[i * 3] * 6, P[i * 3 + 1] * 6, 2) - d : 0; A[i * 4 + 2] += up; P[i * 3 + 2] += up; } // only the larger stones stand clear of it
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("a", new T.Float32BufferAttribute(A, 4)); g.setAttribute("b", new T.Float32BufferAttribute(B, 2)); g.setIndex(I); g.computeVertexNormals();
    return on(new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time, tG: grab, tB: { value: burst }, res, mir: inMirror, ...lightU, fine: { value: o.fine }, full: { value: o.full } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `uniform float t,fine; attribute vec4 a; attribute vec2 b; varying vec4 A; varying vec2 B; varying vec3 vW,vN; ${N2}
        void main(){ A=a; B=b; vN=normal; float g=sqrt(a.y+1.1)*2.6-t*4.2; vec3 p=position; float m=smoothstep(0.,.5,a.y); // swells race down it
          p+=normal*((vn(vec2(a.x*5.*fine,g*2.2*fine))-.45)*.075+(vn(vec2(a.x*12.*fine,g*5.*fine))-.5)*.035)*m/fine; p.x+=(vn(vec2(g*1.4,a.x*1.5))-.5)*.05*m; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float t,mir,fine,full; uniform vec2 res; uniform sampler2D tG,tB; varying vec4 A; varying vec2 B; varying vec3 vW,vN; ${N2} ${AIR}
        vec4 bf(vec2 p){ vec4 a=texture2D(tB,p); return vec4(a.x,(a.yz-.5)*2.,a.w); }
        void main(){
          vec3 eye=cameraPosition-vW; float dist=length(eye); vec3 v=eye/dist, n=normalize(vN); if(n.z<0.) n=-n;
          // crumpled, torn, always changing: layers of small waves riding down at slightly different speeds
          float far=A.y, g=sqrt(far+1.1)*2.6, go=t*4.2; vec2 p=vec2(A.x,(g-go)*1.15)*fine, w=(vec2(vn(p*.9),vn(p*.9+7.))-.5)*.16, q=p+w; float fl=1.15*fine;
          vec4 n1=bf(q*vec2(.42,.4)), n2=bf(q*vec2(.97,.93)+vec2(.3,-go*.1*fl)), n3=bf(q*vec2(2.1,1.9)+vec2(.7,-go*.24*fl));
          vec4 l1=texture2D(tL,q*vec2(.46,.5)+.2), l2=texture2D(tL,q*vec2(1.05,1.3)+vec2(.6,-go*.08*fl)), l3=texture2D(tL,q*vec2(2.3,2.8)+vec2(.1,-go*.2*fl));
          vec2 sl=n1.yz*.34+n2.yz*.5+n3.yz*.42; float crest=n1.x*.35+n2.x*.4+n3.x*.25;
          vec3 tx=normalize(cross(vec3(0.,1.,0.),n)+1e-5), ty=cross(n,tx), gn=normalize(n-tx*sl.x*1.25-ty*sl.y*1.25); float nv=max(dot(gn,v),0.), F=.03+.97*pow(1.-nv,4.);
          vec3 L=airLight(vW), lit=L; for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-vW; lit+=lc[i]/(1.8+dot(d,d))*.3; } lit/=1.+.4*max(lit.g,lit.r); float day=smoothstep(-8.,1.,vW.z);
          // clear water: the wet stone shows through, bent by every ripple
          vec3 thr=texture2D(tG,clamp(gl_FragCoord.xy/res+sl*vec2(.03,.022)*min(1.2,4./dist),.001,.999)).rgb; thr=mix(vec3(.03,.06,.07),thr,1.-mir);
          float up=clamp(sl.y*1.1+.1,0.,1.), dark=clamp(-sl.y*.9,0.,1.);
          vec3 wet=thr*vec3(.74,.86,.87)*(1.-.45*dark)+L*vec3(.03,.045,.05)*crest+lit*vec3(.9,.97,1.)*(up*up*.5+.12*crest*crest)+min(glaze(reflect(-v,gn),vW,L),vec3(2.))*(F*.9+.05);
          wet+=lit*pow(max(0.,dot(gn,normalize(vec3(-.3,.75,.45)+v*.5))),34.)*1.5;
          // air beaten into it: a broken white net at first, all white where it strikes and at the foot
          float foot=smoothstep(.75,.0,vW.y+(l1.a-.5)*.7)*smoothstep(-.1,.1,full+.4), thin=smoothstep(.05,.012,A.z);
          float air2=clamp(full*.5+.3*smoothstep(.3,4.,far)+A.w*.55+foot*.8+(l1.a-.5)*.5,0.,1.3), net=n1.w*.3+n2.w*.5+n3.w*.42+l1.r*.18+(crest-.35)*.75;
          vec4 n4=bf(q*vec2(4.1,3.7)+vec2(.2,-go*.5*fl)), dr=texture2D(tP,q*vec2(.62,.5)+vec2(.4,-go*.06*fl)), dr2=texture2D(tP,q*vec2(1.5,1.1)+.2);
          float bead=dr.g*.45+dr.b*.35+dr2.g*.35, white=smoothstep(.95-air2*.85,1.5-air2*.78,net+(bead-.35)*.55);
          // foam is a crowd of drops: each facet catches the light or hides from it
          vec2 fs=sl*.8+n4.yz*.55; float face=clamp(.5+fs.y*.62+fs.x*.3,0.,1.), heap=smoothstep(.25,.7,n1.x*.5+n2.x*.5);
          vec3 foam=lit*(mix(vec3(.42,.52,.58),vec3(1.05,1.05,1.03),face*.75+heap*.35)*(.34+.6*face+.3*heap)+bead*bead*.55+.6*pow(face,6.))*(1.+.5*day);
          vec3 col=mix(wet,foam,white*(.72+.26*air2));
          // ragged edges that cling to the stone
          float rag=(l1.r-.35)*.5+(n2.x-.45)*.55, edge=smoothstep(.0,.16,B.x-.07+rag*.28), film=smoothstep(-.005,.02,A.z);
          float al=edge*film*mix(.72+.28*smoothstep(.2,.6,crest),1.,white)*mix(1.,.55,thin*(1.-white))*smoothstep(.25,1.4,dist)*smoothstep(0.,.25,far);
          gl_FragColor=vec4(col,al); }` })), 1, 3);
  };
  const ledge = (x, y, z, s, o) => { const m = add(crag(small ? 9 : 16, .8, o), dryMat, true); m.position.set(x, y, z); m.scale.setScalar(s); };
  {
    const fall = (o) => flow(o, carve(o));
    // At the mouth: two heavy falls pour from notches in the cliff and fan out over broken rock
    fall({ id: 0, side: -1, x: -3.75, z: .55, top: 8.6, half: 2.35, run: 1.55, shelf: .62, step: .52, deep: .3, size: 1.5, back: 2.2, seed: 3.7, fine: 1, full: .7, wide: (y) => mix(1.2, .62, smooth(y / 5.2)), lane: (y) => -3.55 + .42 * Math.sin(y * .8 + .6) - .05 * y });
    fall({ id: 0, side: 1, x: 4.15, z: .4, top: 8.6, half: 2.3, run: 1.6, shelf: .6, step: .56, deep: .3, size: 1.5, back: 2.2, seed: 8.2, fine: 1, full: .7, wide: (y) => mix(1.15, .6, smooth(y / 4.6)), lane: (y) => 3.85 + .38 * Math.sin(y * .9 + 2.4) + .07 * y });
    // Inside: springs break from a cleft under the roof and run down the rock they have worn
    FALLS.forEach((f, i) => {
      const s = i ? 1 : -1, top = f.y + .5;
      fall({ id: i + 1, side: s, x: f.x + s * .5, z: f.z - .35, top, half: 1.5, run: 1.15, shelf: .42, step: 1.05, deep: .17, seed: 11.3 + i * 4.1, fine: 1.9, full: .2, wide: (y) => mix(.5, .17, smooth(y / top)), lane: (y) => f.x + s * (.12 + .17 * Math.sin(y * 1.9 + i * 2)) });
      ledge(f.x + s * .55, f.y + .2, f.z + .05, .52, 131 + i); ledge(f.x - s * .5, f.y + .34, f.z + .1, .46, 145 + i);
    });
    // The cavern: the tallest, down into the tarn
    const cx = lampX - 3.7, cz = lampZ - 1.8, top2 = wall(46.5, Math.PI * .68).y + .4;
    fall({ id: 3, side: -1, x: cx - .35, z: cz - .75, top: top2, half: 2.1, run: 1.75, shelf: .5, step: .8, deep: .22, size: 1.25, back: 2, seed: 21.4, fine: 1.5, full: .28, wide: (y) => mix(.72, .26, smooth(y / top2)), lane: (y) => cx - .1 + .24 * Math.sin(y * 1.3 + 1) });
    const bits = [[], []]; [...FALLS.map((f, i) => [f.x + (i ? .2 : -.2), f.z + .6, 1.05]), [cx - .1, cz + .7, 1.55], [-3.6, 2.2, 1.9], [3.9, 2.2, 1.9]].forEach(([x, z, w], k) => { for (let i = 0; i < 18; i++) {
      const h = (n) => { const v = Math.sin(k * 91.7 + i * 47.3 + n * 19.1) * 43758.5453; return v - Math.floor(v); }, a = h(1) * Math.PI * 2, d = w * (.7 + h(2) * .75), q = .09 + h(3) * h(4) * .4, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d;
      bits[i % 2].push({ x: X, y: Math.max(ground(X, Z), -.2) + q * .1, z: Z, s: q, ry: h(5) * 6, rx: (h(6) - .5) * .9 });
    } });
    bits.forEach((l, i) => many(crag(small ? 4 : 8, .8, 301 + i * 9), dryMat, l, true));
    landings.forEach((v, i) => { const l = lands.filter((q) => q[3] === i + 1), m = l.length; v.set(l.reduce((k, q) => k + q[0], 0) / m, l.reduce((k, q) => k + q[1], 0) / m); });
  }

  // ---- Torn wisps ride along with the water, so no fall has a straight or flat edge ----
  const cards = (list, size, uniforms, vertexShader, fragmentShader, order) => {
    const q = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position;
    ["p0", "v0", "k"].forEach((name, i) => g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list[i]), size[i]))); g.instanceCount = list[0].length / 3;
    return on(new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time, res, ...lightU, ...uniforms }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader, fragmentShader })), 2, order);
  };
  const pick = (a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
  {
    const P = [], V = [], K = [];
    for (let i = 0; i < (small ? 420 : 1500); i++) { const s = pick(segs); if (s.z < -3 || rnd() > s.k * Math.min(1, s.T * 1.6)) continue; P.push(s.x + rnd(-.09, .09), s.y, s.z + rnd(-.05, .2)); V.push(s.vx + rnd(-.16, .16), s.vy, s.vz + rnd(-.08, .22)); K.push(s.T, rnd(), rnd(.16, .3) * Math.min(1.6, .5 + s.T), rnd(.14, .34)); }
    cards([P, V, K], [3, 3, 4], {}, `uniform float t; attribute vec3 p0,v0; attribute vec4 k; varying vec2 u; varying vec3 c; varying float o,sd; ${AIR}
      void main(){ float s=fract(t/k.x+k.y)*k.x, age=s/k.x; vec3 w=p0+v0*s-vec3(0.,4.9*s*s,0.), sp=v0-vec3(0.,9.8*s,0.); vec3 A=(viewMatrix*vec4(w,1.)).xyz, d=(viewMatrix*vec4(sp,0.)).xyz; float fast=length(d);
        vec3 dir=d/max(fast,.01), side=normalize(cross(dir,A)); float sz=k.z*(.5+1.1*s); vec3 p=A+dir*position.y*(sz*2.1+fast*.02)+side*position.x*sz; u=position.xy*2.; sd=k.y*37.+floor(t/k.x+k.y);
        o=k.w*smoothstep(0.,.12,age)*smoothstep(1.,.86,age)*smoothstep(.12,.5,s)*smoothstep(.9,3.2,-A.z); c=airLight(w); gl_Position=projectionMatrix*vec4(p,1.); }`,
      `varying vec2 u; varying vec3 c; varying float o,sd; ${AIR} void main(){ vec2 q=vec2(u.x,-u.y)*vec2(.07,.05)+vec2(sd*.37,sd*.61); vec4 a=texture2D(tP,q), b=texture2D(tP,q*2.3); float r=length(u*vec2(1.,.9)), grain=b.g*.5+b.b*.5;
        float e=smoothstep(.25,.95,(1.-r)*1.15+(a.r-.45)*.6+(grain-.4)*.75); if(e<.01) discard; gl_FragColor=vec4(c*mix(vec3(.5,.6,.68),vec3(.98),a.r*.5+grain*.6)*(.55+.45*a.r),e*o); }`, 6);
  }

  // ---- Every drop flies on its own path, drawn as the short streak an eye would see ----
  {
    const P = [], V = [], K = [], G = 9.8, drop = (x, y, z, vx, vy, vz, life, sz, br) => { P.push(x, y, z); V.push(vx, vy, vz); K.push(life, rnd(), sz, br); };
    const n = (k) => Math.round(k * (small ? .38 : 1));
    for (let i = 0; i < n(1700); i++) { const s = pick(segs); if (s.z < -3 && rnd() > .3) continue; drop(s.x + rnd(-.16, .16), s.y, s.z + rnd(-.1, .25), s.vx + rnd(-.3, .3), s.vy, s.vz + rnd(-.1, .35), s.T, s.z < -3 ? rnd(.004, .02) : rnd(.003, .011), rnd(.8, 1.3)); }
    for (let i = 0; i < n(1900); i++) { const h = pick(hits), f = Math.min(1, h[6] / 8), v = rnd(.5, 3.4) * (.45 + .6 * f); drop(h[0], h[1] + .03, h[2], h[3] * v + rnd(-.9, .9), h[4] * v + rnd(0, .9), h[5] * v + rnd(-.5, 1), rnd(.35, .8), rnd(.003, .014), rnd(.8, 1.3)); }
    for (let i = 0; i < n(2100); i++) { const l = pick(lands); if (rnd() > l[2] + .2) continue; const a = rnd(0, 6.283), v = rnd(.15, 1.3), up = rnd(.7, 3.2); drop(l[0] + rnd(-.15, .15), .02, l[1] + rnd(-.15, .15), Math.cos(a) * v, up, Math.sin(a) * v, up / G * 2.05 + rnd(0, .2), rnd(.003, .012), rnd(.8, 1.3)); }
    drips.forEach(([x, y, z]) => drop(x, y, z, 0, 0, 0, Math.sqrt(2 * y / G) + rnd(1, 4), .005, 1));
    cards([P, V, K], [3, 3, 4], {}, `uniform float t; uniform vec2 res; attribute vec3 p0,v0; attribute vec4 k; varying vec2 u; varying vec3 c; varying float o; ${AIR}
        void main(){ float s=fract(t/k.x+k.y)*k.x; vec3 w=p0+v0*s-vec3(0.,4.9*s*s,0.), sp=v0-vec3(0.,9.8*s,0.);
          vec3 A=(viewMatrix*vec4(w,1.)).xyz, B=(viewMatrix*vec4(w-sp*.0035,1.)).xyz; float px=2.2*-A.z/(projectionMatrix[1][1]*res.y), sz=max(k.z,px*.5);
          vec3 dir=normalize(A-B+vec3(0.,-1e-4,0.)), side=normalize(cross(dir,A)); vec3 p=mix(B,A,position.y+.5)+dir*position.y*sz*2.+side*position.x*sz*2.; u=position.xy*2.;
          o=step(0.,w.y)*min(1.,k.z/sz*1.3)*smoothstep(.6,4.,-A.z)*smoothstep(24.,12.,-A.z); c=airLight(w)*min(1.25,k.w); gl_Position=projectionMatrix*vec4(p,1.); }`,
      "varying vec2 u; varying vec3 c; varying float o; void main(){ float r=dot(u,u); if(r>1.) discard; vec3 n=vec3(u,sqrt(1.-r)); float rim=pow(1.-n.z,2.), sp=pow(max(0.,dot(n,normalize(vec3(-.4,.65,.8)))),24.); gl_FragColor=vec4(c*(vec3(.1,.16,.18)+vec3(.5,.6,.64)*rim+vec3(.35,.42,.45)*smoothstep(.2,-.9,u.y)+sp*1.6),smoothstep(1.,.7,r)*o*(.62+.38*max(rim,sp))); }", 6);
  }

  // ---- Spray bursting where water strikes rock and pool: puffs that climb, spread and thin out ----
  {
    const P = [], V = [], K = [], puff = (x, y, z, nx, nz, s, sp, o) => { P.push(x, y, z); V.push(nx, .5, nz); K.push(sp, rnd(), o, s); };
    const strong = hits.filter((h) => h[6] > 3);
    for (let i = 0; i < (small ? 36 : 90); i++) { const h = pick(strong); puff(h[0], h[1], h[2] + .05, h[3] * .5 + rnd(-.2, .2), h[5] * .5 + rnd(0, .4), rnd(.4, 1) * Math.min(1.3, h[6] / 6), rnd(.6, 1.2), h[2] < -3 ? .12 : .24); }
    for (let i = 0; i < (small ? 60 : 150); i++) { const l = pick(lands); if (rnd() > l[2]) continue; puff(l[0], .03, l[1] + .1, rnd(-.5, .5), rnd(0, .7), l[3] ? rnd(.45, 1.05) : rnd(.8, 1.9), rnd(.35, .75), l[3] ? .38 : .6); }
    cards([P, V, K], [3, 3, 4], {}, `uniform float t; attribute vec3 p0,v0; attribute vec4 k; varying vec2 u; varying vec3 c; varying float o,s,l; ${AIR}
        void main(){ l=fract(t*k.x+k.y); s=k.y*40.+floor(t*k.x+k.y)*3.; u=position.xy*2.; vec3 w=p0+vec3(v0.x*l+sin(s)*.2*l,(.15+l*.75)*k.w*.6,v0.z*l); vec4 q=viewMatrix*vec4(w,1.);
          o=k.z*smoothstep(0.,.12,l)*pow(1.-l,1.6)*smoothstep(.7,2.8,-q.z); c=airLight(w)*1.25; q.xy+=position.xy*k.w*(.5+1.1*l); gl_Position=projectionMatrix*q; }`,
      `uniform float t; varying vec2 u; varying vec3 c; varying float o,s,l; ${N2} void main(){ float r=length(u), n=vn(u*2.1+s-vec2(0.,t*.7))*.55+vn(u*5.3+s*1.7-vec2(0.,t*1.3))*.3+vn(u*12.+s)*.15; float e=smoothstep(1.,.1,r+(n-.5)*.9); gl_FragColor=vec4(c*vec3(.85,.94,1.)*(.5+.7*n),e*o*smoothstep(.2,.75,n+.12)); }`, 7);
  }

  // ---- Sunbeams slanting through the spray at the mouth ----
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.PlaneGeometry(1.8 + (i % 3) * .9, 15), new T.ShaderMaterial({ uniforms: { t: time, o: { value: i * 1.7 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: "varying vec2 u; varying float d; void main(){ u=uv; vec4 c=modelViewMatrix*vec4(position,1.); d=-c.z; gl_Position=projectionMatrix*c; }",
      fragmentShader: `uniform float t,o; varying vec2 u; varying float d; ${N2} void main(){ float x=abs(u.x-.5)*2., n=vn(vec2(u.x*3.+o,t*.22+o))*.7+vn(vec2(u.x*7.,u.y*5.-t*.3+o))*.5; gl_FragColor=vec4(vec3(1.,.95,.82)*pow(max(0.,1.-x),2.2)*n*smoothstep(0.,.3,u.y)*smoothstep(1.,.7,u.y)*smoothstep(2.5,8.,d)*.035,1.); }` }));
    m.position.set(-2.6 + i * 1.25, 5.4, 3 - (i % 2) * .9); m.rotation.z = -.42 + (i % 3) * .03; on(m, 2, 7);
  }

  const pts = (n, f) => {
    const g = new T.BufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) f(i, a, b, p);
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("a", new T.BufferAttribute(a, 4)); g.setAttribute("b", new T.BufferAttribute(b, 4)); return g;
  };
  const px = { value: 1 };
  const cloud = (geo, v, f, glow) => on(new T.Points(geo, new T.ShaderMaterial({ uniforms: { t: time, px }, transparent: true, depthWrite: false, blending: glow ? T.AdditiveBlending : T.NormalBlending, vertexShader: v, fragmentShader: f })), 2, 6);

  // Mist: big soft cards that drift
  const fogs = []; for (let i = 0; i < (small ? 12 : 24); i++) fogs.push([rnd(-6, 6), rnd(.2, 2.4), rnd(.4, 5.5), rnd(2.2, 4.4), .07]);
  for (let i = 0; i < 6; i++) fogs.push([rnd(-2, 2), rnd(.3, 1.4), -rnd(2, 9), 2.6, .06]);
  for (let i = 0; i < 6; i++) fogs.push([lampX + rnd(-5, 5), rnd(.2, .8), lampZ + rnd(-4, 2), 3, .05]);
  FALLS.concat([{ x: lampX - 3.5, z: lampZ - 1.4 }]).forEach((f) => { for (let i = 0; i < 3; i++) fogs.push([f.x + rnd(-.4, .4), rnd(.2, .7), f.z + rnd(-.2, .5), rnd(1.4, 2.4), .2]); });
  {
    const q = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position;
    g.setAttribute("a", new T.InstancedBufferAttribute(new Float32Array(fogs.flatMap((f) => f.slice(0, 4))), 4)); g.setAttribute("k", new T.InstancedBufferAttribute(new Float32Array(fogs.map((f) => f[4])), 1)); g.instanceCount = fogs.length;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time }, transparent: true, depthWrite: false,
      vertexShader: "uniform float t; attribute vec4 a; attribute float k; varying vec2 u; varying float o,s; void main(){u=position.xy*2.; s=a.x*3.+a.z; vec3 q=a.xyz+vec3(sin(t*.13+s)*.6,sin(t*.17+s*2.)*.2,cos(t*.1+s)*.4); vec4 c=modelViewMatrix*vec4(q,1.); o=k*smoothstep(.6,3.,-c.z)*mix(.35,1.,smoothstep(-6.,1.,a.z)); c.xy+=position.xy*a.w; gl_Position=projectionMatrix*c;}",
      fragmentShader: `uniform float t; varying vec2 u; varying float o,s; ${N2} void main(){ float e=max(0.,1.-length(u)); float n=vn(u*2.2+s+t*.12)*.6+vn(u*5.+s*2.-t*.16)*.4; gl_FragColor=vec4(vec3(.5,.6,.64),e*e*n*1.8*o); }` }));
    on(m, 2, 7);
  }

  // ---- The deepam ----
  const env = new T.Scene(); env.background = new T.Color(0x070809);
  [[0xffb060, 7, 1.6, 6, -5, 1, 2], [0xff8030, 4, 1.2, 6, 5, 0, 1], [0xbfe0f0, 2.5, 2, 1, 0, 5, 1], [0xff9040, 2, 6, 1, 0, -3, 4], [0xffc080, 3, 1, 5, 2.4, 1, 5]].forEach(([c, k, w, h, x, y, z]) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  });
  const pm = new T.PMREMGenerator(gl), envMap = pm.fromScene(env, .03).texture; pm.dispose();
  const brass = new T.MeshStandardMaterial({ color: 0xcf9233, metalness: 1, roughness: .3, envMap, side: T.DoubleSide });
  const turned = (list, seg, round) => new T.LatheGeometry(new T.SplineCurve(list.map(([r, y]) => new T.Vector2(r, y))).getPoints(list.length * round).map((p) => (p.x = Math.max(0, p.x), p)), seg);
  const shadeUp = (g) => { // join the first and last edge so no seam shows
    g.computeVertexNormals(); const n = g.attributes.normal, rows = g.parameters.points.length, e = g.parameters.segments * rows, a = new T.Vector3(), b = new T.Vector3();
    for (let i = 0; i < rows; i++) { a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, e + i)).normalize(); n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(e + i, a.x, a.y, a.z); } return g;
  };
  const reshape = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = f(Math.atan2(x, z), y, Math.hypot(x, z)); p.setX(i, x * k); p.setZ(i, z * k); } return shadeUp(g); };
  const flute = (n, dep, y0, y1) => (a, y) => y > y0 && y < y1 ? 1 + dep * (Math.abs(Math.cos(a * n / 2)) - .5) : 1;
  const LY = .62;
  const stem = reshape(reshape(turned([[0, 0], [.46, 0], [.46, .05], [.4, .08], [.38, .13], [.28, .17], [.25, .22], [.13, .3], [.08, .38], [.07, .44], [.13, .48], [.14, .52], [.08, .56], [.055, .62], [.055, .74], [.11, .79], [.13, .84], [.11, .89], [.055, .94], [.05, 1.06], [.1, 1.1], [.1, 1.13], [.05, 1.17], [.12, 1.23], [.1, 1.25]], small ? 48 : 80, 4), flute(16, .07, .1, .24)), flute(12, .16, .78, .9));
  const bowl = reshape(turned([[0, 1.2], [.1, 1.21], [.25, 1.26], [.35, 1.33], [.38, 1.38], [.39, 1.4], [.37, 1.4], [.33, 1.35], [.2, 1.31], [0, 1.3]], 120, 3), (a, y, r) => 1 + .42 * Math.pow(Math.max(0, Math.cos(a * 5)), 8) * smooth((r - .2) / .17));
  const top = shadeUp(turned([[.05, 1.28], [.06, 1.36], [.035, 1.42], [.035, 1.52], [.08, 1.57], [.09, 1.62], [.06, 1.68], [.03, 1.72], [.045, 1.76], [.03, 1.81], [.006, 1.93], [0, 1.94]], 40, 4));
  [stem, bowl, top].forEach((g) => add(g, brass, true).position.set(lampX, LY, lampZ));
  // It stands on a flat-topped natural rock.
  const plinth = lump(small ? 9 : 16, .32, .6, 70);
  { const p = plinth.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), .42 + noise(p.getX(i) * 4, 0, p.getZ(i) * 4) * .02)); weld(plinth); }
  many(plinth, boulderMat, [{ x: lampX, y: LY - .56, z: lampZ, s: 1.35 }], true);
  many(shapes[0], boulderMat, Array.from({ length: 11 }, (_, i) => { // smaller stones packed round its foot
    const a = i / 11 * 6.283 + rnd(-.2, .2), k = rnd(1.15, 1.5), x = lampX + Math.sin(a) * k, z = lampZ + Math.cos(a) * k, s = rnd(.24, .46); return { x, y: ground(x, z) + s * .15, z, s, ry: rnd(0, 6), rx: rnd(-.3, .3) };
  }), true);

  // ---- Flames of the deepam ----
  const flames = [];
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; flames.push({ x: lampX + Math.sin(a) * .5, y: LY + 1.39, z: lampZ + Math.cos(a) * .5, s: .25 }); }
  const fgeo = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1); fgeo.index = quad.index; fgeo.attributes.position = quad.attributes.position;
  const fpos = new Float32Array(flames.length * 4), fon = new Float32Array(flames.length); flames.forEach((f, i) => { fpos.set([f.x, f.y, f.z, f.s], i * 4); fon[i] = 1; });
  const onAttr = new T.InstancedBufferAttribute(fon, 1);
  fgeo.setAttribute("at", new T.InstancedBufferAttribute(fpos, 4)); fgeo.setAttribute("on", onAttr); fgeo.instanceCount = flames.length;
  const fm = new T.Mesh(fgeo, new T.ShaderMaterial({ uniforms: { t: time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec4 at; attribute float on; varying vec2 p; varying float o,ph,dist,aura; void main(){ aura=at.w>.24?.2:1.; p=position.xy*9.; o=on; ph=at.x*7.+at.z*3.1;
      vec4 c=modelViewMatrix*vec4(at.xyz,1.); dist=-c.z; c.xy+=p*at.w+vec2(0.,at.w*.5); c.xyz*=1.-min(.5,.2/max(.2,dist)); gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform float t; varying vec2 p; varying float o,ph,dist,aura; void main(){ if(o<.01) discard; float f=.5*sin(t*7.+ph)+.3*sin(t*13.7+ph*2.)+.2*sin(t*23.+ph);
      vec2 q=p; float h=(q.y+.5)/(.2+.8*o); q.x+=(.05*f+.03*sin(t*3.+ph))*max(0.,h)*max(0.,h); float w=.21*pow(clamp(h*3.2,0.,1.),.6)*pow(clamp(1.-h,0.,1.),.72);
      float body=smoothstep(.0,.05,w-abs(q.x))*step(0.,h)*step(h,1.), core=smoothstep(.0,.07,w*.55-abs(q.x))*smoothstep(0.,.12,h)*smoothstep(.75,.3,h);
      vec3 col=mix(vec3(1.,.36,.06),vec3(1.,.72,.26),smoothstep(0.,.6,h))*body*2.6+vec3(1.4,1.2,.8)*core; float r=length(p)/4.5, e=max(0.,1.-r);
      col+=vec3(1.,.48,.14)*(pow(e,5.)*.32+e*e*.035)*aura*mix(smoothstep(-.95,.3,p.y),1.,step(aura,.5))*(1.+.1*f)*o*smoothstep(0.,1.,dist); gl_FragColor=vec4(col*o,1.); }` }));
  on(fm, 1, 8);

  // Daylight falling through a hole in the cavern roof
  const shaftX = lampX - 3.1, shaft = new T.Mesh(new T.CylinderGeometry(.5, 1.5, 8.4, 40, 1, true).translate(0, 4.2, 0), new T.ShaderMaterial({ uniforms: { t: time }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: "varying vec3 n,v; varying vec2 u; void main(){u=uv; vec4 c=modelViewMatrix*vec4(position,1.); v=-c.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*c;}",
    fragmentShader: `uniform float t; varying vec3 n,v; varying vec2 u; ${N2} void main(){ float f=pow(abs(dot(normalize(n),normalize(v))),3.2); float s=.65+.5*vn(vec2(u.x*26.,t*.12))*vn(vec2(u.x*9.+4.,t*.07)); gl_FragColor=vec4(vec3(.45,.66,.78)*f*s*(.03+.15*u.y)*smoothstep(0.,.35,u.y),1.); }` }));
  shaft.position.set(shaftX, 0, lampZ - .9); shaft.rotation.z = -.09; on(shaft, 1, 4);

  // ---- Creatures ----
  const merge = (list) => {
    const P = [], C = [], N = [], c = new T.Color();
    list.forEach(([g, col, m]) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); c.set(col); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); return g;
  };
  const M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz, "YXZ"); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); return dummy.matrix.clone(); };
  const ball = () => new T.SphereGeometry(1, 14, 10), ear = () => new T.ConeGeometry(.012, .04, 6);
  // ---- Flambeaus: burning torches held to the walls by iron brackets ----
  const IRON = 0x16130f, WOOD = 0x4a2f1a, lean = .34, rod = (r0, r1, h, n = 8) => new T.CylinderGeometry(r0, r1, h, n), hoop = (r, w) => new T.TorusGeometry(r, w, 6, 20);
  const along = (h, up = 0) => [.2 + Math.sin(lean) * h, Math.cos(lean) * h + up]; // a point on the leaning shaft: [out from the wall, up]
  const part = (g, col, h, sx = 1, sy = sx, rx = 0) => { const [z, y] = along(h); return [g, col, M(0, y, z, sx, sy, sx, lean + rx)]; };
  const torchGeo = merge([
    part(rod(.034, .022, .95, 10), WOOD, 0), part(hoop(.04, .008), IRON, -.2, 1, 1, Math.PI / 2), part(hoop(.04, .008), IRON, .16, 1, 1, Math.PI / 2),
    part(lump(3, .35, 1.5, 33), 0x1c120b, .52, .07), part(hoop(.085, .007), IRON, .45, 1, 1, Math.PI / 2), part(hoop(.105, .008), IRON, .6, 1, 1, Math.PI / 2),
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = i / 6 * 6.283, m = new T.Matrix4().multiplyMatrices(M(0, along(.52)[1], along(.52)[0], 1, 1, 1, lean), M(Math.sin(a) * .09, 0, Math.cos(a) * .09, 1, 1, 1, .12, a)); return [rod(.005, .007, .26, 5), IRON, m]; }),
    ...[-.2, .16].map((h) => { const [z, y] = along(h); return [rod(.012, .014, z + .35, 6), IRON, M(0, y, (z - .35) / 2, 1, 1, 1, Math.PI / 2)]; }),
    [new T.BoxGeometry(.09, .56, .03), IRON, M(0, 0, .02)],
  ]);
  const torches = [[4, -1], [4, 1], [8.5, 1], [12.5, -1], [17, 1], [21.5, -1], [25.5, -1], [30, -1], [34, 1], [38.5, 1], [42.5, -1], [46, 1], [50.5, -1]].map(([d, side], i) => {
    const up = Math.asin(Math.min(.6, .85 / size(d)[1])), w = wall(d, side > 0 ? up : Math.PI - up), ry = -side * 1.2, [z, y] = along(.62);
    return { x: w.x, y: w.y, z: w.z, ry, d, i, fx: w.x + Math.sin(ry) * z, fy: w.y + y, fz: w.z + Math.cos(ry) * z, nx: Math.sin(ry), nz: Math.cos(ry) };
  });
  many(torchGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), torches).receiveShadow = false;
  {
    const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position;
    g.setAttribute("at", new T.InstancedBufferAttribute(new Float32Array(torches.flatMap((o) => [o.fx, o.fy, o.fz, o.i * 3.7])), 4)); g.instanceCount = torches.length;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: "attribute vec4 at; varying vec2 p; varying float ph,dist; void main(){ p=position.xy*4.4; ph=at.w; vec4 c=modelViewMatrix*vec4(at.xyz,1.); dist=-c.z; c.xy+=p*.62+vec2(0.,.12); c.xyz*=1.-min(.4,.45/max(.3,dist)); gl_Position=projectionMatrix*c; }",
      fragmentShader: `uniform float t; varying vec2 p; varying float ph,dist; ${N2}
        void main(){ float h=p.y+.3, k=t*1.9+ph;
          float n=vn(vec2(p.x*3.2+ph,h*2.3-k*1.5))*.55+vn(vec2(p.x*7.+ph*2.,h*4.6-k*2.6))*.3+vn(vec2(p.x*15.,h*9.-k*4.2))*.15;
          float x=p.x+(vn(vec2(ph,h*1.6-k))-.5)*.62*max(0.,h), w=.27*smoothstep(-.14,.16,h)*(1.+.25*sin(min(1.,max(0.,h))*3.14));
          float f=1.-abs(x)/max(w,.001)-max(0.,h-.1)*1.02+(n-.5)*2.5*clamp(h+.15,0.,1.), b=smoothstep(0.,.35,f)*smoothstep(-.14,-.02,h)*smoothstep(1.75,1.,h);
          vec3 c=mix(vec3(.9,.13,.015),vec3(1.,.42,.07),smoothstep(.05,.45,f)); c=mix(c,vec3(1.,.8,.36),smoothstep(.4,1.,f-h*.2));
          c*=b*(.9+1.9*smoothstep(.1,1.,f)); float e=max(0.,1.-length(p-vec2(0.,.12))/2.05);
          c+=vec3(1.,.45,.13)*(pow(e,4.)*.2+e*e*.03)*(.9+.2*vn(vec2(t*5.,ph)))*smoothstep(.6,3.5,dist);
          gl_FragColor=vec4(c*smoothstep(.2,1.2,dist),1.); }` }));
    on(m, 1, 8);
    const each = small ? 9 : 18; // sparks
    cloud(pts(torches.length * each, (i, a, b, p) => { const o = torches[Math.floor(i / each)]; p.set([o.fx + rnd(-.06, .06), o.fy + .1, o.fz + rnd(-.06, .06)], i * 3); a.set([rnd(0, 6), rnd(.3, .75), rnd(.5, 1.1), rnd(.7, 1.7)], i * 4); b[i * 4] = rnd(); }),
      "uniform float t,px; attribute vec4 a,b; varying float o; void main(){ float k=fract(t*a.y+b.x); vec3 q=position; q.y+=a.w*k; q.xz+=vec2(sin(k*7.+a.x*5.),cos(k*6.+a.x*3.))*.16*k; vec4 c=modelViewMatrix*vec4(q,1.); o=(1.-k)*(1.-k)*smoothstep(0.,.1,k)*smoothstep(.4,1.5,-c.z); gl_PointSize=max(1.5,px*a.z*.42/-c.z); gl_Position=projectionMatrix*c; }",
      "varying float o; void main(){ gl_FragColor=vec4(vec3(3.,1.1,.25)*smoothstep(.5,.1,length(gl_PointCoord-.5))*o,1.); }", true);
  }

  // Bats: scalloped wings that beat in the shader
  const wing = (s) => { // skin stretched between finger bones: straight in front, scalloped behind
    const P = [], n = 18, at = (i, j) => {
      const u = i / n, f = u * 4 % 1, front = -.06 - .1 * Math.sin(Math.min(1, u * 1.7) * Math.PI * .62) + .2 * u * u, back = mix(.17, .1, u) - .055 * Math.sin(f * Math.PI) - .06 * u * u;
      return [s * (.015 + u * .43), 0, mix(front, Math.max(front, back), j / 3)];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]; for (const k of s > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]) P.push(...q[k]); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); return weld(g);
  };
  const batGeo = merge([[wing(1), 0x17100d], [wing(-1), 0x17100d], [ball(), 0x1f1512, M(0, 0, .01, .035, .032, .075)], [ball(), 0x2a1d14, M(0, .012, -.075, .026)], [ear(), 0x17100d, M(.014, .04, -.075)], [ear(), 0x17100d, M(-.014, .04, -.075)]]);
  const flap = (speed, colour) => {
    const m = new T.MeshLambertMaterial({ vertexColors: !colour, color: colour || 0xffffff, side: T.DoubleSide });
    m.onBeforeCompile = (s) => { s.uniforms.t = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t;").replace("#include <begin_vertex>", `#include <begin_vertex>\nfloat beat=sin(t*${speed.toFixed(1)}+float(gl_InstanceID)*2.4), ax=abs(position.x); float late=sin(t*${speed.toFixed(1)}+float(gl_InstanceID)*2.4-1.1); transformed.y+=ax*beat*.75+max(0.,ax-.17)*late*1.1; transformed.z+=max(0.,ax-.17)*late*.25; transformed.x*=1.-.2*abs(beat);`); };
    m.customProgramCacheKey = () => "flap" + speed; return m;
  };
  const away = (n) => Array.from({ length: n }, () => ({ x: 0, y: -9, z: 0 }));
  const BATS = small ? 14 : 22, bats = many(batGeo, flap(17), away(BATS)), moths = many(batGeo, flap(31, 0x6b5638), away(6));
  bats.receiveShadow = moths.receiveShadow = false; // they move, the stored shadows do not
  const fly = Array.from({ length: BATS }, (_, i) => ({ a: rnd(0, 6.3), r: rnd(1.6, 4.6), h: rnd(3.4, 5.4), v: rnd(.5, .9) * (i % 2 ? 1 : -1), o: rnd(0, 1.3), x: rnd(-1.1, 1.1), y: rnd(-.35, .9), home: i < 6 }));
  // Roosting bats
  const roost = []; for (let i = 0; i < 26; i++) { const w = wall([11.5, 22, 26, 31][i % 4] + rnd(-.5, .5), Math.PI / 2 + [.35, -.4, .5, -.3][i % 4] + rnd(-.13, .13)); roost.push({ x: w.x, y: w.y - .02, z: w.z, s: rnd(.8, 1.15), ry: rnd(0, 6) }); }
  many(merge([[ball(), 0x1f1512, M(0, -.11, 0, .045, .1, .035)], [ball(), 0x4a3222, M(0, -.17, .012, .03, .05, .03)], [ball(), 0x54392a, M(0, -.225, .012, .026)], [ear(), 0x1f1512, M(.016, -.255, .01, 1, 1, 1, Math.PI)], [ear(), 0x1f1512, M(-.016, -.255, .01, 1, 1, 1, Math.PI)]]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), roost);
  // Frogs by the water, with blotched skin
  const G1 = 0x4a4522, G2 = 0x80744a, G3 = 0x332f17;
  const frogGeo = merge([[ball(), G1, M(0, .06, 0, .06, .046, .08, -.35)], [ball(), G1, M(0, .088, -.062, .048, .032, .045, -.1)], [ball(), G2, M(0, .05, -.03, .05, .035, .06, -.3)],
    ...[-1, 1].flatMap((s) => [[ball(), G1, M(s * .03, .118, -.068, .0165)], [ball(), 0x0a0804, M(s * .038, .12, -.076, .0115)], [ball(), G3, M(s * .062, .036, .045, .022, .027, .052, 0, s * .5)], [ball(), G1, M(s * .078, .014, .03, .012, .011, .05, 0, s * -.5)],
      [ball(), G1, M(s * .048, .032, -.055, .0115, .034, .0115, .3, 0, s * .35)], [ball(), G1, M(s * .06, .006, -.075, .019, .005, .022)], [ball(), G1, M(s * .07, .006, -.005, .016, .005, .034, 0, s * .4)]])]);
  { const p = frogGeo.attributes.position, c = frogGeo.attributes.color; for (let i = 0; i < p.count; i++) { const k = .5 + smooth(noise(p.getX(i) * 45, p.getY(i) * 45, p.getZ(i) * 45) * 2.2 + .5) * .75; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
  const seats = [[1.75, 3.1, 2.6], [-2.1, -4.2, 1], [1.25, -12.2, 3.4], [-1.5, -21.5, .6], [lampX - 1.9, lampZ + 1.9, 2.6]].map(([x, z, ry]) => ({ x, y: Math.max(ground(x, z), 0) + .02, z, sx: .24, sy: .16, sz: .22, ry }));
  many(shapes[1], boulderMat, seats);
  const frogs = seats.map((o) => { const m = add(frogGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .42 })); m.receiveShadow = false; m.position.set(o.x, o.y + .085, o.z); m.rotation.y = o.ry; m.userData = { y: o.y + .085, p: rnd(0, 9) }; return m; });
  // Spiders on their threads
  const leg = (s, k) => new T.TubeGeometry(new T.CatmullRomCurve3([[.012 * s, 0, 0], [.05 * s, .035, (k - 1.5) * .022], [.085 * s, .012, (k - 1.5) * .042], [.1 * s, -.045, (k - 1.5) * .055]].map((p) => new T.Vector3(...p))), 8, .0028, 5);
  const spiderGeo = merge([[ball(), 0x1b1410, M(0, .005, .035, .026, .023, .034)], [ball(), 0x33261c, M(0, 0, -.012, .016, .013, .018)], ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((k) => [leg(s, k), 0x2a1f17]))]);
  const spiders = [[8.2, 1.95], [18, 1.15], [30.5, 1.9]].map(([d, a], i) => {
    const w = wall(d, a), m = add(spiderGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 })), line = add(new T.CylinderGeometry(.0016, .0016, 1, 4).translate(0, -.5, 0), new T.MeshBasicMaterial({ color: 0x6f6a62, transparent: true, opacity: .4 }));
    line.position.set(w.x, w.y, w.z); m.position.copy(line.position); m.rotation.x = Math.PI / 2; m.scale.setScalar(1.2); return { m, line, y: w.y, p: i * 2.1 };
  });
  // Fireflies
  cloud(pts(small ? 46 : 90, (i, a, b, p) => { const z = i % 4 ? -rnd(1, 40) : rnd(0, 7); p.set([(z < 0 ? bend(-z) : 0) + rnd(-2.6, 2.6) * (z > 0 ? 2 : 1), rnd(.4, 2.6), z], i * 3); a.set([rnd(0, 6), rnd(.4, 1), rnd(.5, 1.1), 0], i * 4); }),
    "uniform float t,px; attribute vec4 a,b; varying float o; void main(){ vec3 q=position+vec3(sin(t*.31*a.y+a.x*3.),sin(t*.43+a.x*5.)*.5,cos(t*.27+a.x*2.))*.7; vec4 c=modelViewMatrix*vec4(q,1.); o=pow(max(0.,sin(t*a.y*1.3+a.x*4.)),3.)*smoothstep(.4,1.5,-c.z); gl_PointSize=px*a.z*2.2/-c.z; gl_Position=projectionMatrix*c; }",
    "varying float o; void main(){ float e=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(vec3(.75,1.,.28)*(pow(e,8.)*3.+e*e*.12)*o,1.); }", true);
  // Dust in lamplight
  cloud(pts(small ? 120 : 300, (i, a, b, p) => { const z = -rnd(3, 52); p.set([bend(-z) + rnd(-3, 3), rnd(.2, 4), z], i * 3); a.set([rnd(0, 6), rnd(.5, 1), rnd(.3, 1), 0], i * 4); }),
    "uniform float t,px; attribute vec4 a,b; varying float o; void main(){ vec3 q=position+vec3(sin(t*.2+a.x*3.)*.25,sin(t*.16+a.x*5.)*.2,0.); vec4 c=modelViewMatrix*vec4(q,1.); o=smoothstep(.4,1.8,-c.z)*smoothstep(9.,3.,-c.z); gl_PointSize=px*a.z*.7/-c.z; gl_Position=projectionMatrix*c; }",
    "varying float o; void main(){ gl_FragColor=vec4(vec3(1.,.72,.42)*smoothstep(.5,0.,length(gl_PointCoord-.5))*o*.28,1.); }", true);
  await pause();

  // ---- Light ----
  scene.add(new T.HemisphereLight(0xa9c4cc, 0x3f4432, 2.3));
  const sun = new T.SpotLight(0xf0f2ea, 7, 62, .62, .9, 0); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 60; sun.shadow.bias = -.0015; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const lampLight = new T.PointLight(0xffc684, 50, 30, 1.6); lampLight.position.set(lampX, LY + 2, lampZ); scene.add(lampLight);
  const cracks = FALLS.map((f) => { const l = new T.PointLight(0xb4dcf2, 8, 9, 1.5); l.position.set(f.x * .75 + bend(-f.z) * .25, f.y - .55, f.z + .75); scene.add(l); return l; });
  const own = new T.PointLight(0xffd2a0, 0, 12, 1.5); scene.add(own); // the visitor's own lamp
  const pool = torches.map(() => { const l = new T.PointLight(0xffc690, 8.5, 10, 1.5); scene.add(l); return l; });
  scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
  sun.position.set(-9, 17, 21); sun.target.position.set(.5, 2, -2);
  const beam = new T.SpotLight(0xa9d4e8, 3, 0, .26, .9, 0); beam.castShadow = true; beam.shadow.mapSize.set(1024, 1024); beam.shadow.camera.near = 1; beam.shadow.camera.far = 60; beam.shadow.bias = -.0015; beam.shadow.normalBias = .05;
  beam.position.set(shaftX - .4, 7.2, lampZ - 1); beam.target.position.set(shaftX + .3, 0, lampZ - .8); scene.add(beam, beam.target); gl.shadowMap.needsUpdate = true;
  const airOut = new T.Color(0x33454b), airIn = new T.Color(0x07090a), airLamp = new T.Color(0x1a0f08), air = new T.Color();
  scene.fog = new T.FogExp2(0, .03); scene.background = air;

  // ---- Lens: glow, vignette and fine grain ----
  const rt = (s = 0) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: s, depthBuffer: s > 0 });
  const full = rt(small ? 2 : 4), seen = rt(), flipped = rt(), b1 = rt(), b2 = rt(), c1 = rt(), c2 = rt();
  full.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); flipped.depthBuffer = true; const s1 = rt(), s2 = rt(); grab.value = seen.texture; mirror.value = flipped.texture;
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), card = new T.Mesh(new T.PlaneGeometry(2, 2)), lens = new T.Scene(); card.frustumCulled = false; lens.add(card);
  const pass = (u, f) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;" + f });
  const bright = pass({ a: { value: null }, s: { value: new T.Vector2() }, k: { value: 1 } }, "uniform sampler2D a; uniform vec2 s; uniform float k; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); c+=min(texture2D(a,u+o*s).rgb,vec3(8.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*mix(1.,smoothstep(.55,1.6,l),k),1.); }");
  const blur = pass({ a: { value: null }, s: { value: new T.Vector2() } }, "uniform sampler2D a; uniform vec2 s; void main(){ vec3 c=texture2D(a,u).rgb*.227; c+=(texture2D(a,u+s*1.385).rgb+texture2D(a,u-s*1.385).rgb)*.316; c+=(texture2D(a,u+s*3.231).rgb+texture2D(a,u-s*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }");
  const soaked = { value: 0 }, shape = { value: 1 };
  const finish = pass({ a: { value: full.texture }, b: { value: b1.texture }, c: { value: c1.texture }, t: time, soaked, shape }, `uniform sampler2D a,b,c; uniform float t,soaked,shape; ${N2}
      // Water left on the eyes after walking through the fall: beads that cling, and runs that slide down
      vec3 beads(vec2 q,float sc,float keep){ vec2 p=q*sc, i=floor(p), f=fract(p)-.5; float h=h21(i), k=h21(i+19.); vec2 o=f-(vec2(h,k)-.5)*.5; o.x*=1.+.3*k; float r=(.1+.26*k)*smoothstep(1.-keep,1.15-keep,h21(i+5.)); float m=smoothstep(r,r*.55,length(o)); return vec3(o/max(r,.01)*m,m); }
      vec3 runs(vec2 q,float n,float keep){ q.x+=sin(q.y*9.+floor(q.x*n)*3.)*.006; vec2 p=vec2(q.x*n,q.y); float i=floor(p.x), h=h21(vec2(i,3.)); float sp=.1+.22*h, y=1.15-fract(t*sp+h*9.)*1.5, f=fract(p.x)-.5-(h-.5)*.4;
        float dy=(q.y-y)*n, r=.17+.08*h, on=step(1.-keep*.75,h21(vec2(i,8.+floor(t*sp+h*9.)))); float hd=smoothstep(r,r*.5,length(vec2(f,dy*.75))), tr=smoothstep(r*.5,r*.15,abs(f))*smoothstep(0.,.3,dy)*smoothstep(4.5,.5,dy)*.6; return vec3(vec2(f/r,dy*hd/r)*max(hd,tr),max(hd,tr))*on; }
      void main(){ vec2 p=u; float wetness=0.;
        if(soaked>.01){ vec2 q=vec2(u.x*shape,u.y); vec3 d=runs(q,7.,soaked)+runs(q+vec2(.37,.2),12.,soaked)*.8+beads(q,16.,soaked*.35)*.7+beads(q+3.1,34.,soaked*.45)*.5;
          float sheet=smoothstep(.75,1.,soaked); d.xy+=(vec2(vn(vec2(q.x*9.,q.y*2.5+t*5.)),vn(vec2(q.x*13.+4.,q.y*3.+t*6.)))-.5)*2.2*sheet; p=clamp(u-d.xy*mix(.011,.028,sheet)*smoothstep(.03,.4,soaked),.002,.998); wetness=d.z; }
        vec3 x=texture2D(a,p).rgb; if(soaked>.6) x=mix(x,(x+texture2D(a,p+vec2(.004,.006)).rgb+texture2D(a,p-vec2(.004,.006)).rgb+texture2D(a,p+vec2(-.006,.003)).rgb)*.25,smoothstep(.6,1.,soaked));
        x*=1.+wetness*.12; x+=texture2D(b,u).rgb*.4+texture2D(c,u).rgb*.5; vec2 q=u-.5; x*=1.-dot(q,q)*.8; gl_FragColor=vec4(x,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.3,.59,.11)); g=mix(vec3(l),g,1.1); g=mix(g,g*g*(3.-2.*g),.28); // a little more life in colour and contrast
      gl_FragColor.rgb=g+(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.02; }`);
  // Where stone meets stone the light cannot reach: darken the folds and the ground under every rock
  const shade = pass({ d: { value: full.depthTexture }, P: { value: new T.Matrix4() }, Q: { value: new T.Matrix4() } }, `uniform sampler2D d; uniform mat4 P,Q;
      vec3 at(vec2 p){ vec4 c=Q*vec4(vec3(p,texture2D(d,p).r)*2.-1.,1.); return c.xyz/c.w; }
      void main(){ vec3 c=at(u); if(-c.z>45.){ gl_FragColor=vec4(1.); return; } vec2 e=1./vec2(textureSize(d,0))*2.; vec3 a=at(u+vec2(e.x,0.))-c, a2=c-at(u-vec2(e.x,0.)), b=at(u+vec2(0.,e.y))-c, b2=c-at(u-vec2(0.,e.y)); if(abs(a2.z)<abs(a.z)) a=a2; if(abs(b2.z)<abs(b.z)) b=b2; vec3 n=normalize(cross(a,b));
        float spin=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))*6.283, s=0.; const int N=${small ? 7 : 14};
        for(int i=0;i<N;i++){ float k=(float(i)+.5)/float(N), an=spin+float(i)*2.4, R=mix(.06,.75,k*k); vec3 q=c+n*.02; vec4 h=P*vec4(q+vec3(cos(an),sin(an),0.)*R,1.); vec3 o=at(h.xy/h.w*.5+.5)-q; float l=length(o); s+=max(0.,dot(n,o)/(l+.001)-.12)*smoothstep(1.1,.15,l); }
        gl_FragColor=vec4(vec3(clamp(1.-s*2.5/float(N),0.,1.)),1.); }`);
  const lay = pass({ a: { value: s1.texture } }, "uniform sampler2D a; void main(){ float v=texture2D(a,u).r; gl_FragColor=vec4(vec3(mix(.22,1.,v*v)),1.); }"); lay.transparent = true; lay.blending = T.CustomBlending; lay.blendSrc = T.ZeroFactor; lay.blendDst = T.SrcColorFactor;
  const run = (m, to) => { card.material = m; gl.setRenderTarget(to); gl.render(lens, flat); };
  const shrink = (from, to, k) => { bright.uniforms.a.value = from.texture; bright.uniforms.s.value.set(1 / from.width, 1 / from.height); bright.uniforms.k.value = k; run(bright, to); };
  const soften = (x, y) => { blur.uniforms.a.value = x.texture; blur.uniforms.s.value.set(1 / x.width, 0); run(blur, y); blur.uniforms.a.value = y.texture; blur.uniforms.s.value.set(0, 1 / x.height); run(blur, x); };

  // ---- The walk ----
  let W = 1, H = 1, tall = false, start = 11, q = null, last = 0, dpr = 1, slow = 0, frames = 0, sx = 0, sy = 0, mx = 0, my = 0, startled = -99, wasNear = false, wasZ = 99;
  const look = new T.Vector3(), under = new T.PerspectiveCamera(), fwd = new T.Vector3(), clipAt = new T.Plane(), clip4 = new T.Vector4(), q4 = new T.Vector4();
  under.layers.set(0); under.layers.enable(1);
  // Draw the cave as the water sees it: from below the surface, looking up, with everything under the surface cut away.
  const drawMirror = (ox, oy) => {
    cam.updateMatrixWorld(); under.position.set(cam.position.x, -cam.position.y, cam.position.z);
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); fwd.y *= -1; under.up.set(0, 1, 0).applyQuaternion(cam.quaternion); under.up.y *= -1;
    under.lookAt(fwd.add(under.position)); under.fov = cam.fov; under.aspect = cam.aspect; under.near = cam.near; under.far = cam.far; under.setViewOffset(W, H, ox * W, -oy * H, W, H);
    under.updateMatrixWorld(); clipAt.normal.set(0, 1, 0); clipAt.constant = .02; clipAt.applyMatrix4(under.matrixWorldInverse);
    const e = under.projectionMatrix.elements, n = clipAt.normal; clip4.set(n.x, n.y, n.z, clipAt.constant);
    q4.set((Math.sign(n.x) + e[8]) / e[0], (Math.sign(n.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip4.multiplyScalar(2 / clip4.dot(q4)); e[2] = clip4.x; e[6] = clip4.y; e[10] = clip4.z + 1; e[14] = clip4.w;
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert();
    inMirror.value = 1; gl.setRenderTarget(flipped); gl.render(scene, under); inMirror.value = 0;
  };
  const sizeAll = () => {
    gl.setPixelRatio(dpr); gl.setSize(W, H, false); const w = Math.round(W * dpr), h = Math.round(H * dpr); full.setSize(w, h); res.value.set(w, h); [seen, s1, s2].forEach((r) => r.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1))); { const k = small ? .4 : .6; flipped.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
    [b1, b2].forEach((r) => r.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2))); [c1, c2].forEach((r) => r.setSize(Math.max(1, w >> 4), Math.max(1, h >> 4))); px.value = h * .03;
  };
  const eyeAt = (z) => { let s = 0; for (let k = -2; k <= 2; k++) { const zz = z + k * .5; s += ground(zz < 0 ? bend(-zz) : 0, zz); } return Math.max(.05, s / 5); };
  const place = (mesh, i, s) => { dummy.scale.setScalar(s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); };
  const api = {
    lost: false,
    resize(w, h, stacked) {
      W = w; H = h; tall = stacked; if (frames < 1) dpr = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5);
      cam.aspect = W / H; const f = tall ? Math.max(W * 1.2, H * .62) : Math.min(H, W * .62);
      cam.fov = 2 * Math.atan(H / 2 / f) * 180 / Math.PI; start = tall ? 13 : 11; sizeAll();
    },
    point(x, y) { mx = x; my = y; },
    render(p, t, ease) {
      const dt = Math.min(.1, (t - last) / 1000) || 0; last = t; const s = t / 1000; time.value = s % 4000;
      q = q === null ? p : q + (p - q) * (1 - Math.exp(-dt * 7)); // soften wheel steps
      sx += (mx - sx) * (1 - Math.exp(-dt * 3)); sy += (my - sy) * (1 - Math.exp(-dt * 3));
      const near = tall ? 3.9 : 3.2, go = clamp(q / .82), d = near + (start - lampZ - near) * Math.pow(1 - go, 1.1);
      const here = smooth((q - .72) / .13), turn = smooth((q - .76) / .2) * .95 + here * Math.sin(s * .25) * .05;
      const z = lampZ + Math.cos(turn) * d, dep = -z, c = dep > 0 ? bend(Math.min(dep, LAMP_D)) : 0;
      const step = d * 2.6, walkY = eyeAt(z) + 1.6 + Math.sin(step * 2) * .022 * (1 - here) + Math.sin(s * .9) * .008;
      cam.position.set(mix(c + Math.sin(step) * .03, lampX + Math.sin(turn) * d, here) + sx * .2, mix(walkY, 2.05, here) - sy * .12, z);
      const az = z - 4.5, ac = az < 0 ? bend(Math.min(-az, LAMP_D)) : 0;
      look.set(mix(ac, lampX, Math.max(here, smooth((dep - 33) / 6))) + sx * .25, mix(1.75 + .75 * smooth((z - 1) / 8), LY + 1.12, here) - sy * .1, mix(az, lampZ, here)); cam.lookAt(look);
      cam.rotateZ(Math.sin(step) * .004 * (1 - here));
      const ox = tall ? 0 : .205 * (1 - ease), oy = tall ? .2 * (1 - ease) : .03 * (1 - ease); cam.setViewOffset(W, H, -ox * W, -oy * H, W, H);

      // Eyes adjust: bright mist outside, deep dark within, gold at the lamp
      const dark = smooth((dep + 4) / 18), gold = smooth((dep - 20) / 22);
      air.copy(airOut).lerp(airIn, dark).lerp(airLamp, gold); scene.fog.color.copy(air); scene.fog.density = mix(mix(.03, .055, dark), .022, gold);
      gl.toneMappingExposure = mix(mix(1.15, 1.6, dark), 1.15, gold); 
      const fl = .5 * Math.sin(s * 7.7) + .3 * Math.sin(s * 17.3) + .2 * Math.sin(s * 29);
      lampLight.intensity = 50 * (1 + .06 * fl); own.position.set(cam.position.x + .45, cam.position.y - .25, z - .35); own.intensity = 1.5;
      torches.forEach((o, i) => { // every torch burns from the first step to the last; only its flame moves the light
        const l = pool[i], g = Math.sin(s * 11 + o.i * 2) * .5 + Math.sin(s * 23.7 + o.i * 5) * .3 + Math.sin(s * 5.3 + o.i) * .4;
        l.position.set(o.fx + o.nx * .75 + g * .03, o.fy + .35 + g * .03, o.fz + o.nz * .75); l.intensity = 8 * (1 + .1 * g);
      });

      // Bats: some circle the cavern; the rest burst past the visitor near the first bend
      const zone = dep > 9 && dep < 17; if (zone && !wasNear) startled = s; wasNear = zone;
      fly.forEach((b, i) => {
        if (b.home) { const a = b.a + s * b.v; dummy.position.set(lampX + Math.sin(a) * b.r, b.h + Math.sin(s * 1.3 + b.a) * .4, lampZ + Math.cos(a) * b.r * .8); dummy.rotation.set(0, a + (b.v > 0 ? -1 : 1) * Math.PI / 2, b.v > 0 ? .35 : -.35, "YXZ"); }
        else {
          const k = (s - startled - b.o) / 2.4, bd = dep + 13 - k * 21;
          if (k < 0 || k > 1) dummy.position.set(0, -9, 0);
          else { dummy.position.set((bd > 0 ? bend(bd) : 0) + b.x * (1 + k * .4) + Math.sin(s * 5 + b.a) * .22, 2.25 + b.y + Math.sin(s * 7 + b.a * 2) * .16 + k * .4, -bd); dummy.rotation.set(.65 + .15 * Math.sin(s * 3 + b.a), Math.PI + Math.sin(s * 4 + b.a) * .45, Math.sin(s * 5 + b.a) * .4, "YXZ"); }
        }
        place(bats, i, b.home ? 1 : .8);
      }); bats.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 6; i++) { // moths at the flame
        const a = s * (1.1 + i * .17) * (i % 2 ? 1 : -1) + i * 1.9, r = .62 + .22 * Math.sin(s * 1.7 + i * 3);
        dummy.position.set(lampX + Math.sin(a) * r, LY + 1.65 + .28 * Math.sin(s * 2.1 + i * 2), lampZ + Math.cos(a) * r); dummy.rotation.set(.3, a + (i % 2 ? -1.57 : 1.57), 0, "YXZ"); place(moths, i, .1);
      } moths.instanceMatrix.needsUpdate = true;
      frogs.forEach((f) => { const u = f.userData, k = (s + u.p) % 8; f.position.y = u.y + (k < .45 ? Math.sin(k / .45 * Math.PI) * .13 : 0); const b = Math.sin(s * 6 + u.p); f.scale.set(1.15 + .02 * b, 1.15 + .035 * b, 1.15); });
      spiders.forEach((o) => { const L = 1 + .45 * Math.sin(s * .35 + o.p) + .05 * Math.sin(s * 2 + o.p); o.line.scale.y = L; o.m.position.y = o.y - L; o.m.rotation.z = Math.sin(s * .5 + o.p) * .8; });

      // The water needs to know where the fires are
      pool.forEach((l, i) => { lampPos.value[i].copy(l.position); lampCol.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * .1); });
      lampPos.value[13].copy(lampLight.position); lampCol.value[13].set(1, .62, .3).multiplyScalar(lampLight.intensity * .035);
      cracks.forEach((l, i) => { lampPos.value[14 + i].copy(l.position); lampCol.value[14 + i].set(.62, .9, 1.1).multiplyScalar(l.intensity * .13); });
      // Walking through the fall soaks the view; it dries over the next few steps
      const under2 = Math.exp(-Math.pow((z - 2.3) / .75, 2)) * smooth(Math.abs(z - wasZ) / Math.max(dt, .004) / .5); wasZ = z; soaked.value = Math.max(under2, soaked.value * Math.exp(-dt / 3.2)); shape.value = W / H;

      const tri = () => { triangles += gl.info.render.triangles; calls += gl.info.render.calls; }; let triangles = 0, calls = 0;
      drawMirror(ox, oy); tri();
      cam.layers.set(0); gl.setRenderTarget(full); gl.render(scene, cam); tri(); // solid things
      shade.uniforms.P.value.copy(cam.projectionMatrix); shade.uniforms.Q.value.copy(cam.projectionMatrixInverse); run(shade, s1); soften(s1, s2); gl.autoClear = false; run(lay, full); gl.autoClear = true;
      shrink(full, seen, 0); // what the water bends
      cam.layers.set(1); cam.layers.enable(2); scene.background = null; gl.autoClear = false; gl.setRenderTarget(full); gl.render(scene, cam); tri(); scene.background = air; gl.autoClear = true; // falls, water, spray, fire
      api.stats = { triangles, calls, dpr }; api.now = { z, step, soaked: soaked.value, here };
      shrink(full, b1, 1); soften(b1, b2); shrink(b1, c1, 0); soften(c1, c2); soften(c1, c2); run(finish, null);

      // Keep it smooth: lower the sharpness if this device cannot keep up.
      if (dt > 0 && dt < .1 && ++frames > 30) { slow += ((dt > .024 ? 1 : 0) - slow) * .04; if (slow > .6 && dpr > .6) { dpr = Math.max(.6, dpr * .8); slow = 0; sizeAll(); } }
    },
    stop() { gl.dispose(); },
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); api.lost = true; });
  return api;
};
