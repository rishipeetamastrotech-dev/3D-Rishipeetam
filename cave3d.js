// Rishipeetam: the cave (guha). Needs vendor/three.min.js (window.THREE) and cave-textures.js (window.CAVE_TEX) and fire.js (window.FIRE).
// The visitor passes under a waterfall, walks a natural cave, and reaches the Siddha in a cavern.
// main.js loads this after the page is showing. If anything fails, the drawn corridor stays.
window.makeCave = async (canvas, small, built = () => {}, { q: level = small ? 1 : 0, strained = () => {} } = {}) => { // built(k): how far the building has come, 0 to 1, for the loading line (main.js, loader.js)
  // small: the lighter build (phones, and computers with a weaker graphics chip); q (level): main.js's choice, 0 everything, 1 the lighter build, 2 lighter still; strained(): this device could not keep up even at the least sharpness
  const lite = level >= 2, FLOOR = lite ? .5 : .6; // the least sharpness: a lighter build may go further down
  const T = THREE;
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = lite ? T.PCFShadowMap : T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  // Many fires burn at once: light out of reach is skipped, and one loop serves them all so the shaders stay quick to prepare
  T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace(/#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS[\s\S]*?#pragma unroll_loop_end/, `
#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 1
float lit0 = 1., lit1 = 1.; if ( receiveShadow ) { lit0 = getPointShadow( pointShadowMap[ 0 ], pointLightShadows[ 0 ].shadowMapSize, pointLightShadows[ 0 ].shadowBias, pointLightShadows[ 0 ].shadowRadius, vPointShadowCoord[ 0 ], pointLightShadows[ 0 ].shadowCameraNear, pointLightShadows[ 0 ].shadowCameraFar ); lit1 = getPointShadow( pointShadowMap[ 1 ], pointLightShadows[ 1 ].shadowMapSize, pointLightShadows[ 1 ].shadowBias, pointLightShadows[ 1 ].shadowRadius, vPointShadowCoord[ 1 ], pointLightShadows[ 1 ].shadowCameraNear, pointLightShadows[ 1 ].shadowCameraFar ); }
#endif
for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) { pointLight = pointLights[ i ]; vec3 gap = pointLight.position - geometryPosition; if ( dot( gap, gap ) > pointLight.distance * pointLight.distance ) continue;
// Round 37: the lamp before the Siddha is the one light that reaches far, and it throws no shadow, so it shone through two bends of rock onto the wet stones past the second inner fall:
// a cold patch of light that came as the walker turned there and was gone a step later. Now it fades out 12 to 16 m before him, about where the seventh rishi sits
float turns = pointLight.distance > 12. ? smoothstep( -16., -12., dot( viewMatrix[ 2 ].xyz, gap ) ) : 1.; if ( turns <= 0. ) continue;
getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= turns;
#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 1
if ( i < 2 ) directLight.color *= i == 0 ? lit0 : lit1;
#endif
#ifdef CARVE
directLight.color *= torchShade( pointLight.position );
#else
if ( pointLight.distance < 6. ) directLight.color *= .4; // the light that shows a rishi's face belongs to the rishi
#endif
RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }`);
  // Daylight dies a few steps in. Past that only fire is left, and it does not reach the roof
  if (!T.ShaderChunk.lights_fragment_end.includes("float roof")) T.ShaderChunk.lights_fragment_end += `\n{ vec3 at=-vViewPosition-viewMatrix[3].xyz; float wz=dot(viewMatrix[2].xyz,at), wy=dot(viewMatrix[1].xyz,at), day=smoothstep(-9.,1.5,wz);
    reflectedLight.indirectDiffuse*=mix(vec3(.019,.031,.034),vec3(1.),day*day); float roof=mix(.035+.965*smoothstep(4.5,2.5,wy),1.,day); reflectedLight.directDiffuse*=roof; reflectedLight.directSpecular*=roof; }`;
  // Whatever is solid leaves its distance in the picture, so that drops of water know what stands before them
  if (!T.ShaderChunk.opaque_fragment.includes("gl_FragCoord.w")) T.ShaderChunk.opaque_fragment += "\n#ifdef OPAQUE\ngl_FragColor.a=1.+1./gl_FragCoord.w;\n#endif";
  gl.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .08, 90);
  const time = { value: 0 }, fallT = { value: 0 }, calmT = { value: 0 }, dripT = { value: 0 };
  // The pace of the water, as a share of real speed: smaller is slower. At .06 the tallest fall takes some sixteen seconds to come down
  const SIGHT = 38; // metres: how far ahead anything is drawn. Beyond this the dark has already hidden it, so nothing ever appears suddenly
  let torrent = null; // the great fall at the mouth
  const PACE = { falls: .85, stream: .6, drips: 1 };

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

  // ---- The shape of the cave. Depth d = metres in from the mouth. ----
  const IN = 6, PASS = 5, DX = 2, FRESH = 157; // IN: metres of bare passage between the mouth and the first rishi (from PASS metres in). Beyond it all lies as it did, IN metres deeper and DX to the side. FRESH: where in the noise the passage finds rock of its own
  const END = 94 + IN, LAMP_D = 82 + IN, CY = 1.25, BENDS = 7, apex = (k) => 9 + IN + 10 * k, outer = (k) => k % 2 ? -1 : 1; // seven bends, ten metres apart; at the outside of each a rishi sits
  const keys = [[0, 4.3, 4.1], [2, 3.6, 3.7], [PASS, 2.9, 3.2], [PASS + IN, 2.9, 3.2], ...Array.from({ length: BENDS }, (_, k) => [[apex(k), 3.35, 3.3 + (k % 3) * .25], [apex(k) + 5, [2.75, 3.3, 2.7, 3.1, 3.3, 2.7, 2.9][k], [2.9, 3.6, 2.8, 3.1, 4, 2.8, 3.1][k]]]).flat(), [LAMP_D - 6.5, 2.4, 3.2], [LAMP_D - 4.5, 3.1, 3.4], [LAMP_D - .5, 7.6, 7], [LAMP_D + 5, 7.4, 6.6], [LAMP_D + 10, 4, 4], [END, 0, 0]];
  const size = (d) => { let i = 0; while (i < keys.length - 2 && d > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = smooth((d - a[0]) / (b[0] - a[0])); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  // Past the last rishi the way turns hard to the left round a shoulder of rock, so that the Siddha's cavern opens only round that corner. TURN: where the turn begins and ends, and from where to where it crosses
  const weave = (d) => 2.55 * Math.sin((d - 4) * Math.PI / 10) * smooth((d - .5) / 7) * (1 - smooth((d - 68.5) / 7.5)), TURN = [69.6, 75.4, 2.62, -5];
  const bend0 = (d) => d <= 69 ? weave(d) : mix(weave(d), mix(TURN[2], TURN[3], smooth((d - TURN[0]) / (TURN[1] - TURN[0]))), smooth((d - 69) / 1.5)); // the way as it ran before the passage
  const S0 = (bend0(PASS + .001) - bend0(PASS - .001)) / .002, bend = (d) => { if (d <= PASS) return bend0(d); if (d >= PASS + IN) return bend0(d - IN) + DX; const t = (d - PASS) / IN; return bend0(PASS) + DX * t * t * (3 - 2 * t) + S0 * IN * t * (t - 1) * (2 * t - 1); }; // through the passage the way runs on as it set out, and comes round without a kink to where the bends begin
  const deeper = (d) => d > PASS ? d + IN : d, asBefore = (d, f) => d <= PASS ? f(d) : d >= PASS + IN ? f(d - IN) : mix(f(d), f(d - IN), smooth((d - PASS) / IN)); // deeper: where a place of the cave as it was lies now. asBefore: whatever changes with depth changes as it did before the passage
  const lengthen = (list, step, s = 1) => { const m = Math.round(IN / step), out = []; list.forEach((e, i) => { const d = e * s; if (d > PASS && !(list[i - 1] * s > PASS)) for (let j = 0; j < m; j++) out.push((d + j * IN / m) * s); out.push(deeper(d) * s); }); return out; }; // rows of a mesh where they lay, with the passage's own between (s = -1: a list of z, not of depths)
  const alcove = (d, side) => { let n = 0; for (let k = 0; k < BENDS; k++) if (outer(k) === side) n = Math.max(n, smooth((3 - Math.abs(d - apex(k))) / 1.5)); return n; };
  // Where the seven are carved: flat faces of the wall itself, each turned towards whoever is coming
  const SC = 1.2, seats7 = Array.from({ length: BENDS }, (_, k) => { const d = apex(k), side = outer(k), x = bend(d) + side * (size(d)[0] + .6), z = -d, ex = bend(d - 2.9) + side * .5, ez = -(d - 2.9), ry = Math.atan2(ex - x, ez - z); return { k, d, side, x, z, ry, cx: Math.cos(ry), sx: Math.sin(ry) }; });
  // The grain of the rock: before the passage as it always was; in it, rock of its own from far off in the noise (FRESH); beyond it as it was, moved with the cave. Where two meet, over a third of the passage, they are blended
  const grainOf = (d, x, z, f) => {
    const at = (k) => k ? k > 1 ? f(x - DX, z + IN) : f(x, z + FRESH) : f(x, z); if (d <= PASS) return at(0); if (d >= PASS + IN) return at(2);
    const L = IN / 3, s = d - PASS, [p, q, w] = s < IN / 2 ? [0, 1, smooth(s / L)] : [1, 2, smooth((s - IN + L) / L)]; if (w <= 0) return at(p); if (w >= 1) return at(q);
    const a = at(p), b = at(q), n = Math.hypot(1 - w, w); return a.map((v, i) => (v * (1 - w) + b[i] * w) / n);
  };
  // u < 0 is the cliff outside (0 = mouth, -1 = far edge); u >= 0 is depth in metres.
  const wall = (u, a) => {
    let rx, ry, z, x0 = 0, amp = 1; const v = u > PASS ? Math.max(PASS, u - IN) : u; // v: where this rock lay before the passage
    if (u < 0) { const e = -u, r = Math.pow(9, e); rx = 4.3 * r; ry = 4.1 * r; z = 5.5 * Math.pow(e, 1.4); amp = 1 + e * 2.4; }
    else { [rx, ry] = size(u); z = -u; x0 = bend(u); if (u > LAMP_D - 9) amp = mix(1, 1.5, smooth((u - LAMP_D + 5) / 3)) * clamp((END - u) / 6); }
    const ca = Math.cos(a), sa = Math.sin(a), x = x0 + ca * rx, y = CY + sa * ry;
    const [big, mid, crack, layer, fine] = grainOf(u, x, z, (x, z) => [noise(x * .33, y * .33, z * .33) * 1.5, ridge(x * .85 + 9, y * .85, z * .85) * .42 - .2,
      Math.pow(Math.max(0, ridge(x * .55, y * .9 + 4, z * .55)), 6) * .5,
      Math.sin(y * 4.3 + noise(x * .5, y * .5, z * .5) * 5) * .07, noise(x * 2.9, y * 2.9, z * 2.9) * .17]);
    let k = Math.max((big - mid + layer + fine + crack) * amp, -.24 * Math.min(rx, ry));
    if (v > 5 && v < 74) { const side = ca > 0 ? 1 : -1, e = Math.round((v - 9) / 10); if (outer(e) === side) k = mix(k, Math.max(k, .35 + fine * 1.4 + layer * 1.5 + mid * .5), smooth((4.1 - Math.abs(u - apex(e) + .4)) / 1.1) * smooth((Math.abs(ca) - .12) / .3)); // no overhang comes between the visitor and the carving
      const n = alcove(u, side) * smooth((.95 - Math.abs(Math.atan2(sa, Math.abs(ca)) - .12)) / .7); k = mix(k, 1.05 + fine + layer - crack * .4, n); }
    { const out = ca > .2 && v > 72.9 && v < 78, inn = ca < -.2 && v > 68.6 && v < 72.4; if (out || inn) { const w = out ? smooth((v - 72.9) / 1.1) * smooth((78 - v) / 1.1) * smooth((ca - .2) / .4) : smooth((v - 68.6) / 1.1) * smooth((72.4 - v) / 1.1) * smooth((-ca - .2) / .4); k = mix(k, (k > .1 ? .1 + (k - .1) * .15 : k) - (out ? .35 : .5), w); } } // both sides of the last turn are whole rock, the shoulder within it fuller: no line from anywhere before it reaches the Siddha
    let X = x + ca * k, Z = z - (u < 0 ? k * .7 : 0); const Y = y + sa * k, o = seats7[Math.round((v - 9) / 10)];
    if (o && v > 5 && (ca > 0) === (o.side > 0)) {
      const dx = X - o.x, dz = Z - o.z, lx = Math.abs(dx * o.cx - dz * o.sx), lz = dx * o.sx + dz * o.cx, jag = noise((X - DX) * .9 + 3, Y * 1.15, (Z + IN) * .9) * .5 + noise((X - DX) * 2.3, Y * 2.7, (Z + IN) * 2.3) * .16, rim = Math.max(smooth((lx - 1.08 + jag * .5) / .4), smooth((Y - 2.95 + jag * .5) / .5));
      const t = (mix(-.5, -.02, rim) + fine * .9 + layer * .8 - lz) * smooth((2.35 - lx + jag * 1.1 + .6 * smooth((lz - .3) / .5)) / .75) * smooth((4.7 - Y) / .8) * smooth((2.9 - lz) / .8); X += o.sx * t; Z += o.cx * t;
    }
    return { x: X, y: Y, z: Z, ao: clamp(1 - (crack * 1.5 + Math.max(0, fine) * 2.2 + Math.max(0, -mid) * 1.2)) };
  };
  const lampsOf = (o) => [[-o.side * 1.42, 2.3, 1.12], [o.side * .95, 2.25, 1.95]].map(([a, y, b]) => [o.x + o.cx * a + o.sx * b, o.y0 + y, o.z - o.sx * a + o.cx * b]);
  const FALLS = [[24 + IN, 2.35, .35], [54 + IN, .75, -.45]].map(([d, a, o]) => { const w = wall(d, a); return { x: w.x + o, y: w.y, z: w.z }; });
  // Behind the place where the visitor begins to scroll, the stream turns aside and runs off through the woods: [how far to the left it has gone, how much narrower its bed is measured straight across]
  const brook = (z) => { const u = Math.max(0, z - 11.5), m = Math.min(1.14, .38 * u); return [u < 3 ? .19 * u * u : 1.71 + 1.14 * (u - 3), 1 / Math.sqrt(1 + m * m)]; };
  const ground = (x, z) => {
    const d = -z, c = d > 0 ? bend(d) : 0, off = x - c, [aside, slant] = brook(z), bed = (off + 1.3 + aside) * slant, stream = Math.exp(-Math.pow(bed / 1.02, 2)) * (d > LAMP_D - 9 ? .4 : 1) * smooth((28 - z) / 3);
    const pool = Math.exp(-Math.pow((z - 1.8) / 2.1, 2) - Math.pow(x / 5, 2)) * .5;
    const tarn = Math.exp(-(Math.pow((x - bend(LAMP_D) + 3.6) / 2, 2) + Math.pow((z + LAMP_D + .5) / 3, 2))) * .7;
    return .14 + grainOf(d, x, z, (x, z) => [noise(x * .6, 3, z * .6) * .2 + noise(x * 1.9, 8, z * 1.9) * .1 + noise(x * 5, 1, z * 5) * .03])[0] + Math.min(1.6, off * off * .018) * (z > 11.5 ? 1 - Math.exp(-Math.pow(bed / 2.7, 2)) * smooth((z - 11.5) / 3) * smooth((30 - z) / 5) : 1) - stream * .46 - pool - tarn - FALLS.reduce((k, f) => k + Math.exp(-(Math.pow(x - f.x, 2) + Math.pow(z - f.z, 2)) / .8) * .45, 0);
  };

  // ---- Real rock on every surface: photographs projected from three sides, so nothing stretches ----
  const landings = [0, 1, 2].map(() => new T.Vector2(0, -999)); // where the inner falls come down
  const load = (src, colour) => new Promise((ok, no) => {
    const i = new Image(); i.onerror = no;
    i.onload = () => { const t = new T.Texture(i); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = small ? 2 : 8; if (colour) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; ok(t); };
    i.src = src;
  });
  const fire = await load(FIRE); fire.wrapS = fire.wrapT = T.ClampToEdgeWrapping; fire.anisotropy = 1; fire.needsUpdate = true;
  const [wc, wn, fc, fn] = await Promise.all([load(CAVE_TEX.wall_c, 1), load(CAVE_TEX.wall_n), load(CAVE_TEX.floor_c, 1), load(CAVE_TEX.floor_n)]);
  // The forest kit: photographed plants, mossy rocks, bark, leaves and forest floor (Poly Haven, CC0). Without it the page opens at the falls
  const KIT = window.FOREST_KIT, kitTex = {}, kitGeo = {}, FOREST = !!(KIT && window.makeForest);
  if (FOREST) {
    await Promise.all(Object.entries(KIT.pics).map(([k, src]) => load(src, k.endsWith(".col")).then((t) => { if (KIT.models[k.split(".")[0]]) { t.flipY = false; t.needsUpdate = true; } kitTex[k] = t; }, () => {})));
    for (const [name, m] of Object.entries(KIT.models)) kitGeo[name] = m.shapes.map((o) => { // positions packed in 16 bits within their box, normals in 8, then texture places and corners
      const b = Uint8Array.from(atob(o.data), (c) => c.charCodeAt(0)).buffer, n = o.n, uo = n * 9 + (4 - n * 9 % 4) % 4, q = new Int16Array(b, 0, n * 3), r = new Int8Array(b, n * 6, n * 3), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i++) { pos[i] = o.lo[i % 3] + (q[i] + 32768) / 65535 * o.span[i % 3]; nor[i] = r[i] / 127; }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(b, uo, n * 2), 2));
      g.setIndex(new T.BufferAttribute(o.big ? new Uint32Array(b, uo + n * 8, o.t) : new Uint16Array(b, uo + n * 8, o.t), 1)); return g;
    });
  }
  // Cheap moving noise, shared by water, mist and fire
  const N2 = "float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}";
  // The Siddha's own light, from three places along his body (xyz, and its strength in w): on every stone that can see him, and in the air round him, where it drifts like thin smoke. A fourth, at the mouth of his cavern, is that light spilling out round the last turn onto the walls and floor that face it, so that something bright is felt ahead before he can be seen; the air of the turn stays dark
  const soul = { value: [0, 1, 2, 3].map(() => new T.Vector4(0, -99, 0, 0)) }, SOUL = `uniform vec4 soul[4];
    vec3 soulOn(vec3 p,vec3 n){ float s=0.; if(soul[1].w<=0.||p.z>${(-66 - IN).toFixed(1)}) return vec3(0.); float inr=smoothstep(${(72.5 + IN).toFixed(1)},${(75.5 + IN).toFixed(1)},-p.z); for(int i=0;i<3;i++){ vec3 d=soul[i].xyz-p; float l2=dot(d,d); s+=soul[i].w*clamp(dot(n,d)*inversesqrt(l2)*.7+.3,0.,1.)/(.8+.5*l2)*smoothstep(170.,60.,l2); } s*=inr;
      vec3 e=soul[3].xyz-p; float m2=dot(e,e); s+=soul[3].w*max(dot(n,e),0.)*inversesqrt(m2)/(1.+.1*m2)*smoothstep(100.,16.,m2)*(1.-inr); return vec3(.9,.95,1.)*s/(1.+.25*s); }
    vec3 soulAir(vec3 p,float T){ vec3 o=cameraPosition, v=p-o; float L=length(v), a=0., b=L, g=0.; if(soul[1].w<=0.) return vec3(0.); v/=L; if(abs(v.z)>1e-5){ float tz=(${(-73 - IN).toFixed(1)}-o.z)/v.z; if(v.z<0.) a=max(a,tz); else b=min(b,tz); } else if(o.z>${(-73 - IN).toFixed(1)}) b=-1.;
      if(b>a) for(int i=0;i<3;i++){ vec3 q=soul[i].xyz-o; float t0=dot(q,v), d=sqrt(max(dot(q,q)-t0*t0,0.)+.1); vec3 c=o+v*clamp(t0,a,b); float w=.5+vn(c.xy*1.7+vec2(c.z*.6,-T*.11))*.8+vn(c.xy*4.1-vec2(c.z,T*.23))*.25; g+=soul[i].w*(atan((b-t0)/d)-atan((a-t0)/d))/d*exp(-d*.6)*w; } return vec3(.86,.91,1.)*(g>0.?min(g,4e3):0.); }`;
  const crags = { value: null };
  const rock = ({ c = wc, n = wn, scale = .42, tint = 0xffffff, moss = 0, wet = .5, bump = 1.25, ao = false, run = null, calm = 0, carve = null, algae = 1, own = .45, broken = 1, soil = 0, ...rest }) => { // own: how much of the photograph's own colour daylight leaves
    const m = new T.MeshStandardMaterial({ color: tint, roughness: .9, metalness: 0, ...rest });
    if (ao) m.defines = { ...m.defines, HAS_AO: 1 };
    if (!small) m.defines = { ...m.defines, RICH: 1 };
    if (calm) m.defines = { ...m.defines, CALM: calm.toFixed(2) };
    if (run) m.defines = { ...m.defines, RUN: 1 };
    if (carve) m.defines = { ...m.defines, CARVE: 1 };
    if (soil) m.defines = { ...m.defines, SOIL: 1 };
    if (soil && kitTex["ground.col"]) m.defines = { ...m.defines, SOILPH: 1 };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { ...run, ...carve, soul, tt: fallT, tC: { value: c }, tN: { value: n }, sc: { value: scale }, moss: { value: moss }, wet: { value: wet }, bmp: { value: bump }, alg: { value: algae }, own: { value: own }, fl: { value: landings }, tQ: crags, brk: { value: broken }, tG: { value: kitTex["ground.col"] || null }, tGN: { value: kitTex["ground.nor"] || null } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW,vL; varying float vAo;\n#ifdef HAS_AO\nattribute float ao;\n#endif\n#ifdef CARVE\nvarying vec2 vC;\n#endif")
        .replace("#include <project_vertex>", `#include <project_vertex>
          vec4 w4=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          w4=instanceMatrix*w4;
          #endif
          vW=(modelMatrix*w4).xyz; vL=transformed;
          #ifdef CARVE
          vC=uv;
          #endif
          #ifdef HAS_AO
          vAo=ao;
          #else
          vAo=1.;
          #endif`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
          uniform sampler2D tC,tN,tQ,tG,tGN; uniform float sc,moss,wet,bmp,tt,alg,own,brk; uniform vec2 fl[3]; ${N2} ${SOUL}
          varying vec3 vL;
          #ifdef CARVE
          uniform sampler2D cv; uniform float cry; uniform vec3 ta,tb; varying vec2 vC; vec2 ks; float figure,gilt;
          float cut(vec2 u,float a,float b){ return texture2D(cv,(clamp(u,.0015,.9985)+vec2(a,b))*vec2(.5,.33333)).r; }
          float torchShade(vec3 p){ vec3 a=(viewMatrix*vec4(ta,1.)).xyz-p, b=(viewMatrix*vec4(tb,1.)).xyz-p; return dot(a,a)<.25?ks.x:dot(b,b)<.25?ks.y:1.; }
          #endif
          #ifdef RUN
          ${AIR}
          float rg(vec2 p){ return 1.-abs(vn(p)*2.-1.); }
          #endif
          varying vec3 vW; varying float vAo;
          vec3 triC(vec3 p,vec3 w){ return texture2D(tC,p.zy).rgb*w.x+texture2D(tC,p.xz).rgb*w.y+texture2D(tC,p.xy).rgb*w.z; }`)
        .replace("#include <map_fragment>", `
          vec3 gN=inverseTransformDirection(normalize(vNormal)*(gl_FrontFacing?1.:-1.),viewMatrix);
          #ifdef CARVE
          vec4 cm=vec4(cut(vC,0.,2.),cut(vC,1.,2.),cut(vC,0.,1.),cut(vC,1.,1.)); vec2 cs=cm.xy*2.-1.; figure=smoothstep(.1,.32,cm.w); gilt=smoothstep(.7,.95,cm.w); vec3 gf=cross(dFdx(vL),dFdy(vL)); float deep=smoothstep(.36,.12,abs(gf.z)/(length(gf)+1e-9)); gilt*=1.-.85*deep; cm.z*=1.-.6*deep; ks=mix(vec2(1.),vec2(cut(vC,0.,0.),cut(vC,1.,0.)),smoothstep(0.,.12,min(min(vC.x,1.-vC.x),1.-vC.y))); vec3 cl=vec3(cs,sqrt(max(.01,1.-dot(cs,cs)))); gN=normalize(vec3(cos(cry),0.,-sin(cry))*cl.x+vec3(0.,cl.y,0.)+vec3(sin(cry),0.,cos(cry))*cl.z);
          #endif
          vec3 tn=gN;
          #ifdef HAS_AO
          { vec3 f=normalize(cross(dFdx(vW),dFdy(vW))); f*=sign(dot(f,gN)+1e-4); tn=normalize(mix(gN,f,smoothstep(.04,.2,1.-dot(f,gN)))); } // where the rock turns sharply, the picture is laid on the face as it really stands
          #endif
          vec3 tw=pow(abs(tn),vec3(5.)); tw/=tw.x+tw.y+tw.z;
          // blocks, faults and chipped faces, in two sizes
          float cave=1.-smoothstep(-6.,2.,vW.z), nook=1., crest=.5; { vec3 q=vW*.235; vec4 a=texture2D(tQ,q.zy)*2.-1., b=texture2D(tQ,q.xz+.3)*2.-1., d=texture2D(tQ,q.xy+.6)*2.-1.;
            #ifdef RICH
            vec3 q2=vW*.83+.17; vec4 a2=texture2D(tQ,q2.zy)*2.-1., b2=texture2D(tQ,q2.xz)*2.-1., d2=texture2D(tQ,q2.xy)*2.-1.; a+=a2*.5; b+=b2*.5; d+=d2*.5;
            #endif
            float amt=brk*cave;
            #ifdef CARVE
            amt=0.;
            #endif
            vec3 G=vec3(0.,a.y,a.x)*tw.x+vec3(b.x,0.,b.y)*tw.y+vec3(d.xy,0.)*tw.z; G-=gN*dot(G,gN); gN=normalize(gN-G*1.15*amt); vec2 hs=a.zw*tw.x+b.zw*tw.y+d.zw*tw.z; crest=.5+.5*hs.x*amt; nook=1.-amt*smoothstep(.45,-.75,hs.y)*.8; }
          vec3 tp=vW*sc, rc=triC(tp,tw);
          #ifdef RICH
          float broad=dot(triC(tp*.19+.37,tw),vec3(.333));
          #else
          float broad=dot(texture2D(tC,(vW.xz+vW.yx)*sc*.17).rgb,vec3(.333));
          #endif
          rc*=(.55+broad*2.6)*mix(1.,.55+.9*crest,cave)*nook;
          rc=mix(vec3(dot(rc,vec3(.3,.55,.15))),rc,.42);
          #ifdef RICH
          { float f1=dot(triC(tp*3.9+.2,tw),vec3(.333)), f2=length(vViewPosition)<6.?dot(triC(tp*13.1+.7,tw),vec3(.333)):.227; rc*=(.5+2.2*f1)*mix(1.,.45+2.4*f2,smoothstep(6.,1.5,length(vViewPosition))*.8); }
          #endif
          #ifdef CALM
          rc=mix(rc,vec3(.175,.163,.15)*(.82+rc.g*1.1),CALM);
          #endif
          float day=smoothstep(-9.,1.5,vW.z), lum=dot(rc,vec3(.3,.55,.15)), slime=0.;
          { float earth=smoothstep(.36,.66,vn(vW.xz*.31+vW.y*.23+5.)*.6+vn(vW.zy*.83+vW.x*.4)*.3+(broad-.2)*.9); // black stone, navy in one bed and dark brown in the next
            vec3 slate=mix(mix(vec3(.007,.008,.012),vec3(.012,.008,.005),earth),mix(vec3(.11,.14,.212),vec3(.205,.142,.09),earth),smoothstep(.015,.6,lum)); rc=mix(slate,rc,day*own); }
          float damp=clamp(wet*(smoothstep(.75,.0,vW.y)*.8+smoothstep(.2,.09,broad)*.9+smoothstep(-5.,2.,vW.z)*.45),0.,1.);
          #ifdef SOIL
          float tr=sin(vW.z*.13+.4)*2.4*smoothstep(14.,23.,vW.z), onPath=smoothstep(1.6,.8,abs(vW.x-tr)); damp*=1.-smoothstep(9.,14.,vW.z)*(1.-onPath*.9); // the forest floor is dry earth, the path wet stone
          #endif
          float green=moss*smoothstep(-7.,0.,vW.z)*smoothstep(-.05,.6,gN.y+(broad-.2)*3.+rc.g*.6);
          rc=mix(rc,vec3(.035,.062,.014)+rc*vec3(.28,.5,.12),clamp(green,0.,.9));
          // algae: thick along the waterline and round the falls, running down the walls where they weep
          if(day<.98){ vec2 ap=vW.xz+vec2(vW.y*.7,-vW.y*.45); float a1=vn(ap*1.15), a2=vn(ap*4.3+3.), near=0.; for(int i=0;i<3;i++){ vec2 e=vW.xz-fl[i]; near=max(near,exp(-dot(e,e)*.13)); }
            float low=smoothstep(1.25,-.05,vW.y+(a1-.5)*1.1), ax=(vW.x+vW.z)*1.9, weep=smoothstep(.5,.78,vn(vec2(ax,vW.y*.16+2.))*.7+vn(vec2(ax*3.7,vW.y*.4))*.35)*smoothstep(.85,.3,abs(gN.y))*smoothstep(4.6,1.6,vW.y), top=smoothstep(.1,.75,gN.y)*smoothstep(2.6,.4,vW.y)*.55;
            float bed=smoothstep(.56,.74,vn(ap*.62+11.)*.72+a2*.2+near*.13+low*.05);
            slime=clamp((low*.6+weep*.75+near*.8+top*.5)*smoothstep(.3,.68,a1*.4+a2*.35+lum*.8),0.,1.)*bed*(1.-day)*alg;
            #ifdef CARVE
            slime*=.3*(1.-figure);
            #endif
            float tip=smoothstep(.06,.5,lum)*.65+a2*.45; rc=mix(rc,mix(vec3(.008,.017,.007),mix(vec3(.085,.135,.034),vec3(.04,.115,.045),smoothstep(.35,.75,a1)),tip*tip),slime*.88); }
          rc*=mix(1.,mix(.72,.5,day),damp);
          #ifdef SOIL
          float wood=smoothstep(9.,15.,vW.z)*(1.-onPath*.75);
          #ifdef SOILPH
          { vec2 gq=vW.xz*.45; vec3 gph=mix(texture2D(tG,gq).rgb,texture2D(tG,gq*.37+.31).rgb,smoothstep(.35,.65,vn(vW.xz*.21))); rc=mix(rc,gph*vec3(.62,.62,.5)*(.8+.4*broad),wood); } // forest floor: the photograph of fallen leaves
          #else
          rc=mix(rc,mix(vec3(.05,.036,.022),vec3(.13,.095,.055),vn(vW.xz*1.4)*.7+vn(vW.xz*5.)*.3)*(.8+.4*broad),wood*.9); // forest floor: dark earth under fallen leaves
          #endif
          #endif
          #ifdef CARVE
          // rock and rishi are one stone, with one colour. Only a breath of old gold is left where hands have rubbed him, a little more on beads and name
          vec2 wp=vC*vec2(2.9,3.1); float worn=smoothstep(.25,.7,vn(wp*34.)*.55+vn(wp*101.+4.)*.45), rub=clamp((cm.w-.36)*3.85,0.,1.)*(1.-gilt)*(.45+.55*worn)*(1.-deep);
          rc*=(.3+.7*cm.z)*mix(1.08,1.22,figure); rc=mix(rc,vec3(.36,.24,.09)*(.35+1.3*lum),rub*.34+gilt*(vC.y<.14?.8:.45)*(.5+.5*worn));
          #endif
          diffuseColor.rgb*=rc;
          #ifdef RUN
          // water spreads from the crown of the rock, gathers into rivulets and races down its sides
          vec3 pl=normalize(vL+vec3(0.,.25,0.)); float az=atan(pl.x,pl.z), po=acos(clamp(pl.y,-1.,1.)), go=tt*3.8;
          vec2 fp=vec2(az*1.15+(vn(vec2(az*3.,po*2.-go*.6))-.5)*.25,sqrt(po+.05)*2.3-go);
          vec4 fb4=cf(fp*vec2(1.6,.6)); float path=vn(vec2(az*2.3+7.,2.))*.6+vn(vec2(az*6.,5.))*.4; vec2 fsl=fb4.yz*.2;
          float fa=clamp(1.12-po*.24+(path-.5)*.8,0.,1.)*smoothstep(2.5,1.75,po)*smoothstep(3.1,2.1,abs(az)), film=smoothstep(.25,.8,fa);
          diffuseColor.rgb*=mix(1.,.62,fa);
          #endif`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,mix(.46,.28,smoothstep(-8.,0.,vW.z)),damp*(1.-green*.7)); roughnessFactor=mix(roughnessFactor,.34,slime*.8);\n#ifdef SOIL\nroughnessFactor=mix(roughnessFactor,1.,smoothstep(9.,14.,vW.z)*(1.-onPath*.8)); roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.66),smoothstep(17.,22.,vW.z));\n#endif\n#ifdef CARVE\nroughnessFactor=mix(roughnessFactor,.55,figure*.35);\n#endif\n#ifdef RUN\nroughnessFactor=mix(roughnessFactor,mix(.36,.24,day),film*.8);\n#endif")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor=metalness;\n#ifdef CARVE\nmetalnessFactor=.12*rub+gilt*(vC.y<.14?.6:.3);\n#endif")
        .replace("#include <normal_fragment_maps>", `
          #ifdef CARVE
          float bmpK=bmp*mix(1.,.5,figure);
          #else
          float bmpK=bmp*(1.-.45*slime);
          #endif
          vec3 n1=texture2D(tN,tp.zy).xyz*2.-1., n2=texture2D(tN,tp.xz).xyz*2.-1., n3=texture2D(tN,tp.xy).xyz*2.-1.;
          n1=vec3(n1.xy*bmpK+gN.zy,abs(n1.z)*gN.x); n2=vec3(n2.xy*bmpK+gN.xz,abs(n2.z)*gN.y); n3=vec3(n3.xy*bmpK+gN.xy,abs(n3.z)*gN.z);
          vec3 wn=n1.zyx*tw.x+n2.xzy*tw.y+n3*tw.z;
          #ifdef SOILPH
          { float wd=smoothstep(9.,15.,vW.z)*(1.-onPath*.75); vec2 gn=texture2D(tGN,vW.xz*.45).xy*2.-1.; wn=normalize(mix(wn,normalize(vec3(gn.x*1.2,1.,gn.y*1.2)),wd)); }
          #endif
          #ifdef RICH
          { float close=smoothstep(7.,1.5,length(vViewPosition)); if(close>.01){ vec3 q=tp*4.7+.31; vec2 d1=texture2D(tN,q.zy).xy*2.-1., d2=texture2D(tN,q.xz).xy*2.-1., d3=texture2D(tN,q.xy).xy*2.-1.; vec2 e1=texture2D(tN,q.zy*3.1).xy*2.-1., e2=texture2D(tN,q.xz*3.1).xy*2.-1., e3=texture2D(tN,q.xy*3.1).xy*2.-1.; d1+=e1*.6; d2+=e2*.6; d3+=e3*.6; wn+=(vec3(0.,d1.yx)*tw.x+vec3(d2.x,0.,d2.y)*tw.y+vec3(d3.xy,0.)*tw.z)*close*bmpK*.62; } }
          #endif
          #ifdef RICH
          float seep=smoothstep(.75,.3,abs(gN.y))*smoothstep(-6.,1.,vW.z);
          if(seep>.01){ float ax=vW.x+vW.z, r1=vn(vec2(ax*9.,vW.y*1.1+tt*2.4)), r2=vn(vec2(ax*21.+r1,vW.y*2.3+tt*4.)); float run=smoothstep(.52,.8,r1*.6+r2*.5)*seep; wn.xz+=(r2-.5)*run*1.1; roughnessFactor=mix(roughnessFactor,.12,run); }
          #endif
          normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
          #ifdef RUN
          { vec3 ax=normalize(cross(vec3(0.,1.,0.),gN)+1e-5), ay=cross(gN,ax); vec3 w0=inverseTransformDirection(normal,viewMatrix); w0=normalize(w0-(ax*fsl.x-ay*fsl.y)*film); normal=normalize((viewMatrix*vec4(w0,0.)).xyz); }
          #endif`)
        .replace("#include <aomap_fragment>", `
          reflectedLight.indirectDiffuse*=vAo*nook; reflectedLight.directSpecular*=nook;
          #ifdef CARVE
          reflectedLight.directDiffuse*=mix(.45,1.,cm.z); reflectedLight.directSpecular*=cm.z*cm.z; totalEmissiveRadiance+=vec3(.11,.058,.014)*gilt*step(vC.y,.14)*(.4+.6*worn);
          #endif
          const vec3 HOT=vec3(1.12,.95,.74);
          vec3 al=diffuseColor.rgb+.002, E=reflectedLight.directDiffuse/al; float lit=dot(E,vec3(.4,.46,.14)), hot=smoothstep(.25,2.6,lit), fire=max(1.-day,smoothstep(.05,.26,(E.r-E.b)/(E.r+.001))); // daylight keeps its colour, firelight on stone is cooled
          reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,al*mix(lit*vec3(.88,.93,1.02),lit*HOT,hot*.9),fire);
          reflectedLight.directDiffuse*=mix(.4,1.,vAo); 
          #ifdef SOIL
          { float wood=smoothstep(9.,15.,vW.z), fleck=smoothstep(.6,.72,vn(vW.xz*.42+vec2(tt*.08,0.))*.65+vn(vW.xz*1.6-vec2(0.,tt*.05))*.35); reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,reflectedLight.directDiffuse*(.3+fleck*2.3)+al*fleck*vec3(1.,.9,.66)*.5,wood); } // under the roof of leaves: shade, and spots of sun
          #endif
          #ifdef CARVE
          reflectedLight.directDiffuse/=1.+mix(5.,3.4,figure)*max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g);
          #else
          reflectedLight.directDiffuse/=1.+mix(1.,6.,smoothstep(1.,-3.,vW.z))*smoothstep(1.5,-3.,vW.z)*max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g);
          #endif
          #ifdef RUN
          { vec3 wl=airLight(vW), wv=normalize(cameraPosition-vW), wm=inverseTransformDirection(normal,viewMatrix); float wf=.03+.97*pow(1.-max(0.,dot(wm,wv)),3.8);
          totalEmissiveRadiance+=wl*diffuseColor.rgb*film*.08+min(glaze(reflect(-wv,wm),vW,wl),vec3(1.2))*wf*film*.5; }
          #endif
          reflectedLight.directSpecular*=vAo*mix(.4,1.,smoothstep(-8.,0.,vW.z))
          *mix(vec3(1.),vec3(.8,.86,1.),fire);
          reflectedLight.directSpecular/=1.+(1.-day)*2.2*max(reflectedLight.directSpecular.r,reflectedLight.directSpecular.g);
          reflectedLight.directDiffuse+=al*soulOn(vW,gN); // the Siddha's white light: no fire in it, so it keeps its colour`)
        .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb+=soulAir(vW,tt)*.0012;");
    };
    return m;
  };
  const add = (geo, mat, cast = false) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const dummy = new T.Object3D();
  const strips = [], stretches = []; // only the stretch of cave round the visitor is drawn
  const many = (geo, mat, list, cast = false) => {
    const zs = list.map((o) => o.z), lo = Math.min(...zs), hi = Math.max(...zs), still = list.length && list[0].y > -5;
    if (still && list.length > 40 && hi - lo > 30) { const n = Math.ceil((hi - lo) / 15), part = Array.from({ length: n }, () => []); list.forEach((o) => part[Math.min(n - 1, Math.floor((o.z - lo) / (hi - lo) * n))].push(o)); return part.filter((l) => l.length).map((l) => many(geo, mat, l, cast))[0]; }
    const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length;
    list.forEach((o, i) => {
      dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ");
      dummy.scale.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); if (still && hi - lo < 30) stretches.push([m, lo - 2, hi + 2]); return m;
  };
  const grid = (us, n, at, ao) => {
    const P = [], A = [], I = [];
    us.forEach((u) => { for (let j = 0; j <= n; j++) { const p = at(u, j / n); P.push(p.x, p.y, p.z); A.push(p.ao ?? 1); } });
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); if (ao) g.setAttribute("ao", new T.Float32BufferAttribute(A, 1));
    g.setIndex(I); g.computeVertexNormals(); strips.push({ g, row: n * 6, zs: us.map((_, i) => P[(i * (n + 1) + (n >> 1)) * 3 + 2]) }); return g;
  };
  let near2 = [];
  const pause = () => new Promise((r) => setTimeout(r)); // let the page breathe between heavy steps

  built(.08);
  // ---- Cliff and tunnel as one skin of rock ----
  const STONE = { scale: .36, tint: 0xd6cdc2, moss: .95, wet: .75 }, us = [], EDGE = small ? 34 : 60;
  for (let i = EDGE; i > 0; i--) us.push(-i / EDGE);
  { const old = []; for (let d = 0; d <= END - IN; d += small ? .3 : .19) old.push(d); us.push(...lengthen(old, small ? .3 : .19)); }
  if (us[us.length - 1] < END) us.push(END); // the far end closes to a point: no opening onto nothing behind the Siddha's cavern
  const skin = add(grid(us, small ? 104 : 176, (u, t) => wall(u, t * Math.PI * 2 - Math.PI / 2), true), rock({ ...STONE, ao: true, side: T.DoubleSide }), true);
  await pause();

  // ---- Ground ----
  const zs = []; for (let z = FOREST ? 20 : small ? 62 : 80; z > -END + IN; z -= z > 26 ? (small ? .9 : .6) : small ? .34 : .2) zs.push(z);
  add(grid(lengthen(zs, small ? .34 : .2, -1), small ? 70 : 130, (z, t) => {
    const half = z > 0 ? 24 + Math.max(0, z - 20) * .3 : 10, x = (z < 0 ? bend(-z) : 0) + Math.sign(t - .5) * Math.pow(Math.abs(t * 2 - 1), 1.5) * half;
    return { x, y: ground(x, z) - (FOREST ? .4 * smooth((z - 15.3) / 2) : 0), z }; // from there on the forest has a floor of its own
  }), rock({ c: fc, n: fn, scale: .5, tint: 0xb4bdb8, moss: .9, wet: 1, bump: 1.1, own: .1, soil: 1, side: T.DoubleSide }));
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
  seats7.forEach((o) => { o.y0 = Math.max(ground(o.x + o.sx * .5, o.z + o.cx * .5), -.05) - .1; o.y = o.y0 + .95; });
  const boulderMat = rock({ scale: .62, tint: 0xcfc4b8, moss: 1, wet: .9 });
  const det = small ? 4 : 8, shapes = [lump(det, .55, .75, 0), lump(det, .7, .6, 20), lump(det, .5, 1, 40)], piles = [[], [], []], pebbles = [];
  let seedKept = 0; const ownSeed = (s) => { if (s && !seedKept) { seedKept = seed; seed = s; } else if (!s && seedKept) { seed = seedKept; seedKept = 0; } }; // what the passage adds is drawn from numbers of its own, so that all else lies just where it lay
  const N0 = small ? 130 : 230; for (let i = 0; i < N0 + Math.round(IN * (small ? 1.1 : 2.2)); i++) {
    ownSeed(i >= N0 && 4057); const out = i < 34, z = out ? rnd(.2, 10) : i < N0 ? -deeper(rnd(1, LAMP_D - IN + 7)) : -rnd(PASS, PASS + IN), c = out ? 0 : bend(-z), rx = out ? 7 : size(-z)[0], side = rnd() > .5 ? 1 : -1;
    const off = out ? rnd(2.7, 10) : mix(1.5, rx * 1.05, Math.sqrt(rnd())), s = out ? rnd(.2, 1.15) * clamp(off / 5, .35, 1.2) : rnd(.1, .55) * clamp(off / 2.2, .4, 1.3);
    const x = c + side * off; if (z < -LAMP_D + 4.6 && Math.hypot(x - bend(LAMP_D), z + LAMP_D) < 4.4 || seats7.some((o) => Math.hypot(o.x + o.sx * .5 - x, o.z + o.cx * .5 - z) < 1.75 + s)) continue;
    piles[i % 3].push({ x, y: ground(x, z) + s * .12, z, s, ry: rnd(0, 6), rx: rnd(-.3, .3) });
  }
  ownSeed(0);
  for (let i = 0; i < 230 + Math.round(IN * 2.7); i++) { ownSeed(i >= 230 && 6113); const z = i < 230 ? -deeper(-rnd(-LAMP_D + IN + 5, 8)) : -rnd(PASS, PASS + IN), x = (z < 0 ? bend(-z) : 0) + rnd(-2.2, 2.2); pebbles.push({ x, y: ground(x, z), z, s: rnd(.02, .085), ry: rnd(0, 6) }); }
  ownSeed(0);
  many(lump(2, .5, .7, 9), boulderMat, pebbles);
  for (const [i0, top, bottom, by] of [[0, 4.6, -LAMP_D + IN + 8, IN], [400, -PASS, -PASS - IN, 0]]) for (let i = i0, z0 = top; z0 > bottom; i++) { // stones standing in the stream, for the water to break on: those of the cave as it was, then the passage's own
    const h = (k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, q = .15 + .2 * h(1) * h(2) + .06 * h(3);
    z0 -= .55 + h(4) * 1.5; const z = z0 < -PASS ? z0 - by : z0; if (!by && z < -PASS - IN + .4) break; const x = (z < 0 ? bend(-z) : 0) - 1.3 + (h(5) - .5) * 1.7; if (FALLS.some((f) => Math.hypot(f.x - x, f.z - z) < 1.1)) continue;
    piles[i % 3].push({ x, y: Math.max(ground(x, z) + q * .1, -q * .42), z, s: q, ry: h(6) * 6, rx: (h(7) - .5) * .5, wake: 1 });
  }
  shapes.forEach((g, i) => many(g, boulderMat, piles[i], true));
  const ROWS = small ? 12 : 20;
  const spike = (o) => { // one unit long, hanging down
    const pts = []; for (let i = 0; i <= ROWS; i++) { const t = i / ROWS; pts.push(new T.Vector2(Math.pow(1 - t, 1.5) * .2 + .016 * (1 - t) + .004, -t)); }
    const g = new T.LatheGeometry(pts.reverse(), small ? 8 : 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 9 + o, y * 7, z * 9) * .7 + Math.sin(y * 34 + o) * .07;
      p.setX(i, x * k + noise(o, y * 2.2, 0) * .1 * -y); p.setZ(i, z * k + noise(0, y * 2.2, o) * .1 * -y);
    }
    g.computeVertexNormals(); return g;
  };
  const spikes = [spike(1), spike(5), spike(11)], hang = [[], [], []], drips = [];
  const spikeMat = rock({ scale: .8, tint: 0xd9cbb8, wet: 1.3, moss: .5, bump: .7 });
  const H0 = small ? 230 : 420; for (let i = 0; i < H0 + Math.round(IN * (small ? 2.3 : 4.3)); i++) {
    ownSeed(i >= H0 && 7211); const cavern = i % 4 === 0 && i < H0, d = cavern ? rnd(LAMP_D - 8, LAMP_D + 8) : i < H0 ? deeper(rnd(.6, LAMP_D - IN - 8)) : rnd(PASS, PASS + IN), a = Math.PI / 2 + rnd(-.85, .85), w = wall(d, a), big = Math.pow(rnd(), 2.2);
    const clear = Math.abs(w.x - bend(d)) < 1.25 ? 2.75 : 1.5, len = Math.min(mix(.18, cavern ? 2.9 : 1.5, big), w.y - clear); if (len < .12 || seats7.some((o) => Math.hypot(o.x + o.sx * .5 - w.x, o.z + o.cx * .5 - w.z) < 2.3)) continue;
    hang[i % 3].push({ x: w.x, y: w.y + .12, z: w.z, sx: .55 + len * .62, sz: .55 + len * .62, sy: len + .12, ry: rnd(0, 6) });
    if (len > .5 && drips.length < 26) drips.push([w.x, w.y - len, w.z]);
    if (big > .25 && (Math.abs(w.x - bend(d)) > 1.7 || d > LAMP_D + 3) && Math.hypot(w.x - bend(LAMP_D), w.z + LAMP_D) > 4.4) {
      const h = len * rnd(.35, .75); hang[(i + 1) % 3].push({ x: w.x, y: ground(w.x, w.z) - .1, z: w.z, sx: .9 + h, sz: .9 + h, sy: h, rx: Math.PI, ry: rnd(0, 6) });
    }
  }
  ownSeed(0);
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
      s.fragmentShader = s.fragmentShader.replace("#include <aomap_fragment>", "{ float day=smoothstep(-6.,2.,(inverse(viewMatrix)*vec4(-vViewPosition,1.)).z), l=dot(reflectedLight.directDiffuse,vec3(.3,.6,.1)); reflectedLight.directDiffuse=mix(l*vec3(.42,.72,.3)/(1.+3.*l),mix(vec3(l),reflectedLight.directDiffuse,.82),day); reflectedLight.directSpecular*=mix(.5,1.,day); }"); // green in firelight is a deep green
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

  // ---- The forest before the cave (forest3d.js): the visitor comes through it to the falls ----
  const trail = (z) => Math.sin(z * .13 + .4) * 2.4 * smooth((z - 14) / 9); // the path winds between the trees, then runs straight to the falls
  const FZ = small ? 58 : 76, FZS = small ? 40 : 44, forestEye = (z) => { const x = trail(z); return [x, ground(x, z) + 1.4, z]; }; // the walk through it, from deep among the trees to where the scroll takes over
  const woodland = FOREST ? await makeForest({ T, gl, scene, small, lite, time, ground, brook, wall, noise, clamp, mix, smooth, many, grid, stretches, kitTex, kitGeo, KIT, N2, trail, FZ, floorTex: fc, floorNor: fn, animals: window.makeAnimals }) : null, wood = woodland ? woodland.wood : []; // everything of the forest, to be put away once it is behind him

  built(.32);
  // ---- Water ----
  const lampX = bend(LAMP_D), lampZ = -LAMP_D;
  // Layers: 0 solid things, 1 falls and fire (also seen in the water), 2 water, spray and mist.
  const on = (m, layer, order) => { m.layers.set(layer); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; };
  const grab = { value: null }, mirror = { value: null }, res = { value: new T.Vector2(1, 1) }, inMirror = { value: 0 };
  const LIT = 13, lampPos = { value: Array.from({ length: LIT }, () => new T.Vector3(0, -99, 0)) }, lampCol = { value: Array.from({ length: LIT }, () => new T.Vector3()) };
  // How bright the air is at a point: daylight at the mouth, fire within.
  const AIR = `uniform sampler2D tF,tP,tL,tO; vec4 cf(vec2 p){ vec4 a=texture2D(tF,p); return vec4(a.x,(a.yz-.5)*2.,a.w); } uniform vec3 lp[${LIT}], lc[${LIT}]; vec3 airLight(vec3 w){ float day=smoothstep(-8.,3.,w.z); vec3 l=vec3(0.); for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-w; float q=dot(d,d); l+=lc[i]/(1.2+q)*smoothstep(64.,16.,q); }
    l=l*mix(.03+.97*smoothstep(3.9,2.2,w.y),1.,day)+vec3(.74,.9,1.)*(day*.9)+vec3(.0058,.0084,.009); return l/(1.+.42*max(l.g,l.b)); }
    vec3 glaze(vec3 r,vec3 w,vec3 L){ float day=smoothstep(-9.,3.,w.z); vec3 c=L*(.05+.5*smoothstep(.45,.95,r.y))+vec3(.72,.88,1.)*day*1.15*smoothstep(.25,.7,r.z*.8+r.y*.4);
      for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-w; float q=dot(d,d), k=max(0.,dot(r,d/sqrt(q+.01))); c+=lc[i]/(1.+q)*(pow(k,160.)*9.+pow(k,14.)*.5); } return c; }`;
  // Each picture is drawn once its shader is ready, which the graphics card prepares on its own time: so all of them are prepared at once, while the building goes on (baking: picture, and when it is drawn)
  const baking = new Map(), ripen = (to, sc, after = null) => { const o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); gl.setRenderTarget(to); const ready = gl.compileAsync(sc, o).catch(() => {}); gl.setRenderTarget(null);
    baking.set(to.texture, Promise.all([ready, after]).then(() => { gl.setRenderTarget(to); gl.render(sc, o); gl.setRenderTarget(null); })); return to.texture; };
  const bake = (fragmentShader, uniforms = {}, after = null) => {
    const n = small ? 512 : 1024, to = new T.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, anisotropy: small ? 2 : 8 });
    const sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader, uniforms }));
    q.frustumCulled = false; sc.add(q); return ripen(to, sc, after);
  };
  // A pattern that is looked up many times over is drawn once first, and then looked up in the drawing: a graphics card takes seconds to prepare it otherwise
  const twice = (head, H, main) => {
    if (!gl.extensions.has("EXT_color_buffer_float")) return bake(`varying vec2 u; ${head} ${main}`);
    const n = small ? 512 : 1024, to = new T.WebGLRenderTarget(n, n, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: `varying vec2 u; ${head} void main(){ gl_FragColor=vec4(H(u),${H === "vec2" ? "0.,1." : "0.,0.,1."}); }` }));
    q.frustumCulled = false; sc.add(q); const first = baking.get(ripen(to, sc));
    const c = H === "vec2" ? ".xy" : ".x", out = bake(`varying vec2 u; uniform sampler2D tH; ${H} H(vec2 p){ p=p*${n}.-.5; vec2 i=floor(p),f=p-i; ivec2 a=ivec2(mod(i,${n}.)),b=ivec2(mod(i+1.,${n}.)); return mix(mix(texelFetch(tH,a,0),texelFetch(tH,ivec2(b.x,a.y),0),f.x),mix(texelFetch(tH,ivec2(a.x,b.y),0),texelFetch(tH,b,0),f.x),f.y)${c}; } ${main}`, { tH: { value: to.texture } }, first); baking.get(out).then(() => to.dispose(), () => {}); return out;
  };
  crags.value = twice(`vec3 h3(vec2 p,float n){ p=mod(p,n)+n*.37; vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
        float vp(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(i,n).x,h3(i+vec2(1,0),n).x,f.x),mix(h3(i+vec2(0,1),n).x,h3(i+vec2(1,1),n).x,f.x),f.y); }
        // one size of block: its own height and tilt, and the fault between it and its neighbour
        vec2 block(vec2 p,float n,float tilt){ vec2 i=floor(p),f=fract(p); float d=9.,e=9.,h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 k=h3(i+g,n); vec2 o=g+.12+.76*k.xy-f; float q=length(o*vec2(1.,1.25)); vec3 m=h3(i+g+7.,n); if(q<d){ e=d; d=q; h=m.x*.7-dot(o,m.yz-.5)*tilt; } else e=min(e,q); } return vec2(h,e-d); }
        vec2 H(vec2 u){ vec2 w=vec2(vp(u*5.,5.),vp(u*5.+2.,5.))-.5, v=vec2(vp(u*14.,14.),vp(u*14.+6.,14.))-.5, z=vec2(vp(u*46.,46.),vp(u*46.+9.,46.))-.5; vec2 q=u+w*.09+v*.03+z*.007;
          vec2 a=block(q*3.,3.,1.5), b=block(q*8.+.4,8.,1.5), c=block(q*21.+.7,21.,1.4), d=block((u+v*.02)*55.,55.,1.2); float soft=vp(u*3.+1.,3.), rough=vp(u*110.,110.)*.6+vp(u*220.,220.)*.4;
          float g1=smoothstep(.11,0.,a.y)*smoothstep(.3,.6,vp(u*4.+3.,4.)), g2=smoothstep(.13,0.,b.y)*smoothstep(.35,.65,vp(u*9.+3.,9.)), g3=smoothstep(.16,0.,c.y)*smoothstep(.4,.7,vp(u*17.+3.,17.));
          float h=soft*.34+a.x*.3+b.x*.17+c.x*.075*(.4+1.2*soft)+d.x*.024+rough*.016-g1*.13-g2*.055-g3*.02; return vec2(h,1.-clamp(g1*.9+g2*.6+g3*.35,0.,1.)); }`, "vec2", `void main(){ float e=1./700.; vec2 h=H(u), g=vec2(H(u+vec2(e,0.)).x-H(u-vec2(e,0.)).x,H(u+vec2(0.,e)).x-H(u-vec2(0.,e)).x)/(2.*e)*.21; g/=1.+length(g)*.55; float low=(H(u+vec2(.021,.013)).x+H(u-vec2(.021,.013)).x+H(u+vec2(-.013,.021)).x+H(u+vec2(.013,-.021)).x)*.25; // a place lower than all around it stays dark
          gl_FragColor=vec4(clamp(g*.5+.5,0.,1.),clamp(h.x*1.25-.1,0.,1.),clamp(h.y*.55+.45*clamp(.55+(h.x-low)*5.,0.,1.),0.,1.)); }`);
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
  const pour = twice(`float h1(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
        float w1(float y,float n,float k){ y*=n; float i=floor(y),f=y-i; f=f*f*(3.-2.*f); return mix(h1(vec2(mod(i,n),k)),h1(vec2(mod(i+1.,n),k)),f); }
        float ropes(vec2 p,float n,float k){ float x=p.x*n,i=floor(x),s=0.; for(int j=-2;j<=2;j++){ float c=i+float(j),id=mod(c,n)+k; float mid=c+.5+(w1(p.y,5.,id)-.5)*1.5+(w1(p.y,14.,id+50.)-.5)*.5, w=(.2+.3*h1(vec2(id,9.)))*(.45+1.1*w1(p.y,9.,id+99.)); float d=(x-mid)/w; s+=pow(sqrt(max(0.,1.-d*d))*w*2.,3.); } return pow(s,.3333); }
        float H(vec2 p){ p.x+=(w1(p.y,4.,3.)-.5)*.05; return ropes(p,7.,0.)*.74+ropes(p,16.,200.)*.26+ropes(p,35.,400.)*.035; }`, "float", `void main(){ float e=1./900.,h=H(u); vec2 g=vec2(H(u+vec2(e,0.))-H(u-vec2(e,0.)),H(u+vec2(0.,e))-H(u-vec2(0.,e)))/(2.*e)*vec2(.11,.11); g/=1.+abs(g); gl_FragColor=vec4(clamp(h,0.,1.),g*.5+.5,1.); }`);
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
  const ALONG = "float along(float z){ float u=max(0.,z-11.5), v=min(u,3.); return z+.021*v*v*v+.516*max(0.,u-3.); }"; // the way the water has come, round its last bend too
  {
    const wz = []; for (let z = 28.5; z > -LAMP_D + IN - 9; z -= small ? .3 : z > 14 ? .2 : .13) wz.push(z);
    const stones = piles.flat().filter((o) => o.s > .16), n = small ? 56 : 120, A = [];
    const g = grid(lengthen(wz, small ? .3 : .13, -1), n, (z, t) => {
      const [aside, slant] = brook(z), half = z > 0 ? 13 - 8 * smooth((z - 11.5) / 3) : 9, x = (z < 0 ? bend(-z) : 0) - aside + Math.sign(t - .5) * Math.pow(Math.abs(t * 2 - 1), 1.4) * half; let rk = 0, wake = 0;
      for (const o of stones) { const dz = o.z - z; if (dz > 1.6 || dz < -2.6) continue; if (o.wake && dz < 0) wake = Math.max(wake, (1 + dz / 2.6) * clamp(1.25 - Math.abs(o.x - x) / (o.s * .9 - dz * .16)) * Math.min(1, o.s * 4)); if (dz < -1.6) continue; const l = Math.hypot(o.x - x, dz) / o.s; rk = Math.max(rk, 1 - clamp((l - .75) / .6)); }
      A.push(-ground(x, z), rk, z > 11.5 ? (x + 1.3 + aside) * slant - 1.3 : x - (z < 0 ? bend(-z) : 0), wake); return { x, y: 0, z };
    });
    g.setAttribute("w", new T.Float32BufferAttribute(A, 4));
    on(new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { t: calmT, tG: grab, tR: mirror, res, tW: { value: rippleTex }, ...lightU, fl: { value: landings }, soul },
      transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec4 w; varying vec3 vW; varying vec4 vI; uniform float t; uniform vec2 fl[3]; ${AIR} ${ALONG} float stir(vec3 w){ float q=w.z-2.45, k=exp(-abs(q)*.62)*smoothstep(6.,4.,abs(w.x)); for(int i=0;i<3;i++){ vec2 e=w.xz-fl[i]; k=max(k,exp(-dot(e,e)*.75)); } return k; }
        void main(){ vW=position; vI=w; float k=stir(position); vec2 s=vec2(w.z,along(position.z)); float a=cf(vec2(s.x*.3,s.y*.21-t*.2)).x-.45, b=cf(vec2(s.x*.62+.4,s.y*.5-t*.55)).x-.45;
          vW.y+=((a*.13+b*.07)*(.3+2.4*k+w.w*.7)+w.y*.02)*smoothstep(0.,.22,w.x); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `uniform float t; uniform sampler2D tG,tR,tW; uniform vec2 res,fl[3]; varying vec3 vW; varying vec4 vI; ${N2} ${AIR} ${ALONG} ${SOUL} float stir(vec3 w){ float q=w.z-2.45, k=exp(-abs(q)*.62)*smoothstep(6.,4.,abs(w.x)); for(int i=0;i<3;i++){ vec2 e=w.xz-fl[i]; k=max(k,exp(-dot(e,e)*.75)); } return k; }
        vec3 wv(vec2 p){ return texture2D(tW,p).xyz*2.-1.; }
        void main(){
          float d=vI.x; if(d<-.04) discard;
          vec3 toEye=cameraPosition-vW; float dist=length(toEye); vec3 v=toEye/dist;
          // the big fall beats on the pool in a line; the inner falls beat on a point
          float q=vW.z-3.5, side=smoothstep(6.5,4.5,abs(vW.x)), k=exp(-abs(q)*.62)*side, wob=vn(vec2(vW.x*1.3,t*1.7));
          vec2 g=vec2(wob-.5,sign(q)*cos(abs(q)*6.5-t*7.+wob*5.+vW.x*.7))*.2*k; float turb=k*.56;
          for(int i=0;i<3;i++){ vec2 e=vW.xz-fl[i]; float l=length(e)+.001; g+=e/l*cos(l*12.-t*8.5+vn(e*3.)*2.)*.26*exp(-l*.85); turb=max(turb,exp(-l*l*.95)); }
          // current: three sizes of ripple carried toward the mouth, quicker over the shallows
          vec2 s=vec2(vI.z,along(vW.z)); vec3 a=wv(vec2(s.x*.31,s.y*.2-t*.09)), b=wv(vec2(s.x*.83+.3,s.y*.5-t*.3)), c=wv(vec2(s.x*2.1+a.x*.1,s.y*1.35-t*.95));
          turb=max(turb,stir(vW)); float riff=1.+1.6*smoothstep(.22,.04,d)+vI.y*1.5+turb*2.;
          vec4 m1=cf(vec2(s.x*.3,s.y*.21-t*.2)), m2=cf(vec2(s.x*.62+.4,s.y*.5-t*.55)+m1.yz*.03), m3=cf(vec2(s.x*1.5+.2,s.y*1.15-t*1.3)+m2.yz*.025); float hh=m1.x*.4+m2.x*.35+m3.x*.25;
          float rough=clamp(turb+vI.w*.6+vI.y*.5,0.,1.); float open=smoothstep(-9.,0.,vW.z); g+=(m1.yz*.16+m2.yz*.2+m3.yz*.16)*(.3+1.*rough)*smoothstep(0.,.12,d)*mix(.8,1.,open);
          g+=(a.xy*.1+b.xy*.085*riff+c.xy*.05*riff);
          // drops from the roof open rings
          vec2 cell=floor(vW.xz*.8), f=fract(vW.xz*.8)-.5; float h=h21(cell), life=fract(t*1.5+h*7.); f-=(vec2(h21(cell+3.),h21(cell+7.))-.5)*.5;
          float l=length(f)*1.25, ring=sin((l-life*.55)*48.)*smoothstep(.09,0.,abs(l-life*.55))*(1.-life)*step(.45,h21(cell+floor(t*1.5+h*7.)));
          g+=f/(l+.01)*ring*.3*smoothstep(0.,-4.,vW.z);
          g/=1.+dist*.035; vec3 n=normalize(vec3(-g.x,1.,-g.y)); float nv=max(dot(n,v),0.);
          vec2 uv=gl_FragCoord.xy/res;
          vec3 L=airLight(vW)*mix(.3,1.,smoothstep(-9.,0.,vW.z)); L=mix(L,dot(L,vec3(.35,.5,.15))*vec3(.74,1.,1.02),.75*smoothstep(0.,-6.,vW.z));
          // beneath: bent, greener and darker with depth
          float thick=max(d,0.)*(1.+.55/max(.22,v.y));
          vec3 under=texture2D(tG,clamp(uv-vec2(g.x,g.y*.6)*min(1.,d*3.5)*min(.2,.5/dist),.001,.999)).rgb*exp(-thick*mix(vec3(.85,.8,.95),vec3(1.5,.62,.6),smoothstep(-9.,0.,vW.z)));
          // foam rides the current, curling as it goes; webs when thin, solid white where the falls beat and behind stones
          vec2 go=vec2(s.x,s.y-t*1.05), curl=(wv(go*.21+t*.013).xy+wv(go*.47-t*.02).yx*.5)*.11; vec4 l1=texture2D(tL,go*vec2(.3,.2)+curl), l2=texture2D(tL,go*vec2(.78,.55)+curl*1.7+.31), l3=texture2D(tL,go*vec2(1.9,1.45)+curl*2.6+.63);
          float web=l1.r*.45+l2.r*.33+l3.r*.3, drift=smoothstep(.5,.85,vn(go*vec2(1.1,.3)+curl*4.)), patchy=.6+.75*vn(go*1.4+curl*6.);
          float beat=(turb*.95+vI.w*.62+vI.y*.4+drift*.4+smoothstep(.16,.03,d)*.14+.1)*mix(patchy,1.,turb*.7), touch=0.; for(int i=0;i<3;i++){ vec2 e=vW.xz-fl[i]; touch=max(touch,exp(-dot(e,e)*5.)); } float foam=smoothstep(1.06-beat*.92,1.4-beat*.92,web+(l3.g-.35)*.3)*smoothstep(.005,.05,d)*max(touch*.6,mix(.02,1.,smoothstep(-9.,0.,vW.z))), air2=smoothstep(.25,1.1,beat);
          vec3 silt=mix(vec3(.72,1.,.94),vec3(1.),smoothstep(-9.,0.,vW.z)); under+=silt*mix(vec3(.012,.05,.052),vec3(.03,.12,.125),smoothstep(.25,.75,hh))*L*(1.-exp(-thick*1.3))*mix(.2,1.,open); under=mix(under,silt*L*vec3(.2,.34,.36),air2*.5*smoothstep(.02,.2,d)*mix(.2,1.,open));
          // above: the cave upside down
          vec2 ru=vec2(1.-uv.x,uv.y)+vec2(-g.x,-abs(g.y)*1.3)*.13; vec3 refl=texture2D(tR,clamp(ru,.001,.999)).rgb;
          vec3 aura=soulOn(vW,vec3(0.,1.,0.)); float F=.025+.975*pow(1.-nv,4.2), mine=clamp(dot(aura,vec3(.33))*1.6,0.,1.); refl=mix(refl*vec3(.62,.8,.82)/(1.+3.*max(refl.g,refl.b)),refl,max(max(open,smoothstep(.5,2.,refl.r-refl.b)),mine)); under+=aura*.22*mix(.3,1.,smoothstep(.02,.3,d)); /* round 31: before the Siddha the still water keeps his white light, and gives it back, never a black hole */ vec3 col=mix(under*mix(.62,1.,open),refl,clamp(F*mix(.95,1.25,open),0.,1.)); // flames stay bright in it
          col+=vec3(.5,.62,.68)*smoothstep(-3.,4.,vW.z)*pow(1.-nv,3.)*(.25+.75*smoothstep(-.1,.5,g.y+b.z*.5))*.35; // open sky behind the visitor
          float fl2=pow(dot(normalize(n+vec3(l3.r-l2.r,0.,l3.b-.35)*1.1),normalize(vec3(-.42,.66,.62)))*.5+.5,2.); col=mix(col,L*mix(vec3(.62,.73,.77),vec3(.97,1.,1.),l3.b)*(.3+.75*fl2)*(.62+.5*l3.g+.25*l2.b)*mix(.2,1.,smoothstep(-9.,0.,vW.z)),foam*(.72+.24*air2));
          // tiny glints where a ripple catches the light of the sky
          col+=L*pow(max(0.,dot(n,normalize(normalize(vec3(-.42,.5,-.62))+v))),mix(120.,140.,open))*mix(0.,1.1,open)*(1.-foam);
          col*=mix(1.,.3,smoothstep(13.,21.,vW.z)); // under the trees it lies in shade
          gl_FragColor=vec4(col,smoothstep(-.015,.03,d));
        }` })), 2, 1);
  }

  // ---- Falling water, traced for real: every column leaves its lip, falls, strikes rock, slides over it and falls again. ----
  const ledgeMat = rock({ scale: .62, tint: 0xc4b7a8, moss: .7, wet: 4, bump: 1.25, run: lightU }), dryMat = rock({ scale: .62, tint: 0xcfc4b8, moss: .9, wet: 2 }), segs = [], hits = [], lands = [];
  const ledge = (x, y, z, s, o, dry) => { const m = add(crag(small ? 9 : 20, .8, o), dry ? dryMat : ledgeMat, true); m.position.set(x, y, z); m.scale.setScalar(s); return { x, y, z, s, o, m }; }, banks = [];
  const gapTo = (r, x, y, z) => { const a = (x - r.x) / r.s, b = (y - r.y) / r.s / .8, c = (z - r.z) / r.s, m = Math.hypot(a, b, c) || 1e-4; return m > 1.6 ? 1 : (m - cragR(a / m, b / m, c / m, r.o)) * r.s; };
  const DT = .014, ROWS2 = small ? 44 : 84;
  const stream = (o) => {
    const cols = small ? Math.ceil(o.cols * .55) : o.cols, paths = []; let longest = 0;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols, wide = (u - .5) * 1.5 + .5, laneX = mix(o.a[0], o.b[0], wide) + noise(u * 9, o.seed, 8) * .35, laneZ = mix(o.a[2], o.b[2], wide) + 1.15; let x = mix(o.a[0], o.b[0], u), y = mix(o.a[1], o.b[1], u), z = mix(o.a[2], o.b[2], u) + noise(u * 2.5, o.seed, 2) * .16;
      let vx = o.v[0] + noise(u * 2.5, o.seed, 5) * .16 + (u - .5) * (o.fan || 0), vy = -.5, vz = o.v[1] + noise(u * 2.5, 9, o.seed) * .22, con = 0, imp = 0, n = 0; if (o.rim) [x, y, z, vx, vy, vz] = o.rim(u); let free = { x, y, z, vx, vy, vz, n: 0 };
      const path = [[x, y, z, 0, 0, 0]]; let far = 0;
      if (o.over) { path.length = 0; [...o.over(u), [x, y, z]].forEach((w, i, l) => { if (i) far += Math.hypot(w[0] - l[i - 1][0], w[1] - l[i - 1][1], w[2] - l[i - 1][2]); path.push([...w, 1 - i / 14, 0, far]); }); }
      for (; n < 430 && y > -.08; n++) {
        vy -= 9.8 * DT; x += vx * DT; y += vy * DT; z += vz * DT; let hit = 0, touch = false;
        for (const r of o.rocks) {
          const e = gapTo(r, x, y, z); if (e >= (con > .2 ? .09 : 0)) continue; const h = .03;
          let nx = gapTo(r, x + h, y, z) - e, ny = gapTo(r, x, y + h, z) - e, nz = gapTo(r, x, y, z + h) - e; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q; if (e > 0 && ny < -.35) continue; touch = true;
          x -= nx * e; y -= ny * e; z -= nz * e; const vn = vx * nx + vy * ny + vz * nz;
          if (vn < 0) hit = Math.max(hit, -vn); vx -= nx * vn; vy -= ny * vn; vz -= nz * vn; if (-vn > 1.4) hits.push([x, y, z, nx, ny, nz, -vn]);
          vx = vx * .955 + (o.out[0] * 1.2 + (laneX - x) * 14) * DT; vy *= .955; vz = vz * .955 + (o.out[1] * 2.4 + (laneZ - z) * 4) * DT;
        }
        if (touch && free) { if (n - free.n > 7) segs.push({ ...free, T: (n - free.n) * DT, k: o.flux }); free = null; } else if (!touch && !free) free = { x, y, z, vx, vy, vz, n };
        con += ((touch ? 1 : 0) - con) * .22; imp = Math.max(imp * .955, Math.min(1, hit / 4.5)); far += Math.hypot(vx, vy, vz) * DT; const ride = o.flux > .8 ? .065 : .085, w = [x, y, z]; // drawn just clear of every stone it touches
        for (let pass = 0; pass < 3; pass++) for (const q of o.rocks) { const e = gapTo(q, ...w); if (e >= ride) continue; const dx = w[0] - q.x, dy = (w[1] - q.y) / .64, dz = w[2] - q.z, m = Math.hypot(dx, dy, dz) || 1, k = (ride - e) * 1.05; w[0] += dx / m * k; w[1] += dy / m * k; w[2] += dz / m * k; }
        path.push([...w, con, imp, far]);
      }
      if (free && n - free.n > 7) segs.push({ ...free, T: (n - free.n) * DT, k: o.flux });
      lands.push([x, z, o.flux, o.id]); longest = Math.max(longest, far); paths.push(path);
    }
    if (o.flux < .2) return null;
    const P = [], A = [], B = [], I = [], s0 = Math.hypot(o.b[0] - o.a[0], o.b[2] - o.a[2]), gap = s0 / cols;
    const at = (j, i) => { const p = paths[j], d = i / ROWS2 * longest; let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m][5] <= d) lo = m; else hi = m; }
      const k = lo, t = clamp((d - p[k][5]) / Math.max(1e-5, p[k + 1][5] - p[k][5])); return p[k].map((v, c) => mix(v, p[k + 1][c], t)); };
    for (let i = 0; i <= ROWS2; i++) { const row = paths.map((_, j) => at(j, i)); row.forEach((p, j) => {
      const q = row[Math.min(cols, j + 1)], r = row[Math.max(0, j - 1)], wide = Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]) / gap / (j && j < cols ? 2 : 1);
      P.push(p[0], p[1], p[2]); A.push(j * gap * (o.rim ? 1.9 : 1) + o.seed * 7.3, p[5] + (o.beaten ? 1.4 : 0), p[3], p[4]); B.push(Math.min(j, cols - j) / cols * 2, Math.max(wide, Math.max(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2])) / Math.max(.3, gap * 5) * 4.4));
    }); }
    for (let i = 0; i < ROWS2; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1, far2 = (p, q) => Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]) > Math.max(.3, gap * 5); if (far2(a, a + 1) || far2(b, b + 1)) continue; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("a", new T.Float32BufferAttribute(A, 4)); g.setAttribute("b", new T.Float32BufferAttribute(B, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { t: fallT, tG: grab, tB: { value: burst }, res, mir: inMirror, lip: { value: o.rim ? o.beaten ? 1.4 : 0 : -9 }, ...lightU, flux: { value: o.flux }, mid: { value: cols * gap * (o.rim ? 1.9 : 1) / 2 + o.seed * 7.3 } }, defines: { HEAD: "(lip<-1.?5.:1.1)", RUSH: "5.2" }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `uniform float t,flux,lip; attribute vec4 a; attribute vec2 b; varying vec4 A; varying vec2 B; varying vec3 vW,vN; ${N2}
        void main(){ A=a; B=b; vN=normal; float g=sqrt(a.y+HEAD)*2.6-t*RUSH, loose=(1.-.7*a.z)*smoothstep(.3,3.,a.y), side=1.-smoothstep(0.,.7,b.x); vec3 p=position; p.z+=(1.-(1.-b.x)*(1.-b.x))*.38*step(.8,flux); // heaves and frays as it drops
          p.z+=((vn(vec2(a.x*1.3,g*.7))-.5)*.34+(vn(vec2(a.x*3.7,g*1.9))-.5)*.17+(vn(vec2(a.x*9.,g*4.2))-.5)*.07)*loose;
          p.x+=((vn(vec2(a.x*.8,g*.55+9.))-.5)*.2+(vn(vec2(a.x*2.6+4.,g*1.7))-.5)*(.1+.3*side))*loose;
          vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float t,mir,flux,lip,mid; uniform vec2 res; uniform sampler2D tG,tB; varying vec4 A; varying vec2 B; varying vec3 vW,vN; ${N2} ${AIR}
        vec4 bf(vec2 p){ vec4 a=texture2D(tB,p); return vec4(a.x,(a.yz-.5)*2.,a.w); }
        void main(){
          vec3 eye=cameraPosition-vW; float dist=length(eye); vec3 v=eye/dist, n=normalize(vN); if(dot(n,v)<0.) n=-n; n=normalize(n+v*.35);
          float round=(1.-B.x)*(1.-B.x)*sign(A.x-mid); n=normalize(n+vec3(round*.9,0.,0.));
          float far=A.y, g=sqrt(far+HEAD)*2.6, /* the great falls are already falling fast when they come into view */ go=t*RUSH, slide=A.z, hit=A.w, thinSheet=step(flux,.8), apron=step(-1.,lip);
          // layers of round, broken swells riding down at slightly different speeds
          vec2 p=vec2(A.x,(g-go)*1.1), w=(vec2(vn(p*.9),vn(p*.9+7.))-.5)*.22, q=p+w;
          vec4 n0=bf(q*vec2(.2,.055)), n1=bf(q*vec2(.5,.16)+.37), n2=bf(q*vec2(1.05,.5)+vec2(.3,-go*.1)), n3=bf(q*vec2(2.1,1.3)+vec2(.7,-go*.22)), n4=bf(q*vec2(4.3,3.1)+vec2(.2,-go*.5));
          vec2 sl=n0.yz*.3+n1.yz*.42+n2.yz*.5+n3.yz*.4; float crest=n0.x*.2+n1.x*.3+n2.x*.3+n3.x*.2, net=n1.w*.32+n2.w*.48+n3.w*.42+(crest-.35)*.9;
          vec3 tx=normalize(cross(vec3(0.,1.,0.),n)+1e-5), ty=cross(n,tx), gn=normalize(n-tx*sl.x*1.2-ty*sl.y*1.2); float nv=max(dot(gn,v),0.), F=.03+.97*pow(1.-nv,4.);
          vec3 L=airLight(vW), lit=L; for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-vW; lit+=lc[i]/(1.8+dot(d,d))*.3; } lit/=1.+.4*max(lit.g,lit.r);
          // clear water: cliff and cave show through it, bent by every swell
          vec3 thr=texture2D(tG,clamp(gl_FragCoord.xy/res+sl*vec2(.03,.022)*min(1.2,4./dist),.001,.999)).rgb; thr=mix(vec3(.03,.06,.07),thr,1.-mir);
          float up=clamp(sl.y*1.1+.1,0.,1.), dark=clamp(-sl.y*.9,0.,1.);
          vec3 wet=thr*vec3(.7,.83,.85)*(1.-.4*dark)+L*vec3(.05,.075,.085)*(.4+crest)+lit*vec3(.88,.96,1.)*(up*up*.5+.14*crest)+min(glaze(reflect(-v,gn),vW,L),vec3(2.))*(F*.8+.04)+lit*pow(max(0.,dot(gn,normalize(vec3(-.3,.75,.45)+v*.5))),30.)*1.2;
          // beaten white where it has fallen far, strikes stone, or meets the pool
          float foot=smoothstep(1.3,.1,vW.y+(n0.x-.45)*1.6), air2=clamp(.3+.3*smoothstep(1.,9.,far)+hit*.5+foot*.75+(n0.x-.42)*.75-thinSheet*.16+mix(.14,.42,apron),0.,1.25);
          // long plumes inside the fall: heavy cores of white, dark clear water between them
          vec4 c1=texture2D(tP,q*vec2(.16,.075)), c2=texture2D(tP,q*vec2(.42,.2)+vec2(.31,-go*.04)); float shadeP=texture2D(tP,(q+vec2(-.16,-.22))*vec2(.16,.075)).r, plumes=c1.r*.6+c2.r*.4, lean2=clamp(.5+(c1.r-shadeP)*2.4,0.,1.);
          air2+=(plumes-.42)*1.1; float white=smoothstep(.92-air2*.85,1.46-air2*.8,net);
          vec2 fs=sl*.8+n4.yz*.5; float face=clamp(.5+fs.y*.6+fs.x*.32,0.,1.), heap=smoothstep(.2,.65,n0.x*.55+n1.x*.45);
          vec3 foam=lit*(mix(vec3(.44,.54,.6),vec3(1.04,1.05,1.03),face*.7+heap*.4)*(.2+.42*face+.22*heap+.5*lean2*smoothstep(.15,.7,plumes))+.5*pow(face,6.))*1.5;
          vec3 col=mix(wet,foam,white*(.76+.22*air2));
          // no edge: it frays into strands and loose spray
          float rag=(n1.x-.4)*.7+(n2.x-.4)*.5+(n3.x-.4)*.25, tear=vn(vec2(A.x*3.1,g*.5-go*.5))*.6+vn(vec2(A.x*8.3,g*1.1-go*1.1))*.4, edge=smoothstep(.02,mix(.42,.3,apron),B.x*1.15-.12+rag*.62-(1.-apron)*(tear-.22)*.62), holes=smoothstep(.06,.34,crest+net*.35+slide*.2+hit*.3+foot*.4+(plumes-.4)*.5-thinSheet*.1); if(thinSheet>.5) holes*=smoothstep(.36,.6,vn(vec2(A.x*2.1,g*.35-go*.06))*.75+vn(vec2(A.x*5.7,g*.6-go*.2))*.35+foot*.2-apron*(.1-.08*smoothstep(2.,5.,far)));
          float al=edge*mix(holes,1.,.35)*mix(smoothstep(.2,.5,tear+plumes*.35+white*.3+hit*.3)*.6+.4,1.,apron)*mix(mix(.66,.34,apron),1.,white)*mix(1.,mix(.82,.96,apron),thinSheet)*smoothstep(4.2,2.,B.y+(n2.x-.4)*2.)*smoothstep(.02,.35,abs(dot(normalize(vN),v)))*smoothstep(.2,1.4,dist)*smoothstep(lip,lip+.35,A.y+(n1.x-.4)*.5);
          gl_FragColor=vec4(col,al); }` }));
    return on(m, 1, o.order || 5);
  };
  // Water spilling off the rim of one rock on to whatever lies below
  const spill = (r, below, id, turn, seed) => {
    const R = r.s, arc = (u) => turn + (u - .5) * (id ? 2.7 : 1.9), p = (u) => { const a = arc(u), q = R * cragR(Math.sin(a), -.05, Math.cos(a), r.o) * (id ? .97 : 1) + (id ? 0 : .06); return [r.x + Math.sin(a) * q, r.y - R * (.02 + .12 * Math.abs(noise(u * 6, seed, 1))), r.z + Math.cos(a) * q, Math.sin(a) * .34, -.5, Math.cos(a) * .34]; };
    // at the mouth it starts up on the ledge and slides over the lip
    const over = id ? null : (u) => Array.from({ length: 9 }, (_, i) => { const a = arc(u) + noise(u * 7, i * .4, seed) * .12 * (1 - i / 9), h = (.7 + .2 * noise(u * 5, seed, 1)) * (1 - i / 9), q = R * cragR(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h), r.o) + .06; return [r.x + Math.sin(a) * Math.cos(h) * q, r.y + Math.sin(h) * q * .8, r.z + Math.cos(a) * Math.cos(h) * q]; });
    stream({ id, a: p(0), b: p(1), rim: p, v: [0, 0], out: [Math.sin(turn), Math.cos(turn)], rocks: below, over, cols: 30, seed, flux: .62, beaten: .55, order: 4 });
  };
  built(.5);
  // ---- The falls within. Every drop is traced: it falls, strikes the rock, runs over it or flies off in spray, and falls again.
  // All drops are laid into one field, and where they crowd together that field is one body of clear water ----
  const sea = { value: null }, solid = { value: null }, haze = { value: .055 }, pj = { value: 1 }, drops = new T.Scene(), springs = [];
  const spring = async ({ id, x, y, z, w, rocks, n, copies, big = 1 }) => {
    let sd = 71 + id * 3701; const r = (a = 0, b = 1) => a + (b - a) * ((sd = (sd * 48271) % 2147483647) / 2147483647), bell = () => (r() + r() + r() - 1.5) / 1.5;
    const S = 64, D = new Uint16Array(S * n * 4), half = T.DataUtils.toHalfFloat, one = [], two = [], step = .012, strands = id > 2 ? [[.1, .62, .62], [-.78, .42, .2], [1.02, .3, .13], [-1.5, .12, .05]] : [[0, .36, .52], [-.86, .13, .17], [.8, .17, .2], [1.45, .07, .07], [-1.45, .05, .04]]; let fx = 0, fz = 0, got = 0;
    for (let i = 0; i < n; i++) {
      let k = 0, u = r(); while (k < strands.length - 1 && u > strands[k][2]) u -= strands[k++][2]; // most of it comes down together, a little finds its own way
      const mid = x + w * strands[k][0], lane = mid + w * bell() * strands[k][1] * 1.6; let px = lane, py = y + r(0, .06), pz = z + r(-.05, .05), vx = 0, vy = -.6, vz = r(0, .22), spray = 0, wet = 0, down = 0; const P = [];
      for (let q = 0; q < 380; q++) {
        vy -= 9.8 * step; if (!spray) vx += (mid + (lane - mid) * .5 + noise(py * 1.3, k * 5.1, id) * .3 * w - px) * 14 * step - vx * 2.5 * step; px += vx * step; py += vy * step; pz += vz * step; let on = 0;
        for (const o of rocks) {
          const e = gapTo(o, px, py, pz); if (e > .014) continue; const h = .02; let nx = gapTo(o, px + h, py, pz) - e, ny = gapTo(o, px, py + h, pz) - e, nz = gapTo(o, px, py, pz + h) - e; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
          px -= nx * (e - .014); py -= ny * (e - .014); pz -= nz * (e - .014); const vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) continue; on = 1;
          const fly = vn < -1.4 && !spray && r() < .09, up = fly ? 1 + r(.1, .42) : 1, kick = -vn * (fly ? .3 : vn < -.9 ? .05 : 0); if (fly) spray = 1;
          vx += -nx * vn * up + bell() * kick; vy += -ny * vn * up + (fly ? r(0, .3) * -vn : 0); vz += -nz * vn * up + (bell() * .7 + .35) * kick; if (vn < -1 && !fly) { const k = id > 2 ? .38 : .72; vx = vx * k + bell() * (id > 2 ? .75 : .2); vy *= k; vz *= k; } // a blow against rock takes the speed out of it, and it leaves the lip at a walk
        }
        if (on) { const f = Math.exp(-(spray ? 1.5 : 5.5) * step), g = lane + noise(py * 1.7, k * 5.1, id) * .5 * w; vx = spray ? vx * f : mix(vx, (g - px) * 5, .16); vy *= f; vz = vz * f + .8 * step; }
        wet += (on - wet) * .3; P.push([px - x, py - y, pz - z, spray ? -.6 : wet]);
        if (py < -.03) { if (!down) { down = 1; fx += px; fz += pz; got++; if (r() < .7) { spray = 1; py = 0; vy = r(.4, 1.9); vx = bell() * .75; vz = bell() * .75 + .15; continue; } } break; }
      }
      for (let q = 0; q < S; q++) { const e = q / (S - 1) * (P.length - 1), a = Math.floor(e), b = Math.min(P.length - 1, a + 1); for (let c = 0; c < 4; c++) D[(i * S + q) * 4 + c] = half(c === 3 && P[a][3] < 0 !== P[b][3] < 0 ? P[b][3] : mix(P[a][c], P[b][c], e - a)); }
      const size = (.0062 + .0098 * Math.pow(r(), 2.4)) * big; // neighbours come down together, so the water arrives in folds and surges, torn open between them
      for (let c = 0; c < copies; c++) { one.push((i + .5) / n, (c + .5 + noise(lane * 5.2 / big, c * .83, id * 3) * 1.15 + r(-.2, .2)) / copies + 1, size * r(.6, 1.2) * clamp(1.05 + 2.3 * noise(lane * 6.5 / big, c * .62, id * 3 + 9), .22, 1.8), P.length * step); two.push(bell() * .024 * big, bell() * .02 * big, r(), r()); }
      if (i % 200 === 199) await pause();
    }
    landings[id - 1].set(fx / got, fz / got);
    const paths = new T.DataTexture(D, S, n, T.RGBAFormat, T.HalfFloatType); paths.minFilter = paths.magFilter = T.LinearFilter; paths.needsUpdate = true;
    const q = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.setAttribute("k", new T.InstancedBufferAttribute(new Float32Array(one), 4)); g.setAttribute("j", new T.InstancedBufferAttribute(new Float32Array(two), 4)); g.instanceCount = one.length / 4;
    const uniforms = { t: fallT, tT: { value: paths }, org: { value: new T.Vector3(x, y, z) }, res, tD: solid, ...lightU }, vertexShader = `uniform sampler2D tT; uniform float t; uniform vec3 org; uniform vec2 res; attribute vec4 k,j; varying vec2 u; varying vec4 q; varying vec3 w3;
      vec4 at(float s){ return texture2D(tT,vec2((clamp(s,0.,1.)*${S - 1}.+.5)/${S}.,k.x)); }
      void main(){ float l=fract(t/k.w+k.y), e=.018/k.w; vec4 a=at(l), b=at(l+e), c0=at(l-e); vec3 v=(b.xyz-c0.xyz)/(min(1.,l+e)-max(0.,l-e))/k.w; float film=max(a.w,0.), spray=clamp(-a.w*1.7,0.,1.), fell=smoothstep(.02,.4,l);
        vec3 w=org+a.xyz+vec3(j.x,0.,j.y)*(.35+.65*fell)*(1.-.5*film); w.y+=(j.z-.5)*.05*(1.-film); w3=w;
        float bulk=step(.62,j.w)*(1.-spray), R=k.z*mix(1.,.24+.3*j.w*j.w,spray)*(1.+1.9*bulk)*(1.+.5*film)*smoothstep(0.,.03,l)*smoothstep(1.,.975,l); vec4 c=viewMatrix*vec4(w,1.); R*=smoothstep(.5,1.35,-c.z); vec3 d=(viewMatrix*vec4(v,0.)).xyz; float px=-c.z/(projectionMatrix[1][1]*res.y*.5), afar=smoothstep(2.,6.,-c.z), R2=max(R*(1.+.35*afar*(1.-spray)),px*1.3);
        vec2 dir=d.xy+vec2(0.,-1e-3); float fast=length(dir); dir/=fast; float lng=R2*(1.+(.12+.7*bulk)*(1.-spray)*smoothstep(.4,3.,fast))+fast*mix(.0042+.013*bulk+.007*j.z*j.z*j.z+(.002+.006*j.z*j.z)*afar,.0032,spray); // stretched by its own speed, as falling water is
        c.xy+=dir*position.y*2.*lng+vec2(-dir.y,dir.x)*position.x*2.*R2; u=position.xy*2.; q=vec4(-c.z,min(1.,R*R/(R2*R2))*mix(1.,.34,bulk),spray,film); gl_Position=projectionMatrix*c; }`;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms, vertexShader, side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor,
      fragmentShader: "uniform sampler2D tD; uniform vec2 res; varying vec2 u; varying vec4 q; void main(){ float r=dot(u,u); if(r>1.) discard; float s=texture2D(tD,gl_FragCoord.xy/res).a; if(s>1.&&q.x>s-.97) discard; r=1.-r; float f=r*r*q.y; gl_FragColor=vec4(1.,q.x,q.z,q.w)*f; }" })); m.frustumCulled = false; drops.add(m);
    // its likeness in the pool below: soft dabs are enough
    const likeness = on(new T.Mesh(g, new T.ShaderMaterial({ uniforms, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader, fragmentShader: `varying vec2 u; varying vec4 q; varying vec3 w3; ${AIR} void main(){ float r=dot(u,u); if(r>1.) discard; r=1.-r; vec3 L=airLight(w3); gl_FragColor=vec4(dot(L,vec3(.35,.5,.15))*vec3(.6,.7,.72),r*r*.14*q.y*smoothstep(3.1,2.4,w3.y)); }` })), 1, 5);
    // the body of water itself
    const tall2 = y + .3, body = on(new T.Mesh(new T.PlaneGeometry(16, tall2 + 3), new T.ShaderMaterial({ uniforms: { t: fallT, sea, haze, tG: grab, res, calmer: { value: id > 2 ? .62 : 1 }, top: { value: id > 1 ? id > 2 ? 3.7 : 2.95 : 2.6 }, ...lightU }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: "varying vec3 vR; void main(){ vec4 w=modelMatrix*vec4(position,1.); vR=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }",
      fragmentShader: `uniform sampler2D sea,tG; uniform vec2 res; uniform float t,top,calmer,haze; varying vec3 vR; ${N2} ${AIR}
        void main(){ vec2 uv=gl_FragCoord.xy/res; vec4 s=texture2D(sea,uv); float f=s.x; if(f<.04) discard;
          float z=s.y/f, afar=smoothstep(2.,6.,z), // near, every drop is its own; from further off they are streams that part and close again
             white=s.z/f, film=s.w/f, pm=projectionMatrix11*res.y*.5/z; vec3 P=cameraPosition+vR*(z/dot(vR,-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)));
          vec2 e=mix(1.25,1.7,afar)/res, g=vec2(texture2D(sea,uv+vec2(e.x,0.)).x-texture2D(sea,uv-vec2(e.x,0.)).x,texture2D(sea,uv+vec2(0.,e.y)).x-texture2D(sea,uv-vec2(0.,e.y)).x)*.5/mix(1.25,1.7,afar)/(f*.62+.16);
          vec2 rp=P.xz*vec2(48.,48.); float r1=vn(vec2(rp.x+rp.y,P.y*6.+t*15.)), r2=vn(vec2(rp.x*1.7-rp.y+9.,P.y*11.+t*24.)); vec3 nV=normalize(vec3(-g*pm*mix(.0135,.01,film)*mix(1.,.7,afar)+(vec2(r1,r2)-.5)*0.22*(1.-afar*.6),1.)), n=normalize((vec4(nV,0.)*viewMatrix).xyz), v=-normalize(vR); float nv=max(dot(n,v),0.), F=.02+.98*pow(1.-nv,5.), rim=pow(1.-nv,1.7);
          // clear through and through: the rock behind it, turned about by every fold, and each flame caught as a hard glint or gathered at the far edge of a drop
          vec3 glint=vec3(0.), soft=vec3(0.), bent=normalize(-v-n*.62); for(int i=0;i<${LIT};i++){ vec3 d=lp[i]-P; float q=dot(d,d), k=1./(1.3+q*.55); d/=sqrt(q+.01); float h=max(0.,dot(n,normalize(d+v))), th=max(0.,dot(bent,d)); glint+=lc[i]*k*(pow(h,mix(420.,260.,afar))*mix(12.,2.4,afar)+pow(th,70.)*.6); soft+=lc[i]*k*(.25+.75*max(0.,dot(n,d))); }
          float deep=smoothstep(.4,3.,f), up=max(0.,n.y); vec3 fire=vec3(1.,.86,.66); float gl=dot(glint,vec3(.35,.5,.15)); glint*=1.15/(1.15+gl); // a glint keeps the colour of the flame it mirrors: never so bright that it burns out to white, which would make the water look like falling light soft=dot(soft,vec3(.35,.5,.15))*vec3(.95,.8,.62); // light caught inside the water takes the colour of the fire that gives it
          vec2 to=uv-nV.xy*vec2(.24,.2)/max(z,1.); vec3 thr=vec3(texture2D(tG,clamp(to-nV.xy*.004,.001,.999)).r,texture2D(tG,clamp(to,.001,.999)).g,texture2D(tG,clamp(to+nV.xy*.004,.001,.999)).b);
          vec3 col=thr*mix(vec3(.97,1.,1.),vec3(.5,.56,.56),deep)*(1.-.5*F-.25*rim)+soft*(.006+.016*deep+.02*rim*rim+white*.05)+glint*(.35+.65*F)*calmer;
          float a=smoothstep(mix(.12,.05,afar),mix(.34,1.15,afar),f)*mix(1.,.72,film)*mix(.02,1.,smoothstep(top+.3,top-.55,P.y+(vn(P.xy*3.)-.5)*.5))*exp(-haze*haze*z*z); gl_FragColor=vec4(col,a); }`.replace("projectionMatrix11", "pj") })), 1, 5);
    body.material.fragmentShader = body.material.fragmentShader.replace("uniform float t,top,", "uniform float t,top,pj,"); body.material.uniforms.pj = pj; body.position.set(x, tall2 / 2 - 1.4, z + .3);
    springs.push({ m, body, likeness, d: -z, at: { x, y, z, w } });
  };
  {
    // At the mouth: one great curtain of water, heavy at both sides and thin before the way in, so that the torches glow through it
    [[-4.5, .1, 5.3, 1, 81], [-3.3, .02, 5, .48, 95], [-2.6, 0, 4.3, .34, 99], [2.8, .02, 4.4, .48, 97], [3.6, -.04, 5.3, .34, 89], [4.7, .12, 5.9, 1.05, 84], [6.3, .2, 5, 1.1, 92], [-6.2, .2, 4.8, 1.1, 87]].forEach((q) => ledge(...q, 1));
    stream({ id: 0, a: [-4.6, 12.6, 3.3], b: [4.6, 12.6, 3.3], fan: 1.6, v: [0, .1], out: [0, 1], rocks: [], cols: 60, seed: 9.6, flux: .19, order: 4 });
    for (let i = 0; i < 90; i++) { const e = i % 3 ? (i % 2 ? 1 : -1) * rnd(2.4, 5.8) : rnd(-2.4, 2.4); lands.push([e, 3.4 + rnd(-.5, .7), 1, 0]); hits.push([e, .04, 3.5 + rnd(-.4, .6), rnd(-.3, .3), .9, rnd(0, .5), i % 3 ? rnd(4, 7) : 3.2]); }
    torrent = await (async () => { // every clump of it falls on its own path: it gathers speed, strikes the shoulders of the cliff, fans out below them and tears apart
      let sd = 9173; const r = (a = 0, b = 1) => a + (b - a) * ((sd = (sd * 48271) % 2147483647) / 2147483647), bell = () => (r() + r() + r() - 1.5) / 1.5;
      const S = 64, n = small ? 560 : 1100, D = new Uint16Array(S * n * 4), half = T.DataUtils.toHalfFloat, step = .02, TOP = 16.5, one = [], two = [];
      // most comes down at the two sides, the rest in narrow falls before the mouth
      const lanes = [[-3.55, .75, .3], [3.6, .8, .31], [-2.45, .3, .06], [2.35, .28, .06], [-1.55, .16, .055], [-.75, .13, .045], [-.1, .2, .065], [.7, .12, .045], [1.45, .17, .06]];
      const knobs = Array.from({ length: 34 }, (_, i) => { const q = i % 5 ? (i % 2 ? 1 : -1) * r(1.9, 4.7) : r(-1.9, 1.9); return [q, r(1.2, 13.5), r(.28, .8) * (i % 5 ? 1 : .6), r(.25, .8)]; });
      for (let i = 0; i < n; i++) {
        let k = 0, u = r(); while (k < lanes.length - 1 && u > lanes[k][2]) u -= lanes[k++][2];
        const big = k < 2, x0 = lanes[k][0] + bell() * lanes[k][1] * 1.5; let x = x0, y = TOP, z = 3.05 + bell() * .22, vx = 0, vy = -5.5, vz = r(0, .16); const P = [], met = new Set();
        for (let q = 0; q < 260; q++) {
          vy -= (9.8 - .075 * vy * vy) * step; vx += (noise(x * 1.3, y * .7, i % 7) * 1.4 - vx * .5) * step; x += vx * step; y += vy * step; z += vz * step; P.push([x, y - 8, z - 3.4, clamp(P.length ? P[P.length - 1][3] * .985 : 0)]);
          knobs.forEach(([kx, ky, kr, hard], j) => { if (met.has(j) || y > ky || y < ky - .5) return; met.add(j); const d = (x - kx) / kr; if (Math.abs(d) > 1 || r() > .35 + hard * .6) return; const blow = 1 - d * d; vy *= 1 - .62 * hard * blow; vx += d * r(.5, 1.5) * hard + bell() * .55 * hard; vz += r(.05, .6) * hard * blow; P[P.length - 1][3] = Math.min(1, .35 + blow * hard); });
          if (y < -.05) break;
        }
        for (let q = 0; q < S; q++) { const e = q / (S - 1) * (P.length - 1), a = Math.floor(e), b = Math.min(P.length - 1, a + 1); for (let c = 0; c < 4; c++) D[(i * S + q) * 4 + c] = half(mix(P[a][c], P[b][c], e - a)); }
        const life = P.length * step, m = small ? 34 : 60; for (let c = 0; c < m; c++) { // neighbours come down together, so the water arrives in surges with gaps torn between them
          const body = c % (small ? 4 : 10) === 0 ? 1 : 0; one.push((i + .5) / n, (c + noise(x0 * 2.1, c * 22 / m, 5) * m * (small ? .06 : .085) + r(-.5, .5)) / m + 1, life, body); two.push(bell() * (big ? .16 : .07), bell() * .12, r(), r()); }
        if (i % 200 === 199) await pause();
      }
      const paths = new T.DataTexture(D, S, n, T.RGBAFormat, T.HalfFloatType); paths.minFilter = paths.magFilter = T.LinearFilter; paths.needsUpdate = true;
      const q = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.setAttribute("k", new T.InstancedBufferAttribute(new Float32Array(one), 4)); g.setAttribute("j", new T.InstancedBufferAttribute(new Float32Array(two), 4)); g.instanceCount = one.length / 4;
      return on(new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: fallT, tT: { value: paths }, res, ...lightU }, transparent: true, depthWrite: false, side: T.DoubleSide,
        vertexShader: `uniform sampler2D tT; uniform float t; uniform vec2 res; attribute vec4 k,j; varying vec2 u; varying vec3 c; varying float o,sd,body; ${AIR}
          vec4 at(float s){ return texture2D(tT,vec2((clamp(s,0.,1.)*${S - 1}.+.5)/${S}.,k.x)); }
          void main(){ float ph=t/k.z+k.y, l=fract(ph), e=.012/k.z; body=k.w; sd=j.z*37.+floor(ph)*1.7+j.w*11.; vec4 a=at(l), b=at(l+e), p0=at(l-e); vec3 v=(b.xyz-p0.xyz)/(min(1.,l+e)-max(0.,l-e))/k.z;
            float open=smoothstep(.05,.9,l); vec3 w=vec3(0.,8.,3.4)+a.xyz+vec3(j.x,0.,j.y)*(.35+1.1*open); vec3 C=(viewMatrix*vec4(w,1.)).xyz, d=(viewMatrix*vec4(v,0.)).xyz; vec2 dir=d.xy+vec2(0.,-1e-3); float fast=length(dir); dir/=fast;
            float px=-C.z/(projectionMatrix[1][1]*res.y*.5), R=mix(mix(.0026,.0082,j.w*j.w*j.w),mix(.07,.2,j.z)*(.6+1.*open),body), R2=max(R,px*.62), L=mix(R2*1.3+fast*mix(.004,.02,j.z*j.z),R*mix(3.4,6.5,j.w),body);
            C.xy+=dir*position.y*2.*L+vec2(-dir.y,dir.x)*position.x*2.*R2; u=position.xy*2.;
            o=mix(mix(.35,.95,j.z)*min(1.,.12+R*R/(R2*R2)*1.5),mix(${small ? '.16,.55' : '.16,.58'},j.z*j.z)*(.7+.8*a.w),body)*smoothstep(0.,.05,l)*smoothstep(1.,.965,l)*smoothstep(.5,2.6,-C.z); if(o<.004) C.z=1.; // a clump too close or too faint to see is not drawn at all
            vec3 A=airLight(w); c=dot(A,vec3(.35,.5,.15))*mix(vec3(.26,.43,.68),vec3(.96,1.1,1.27),mix(j.w,clamp(fract(j.w*7.3)*.85+.4*a.w,0.,1.),body)); for(int i=0;i<${LIT};i++){ vec3 q=lp[i]-w; c+=lc[i]*vec3(1.,.82,.62)*.09/(1.4+dot(q,q)); } gl_Position=projectionMatrix*vec4(C,1.); }`,
        fragmentShader: `varying vec2 u; varying vec3 c; varying float o,sd,body; ${AIR} void main(){ if(body<.5){ float r=dot(u,u); if(r>1.) discard; r=1.-r; gl_FragColor=vec4(c*1.2,r*sqrt(r)*o); return; }
            vec2 q=vec2(u.x,-u.y); vec4 a=texture2D(tP,q*vec2(.085,.06)+vec2(sd*.37,sd*.61)); q.x+=(a.g-.5)*.22; vec4 b=texture2D(tP,q*vec2(.3,.14)+vec2(sd*.83,sd*.29)); float w1=texture2D(tL,q*vec2(.17,.075)+vec2(sd*.17,sd*.41)).r, w2=texture2D(tL,q*vec2(.4,.16)+vec2(sd*.53,sd*.23)).r, fine=texture2D(tP,q*vec2(1.1,.34)+sd*.17).r;
            float r=length(vec2(u.x,u.y*(u.y>0.?1.:1.2))), mass=smoothstep(.35,1.2,(1.-r)*1.15+(a.r-.45)*.8+(b.r-.42)*.7), web=smoothstep(.35,.85,w1*.75+w2*.6+(b.r-.4)*.3)*smoothstep(1.,.45,r); // a soft heart, and bright threads torn out of it
            float e=mass*(.02+.6*fine*fine)+web*web*(.3+1.1*fine)*(.35+mass); if(e<.01) discard; gl_FragColor=vec4(c*(.45+.4*b.r+.8*web),min(1.,e)*o*smoothstep(1.,.75,r)); }` })), 2, 4);
    })();
    // Inside: water breaks from the dark of the roof, falls on a shelf of rock, leaves its lip and falls again
    for (const [i, f] of FALLS.entries()) {
      const s = i ? 1 : -1, K = [ledge(f.x + s * .1, i ? 2.55 : 2.2, f.z - .42, .78, 141 + i * 3), ledge(f.x + s * .22, i ? .85 : .62, f.z + .1, .92, 101 + i * 7), ledge(f.x + s * .75, .3, f.z + .62, .55, 119 + i), ledge(f.x - s * .62, .12, f.z + .72, .42, 123 + i)];
      ledge(f.x + s * .55, 1.55, f.z - .75, 1.05, 131 + i); ledge(f.x - s * .5, 1.2, f.z - .8, .9, 145 + i); ledge(f.x + s * .62, f.y + .15, f.z - .15, .5, 151 + i, 1); ledge(f.x - s * .6, f.y + .3, f.z - .05, .46, 155 + i, 1);
      banks.push(i ? [K[3], .02, 0, 2.5] : [K[1], -.5, .55, 3.9]);
      await spring({ id: i + 1, x: f.x, y: f.y + .3, z: f.z - .16, w: .34, rocks: K, n: small ? 320 : 640, copies: small ? 30 : 50 });
    }
    // The cavern: the tallest, down three steps into the tarn
    const cx = lampX - 3.7, cz = lampZ - 1.8, top2 = wall(LAMP_D + 1.5, Math.PI * .68).y, K = [ledge(cx - .3, 3.2, cz - .5, 1.05, 151), ledge(cx - .15, 1.35, cz + .02, 1.15, 157), ledge(cx + .35, .2, cz + .7, .95, 163), ledge(cx + 1.25, 0, cz + .75, .55, 168)];
    ledge(cx + .5, 2.3, cz - 1, 1.3, 171); ledge(cx - .9, 2.1, cz - .8, 1.15, 173);
    await spring({ id: 3, x: cx - .2, y: top2 + .3, z: cz - .3, w: .5, rocks: K, n: small ? 340 : 760, copies: small ? 30 : 54, big: 1.25 });
    const bits = [[], []]; [...FALLS.map((f, i) => [f.x + (i ? .2 : -.2), f.z + .15, 1.05]), [cx - .1, cz + .4, 1.55], [-3.9, 2, 1.7], [3.9, 2.1, 1.7]].forEach(([x, z, w], k) => { for (let i = 0; i < 13; i++) {
      const h = (n) => { const v = Math.sin(k * 91.7 + i * 47.3 + n * 19.1) * 43758.5453; return v - Math.floor(v); }, a = h(1) * Math.PI * 2, d = w * (.8 + h(2) * .65), q = .1 + h(3) * h(4) * .34, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d;
      bits[i % 2].push({ x: X, y: Math.max(ground(X, Z), -.16) + q * .12, z: Z, s: q, ry: h(5) * 6, rx: (h(6) - .5) * .9 });
    } });
    bits.forEach((l, i) => many(crag(small ? 3 : 7, .8, 301 + i * 9), dryMat, l, true));
  }

  built(.73);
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
    cards([P, V, K], [3, 3, 4], { t: fallT }, `uniform float t; attribute vec3 p0,v0; attribute vec4 k; varying vec2 u; varying vec3 c; varying float o,sd; ${AIR}
      void main(){ float s=fract(t/k.x+k.y)*k.x, age=s/k.x; vec3 w=p0+v0*s-vec3(0.,4.9*s*s,0.), sp=v0-vec3(0.,9.8*s,0.); vec3 A=(viewMatrix*vec4(w,1.)).xyz, d=(viewMatrix*vec4(sp,0.)).xyz; float fast=length(d);
        vec3 dir=d/max(fast,.01), side=normalize(cross(dir,A)); float sz=k.z*(.5+1.1*s); vec3 p=A+dir*position.y*(sz*2.1+fast*.02)+side*position.x*sz; u=position.xy*2.; sd=k.y*37.+floor(t/k.x+k.y);
        o=k.w*smoothstep(0.,.12,age)*smoothstep(1.,.86,age)*smoothstep(.12,.5,s)*smoothstep(.9,3.2,-A.z); c=airLight(w); gl_Position=projectionMatrix*vec4(p,1.); }`,
      `varying vec2 u; varying vec3 c; varying float o,sd; ${AIR} void main(){ vec2 q=vec2(u.x,-u.y)*vec2(.07,.05)+vec2(sd*.37,sd*.61); vec4 a=texture2D(tP,q), b=texture2D(tP,q*2.3); float r=length(u*vec2(1.,.9)), grain=b.g*.5+b.b*.5;
        float e=smoothstep(.25,.95,(1.-r)*1.15+(a.r-.45)*.6+(grain-.4)*.75); if(e<.01) discard; gl_FragColor=vec4(c*mix(vec3(.5,.6,.68),vec3(.98),a.r*.5+grain*.6)*(.55+.45*a.r),e*o); }`, 6);
  }

  // ---- At the mouth every drop flies on its own path, drawn as the short streak an eye would see; inside, only the roof drips ----
  {
    const G = 9.8, flying = (pace, fill) => {
      const P = [], V = [], K = []; fill((x, y, z, vx, vy, vz, life, sz, br) => { P.push(x, y, z); V.push(vx, vy, vz); K.push(life, rnd(), sz, br); });
      cards([P, V, K], [3, 3, 4], { t: pace }, `uniform float t; uniform vec2 res; attribute vec3 p0,v0; attribute vec4 k; varying vec2 u; varying vec3 c; varying float o; ${AIR}
        void main(){ float s=fract(t/k.x+k.y)*k.x; vec3 w=p0+v0*s-vec3(0.,4.9*s*s,0.), sp=v0-vec3(0.,9.8*s,0.);
          vec3 A=(viewMatrix*vec4(w,1.)).xyz, B=(viewMatrix*vec4(w-sp*.0035,1.)).xyz; float px=2.2*-A.z/(projectionMatrix[1][1]*res.y), sz=max(k.z,px*.5);
          vec3 dir=normalize(A-B+vec3(0.,-1e-4,0.)), side=normalize(cross(dir,A)); vec3 p=mix(B,A,position.y+.5)+dir*position.y*sz*2.+side*position.x*sz*2.; u=position.xy*2.;
          o=step(0.,w.y)*mix(smoothstep(2.7,2.1,w.y),1.,smoothstep(-8.,-3.,w.z))*min(1.,k.z/sz*1.3)*smoothstep(.6,4.,-A.z)*smoothstep(24.,12.,-A.z); c=airLight(w)*min(1.25,k.w); gl_Position=projectionMatrix*vec4(p,1.); }`,
      "varying vec2 u; varying vec3 c; varying float o; void main(){ float r=dot(u,u); if(r>1.) discard; vec3 n=vec3(u,sqrt(1.-r)); float rim=pow(1.-n.z,2.), sp=pow(max(0.,dot(n,normalize(vec3(-.4,.65,.8)))),24.); gl_FragColor=vec4(c*(vec3(.1,.16,.18)+vec3(.5,.6,.64)*rim+vec3(.35,.42,.45)*smoothstep(.2,-.9,u.y)+sp*1.6),smoothstep(1.,.7,r)*o*(.62+.38*max(rim,sp))); }", 6);
    }, n = (k) => Math.round(k * (small ? .38 : 1)), front = segs.filter((s) => s.z > -3), struck = hits.filter((h) => h[2] > -3), pool2 = lands.filter((l) => !l[3]);
    flying(fallT, (drop) => {
      for (let i = 0; i < n(1000); i++) { const s = pick(front); drop(s.x + rnd(-.16, .16), s.y, s.z + rnd(-.1, .25), s.vx + rnd(-.3, .3), s.vy, s.vz + rnd(-.1, .35), s.T, rnd(.003, .01), rnd(.8, 1.3)); }
      for (let i = 0; i < n(900); i++) { const h = pick(struck), f = Math.min(1, h[6] / 8), v = rnd(.5, 3.4) * (.45 + .6 * f); drop(h[0], h[1] + .03, h[2], h[3] * v + rnd(-.9, .9), h[4] * v + rnd(0, .9), h[5] * v + rnd(-.5, 1), rnd(.35, .8), rnd(.003, .012), rnd(.8, 1.3)); }
      for (let i = 0; i < n(900); i++) { const l = pick(pool2); if (rnd() > l[2] + .2) continue; const a = rnd(0, 6.283), v = rnd(.15, 1.3), up = rnd(.7, 2.6); drop(l[0] + rnd(-.15, .15), .02, l[1] + rnd(-.15, .15), Math.cos(a) * v, up, Math.sin(a) * v, up / G * 2.05 + rnd(0, .2), rnd(.003, .01), rnd(.8, 1.3)); }
    });
    flying(dripT, (drop) => drips.forEach(([x, y, z]) => drop(x, y, z, 0, 0, 0, Math.sqrt(2 * y / G) + rnd(1, 4), .005, 1)));
  }

  // ---- Spray where the entrance falls strike rock and pool: slow puffs that climb, spread and thin out ----
  {
    const P = [], V = [], K = [], puff = (x, y, z, nx, nz, s, sp, o) => { P.push(x, y, z); V.push(nx, .5, nz); K.push(sp, rnd(), o, s); };
    const strong = hits.filter((h) => h[6] > 3 && h[2] > -3), feet = lands.filter((l) => !l[3] && l[2] > .5);
    for (let i = 0; i < (small ? 30 : 76); i++) { const h = pick(strong); puff(h[0], h[1], h[2] + .05, h[3] * .5 + rnd(-.2, .2), h[5] * .5 + rnd(0, .4), rnd(.4, 1) * Math.min(1.3, h[6] / 6), rnd(.6, 1.2), .24); }
    for (let i = 0; i < (small ? 26 : 60); i++) { const l = pick(feet); puff(l[0], .03, l[1] + .1, rnd(-.5, .5), rnd(0, .7), rnd(.9, 1.9), rnd(.3, .6), .42); }
    // where the two entrance falls meet the pool: low, thick white
    for (let i = 0; i < (small ? 40 : 110); i++) { const l = pick(feet); puff(l[0] + rnd(-.2, .2), -.05, l[1] + rnd(-.05, .3), rnd(-.45, .45), rnd(.05, .6), rnd(.35, .95), rnd(.6, 1.2), rnd(.4, .75)); }
    cards([P, V, K], [3, 3, 4], { t: fallT }, `uniform float t; attribute vec3 p0,v0; attribute vec4 k; varying vec2 u; varying vec3 c; varying float o,s,l; ${AIR}
        void main(){ float q0=t*k.x*2.+k.y; l=fract(q0); s=k.y*40.+floor(q0)*3.; u=position.xy*2.; vec3 w=p0+vec3(v0.x*l+sin(s)*.2*l,(.15+l*.75)*k.w*.6,v0.z*l); vec4 q=viewMatrix*vec4(w,1.);
          o=k.z*smoothstep(0.,.12,l)*pow(1.-l,1.6)*smoothstep(.7,2.8,-q.z); c=airLight(w)*1.25; q.xy+=position.xy*k.w*(.5+1.1*l); gl_Position=projectionMatrix*q; }`,
      `uniform float t; varying vec2 u; varying vec3 c; varying float o,s,l; ${N2} void main(){ float r=length(u), n=vn(u*2.1+s-vec2(0.,t*1.6))*.55+vn(u*5.3+s*1.7-vec2(0.,t*2.9))*.3+vn(u*12.+s)*.15; float e=smoothstep(1.,.1,r+(n-.5)*.9); gl_FragColor=vec4(c*vec3(.85,.94,1.)*(.5+.7*n),e*o*smoothstep(.2,.75,n+.12)); }`, 7);
  }

  // ---- Sunbeams slanting through the spray at the mouth ----
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.PlaneGeometry(1.8 + (i % 3) * .9, 15), new T.ShaderMaterial({ uniforms: { t: time, o: { value: i * 1.7 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: "varying vec2 u; varying float d; void main(){ u=uv; vec4 c=modelViewMatrix*vec4(position,1.); d=-c.z; gl_Position=projectionMatrix*c; }",
      fragmentShader: `uniform float t,o; varying vec2 u; varying float d; ${N2} void main(){ float x=abs(u.x-.5)*2., n=vn(vec2(u.x*3.+o,t*.22+o))*.7+vn(vec2(u.x*7.,u.y*5.-t*.3+o))*.5; gl_FragColor=vec4(vec3(1.,.95,.82)*pow(max(0.,1.-x),2.2)*n*smoothstep(0.,.3,u.y)*smoothstep(1.,.7,u.y)*smoothstep(2.5,8.,d)*.035,1.); }` }));
    m.position.set(-2.6 + i * 1.25, 5.4, 3 - (i % 2) * .9); m.rotation.z = -.42 + (i % 3) * .03; on(m, 2, 7);
  }
  // the depth of the forest is mist (mist, under Light), drawn by how far off each thing stands: no panel stands before the falls

  const pts = (n, f) => {
    const g = new T.BufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) f(i, a, b, p);
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("a", new T.BufferAttribute(a, 4)); g.setAttribute("b", new T.BufferAttribute(b, 4)); return g;
  };
  const px = { value: 1 };
  const cloud = (geo, v, f, glow) => on(new T.Points(geo, new T.ShaderMaterial({ uniforms: { t: time, px }, transparent: true, depthWrite: false, blending: glow ? T.AdditiveBlending : T.NormalBlending, vertexShader: v, fragmentShader: f })), 2, 6);

  // Mist: big soft cards that drift outside, before the mouth. None hangs in the cave
  const fogs = []; for (let i = 0; i < (small ? 12 : 24); i++) fogs.push([rnd(-6, 6), rnd(.2, 2.4), rnd(.4, 5.5), rnd(2.2, 4.4), .07]);
  const seedMist = seed; seed = 78;
  for (let i = 0; i < (small ? 16 : 34); i++) { rnd(); rnd(); rnd(); rnd(); rnd(); } // (once, flat cards of mist lay between the trees: the forest's mist is now drawn with its depth)
  for (let i = 0; i < (small ? 5 : 9); i++) fogs.push([rnd(-5, 5), rnd(4, 11), rnd(3.5, 7), rnd(5, 9), .06]); // spray rising round the falls
  seed = seedMist;
  {
    const q = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position;
    g.setAttribute("a", new T.InstancedBufferAttribute(new Float32Array(fogs.flatMap((f) => f.slice(0, 4))), 4)); g.setAttribute("k", new T.InstancedBufferAttribute(new Float32Array(fogs.map((f) => f[4])), 1)); g.instanceCount = fogs.length;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time }, transparent: true, depthWrite: false,
      vertexShader: "uniform float t; attribute vec4 a; attribute float k; varying vec2 u; varying float o,s,wz; void main(){u=position.xy*2.; wz=a.z; s=a.x*3.+a.z; vec3 q=a.xyz+vec3(sin(t*.13+s)*.6,sin(t*.17+s*2.)*.2,cos(t*.1+s)*.4); vec4 c=modelViewMatrix*vec4(q,1.); o=k*smoothstep(.6,3.,-c.z)*mix(.35,1.,smoothstep(-6.,1.,a.z)); c.xy+=position.xy*a.w; gl_Position=projectionMatrix*c;}",
      fragmentShader: `uniform float t; varying vec2 u; varying float o,s,wz; ${N2} void main(){ float e=max(0.,1.-length(u)); float n=vn(u*2.2+s+t*.12)*.6+vn(u*5.+s*2.-t*.16)*.4; gl_FragColor=vec4(mix(vec3(.05,.035,.025),mix(vec3(.5,.6,.64),vec3(.36,.43,.38),smoothstep(12.,20.,wz)),smoothstep(-8.,0.,wz)),e*e*n*1.8*o); }` }));
    on(m, 2, 7);
  }

  // ---- What polished metal and wet eyes reflect ----
  const env = new T.Scene(); env.background = new T.Color(0x070809);
  [[0xffb060, 7, 1.6, 6, -5, 1, 2], [0xff8030, 4, 1.2, 6, 5, 0, 1], [0xbfe0f0, 2.5, 2, 1, 0, 5, 1], [0xff9040, 2, 6, 1, 0, -3, 4], [0xffc080, 3, 1, 5, 2.4, 1, 5]].forEach(([c, k, w, h, x, y, z]) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  });
  const pm = new T.PMREMGenerator(gl), envMap = pm.fromScene(env, .03).texture; pm.dispose();
  const shadeUp = (g) => { // join the first and last edge so no seam shows
    g.computeVertexNormals(); const n = g.attributes.normal, rows = g.parameters.points.length, e = g.parameters.segments * rows, a = new T.Vector3(), b = new T.Vector3();
    for (let i = 0; i < rows; i++) { a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, e + i)).normalize(); n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(e + i, a.x, a.y, a.z); } return g;
  };
  const reshape = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = f(Math.atan2(x, z), y, Math.hypot(x, z)); p.setX(i, x * k); p.setZ(i, z * k); } return shadeUp(g); };
  const flute = (n, dep, y0, y1) => (a, y) => y > y0 && y < y1 ? 1 + dep * (Math.abs(Math.cos(a * n / 2)) - .5) : 1;
  const LY = .62;
  // In the middle a flat-topped natural rock: over it the Siddha sits in the air
  const plinth = lump(small ? 9 : 16, .32, .6, 70);
  { const p = plinth.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), .42 + noise(p.getX(i) * 4, 0, p.getZ(i) * 4) * .02)); weld(plinth); }
  many(plinth, boulderMat, [{ x: lampX, y: LY - .56, z: lampZ, s: 1.35 }], true);
  many(shapes[0], boulderMat, Array.from({ length: 11 }, (_, i) => { // smaller stones packed round its foot
    const a = i / 11 * 6.283 + rnd(-.2, .2), k = rnd(1.15, 1.5), x = lampX + Math.sin(a) * k, z = lampZ + Math.cos(a) * k, s = rnd(.24, .46); return { x, y: ground(x, z) + s * .15, z, s, ry: rnd(0, 6), rx: rnd(-.3, .3) };
  }), true);

  // ---- Creatures ----
  const merge = (list) => {
    const P = [], C = [], N = [], c = new T.Color();
    list.forEach(([g, col, m]) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); c.set(col); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); return g;
  };
  const M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz, "YXZ"); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); return dummy.matrix.clone(); };
  const ball = () => new T.SphereGeometry(1, 14, 10), ear = () => new T.ConeGeometry(.012, .04, 6), stud = () => small ? new T.SphereGeometry(1, 8, 6) : ball(); // stud: the torches' small round heads, a third of the faces in the lighter builds
  // ---- Flambeaus: burning torches held to the walls by iron brackets ----
  const slant2 = .34, rod = (r0, r1, h, n = 8) => new T.CylinderGeometry(r0, r1, h, n), hoop = (r, w) => new T.TorusGeometry(r, w, 8, 28), METAL = 0x57432c, DARK = 0x2e2620;
  const along = (h, up = 0) => [.24 + Math.sin(slant2) * h, Math.cos(slant2) * h + up]; // a point on the leaning shaft: [out from the wall, up]
  const part = (g, col, h, sx = 1, sy = sx, rx = 0) => { const [z, y] = along(h); return [g, col, M(0, y, z, sx, sy, sx, slant2 + rx)]; };
  const forged = (list) => new T.LatheGeometry(list.flatMap(([r, y], i) => { const n = list[i + 1]; return n ? [new T.Vector2(r, y), new T.Vector2(mix(r, n[0], .12), mix(y, n[1], .12)), new T.Vector2(mix(r, n[0], .88), mix(y, n[1], .88))] : [new T.Vector2(r, y)]; }), small ? 18 : 36);
  const torchGeo = merge([
    part(reshape(forged([[.001, -.84], [.014, -.825], [.03, -.78], [.014, -.735], [.026, -.715], [.023, -.69], [.026, -.42], [.043, -.405], [.047, -.38], [.043, -.355], [.028, -.34], [.032, -.09], [.05, -.075], [.056, -.045], [.05, -.015], [.036, 0], [.035, .12], [.054, .135], [.06, .16], [.052, .185], [.04, .2], [.046, .23], [.072, .275], [.098, .33], [.112, .39], [.11, .41], [.1, .42], [.1, .435], [.116, .45], [.128, .5], [.146, .53], [.15, .55], [.146, .572], [.132, .575], [.12, .54], [.1, .46], [.001, .44]]), flute(16, .09, .235, .4)), METAL, 0),
    part(lump(small ? 3 : 5, .5, .8, 33), 0x120a06, .52, .1),
    ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283, m = new T.Matrix4().multiplyMatrices(M(0, along(.552)[1], along(.552)[0], 1, 1, 1, slant2), M(Math.sin(a) * .15, 0, Math.cos(a) * .15, .011)); return [stud(), METAL, m]; }),
    // the bracket: two arms, the rings that hold the shaft, and a studded plate let into the rock
    ...[[-.045, .019], [-.38, .015]].flatMap(([h, w]) => { const [z, y] = along(h); const b = h > -.1 ? .35 : .02; return [[rod(w, w * 1.25, z + b, 10), DARK, M(0, y, (z - b) / 2, 1, 1, 1, Math.PI / 2)], [hoop(.055, .014), DARK, M(0, y, z, 1, 1, 1, slant2 + Math.PI / 2)], [stud(), DARK, M(0, y, .09, w * 2.1, w * 2.1, w * 1.1)], [stud(), METAL, M(0, y, .13, w * 1.5, w * 1.5, w * .8)]]; }),
    [new T.BoxGeometry(.13, .62, .05, 2, 8, 1), DARK, M(0, -.2, .03)], ...[-.47, .07].flatMap((y) => [-.04, .04].map((x) => [stud(), METAL, M(x, y, .056, .013)])),
  ]);
  const clear = (l) => { for (let i = 0; i < 12; i++) { const c = bend(-l.lz), X = l.lx - c, Y = l.ly - CY, R = Math.hypot(X, Y); let room = 9; for (const e of [-.5, 0, .5]) for (const q of [-.3, 0, .3]) { const v = wall(-l.lz + e, Math.atan2(Y, X) + q); room = Math.min(room, Math.hypot(v.x - c, v.y - CY) - R); } if (room > .8) break; l.lx -= X / R * .14; l.ly -= Y / R * .14; } return l; };
  // where a torch's light stands: a little out from its flame, and at a shrine drawn towards the face it is there to show (the same two places tools/rishis.js casts its shadows from)
  const flare = (w, ry, z, y, o) => { const p = [w.x + Math.sin(ry) * (z + .85), w.y + y + .35, w.z + Math.cos(ry) * (z + .85)]; if (!o) return clear({ lx: p[0], ly: p[1], lz: p[2], k: 1 });
const n = w.z > o.z ? 1 : 0, [lx, ly, lz] = lampsOf(o)[n]; return { lx, ly, lz, k: n ? .8 : 1.45, fill: n }; }; // the far torch rakes across the carving: half of it stands out, half stays in the dark
  // can the visitor see this place from where he stops? Asked of the rock itself
  // Can someone coming along the path, three metres before it, see this point?
  const eye7 = new T.Raycaster(), rows = strips.find((q) => q.g === skin.geometry), sight = (d, x, y, z) => { // the first rock met on the way there, or nothing
    const a = new T.Vector3(bend(d - 3), 1.65, 3 - d), v = new T.Vector3(x, y, z).sub(a), l = v.length(), from = rows.zs.findIndex((q) => q < 4 - d), to = rows.zs.findIndex((q) => q < -d - 2.5);
    rows.g.setDrawRange(from * rows.row, (to - from) * rows.row); eye7.set(a, v.divideScalar(l)); eye7.far = l - .04; eye7.layers.enableAll(); const h = eye7.intersectObject(skin, false)[0]; rows.g.setDrawRange(0, Infinity); return h ? h.point : null; }, hidden = (...at) => sight(...at) ? 1 : 0;
  const passFires = [[PASS + IN * .55, -1], [PASS + IN * 2 / 3, 1]]; // the passage's own pair, left and right, so that its walls and floor are never wholly dark
  const torches = [[3.2, -1], [4.4, 1], ...passFires.map(([d, s]) => [d, s, 0, null, 1]), ...seats7.flatMap((o) => [[o.d - 2.1, o.side, -1, o], [o.d + 2.1, o.side, 1, o]]), ...[[14, -1], [22.6, -1], [52.1, 1], [33.2, -1], [36.1, 1], [44, 1], [64, 1], [76.6, 1], [79.3, -1]].map(([d, s]) => [d + IN, s]), [LAMP_D + 1, 1], [LAMP_D + 5.5, -1]].sort((a, b) => a[0] - b[0]).map(([d0, side, away, for7, own], j, all) => {
    const i = own ? 60 + j : all.slice(0, j).filter((e) => !e[4]).length; // the passage's torches take numbers of their own: every other flame flickers as it did
    // fix each one where the rock leaves its flame room to stand
    const ry = -side * 1.2, [z, y] = along(.6); let best = null;
    for (const dd of (away ? [0, .25, .5, .75, -.25, -.5, -.7].map((v) => v * away) : [0, .35, -.35, .7, -.7, 1.05, -1.05]).filter((v) => d0 > PASS || d0 + v <= PASS)) for (const h of [.85, .6, .35]) for (const front of for7 ? [0, 1] : [0]) { // the torches of the mouth keep to the rock of the mouth
      let d = d0 + dd, up = Math.asin(Math.min(.6, h / size(d)[1])), w = wall(d, side > 0 ? up : Math.PI - up); if (front) { const p = sight(for7.d, w.x, w.y, w.z); if (!p) continue; w = { x: p.x + side * .03, y: p.y, z: p.z }; d = -p.z; } // where a shoulder of rock stands before that place, it is fixed to the shoulder
      const x0 = bend(d), fx = w.x + Math.sin(ry) * z, fz = w.z + Math.cos(ry) * z; let room = 9;
      for (const k of [0, .45, .9, 1.2]) for (const e of [-.35, 0, .35, .8]) for (const q of [-.12, 0, .12]) { const Y = w.y + y + k - CY, X = fx - x0, v = wall(-fz + e, Math.atan2(Y, X) + q); room = Math.min(room, Math.hypot(v.x - bend(-fz + e), v.y - CY) - Math.hypot(X, Y)); }
      let score = Math.min(room, .3) - Math.abs(dd) * .06 - (.85 - h) * .12; if (best && score <= best.score) continue; if (d0 > 5) for (const [k, q] of [[.6, .66], [.4, .25], [.3, -.12]]) { const [out, u] = along(q); score -= k * hidden(for7 ? for7.d : d0, w.x + Math.sin(ry) * out, w.y + u, w.z + Math.cos(ry) * out); }
      if (!best || score > best.score) best = { score, d, w };
    }
    const { d, w } = best; return { x: w.x, y: w.y, z: w.z, ry, d, i, own, fx: w.x + Math.sin(ry) * z, fy: w.y + y, fz: w.z + Math.cos(ry) * z, nx: Math.sin(ry), nz: Math.cos(ry), ...flare(w, ry, z, y, for7) };
  });
  const bronze = new T.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .8, envMap, envMapIntensity: .4 });
  bronze.onBeforeCompile = (s) => { // hammered, sooted towards the fire, its lip lit by the flame it holds
    s.uniforms.t = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vO; varying float vI;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvO=position; vI=float(gl_InstanceID);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vO; varying float vI; uniform float t; ${N2}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat up=(vO.z-.24)*.3335+vO.y*.9428, wear=vn(vO.xy*38.+vO.z*31.)*.6+vn(vO.zy*95.+vO.x*70.)*.4, soot=smoothstep(.4,.6,up)*.6; diffuseColor.rgb*=(.35+1.15*wear)*(1.-soot);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=clamp(roughness+(.5-wear)*.5+soot*.35,.2,1.);")
      .replace("#include <normal_fragment_maps>", "{ vec2 e=vec2(vn(vO.xy*60.+vO.z*47.),vn(vO.zy*60.+vO.x*47.))-.5, k=vec2(vn(vO.yz*23.),vn(vO.yx*23.+5.))-.5; normal=normalize(normal+vec3(e*.28+k*.34,0.)); }")
      .replace("#include <emissivemap_fragment>", "float lick=.75+.5*vn(vec2(t*7.,vI*3.7)); totalEmissiveRadiance+=vec3(1.,.36,.07)*lick*(smoothstep(.47,.6,up)*.3*wear+step(dot(diffuseColor.rgb,vec3(1.)),.1)*smoothstep(.45,.6,up)*pow(wear,3.)*3.);"); };
  const torchBody = many(torchGeo, bronze, torches); torchBody.receiveShadow = false; // in the order of the way in: only those up to where the cave is drawn are drawn
  {
    const quad = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position;
    g.setAttribute("at", new T.InstancedBufferAttribute(new Float32Array(torches.flatMap((o) => [o.fx, o.fy, o.fz, o.i * 3.7])), 4)); g.instanceCount = torches.length;
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time, F: { value: fire } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: "attribute vec4 at; varying vec2 p; varying float ph,dist; void main(){ p=position.xy*4.4; ph=at.w; vec4 c=modelViewMatrix*vec4(at.xyz,1.); dist=-c.z; c.xy+=p*.62+vec2(0.,.12); c.xyz*=1.-min(.25,.2/max(.3,dist)); gl_Position=projectionMatrix*c; vec4 e=projectionMatrix*vec4(c.xy,c.z+min(.7,.35*dist),1.); gl_Position.z=e.z/e.w*gl_Position.w; }",
      fragmentShader: `uniform float t; uniform sampler2D F; varying vec2 p; varying float ph,dist; ${N2}
        // the recorded fire: 64 moments, eight by eight. Between two moments each is carried along with the rising air, so nothing blinks
        float at(vec2 q,float i){ i=mod(i,64.); q=clamp(q,vec2(.004),vec2(.996)); return texture2D(F,vec2((mod(i,8.)+q.x)/8.,1.-(floor(i/8.)+1.-q.y)/8.)).r; }
        float burn(vec2 q,float k){ if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.; float i=floor(k), f=k-i, rise=.045*smoothstep(.0,.4,q.y); return mix(at(q-vec2(0.,rise*f),i),at(q+vec2(0.,rise*(1.-f)),i+1.),f); }
        void main(){ vec2 q=p*.62+vec2(0.,.12); float lean=(vn(vec2(t*.7,ph))-.5)*.16, h=max(0.,q.y+.02); q.x-=lean*h*h; float gust=.9+.25*vn(vec2(t*1.9,ph+5.)), k=t*17.+ph*13.;
          vec2 a=vec2(q.x/.66+.5,(q.y+.05)/(1.1*gust)); float side=step(.5,fract(ph*.37))*2.-1.; a.x=.5+(a.x-.5)*side;
          float f1=burn(a,k), f2=burn(vec2(.5-(a.x-.5)*1.18+.05,a.y*1.16),k*1.09+23.), f3=burn(vec2(.5+(a.x-.5)*1.3-.06,a.y*1.42),k*.93+41.);
          float body=f1*f1*.6+f2*f2*.42+f3*f3*.4, edge=f1*.5+f2*.32+f3*.25, hot=clamp(body*.95-.12*smoothstep(.1,.7,a.y),0.,1.4);
          vec3 c=vec3(1.,.17,.016)*edge*.6+vec3(1.,.38,.055)*body*.85+vec3(1.1,.72,.27)*hot*hot*.55; c*=smoothstep(-.06,.05,q.y);
          float e=max(0.,1.-length(p-vec2(0.,.25))/1.95); c+=vec3(1.,.42,.11)*(pow(e,5.)*.13+e*e*.026)*(.72+.56*vn(vec2(t*6.,ph)))*smoothstep(.6,3.5,dist);
          gl_FragColor=vec4(c*smoothstep(.2,1.2,dist),1.); }` }));
    on(m, 1, 8);
    // Sparks: thrown up in bursts, whirled about by the hot air, glowing yellow, then red, then gone
    const each = small ? 22 : 54;
    cloud(pts(torches.length * each, (i, a, b, p) => { const o = torches[Math.floor(i / each)], q = i % each; ownSeed(o.own && 5309); p.set([o.fx + rnd(-.09, .09), o.fy + rnd(.02, .3), o.fz + rnd(-.09, .09)], i * 3); a.set([rnd(0, 6), rnd(.16, .5), rnd(.5, 1.2) * (q % 7 ? 1 : 1.8), rnd(.8, 2.6)], i * 4); b.set([rnd(), rnd(.5, 1.5), o.i, q % 3 ? 1 : 0], i * 4); }),
      `uniform float t,px; attribute vec4 a,b; varying float o,cold; ${N2} void main(){ float n=t*a.y+b.x, k=fract(n), turn=floor(n), g=vn(vec2(n*.8/a.y,b.z*3.)); vec3 q=position; float e=turn*2.39+a.x; q.y+=a.w*(k*1.25-.35*k*k);
        q.xz+=(vec2(vn(vec2(e,k*4.5)),vn(vec2(e+7.,k*4.5)))-.5)*b.y*1.5*k+vec2(sin(k*11.+e*4.),cos(k*9.+e*3.))*.05*k; vec4 c=modelViewMatrix*vec4(q,1.); cold=k; float awake=mix(1.,smoothstep(.45,.6,vn(vec2(turn*.7+a.x,b.z))),b.w);
        o=awake*pow(1.-k,1.3)*smoothstep(0.,.05,k)*(.55+.45*sin(t*31.+a.x*40.))*smoothstep(.4,1.5,-c.z); gl_PointSize=max(2.2,px*a.z*.85*(1.-.45*k)/-c.z); gl_Position=projectionMatrix*c; }`,
      "varying float o,cold; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(5.,2.5,.75),vec3(3.,.55,.07),smoothstep(.05,.65,cold))*(smoothstep(.32,.06,r)+.12*smoothstep(.5,.1,r))*o,1.); }", true);
  }
  ownSeed(0);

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
    m.onBeforeCompile = (s) => { s.uniforms.t = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t; varying vec3 vB;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvB=position; float beat=sin(t*${speed.toFixed(1)}+float(gl_InstanceID)*2.4), ax=abs(position.x); float late=sin(t*${speed.toFixed(1)}+float(gl_InstanceID)*2.4-1.1); transformed.y+=ax*beat*.75+max(0.,ax-.17)*late*1.1; transformed.z+=max(0.,ax-.17)*late*.25; transformed.x*=1.-.2*abs(beat);`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vB; ${N2}`).replace("#include <map_fragment>", `{ float u=(abs(vB.x)-.015)/.43, web=step(.045,abs(vB.x)), f=abs(fract(u*4.+.5+(vB.z+.05)*1.6)-.5), bone=smoothstep(.055,.015,f)*web, vein=smoothstep(.12,.0,abs(vn(vB.xz*70.)-.5))*web; diffuseColor.rgb*=mix(.5+.8*vn(vB.xz*260.+vB.y*200.),.62+.35*vn(vB.xz*38.)+.5*bone-.22*vein,web); }`)
        .replace("#include <aomap_fragment>", "{ float l=dot(reflectedLight.directDiffuse,vec3(.4,.46,.14)); reflectedLight.directDiffuse=l*vec3(1.02,.98,.86)/(1.+5.*l)*.8; }"); };
    m.customProgramCacheKey = () => "flap" + speed; return m;
  };
  const away = (n) => Array.from({ length: n }, () => ({ x: 0, y: -9, z: 0 }));
  const BATS = small ? 14 : 22, bats = many(batGeo, flap(17), away(BATS));
  bats.receiveShadow = false; // they move, the stored shadows do not
  const fly = Array.from({ length: BATS }, (_, i) => ({ a: rnd(0, 6.3), r: rnd(3.6, 6), h: rnd(5.9, 7.1), v: rnd(.5, .9) * (i % 2 ? 1 : -1), o: rnd(0, 1.3), x: rnd(-1.1, 1.1), y: rnd(-.35, .9), home: i < 6 }));
  // Roosting bats
  const roost = []; for (let i = 0; i < 26; i++) { const w = wall([13.5, 33.5, 43, 62.5][i % 4] + IN + rnd(-.5, .5), Math.PI / 2 + [.35, -.4, .5, -.3][i % 4] + rnd(-.13, .13)); roost.push({ x: w.x, y: w.y - .02, z: w.z, s: rnd(.8, 1.15), ry: rnd(0, 6) }); }
  many(merge([[ball(), 0x1f1512, M(0, -.11, 0, .045, .1, .035)], [ball(), 0x4a3222, M(0, -.17, .012, .03, .05, .03)], [ball(), 0x54392a, M(0, -.225, .012, .026)], [ear(), 0x1f1512, M(.016, -.255, .01, 1, 1, 1, Math.PI)], [ear(), 0x1f1512, M(-.016, -.255, .01, 1, 1, 1, Math.PI)]]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), roost);
  // Frogs by the water. The body is one skin drawn over muscle and bone: wedge of a head, folded hind legs, webbed toes
  const frogGeo = ((cell) => {
    const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
    const egg = (x, y, z, [cx, cy, cz, rx, ry, rz, up = 0]) => { x -= cx; y -= cy; z -= cz; if (up) { const c = Math.cos(up), n = Math.sin(up), q = y * c + z * n; z = z * c - y * n; y = q; } const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz); return b ? a * (a - 1) / b : -Math.min(rx, ry, rz); };
    const bone = (x, y, z, [ax, ay, az, bx, by, bz, r1, r2]) => { const u = bx - ax, v = by - ay, w = bz - az, t = clamp(((x - ax) * u + (y - ay) * v + (z - az) * w) / (u * u + v * v + w * w)); return Math.hypot(x - ax - u * t, y - ay - v * t, z - az - w * t) - mix(r1, r2, t); };
    const trunk = [[0, .034, .010, .033, .026, .046, .34], [0, .043, -.020, .031, .025, .028, .3], [0, .027, .041, .021, .017, .021, .3], [0, .0455, -.041, .0235, .0125, .025, .1]], head = [[0, .0585, -.0405, .029, .0145, .030, .16], [0, .0545, -.062, .0175, .0098, .0165, .1]];
    const legs = [[.017, .029, .036, .047, .031, -.004, .0145, .0102], [.047, .030, -.004, .0385, .0105, .046, .0102, .0056], [.0385, .009, .046, .050, .006, .013, .0056, .0042], [.025, .040, -.019, .0405, .0225, -.011, .0088, .0064], [.0405, .0225, -.011, .034, .0065, -.034, .0066, .0043]];
    const toes = [[.050, .005, .013, .0405, .002, -.013, .0028, .0015], [.050, .005, .013, .0505, .002, -.021, .0028, .0015], [.050, .005, .013, .0615, .002, -.0245, .0028, .0015], [.050, .005, .013, .071, .002, -.0155, .0028, .0015], [.050, .005, .013, .0725, .002, .001, .0026, .0015],
      [.034, .005, -.034, .022, .002, -.0425, .003, .0019], [.034, .005, -.034, .029, .002, -.052, .003, .0019], [.034, .005, -.034, .0395, .002, -.0525, .003, .0019], [.034, .005, -.034, .048, .002, -.0425, .003, .0019]];
    const web = [.0585, .002, -.004, .0145, .0011, .0155], fold = [.0195, .0715, -.030, .0225, .043, .034, .0026, .0014];
    const D = (x, y, z) => {
      x = Math.abs(x); let d = 1; for (const e of trunk) d = join(d, egg(x, y, z, e), .016);
      let h = join(egg(x, y, z, head[0]), egg(x, y, z, head[1]), .014); d = join(d, h, .009); d = join(d, bone(x, y, z, fold), .005);
      if (z < -.022) { const lip = .0525 - (z + .076) * .035 + Math.pow(Math.max(0, -.034 - z) * 12, 2) * .002; d += .0013 * Math.exp(-Math.pow((y - lip) / .0011, 2)) * clamp((-.024 - z) * 200); } // the long mouth
      d = join(d, Math.hypot(x - .0185, (y - .0715) * 1.05, z + .0425) - .0108, .006); // eye sockets
      const ear = Math.hypot(y - .0605, z + .0235); if (x > .018) d += .0011 * Math.exp(-Math.pow((ear - .0052) / .0011, 2)); // the drum of the ear
      legs.forEach((b, i) => d = join(d, bone(x, y, z, b), i === 1 || i === 2 ? .003 : .008)); let f = egg(x, y, z, web); toes.forEach((b) => f = Math.min(f, bone(x, y, z, b), Math.hypot(x - b[3], y - b[4], z - b[5]) - .0021)); return join(d, f, .004);
    };
    // laid out on a fine grid, and only where the skin passes
    const lo = [-.08, -.004, -.084], n = [.16, .092, .154].map((v) => Math.ceil(v / cell / 8) * 8), [nx, ny, nz] = n, V = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)).fill(9), id = (i, j, k) => (k * (ny + 1) + j) * (nx + 1) + i, at = (i, j, k) => D(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    for (let k = 0; k < nz; k += 8) for (let j = 0; j < ny; j += 8) for (let i = 0; i < nx; i += 8) { const m = at(i + 4, j + 4, k + 4); if (Math.abs(m) > cell * 9.5) { if (m < 0) for (let c = 0; c <= 8; c++) for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) { const q = id(i + a, j + b, k + c); if (V[q] === 9) V[q] = -1; } continue; } for (let c = 0; c <= 8; c++) for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) { const q = id(i + a, j + b, k + c); if (V[q] === 9 || V[q] === -1) V[q] = at(i + a, j + b, k + c); } }
    const P = [], N = [], I = [], own = new Map(), corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edge = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const v = corner.map(([a, b, c]) => V[id(i + a, j + b, k + c)]); let neg = 0; for (const q of v) if (q < 0) neg++; if (!neg || neg === 8) continue;
      let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of edge) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]), A = corner[a], B = corner[b]; x += mix(A[0], B[0], t); y += mix(A[1], B[1], t); z += mix(A[2], B[2], t); m++; }
      x = lo[0] + (i + x / m) * cell; y = lo[1] + (j + y / m) * cell; z = lo[2] + (k + z / m) * cell; own.set(id(i, j, k), P.length / 3); P.push(x, y, z); const e = .0007, gx = D(x + e, y, z) - D(x - e, y, z), gy = D(x, y + e, z) - D(x, y - e, z), gz = D(x, y, z + e) - D(x, y, z - e), g = Math.hypot(gx, gy, gz) || 1; N.push(gx / g, gy / g, gz / g);
    }
    const quadOf = (a, b, c, d, flip) => { const q = [a, b, c, d].map((k) => own.get(k)); if (q.some((k) => k === undefined)) return; flip ? I.push(q[0], q[2], q[1], q[0], q[3], q[2]) : I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
    for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const v = V[id(i, j, k)] < 0;
      if (v !== V[id(i + 1, j, k)] < 0) quadOf(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !v);
      if (v !== V[id(i, j + 1, k)] < 0) quadOf(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !v);
      if (v !== V[id(i, j, k + 1)] < 0) quadOf(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !v); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
  })(small ? .0024 : .0016);
  const frogShade = (s, leap) => {
    s.uniforms.t = time; s.uniforms.leap = leap;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t,leap; varying vec3 vO,vN0;").replace("#include <begin_vertex>", `vec3 transformed=position; vO=position; vN0=normal; { float ph=modelMatrix[3].x*3.1+modelMatrix[3].z; // the throat flutters, the flanks swell, and now and then the eyes sink and rise in a blink
      float throat=exp(-dot(vec3(position.x*.8,position.y-.041,position.z+.046)*62.,vec3(position.x*.8,position.y-.041,position.z+.046)*62.)), side=exp(-dot(vec3(abs(position.x)-.03,position.y-.036,position.z-.008)*52.,vec3(abs(position.x)-.03,position.y-.036,position.z-.008)*52.));
      transformed+=normal*(throat*.0034*(.5+.5*sin(t*8.5+ph))+side*.0016*sin(t*2.1+ph)); float wink=fract(t*.17+ph*.31), shut=smoothstep(0.,.012,wink)*smoothstep(.05,.03,wink); vec3 e=vec3(abs(position.x)-.0185,position.y-.0735,position.z+.0425); transformed.y-=.0062*shut*smoothstep(.0135,.006,length(e));
      // a leap: the folded hind legs kick straight out behind, the fore legs reach ahead
      float hind=smoothstep(.014,.03,abs(position.x))*smoothstep(-.014,.012,position.z)*(1.-smoothstep(.03,.046,position.y)), fore=smoothstep(.02,.032,abs(position.x))*smoothstep(-.012,-.03,position.z)*(1.-smoothstep(.025,.04,position.y));
      transformed.z+=hind*leap*.075*smoothstep(-.02,.05,position.z); transformed.y-=hind*leap*.024; transformed.x*=1.-hind*leap*.3; transformed.z-=fore*max(leap,0.)*.02; }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vO,vN0; ${N2}
      float cells(vec2 p){ vec2 i=floor(p),f=fract(p); float d=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=g+vec2(h21(i+g),h21(i+g+17.))-f; d=min(d,dot(o,o)); } return sqrt(d); } float eyed;
      float wart(vec3 p){ vec3 w=pow(abs(vN0),vec3(4.)); w/=w.x+w.y+w.z; vec2 a=p.zy,b=p.xz,c=p.xy; vec3 k=vec3(1.-cells(a*170.),1.-cells(b*170.),1.-cells(c*170.)), l=vec3(1.-cells(a*430.),1.-cells(b*430.),1.-cells(c*430.)); return dot(k*k,w)*.7+dot(l,w)*.3; }`)
      .replace("#include <map_fragment>", `vec3 e=vec3(abs(vO.x)-.0185,vO.y-.0725,vO.z+.0425); eyed=smoothstep(.0002,-.0002,length(e-vec3(.0022,.0008,0.))-.0102)*smoothstep(-.0052,-.0044,e.y+.55*(e.x-.004)+.2*abs(e.z))*smoothstep(.0068,.0058,e.y-.35*e.x+.22*abs(e.z));
        float up=smoothstep(-.35,.5,vN0.y+(vO.y-.03)*8.), a=vn(vO.xz*55.+vO.y*30.), spot=smoothstep(.5,.34,cells(vec2(vO.x,vO.z+vO.y*.35)*62.+a*.8)), bars=smoothstep(.15,.6,sin(vO.z*230.+a*3.))*smoothstep(.034,.04,abs(vO.x)), speck=smoothstep(.55,.8,vn(vO.xz*310.+vO.y*190.));
        vec3 back=mix(vec3(.058,.066,.026),vec3(.13,.125,.05),a*a+speck*.35); back=mix(back,vec3(.012,.013,.007),clamp(spot*.85+bars*.7,0.,.92)); back=mix(back,vec3(.2,.17,.075),smoothstep(.0045,.001,abs(abs(vO.x)-mix(.0205,.0235,smoothstep(-.03,.034,vO.z))))*smoothstep(-.03,-.02,vO.z)*smoothstep(.04,.03,vO.z)*smoothstep(.2,.6,vN0.y)*.6);
        vec3 belly=mix(vec3(.24,.225,.15),vec3(.1,.095,.055),smoothstep(.45,.75,vn(vO.xy*120.+vO.z*70.))); diffuseColor.rgb=mix(belly,back,up)*.46;
        float r=length(e.yz*vec2(1.,1.)); vec3 iris=mix(vec3(.2,.13,.035),vec3(.05,.032,.012),smoothstep(.002,.0085,r))*(.6+.7*vn(vec2(atan(e.y,e.z)*9.,r*900.))); iris=mix(iris,vec3(.42,.3,.09),smoothstep(.0007,.0002,abs(length(e.yz*vec2(1.75,1.))-.0048))); iris=mix(iris,vec3(.002),smoothstep(.0005,-.0003,length(e.yz*vec2(1.75,1.))-.0044)); diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.75*wart(vO)),iris,eyed); diffuseColor.rgb*=mix(1.,.3,smoothstep(.0016,.0002,abs(length(e-vec3(.0022,.0008,0.))-.0102))*(1.-eyed)*step(length(e),.0135));`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.52,.27,vn(vO.xz*90.+vO.y*60.)),.06,eyed);")
      .replace("#include <normal_fragment_maps>", "{ float w=wart(vO)*.0012*(1.-eyed); vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), rx=cross(dy,normal), ry=cross(normal,dx); float k=dot(dx,rx); vec3 g=sign(k)*(dFdx(w)*rx+dFdy(w)*ry); normal=normalize(abs(k)*normal-g*mix(1.,.0,smoothstep(1.5,5.,length(vViewPosition)))); }")
      .replace("#include <aomap_fragment>", "{ vec3 al=diffuseColor.rgb+.002, E=reflectedLight.directDiffuse/al; float day=smoothstep(-9.,1.5,(inverse(viewMatrix)*vec4(-vViewPosition,1.)).z); reflectedLight.directDiffuse=mix(al*dot(E,vec3(.4,.46,.14))*vec3(1.,.96,.8),reflectedLight.directDiffuse,day); float under=smoothstep(-.9,.3,vN0.y)*smoothstep(-.004,.02,vO.y); reflectedLight.directDiffuse*=mix(.35,1.,under); reflectedLight.indirectDiffuse*=under; reflectedLight.directSpecular=mix(dot(reflectedLight.directSpecular,vec3(.35,.5,.15))*vec3(.8,.9,.86),reflectedLight.directSpecular,day)*mix(.3,1.,under)*mix(.5,1.,eyed); }"); };
  const frogSkin = () => { const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .36 }), leap = { value: 0 }; m.onBeforeCompile = (s) => frogShade(s, leap); m.userData.leap = leap; return m; };
  const seats = [[1.75, 3.1, 2.6], [bend(4.2) - 1.9, -4.2, 1], [bend(13 + IN) + 1, -13 - IN, 3.4], [bend(43 + IN) - 1.8, -43 - IN, .6], [lampX - 1.9, lampZ + 1.9, 2.6]].map(([x, z, ry]) => ({ x, y: Math.max(ground(x, z), 0) + .02, z, sx: .24, sy: .16, sz: .22, ry }));
  const perch = many(shapes[1], boulderMat, seats);
  scene.updateMatrixWorld(true); const down = new T.Raycaster(); down.layers.enableAll();
  const frogs = [...seats.map((o) => ({ ...o, on: perch })), ...banks.map(([b, a, c, ry]) => ({ x: b.x + a, y: b.y, z: b.z + c, ry, on: b.m }))].map((o) => {
    const m = add(frogGeo, frogSkin(), true), k = 1.3 + rnd(-.12, .2), up = (a, b) => { down.set(new T.Vector3(o.x + a, o.y + 2, o.z + b), new T.Vector3(0, -1, 0)); const h = down.intersectObject(o.on, false)[0]; return h ? h.point.y : o.y; }, L = up(-.05, 0), R = up(.05, 0), F = up(0, -.06), B = up(0, .06);
    m.scale.setScalar(k); m.position.set(o.x, Math.max((L + R + F + B) / 4, up(0, 0) - .012) - .003, o.z); // it sits as the stone lies
    const n = new T.Vector3((L - R) / .1, 1.6, (F - B) / .12).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n); const spots = [[m.position.x, m.position.y, m.position.z, q]]; // places within a hop: down off its stone, along the bank, or into the water
    for (let i = 0; spots.length < 4 && i < 30; i++) { const a = i * 2.39 + o.ry, d = .3 + (i % 5) * .07, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d, g = ground(x, z); if (g > m.position.y + .1 || g < -.4) continue; spots.push([x, g < -.02 ? -.03 : g - .003, z, null]); }
    m.userData = { ry: o.ry, face: o.ry, p: rnd(0, 20), q, spots, at: 0, next: rnd(3, 11), calm: 0, hop: null, leap: m.material.userData.leap }; return m; });
  built(.94);
  // ---- Small life of the cave: crabs on the wet stone, crickets on the walls, striders on the stream, fish in the pools, and the frogs.
  // Each keeps to its own corner near the warmth of a torch, goes about its business in fits and starts, and gets out of the way when the visitor comes close ----
  const RINGS = 24, rings = { value: Array.from({ length: RINGS }, () => new T.Vector4(0, 0, -99, 1)) }; let ringN = 0;
  const ripple = (x, z, k = 1) => rings.value[ringN++ % RINGS].set(x, z, time.value, k); // a ring that spreads on the water where something touched it
  { const q = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.instanceCount = RINGS;
    on(new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: time, rings, ...lightU }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `uniform float t; uniform vec4 rings[${RINGS}]; varying vec2 u; varying vec3 w3; varying float age,big; void main(){ vec4 r=rings[gl_InstanceID]; age=t-r.z; big=r.w; float R=(.02+age*.11)*big+.008; u=position.xz*2.; w3=vec3(r.x,.004,r.y)+position*R*2.; gl_Position=projectionMatrix*viewMatrix*vec4(w3,1.); }`,
      fragmentShader: `varying vec2 u; varying vec3 w3; varying float age,big; ${AIR} void main(){ if(age<0.||age>2.4) discard; float d=length(u), ring=smoothstep(.07,.0,abs(d-.88))+.55*smoothstep(.06,.0,abs(d-.66))*smoothstep(.2,.5,age); gl_FragColor=vec4(airLight(w3)*vec3(1.,.9,.74)*ring*exp(-age*2.2)*smoothstep(1.,.94,d)*.22*min(big,1.3),1.); }` })), 2, 6); }
  // one body from many parts; legs swing about the shoulder they grow from (kind 1), feelers sway (2), a fish's tail beats (3)
  const tube = (pts, r0, r1 = r0, n = 6) => { const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), g = new T.TubeGeometry(c, n, r0, 5), p = g.attributes.position; for (let i = 0; i <= n; i++) { const o = c.getPointAt(i / n), k = mix(1, r1 / r0, i / n); for (let j = 0; j <= 5; j++) { const v = i * 6 + j; p.setXYZ(v, o.x + (p.getX(v) - o.x) * k, o.y + (p.getY(v) - o.y) * k, o.z + (p.getZ(v) - o.z) * k); } } return g; };
  const critter = (parts) => { const P = [], N = [], C = [], L = [], c = new T.Color();
    for (const [g0, col, m, kind = 0, piv = [0, 0, 0], ph = 0] of parts) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); g.computeVertexNormals(); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { c.set(typeof col === "function" ? col(p.getX(i), p.getY(i), p.getZ(i)) : col); C.push(c.r, c.g, c.b); L.push(piv[0], piv[1], piv[2], ph + kind * 10); } P.push(...p.array); N.push(...g.attributes.normal.array); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("limb", new T.Float32BufferAttribute(L, 4)); return g; };
  const alive = (rough, metal = 0) => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: T.DoubleSide });
    m.onBeforeCompile = (s) => { s.uniforms.t = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 limb; attribute vec2 gait; uniform float t; varying vec3 vLp;").replace("#include <begin_vertex>", `vec3 transformed=position; vLp=position; { float kind=floor(limb.w/10.), ph=limb.w-kind*10.; vec3 d=transformed-limb.xyz;
      if(kind==1.){ float a=gait.y*.5*sin(gait.x+ph), c=cos(a), n=sin(a); transformed=limb.xyz+vec3(d.x*c+d.z*n,d.y,d.z*c-d.x*n); transformed.y+=gait.y*length(d.xz)*.3*max(0.,cos(gait.x+ph)); }
      else if(kind==2.){ float a=sin(t*2.3+ph+gait.x*.2)*.2+sin(t*7.1+ph*3.)*.04+gait.y*.25*sin(t*11.+ph), c=cos(a), n=sin(a); transformed=limb.xyz+vec3(d.x*c+d.z*n,d.y*c-d.z*n*.3,d.z*c-d.x*n); }
      else if(kind==3.){ float k=max(0.,transformed.z-limb.z); transformed.x+=sin(transformed.z*48.-gait.x)*k*(.22+gait.y*.45); } }`);
      // firelight on a living thing is seen as on the stone: warm, never orange; and no shell is smooth
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vLp; ${N2}`).replace("#include <map_fragment>", "diffuseColor.rgb*=.7+.45*vn(vLp.xz*700.+vLp.y*300.)*vn(vLp.zy*1900.);")
        .replace("#include <aomap_fragment>", "{ vec3 al=diffuseColor.rgb+.002, E=reflectedLight.directDiffuse/al; reflectedLight.directDiffuse=al*dot(E,vec3(.4,.46,.14))*vec3(1.,.9,.76); reflectedLight.directSpecular=vec3(dot(reflectedLight.directSpecular,vec3(.35,.5,.15)))*vec3(1.,.92,.82)*.6; }"); };
    m.customProgramCacheKey = () => "alive"; return m; };
  const flock = (geo, mat, n) => { geo.setAttribute("gait", new T.InstancedBufferAttribute(new Float32Array(n * 2), 2)); const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !small; scene.add(m); return m; };
  const set = (mesh, i, p, quat, sc, ph, amt) => { dummy.position.copy(p); dummy.quaternion.copy(quat); dummy.scale.setScalar(sc); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); const g = mesh.geometry.attributes.gait; g.setXY(i, ph, amt); };
  const Yup = new T.Vector3(0, 1, 0), qa = new T.Quaternion(), qb = new T.Quaternion(), eul = new T.Euler(), vv = new T.Vector3(), turnTo = (a, b) => a + ((((b - a) % 6.2832) + 9.4248) % 6.2832 - 3.1416);
  const shore = (x, z) => ground(x, z) < -.015; // is there water here
  // Freshwater crabs: dark, wet, low on the stone at the water's edge, scuttling sideways in short bursts
  const CRAB = 0x22150f, PALE = 0x3f2b1e, crabGeo = critter([
    [ball(), CRAB, M(0, .021, 0, .03, .0115, .024)], [ball(), PALE, M(0, .016, .002, .026, .008, .02)], [ball(), CRAB, M(0, .026, -.019, .018, .005, .006)],
    ...[1, -1].flatMap((q) => [[ball(), 0x070504, M(q * .011, .031, -.023, .0028)], [tube([[q * .009, .025, -.02], [q * .011, .03, -.023]], .0013), CRAB],
      [tube([[q * .02, .018, -.016], [q * .034, .021, -.031], [q * .041, .017, -.043]], .0045, .0036), CRAB, null, 2, [q * .02, .018, -.016], q > 0 ? 0 : 3],
      [ball(), PALE, M(q * .045, .017, -.054, .009, .0068, .013, 0, q * .3, 0), 2, [q * .02, .018, -.016], q > 0 ? 0 : 3], [tube([[q * .04, .015, -.06], [q * .046, .014, -.07]], .0026, .001), 0x140c08, null, 2, [q * .02, .018, -.016], q > 0 ? 0 : 3],
      ...[-.012, -.002, .008, .017].map((z, i) => [tube([[q * .026, .019, z], [q * .049, .031, z * 1.3 - .002], [q * .066, .002, z * 1.7]], .003, .0016), CRAB, null, 1, [q * .026, .019, z], i * 1.57 + (q > 0 ? 0 : 1.57)])]),
  ]);
  // Cave crickets: hump-backed, wingless, with feelers twice their length; they sit on the rock and now and then spring away
  const HUSK = 0x4a3c2b, DUN = 0x2e2419, cricketGeo = critter([
    [ball(), HUSK, M(0, .012, 0, .0062, .0078, .015)], [ball(), DUN, M(0, .0105, -.015, .005, .0058, .0062)], [ball(), 0x0a0705, M(.0031, .0128, -.0195, .0012)], [ball(), 0x0a0705, M(-.0031, .0128, -.0195, .0012)],
    ...[1, -1].flatMap((q) => [[tube([[q * .002, .013, -.02], [q * .012, .03, -.045], [q * .021, .04, -.08], [q * .03, .034, -.115]], .0006, .00025, 12), DUN, null, 2, [q * .002, .013, -.02], q > 0 ? 0 : 2],
      [tube([[q * .004, .009, .006], [q * .013, .027, .023], [q * .014, .004, .031], [q * .017, .001, .045]], .0014, .0005, 8), HUSK, null, 1, [q * .004, .009, .006], q > 0 ? 0 : 3.1],
      ...[-.009, -.001].map((z, i) => [tube([[q * .004, .008, z], [q * .013, .013, z - .004], [q * .019, 0, z - .009]], .0006, .0004), DUN, null, 1, [q * .004, .008, z], i * 2 + (q > 0 ? 0 : 3.1)])]),
  ]);
  // Water striders: a dark speck on long legs, standing on the skin of the stream
  const striderGeo = critter([[ball(), 0x16110d, M(0, .004, 0, .0018, .0015, .007)], ...[1, -1].flatMap((q) => [[tube([[q * .0015, .004, -.004], [q * .004, .004, -.008], [q * .006, .0006, -.009]], .00045), 0x16110d, null, 1, [q * .0015, .004, -.004], 0],
    [tube([[q * .0015, .004, 0], [q * .011, .007, -.002], [q * .023, .0005, .004]], .00045), 0x16110d, null, 1, [q * .0015, .004, 0], q > 0 ? 0 : 3.1], [tube([[q * .0015, .004, .003], [q * .01, .006, .011], [q * .017, .0005, .023]], .00045), 0x16110d, null, 1, [q * .0015, .004, .003], q > 0 ? 0 : 3.1]])]);
  // Small fish: dark olive on the back, silver beneath, in the pool at the mouth and the tarn by the lamp
  const scale = (x, y) => y > .003 ? 0x1b1f15 : y > -.004 ? 0x363b2e : 0x5e6158, fishGeo = critter([
    [new T.LatheGeometry([[0, -.046], [.006, -.043], [.011, -.032], [.0135, -.012], [.012, .01], [.007, .03], [.003, .042], [0, .046]].map(([a, b]) => new T.Vector2(a, b)), 10).rotateX(Math.PI / 2), scale, M(0, 0, 0, .55, 1, 1), 3, [0, 0, -.012]],
    [(() => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, 0, .04, 0, .017, .07, 0, -.017, .07, 0, .009, -.012, 0, .02, .006, 0, .008, .018], 3)); return g; })(), 0x171a12, null, 3, [0, 0, -.012]],
  ]);
  const crabs = flock(crabGeo, alive(.3, .05), small ? 9 : 16), crickets = flock(cricketGeo, alive(.55), small ? 10 : 18), striders = flock(striderGeo, alive(.4), small ? 8 : 14), fish = flock(fishGeo, alive(.28, .15), small ? 7 : 11);
  // where each lives: close to the torches, where it is warm and where the visitor can see it
  const passDeps = passFires.map(([d]) => d), lit = torches.filter((o) => !o.own && o.d > 1 && o.d < LAMP_D - 2), C1 = [], C2 = [], C3 = [], C4 = [];
  const warm = (d) => torches.some((o) => !o.own && Math.abs(o.d - d) < 4.2); // only where a torch is near enough to show it (the passage's pair has no creatures of its own: all else lives where it lived)
  for (let d0 = 3.5, k = 0; d0 < LAMP_D - IN - 5 && C1.length < crabs.count; d0 += rnd(3.6, 5.4), k++) { // crabs on the floor beside the path, at the water's edge where there is one
    const d = deeper(d0); if (!warm(d)) continue; const q = k % 2 ? 1 : -1; let spot = null;
    for (let e = .65; e < 1.9 && !spot; e += .12) { const x = bend(d) + q * e, z = -d + rnd(-.3, .3), g = ground(x, z); if (g > -.05 && g < .14) spot = { x, z }; }
    if (spot) C1.push({ ...spot, home: { ...spot }, h: rnd(0, 6.3), v: 0, until: rnd(1, 5), ph: 0, amt: 0 }); }
  lit.forEach((o, i) => { // crickets on the rock round the torch
    for (const k of [0, 1]) { if (C2.length >= crickets.count * .5 || (k && i % 2)) continue; const d = o.d + (k ? -1 : 1) * rnd(.45, .95), right = o.x > bend(o.d), fits = [];
      for (let t = -1.1; t < .9; t += .05) { const a = right ? t : Math.PI - t, w = wall(d, a), h = w.y - Math.max(ground(w.x, w.z), 0); if (h > .3 && h < 1.3) fits.push(a); } // low on the rock, within the torch's light
      if (fits.length) { const a = fits[Math.floor(rnd() * fits.length)]; C2.push({ d, a, home: { d, a }, f: rnd(0, 6.3), next: rnd(2, 9), hop: null, ph: rnd(0, 6) }); } } });
  for (let d0 = 5, k = 0; d0 < LAMP_D - IN - 5 && C2.length < crickets.count; d0 += rnd(4, 7), k++) { // and some down on the floor by the path
    const d = deeper(d0); if (!warm(d)) continue; const x = bend(d) + (k % 2 ? 1 : -1) * rnd(.8, 1.7), z = -d, g = ground(x, z); if (g < -.01 || g > .3) continue; C2.push({ floor: { x, z }, home: { x, z }, f: rnd(0, 6.3), next: rnd(2, 9), hop: null, ph: rnd(0, 6) }); }
  lit.forEach((o) => { // striders on the stream before the torch
    for (const k of [0, 1]) { if (C3.length >= striders.count) return; const z = -o.d + rnd(-.8, .8), x = bend(-z) - 1.3 + rnd(-.3, .3); if (!shore(x, z)) continue; C3.push({ x, z, home: { x, z }, vx: 0, vz: 0, h: rnd(0, 6.3), next: rnd(.5, 3), kick: 0 }); } });
  const pools = [{ x: 0, z: 2.2, rx: 2.4, rz: 1.3, n: small ? 3 : 5 }, { x: bend(LAMP_D) - 3.6, z: -LAMP_D - .5, rx: 1.4, rz: 2, n: small ? 4 : 6 }];
  pools.forEach((p) => { for (let i = 0; i < p.n; i++) { const a = rnd(0, 6.3); C4.push({ x: p.x + Math.sin(a) * p.rx * .5, z: p.z + Math.cos(a) * p.rz * .5, y: rnd(-.3, -.14), h: rnd(0, 6.3), v: rnd(.06, .16), p, ph: rnd(0, 6), turn: rnd(-1, 1) }); } });
  [crabs, crickets, striders, fish].forEach((m, i) => { m.count = [C1, C2, C3, C4][i].length; });
  const onWall = (d, a, lift = 0) => { const w = wall(d, a), c = bend(d), nx = c - w.x, ny = CY - w.y, l = Math.hypot(nx, ny) || 1; return { p: new T.Vector3(w.x + nx / l * (.012 + lift), w.y + ny / l * (.012 + lift), w.z), n: new T.Vector3(nx / l, ny / l, 0) }; };
  const stir = (s, dt, eye) => {
    const far = (x, z) => Math.hypot(eye.x - x, eye.z - z), qt = new T.Quaternion();
    // frogs: sit, breathe, turn; every so often, or when someone comes too close, a hop to another place, sometimes into the water
    frogs.forEach((f) => { const u = f.userData, P = f.position;
      if (!u.hop && (s > u.next || (far(P.x, P.z) < 1.4 && s > u.calm)) && u.spots.length > 1) {
        let j = (u.at + 1 + Math.floor(rnd() * (u.spots.length - 1))) % u.spots.length; if (s <= u.next) j = u.spots.reduce((b, q, k) => k !== u.at && far(q[0], q[2]) > far(u.spots[b][0], u.spots[b][2]) ? k : b, j);
        const [x, y, z] = u.spots[j]; u.hop = { a: P.clone(), b: new T.Vector3(x, y, z), j, t0: s + .35, f0: u.face, f1: Math.atan2(P.x - x, P.z - z) }; if (P.y < 0) ripple(P.x, P.z, .7);
      }
      let lift = 0, pitch = 0, leap = 0;
      if (u.hop) { const h = u.hop, k = (s - h.t0) / .44;
        if (k < 0) { u.face = h.f0 + (turnTo(h.f0, h.f1) - h.f0) * smooth((s - h.t0 + .35) / .3); leap = -.15 * smooth((s - h.t0 + .12) / .12); }
        else if (k < 1) { P.lerpVectors(h.a, h.b, k); lift = 4 * k * (1 - k) * (.05 + h.a.distanceTo(h.b) * .35); pitch = .55 * (1 - 2 * k); leap = k < .22 ? k / .22 : 1 - (k - .22) / .78 * .8; u.face = h.f1; }
        else { P.copy(h.b); u.at = h.j; u.hop = null; u.next = s + rnd(5, 14); u.calm = s + 2.5; if (h.b.y < 0) ripple(h.b.x, h.b.z, 1.2); }
      }
      u.leap.value += (leap - u.leap.value) * (u.hop ? 1 : 1 - Math.exp(-dt * 6)); const wet = P.y < 0 && !u.hop, kk = (s + u.p) / 11, i = Math.floor(kk), hh = (n) => (Math.sin(n * 91.7 + u.p) * 43758.5) % 1 * .32;
      f.position.y = P.y; if (lift) f.position.y += lift; if (wet) f.position.y = u.spots[u.at][1] + Math.sin(s * 1.3 + u.p) * .003;
      eul.set(pitch, u.face + (u.hop ? 0 : mix(hh(i - 1), hh(i), smooth((kk - i) * 26))), 0, "YXZ"); f.quaternion.setFromEuler(eul); const tilt = u.hop ? null : u.spots[u.at][3]; if (tilt) f.quaternion.premultiply(tilt);
      if (u.hop && lift) f.position.y = mix(u.hop.a.y, u.hop.b.y, clamp((s - u.hop.t0) / .44)) + lift; });
    // crabs
    C1.forEach((c, i) => { const d = far(c.x, c.z), run = d < 1.7; c.until -= dt;
      if (run && c.v < .3) { const ax = Math.cos(c.h), az = -Math.sin(c.h), side = Math.sign((c.x - eye.x) * ax + (c.z - eye.z) * az) || 1; c.v = .38 * side; c.until = 1.2; }
      else if (c.until < 0) { if (c.v) { c.v = 0; c.until = rnd(1.5, 6); } else { const back = Math.hypot(c.x - c.home.x, c.z - c.home.z) > .6, ax = Math.cos(c.h), az = -Math.sin(c.h); c.v = (back ? -Math.sign((c.x - c.home.x) * ax + (c.z - c.home.z) * az) : rnd() > .5 ? 1 : -1) * rnd(.12, .22); c.until = rnd(.4, 1.3); c.h += rnd(-.5, .5); } }
      const nx = c.x + Math.cos(c.h) * c.v * dt, nz = c.z - Math.sin(c.h) * c.v * dt; if (ground(nx, nz) < .18) { c.x = nx; c.z = nz; } else { c.v = -c.v * .5; }
      c.amt += ((c.v ? 1 : 0) - c.amt) * (1 - Math.exp(-dt * 10)); c.ph += Math.abs(c.v) * dt * 95; vv.set(c.x, Math.max(ground(c.x, c.z), -.08) + .002, c.z); qt.setFromAxisAngle(Yup, c.h); set(crabs, i, vv, qt, 1.5, c.ph, c.amt); });
    // crickets
    C2.forEach((c, i) => { if (c.floor) { const F = c.floor;
        if (!c.hop && (s > c.next || (far(F.x, F.z) < 1.5 && s > c.next - 6))) { const a = far(F.x, F.z) < 1.5 ? Math.atan2(F.x - eye.x, F.z - eye.z) + rnd(-.5, .5) : rnd(0, 6.3), r1 = rnd(.25, .55); let x = F.x + Math.sin(a) * r1, z = F.z + Math.cos(a) * r1; if (Math.hypot(x - c.home.x, z - c.home.z) > 1.4 || ground(x, z) < -.01) { x = c.home.x; z = c.home.z; } c.hop = { x0: F.x, z0: F.z, x1: x, z1: z, t0: s }; c.f = Math.atan2(F.x - x, F.z - z); c.next = s + rnd(5, 14); }
        let lift = 0; if (c.hop) { const k = (s - c.hop.t0) / .4; if (k >= 1) { F.x = c.hop.x1; F.z = c.hop.z1; c.hop = null; } else { F.x = mix(c.hop.x0, c.hop.x1, k); F.z = mix(c.hop.z0, c.hop.z1, k); lift = 4 * k * (1 - k) * .14; } }
        vv.set(F.x, Math.max(ground(F.x, F.z), 0) + lift, F.z); qt.setFromAxisAngle(Yup, c.f); set(crickets, i, vv, qt, 1.9, c.ph + s * .2, c.hop ? 1 : 0); return; }
      let at = onWall(c.d, c.a), lift = 0;
      if (!c.hop && (s > c.next || (far(at.p.x, at.p.z) < 1.3 && s > c.next - 6))) { const away = Math.sign(at.p.z - eye.z) || 1; c.hop = { d0: c.d, a0: c.a, d1: Math.abs(c.d + away * rnd(.25, .5) - c.home.d) > 1.2 ? c.home.d : c.d - away * rnd(.25, .5) * (far(at.p.x, at.p.z) < 1.3 ? -1 : 1), a1: c.home.a + rnd(-.2, .2), t0: s }; c.next = s + rnd(5, 14); }
      if (c.hop) { const k = (s - c.hop.t0) / .38; if (k >= 1) { c.d = c.hop.d1; c.a = c.hop.a1; c.hop = null; } else { c.d = mix(c.hop.d0, c.hop.d1, k); c.a = mix(c.hop.a0, c.hop.a1, k); lift = 4 * k * (1 - k) * .1; } at = onWall(c.d, c.a, lift); }
      const fwd = new T.Vector3(0, 0, -1).applyAxisAngle(at.n, c.f), side = new T.Vector3().crossVectors(at.n, fwd).normalize(); fwd.crossVectors(side, at.n); const m4 = new T.Matrix4().makeBasis(side, at.n, fwd.negate()); qt.setFromRotationMatrix(m4);
      set(crickets, i, at.p, qt, 1.9, c.ph + s * .2, c.hop ? 1 : 0); });
    // striders
    C3.forEach((c, i) => { c.next -= dt; if (c.next < 0 || (far(c.x, c.z) < 1.1 && c.kick < .1)) { const a = far(c.x, c.z) < 1.1 ? Math.atan2(c.x - eye.x, c.z - eye.z) + rnd(-.6, .6) : rnd(0, 6.3); c.vx = Math.sin(a) * rnd(.18, .34); c.vz = Math.cos(a) * rnd(.18, .34); c.h = a; c.next = rnd(.6, 3); c.kick = 1; ripple(c.x, c.z, .3); }
      c.kick *= Math.exp(-dt * 7); const nx = c.x + c.vx * dt, nz = c.z + c.vz * dt; if (shore(nx, nz) && Math.hypot(nx - c.home.x, nz - c.home.z) < 1.2) { c.x = nx; c.z = nz; } else { c.vx = -c.vx; c.vz = -c.vz; } const f = Math.exp(-dt * 2.6); c.vx *= f; c.vz *= f;
      vv.set(c.x, .001, c.z); qt.setFromAxisAngle(Yup, c.h + Math.PI); set(striders, i, vv, qt, 1.5, c.kick * 3, c.kick); });
    // fish
    C4.forEach((c, i) => { const p = c.p, dx = (c.x - p.x) / p.rx, dz = (c.z - p.z) / p.rz, out = dx * dx + dz * dz; c.turn += (noise(s * .3, i * 3.1, 7) * 2.2 - c.turn) * (1 - Math.exp(-dt)); if (out > .55) c.h = turnTo(c.h, Math.atan2(p.x - c.x, p.z - c.z)) * .04 + c.h * .96; else c.h += c.turn * dt * .8;
      const v = c.v * (1 + .6 * Math.max(0, noise(s * .7, i, 2))); c.x += Math.sin(c.h) * v * dt; c.z += Math.cos(c.h) * v * dt; c.ph += dt * (5 + v * 40); vv.set(c.x, Math.max(c.y, ground(c.x, c.z) + .05), c.z); qt.setFromAxisAngle(Yup, c.h + Math.PI); set(fish, i, vv, qt, 1.15, c.ph, .3 + v * 3); });
    for (const m of [crabs, crickets, striders, fish]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.gait.needsUpdate = true; }
  };
  // A white cobra, a Shwetha Naagu, on a stone at the edge of the firelight. Its heavy coils lie one over another and creep; the neck stands up leaning a little forward, hood spread, and the head turns with whoever passes.
  // Whoever comes near is struck at: a sudden lunge with the hood flung wide and a hiss, then back; its tongue flickers faster the nearer one comes
  const DEN = 34.6 + IN, snake = { x: bend(DEN) + 1.5, z: -DEN }, denY = Math.max(ground(snake.x, snake.z), 0) + .42;
  many(plinth, boulderMat, [{ x: snake.x + .05, y: denY - .42 * .98, z: snake.z - .03, s: .98, ry: 1.1 }, { x: snake.x + .8, y: denY - .5, z: snake.z - .6, s: .9, ry: 4 }], true);
  let creep, strikes = 0;
  {
    // Two skins, drawn once: scales that overlap like tiles, and the close-set ovals they become where the hood stretches them apart. [slope round, slope along, height, shade in the gaps]
    const skinOf = (H) => bake(`varying vec2 u; ${H} void main(){ float e=1./1400.; vec2 a=H(u); vec2 g=vec2(H(u+vec2(e,0.)).x-H(u-vec2(e,0.)).x,H(u+vec2(0.,e)).x-H(u-vec2(0.,e)).x)/(2.*e)*.05; g/=1.+length(g)*.7; gl_FragColor=vec4(clamp(g*.5+.5,0.,1.),a.x,a.y); }`);
    const tiles = skinOf(`vec2 H(vec2 u){ vec2 p=u*8., b=vec2(0.); float row=floor(p.y), free=1.; for(int j=-2;j<=1;j++){ float r=row+float(j), o=mod(r+8.,2.)*.5; vec2 d=vec2(fract(p.x-o)-.5,p.y-r-.45); float x=abs(d.x)/.515, y=d.y>0.?d.y/1.12:d.y/.95; float q=pow(x,1.9)+pow(abs(y)+1e-4,d.y>0.?1.75:2.6), in1=step(q,1.)*free, rim=1.-q;
      b+=in1*vec2(.22+.5*(1.-x*x)*(1.-.35*y*y)+.28*smoothstep(-.6,.9,y)*smoothstep(0.,.16,rim),smoothstep(0.,.2,rim)*(.62+.38*smoothstep(-.55,.1,y))); free-=in1; } return b; }`);
    const pearls = skinOf(`vec2 H(vec2 u){ vec2 p=u*8.; vec2 b=vec2(0.); float row=floor(p.y); for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ float r=row+float(j), o=mod(r,2.)*.5, i=floor(p.x-o)+float(k); vec2 d=vec2(p.x-o-i-.5,p.y-r-.5); d.y+=d.x*.25; float q=dot(d/vec2(.43,.5),d/vec2(.43,.5)); if(q<1.){ float h=(1.-q*q*q)*.5+.16*(1.-q); b=max(b,vec2(h,smoothstep(0.,.3,h))); } } return b; }`);
    const V = (x, y, z) => new T.Vector3(x, y, z), FAT = .059, way = [], TURNS = 2.75, M1 = 200;
    for (let i = 0; i <= M1; i++) { const k = i / M1, a = (k - 1) * TURNS * 6.283, r = mix(.54, .155, Math.pow(k, 1.15)) * (1 + .13 * Math.cos(2 * a + .7) + .07 * Math.sin(a + 2) + .05 * Math.sin(3 * a + k * 4)) + .16 * Math.pow(Math.max(0, 1 - k * 5), 2); const off = .085 * (1 - k * k) * smooth(k * 5); way.push(V(Math.cos(a) * r + off * Math.cos(k * 8.6 + .6), FAT * Math.min(1, .35 + k * 3) - .22 * Math.pow(Math.max(0, 1 - k * 8), 2), Math.sin(a) * r + off * Math.sin(k * 8.6 + .6))); }
    // each loop comes to rest on the loops beneath it
    for (let i = 0; i <= M1; i++) { const p = way[i]; let y = p.y; for (let j = 0; j < i - 14; j++) { const q = way[j], d = Math.hypot(p.x - q.x, p.z - q.z), w = FAT * (Math.min(1, .35 + i / M1 * 3) + Math.min(1, .35 + j / M1 * 3)) * .96; if (d < w) y = Math.max(y, q.y + Math.sqrt(w * w - d * d)); } p.y = y; }
    for (let t = 0; t < 14; t++) for (let i = 1; i < M1; i++) way[i].y = Math.max(way[i].y * .4 + .6 * (way[i - 1].y + way[i + 1].y) / 2, way[i].y - .004);
    { const e = way[M1], y = e.y; way.push(V(.15, y + .035, .075), V(.11, y + .1, .125), V(.062, y + .19, .14), V(.022, y + .3, .115), V(-.004, y + .42, .085), V(-.006, y + .54, .07), V(0, y + .65, .08), V(0, y + .725, .112), V(0, y + .762, .18), V(0, y + .765, .26), V(0, y + .757, .36), V(0, y + .745, .51)); }
    const line = new T.CatmullRomCurve3(way, false, "centripetal"), all = line.getLength(), M2 = 900, pathAt = line.getSpacedPoints(M2), LEN = all - .36, N = small ? 210 : 380, K = small ? 16 : 28, NECK = .74, n2 = (N + 1) * (K + 1), P = new Float32Array(n2 * 3), Q = new Float32Array(n2 * 3), U = new Float32Array(n2 * 2), D = new Float32Array(n2 * 2), AO2 = new Float32Array(n2).fill(1), I = [];
    const prof = (list, v) => { let i = 0; while (i < list.length - 2 && v > list[i + 1][0]) i++; const a = list[i], b = list[i + 1]; return mix(a[1], b[1], smooth((v - a[0]) / (b[0] - a[0]))); };
    const us2 = Array.from({ length: N + 1 }, (_, i) => { const k = i / N; return k < .6 ? k / .6 * (1 - NECK / LEN) : 1 - NECK / LEN + (k - .6) / .4 * NECK / LEN; }); // more rings where the neck is
    const hoodAt = (n) => n > .04 && n < .955 ? Math.pow(Math.sin(Math.PI * Math.pow((n - .04) / .915, 1.62)), .8) : 0;
    for (let i = 0; i <= N; i++) { const n = 1 - (1 - us2[i]) * LEN / NECK; for (let j = 0; j <= K; j++) { const o = i * (K + 1) + j, sa = Math.sin(j / K * 6.283), ca = Math.cos(j / K * 6.283); U[o * 2] = us2[i] * LEN; U[o * 2 + 1] = j / K;
      D[o * 2] = smooth(-sa * 4 - .2) * smooth((mix(.84, .42, hoodAt(n)) - Math.abs(ca)) / .12); D[o * 2 + 1] = hoodAt(n); } } // belly plates | hood
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); for (const [name, a, n] of [["position", P, 3], ["normal", Q, 3], ["skin", U, 2], ["kind", D, 2], ["shade", AO2, 1]]) { const q = new T.BufferAttribute(a, n); if (n !== 2) q.setUsage(T.DynamicDrawUsage); g.setAttribute(name, q); } g.setIndex(I);
    const glossy = (uniforms, vary, vert, colour, relief) => { const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3, side: T.DoubleSide, envMap, envMapIntensity: .42 }); m.customProgramCacheKey = () => vert; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + vary[0]).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + vert);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + vary[1] + N2 + " float lum=1., fineK=1.;").replace("#include <color_fragment>", colour).replace("#include <normal_fragment_maps>", relief).replace("#include <aomap_fragment>", "{ const vec3 Y3=vec3(.35,.5,.15); reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,dot(reflectedLight.directDiffuse,Y3)*vec3(1.,1.,1.01),.92)*lum; reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,vec3(dot(reflectedLight.indirectDiffuse,Y3)),.6)*lum*.75; reflectedLight.directSpecular=mix(reflectedLight.directSpecular,dot(reflectedLight.directSpecular,Y3)*vec3(.97,1.,1.03),.7)*lum; reflectedLight.indirectSpecular=dot(reflectedLight.indirectSpecular,Y3)*vec3(.92,.96,1.)*lum*.7; vec3 sum4=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+reflectedLight.directSpecular+reflectedLight.indirectSpecular; float top4=max(sum4.r,max(sum4.g,sum4.b))/fineK, cap4=top4>.46?.46+.28*(1.-exp(-(top4-.46)/.28)):top4, kf4=cap4/max(top4,1e-5); reflectedLight.directDiffuse*=kf4; reflectedLight.indirectDiffuse*=kf4; reflectedLight.directSpecular*=kf4; reflectedLight.indirectSpecular*=kf4; }"); }; return m; }; // the firelight hardly tints it, and however near the torches it comes its white is held softly under the point where the lens makes things glow: pure white, never cream, and never shining like a lamp
    const both2 = "varying vec2 vS,vK; varying float vA;", m = glossy({ tS: { value: tiles }, tB: { value: pearls } }, ["attribute vec2 skin,kind; attribute float shade; " + both2, both2 + " uniform sampler2D tS,tB;"], "vS=skin; vK=kind; vA=shade;", `
        float hood=smoothstep(.12,.5,vK.y), front=vK.x, yp=vS.x*47., pl=fract(yp), e1=min(fwidth(vS.x)*47.,.6), thin=1.-smoothstep(.12,.5,e1);
        vec4 sc=texture2D(tS,vec2(vS.y*3.,-vS.x*5.6)), bd=texture2D(tB,vec2(vS.y*4.+vS.x*1.4,vS.x*4.6));
        float shade=mix(sc.w,bd.w,hood), plate=mix(.85,smoothstep(0.,max(.045,e1),pl)*(1.-.55*smoothstep(1.-max(.035,e1),1.,pl)),thin), dusty=vn(vec2(vS.x*31.,vS.y*13.))*.6+vn(vec2(vS.x*90.,vS.y*47.))*.4;
        vec3 back=mix(vec3(.34,.34,.337),mix(vec3(.67,.67,.665),vec3(.75,.75,.745),dusty),shade);
        vec3 belly=mix(vec3(.5,.5,.494),vec3(.72,.718,.71)+vec3(.03,.03,.028)*smoothstep(.2,.0,abs(vS.x-LN))*.8,plate)*(.92+.16*dusty)*(.9+.14*fract(sin(floor(yp)*12.9898)*43758.5453))+vec3(.02,.02,.018)*smoothstep(.07,.02,abs(pl-.1))*thin;
        diffuseColor.rgb=mix(back,belly,front); lum=mix(.6+.4*shade,.7+.3*plate*(.75+.1*dusty+.2*smoothstep(.2,.05,abs(pl-.13))*thin),front);`.replace("LN", LEN.toFixed(3)), `
        { float near=smoothstep(8.,1.6,length(vViewPosition)); vec2 s1=mix(sc.xy,bd.xy,hood)*2.-1.; s1.y*=mix(-1.,1.,hood); s1=mix(s1,vec2(0.,-.06-.12*pl+.8*smoothstep(.12,.02,pl)*thin-.32*smoothstep(.95,1.,pl)*thin),front);
          vec3 p1=dFdx(-vViewPosition), p2=dFdy(-vViewPosition), c1=cross(p2,normal), c2=cross(normal,p1); vec2 d1=dFdx(vS), d2=dFdy(vS); vec3 along=normalize(c1*d1.x+c2*d2.x+1e-7), round=normalize(c1*d1.y+c2*d2.y+1e-7);
          normal=normalize(normal-(round*s1.x+along*s1.y)*mix(.75,.55,front)*near); roughnessFactor=mix(mix(.52,.33,shade),mix(.48,.34,plate),front)+.1*dusty; lum=mix(1.,lum,.35+.65*near)*vA; fineK=mix(1.,mix(mix(.34,.71,shade)*(.6+.4*shade)/.71,mix(.5,.72,plate)*(.7+.3*plate)/.72,front),.8*near)*vA; }`);
    const cobra = add(g, m, true), face = new T.Group(); cobra.position.set(snake.x, denY - .012, snake.z); cobra.rotation.y = .22; cobra.add(face); face.name = "cobra";
    // ---- The head: short and blunt, heavy at the jaws, a hard brow over each eye, covered with large shields ----
    const even = (list) => { const c = new T.CubicInterpolant(list.map((q) => q[0]), list.map((q) => q[1]), 1); return (k) => c.evaluate(clamp(k))[0]; }, HL = .142, Z0 = -.052, wide = even([[0, .0345], [.18, .042], [.38, .0475], [.58, .0425], [.78, .0352], [.9, .0285], [.96, .0203], [.986, .0128], [1, .0002]]), high = even([[0, .027], [.25, .0305], [.5, .031], [.66, .0295], [.8, .0258], [.92, .0206], [.97, .0142], [.988, .0092], [1, .0002]]), low = even([[0, .025], [.3, .0265], [.6, .0238], [.82, .0198], [.93, .0152], [.975, .0096], [.99, .006], [1, .0002]]);
    const R1 = small ? 44 : 90, R2 = small ? 48 : 112, hp = [], hs = [], hi = [], bump = (v, c, w) => Math.exp(-Math.pow((v - c) / w, 2));
    for (let i = 0; i <= R1; i++) for (let j = 0; j <= R2; j++) { const k = Math.pow(i / R1, .85), a = j / R2 * 6.2832, c = Math.cos(a), s = Math.sin(a), q = Math.abs(c), mouth = -.3 + .12 * smooth((.42 - k) / .16), W = wide(k), up = s > 0;
      let x = Math.sign(c) * Math.pow(q, .84) * W, y = up ? Math.pow(s, .78) * high(k) : -Math.pow(-s, .92) * low(k), e = 0;
      e += .0082 * bump(k, .635, .095) * bump(s, .6, .17) + .0018 * bump(k, .78, .1) * bump(s, .6, .16); // brow, and the edge running down to the nose
      e -= .0042 * bump(k, .665, .062) * bump(s, .2, .22); e += .0022 * bump(k, .3, .16) * bump(s, -.12, .3); // socket of the eye; the glands behind the jaw
      e -= .0024 * bump(s, mouth, .05) * smooth((k - .26) / .05); e += .0011 * bump(s, mouth + .17, .1) * smooth((k - .3) / .1) * (.6 + .4 * Math.cos(k * 72)); // the mouth, and the scales along the lip
      e -= .0026 * bump(k, .915, .016) * bump(s, .3, .14); hs.push(k, s); const l = Math.hypot(x / W, y / (up ? high(k) : low(k))) || 1; hp.push(x + Math.sign(c) * Math.abs(x / W / l) * e, y + y / (up ? high(k) : low(k)) / l * e - .004 * smooth((k - .7) / .3), Z0 + k * HL);
      if (i < R1 && j < R2) { const o = i * (R2 + 1) + j, b = o + R2 + 1; hi.push(o, o + 1, b, b, o + 1, b + 1); } }
    const hg = new T.BufferGeometry(); hg.setAttribute("position", new T.Float32BufferAttribute(hp, 3)); hg.setAttribute("at", new T.Float32BufferAttribute(hs, 2)); hg.setIndex(hi); hg.computeVertexNormals(); { const n = hg.attributes.normal; for (let i = 0; i <= R1; i++) { const a = i * (R2 + 1), b = a + R2, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
    const seams = [[0, .16, 0, .47], [0, .16, .5, .11], [.5, .11, .8, .24], [.8, .24, .74, .42], [.74, .42, .42, .53], [0, .47, .22, .5], [.22, .5, .42, .53], [.22, .5, .19, .69], [.19, .69, 0, .725], [.42, .53, .78, .55], [.78, .55, .72, .75], [.72, .75, .19, .69], [0, .725, 0, .91], [0, .825, .46, .81], [.46, .81, .7, .77], [0, .91, .34, .9], [.34, .9, .6, .86]];
    const headM = glossy({ tS: { value: tiles } }, ["attribute vec2 at; varying vec3 vH,vAx,vAz; varying vec2 vT;", "varying vec3 vH,vAx,vAz; varying vec2 vT; uniform sampler2D tS; vec2 seg(vec2 p,vec4 s){ vec2 a=s.xy*vec2(.0475,.142), b=s.zw*vec2(.0475,.142), d=b-a; return p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.); }"], "vH=position; vT=at; vAx=normalMatrix*vec3(1.,0.,0.); vAz=normalMatrix*vec3(0.,0.,1.);", `
        float k=vT.x, sn=vT.y, up=smoothstep(.42,.6,sn); vec2 hq=vec2(abs(vH.x),k*.142), gd=vec2(9.), sv; float fw=length(fwidth(vH)), fine=1.-smoothstep(.0007,.0026,fw); ${seams.map((s) => `sv=seg(hq,vec4(${s.map((v) => v.toFixed(3)).join(",")})); if(dot(sv,sv)<dot(gd,gd)) gd=sv;`).join("")} float d=length(gd); gd/=d+1e-7;
        float gap=-.3+.12*smoothstep(.42,.26,k), mouth=smoothstep(.055,.012,abs(sn-gap))*smoothstep(.24,.32,k), lip=smoothstep(gap+.02,gap+.06,sn)*smoothstep(gap+.4,gap+.34,sn)+smoothstep(gap-.02,gap-.06,sn)*smoothstep(gap-.34,gap-.28,sn);
        float seam=up*smoothstep(.0008+fw,.0002,d)*min(1.,.0011/(fw+.0005))*smoothstep(.1,.2,k), lips=fine*smoothstep(.3,.36,k)*smoothstep(.97,.93,k)*max(lip*smoothstep(.1,.02,abs(fract(k*12.5)-.5)),max(smoothstep(.035,.0,abs(sn-gap-.38)),smoothstep(.04,.0,abs(sn-gap+.32)))), cheek=fine*smoothstep(.62,.48,sn)*smoothstep(gap+.36,gap+.44,sn)*smoothstep(.34,.4,k)*smoothstep(.9,.86,k)*max(smoothstep(.07,.015,abs(fract(k*9.+sn*.8)-.5)),0.);
        vec4 sc=texture2D(tS,vec2(atan(vH.x,vH.y)*.4775,-vH.z*5.6-vH.y*1.2)); float nape=1.-smoothstep(.16,.3,k+.1*smoothstep(.5,.0,sn)), net=nape*(1.-sc.w), pit=smoothstep(.0042,.002,length(vec2((k-.915)*.142,vH.y-.0032)))*step(.0,sn), dusty=vn(vH.xz*300.)*.5+vn(vH.yz*340.)*.5, under=smoothstep(gap-.3,gap-.6,sn);
        float dark=max(max(seam*.75,lips*.6),max(max(cheek*.5,mouth),max(net*.84,pit))); lum=1.-.5*dark;
        diffuseColor.rgb=(vec3(.5,.5,.495)*(.92+.16*dusty)+vec3(.03,.03,.028)*under*smoothstep(.1,.5,k)*.6+vec3(.02,.02,.018)*clamp(lip,0.,1.)*smoothstep(.3,.4,k))*lum;`, `
        { vec2 s1=(sc.xy*2.-1.)*nape; vec3 ax=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)), p1=dFdx(-vViewPosition), p2=dFdy(-vViewPosition), c1=cross(p2,normal), c2=cross(normal,p1); float close=smoothstep(2.3,.8,length(vViewPosition)); vec2 w1=dFdx(vec2(vH.z,atan(vH.x,vH.y+.0001))), w2=dFdy(vec2(vH.z,atan(vH.x,vH.y+.0001))); vec3 along=normalize(c1*w1.x+c2*w2.x+1e-7), round=normalize(c1*w1.y+c2*w2.y+1e-7); normal=normalize(normal-(round*s1.x-along*s1.y)*.7);
          normal=normalize(normal-(vAx*sign(vH.x)*gd.x+vAz*gd.y)*.42*exp(-d/.0016)*up*(1.-nape)*fine); lum=mix(1.,lum,.3+.7*close); roughnessFactor=mix(.36,.27+.12*dusty+.35*dark,close); }`);
    const skull = new T.Mesh(hg, headM); skull.castShadow = skull.receiveShadow = true; face.add(skull);
    // the eye: round, wet and ruby red, as a white cobra's is
    const eyeM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .06, envMap, envMapIntensity: .4, map: paint(64, 64, (x) => { x.fillStyle = "#3a0408"; x.fillRect(0, 0, 64, 64); const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#1a0204"); r.addColorStop(.42, "#2a0306"); r.addColorStop(.5, "#8a1020"); r.addColorStop(.66, "#c42234"); r.addColorStop(.82, "#6a0a14"); r.addColorStop(1, "#2a0306"); x.fillStyle = r; x.fillRect(0, 0, 64, 64); }) }), eyeG = new T.SphereGeometry(1, 28, 20); { const p = eyeG.attributes.position, uv = eyeG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) * .5, .5 + p.getY(i) * .5); }
    for (const q of [-1, 1]) { const e = new T.Mesh(eyeG, eyeM); e.position.set(q * wide(.665) * .865, .0072, Z0 + .668 * HL); e.rotation.y = q * 1.25; e.scale.set(.0104, .0104, .0084); face.add(e); }
    const lick = new T.MeshStandardMaterial({ color: 0x8c2a3a, roughness: .35 }), tongue = new T.Group(); face.add(tongue);
    for (const q of [-1, 1]) { const f = new T.Mesh(new T.CylinderGeometry(.0004, .0012, .03, 5), lick); f.position.set(q * .0056, 0, .066); f.rotation.set(Math.PI / 2, 0, -q * .36); tongue.add(f); } { const f = new T.Mesh(new T.CylinderGeometry(.0014, .0017, .054, 6), lick); f.position.z = .027; f.rotation.x = Math.PI / 2; tongue.add(f); } tongue.position.set(0, -.0065, Z0 + HL - .006);
    const round = Array.from({ length: K + 1 }, (_, j) => { const ca = Math.cos(j / K * 6.283), sa = Math.sin(j / K * 6.283), q = Math.abs(ca); return [Math.sign(ca), q, sa, Math.pow(q, 2.4), sa < 0 ? Math.exp(-ca * ca * 14) * .012 : 0]; }); // the ring of the body, worked out once
    const p = V(), p1 = V(), g1 = V(), side = V(), up = V(), axis = V(-1, 0, 0), Y = V(0, 1, 0), lookAt = new T.Matrix4(), base = way[M1].y, where = (d, to) => { const e = clamp(d / all) * M2, i = Math.min(M2 - 1, Math.floor(e)); return to.lerpVectors(pathAt[i], pathAt[i + 1], e - i); };
    // shade where coil lies on coil, and under the coils where they rest on the stone: worked out once along the coil as it lies, by (length along it) and (place round the ring)
    const SA = 2 * Math.ceil(all / .016), aoT = new Float32Array((SA + 1) * (K + 1)).fill(1), cAt = [], cR = [], go0 = .155, thick = (s) => FAT * Math.pow(smooth((s - go0) / LEN / .42), .8) + .0035;
    for (let s = 0; s < LEN - NECK + go0 + .08; s += .03) { cAt.push(where(s, V())); cR.push(thick(s)); }
    { const c = V(), c2 = V(), tg = V(), sd = V(), uu = V(), nm = V(), x = V(); for (let a = 0; a <= SA; a++) { const s = a / SA * all, r = thick(s); where(s, c); where(s + .004, c2); tg.subVectors(c2, c).normalize(); sd.crossVectors(tg, Y).normalize(); uu.crossVectors(sd, tg);
      for (let j = 0; j <= K; j++) { const [sg, ca, sa] = round[j]; nm.copy(sd).multiplyScalar(sg * ca).addScaledVector(uu, sa).normalize(); x.copy(c).addScaledVector(nm, r); let occ = .5 * Math.max(0, -nm.y) * Math.exp(-Math.max(0, x.y) / .045);
        for (let q = 0; q < cAt.length; q++) { if (Math.abs(q * .03 - s) < .14) continue; const o = cAt[q], vx = o.x - x.x, vy = o.y - x.y, vz = o.z - x.z, d2 = vx * vx + vy * vy + vz * vz + 1e-6, cs = vx * nm.x + vy * nm.y + vz * nm.z; if (cs > 0) occ += Math.min(.5, cs / Math.sqrt(d2) * .019 * cR[q] / d2); }
        aoT[a * (K + 1) + j] = 1 - Math.min(.8, occ); } } }
    let alarm = 0, gaze = 0, lunge = 0, struckAt = -9, nextAt = 0, flick = 0; creep = (t, dt, gap, eye) => { // the whole body slides along its own coil, a few centimetres at a time
      alarm += (smooth((6.6 - gap) / 3.2) - alarm) * (1 - Math.exp(-dt * 1.1));
      if (gap < 4.6 && alarm > .45 && t > nextAt) { struckAt = t; nextAt = t + 3.2 + Math.random() * 3.4; strikes++; } { const k = t - struckAt; lunge = k < 0 ? 0 : k < .12 ? smooth(k / .12) : k < .32 ? 1 : 1 - smooth((k - .32) / .85); } // out in a blink, back slowly
      const go = .155 + .125 * Math.sin(t * .42) + .018 * Math.sin(t * 1.3), flare = .86 + .16 * alarm + .04 * Math.sin(t * 1.1) + .14 * lunge, swayX = Math.sin(t * .85) * .075 + Math.sin(t * 1.9 + 1) * .018, swayZ = Math.sin(t * .6 + 2) * .042 + Math.sin(t * 1.4) * .01 + alarm * .045;
      const want = clamp(((Math.atan2(eye.x - cobra.position.x, eye.z - cobra.position.z) - cobra.rotation.y + 9.4248) % 6.2832) - 3.1416, -1.5, 1.5); gaze += (want - gaze) * (1 - Math.exp(-dt * 1.5)); axis.set(-Math.cos(gaze), 0, Math.sin(gaze)); // its head follows the visitor
      const bendAt = (d, to) => { where(d, to); { const hi = smooth((to.y - base - .3) / .42); to.z += lunge * .17 * hi; to.y -= lunge * .05 * hi; } { const a = gaze * smooth((to.y - base - .08) / .36), c = Math.cos(a), e = Math.sin(a), x = to.x, z = to.z; to.x = x * c + z * e; to.z = z * c - x * e; } const h = smooth((to.y - base - .06) / .56), low = 1 - smooth((to.y - base) / .1), w = Math.sin(d * 8 - t * 1.8) * .013 * low, r = Math.hypot(to.x, to.z) || 1; to.x += to.x / r * w + swayX * h * h; to.z += to.z / r * w + swayZ * h * h; to.y += alarm * .04 * h; return to; };
      for (let i = 0; i <= N; i++) {
        const u = us2[i], d = go + u * LEN, n = 1 - (1 - u) * LEN / NECK, lift = smooth((n + .05) / .26), flat = mix(.84, 1, smooth((n + .3) / .4)); bendAt(d, p); bendAt(d + .004, g1); g1.sub(p).normalize();
        side.crossVectors(g1, Y).normalize().lerp(axis, lift); side.addScaledVector(g1, -side.dot(g1)).normalize(); up.crossVectors(side, g1);
        const body = (FAT * Math.pow(smooth(u / .42), .8) + .0035) * (1 + .025 * Math.sin(u * 46 - t * 1.1)), hood = hoodAt(n) * flare, w0 = mix(body, .037, smooth((n + .1) / .4)) + hood * .098, d0 = mix(body * .94, .034, smooth((n + .1) / .4)) - hood * .0165, nape = smooth((n - .93) / .06);
        const wd = mix(w0, .0345, nape), dp = mix(d0, .026, nape), e3 = clamp(d / all) * SA, a3 = Math.min(SA - 1, Math.floor(e3)), f3 = e3 - a3, keep = 1 - smooth((n + .02) / .14);
        for (let j = 0; j <= K; j++) { const [sg, ca, sa, edge, keel] = round[j], cup = hood * (edge * .036 - keel), o = (i * (K + 1) + j) * 3, w = sg * (hood ? Math.pow(ca, 1 - .1 * hood) : ca) * wd, v = sa * dp * (1 - .55 * hood * edge) * (sa < 0 ? flat : 1) - cup; P[o] = p.x + side.x * w + up.x * v; P[o + 1] = p.y + side.y * w + up.y * v; P[o + 2] = p.z + side.z * w + up.z * v; AO2[o / 3] = 1 - keep * (1 - mix(aoT[a3 * (K + 1) + j], aoT[(a3 + 1) * (K + 1) + j], f3)); }
        if (i === N) { bendAt(go + LEN + .05, p1); face.position.copy(p1); bendAt(go + LEN + .14, p); lookAt.lookAt(p, p1, Y); face.quaternion.setFromRotationMatrix(lookAt); }
      }
      const R3 = (K + 1) * 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const o = i * R3 + j * 3, a = Math.max(0, i - 1) * R3 + j * 3, b = Math.min(N, i + 1) * R3 + j * 3, c = i * R3 + (j ? j - 1 : K - 1) * 3, e = i * R3 + (j < K ? j + 1 : 1) * 3, ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[e] - P[c], by = P[e + 1] - P[c + 1], bz = P[e + 2] - P[c + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const l = Math.hypot(x, y, z) || 1; Q[o] = x / l; Q[o + 1] = y / l; Q[o + 2] = z / l; }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.shade.needsUpdate = true; flick += dt * (.3 + .55 * alarm); const f = flick % 1, out = Math.max(smooth((f - .78) / .02) * smooth((.97 - f) / .02) * (.6 + .4 * Math.abs(Math.sin(f * 60))), lunge > .05 ? .85 + .15 * Math.sin(t * 40) : 0); tongue.visible = out > .02; tongue.scale.set(1, 1, .04 + .96 * out); tongue.rotation.x = Math.sin(t * 27) * .3 * out;
    };
    creep(0, 0, 9, V(0, 0, 0)); g.computeBoundingSphere(); g.boundingSphere.radius += .3;
  }
  // ---- The seven rishis, cut out of the living rock at every bend. Sculpted beforehand by tools/carve.py; each stone arrives as the visitor nears it ----
  const blank = new T.DataTexture(new Uint8Array([128]), 1, 1, T.RedFormat); blank.needsUpdate = true;
  const reliefs = seats7.map((o) => { const cv = { value: blank }, [ta, tb] = lampsOf(o).map(([x, y, z]) => ({ value: new T.Vector3(x, y, z) })), m = new T.Mesh(new T.PlaneGeometry(.1, .1), rock({ ...STONE, ao: false, carve: { cv, ta, tb, cry: { value: o.ry } } })); m.castShadow = true; m.position.set(o.x, o.y0, o.z); m.rotation.y = o.ry; m.scale.setScalar(SC); m.visible = false; scene.add(m); return { m, cv, o }; });
  const pictureOf = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
  // the stone as a net: wide where it lies flat, ever finer where it does not, as round a finger or an ear. px: its height as a picture; seen: where there is anything at all
  const netOf = async (px, w, h, loose, seen) => {
    const X = w - 1, Y = h - 1, Z = new Float32Array(w * h), mark = new Uint8Array(w * h), id = new Int32Array(w * h).fill(-1), leaves = [], P = [], U = [], Q = [], g = new T.BufferGeometry();
    for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++, n++) { const v0 = px[n * 4]; let s = 0, q = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const v = px[(clamp(i + a, 0, X) + clamp(j + b, 0, Y) * w) * 4], k = (2 - Math.abs(a)) * (2 - Math.abs(b)); if (Math.abs(v - v0) < 7) { s += v * k; q += k; } } Z[n] = s / q / 255 * 1.9 - .6; }
    await pause();
    const uneven = (n, s) => { const a = Z[n], b = Z[n + s], c = Z[n + s * w], d = Z[n + s + s * w]; for (let q = 0; q <= s; q++) for (let p = 0; p <= s; p++) { const u = p / s, v = q / s; if (Math.abs(Z[n + p + q * w] - (a * (1 - u) + b * u) * (1 - v) - (c * (1 - u) + d * u) * v) > loose) return true; } return false; };
    const split = (n, s) => { if (s > 1 && uneven(n, s)) { const q = s / 2; split(n, q); split(n + q, q); split(n + q * w, q); split(n + q + q * w, q); } else { leaves.push(n, s); mark[n] = mark[n + s] = mark[n + s * w] = mark[n + s + s * w] = 1; } };
    for (let j = 0; j < Y; j += 8) for (let i = 0; i < X; i += 8) split(i + j * w, 8);
    const v = (n) => {
      if (id[n] >= 0) return id[n]; let x = n % w, y = Math.floor(n / w);
      if (x > 1 && y > 1 && x < X - 1 && y < Y - 1) { // beside a drop the point slides a little, so that the outline runs in a smooth line and not in tiny stairs
        let lo = 9, hi = -9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const z = Z[n + a + b * w]; if (z < lo) lo = z; if (z > hi) hi = z; }
        if (hi - lo > .05) { let s = 0, q = 0, gx = 0, gy = 0; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const k = Math.exp(-(a * a + b * b) * .42), z = clamp(Z[n + a + b * w], lo, hi) - (lo + hi) / 2; s += z * k; q += k; gx += z * a * k * .84; gy += z * b * k * .84; } const l = Math.hypot(gx, gy), d = s / (l + 1e-9); if (l / q > (hi - lo) * .15 && Math.abs(d) < 1) { const e = (Z[n] > (lo + hi) / 2 ? .5 : -.5) - d; x += gx / l * e; y += gy / l * e; } }
      }
      id[n] = U.length / 2; U.push(x / X, 1 - y / Y); P.push((x / X - .5) * 2.9, (1 - y / Y) * 3.1, Z[n]); return id[n];
    };
    const any = (n, s) => { for (let q = 0; q <= s; q++) for (let p = 0; p <= s; p++) if (seen[n + p + q * w]) return true; return false; };
    for (let l = 0; l < leaves.length; l += 2) { // a wide patch takes in every point its finer neighbours have on the common edge, so nothing gapes
      const n = leaves[l], s = leaves[l + 1]; if (seen && !any(n, s)) continue; const ring = [], side = (from, step) => { for (let k = 0; k < s; k++) if (mark[from + k * step]) ring.push(v(from + k * step)); }; side(n, w); side(n + s * w, 1); side(n + s + s * w, -w); side(n + s, -1);
      if (ring.length === 4) { const [a, b, c, d] = ring; Math.abs(P[a * 3 + 2] - P[c * 3 + 2]) < Math.abs(P[b * 3 + 2] - P[d * 3 + 2]) ? Q.push(a, b, c, a, c, d) : Q.push(a, b, d, b, c, d); continue; } // cut along the flatter diagonal
      const c = v(n + s / 2 + s / 2 * w); ring.forEach((a, k) => Q.push(c, a, ring[(k + 1) % ring.length]));
    }
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setAttribute("normal", new T.Float32BufferAttribute(Float32Array.from(P, (_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(Q);
    return { g, Z };
  };
  const carveOne = async ({ m, cv, o }, [sheet, height]) => {
    const [a, b] = await Promise.all([pictureOf(sheet), pictureOf(height)]), w = b.width, h = b.height, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(b, 0, 0); const px = x.getImageData(0, 0, w, h).data;
    const t = new T.Texture(await createImageBitmap(a, { imageOrientation: "flipY", colorSpaceConversion: "none", premultiplyAlpha: "none" }));
    t.format = T.RedFormat; t.flipY = false; t.anisotropy = small ? 4 : 12; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; cv.value = t; gl.initTexture(t); await pause();
    const { g } = await netOf(px, w, h, small ? .02 : .012);
    g.computeBoundingSphere(); m.geometry.dispose(); m.geometry = g; m.visible = true; stretches.push([m, o.z - 2, o.z + 2]); near2.forEach((n) => { if (n.of) n.l.shadow.needsUpdate = gl.shadowMap.needsUpdate = true; });
  };
  // Spiders on their threads
  const leg = (s, k) => new T.TubeGeometry(new T.CatmullRomCurve3([[.012 * s, 0, 0], [.05 * s, .035, (k - 1.5) * .022], [.085 * s, .012, (k - 1.5) * .042], [.1 * s, -.045, (k - 1.5) * .055]].map((p) => new T.Vector3(...p))), 8, .0028, 5);
  const spiderGeo = merge([[ball(), 0x1b1410, M(0, .005, .035, .026, .023, .034)], [ball(), 0x33261c, M(0, 0, -.012, .016, .013, .018)], ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((k) => [leg(s, k), 0x2a1f17]))]);
  const spiders = [[13, 1.95], [33.5, 1.15], [62, 1.9]].map(([d, a], i) => {
    const w = wall(d + IN, a), m = add(spiderGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 })), line = add(new T.CylinderGeometry(.0016, .0016, 1, 4).translate(0, -.5, 0), new T.MeshBasicMaterial({ color: 0x6f6a62, transparent: true, opacity: .4 }));
    line.position.set(w.x, w.y, w.z); m.position.copy(line.position); m.rotation.x = Math.PI / 2; m.scale.setScalar(1.2); return { m, line, y: w.y, p: i * 2.1 };
  });
  // Fireflies
  cloud(pts(small ? 70 : 140, (i, a, b, p) => { const z = i % 4 ? -rnd(1, LAMP_D - 6) : rnd(0, 7); p.set([(z < 0 ? bend(-z) : 0) + rnd(-2.6, 2.6) * (z > 0 ? 2 : 1), rnd(.4, 2.6), z], i * 3); a.set([rnd(0, 6), rnd(.4, 1), rnd(.5, 1.1), 0], i * 4); }),
    "uniform float t,px; attribute vec4 a,b; varying float o; void main(){ vec3 q=position+vec3(sin(t*.31*a.y+a.x*3.),sin(t*.43+a.x*5.)*.5,cos(t*.27+a.x*2.))*.7; vec4 c=modelViewMatrix*vec4(q,1.); o=pow(max(0.,sin(t*a.y*1.3+a.x*4.)),3.)*smoothstep(.4,1.5,-c.z); gl_PointSize=px*a.z*2.2/-c.z; gl_Position=projectionMatrix*c; }",
    "varying float o; void main(){ float e=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(vec3(.75,1.,.28)*(pow(e,8.)*3.+e*e*.12)*o,1.); }", true);
  // Dust in lamplight
  cloud(pts(small ? 190 : 480, (i, a, b, p) => { const z = -rnd(3, LAMP_D + 7); p.set([bend(-z) + rnd(-3, 3), rnd(.2, 4), z], i * 3); a.set([rnd(0, 6), rnd(.5, 1), rnd(.3, 1), 0], i * 4); }),
    "uniform float t,px; attribute vec4 a,b; varying float o; void main(){ vec3 q=position+vec3(sin(t*.2+a.x*3.)*.25,sin(t*.16+a.x*5.)*.2,0.); vec4 c=modelViewMatrix*vec4(q,1.); o=smoothstep(.4,1.8,-c.z)*smoothstep(9.,3.,-c.z); gl_PointSize=px*a.z*.7/-c.z; gl_Position=projectionMatrix*c; }",
    "varying float o; void main(){ gl_FragColor=vec4(vec3(1.,.72,.42)*smoothstep(.5,0.,length(gl_PointCoord-.5))*o*.28,1.); }", true);
  // Motes of light that go on leaving the palm leaves once they have formed, and drift up through the dark behind the visitors' questions
  const drift = { value: 0 }, sway = { value: new T.Vector3() }, embers = cloud(pts(small ? 90 : 210, (i, a, b, p) => { p.set([lampX + rnd(-.52, .52), LY + .24, lampZ + .02 + rnd(-.16, .16)], i * 3); a.set([rnd(0, 1), rnd(7, 15), rnd(.45, 1), rnd(0, 6.283)], i * 4); b.set([rnd(-1, 1), rnd(.75, 1.35), rnd(-1, 1), rnd()], i * 4); }),
    `uniform float t,px,drift; uniform vec3 sway; attribute vec4 a,b; varying float o,k,big; void main(){ k=fract(t/a.y+a.x); float s=k*a.y, w=smoothstep(0.,.35,k);
      vec3 q=position+vec3(b.x,0.,b.z)*(.05+k*1.25)*(.4+w)+sway*(k*k*.7+k*.5)*b.y; q.y+=(1.-exp(-k*2.3))*2.75*b.y; q+=vec3(sin(s*1.1+a.w),sin(s*.7+a.w*2.)*.6,cos(s*.9+a.w*1.7))*.16*w+vec3(sin(s*2.9+a.w*3.),0.,cos(s*2.3+a.w))*.045*w;
      vec4 c=modelViewMatrix*vec4(q,1.); o=drift*step(b.w,drift*1.2)*smoothstep(0.,.02,k)*pow(1.-k,1.15)*(.55+.45*sin(s*(3.+a.z*5.)+a.w*5.))*smoothstep(.3,1.,-c.z); big=smoothstep(1.7,.5,-c.z); gl_PointSize=px*a.z*(1.5+big*2.)/max(.4,-c.z); gl_Position=projectionMatrix*c; }`,
    "varying float o,k,big; void main(){ float r=length(gl_PointCoord-.5)*2., e=max(0.,1.-r); vec3 c=mix(vec3(1.,.94,.8),vec3(1.,.72,.4),smoothstep(.1,.8,k)); gl_FragColor=vec4(c*mix(pow(e,5.)*4.5+e*e*.22,smoothstep(1.,.75,r)*.3,big)*o,1.); }", true);
  embers.material.uniforms.drift = drift; embers.material.uniforms.sway = sway;
  await pause();
  const shrine = makeShrine({ T, scene, small, time, px, O: { x: lampX, y: LY, z: lampZ }, on, envMap, N2, netOf, soul, SOUL }); // the Siddha at the end of the walk, and the book he becomes
  await pause();

  // ---- Light ----
  const sky = new T.HemisphereLight(0x9fc0cc, 0x39402c, 1.9); scene.add(sky);
  const woodSun = new T.DirectionalLight(0xffe4ae, 0); woodSun.position.set(-10, 30, -12); scene.add(woodSun, woodSun.target); // the sun over the forest; under the trees it comes through only in flecks
  const sun = new T.SpotLight(0xe4eff2, 4.8, 62, .62, .9, 0); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; sun.shadow.camera.near = 1; sun.shadow.camera.far = 60; sun.shadow.bias = -.0015; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const lampLight = new T.PointLight(0xffc684, 50, 30, 1.6); lampLight.position.set(lampX, LY + 2, lampZ); scene.add(lampLight);
  const pool = Array.from({ length: LIT - 1 }, () => { const l = new T.PointLight(0xffba7c, 14.5, 7.8, 1.85); scene.add(l); return l; });
  // The two nearest flames throw true shadows: each takes over from its torch as the visitor comes close
  near2 = small ? [] : [0, 1].map(() => { const l = new T.PointLight(0xffba7c, 0, 7.8, 1.85); l.castShadow = true; l.shadow.mapSize.set(768, 768); l.shadow.camera.near = .12; l.shadow.bias = -.014; l.shadow.normalBias = 0; l.shadow.radius = 2.2; l.shadow.autoUpdate = false; scene.add(l); return { l, of: null }; });
  scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
  sun.position.set(-9, 17, 21); sun.target.position.set(.5, 2, -2);
  gl.shadowMap.needsUpdate = true;
  const airWood = new T.Color(0x2a3b38), skyDay = new T.Color(0x9fc0cc), skyWood = new T.Color(0xc2d6cf), gndDay = new T.Color(0x39402c), gndWood = new T.Color(0x2c4630), airOut = new T.Color(0x33454b), airIn = new T.Color(0x020405), airLamp = new T.Color(0x07080a), air = new T.Color();
  scene.fog = new T.FogExp2(0, .03); scene.background = air;

  // ---- Lens: glow, vignette and fine grain ----
  const rt = (s = 0) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: s, depthBuffer: s > 0 });
  const full = lite ? new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true }) : rt(small ? 2 : 4), seen = rt(), flipped = rt(), b1 = rt(), b2 = rt(), c1 = rt(), c2 = rt(), r1 = rt(), r2 = rt(), field = rt(); sea.value = field.texture; solid.value = full.texture;
  flipped.depthBuffer = true; grab.value = seen.texture; mirror.value = flipped.texture;
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), card = new T.Mesh(new T.PlaneGeometry(2, 2)), lens = new T.Scene(); card.frustumCulled = false; lens.add(card);
  const pass = (u, f) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;" + f });
  const bright = pass({ a: { value: null }, s: { value: new T.Vector2() }, k: { value: 1 } }, "uniform sampler2D a; uniform vec2 s; uniform float k; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); c+=min(texture2D(a,u+o*s).rgb,vec3(8.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*mix(1.,smoothstep(.55,1.6,l),k),1.); }");
  const blur = pass({ a: { value: null }, s: { value: new T.Vector2() } }, "uniform sampler2D a; uniform vec2 s; void main(){ vec3 c=texture2D(a,u).rgb*.227; c+=(texture2D(a,u+s*1.385).rgb+texture2D(a,u-s*1.385).rgb)*.316; c+=(texture2D(a,u+s*3.231).rgb+texture2D(a,u-s*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }");
  const shape = { value: 1 }, dawn = { value: 0 }, dawnAt = { value: new T.Vector3(.5, .5, 0) }, heartAt = new T.Vector3();
  // Water left on the lens by the falls (lens-water.js): the last pass draws the picture through it. Without that file the view stays dry
  const wet = window.makeLensWater ? makeLensWater(T, { mouth: 3.6, falls: springs.map((o) => ({ ...o.at, d: o.d })), scene, small }) : { uniforms: {}, glsl: "vec3 wetLens(vec2 u){ return texture2D(a,u).rgb; }", update() {}, level: () => 0 };
  const finish = pass({ a: { value: full.texture }, b: { value: b1.texture }, c: { value: c1.texture }, t: time, shape, dawn, dawnAt, r: { value: r1.texture }, rk: { value: 0 }, ...wet.uniforms }, `uniform sampler2D a,b,c,r; uniform float t,shape,rk,dawn; uniform vec3 dawnAt; ${N2}
      ${wet.glsl}
      void main(){ vec3 x=wetLens(u); if(rk>0.) x+=texture2D(r,u).rgb*rk; x+=texture2D(b,u).rgb*.4+texture2D(c,u).rgb*.5; if(dawn>.001){ vec2 e=(u-dawnAt.xy)*vec2(shape,1.); x*=1.+dawn*(.4+1.2*exp(-dot(e,e)*mix(14.,2.,dawnAt.z))); } vec2 q=u-.5; /* the light out of his heart opens over everything, then draws back: all is lit up by it, nothing is veiled */ x*=1.-dot(q,q)*.8; gl_FragColor=vec4(x,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.3,.59,.11)); g=mix(vec3(l),g,1.1); g=mix(g,g*g*(3.-2.*g),.28); // a little more life in colour and contrast
      gl_FragColor.rgb=g+(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.02; }`);
  const rays = woodland && pass(woodland.beams.uniforms, woodland.beams.fragmentShader);
  // The mist of the old forest, as in a cloud forest: it thickens with distance, so that the near trees stay clear and dark and layer after layer behind them fades into a soft grey-green, lightest towards the sky.
  // It is laid over everything seen through the trees by how far off the solid thing behind stands (its distance is kept from the first picture, mistDepth), so the falls and the fires in the mouth are lost in it like everything else that far off;
  // the open ground before the falls is full of the falls' own spray (sp2, from the mouth out to 9.5 m). As the visitor comes out of the trees it thins away, a little with every step, until the falls stand clear
  const mistDepth = woodland ? rt() : null, keepDepth = woodland && pass({ a: { value: full.texture } }, "uniform sampler2D a; void main(){ gl_FragColor=vec4(texture2D(a,u).a); }");
  const mist = woodland ? on(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
    uniforms: { t: time, dep: { value: mistDepth.texture }, lens: { value: new T.Vector4() }, turn: { value: new T.Matrix3() }, at: { value: new T.Vector3() }, k: { value: 0 }, ks: { value: 0 }, sig: { value: .0435 }, sp2: { value: .55 }, lo: { value: new T.Color() }, hi: { value: new T.Color() }, sp: { value: new T.Color() }, sunD: { value: new T.Vector3(-10, 30, -12).normalize() }, ip: { value: new T.Vector2(1, 1) } },
    vertexShader: "varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `uniform sampler2D dep; uniform vec4 lens; uniform mat3 turn; uniform vec3 at,lo,hi,sp,sunD; uniform float t,k,ks,sig,sp2; uniform vec2 ip; varying vec2 u; ${N2}
      float far(float a,float l,vec3 d){ float r=a>1.01?min((a-1.)*l,50.):50.; return d.z<-.01?min(r,(at.z-1.5)/(-d.z)):r; } /* past fifty metres all is equally lost, open sky and the far dark of the cave alike; and the curtain of the falls, the rock it strikes and the mouth behind it are lost as one, as far off as the falls */
      vec3 thick(float r,vec3 d,float n){ float low=exp(-max(0.,at.y+d.y*min(r,30.)*.5)/3.), tf=k*pow(r*sig,2.5)*(.68+.64*n)*(.85+.35*low); /* thicker low down, between the trunks */
        float ze=at.z+d.z*r, ls=d.z<-.02?max(0.,min(at.z,9.5)-max(ze,-2.))/(-d.z):0., ts=ks*sp2*ls*(.7+.6*n); return vec3(tf,ts,1.-exp(-tf-ts)); } /* the spray of the falls fills the open ground before them */
      void main(){ vec2 p=u*2.-1.; vec3 d=turn*vec3((p+lens.zw)/lens.xy,-1.); float l=length(d); d/=l;
        float rc=far(texture2D(dep,u).r,l,d), rm=rc; for(int i=0;i<4;i++){ vec2 o=i==0?vec2(ip.x,0.):i==1?vec2(-ip.x,0.):i==2?vec2(0.,ip.y):vec2(0.,-ip.y); rm+=far(texture2D(dep,u+o).r,l,d); }
        float r=mix(rc,rm*.2,smoothstep(8.,16.,rc)), n=0.; /* some way off the mist goes by the mean distance of the pixel and its four neighbours, as the eye sees fine things through mist, softened: small leaves there are little else but edges, whose kept distance is a mean of the leaf and what lies behind it, and they would stand out of the mist in dark grains, while the air seen through a gap in a bush would be a light speck; near things keep their own distance */
        for(int i=0;i<3;i++){ float s=min(r,4.+float(i*i)*9.); vec3 w=at+d*s; n+=vn(w.xz*.12+w.y*.08+vec2(t*.011,-t*.007))*.62+vn(w.zx*.33+w.y*.19-vec2(t*.017,t*.01))*.38; } n/=3.; /* the mist is not even: it drifts in banks */
        vec3 m=thick(r,d,n);
        float up=smoothstep(-.25,.65,d.y); vec3 cf=mix(lo,hi,up)*(.84+.32*n)+hi*(.28*pow(max(0.,dot(d,sunD)),3.)+.7*smoothstep(.3,.95,d.y)), cs=sp*(.86+.28*n);
        gl_FragColor=vec4((cf*m.x+cs*m.y)/max(m.x+m.y,1e-5),m.z); }` })), 2, 9.5) : null; // after the falls and the fires, before the motes in the sun, which are near
  const mistLo = new T.Color(0x1c2d28), mistHi = new T.Color(0x4c6660), mistSp = new T.Color(0x4b5f5f), mistLoOut = new T.Color(0x2c3a3c), mistHiOut = new T.Color(0x76898e), mistAir = new T.Color(), mistAir2 = new T.Color();
  const dome = woodland ? on(new T.Mesh(new T.SphereGeometry(60, 24, 12), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false })), 0, -1) : null; // while the mist is on, the open air is a round wall sixty metres off, of the air's colour, so that the edge of a far trunk or leaf against it is a mean of two distances, not of a distance and of nothing, and takes its share of mist
  const run = (m, to) => { card.material = m; gl.setRenderTarget(to); gl.render(lens, flat); };
  const shrink = (from, to, k) => { bright.uniforms.a.value = from.texture; bright.uniforms.s.value.set(1 / from.width, 1 / from.height); bright.uniforms.k.value = k; run(bright, to); };
  const soften = (x, y) => { blur.uniforms.a.value = x.texture; blur.uniforms.s.value.set(1 / x.width, 0); run(blur, y); blur.uniforms.a.value = y.texture; blur.uniforms.s.value.set(0, 1 / x.height); run(blur, x); };

  // ---- The walk ----
  // The walk is measured in steps of scrolling. Between the rishis a step carries the visitor a metre along the cave. At each rishi he is given steps of
  // his own, in which the walk barely moves: he steps up to the stone, stands before it, and steps back. So the visits add to the walk, and never hurry it
  const RISE = 2.2, LEAVE = 3.2, HOLD = 1, SLOW = .92, visits = seats7.map(() => 0), wide = seats7.map(() => 1);
  const visitOf = (T, k) => { const R = RISE * wide[k], L = LEAVE * wide[k], H = HOLD * wide[k] / 2; return smooth((T - visits[k] + H + R) / R) * smooth((visits[k] + H + L - T) / L); }; // stepping back is gentler than stepping up
  let line = null;
  const timeline = (from, span) => { // from: metres before the mouth where the walk begins; span: metres walked in all
    if (line && line.from === from && line.span === span) return line;
    const want = seats7.map((o) => o.d - 2.3 + from), h = .02; want.forEach((w, k) => { visits[k] = w; }); let total = span, n = 0, W = null;
    for (let it = 0; it < 14; it++) {
      // the walk covers less ground per scroll as it nears the lamp: each visit is widened or narrowed to match, so all take the same scrolling
      const slope = (t) => Math.pow(Math.max(.02, 1 - t / total), .1 / 1.1), mean = visits.reduce((v, t) => v + slope(t), 0) / visits.length; visits.forEach((t, k) => { wide[k] = slope(t) / mean; });
      n = Math.ceil(total / h); W = new Float32Array(n + 1);
      for (let i = 0; i < n; i++) { const t = (i + .5) * h; let v = 0; for (let k = 0; k < visits.length; k++) v = Math.max(v, visitOf(t, k)); W[i + 1] = W[i] + (1 - SLOW * v) * h; }
      total += span - W[n]; want.forEach((w, k) => { visits[k] += w - W[Math.min(n, Math.round(visits[k] / h))]; }); // until the whole cave is walked, and he stands still exactly before each rishi
    }
    line = { from, span, total, h, n, W }; return line;
  };
  const walked = (t) => { const e = clamp(t / line.h, 0, line.n), i = Math.min(line.n - 1, Math.floor(e)); return mix(line.W[i], line.W[i + 1], e - i); };
  // Where the visitor stands before each rishi: just so far off that the whole figure fills the screen together with the name carved under him.
  // [distance, height of the eye over the foot of the stone], for wide screens; an upright screen shows more than that anyway
  const VIEW = [[3.86, 1.49], [4.26, 1.775], [3.84, 1.53], [4.12, 1.73], [3.8, 1.46], [3.86, 1.54], [4.1, 1.6]];
  const framing = (i) => tall ? { D: 3.6, y: 1.72, ly: 1.78, lift: .8 } : { D: VIEW[i][0], y: VIEW[i][1], ly: VIEW[i][1], lift: 1 };
  const sights = [...FALLS.map((f) => [-f.z, f.x, 1.75, f.z + .2, .3]), [DEN + .5, snake.x, denY + .5, snake.z, .56]]; let seeing = 0, pace = 0, lastZ = null;
  let change = 0, dwell = 0, drawn = 0, openK = 0, jump = false, bookOnly = false, round = null, spinning = 0, tick = 0, packed = true, W = 1, H = 1, tall = false, start = 11, q = null, last = 0, dpr = 1, slow = 0, strain = 0, frames = 0, sx = 0, sy = 0, mx = 0, my = 0, startled = -99, wasNear = false, sharp = 0;
  // Before the Siddha he comes to a halt. When the Siddha has become the book, he goes up to it. Metres from the middle of the rock, height of the eye, height he looks at
  // After the change he goes up to the palm leaves and looks down on them (b in shrineAt)
  const CHANGE = .823, HOLDS = .85, QUICK = 2.2, BEFORE = () => tall ? 5.5 : 4.5, shrineAt = (q) => { const k = smooth((q - HOLDS - .004) / .1), a = tall ? [5.5, 1.62, 2.45 - shrine.DROP] : [4.5, 1.6, 2.3 - shrine.DROP], b = tall ? [.5, 2.45, .82] : [.32, 1.8, .82]; return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; }; // he changes the moment the visitor moves on towards him, and QUICK times faster than RITE is written: a Siddha does not stay to be looked at
  // How fast the visitor may go. The scroll says where he should be; he goes there at a walker's pace, measured by how far he moves and how far he turns his
  // head together. So one turn of the wheel never throws him forward or swings his gaze round, anywhere in the cave. Far behind, he hurries
  const asWas = (q) => q < .82 ? .82 - (.82 - q) * Math.pow(line.total / (line.total - IN), 1 / 1.1) : q; // where the scroll stood on the walk as it was, so many metres before its end: he turns to the Siddha just where he did
  const toLamp = (dep) => smooth((dep - LAMP_D + 8.4) / 3); // once round the last turn he looks to the Siddha, and keeps looking at him
  const way = (q) => { // the path of "render" without its breathing: where he is, and which way he looks
    const go = clamp(q / .82), d = start - walked(line.total * (1 - Math.pow(1 - go, 1.1))) - lampZ, T1 = line.total * (1 - Math.pow(1 - go, 1.1)), here = smooth((asWas(q) - .745) / .11), z = lampZ + d - BEFORE() + shrineAt(q)[0], dep = -z, az = z - 4.5;
    let x = mix(dep > 0 ? bend(Math.min(dep, LAMP_D)) : 0, lampX, here), zz = z, lx = mix(az < 0 ? bend(Math.min(-az, LAMP_D)) : 0, lampX, Math.max(here, toLamp(dep))), lz = mix(az, lampZ, here); const seen = [];
    let stands = 0; for (const [i, o] of seats7.entries()) { const a = visitOf(T1, i) * (1 - here); if (a < .002) continue; stands = Math.max(stands, a); const f = framing(i), k = smooth(a); seen.push([o, k]); x += (o.x + o.sx * f.D - x) * k * .97; zz += (o.z + o.cx * f.D - zz) * k * .97; }
    for (const [at, X, , Z, k] of sights) { const w = Math.exp(-Math.pow((dep - at + 3.3) / 1.75, 2)) * (tall ? k > .8 ? 1 : k > .5 ? .94 : .8 : k) * (1 - here); lx += (X - lx) * w; lz += (Z - lz) * w; }
    for (const [o, k] of seen) { lx += (o.x - lx) * k; lz += (o.z - lz) * k; }
    return [x, zz, Math.atan2(lx - x, zz - lz), stands];
  };
  const CAVE = .8534, share = (p) => p < CAVE ? p * .82 / CAVE : .82 + (p - CAVE) * .18 / (1 - CAVE); // the first 85% of the scrolling leads through the cave, the rest belongs to the Siddha and the book; the path itself counts them as 82 and 18
  const PACES = 1800; let effort = null, effortOf = "", at = 0, speed = 0; // effort[i]: seconds of easy walking from the start to scroll i / PACES
  const spent = (p) => { const e = clamp(p) * PACES, i = Math.min(PACES - 1, Math.floor(e)); return mix(effort[i], effort[i + 1], e - i); };
  const stride = (p, dt) => {
    p = share(p);
    line = timeline(start, start - lampZ - BEFORE()); const key = start + "/" + tall;
    if (key !== effortOf) { effortOf = key; effort = new Float32Array(PACES + 1);
      const far = new Float32Array(PACES + 1), v2 = new Float32Array(PACES + 1).fill(1), GENTLE = 1.5; let a = way(0); // far: what each stretch asks of him; v2: how fast he may take it, squared. He slows down before he stops at a rishi, and sets out again gently
      for (let i = 1; i <= PACES; i++) { const b = way(i / PACES), t = Math.abs(Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2]))); far[i] = Math.hypot(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.1, t / .85); v2[i] = Math.min(b[3] > .985 ? .02 : 1, v2[i - 1] + 2 * GENTLE * far[i]); a = b; }
      for (let i = PACES; i > 0; i--) v2[i - 1] = Math.min(v2[i - 1], v2[i] + 2 * GENTLE * far[i]);
      for (let i = 1; i <= PACES; i++) effort[i] = effort[i - 1] + far[i] / Math.sqrt((v2[i - 1] + v2[i]) / 2) + 8 / PACES;
      at = spent(q === null ? p : q); speed = 0; }
    const goal = spent(p); for (let left = dt; left > 1e-4; left -= .02) { const h = Math.min(left, .02), gap = goal - at, want = Math.sign(gap) * Math.min(Math.abs(gap) * 3.2, 1 + .6 * Math.max(0, Math.abs(gap) - .8) + .7 * Math.max(0, Math.abs(gap) - 5)); speed += (want - speed) * (1 - Math.exp(-h * 13)); at += speed * h; if ((goal - at) * gap < 0) { at = goal; speed = 0; } }
    let lo = 0, hi = PACES; while (hi - lo > 1) { const m = lo + hi >> 1; if (effort[m] <= at) lo = m; else hi = m; } return (lo + clamp((at - effort[lo]) / (effort[lo + 1] - effort[lo]))) / PACES;
  };
  // Where the scrolling must be for the visitor to stand before the first rishi, and how many seconds of easy walking that is from here
  const firstStop = () => { const s = Math.pow(Math.max(0, 1 - visits[0] / line.total), 1 / 1.1), p = (1 - s) * CAVE; return [p, Math.abs(spent(share(p)) - at)]; };
  const after = [], POSES = { // [way round the palm leaves, distance, height of the eye, height it looks at, book moved across, book moved down]. One full round, clockwise: at the end the picture faces him again
    wide: [[.25, 3.6, 3.1, 1.3, .27, .02], [-2.1, 2.9, 3.05, 3.2, 0, .3], [-6.283, 3.2, 2.6, 1.85, 0, -.2]], // the open bundle's board and leaves stand in the air over it (SLOT in shrine3d.js): the eye looks up to them
    tall: [null, null, [0, 3, 3.1, 2.3, 0, -.25]], // on a narrow screen the open bundle stays as it is and goes up with the page as the questions come, so that no question lies over its leaves; it comes down again over the farewell, without going round
  };
  // When the bundle opens he steps back and looks up at what rises out of it (OPEN in shrine3d.js): far enough for all of it to fit, whatever the shape of the screen
  const openAt = (a) => { if (openK <= 0) return a; const o = shrine.OPEN[tall ? 1 : 0], h = Math.tan(cam.fov * Math.PI / 360), D = Math.max(o.d, o.need[0] / (h * cam.aspect), o.need[1] / h); return [mix(a[0], D * Math.cos(o.th), openK), mix(a[1], o.C[1] + D * Math.sin(o.th), openK), mix(a[2], o.C[1], openK)]; };
  const held = new T.Vector3(), look = new T.Vector3(), up1 = new T.Vector3(0, 1, 0), under = new T.PerspectiveCamera(), fwd = new T.Vector3(), clipAt = new T.Plane(), clip4 = new T.Vector4(), q4 = new T.Vector4();
  under.layers.set(0); under.layers.enable(1);
  // Draw the cave as the water sees it: from below the surface, looking up, with everything under the surface cut away.
  const drawMirror = (ox, oy) => {
    cam.updateMatrixWorld(); under.position.set(cam.position.x, -cam.position.y, cam.position.z);
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); fwd.y *= -1; under.up.set(0, 1, 0).applyQuaternion(cam.quaternion); under.up.y *= -1;
    under.lookAt(fwd.add(under.position)); under.fov = cam.fov; under.zoom = cam.zoom; under.aspect = cam.aspect; under.near = cam.near; under.far = cam.far; under.setViewOffset(W, H, ox * W, -oy * H, W, H);
    under.updateMatrixWorld(); clipAt.normal.set(0, 1, 0); clipAt.constant = .02; clipAt.applyMatrix4(under.matrixWorldInverse);
    const e = under.projectionMatrix.elements, n = clipAt.normal; clip4.set(n.x, n.y, n.z, clipAt.constant);
    q4.set((Math.sign(n.x) + e[8]) / e[0], (Math.sign(n.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip4.multiplyScalar(2 / clip4.dot(q4)); e[2] = clip4.x; e[6] = clip4.y; e[10] = clip4.z + 1; e[14] = clip4.w;
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert();
    inMirror.value = 1; gl.setRenderTarget(flipped); gl.render(scene, under); inMirror.value = 0;
  };
  const sizeAll = () => {
    gl.setPixelRatio(dpr); gl.setSize(W, H, false); const w = Math.round(W * dpr), h = Math.round(H * dpr); full.setSize(w, h); res.value.set(w, h); field.setSize(w, h); seen.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); { const k = lite ? .28 : small ? .4 : .6; flipped.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
    [b1, b2].forEach((r) => r.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2))); [c1, c2].forEach((r) => r.setSize(Math.max(1, w >> 4), Math.max(1, h >> 4))); if (woodland) { [r1, r2].forEach((r) => r.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2))); mistDepth.setSize(w, h); mist.material.uniforms.ip.value.set(1 / w, 1 / h); } px.value = h * .03;
  };
  const eyeAt = (z) => { let s = 0; for (let k = -2; k <= 2; k++) { const zz = z + k * .5; s += ground(zz < 0 ? bend(-zz) : 0, zz); } return Math.max(.05, s / 5); };
  const place = (mesh, i, s) => { dummy.scale.setScalar(s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); };
  const api = {
    lost: false, forest: !!woodland,
    async carve(stone) { // nearest first; a phone only fetches what it is about to reach
      for (const left = [...reliefs]; left.length && !api.lost;) { const here = -(api.now ? api.now.z : 0), far = (r) => Math.abs(r.o.d - here - 4), r = left.sort((a, b) => far(a) - far(b))[0]; if (small && far(r) > 22) { await new Promise((ok) => setTimeout(ok, 300)); continue; } left.shift(); try { await carveOne(r, await stone(r.o.k)); } catch (e) { console.info("carving", e && e.message); } await pause(); }
    },
    async enshrine(siddha, picture) { // the Siddha arrives while the visitor is still on his way; without him the book is there from the start
      const upload = async (l) => { for (const t of l) { if (api.lost) return; gl.initTexture(t); await new Promise((ok) => setTimeout(ok, 60)); } }; if (picture) picture().then((src) => shrine.picture(src, pictureOf)).then((t) => upload([t])).catch((e) => console.info("the book keeps its plain title", e && e.message));
      try { while (small && !api.lost && -(api.now ? api.now.z : 0) < 42 + IN) await new Promise((ok) => setTimeout(ok, 300)); if (!api.lost) await upload(await shrine.load(await siddha(), pictureOf)); } catch (e) { bookOnly = true; console.info("siddha", e && e.message); }
    },
    resize(w, h, stacked) {
      W = w; H = h; tall = stacked; if (frames < 1) dpr = Math.min(devicePixelRatio || 1, lite ? 1 : small ? 1.25 : 1.5);
      cam.aspect = W / H; const f = tall ? Math.max(W * 1.2, H * .62) : Math.min(H, W * .62);
      cam.fov = 2 * Math.atan(H / 2 / f) * 180 / Math.PI; start = tall ? 13 : 11; sizeAll();
    },
    point(x, y) { mx = x; my = y; },
    firstStop,
    render(p, t, ease, rooms, rest, intro = 1) { // intro: how far the walk through the forest has come, before any scrolling // rooms: how far the visitor has come into the questions, the palm leaves and the farewell
      const took = last ? (t - last) / 1000 : 0, dt = Math.min(.1, took) || 0; last = t; const s = t / 1000; time.value = s % 4000; fallT.value = time.value * PACE.falls; calmT.value = time.value * PACE.stream; dripT.value = time.value * PACE.drips; /* took: the true time since the last frame, however long */
      if (q === null && p > .97) { change = 60; jump = true; } // whoever opens the page further down finds the book already there, and open
      const wait = change < RITE.land + .35; q = stride(wait ? Math.min(p, CAVE + (HOLDS - .82) * (1 - CAVE) / .18) : p, dt); // a body has weight: it takes a moment to start and to stop. While the Siddha turns to light, the visitor stands still
      dwell = q > .812 ? dwell + dt : 0; if (q > CHANGE && (shrine.ready() || bookOnly)) change = Math.min(60, bookOnly && !change ? 60 : change + dt * QUICK * (rooms && rooms[0] > .25 && wait ? 1.6 : 1)); else if (q < CHANGE - .006 && change > 0 && !bookOnly) change = Math.max(0, Math.min(change, RITE.land + .2) - dt * 2.4); // going back, he returns out of the light
      sx += (mx - sx) * (1 - Math.exp(-dt * 3)); sy += (my - sy) * (1 - Math.exp(-dt * 3));
      const near = BEFORE(), go = clamp(q / .82), line = timeline(start, start - lampZ - near), steps = line.total * (1 - Math.pow(1 - go, 1.1)), U = walked(steps) - start, u0 = -U, [stand, eyeY, lookY] = openAt(shrineAt(q)), d = u0 - lampZ - near + stand; // the step slows to a halt before each rishi, and only slowly takes up again
     
      const here = smooth((asWas(q) - .745) / .11), turn = here * Math.sin(s * .25) * .06;
      const z = lampZ + Math.cos(turn) * d, dep = -z, c = dep > 0 ? bend(Math.min(dep, LAMP_D)) : 0;
      const step = d * 2.6, inside = smooth((dep + 1) / 5) * (1 - here), stoop = dep > 0 ? smooth((3.35 - size(Math.min(dep, END))[1]) / .6) * .17 * inside : 0;
      const walkY = eyeAt(z) + 1.6 - stoop - Math.pow(Math.abs(Math.cos(step)), 1.6) * .046 * (1 - here) + Math.sin(s * 1.25) * .007 + noise(s * .4, 3, 1) * .016 * inside;
      cam.position.set(mix(c + Math.sin(step) * .042 + noise(s * .33, 7, 2) * .03 * inside + asBefore(dep, (e) => noise(e * .22, 4, 9)) * .25 * inside, lampX + Math.sin(turn) * d, here) + sx * .2, mix(walkY, eyeY, here) - sy * .12, z);
      const az = z - 4.5, ac = az < 0 ? bend(Math.min(-az, LAMP_D)) : 0;
      look.set(mix(ac, lampX, Math.max(here, toLamp(dep))) + sx * .25, mix(1.75 + .75 * smooth((z - 1) / 8), lookY, here) - sy * .1, mix(az, lampZ, here));
      // The eye goes where a walker's would: along the ground in low places, aside to the water as it is passed, never quite still
      look.y -= stoop * 1.1; look.x += (noise(s * .21, 1, 5) * .3 + asBefore(dep, (e) => noise(e * .35, 8, 2)) * .5) * inside; look.y += (noise(s * .26, 6, 3) * .16 - .12) * inside;
      // At each rishi the visitor leaves the path, goes up to the stone and stands before it, then steps back and walks on
      let visit = 0; const seen7 = []; for (const [i, o] of seats7.entries()) { const a = visitOf(steps, i) * (1 - here); if (a < .002) continue; visit = a; const f = framing(i), k = smooth(a); seen7.push([o, f, k]);
        cam.position.x += (o.x + o.sx * f.D - cam.position.x) * k * .97; cam.position.z += (o.z + o.cx * f.D - cam.position.z) * k * .97; cam.position.y += (o.y0 + f.y - cam.position.y) * k * f.lift; }
      for (const [at, X, Y, Z, k] of sights) { const w = Math.exp(-Math.pow((dep - at + 3.3) / 1.75, 2)) * (tall ? k > .8 ? 1 : k > .5 ? .94 : .8 : k) * (1 - here); look.x += (X - look.x) * w; look.y += (Y - look.y) * w; look.z += (Z - look.z) * w; }
      for (const [o, f, k] of seen7) { look.x += (o.x - look.x) * k; look.y += (o.y0 + f.ly - look.y) * k; look.z += (o.z - look.z) * k; }
      let introK = 1; if (intro < 1) { // through the forest to the falls: it ends exactly where the scrolled walk begins
        const g = intro * intro * (3 - 2 * intro), zf = mix(FZS, start, g), [fx, fy, fz] = forestEye(zf), [ax, ay, az2] = forestEye(zf - 5.5); introK = smooth((intro - .8) / .2);
        held.copy(cam.position); cam.position.set(fx + noise(s * .23, 7, 2) * .04, fy + noise(s * .31, 3, 9) * .025, fz).lerp(held, introK);
        held.copy(look); look.set(ax, ay - .1 + 1.2 * smooth((zf - 24) / 16), az2).lerp(held, introK);
      }
      // Standing before him, the eye is drawn slowly in to his face. When he turns to light it draws back to the light in his heart, and goes down with it to the leaves
      const kB = smooth((q - HOLDS - .004) / .1), there2 = here * (1 - kB); drawn += (smooth((dwell - .5) / 3) * (1 - smooth((change - .7) / 2.8)) * (change > RITE.land ? 0 : 1) - drawn) * (1 - Math.exp(-dt * 3));
      if (there2 > .001) {
        const pin = drawn * smooth((q - .8) / .03) * (1 - kB), [cD, cY, cL] = shrine.DROP > .3 ? (tall ? [3.2, 1.65, 1.45] : [2.3, 1.7, 1.5]) : tall ? [1.75, 2.74, 2.82] : [1.45, 2.82, 2.92], ex = cam.position.x - lampX, ez = cam.position.z - lampZ, ed = Math.hypot(ex, ez) || 1, nd = mix(ed, cD, pin);
        cam.position.x = lampX + ex / ed * nd; cam.position.z = lampZ + ez / ed * nd; cam.position.y = mix(cam.position.y, cY, pin);
        look.x = mix(look.x, lampX, pin); look.y = mix(look.y, cL, pin); look.z = mix(look.z, lampZ + .08, pin);
        const up = smooth((change - RITE.leave - .3) / 1.3) * (1 - smooth((change - RITE.fall + .1) / 1)), down = smooth((change - RITE.fall + .1) / 1.4);
        look.y = mix(look.y, shrine.HEART.y, up * there2); look.y = mix(look.y, tall ? 1.3 : 1.2, down * there2);
      }
      cam.zoom = 1 + .05 * smooth(visit); cam.lookAt(look);
      cam.rotateZ((Math.sin(step) * .0065 + noise(s * .3, 2, 8) * .008 * inside) * (1 - here));
      // Past the walk he stays in the cavern and goes on round the lamp: beside it for the questions, above it for the leaves, and before it again at the end
      if (rooms) rooms.forEach((v, i) => { after[i] = after[i] === undefined ? v : after[i] + (v - after[i]) * (1 - Math.exp(-dt * 3.4)); });
      const [toQ, inQ, toH, inH, toF] = after.map((v, i) => i === 1 || i === 3 ? v : smooth(v)), on2 = here * toQ * smooth((change - RITE.land) / 1.5); let ox = 0, oy = 0; drift.value = smooth((here - .7) / .3) * mix(mix(.12, 1, toQ), .3, toF) * smooth((change - RITE.form) / 1.5);
      // The round sets out from wherever the eye is at that moment (its distance, height and aim, after it has gone down with the light to the leaves), so it never turns in one frame
      if (on2 > 0) {
        const P = tall ? POSES.tall : POSES.wide, was = [turn, Math.hypot(cam.position.x - lampX, cam.position.z - lampZ), cam.position.y + sy * .12, look.y + sy * .1, 0, 0], pose = (i, k, more) => P[i] ? P[i][k] + (k ? 0 : more) : was[k], at = was.map((v, k) => mix(mix(mix(v, pose(0, k, -.45 * inQ), on2), pose(1, k, -1.9 * inH), toH), pose(2, k, 0), toF)), [aim, r, y, ly] = at;
        if (round === null) round = turn; const ask = clamp((aim - round) * 2.6, -.85, .85); spinning += (ask - spinning) * (1 - Math.exp(-dt * 4)); round += spinning * dt; const a = round; // round the book he walks, however fast the page is turned
        cam.position.set(lampX + Math.sin(a) * r + sx * .2, y - sy * .12 + Math.sin(s * .5) * .012, lampZ + Math.cos(a) * r); look.set(lampX + sx * .1, ly - sy * .06, lampZ); cam.lookAt(look); ox = at[4]; oy = at[5] - (P[0] || !rooms ? 0 : .97 * rooms[0] * (1 - toF)); sway.value.set(-Math.cos(a), 0, Math.sin(a)).multiplyScalar(tall ? 0 : 1.5 * (1 - toH));
      } else { round = null; spinning = 0; }
      pace += (Math.abs(z - (lastZ ?? z)) / Math.max(dt, .004) - pace) * (1 - Math.exp(-dt * 5)); lastZ = z; // standing still, the eye opens to the dark and finds what it missed
      seeing = clamp(seeing + (pace < .3 ? .34 : -1.1) * dt);
      ox += (tall ? 0 : .205 * (1 - ease)) * introK; oy += (tall ? .2 * (1 - ease) : .03 * (1 - ease)) * introK; cam.setViewOffset(W, H, -ox * W, -oy * H, W, H);

      // Eyes adjust: bright mist outside, deep dark within, gold at the lamp
      const dark = smooth((dep + 9) / 8), gold = smooth((dep - LAMP_D + 25) / 22);
      const cz = cam.position.z, woods = smooth((cz - 12) / 12), mistK = woodland && intro < 1 ? smooth((cz - 12.5) / 9) : 0, sprayK = woodland && intro < 1 ? smooth((cz - 16.6) / 2.6) : 0; /* by where the eye really is: in the walk through the forest it runs ahead of the scroll. Coming out of the trees, the light, the air and the mist change a little with every step */ air.copy(airOut).lerp(airWood, woods).lerp(airIn, dark).lerp(airLamp, gold); if (woodland) { mistAir.copy(mistLoOut).lerp(mistLo, woods).lerp(mistAir2.copy(mistHiOut).lerp(mistHi, woods), .3); air.lerp(mistAir, Math.min(1, (mistK + sprayK) * 2)); dome.visible = mistK + sprayK > .002; dome.position.copy(cam.position); dome.material.color.copy(air); } scene.fog.color.copy(air); /* in the mist the open air behind everything is of the mist's colour, so that where a pixel shows a little of both a leaf and the air, the mist laid on it does not let the dark through */ scene.fog.density = mix(mix(mix(.03, .012, woods), .055, dark), .022, gold); woodSun.intensity = 1.25 * woods; if (woodland) { woodland.sunK.value = woods * .55; woodland.eyeW.value.copy(cam.position); if (intro < 1 && woodland.beasts) woodland.beasts.live(s, dt, cam.position, tick = Math.min(intro * 16, intro ? tick + dt * 1.7 : 0)); } // hurried on, the animals run faster, but not absurdly
      gl.toneMappingExposure = mix(mix((1.15 + .55 * woods) * (woodland && intro < 1 ? 1 + .3 * smooth((cz - 18.6) / 2.4) * smooth((31 - cz) / 7) + .22 * smooth((cz - 19.2) / 2) * smooth((33 - cz) / 5) : 1), 1.64, dark), 1.2, gold) * (1 + .3 * seeing * dark * (1 - here)); sky.intensity = 1.9 * (1 + 1.8 * seeing * dark) * (1 - .42 * woods); sky.color.copy(skyDay).lerp(skyWood, woods); sky.groundColor.copy(gndDay).lerp(gndWood, woods); // under the trees the light comes down green-gold; and as an eye does, the walker's opens in the dark of the last thicket and narrows again while the leaves part, so the light grows steadily instead of leaping
      const at = shrine.update(s, dt, change, dep > LAMP_D - 34 || on2 > 0, cam.position, scene.fog.color, scene.fog.density, change > RITE.land + .8 && kB > (openK > 0 ? .45 : .75) ? (jump ? 2 : 1) : 0, tall), hush = mix(1, at.dim, here); openK = at.open; jump = false; if (at.shake) { cam.position.y += at.shake; cam.rotateZ(at.shake * .25); }
      const fl = .5 * Math.sin(s * 7.7) + .3 * Math.sin(s * 17.3) + .2 * Math.sin(s * 29);
      lampLight.intensity = 50 * at.light * (1 + .04 * fl * at.warm) * (1 - .7 * at.own); lampLight.distance = mix(30, 11, at.own); lampLight.position.copy(at.at); lampLight.color.setRGB(mix(.84, 1, at.warm), mix(.9, .565, at.warm), mix(1, .233, at.warm)); // while he sits there his own light (soul) does most of the lighting
      soul.value[3].set(bend(LAMP_D - 5), CY + 1, 5 - LAMP_D, soul.value[1].w); // the mouth of his cavern, from where his light spills round the last turn
      dawn.value = at.flash * here; if (dawn.value > .001) { cam.updateMatrixWorld(); heartAt.copy(shrine.HEART).project(cam); dawnAt.value.set(heartAt.x * .5 + .5, heartAt.y * .5 + .5, at.spread); } // where on the screen his heart is, from which the light opens
      // every torch burns from the first step to the last; those round the far bends, out of sight, lend their lamp to nearer ones
      let first = torches.findIndex((o) => o.d > dep - 9); if (first < 0) first = torches.length; first = Math.min(first, torches.length - pool.length);
      for (let j = first; j < first + pool.length; j++) {
        const o = torches[j], l = pool[j % pool.length], g = noise(s * 6.1, o.i * 3.7, 1) * 1.5 + noise(s * 14.3, o.i * 3.7, 2) * .8 + noise(s * 1.7, o.i * 3.7, 3) * .7; o.lamp = l;
        l.position.set(o.lx + g * .035, o.ly + g * .05, o.lz); l.distance = o.fill ? 5.6 : 7.8; l.intensity = 17.5 * o.k * (1 + .2 * g) * hush;
      }
      if (near2.length) {
        const by = torches.map((o) => [Math.abs(o.d - dep - 2.4) + (o.nx > 0 ? .01 : 0), o]).sort((a, b) => a[0] - b[0]), two = [by[0][1], by[1][1]];
        near2.forEach((n) => { if (!two.includes(n.of)) n.of = null; }); two.forEach((o) => { if (near2.some((n) => n.of === o)) return; const n = near2.find((k) => !k.of); n.of = o; n.l.position.set(o.lx, o.ly, o.lz); n.l.distance = o.fill ? 5.6 : 7.8; n.l.shadow.needsUpdate = gl.shadowMap.needsUpdate = true; });
        near2.forEach((n) => { const k = n.of.lamp, w = smooth((by[2][0] - by.find((e) => e[1] === n.of)[0]) / 1.6); n.l.intensity = k.intensity * w; n.w = w; });
      }

      // Bats: some circle the cavern; the rest burst past the visitor near the first bend
      const zone = dep > 11.5 + IN && dep < 19 + IN; if (zone && !wasNear) startled = s; wasNear = zone;
      const batsOff = 22 * (1 - smooth((change - RITE.land - .3) / 3.5)); // while the Siddha sits there the bats keep away in the dark; once the bundle has come down they fly in out of the rock
      fly.forEach((b, i) => {
        if (b.home) { const a = b.a + s * b.v, r = b.r + batsOff; dummy.position.set(lampX + Math.sin(a) * r, b.h + Math.sin(s * 1.3 + b.a) * .4, lampZ + Math.cos(a) * r * .8); dummy.rotation.set(0, a + (b.v > 0 ? -1 : 1) * Math.PI / 2, b.v > 0 ? .35 : -.35, "YXZ"); }
        else {
          const k = (s - startled - b.o) / 2.4, bd = dep + 13 - k * 21;
          if (k < 0 || k > 1) dummy.position.set(0, -9, 0);
          else { dummy.position.set((bd > 0 ? bend(bd) : 0) + b.x * (1 + k * .4) + Math.sin(s * 5 + b.a) * .22, 2.25 + b.y + Math.sin(s * 7 + b.a * 2) * .16 + k * .4, -bd); dummy.rotation.set(.65 + .15 * Math.sin(s * 3 + b.a), Math.PI + Math.sin(s * 4 + b.a) * .45, Math.sin(s * 5 + b.a) * .4, "YXZ"); }
        }
        place(bats, i, b.home ? 1 : .8);
      }); bats.instanceMatrix.needsUpdate = true;
      stir(s, dt, cam.position);
      if (Math.abs(dep - DEN) < 24) creep(s, dt, Math.hypot(cam.position.x - snake.x, cam.position.z - snake.z), cam.position);
      spiders.forEach((o) => { const L = 1 + .45 * Math.sin(s * .35 + o.p) + .05 * Math.sin(s * 2 + o.p); o.line.scale.y = L; o.m.position.y = o.y - L; o.m.rotation.z = Math.sin(s * .5 + o.p) * .8; });

      // The water needs to know where the fires are
      pool.forEach((l, i) => { lampPos.value[i].copy(l.position); lampCol.value[i].set(1, .7, .42).multiplyScalar(l.intensity * .1); });
      near2.forEach((n) => { n.of.lamp.intensity *= 1 - n.w; });
      lampPos.value[LIT - 1].copy(lampLight.position); lampCol.value[LIT - 1].set(mix(.86, 1, at.warm), mix(.92, .62, at.warm), mix(1, .3, at.warm)).multiplyScalar(lampLight.intensity * .035);
      // Walking through the fall soaks the view; it dries over the next few steps
      wet.update({ dt, s, z, dep, cam, intro, here, W, H }); shape.value = W / H;

      const back = Math.max(z, cam.position.z) + mix(9, 48, on2), among = cam.position.z > 19, ahead = among ? -7 : Math.min(z, cam.position.z) - (z > 2 ? 50 : SIGHT); // in the walk through the forest the eye is far ahead of the scroll
      for (const q of strips) { let a = 0, b = q.zs.length - 1; while (a < b && q.zs[a] > back) a++; while (b > a && q.zs[b] < ahead) b--; a = Math.max(0, a - 1); b = Math.min(q.zs.length - 1, b + 1); q.g.setDrawRange(a * q.row, (b - a) * q.row); }
      for (const [o, lo, hi] of stretches) o.visible = lo < back && hi > ahead;
      { let n = torches.length; while (n > 1 && torches[n - 1].z + 2 < ahead) n--; torchBody.count = n; } // seen from the forest, the torches deep inside are not there to be seen
      if (intro < 1) sharp = sharp || dpr; else if (sharp > dpr) { dpr = Math.min(sharp, dpr / .8); slow = 0; sharp = 0; sizeAll(); } else sharp = 0; // the woods are heavier than the cave: a device that had to lower its sharpness there may try again
      if (intro >= 1) for (const o of wood) o.visible = false; else if (packed) for (const o of wood) if (!stretched.has(o)) o.visible = true; packed = intro >= 1;
      const tri = () => { triangles += gl.info.render.triangles; calls += gl.info.render.calls; }; let triangles = 0, calls = 0;
      torrent.visible = z > 1.5; let wetNow = false; for (const o of springs) { const v = o.d > dep - (here > .5 ? 7 : 1.5) && o.d < dep + SIGHT; o.m.visible = o.body.visible = o.likeness.visible = v; if (v) { wetNow = true; o.body.rotation.y = Math.atan2(cam.position.x - o.body.position.x, cam.position.z - o.body.position.z); } o.body.visible = false; }
      if (!among) { drawMirror(ox, oy); tri(); } /* deep among the trees there is no water to mirror anything */ for (const o of springs) { o.body.visible = o.m.visible; o.likeness.visible = false; }
      cam.layers.set(0); gl.setRenderTarget(full); gl.render(scene, cam); tri(); // solid things
      if (mist) { mist.visible = mistK + sprayK > .002; if (mist.visible) { const e = cam.projectionMatrix.elements, M = mist.material.uniforms; run(keepDepth, mistDepth); M.lens.value.set(e[0], e[5], e[8], e[9]); M.turn.value.setFromMatrix4(cam.matrixWorld); M.at.value.copy(cam.position); M.k.value = mistK; M.ks.value = sprayK; M.lo.value.copy(mistLoOut).lerp(mistLo, woods); M.hi.value.copy(mistHiOut).lerp(mistHi, woods); M.sp.value.copy(mistSp); } } // the distance of every solid thing, for the mist
      shrink(full, seen, 0); // what the water bends
      const shafts = woodland && intro < 1 && woods > .01; finish.uniforms.rk.value = shafts ? 1 : 0; if (shafts) { woodland.aim(cam, full); run(rays, r1); soften(r1, r2); } // sun in the mist between the trees
      if (wetNow) { haze.value = scene.fog.density; pj.value = cam.projectionMatrix.elements[5]; gl.setRenderTarget(field); gl.render(drops, cam); tri(); }
      cam.layers.set(1); cam.layers.enable(2); scene.background = null; gl.autoClear = false; gl.setRenderTarget(full); gl.render(scene, cam); tri(); scene.background = air; gl.autoClear = true; // falls, water, spray, fire
      api.stats = { triangles, calls, dpr }; api.now = { z, step, soaked: wet.level(), here, breath: at.breath, phase: at.phase, change, thuds: at.thuds, strikes, opened: at.done || 0, IN, fires: passDeps };
      shrink(full, b1, 1); soften(b1, b2); shrink(b1, c1, 0); soften(c1, c2); soften(c1, c2); run(finish, null);

      // Keep it smooth: lower the sharpness if this device cannot keep up. Measured in time, not in frames, so a very slow device is helped as soon as a quick one (round 33: frames slower than a tenth of a second used to be left out, so the slowest devices were never helped)
      if (took > 0 && took < .5 && !rest && ++frames > 12) {
        slow += ((took > .024 ? 1 : 0) - slow) * (1 - Math.exp(-took / .7));
        if (slow > .6 && dpr > FLOOR) { dpr = Math.max(FLOOR, dpr * (took > .05 ? .7 : .8)); slow = 0; sizeAll(); }
        else if (dpr <= FLOOR && !api.strained && (strain = slow > .9 ? strain + took : Math.max(0, strain - took)) > 6) { api.strained = true; strained(); } // even at the least sharpness it cannot keep up, for six seconds and more: its next visit is built lighter
      }
    },
    stop() { gl.dispose(); },
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); api.lost = true; });
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || woodland && woodland.beasts && woodland.beasts.things.includes(o) || o.geometry.isInstancedBufferGeometry || strips.some((q) => q.g === o.geometry) || !o.geometry.attributes.position || (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) < 5000) return; const b = new T.Box3().setFromObject(o); stretches.push([o, b.min.z, b.max.z]); });
  const stretched = new Set(stretches.map((q) => q[0]));
  // Prepare every shader in the background, so the page never stalls when the cave appears: the scene, the drops and the passes of the lens, all at once.
  // The cave is handed back at once; api.ready tells when the shaders are done, and main.js meanwhile starts on the carvings and the Siddha
  await Promise.all(baking.values()); // every picture made above (the water's, the cobra's skins) is drawn
  built(1);
  api.ready = (async () => {
    try {
      const lensOf = (ms) => { const o = new T.Scene(); for (const m of ms) if (m) { const q = new T.Mesh(card.geometry, m); q.frustumCulled = false; o.add(q); } return o; }, all = [];
      gl.setRenderTarget(full); all.push(gl.compileAsync(scene, cam), gl.compileAsync(drops, cam));
      gl.setRenderTarget(b1); all.push(gl.compileAsync(lensOf([bright, blur, rays, keepDepth]), flat)); // drawn into pictures of their own
      gl.setRenderTarget(null); all.push(gl.compileAsync(lensOf([finish]), flat)); // drawn to the screen
      await Promise.all(all);
    } catch (e) { /* they are prepared at first sight instead */ }
    gl.setRenderTarget(null);
  })();
  return api;
};
