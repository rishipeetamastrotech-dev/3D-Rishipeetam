// Rishipeetam: the 3D temple corridor. Needs vendor/three.min.js (window.THREE).
// main.js loads this after the page is showing. If anything fails, the drawn corridor stays.
window.makeCorridor = (canvas, small) => {
  const T = THREE;
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  gl.shadowMap.enabled = !small;
  gl.shadowMap.type = T.PCFSoftShadowMap;

  const NIGHT = 0x14060a;
  const scene = new T.Scene();
  scene.background = new T.Color(NIGHT);
  scene.fog = new T.FogExp2(0x2a0d0c, .034);
  const cam = new T.PerspectiveCamera(50, 1, .1, 80);

  // ---- Measurements (metres). The visitor walks towards -z. ----
  const BAY = 3, FIRST = -3, LAST = 7, ROOM_Z = -27, ROOM_R = 4.5;
  const bays = []; for (let i = FIRST; i <= LAST; i++) bays.push(-i * BAY);
  const LAMP = new T.Vector3(0, 0, ROOM_Z);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- Stone, drawn in code: grain, blocks and chisel lines ----
  const stoneTex = (blocks, size = 512) => {
    const make = (bump) => {
      seed = 11;
      const c = document.createElement("canvas"); c.width = c.height = size;
      const x = c.getContext("2d");
      x.fillStyle = bump ? "#999" : "#b9a08c"; x.fillRect(0, 0, size, size);
      for (let i = 0; i < 2600; i++) {
        const d = rnd() > .5, r = 1 + rnd() * 5;
        x.fillStyle = d ? `rgba(255,235,210,${rnd() * .07})` : `rgba(30,10,5,${rnd() * .07})`;
        x.beginPath(); x.ellipse(rnd() * size, rnd() * size, r * 2, r, rnd() * 3, 0, 7); x.fill();
      }
      if (blocks) {
        const n = blocks, h = size / n;
        for (let r = 0; r < n; r++) for (let k = 0; k < 2; k++) {
          const px = (k * .5 + (r % 2) * .25) * size, py = r * h;
          x.fillStyle = `rgba(${rnd() > .5 ? "255,220,180" : "20,5,0"},${rnd() * .12})`; x.fillRect(px, py, size / 2, h);
          x.strokeStyle = bump ? "#444" : "rgba(40,16,8,.42)"; x.lineWidth = 2.5; x.strokeRect(px, py, size / 2, h);
        }
      }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
      if (!bump) t.colorSpace = T.SRGBColorSpace;
      return t;
    };
    return { map: make(false), bumpMap: make(true) };
  };
  const stone = (color, blocks, rx, ry, rough = .85, bump = .7) => {
    const t = stoneTex(blocks); t.map.repeat.set(rx, ry); t.bumpMap.repeat.set(rx, ry);
    return new T.MeshStandardMaterial({ color, ...t, bumpScale: bump, roughness: rough, metalness: 0 });
  };
  const carved = stone(0xc79a72, 0, 1, 1);
  const archStone = stone(0xbd8d66, 0, .5, .5);
  const wallStone = stone(0x9b775d, 4, 5, 1);
  const floorStone = stone(0xa98262, 4, 2, 13, .38, .6);
  const roofStone = stone(0x5e4436, 4, 2, 10);

  // Brass needs something to reflect: a small warm room seen only by the metal.
  const env = new T.Scene(); env.background = new T.Color(0x120505);
  const panel = (c, k, w, h, x, y, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(0xffb060, 7, 1.6, 6, -5, 1, 2); panel(0xff8030, 4, 1.2, 6, 5, 0, 1); panel(0xffe0b0, 6, 3, 1, 0, 5, 1);
  panel(0xff9040, 2, 6, 1, 0, -3, 4); panel(0xffc080, 3, 1, 5, 2.4, 1, 5); panel(0xff8030, 3, 1, 5, -2, 1, -5);
  const pm = new T.PMREMGenerator(gl), envMap = pm.fromScene(env, .03).texture; pm.dispose();
  const brass = new T.MeshStandardMaterial({ color: 0xd99a35, metalness: 1, roughness: .27, envMap, envMapIntensity: 1 });
  const oldBrass = new T.MeshStandardMaterial({ color: 0xb87430, metalness: .75, roughness: .45, envMap, envMapIntensity: .55 });
  const clay = new T.MeshStandardMaterial({ color: 0x8a3f1c, roughness: .8 });

  // ---- Helpers ----
  const dummy = new T.Object3D();
  const many = (geo, mat, list, shadow) => {
    const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, ry = 0, s = 1], i) => {
      dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const one = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  const lathe = (pts, seg, round = 0) => {
    let v = pts.map(([r, y]) => new T.Vector2(r, y));
    if (round) v = new T.SplineCurve(v).getPoints(v.length * round).map((p) => (p.x = Math.max(0, p.x), p));
    return new T.LatheGeometry(v, seg);
  };
  // Recompute shading, and join the first and last edge of a turned shape so no seam shows.
  const shadeUp = (geo) => {
    geo.computeVertexNormals();
    const n = geo.attributes.normal, rows = geo.parameters.points.length, e = geo.parameters.segments * rows, a = new T.Vector3(), b = new T.Vector3();
    for (let i = 0; i < rows; i++) { a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, e + i)).normalize(); n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(e + i, a.x, a.y, a.z); }
    return geo;
  };
  // Push a turned shape in and out around its axis, to carve petals or flutes.
  const carve = (geo, n, depth, y0, y1) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); if (y < y0 || y > y1) continue;
      const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + depth * (Math.abs(Math.cos(a * n / 2)) - .5);
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    }
    return shadeUp(geo);
  };

  // ---- Corridor shell ----
  const zNear = -FIRST * BAY + 2, zFar = ROOM_Z + ROOM_R - .5, len = zNear - zFar, zMid = (zNear + zFar) / 2;
  one(new T.PlaneGeometry(7, len + 10).rotateX(-Math.PI / 2), floorStone, 0, 0, zMid - 5);
  one(new T.PlaneGeometry(7, len).rotateX(Math.PI / 2), roofStone, 0, 4.5, zMid);
  one(new T.PlaneGeometry(len, 4.5).rotateY(Math.PI / 2), wallStone, -3.3, 2.25, zMid);
  one(new T.PlaneGeometry(len, 4.5).rotateY(-Math.PI / 2), wallStone, 3.3, 2.25, zMid);

  // ---- Pillars: square foot, eight-sided shaft, fluted drum, lotus capital ----
  const feet = [], SX = 1.72;
  bays.forEach((z) => feet.push([-SX, 0, z], [SX, 0, z]));
  many(new T.BoxGeometry(.66, .5, .66).translate(0, .25, 0), carved, feet, true);
  many(new T.BoxGeometry(.56, .12, .56).translate(0, .56, 0), carved, feet, true);
  const low = lathe([[.27, .6], [.27, .7], [.215, .78], [.2, 1.5], [.24, 1.56], [.24, 1.62]], 8).toNonIndexed(); low.computeVertexNormals();
  many(low, carved, feet, true);
  const seg = small ? 32 : 48;
  const up = lathe([[.2, 1.6], [.27, 1.66], [.27, 1.72], [.19, 1.8], [.19, 2.35], [.25, 2.41], [.25, 2.47], [.17, 2.53], [.24, 2.66], [.27, 2.78], [.2, 2.88], [.36, 3.02], [.4, 3.08], [.3, 3.12]], seg, 3);
  carve(up, 12, .12, 1.79, 2.36); carve(up, 10, .16, 2.6, 2.82); carve(up, 12, .2, 2.95, 3.1);
  many(up, carved, feet, true);
  many(new T.BoxGeometry(.8, .16, .62).translate(0, 3.2, 0), carved, feet, true);
  many(new T.TorusGeometry(.262, .02, 6, 24).rotateX(Math.PI / 2).translate(0, 1.69, 0), oldBrass, feet);

  // ---- Cusped arches between the pillars ----
  const archLine = (path, w, sh, top) => {
    path.moveTo(-w, 0); path.lineTo(-w, sh);
    path.quadraticCurveTo(-w, sh + .42, -w * .66, sh + .48);
    path.quadraticCurveTo(-w * .6, sh + .86, -w * .28, sh + .83);
    path.quadraticCurveTo(-w * .1, top - .14, 0, top);
    path.quadraticCurveTo(w * .1, top - .14, w * .28, sh + .83);
    path.quadraticCurveTo(w * .6, sh + .86, w * .66, sh + .48);
    path.quadraticCurveTo(w, sh + .42, w, sh); path.lineTo(w, 0);
    return path;
  };
  const face = new T.Shape(); face.moveTo(-1.75, 0); face.lineTo(-1.75, 4.5); face.lineTo(1.75, 4.5); face.lineTo(1.75, 0); face.lineTo(1.36, 0);
  const hole = archLine(new T.Path(), 1.36, 2.12, 3.5).getPoints(12).reverse(); hole.slice(1).forEach((p) => face.lineTo(p.x, p.y));
  const archAt = bays.map((z) => [0, 0, z]);
  many(new T.ExtrudeGeometry(face, { depth: .3, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -.15), archStone, archAt, true);
  // Outer walls of each gate, beyond the pillars, so the aisles have openings of their own
  many(new T.BoxGeometry(3.6, 1.1, .3).translate(0, 3.95, 0), archStone, bays.flatMap((z) => [[-3.5, 0, z], [3.5, 0, z]]), true);
  const trim = (grow, r, z) => {
    const pts = archLine(new T.Path(), 1.36 + grow, 2.12 + grow * .5, 3.5 + grow * 1.1).getPoints(small ? 8 : 12)
      .filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > .01).map((p) => new T.Vector3(p.x, p.y, z));
    return new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "centripetal"), small ? 70 : 130, r, 6);
  };
  many(trim(.05, .028, .2), oldBrass, archAt); many(trim(.16, .016, .19), carved, archAt); many(trim(.25, .03, .18), carved, archAt);
  const beads = []; { // a string of beads following each arch
    const pts = archLine(new T.Path(), 1.565, 2.22, 3.74).getSpacedPoints(small ? 44 : 64).filter((p) => p.y > 1.1);
    bays.forEach((z) => pts.forEach((p) => beads.push([p.x, p.y, z + .19])));
  }
  many(new T.SphereGeometry(.026, 8, 6), oldBrass, beads);
  many(new T.BoxGeometry(2.8, .07, .55).translate(0, .035, 0), carved, archAt);

  // ---- The lamp room: round wall, half pillars and a dome ----
  const open = .86, arc = Math.PI * 2 - open * 2;
  const roomStone = stone(0xb48c6a, 3, 4, 1, .9, .4); roomStone.side = T.DoubleSide;
  one(new T.CylinderGeometry(ROOM_R, ROOM_R, 4.6, small ? 40 : 64, 1, true, open, arc), roomStone, 0, 2.3, ROOM_Z);
  one(new T.SphereGeometry(ROOM_R * 1.02, 40, 12, 0, 7, 0, Math.PI / 2).scale(1, .55, 1), roomStone, 0, 4.5, ROOM_Z);
  const posts = []; for (let i = 0; i < 9; i++) { const a = open + .12 + (arc - .24) * i / 8; posts.push([Math.sin(a) * 4.2, 0, ROOM_Z + Math.cos(a) * 4.2, a]); }
  many(up, carved, posts); many(low, carved, posts); many(new T.BoxGeometry(.6, .6, .6).translate(0, .3, 0), carved, posts);
  many(new T.BoxGeometry(.78, .14, .6).translate(0, 3.19, 0), carved, posts);
  // A moulded stone ring resting on the half pillars, with a string of beads below it
  one(new T.LatheGeometry([[4.5, 3.26], [3.96, 3.26], [3.96, 3.36], [4.04, 3.4], [4.04, 3.56], [3.92, 3.62], [3.88, 3.7], [4.5, 3.78]].map(([r, y]) => new T.Vector2(r, y)), 64, open, arc), roomStone, 0, 0, ROOM_Z);
  const ring = []; for (let i = 0; i <= 90; i++) { const a = open + arc * i / 90; ring.push([Math.sin(a) * 4.0, 3.48, ROOM_Z + Math.cos(a) * 4.0, 0, 1.5]); }
  many(new T.SphereGeometry(.026, 8, 6), oldBrass, ring);
  const roomFloor = stone(0xa98262, 4, 2.6, 2.6, .38, .6);
  one(new T.PlaneGeometry(10, 9.4).rotateX(-Math.PI / 2), roomFloor, 0, .006, ROOM_Z - .2);

  // ---- The brass deepam, five-mouthed so it changes as the visitor circles it ----
  [[1.15, .14, 0], [.92, .14, .14], [.7, .12, .28]].forEach(([r, h, y]) => { const m = one(new T.CylinderGeometry(r, r * 1.03, h, 8), carved, 0, y + h / 2, ROOM_Z); m.castShadow = true; });
  const L = .4, fine = small ? 48 : 80;
  const stem = lathe([[0, 0], [.46, 0], [.46, .05], [.4, .08], [.38, .13], [.28, .17], [.25, .22], [.13, .3], [.08, .38], [.07, .44], [.13, .48], [.14, .52], [.08, .56], [.055, .62], [.055, .74], [.11, .79], [.13, .84], [.11, .89], [.055, .94], [.05, 1.06], [.1, 1.1], [.1, 1.13], [.05, 1.17], [.12, 1.23], [.1, 1.25]], fine, 4);
  carve(stem, 16, .07, .1, .24); carve(stem, 12, .16, .78, .9);
  const bowl = lathe([[0, 1.2], [.1, 1.21], [.25, 1.26], [.35, 1.33], [.38, 1.38], [.39, 1.4], [.37, 1.4], [.33, 1.35], [.2, 1.31], [0, 1.3]], 120, 3);
  { // draw out five spouts
    const p = bowl.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < .2) continue;
      const a = Math.atan2(x, z), k = 1 + .42 * Math.pow(Math.max(0, Math.cos(a * 5)), 8) * smooth((r - .2) / .17);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    shadeUp(bowl);
  }
  const top = lathe([[.05, 1.28], [.06, 1.36], [.035, 1.42], [.035, 1.52], [.08, 1.57], [.09, 1.62], [.06, 1.68], [.03, 1.72], [.045, 1.76], [.03, 1.81], [.006, 1.93], [0, 1.94]], 40, 4);
  [stem, bowl, top].forEach((g) => { const m = one(g, brass, 0, L, ROOM_Z); m.castShadow = true; m.material.side = T.DoubleSide; });

  // ---- Small clay lamps ----
  const diyas = []; // x, y, z, size, when: "walk" lights by distance, or a moment in the arrival
  bays.forEach((z) => [-1.12, 1.12].forEach((x) => diyas.push({ x, y: .07, z: z + .12, s: 1 })));
  posts.forEach(([x, , z], i) => { const k = 3.55 / 4.2; diyas.push({ x: x * k, y: 0, z: ROOM_Z + (z - ROOM_Z) * k, s: 1.15, at: .6 + .15 * Math.abs(i - 4) / 4 }); });
  many(lathe([[0, 0], [.07, 0], [.13, .05], [.15, .09], [.135, .09], [.11, .06], [0, .05]], 20), clay, diyas.map((d) => [d.x, d.y, d.z, 0, d.s]));

  // ---- Flames: a glowing card that always faces the visitor ----
  const flames = diyas.map((d) => ({ ...d, y: d.y + .07 * d.s, s: .2 * d.s }));
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; flames.push({ x: Math.sin(a) * .5, y: L + 1.39, z: ROOM_Z + Math.cos(a) * .5, s: .25, main: true }); }
  const fgeo = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1); fgeo.index = quad.index; fgeo.attributes.position = quad.attributes.position; fgeo.attributes.uv = quad.attributes.uv;
  const fpos = new Float32Array(flames.length * 4), fon = new Float32Array(flames.length);
  flames.forEach((f, i) => { fpos.set([f.x, f.y, f.z, f.s], i * 4); fon[i] = f.main ? 1 : 0; });
  fgeo.setAttribute("at", new T.InstancedBufferAttribute(fpos, 4));
  const onAttr = new T.InstancedBufferAttribute(fon, 1).setUsage(T.DynamicDrawUsage); fgeo.setAttribute("on", onAttr);
  fgeo.instanceCount = flames.length;
  const fmat = new T.ShaderMaterial({
    uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 at; attribute float on; varying vec2 p; varying float o, ph, dist, aura;
      void main(){ aura=at.w>.24?.22:1.; p=position.xy*9.; o=on; ph=at.x*7.+at.z*3.1; vec4 c=modelViewMatrix*vec4(at.xyz,1.); dist=-c.z;
        c.xy+=p*at.w+vec2(0.,at.w*.5); c.xyz*=1.-min(.5,.2/max(.2,dist)); gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform float t; varying vec2 p; varying float o, ph, dist, aura;
      void main(){ if(o<.01) discard;
        float f=.5*sin(t*7.+ph)+.3*sin(t*13.7+ph*2.)+.2*sin(t*23.+ph);
        vec2 q=p; float h=(q.y+.5)/(.2+.8*o); q.x+=(.05*f+.03*sin(t*3.+ph))*max(0.,h)*max(0.,h);
        float w=.21*pow(clamp(h*3.2,0.,1.),.6)*pow(clamp(1.-h,0.,1.),.72);
        float body=smoothstep(.0,.05,w-abs(q.x))*step(0.,h)*step(h,1.);
        float core=smoothstep(.0,.07,w*.55-abs(q.x))*smoothstep(0.,.12,h)*smoothstep(.75,.3,h);
        vec3 col=mix(vec3(1.,.36,.06),vec3(1.,.72,.26),smoothstep(0.,.6,h))*body*1.15+vec3(.5,.5,.4)*core;
        float r=length(p)/4.5, e=max(0.,1.-r);
        col+=vec3(1.,.5,.16)*(pow(e,5.)*.5+e*e*.07)*aura*mix(smoothstep(-.95,.3,p.y),1.,step(aura,.5))*(1.+.1*f)*o*smoothstep(0.,1.,dist);
        gl_FragColor=vec4(col*o,1.);
        #include <colorspace_fragment>
      }` });
  const fm = new T.Mesh(fgeo, fmat); fm.frustumCulled = false; fm.renderOrder = 3; scene.add(fm);

  // The large soft light behind the lamp, seen from the far end of the corridor
  const halo = new T.Mesh(new T.PlaneGeometry(15, 15), new T.ShaderMaterial({
    uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "varying vec2 u; void main(){u=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c;}",
    fragmentShader: "uniform float k; varying vec2 u; void main(){float e=max(0.,1.-length(u)); gl_FragColor=vec4(vec3(1.,.56,.2)*(e*e*.2+pow(e,7.)*.3)*k,1.);}" }));
  halo.position.set(0, 1.9, ROOM_Z - .4); halo.renderOrder = 2; halo.frustumCulled = false; scene.add(halo);

  // ---- Dust in the lamplight ----
  const N = small ? 120 : 320, dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dp.set([(rnd() - .5) * 4.6, .2 + rnd() * 3.4, 6 - rnd() * 37], i * 3);
  const dgeo = new T.BufferGeometry(); dgeo.setAttribute("position", new T.BufferAttribute(dp, 3));
  const dmat = new T.ShaderMaterial({ uniforms: { t: fmat.uniforms.t, px: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "uniform float t,px; varying float a; void main(){vec3 q=position; q.x+=sin(t*.21+q.z*3.)*.25; q.y+=sin(t*.17+q.x*5.)*.2; vec4 c=modelViewMatrix*vec4(q,1.); a=smoothstep(.4,2.,-c.z)*smoothstep(14.,4.,-c.z)*(.5+.5*sin(t*.8+q.z*9.)); gl_PointSize=px*(.5+fract(q.z*7.)) / -c.z; gl_Position=projectionMatrix*c;}",
    fragmentShader: "varying float a; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.6,.25)*a*.55*smoothstep(.5,.0,d),1.);}" });
  const dust = new T.Points(dgeo, dmat); dust.frustumCulled = false; dust.renderOrder = 4; scene.add(dust);

  // ---- Lights ----
  scene.add(new T.HemisphereLight(0x7a4630, 0x4a2a1a, 1.2));
  const lampLight = new T.PointLight(0xffc27e, 20, 16, 1.6); lampLight.position.set(0, 2.5, ROOM_Z); scene.add(lampLight);
  // Shines back down the corridor; pillar shadows stretch towards the visitor and tremble with the flame.
  const beam = new T.SpotLight(0xffb468, 330, 34, .34, .5, 1.6); beam.position.set(0, 2.3, ROOM_Z + .7); beam.target.position.set(0, 1.5, 0); scene.add(beam, beam.target);
  if (!small) { beam.castShadow = true; beam.shadow.mapSize.set(1024, 1024); beam.shadow.camera.near = 1; beam.shadow.camera.far = 36; beam.shadow.bias = -.002; beam.shadow.normalBias = .03; }
  // Three pairs of lights (three single ones on phones) leapfrog from gate to gate as the visitor passes.
  const pool = [];
  for (let i = 0; i < 3; i++) for (const side of small ? [0] : [-1, 1]) { const l = new T.PointLight(0xffab5e, 0, 6.5, 1.6); scene.add(l); pool.push({ l, i, side }); }
  // The visitor's own faint light
  const own = new T.PointLight(0xffbd85, 2.6, 9, 1.5); scene.add(own);

  // ---- The walk ----
  let W = 1, H = 1, tall = false, start = 4.7, q = null, last = 0, dpr = 1, slow = 0, frames = 0, sx = 0, sy = 0, mx = 0, my = 0;
  const sizeDpr = () => { gl.setPixelRatio(dpr); gl.setSize(W, H, false); dmat.uniforms.px.value = H * dpr * .03; };
  const api = {
    lost: false,
    resize(w, h, stacked) {
      W = w; H = h; tall = stacked; if (frames < 1) dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
      cam.aspect = W / H;
      const f = tall ? Math.max(W * 1.25, H * .62) : Math.min(H, W * .62) * 1.12;
      cam.fov = 2 * Math.atan(H / 2 / f) * 180 / Math.PI; start = tall ? 7.7 : 4.7;
      sizeDpr();
    },
    point(x, y) { mx = x; my = y; },
    render(p, t, ease) {
      const dt = Math.min(.1, (t - last) / 1000) || 0; last = t; const s = t / 1000;
      q = q === null ? p : q + (p - q) * (1 - Math.exp(-dt * 9)); // soften wheel steps
      sx += (mx - sx) * (1 - Math.exp(-dt * 3)); sy += (my - sy) * (1 - Math.exp(-dt * 3));
      const go = clamp(q / .78), near = tall ? 3.9 : 3.15;
      const d = near + (start - ROOM_Z - near) * Math.pow(1 - go, 1.12) * (1 + .12 * go);
      const here = smooth((q - .66) / .16), turn = smooth((q - .7) / .22) * 1.05 + here * Math.sin(s * .25) * .05;
      const eye = 1.6 + here * .28 + Math.sin(d * 2.1) * .018 * (1 - here);
      cam.position.set(Math.sin(turn) * d + sx * .22 * (1 - here * .4), eye - sy * .1, ROOM_Z + Math.cos(turn) * d);
      cam.lookAt(sx * .05, 1.55 + here * .1, d > 6 ? cam.position.z - 12 : ROOM_Z);
      // The way in starts beside the words, then moves to the centre.
      const ox = tall ? 0 : .215 * (1 - ease), oy = tall ? .24 * (1 - ease) : .06 * (1 - ease);
      cam.setViewOffset(W, H, -ox * W, -oy * H, W, H);

      const fl = .5 * Math.sin(s * 7.7) + .3 * Math.sin(s * 17.3) + .2 * Math.sin(s * 29);
      fmat.uniforms.t.value = s; halo.material.uniforms.k.value = (1 + .05 * fl) * (1 - .6 * here);
      lampLight.intensity = 20 * (1 + .06 * fl); beam.intensity = 330 * (1 + .07 * fl);
      beam.position.x = .05 * Math.sin(s * 5.3); beam.position.y = 2.3 + .03 * fl;
      own.position.set(cam.position.x - .5, cam.position.y + .5, cam.position.z - .2); own.intensity = 2.6 * (1 - .5 * here);
      const lit = (z) => clamp((8.4 - (cam.position.z - z)) / 1.4);
      flames.forEach((f, i) => { if (!f.main) fon[i] = f.at ? smooth((q - f.at) / .05) : smooth(lit(f.z)); });
      onAttr.needsUpdate = true;
      pool.forEach(({ l }) => l.intensity = 0);
      bays.forEach((z, i) => {
        const gap = cam.position.z - z, k = smooth(lit(z)) * clamp((gap + 2.6) / 1.4); if (k <= 0) return;
        pool.forEach((o) => { if (o.i === i % 3) { o.l.position.set(o.side * 1.0, .5, z + .5); o.l.intensity = k * (small ? 4.4 : 3) * (1 + .12 * Math.sin(s * 9 + i * 2 + o.side)); } });
      });
      gl.render(scene, cam);

      // Keep it smooth: lower the sharpness if this device cannot keep up.
      if (dt > 0 && dt < .1 && ++frames > 20) { slow += ((dt > .024 ? 1 : 0) - slow) * .04; if (slow > .6 && dpr > .75) { dpr = Math.max(.75, dpr * .8); slow = 0; sizeDpr(); } }
    },
    info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, dpr }),
    stop() { gl.dispose(); },
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); api.lost = true; });
  return api;
};
