// Rishipeetam: "how an answer is made", on three palm leaves strung on two cords, as the old manuscripts were.
// Each leaf hangs rolled up and opens by itself when the visitor reaches it. The words are the page's own text, laid over the open part of the leaf.
window.makeLeaves = (how, small) => {
  "use strict";
  const T = THREE, items = [...how.querySelectorAll(".leaf")], canvas = document.createElement("canvas"), FAR = 1500;
  canvas.className = "leaf-view"; canvas.setAttribute("aria-hidden", "true");
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const cam = new T.PerspectiveCamera(), scene = new T.Scene(), smooth = (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
  const NOISE = "float h21(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}";
  const lamp = { value: new T.Vector3() }, glow = { value: 1 }, HOLE = small ? 23 : 34;
  const LIGHT = `uniform vec3 lamp; uniform float glow; vec3 fire(vec3 p,vec3 n,float wrap){ vec3 d=lamp-p; float l=length(d)/900.; return vec3(1.,.76,.47)*glow*max(0.,(dot(n,normalize(d))+wrap)/(1.+wrap))*2.35/(.62+l*l); }`;

  // The leaf itself, painted once: golden straw, smooth, with fine fibres along it, age stains, darker handled edges, ruled lines. Colour in rgb, height in alpha (round 28: warmer and smoother, so that it reads as a palm leaf, never a wooden plank)
  const paint = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { size: { value: new T.Vector2() }, seed: { value: 0 } }, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: `varying vec2 u; uniform vec2 size; uniform float seed; ${NOISE}
    void main(){ vec2 p=vec2(u.x,1.-u.y)*size, q=p+vec2(seed*137.,seed*61.); float bend=(vn(vec2(q.x*.0032,3.))-.5)*5.;
      q.y+=bend; float f1=vn(vec2(q.x*.0045,q.y*.9)), f2=vn(vec2(q.x*.012,q.y*2.6)), f3=vn(vec2(q.x*.0035,q.y*.055)), rib=.5+.5*cos((q.y+vn(vec2(q.x*.003,q.y*.12))*3.)*.86), vein=pow(rib,6.)*(.35+.65*vn(vec2(q.x*.005,q.y*.14+9.))), fleck=smoothstep(.83,.96,vn(vec2(q.x*.045,q.y*1.2+40.)));
      float body=f1*.12+f2*.1+f3*.78, stain=vn(q*vec2(.0052,.021)+7.)*.6+vn(q*vec2(.017,.05))*.4;
      vec3 c=mix(vec3(.47,.315,.11),vec3(.62,.445,.175),smoothstep(.15,.85,body)); c=mix(c,vec3(.68,.53,.25),smoothstep(.55,.9,f3)*.3); c*=1.-.09*vein; c=mix(c,vec3(.235,.135,.055),smoothstep(.54,.86,stain)*.55); c*=1.-.3*fleck;
      float e=min(min(p.y,size.y-p.y),min(p.x,size.x-p.x)*.55), rag=e+(vn(q*vec2(.03,.1))-.5)*16.; c=mix(c,vec3(.16,.075,.025),smoothstep(22.,0.,rag)*.7); c=mix(c,c*vec3(.78,.66,.54),smoothstep(60.,8.,rag)*.4);
      float row=abs(fract((p.y-size.y*.5)/19.)-.5)*19., rule=smoothstep(1.1,.2,row)*smoothstep(34.,60.,p.x)*smoothstep(34.,60.,size.x-p.x)*smoothstep(12.,24.,min(p.y,size.y-p.y))*step(.32,vn(vec2(q.x*.02,floor(p.y/19.)*3.))); c*=1.-.13*rule;
      vec2 h1=p-vec2(${HOLE}.,size.y*.5), h2=p-vec2(size.x-${HOLE}.,size.y*.5); float ring=min(length(h1),length(h2)); c*=mix(.35,1.,smoothstep(5.,17.,ring+vn(q*.2)*5.));
      gl_FragColor=vec4(sqrt(c),clamp(.5+(f2-.5)*.14+(f1-.5)*.1-vein*.22-rule*.25-fleck*.1,0.,1.)); }` });
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), card = new T.Mesh(new T.PlaneGeometry(2, 2), paint), desk = new T.Scene(); card.frustumCulled = false; desk.add(card);

  const BEND = `uniform vec2 size,at; uniform float open,core,seed,t,calm;
    float swell(vec2 p){ vec2 c=p/size-.5; return (sin(p.x*.0068+seed*4.)*3.2+sin(p.x*.0031+seed*9.+t*.55)*2.4*(1.+calm*7.)+c.y*c.y*20.+pow(abs(c.x)*2.,8.)*13.+sin(p.x*.021+c.y*3.+seed)*.8); }
    // flat as far as "open", and from there wound up in a loose spiral
    vec3 lie(vec2 p,out float th){ th=0.; float a=p.x-open; if(a<=0.) return vec3(p.x,-p.y,swell(p)); const float G=${small ? "4.4" : "6.5"}/3.14159; float R=sqrt(core*core+(size.x-open)*G), r=sqrt(max(R*R-a*G,16.)); th=2./G*(R-r);
      return vec3(open+r*sin(th),-p.y,swell(vec2(open,p.y))*exp(-th)+R-r*cos(th)); }`;
  const leaves = items.map((li, i) => {
    const u = { map: { value: null }, size: { value: new T.Vector2(1, 1) }, at: { value: new T.Vector2() }, open: { value: 0 }, core: { value: 20 }, seed: { value: i * .37 + .21 }, t: { value: 0 }, calm: { value: 0 }, lamp, glow };
    const m = new T.Mesh(new T.PlaneGeometry(1, 1, small ? 160 : 320, 14), new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, transparent: true, premultipliedAlpha: true,
      vertexShader: `${BEND} varying vec2 vP; varying vec3 vW,vN,vX; varying float vT; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*size; vP=p; float th,o; vec3 a=lie(p,th), b=lie(p+vec2(.6,0.),o)-a, c=lie(p+vec2(0.,1.),o)-a; vT=th; vX=normalize(b); vN=normalize(cross(c,b)); vW=a+vec3(at,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform float open,core,seed; varying vec2 vP; varying vec3 vW,vN,vX; varying float vT; ${NOISE} ${LIGHT}
        void main(){ vec2 p=vP, q=abs(p-size*.5)-size*.5+11.; float px=max(length(vec2(dFdx(p.y),dFdy(p.y))),.3), s=seed*90.;
          float d=11.-length(max(q,0.))-min(max(q.x,q.y),0.); d-=.8+1.7*vn(vec2(p.x*.011+s,p.y*.05))+.8*vn(vec2(p.x*.12+s,p.y*.16))+5.*smoothstep(.8,.95,vn(vec2(p.x*.017+s,p.y*.02+4.)))*vn(p*.09+s);
          float a=clamp(d/px+.5,0.,1.); vec2 h=vec2(min(p.x,size.x-p.x)-${HOLE}.,p.y-size.y*.5); a*=clamp((length(h)-4.6)/px+.5,0.,1.);
          for(int i=0;i<4;i++){ float k=float(i)+s; vec2 w=vec2(size.x*(.14+.72*h21(vec2(k,2.))),mix(9.,size.y-9.,step(.5,h21(vec2(k,5.))))); a*=clamp((length((p-w)*vec2(.7,1.))-1.-1.6*h21(vec2(k,9.)))/px+.5,0.,1.); }
          if(a<.01) discard; vec2 uv=vec2(p.x,size.y-p.y)/size, e=1./size; vec4 c=texture2D(map,uv); float hx=texture2D(map,uv+vec2(e.x,0.)).a-c.a, hy=texture2D(map,uv-vec2(0.,e.y)).a-c.a; vec3 al=c.rgb*c.rgb;
          bool front=dot(vN,cameraPosition-vW)>0.; vec3 n=normalize(vN), across=vec3(0.,-1.,0.); n=normalize(n-vX*hx*1.2-across*hy*1.5); if(!front) n=-n;
          float shade=1., G=open-p.x; // the roll shades the leaf at its foot, and is dark within
          if(front) shade=vT>0.?exp(-vT*1.1):1.-.62*smoothstep(size.x,size.x*.93,open)*exp(-max(0.,G)/(core*1.7+14.)); else al*=vec3(.8,.8,.72);
          vec3 lit=fire(vW,n,.35), v=normalize(cameraPosition-vW), l=normalize(lamp-vW); float sheen=pow(max(0.,dot(n,normalize(l+v))),18.);
          vec3 o=al*(vec3(.07,.075,.09)+lit*shade)+lit*sheen*.05*shade+al*vec3(1.,.5,.18)*glow*.16*(1.-abs(dot(n,l)))*(front?shade:1.); o/=1.+.22*o; o=pow(o,vec3(1./2.2)); gl_FragColor=vec4(o*a,a); }` }));
    m.frustumCulled = false; m.renderOrder = 2 + i; scene.add(m);
    return { li, u, m, e: 0, from: null, paper: null };
  });

  // Two twisted cords of cotton pass through every leaf, behind its upper half and before its lower
  const cordMat = new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, uniforms: { lamp, glow, top: { value: 0 } }, vertexShader: "varying vec3 vW,vN; varying vec2 u; void main(){ u=uv; vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 vW,vN; varying vec2 u; uniform float top; ${NOISE} ${LIGHT} void main(){ float w=fract(vW.y*.145+u.y*2.), strand=smoothstep(.0,.3,w)*smoothstep(1.,.7,w), fuzz=vn(vec2(vW.y*.9,u.y*30.)); vec3 al=mix(vec3(.16,.022,.012),vec3(.42,.075,.035),strand*.75+fuzz*.3); float a=smoothstep(0.,64.,top-vW.y);
      vec3 o=al*(vec3(.08)+fire(vW,normalize(vN),.3)*(.35+.65*strand)); gl_FragColor=vec4(pow(o,vec3(1./2.2))*a,a); }` });
  let cords = [], W = 0, H = 0, key = "";
  const string = () => {
    cords.forEach((c) => { scene.remove(c); c.geometry.dispose(); }); cords = [];
    const first = leaves[0].box, last = leaves[leaves.length - 1].box; cordMat.uniforms.top.value = H / 2 - first.y + 62;
    for (const side of [0, 1]) {
      const x = (b) => b.x + (side ? b.w - HOLE : HOLE) - W / 2, P = [[x(first), H / 2 - first.y + 62, -7]];
      leaves.forEach(({ box: b }, i) => { const y = H / 2 - b.y - b.h / 2, X = x(b); P.push([X, y + b.h * .42, -8], [X, y + 10, -7], [X, y, 8], [X, y - 9, 24], [X, y - b.h * .44, 30]); });
      const end = H / 2 - last.y - last.h - 34, X = x(last); P.push([X, end, 2]);
      const at = new T.CatmullRomCurve3(P.map((p) => new T.Vector3(...p)), false, "centripetal");
      const add = (g) => { const m = new T.Mesh(g, cordMat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); cords.push(m); };
      add(new T.TubeGeometry(at, small ? 200 : 360, 2.1, 7)); add(new T.SphereGeometry(5, 14, 10).scale(1, .85, 1).translate(X, end - 3, 2));
      add(new T.CylinderGeometry(2.6, 6.2, 24, 12, 6).translate(X, end - 18, 2));
    }
  };
  const api = {
    canvas, lost: false,
    resize() { // the page lays out the words; the leaves follow it exactly
      const boxes = items.map((li) => ({ x: li.offsetLeft, y: li.offsetTop, w: li.offsetWidth, h: li.offsetHeight })), w = how.clientWidth, h = how.clientHeight, k = JSON.stringify([boxes, w, h]); if (k === key || !w) return; key = k; W = w; H = h;
      const dpr = Math.min(devicePixelRatio || 1, 2, 4096 / Math.max(w, h)); gl.setPixelRatio(dpr); gl.setSize(W, H, false); cam.position.z = FAR; cam.aspect = W / H; cam.fov = 2 * Math.atan(H / 2 / FAR) * 180 / Math.PI; cam.near = 200; cam.far = 3000; cam.updateProjectionMatrix();
      leaves.forEach((l, i) => {
        const b = l.box = boxes[i], q = Math.min(dpr, 1.5), pw = Math.round(b.w * q), ph = Math.round(b.h * q); l.u.size.value.set(b.w, b.h); l.u.at.value.set(b.x - W / 2, H / 2 - b.y);
        if (l.paper) l.paper.dispose(); l.paper = new T.WebGLRenderTarget(pw, ph, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); l.paper.texture.anisotropy = 8;
        paint.uniforms.size.value.set(b.w, b.h); paint.uniforms.seed.value = i * 1.7 + .4; gl.setRenderTarget(l.paper); gl.render(desk, flat); gl.setRenderTarget(null); l.u.map.value = l.paper.texture;
      }); string();
    },
    draw(t) {
      const r = how.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !W) return;
      const s = t / 1000, f = .5 * Math.sin(s * 6.1) + .3 * Math.sin(s * 13.7) + .2 * Math.sin(s * 23.3); glow.value = 1 + .055 * f;
      const eye = innerHeight * .5 - r.top; lamp.value.set(W * .16 + f * 9, H / 2 - eye - Math.max(innerHeight * .62, 460) + f * 7, 560); // a warm light, the bundle's, lies just below the visitor's sight
      leaves.forEach((l, i) => {
        const at = l.li.getBoundingClientRect(), L = l.box.w, u = l.u; if (l.from === null && at.top + at.height * .5 < innerHeight * .84 && (!i || leaves[i - 1].e > .34)) l.from = t;
        l.e = l.from === null ? 0 : Math.min(1, (t - l.from) / (small ? 2100 : 2700)); const e = l.e, go = e * e * (3 - 2 * e) * .55 + smooth(e * 1.02) * .45, start = HOLE + 26;
        u.open.value = e >= 1 ? L + 1 : start + (L - start) * go; u.core.value = 15 + 1500 * Math.pow(smooth((e - .82) / .18), 3); u.t.value = s; u.calm.value = l.from === null ? 0 : Math.exp(-Math.max(0, t - l.from - 1200) / 700) * smooth(e * 6);
        const R = Math.sqrt(u.core.value ** 2 + (L - u.open.value) * (small ? 4.4 : 6.5) / Math.PI), seen = Math.max(0, u.open.value - Math.min(R, 70) * .96); l.li.style.clipPath = e >= 1 ? "none" : `inset(0 ${Math.max(0, L - seen).toFixed(1)}px 0 0)`;
      });
      gl.render(scene, cam);
    },
    stop() { leaves.forEach((l) => { l.li.style.clipPath = ""; }); canvas.remove(); gl.dispose(); },
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); api.lost = true; });
  how.prepend(canvas); api.resize();
  return api;
};
