// Rishipeetam: water on the lens. Walking through or past falling water throws it on the eye, and how much depends on the water.
// Through the great curtain at the mouth the eye is drenched: a heavy sheet washes over the whole view and bends and blurs it for a moment, then drains down in thick rivulets, leaves many big drops and runs behind, and is clear again in about six seconds, before the first fall inside can be reached.
// Beside a small fall inside, the eye catches only its spray: a few small drops, most on the side nearest the water, now and then one big enough to run, and it is dry again in three or four seconds.
// No two passes are alike: the amount, the sizes, the places, the paths and the timing are drawn afresh each time, and a nearer pass throws more.
// cave3d.js draws its last picture through wetLens() and calls update() every frame, after the camera is placed. Without this file the view simply stays dry.
// makeLensWater(THREE, { mouth: z where the walk crosses the great fall at the mouth, falls: the falls inside [{ x, y, z, w, d }], scene: where the torches' lights are found, small: a phone })
// A pass is found on the line between where the eye was last frame and where it is now, so it is not missed when the page is turned fast, and it counts going back as well as going on.
window.makeLensWater = (T, { mouth = 3.6, falls = [], scene = null, small = false } = {}) => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), tri = () => Math.random() + Math.random() - 1;
  const N = small ? 20 : 30, RC = .016; // N: drops followed one by one; RC: a drop bigger than this (in parts of the shorter side of the screen) runs down
  const REACH = 2.6, FULL = 1.4; // metres from the edge of the falling water: the spray reaches this far, and is at its thickest this near
  // the water of each fall, as a line from where it breaks from the rock down to where it lands (cave3d.js: the passage falls drop over two shelves towards the way; the cavern's, the widest, comes down three steps into the tarn)
  // The cavern's fall is left out: the walk never comes near it, and only the camera's round over the open bundle at the end of the page passes it, while the visitor is reading; water on the eye there would come from nowhere. Set CAVERN to true to let it wet the lens too
  const CAVERN = false;
  const lines = falls.filter((f) => CAVERN || !((f.w || .34) > .4)).map((f, i) => {
    const big = (f.w || .34) > .4, at = big ? [[-.1, 3.3, -.15], [.05, 1.45, .3], [.55, .35, 1], [1.35, .05, 1.05]] : [[0, 2.2, .15], [0, .8, .45], [0, .05, .85]];
    const pts = [[f.x, f.y, f.z], ...at.filter((p) => p[1] < f.y).map(([x, y, z]) => [f.x + x, y, f.z + z])];
    return { pts, half: big ? .45 : .35, i, away: 9, f: 0, n: 0, runs: 0, ran: 0, dmin: 9, rec: null };
  });
  const soaked = { value: 0 }, lwPx = { value: 1 / 900 }, lwN = { value: 0 }, lwS = { value: new T.Vector4() }, lwSh = { value: new T.Vector4(0, -2, 0, 0) }, lwShP = { value: new T.Vector4(0, 6, 0, 1) };
  const lwD = { value: Array.from({ length: N }, () => new T.Vector4()) }, lwT = { value: Array.from({ length: N }, () => new T.Vector4()) };
  const drops = [], beads = { since: 99, peak: 99, k: 0, seed: 0, shift: 0 }, sh = { on: 0, tau: 0, D: 2 }, passes = []; let ux = 1.6, uy = 1, was = null, level = 0, drizzle = 0, mouthGot = 0, mouthAway = 9;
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
  // a place for one more drop: a free one, or else the one nearest to drying
  const slot = () => {
    if (drops.length < N) { const d = {}; drops.push(d); return d; }
    const left = (e) => (e.gone ? -9 : e.life - e.age) + e.ta; let d = drops[0]; for (const e of drops) if (left(e) < left(d)) d = e; return d;
  };
  const drop = (x, y, r, run, delay, life, wide = 0) => { const amp = rnd(.003, .012); return Object.assign(slot(), { x0: x - wob(y, amp), y, r, amp, show: 0, vy: 0, top: y, ta: 0, ran: 0, gone: 0, age: -delay, life, M: rnd(3.5, 6.5) + (wide ? 8 : 0) }); }; // wide: a lone drop of spray, which shows a wide view of the scene, the flames in it
  const log = (o) => { const e = Object.assign({ at: +clock.toFixed(2) }, o); passes.push(e); if (passes.length > 40) passes.shift(); return e; };
  // spray from a small fall: a small drop, or a medium one that runs, most often on the side the water is on
  const spray = (side, run, delay) => drop(clamp(.5 + side * .36 + tri() * (.3 - .12 * Math.abs(side)), .03, .97) * ux, rnd(.14, 1) * uy, run ? rnd(.024, .032) : .011 + .009 * Math.pow(Math.random(), 1.2), run, delay, run ? rnd(2.1, 3.1) : rnd(1.3, 2.6), 1);
  // through the great curtain at the mouth: a heavy sheet of water over the whole eye; it hangs a moment, then drains downwards, faster and faster, with streams of it running down behind, and leaves big drops and fine beads wherever it has gone
  const drench = () => {
    const D = rnd(1.6, 2.3), rf = rnd(.28, .48); let runs = 0;
    Object.assign(sh, { on: 1, tau: 0, D }); lwShP.value.set(rnd(0, 97), rnd(2.8, 4.2), rnd(-.15, .15), rnd(.6, 1.4)); // each time its own rivulets, slant and ragged edge
    Object.assign(beads, { since: 0, peak: 0, k: 1, seed: Math.floor(rnd(0, 900)), shift: .8 * D });
    for (let i = 0; i < N - 2; i++) {
      const run = Math.random() < rf, y = rnd(.04, 1.02) * uy, passAt = .25 + D * Math.pow(clamp((1.3 - y / uy) / 1.6), 1 / 1.5); if (run) runs++; // each shows as the sheet drains past it
      drop(rnd(.03, .97) * ux, y, run ? rnd(.026, .042) : .007 + .022 * Math.pow(Math.random(), 1.5), run, passAt + rnd(0, .18), run ? rnd(2.6, 3.4) : rnd(2.2, 3.2));
    }
    log({ fall: "mouth", drops: N - 2, runners: runs, drain: +D.toFixed(2) });
  };
  const step = (dt) => {
    for (const d of drops) {
      d.age += dt; if (d.age < 0) { d.show = 0; continue; }
      if (!d.gone) {
        if (d.r > RC) { const want = (.12 + .75 * clamp((d.r - RC) / .022)) * (.3 + .7 * smooth(.5 + .6 * Math.sin(d.y * 37 + d.amp * 3e3 + d.age * 1.3))); /* it runs in fits and starts, as water does on glass */ d.vy += (want - d.vy) * (1 - Math.exp(-dt * 7)); }
        else d.vy *= Math.exp(-dt * 12);
        if (d.vy > .02 && d.age > .15) { const dy = d.vy * dt; if (!d.ran) { d.ran = 1; d.top = d.y + d.r * .5; } d.y -= dy; d.r = Math.max(RC * .85, d.r - dy * .01); d.ta = 1; d.top = Math.min(d.top, d.y + .22); } // it leaves some of itself behind as it goes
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
    beads.since += dt; beads.peak += dt; if (beads.peak > beads.shift + 4.3) beads.k = 0;
    if (sh.on) {
      sh.tau += dt; const x = clamp((sh.tau - .25) / sh.D), edge = 1.3 - 1.6 * Math.pow(x, 1.5), riv = sh.tau < .2 ? 0 : 1 - smooth((sh.tau - sh.D) / 2.6);
      lwSh.value.set(edge > -.3 ? .35 + .65 * (1 - smooth(sh.tau / 1.2)) : 0, edge, riv, sh.tau); // thickness (heaviest at the moment of passing through), where its upper edge is, how much of the rivulets is left, seconds since
      if (edge <= -.3 && riv <= 0) { sh.on = 0; lwSh.value.set(0, -2, 0, 0); }
    }
  };
  // GLSL, put into the last pass after its uniforms (a: the picture, t: seconds, shape: width over height) and the noise (h21, vn)
  const glsl = `uniform float soaked,lwPx; uniform int lwN; uniform vec4 lwD[NDROP],lwT[NDROP],lwS,lwSh,lwShP,lwL[2]; uniform vec3 lwC[2];
      vec2 lwIn(vec2 p){ p=abs(p); return clamp(1.-abs(1.-p),.001,.999); } /* a look past the edge of the picture is turned back into it, so nothing is smeared */
      float lwWob(float y,float amp){ float s=fract(amp*1000.)*6.283; return amp*(sin(y*19.+s)*.6+sin(y*43.+s*1.7)*.4); }
      /* one layer of the fine beads the great fall leaves. S: seconds since it came, its strength, its pattern, seconds of its life. Returns where in its bead this pixel is, how far it is covered, and the bead's size */
      vec4 lwBeads(vec2 q,vec2 U,float sc,vec4 S,float j){
        float sd=floor((S.z+2.)/4.), side=S.z-4.*sd, cs=cos(j*1.9), sn=sin(j*1.9); vec2 w=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y), p=w*sc+vec2(sd*.137+j*.71,sd*.291+j*.37)*sc, i=floor(p), c=fract(p)-.5; vec2 key=i+j*31.7+sd;
        float h=h21(key), g=h21(key+17.), e=h21(key+29.), xs=q.x/U.x*2.-1., clump=smoothstep(.3,.75,vn(q*2.6+sd*.37+j));
        float life=1.3+2.9*g*(.6+.4*e), r=step(h,S.y*(.62+.38*side*xs)*mix(.12,.95,clump))*(.08+.27*g*g)*smoothstep(e*.2,e*.2+.06,S.x)*sqrt(1.-smoothstep(life*.5,life,S.w));
        vec2 o=c-(vec2(g,e)-.5)*(.84-2.*r); o.y*=o.y<0.?.9:1.06; float d=length(o);
        return vec4(o/max(r,1e-4),(1.-smoothstep(r-1.3*lwPx*sc,r,d))*step(.002,r),r/sc); }
      /* the sheet from the great fall: how its surface tilts here, in layers that stream down; it tilts most from side to side, as water running down a glass does */
      vec2 lwTilt(vec2 q){ float sd=lwShP.x; return vec2((vn(vec2(q.x*6.+sd,q.y*1.7+t*3.))-.5)*1.1+(vn(vec2(q.x*13.+sd*1.7,q.y*2.8+t*4.6))-.5)*.55+(vn(vec2(q.x*27.+sd*2.3,q.y*4.+t*6.5))-.5)*.2,(vn(vec2(q.x*4.+sd+3.1,q.y*1.5+t*2.8))-.5)*.45+(vn(vec2(q.x*11.+sd+7.3,q.y*3.+t*4.4))-.5)*.2); }
      /* the picture through the water on the lens: every drop and bead is a little lens that shows the scene round it upside down, dark at its edge, with a glint where a flame is near; under the sheet the whole view swims */
      vec3 wetLens(vec2 u){
        vec2 p=u; float dark=0., bl=0.; vec3 glint=vec3(0.);
        if(soaked>0.){
        vec2 U=vec2(shape,1.)/min(shape,1.), q=u*U, n=vec2(0.); float m=0., R=0., M=2., T0=1., W=0., sd=lwShP.x, ed=-2.;
        if(lwSh.x>0.||lwSh.z>0.) ed=lwSh.y+((vn(vec2(q.x*3.+sd,t*.5))-.5)*.16+(vn(vec2(q.x*11.+7.+sd,t*.9))-.5)*.05)*lwShP.w; /* the ragged upper edge of the sheet */
        float rv=0.; if(lwSh.z>0.&&u.y>ed){ float bx=q.x*lwShP.y+lwShP.z*q.y+(vn(vec2(q.y*3.,sd))-.5)*.7+(vn(vec2(q.y*8.,sd+5.))-.5)*.2, c0=floor(bx), fx=fract(bx)-.5, hh=h21(vec2(c0,sd)), h2=h21(vec2(c0+11.,sd)), top=1.25-max(0.,lwSh.w-.5-h2*.6)*(.22+.4*hh), wd=(.14+.1*h2)*lwSh.z*(.8+.4*pow(.5+.5*sin(q.y*12.+t*6.+hh*40.),3.));
          rv=step(.3,hh)*(1.-smoothstep(.45*wd,wd,abs(fx)))*(1.-smoothstep(top-.06,top,u.y))*smoothstep(ed,ed+.03,u.y); } /* where it has drained, the sheet's water stays a while in meandering streams that run down from the top of the glass, each at its own pace, swelling as they go */
        if(lwS.y>0.&&u.y>ed-.02&&rv<.5){ vec4 b=lwBeads(q,U,24.,lwS,0.); if(b.z>m){ n=b.xy; m=b.z; R=b.w; M=3.2; } b=lwBeads(q,U,52.,lwS,3.); if(b.z>m){ n=b.xy; m=b.z; R=b.w; M=2.6; } } /* fine beads wherever the sheet has drained */
        for(int i=0;i<NDROP;i++){ if(i>=lwN) break; vec4 D=lwD[i], E=lwT[i]; float r=D.z;
          if(r>0.){ vec2 o=q-D.xy; if(abs(o.x)<r*1.3&&abs(o.y)<r*1.6){ if(D.w<0.) o.y*=o.y<0.?.72:.9; else o.y*=o.y<0.?.88:1.05; float mm=1.-smoothstep(1.-1.3*lwPx/r,1.,length(o)/r); if(mm>m){ m=mm; n=o/r; R=r; M=abs(D.w); T0=1.; W=.1; if(M>7.5){ M-=8.; W=.45; } } } }
          if(E.y>0.&&q.y>D.y&&q.y<E.x){ float x=E.z+lwWob(q.y,E.w), w0=max(r,.008)*.36*E.y, sp=max(r,.008)*.9, j=floor(q.y/sp), hb=h21(vec2(j,floor(E.w*1e4))), yc=(j+.5+(fract(hb*7.31)-.5)*.7)*sp, tap=1.-.5*clamp((yc-D.y)/max(E.x-D.y,.001),0.,1.);
            float wf=w0*.42*tap, wb=w0*(.3+1.*fract(hb*3.7))*tap*step(.5,hb); vec2 o=vec2(q.x-x,(q.y-yc)*.85);
            float f1=(1.-smoothstep(.6,1.,abs(o.x)/max(wf,1e-4)))*.4, f2=wb>0.?1.-smoothstep(1.-1.3*lwPx/max(wb,1e-4),1.,length(o)/max(wb,1e-4)):0.;
            if(f2>m&&f2>=f1){ m=f2; n=o/max(wb,1e-4); R=wb; M=2.6; T0=1.; W=0.; } else if(f1>m){ m=f1; n=vec2(o.x/max(wf,1e-4),0.); R=wf; M=1.5; T0=0.; W=0.; } } }
        if(m>0.){ float l=length(n); p=u-n*(R*(1.+M)+W)/U*m; dark=smoothstep(.5,1.,l)*m; glint=min(texture2D(a,lwIn(u+n*R*3./U)).rgb,vec3(6.))*smoothstep(.68,.9,l)*(1.-smoothstep(.9,1.02,l))*m;
          vec2 c=q-n*R, nd=n/max(l,1e-3); for(int i=0;i<2;i++){ vec4 L=lwL[i]; if(L.w>0.){ vec2 dl=normalize(L.xy-c+vec2(1e-5,0.)), e=n-dl*.5; float far=T0>.5?pow(clamp(-dot(nd,dl),0.,1.),2.)*smoothstep(.3,.82,l)*(1.-smoothstep(.82,1.,l))*.3*smoothstep(.002,.009,R):0.; if(T0>.5&&i==0) far+=exp(-dot(e,e)*110.)*.9*smoothstep(.005,.015,R)*max(1.,(W>.2?1.:.5)/max(length(lwC[0]),.01)); if(T0<.5) far+=abs(dl.x)*smoothstep(.45,.9,l)*(1.-smoothstep(.9,1.05,l))*step(0.,n.x*dl.x)*.05; glint+=lwC[i]*far*m; } } } /* the flame's light: a small sharp highlight on the side towards it, and its light gathered softly in the far side; along a trail, a thin line on the side towards it */
        if(lwSh.x>0.||rv>0.){ float under=lwSh.x>0.?1.-smoothstep(ed-.015,ed,u.y):0.; float wt=max(under,rv*.85);
          if(wt>0.){ vec2 g=lwTilt(q); float gl=length(g), de=ed-u.y, rim=smoothstep(0.,.012,de)*(1.-smoothstep(.012,.05,de));
            p-=g*(under*(.15+.25*max(0.,lwSh.x-.35))+(wt-under)*.1)/U+vec2(0.,.015*rim*under); /* the water bends the whole view, most at the very moment of passing through, and it bulges just under its draining edge */
            dark=max(dark,wt*(.05+.2*smoothstep(.25,.65,gl))*(.5+.5*max(lwSh.x,.35))+.1*rim*under+.3*under*(1.-smoothstep(0.,.006,abs(de-.006)))*step(.4,vn(vec2(q.x*18.+sd,sd)))); /* a little darker where it is thick, and a thin broken line along its edge */
            for(int i=0;i<2;i++){ vec4 L=lwL[i]; if(L.w>0.){ vec2 dl=normalize(L.xy-q+vec2(1e-5,0.)); glint+=lwC[i]*pow(max(0.,dot(g/(gl+1e-3),dl)),6.)*smoothstep(.25,.65,gl)*.35*wt; } } /* the flames catch on the slopes of the streaming water */
            bl=.02*smoothstep(.55,.95,lwSh.x)*under; } } /* for a moment, just after passing through, it is all out of focus */
        }
        vec3 x=texture2D(a,lwIn(p)).rgb;
        if(bl>0.) x=(x+texture2D(a,lwIn(p+vec2(bl,bl*.6))).rgb+texture2D(a,lwIn(p-vec2(bl*.6,bl))).rgb)/3.;
        return x*(1.-.55*dark)+glint*.55; }`.replace(/NDROP/g, String(N));
  return {
    uniforms: { soaked, lwPx, lwN, lwD, lwT, lwS, lwSh, lwShP, lwL, lwC }, glsl, passes,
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
            let dm = 9; for (let i = 0; i <= n; i++) { v3.lerpVectors(was, P, i / n); dm = Math.min(dm, near(L, v3.x, v3.y, v3.z)); }
            const k = smooth((REACH - dm) / (REACH - FULL));
            if (k > .05) L.away = 0; else if ((L.away += dt) > .35) L.f = 0; // out of the spray: the next pass is a new one
            if (k > .12) {
              if (!L.f) { L.f = rnd(.7, 1.2); L.runs = Math.random() < .3 ? 0 : Math.random() < .6 ? 1 : 2; L.ran = 0; L.n = 0; L.dmin = 9; L.rec = log({ fall: L.i + 1, drops: 0, runners: 0, nearest: 9 }); } // a new pass draws its own amount, and how many of its drops will run
              L.dmin = Math.min(L.dmin, dm);
              const total = clamp(Math.round((12 - 8 * clamp((L.dmin - .3) / 1.6)) * L.f), 4, 12), want = Math.min(total, Math.ceil(total * clamp((k - .12) / .6))); // 4 to 12 drops, more the nearer the eye comes to the water; they land as it comes into the spray
              if (L.n < want) {
                near(L, P.x, P.y, P.z, spot); const side = sideOf(cam, spot);
                for (; L.n < want; L.n++) { const run = L.ran < L.runs && Math.random() < (L.runs - L.ran) / Math.max(1, total - L.n); if (run) L.ran++; spray(side, run, rnd(0, .3)); }
                Object.assign(L.rec, { drops: L.n, runners: L.ran, nearest: +L.dmin.toFixed(2) });
              }
              if (k > .3 && mv < .02) { drizzle += dt * .6 * k * k; if (drizzle > 1) { drizzle = 0; near(L, P.x, P.y, P.z, spot); spray(sideOf(cam, spot), false, 0); } } // standing in the spray, a drop now and then
            }
          }
          const z0 = was.z - mouth, z1 = P.z - mouth;
          if (Math.abs(z1) > 1.5) mouthAway += dt; else mouthAway = 0; if (mouthAway > .3) mouthGot = 0;
          if (!mouthGot && z0 * z1 <= 0 && z0 !== z1 && Math.abs(was.x + (P.x - was.x) * z0 / (z0 - z1)) < 6) { mouthGot = 1; drench(); }
        }
        was.copy(P);
      }
      step(dt);
      drops.sort((a, b) => (b.show > 0 || b.ta > 0 ? 1 : 0) - (a.show > 0 || a.ta > 0 ? 1 : 0)); let c = 0;
      for (const d of drops) { if (!(d.show > 0 || d.ta > 0) || c >= N) break; lwD.value[c].set(d.x0 + wob(d.y, d.amp), d.y, d.show, d.vy > .05 ? -d.M : d.M); lwT.value[c].set(d.top, d.ta, d.x0, d.amp); c++; }
      lwN.value = c;
      lwS.value.set(beads.since, beads.k, 4 * beads.seed, Math.max(0, beads.peak - beads.shift));
      level = sh.on ? Math.max(lwSh.value.x > 0 ? clamp((lwSh.value.y + .15) / .35) : 0, lwSh.value.z * .7) : 0;
      for (const d of drops) level = Math.max(level, Math.min(.45, d.show * 20), d.ta * .15);
      if (beads.k > 0) level = Math.max(level, .6 * (1 - smooth((beads.peak - beads.shift) / 4.3)));
      soaked.value = c > 0 || beads.k > 0 || sh.on ? Math.max(level, .01) : 0;
      if (soaked.value > 0 && cam) flames(cam);
    },
    level: () => level,
  };
};
