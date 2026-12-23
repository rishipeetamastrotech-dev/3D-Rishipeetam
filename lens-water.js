// Rishipeetam: water on the lens. Walking through or close past falling water throws it on the eye: a splash of drops lands at once, the small beads cling, the big drops run down with gravity and leave a wet trail that breaks into beads, and all of it dries away over the next few seconds.
// cave3d.js draws its last picture through wetLens() and calls update() every frame, after the camera is placed. Without this file the view simply stays dry.
// makeLensWater(THREE, { mouth: z where the walk crosses the great fall at the mouth, falls: the falls inside [{ x, y, z, w, d }], scene: where the torches' lights are found, small: a phone })
// A pass is found on the line between where the eye was last frame and where it is now, so it is not missed when the page is turned fast, and it counts going back as well as going on.
window.makeLensWater = (T, { mouth = 3.6, falls = [], scene = null, small = false } = {}) => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, rnd = (a = 0, b = 1) => a + (b - a) * Math.random();
  const N = small ? 18 : 30, K = 3, RC = .016; // N: drops followed one by one; K: splashes of fine beads at once; RC: a drop bigger than this (in parts of the shorter side of the screen) runs down
  const REACH = 2.6, FULL = 1.4; // metres from the edge of the falling water: the spray reaches this far, and is at its thickest this near
  // the water of each fall, as a line from where it breaks from the rock down to where it lands (cave3d.js: the passage falls drop over two shelves towards the way; the cavern's, the widest, comes down three steps into the tarn)
  // The cavern's fall is left out: the walk never comes near it, and only the camera's round over the open bundle at the end of the page passes it, while the visitor is reading; water on the eye there would come from nowhere. Set CAVERN to true to let it wet the lens too
  const CAVERN = false;
  const lines = falls.filter((f) => CAVERN || !((f.w || .34) > .4)).map((f) => {
    const big = (f.w || .34) > .4, at = big ? [[-.1, 3.3, -.15], [.05, 1.45, .3], [.55, .35, 1], [1.35, .05, 1.05]] : [[0, 2.2, .15], [0, .8, .45], [0, .05, .85]];
    const pts = [[f.x, f.y, f.z], ...at.filter((p) => p[1] < f.y).map(([x, y, z]) => [f.x + x, y, f.z + z])];
    return { pts, half: big ? .45 : .35, got: 0, away: 9, n: 0, slot: -1 };
  });
  const soaked = { value: 0 }, lwSheet = { value: 0 }, lwSheetY = { value: 2 }, lwFilm = { value: 0 }, lwFilmSide = { value: 0 }, lwPx = { value: 1 / 900 }, lwN = { value: 0 };
  const lwD = { value: Array.from({ length: N }, () => new T.Vector4()) }, lwT = { value: Array.from({ length: N }, () => new T.Vector4()) }, lwS = { value: Array.from({ length: K }, () => new T.Vector4()) };
  const drops = [], slots = Array.from({ length: K }, () => ({ since: 99, peak: 99, k: 0, side: 0, seed: 0, owner: null })); let slotAt = 0, ux = 1.6, uy = 1, was = null, level = 0, sheetV = 0, drizzle = 0, mouthGot = 0, mouthAway = 9;
  const v3 = new T.Vector3(), spot = new T.Vector3(), lp = new T.Vector3();
  // the flames near the eye catch in every drop: the two that light the lens most, where they are on the screen and how strongly they reach it
  const lwL = { value: [new T.Vector4(), new T.Vector4()] }, lwC = { value: [new T.Vector3(), new T.Vector3()] }; let lights = [], lightsAt = -9, clock = 0, lastS = null;
  const flames = (cam) => {
    if (clock - lightsAt > 8) { lightsAt = clock; lights = []; if (scene) scene.traverse((o) => { if (o.isPointLight) lights.push(o); }); }
    cam.updateMatrixWorld(); const best = [[0, null, 0, 0], [0, null, 0, 0]];
    for (const l of lights) {
      if (!l.visible || !(l.intensity > 0)) continue; if (l.parent === scene) lp.copy(l.position); else l.getWorldPosition(lp);
      const d = lp.distanceTo(cam.position), cut = l.distance > 0 ? Math.pow(clamp(1 - Math.pow(d / l.distance, 4)), 2) : 1, e = l.intensity * cut / Math.max(Math.pow(d, l.decay || 2), .01); if (e <= best[1][0]) continue;
      v3.copy(lp).applyMatrix4(cam.matrixWorldInverse); let x, y, k = 1;
      if (v3.z < -.2) { lp.project(cam); x = (lp.x * .5 + .5) * ux; y = (lp.y * .5 + .5) * uy; } else { const h = Math.hypot(v3.x, v3.y) || 1; x = ux / 2 + v3.x / h * 9; y = uy / 2 + v3.y / h * 9; k = .4; } // behind the eye it lights the drops only from their edge
      const o = [e * k, l.color, x, y]; if (o[0] > best[0][0]) { best[1] = best[0]; best[0] = o; } else if (o[0] > best[1][0]) best[1] = o;
    }
    best.forEach(([e, c, x, y], i) => { const g = Math.min(2.2, e * .3); lwL.value[i].set(x, y, 0, g > .004 ? 1 : 0); if (c) lwC.value[i].set(c.r, c.g, c.b).multiplyScalar(g); else lwC.value[i].set(0, 0, 0); });
  };
  // the sideways wander of a running drop, the same here and in the shader, so that its trail lies exactly where it went
  const wob = (y, amp) => { const s = (amp * 1000 - Math.floor(amp * 1000)) * 6.283; return amp * (Math.sin(y * 19 + s) * .6 + Math.sin(y * 43 + s * 1.7) * .4); };
  const near = (L, x, y, z, out) => {
    let best = 1e9; const p = L.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1)), cx = a[0] + ex * t, cy = a[1] + ey * t, cz = a[2] + ez * t, d = Math.hypot(x - cx, y - cy, z - cz);
      if (d < best) { best = d; if (out) out.set(cx, cy, cz); }
    }
    return Math.max(0, best - L.half);
  };
  // which side of the picture the water comes from: -1 left, 1 right
  const sideOf = (cam, p) => { cam.updateMatrixWorld(); v3.copy(p).applyMatrix4(cam.matrixWorldInverse); return clamp(v3.x / (Math.abs(v3.z) + 1.2), -1, 1) * (v3.z < 0 ? 1 : .5); };
  const add = (k, side, delay, rMax = .046, runner = false) => {
    let d = null;
    if (drops.length < N) drops.push(d = {});
    else { d = drops[0]; for (const e of drops) if ((e.gone ? -9 : e.life - e.age) + e.ta < (d.gone ? -9 : d.life - d.age) + d.ta) d = e; }
    const r = Math.min(rMax, runner ? rnd(.022, .036) * (.75 + .25 * k) : .006 + .015 * Math.pow(Math.random(), 1.6) * (.55 + .45 * k)), xs = clamp(.5 + side * .3 + (Math.random() - .5) * (1 - .3 * Math.abs(side)), .03, .97) * ux, y = rnd(.06, 1.02) * uy, amp = rnd(.003, .011);
    return Object.assign(d, { x0: xs - wob(y, amp), y, r, amp, show: 0, vy: 0, top: y, ta: 0, ran: 0, gone: 0, age: -delay, life: runner ? rnd(3.3, 4.4) : rnd(1.9, 3.8), M: rnd(3.5, 6.5) });
  };
  const splash = (owner, k, side) => {
    let s = owner.slot >= 0 ? slots[owner.slot] : null;
    if (!s || s.owner !== owner) { owner.slot = slotAt; slotAt = (slotAt + 1) % K; s = slots[owner.slot]; Object.assign(s, { since: 0, k: 0, seed: Math.floor(rnd(0, 900)), owner }); }
    s.k = Math.max(s.k, k); s.peak = 0; s.side = side;
  };
  // through the great curtain at the mouth: a sheet of water over the whole eye that drains away downwards and leaves drops behind it
  const drench = () => {
    lwSheet.value = 1; lwSheetY.value = 1.25; sheetV = .2; splash(mouthOwner, 1, 0);
    for (let i = 0; i < N - 2; i++) { const d = add(1, 0, 0, .046, i % 4 === 1), yv = clamp(d.y / uy, 0, 1.2); d.age = -((-.2 + Math.sqrt(.04 + 4.8 * Math.max(0, 1.25 - yv))) / 2.4 + rnd(0, .12)); } // each shows as the sheet drains past it
  };
  const mouthOwner = { slot: -1 };
  const step = (dt) => {
    for (const d of drops) {
      d.age += dt; if (d.age < 0) { d.show = 0; continue; }
      if (!d.gone) {
        if (d.r > RC) { const want = (.12 + .75 * clamp((d.r - RC) / .022)) * (.3 + .7 * smooth(.5 + .6 * Math.sin(d.y * 37 + d.amp * 3e3 + d.age * 1.3))); /* it runs in fits and starts, as water does on glass */ d.vy += (want - d.vy) * (1 - Math.exp(-dt * 7)); }
        else d.vy *= Math.exp(-dt * 12);
        if (d.vy > .02 && d.age > .15) { const dy = d.vy * dt; if (!d.ran) { d.ran = 1; d.top = d.y + d.r * .5; } d.y -= dy; d.r = Math.max(RC * .85, d.r - dy * .01); d.ta = 1; d.top = Math.min(d.top, d.y + .3); } // it leaves some of itself behind as it goes
        else if (d.ran) d.ta = Math.max(0, d.ta - dt / 1.1);
        if (d.vy > .05) for (const e of drops) { // a running drop takes up those in its way and runs on the faster
          if (e === d || e.gone || e.age < 0 || e.y > d.y) continue; const x1 = d.x0 + wob(d.y, d.amp), x2 = e.x0 + wob(e.y, e.amp);
          if (Math.abs(x1 - x2) < (d.r + e.r) * .7 && d.y - e.y < d.r + e.r) { d.r = Math.min(.05, Math.cbrt(d.r ** 3 + e.r ** 3)); d.life = Math.max(d.life, e.life); e.gone = 1; e.show = 0; }
        }
        const dry = d.age > d.life ? (d.age - d.life) / .8 : 0; if (dry >= 1 || d.y < -.06) d.gone = 1;
        d.show = d.gone ? 0 : d.r * smooth(d.age / .08) * (1 - smooth(dry));
      } else { d.show = 0; d.ta = Math.max(0, d.ta - dt / 1.2); }
    }
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].gone && drops[i].ta <= 0) drops.splice(i, 1);
    for (const s of slots) { s.since += dt; s.peak += dt; if (s.peak > 5) s.k = 0; }
    if (lwSheet.value > 0) { sheetV += 2.4 * dt; lwSheetY.value -= sheetV * dt; lwSheet.value = clamp((lwSheetY.value + .15) / .35); }
    lwFilm.value *= Math.exp(-dt / .22); if (lwFilm.value < .01) lwFilm.value = 0;
  };
  // GLSL, put into the last pass after its uniforms (a: the picture, t: seconds, shape: width over height) and the noise (h21, vn)
  const glsl = `uniform float soaked,lwSheet,lwSheetY,lwFilm,lwFilmSide,lwPx; uniform int lwN; uniform vec4 lwD[NDROP],lwT[NDROP],lwS[3],lwL[2]; uniform vec3 lwC[2];
      vec2 lwIn(vec2 p){ p=abs(p); return clamp(1.-abs(1.-p),.001,.999); } /* a look past the edge of the picture is turned back into it, so nothing is smeared */
      float lwWob(float y,float amp){ float s=fract(amp*1000.)*6.283; return amp*(sin(y*19.+s)*.6+sin(y*43.+s*1.7)*.4); }
      /* one layer of the fine beads thrown by a splash. S: seconds since it came, its strength, its side (with its pattern folded in), seconds since it was last fed. Returns where in its bead this pixel is, how far it is covered, and the bead's size */
      vec4 lwBeads(vec2 q,vec2 U,float sc,vec4 S,float j){
        float sd=floor((S.z+2.)/4.), side=S.z-4.*sd, cs=cos(j*1.9), sn=sin(j*1.9); vec2 w=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y), p=w*sc+vec2(sd*.137+j*.71,sd*.291+j*.37)*sc, i=floor(p), c=fract(p)-.5; vec2 key=i+j*31.7+sd;
        float h=h21(key), g=h21(key+17.), e=h21(key+29.), xs=q.x/U.x*2.-1., clump=smoothstep(.3,.75,vn(q*2.6+sd*.37+j));
        float life=1.3+2.9*g*(.6+.4*e), r=step(h,S.y*(.62+.38*side*xs)*mix(.12,.95,clump))*(.08+.27*g*g)*smoothstep(e*.2,e*.2+.06,S.x)*sqrt(1.-smoothstep(life*.5,life,S.w));
        vec2 o=c-(vec2(g,e)-.5)*(.84-2.*r); o.y*=o.y<0.?.9:1.06; float d=length(o);
        return vec4(o/max(r,1e-4),(1.-smoothstep(r-1.3*lwPx*sc,r,d))*step(.002,r),r/sc); }
      /* the picture through the water on the lens: every drop and bead is a little lens that shows the scene round it upside down, dark at its edge, with a glint where a flame is near */
      vec3 wetLens(vec2 u){
        vec2 p=u; float dark=0.; vec3 glint=vec3(0.);
        if(soaked>0.){
        vec2 U=vec2(shape,1.)/min(shape,1.), q=u*U, n=vec2(0.); float m=0., R=0., M=2., T0=1.;
        for(int k=0;k<3;k++){ vec4 S=lwS[k]; if(S.y>0.){ vec4 b=lwBeads(q,U,24.,S,float(k)); if(b.z>m){ n=b.xy; m=b.z; R=b.w; M=3.2; } b=lwBeads(q,U,52.,S,float(k)+3.); if(b.z>m){ n=b.xy; m=b.z; R=b.w; M=2.6; } } }
        for(int i=0;i<NDROP;i++){ if(i>=lwN) break; vec4 D=lwD[i], E=lwT[i]; float r=D.z;
          if(r>0.){ vec2 o=q-D.xy; if(abs(o.x)<r*1.3&&abs(o.y)<r*1.6){ if(D.w<0.) o.y*=o.y<0.?.72:.9; else o.y*=o.y<0.?.88:1.05; float mm=1.-smoothstep(1.-1.3*lwPx/r,1.,length(o)/r); if(mm>m){ m=mm; n=o/r; R=r; M=abs(D.w); T0=1.; } } }
          if(E.y>0.&&q.y>D.y&&q.y<E.x){ float x=E.z+lwWob(q.y,E.w), w0=max(r,.008)*.36*E.y, sp=max(r,.008)*.9, j=floor(q.y/sp), hb=h21(vec2(j,floor(E.w*1e4))), yc=(j+.5+(fract(hb*7.31)-.5)*.7)*sp, tap=1.-.5*clamp((yc-D.y)/max(E.x-D.y,.001),0.,1.);
            float wf=w0*.42*tap, wb=w0*(.3+1.*fract(hb*3.7))*tap*step(.5,hb); vec2 o=vec2(q.x-x,(q.y-yc)*.85);
            float f1=(1.-smoothstep(.6,1.,abs(o.x)/max(wf,1e-4)))*.7, f2=wb>0.?1.-smoothstep(1.-1.3*lwPx/max(wb,1e-4),1.,length(o)/max(wb,1e-4)):0.;
            if(f2>m&&f2>=f1){ m=f2; n=o/max(wb,1e-4); R=wb; M=2.6; T0=1.; } else if(f1>m){ m=f1; n=vec2(o.x/max(wf,1e-4),0.); R=wf; M=1.5; T0=0.; } } }
        if(m>0.){ float l=length(n); p=u-n*R*(1.+M)/U*m; dark=smoothstep(.5,1.,l)*m; glint=min(texture2D(a,lwIn(u+n*R*3./U)).rgb,vec3(6.))*smoothstep(.68,.9,l)*(1.-smoothstep(.9,1.02,l))*m;
          vec2 c=q-n*R, nd=n/max(l,1e-3); for(int i=0;i<2;i++){ vec4 L=lwL[i]; if(L.w>0.){ vec2 dl=normalize(L.xy-c+vec2(1e-5,0.)), e=n-dl*.5; float far=pow(clamp(-dot(nd,dl),0.,1.),2.)*smoothstep(.3,.82,l)*(1.-smoothstep(.82,1.,l))*.3*smoothstep(.002,.009,R); if(T0>.5&&i==0) far+=exp(-dot(e,e)*110.)*.9*smoothstep(.005,.015,R); if(T0<.5) far+=abs(dl.x)*smoothstep(.45,.9,l)*(1.-smoothstep(.9,1.05,l))*step(0.,n.x*dl.x)*.12; glint+=lwC[i]*far*m; } } } /* the flame's light: a small sharp highlight on the side towards it, and its light gathered softly in the far side; along a trail, a thin line on the side towards it */
        if(lwSheet>0.){ float ed=lwSheetY+(vn(vec2(q.x*3.,t*.5))-.5)*.12+(vn(vec2(q.x*11.+7.,t*.9))-.5)*.05, under=(1.-smoothstep(ed-.02,ed,u.y))*lwSheet; /* the water drains off downwards: under its ragged upper edge the picture swims */
          if(under>0.){ vec2 f=vec2(vn(vec2(q.x*15.,q.y*1.3+t*2.6))-.5+(vn(vec2(q.x*31.+2.,q.y*2.6+t*3.4))-.5)*.5,(vn(vec2(q.x*7.+4.,q.y*1.8+t*3.))-.5)*.6); p-=f*.03*under+vec2(0.,.01*smoothstep(ed-.06,ed,u.y)*under); dark=max(dark,.06*under); } } /* it runs down in rivulets */
        if(lwFilm>0.){ float xs=q.x/U.x*2.-1., on=lwFilm*smoothstep(-.7,.7,xs*lwFilmSide+.25); p+=(vec2(vn(q*6.+t*2.),vn(q*8.+5.-t*2.))-.5)*.018*on; }
        }
        vec3 x=texture2D(a,lwIn(p)).rgb;
        return x*(1.-.55*dark)+glint*.55; }`.replace(/NDROP/g, String(N));
  return {
    uniforms: { soaked, lwSheet, lwSheetY, lwFilm, lwFilmSide, lwPx, lwN, lwD, lwT, lwS, lwL, lwC }, glsl,
    // every frame. dt: seconds since the last; s: seconds of the page; z: where the walk is; dep: metres in from the mouth; cam: the camera; intro: the forest walk, 0 to 1; here: 1 at the Siddha; W, H: the canvas
    update({ dt, s, cam, W, H }) {
      dt = clamp(typeof s === "number" && lastS !== null ? s - lastS : dt || 0, 0, .25); lastS = typeof s === "number" ? s : null; clock += dt; // the water keeps time with the clock even when frames come slowly
      if (W && H) { const mn = Math.min(W, H); ux = W / mn; uy = H / mn; lwPx.value = 1 / mn; }
      const P = cam && cam.position;
      if (P) {
        if (!was) was = P.clone();
        const mv = P.distanceTo(was);
        if (mv < 40) { // a longer leap in one frame is the page put somewhere else, not a walk
          const n = Math.min(60, Math.ceil(mv / .12) + 1);
          for (const L of lines) {
            let k = 0; for (let i = 0; i <= n; i++) { v3.lerpVectors(was, P, i / n); k = Math.max(k, smooth((REACH - near(L, v3.x, v3.y, v3.z)) / (REACH - FULL))); }
            if (k > .05) L.away = 0; else if ((L.away += dt) > .35) { L.got = 0; L.n = 0; L.slot = -1; } // out of the spray: the next pass is a new one
            if (k > .12 && k > L.got + .03) { // into the spray, or nearer the water than before on this pass: more of it lands
              near(L, P.x, P.y, P.z, spot); const side = sideOf(cam, spot), want = Math.round((.3 + .7 * k) * (small ? 10 : 15));
              for (; L.n < want; L.n++) add(k, side, rnd(0, .22), .046, L.n % 4 === 1); // a quarter of them big enough to run
              splash(L, k, side); lwFilm.value = Math.max(lwFilm.value, .6 * k); lwFilmSide.value = side; L.got = k;
            }
            if (k > .3 && mv < .02) { drizzle += dt * 1.4 * k * k; if (drizzle > 1) { drizzle = 0; near(L, P.x, P.y, P.z, spot); add(k * .5, sideOf(cam, spot), 0, .02); } } // standing in the spray, a drop now and then
          }
          const z0 = was.z - mouth, z1 = P.z - mouth;
          if (Math.abs(z1) > 1.5) mouthAway += dt; else mouthAway = 0; if (mouthAway > .3) mouthGot = 0;
          if (!mouthGot && z0 * z1 <= 0 && z0 !== z1 && Math.abs(was.x + (P.x - was.x) * z0 / (z0 - z1)) < 6) { mouthGot = 1; drench(); }
        }
        was.copy(P);
      }
      step(dt);
      drops.sort((a, b) => (b.show > 0 || b.ta > 0 ? 1 : 0) - (a.show > 0 || a.ta > 0 ? 1 : 0)); let c = 0, any = 0;
      for (const d of drops) { if (!(d.show > 0 || d.ta > 0) || c >= N) break; lwD.value[c].set(d.x0 + wob(d.y, d.amp), d.y, d.show, d.vy > .05 ? -d.M : d.M); lwT.value[c].set(d.top, d.ta, d.x0, d.amp); c++; any = 1; }
      lwN.value = c;
      level = lwSheet.value; for (const d of drops) level = Math.max(level, Math.min(1, d.show / .02) * .3, d.ta * .15); slots.forEach((s, i) => { lwS.value[i].set(s.since, s.k, s.side + 4 * s.seed, s.peak); if (s.k > 0) { level = Math.max(level, s.k * (1 - smooth((s.peak - .4) / 4.4))); any = 1; } });
      soaked.value = any || lwSheet.value > 0 || lwFilm.value > 0 ? Math.max(level, .01) : 0;
      if (soaked.value > 0 && cam) flames(cam);
    },
    level: () => level,
  };
};
