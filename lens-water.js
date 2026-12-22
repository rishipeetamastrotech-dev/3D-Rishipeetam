// Rishipeetam: water on the lens. Walking through falling water leaves it on the eye: beads that cling, and runs that slide down, drying over the next few steps.
// cave3d.js draws its last picture through wetLens() and calls update() every frame. Without this file the view simply stays dry.
// makeLensWater(THREE, { mouth: z where the walk crosses the great fall at the mouth, falls: the falls inside [{ x, y, z, w, d }], scene, small })
window.makeLensWater = (T, { mouth = 3.6, falls = [], scene = null, small = false } = {}) => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const soaked = { value: 0 }; let wasZ = 99;
  // GLSL, put into the last pass after its uniforms (a: the picture, t: seconds, shape: width over height) and the noise (h21, vn)
  const glsl = `uniform float soaked;
      // Water left on the eyes after walking through the fall: beads that cling, and runs that slide down
      vec3 beads(vec2 q,float sc,float keep){ vec2 p=q*sc, i=floor(p), f=fract(p)-.5; float h=h21(i), k=h21(i+19.); vec2 o=f-(vec2(h,k)-.5)*.5; o.x*=1.+.3*k; float r=(.1+.26*k)*smoothstep(1.-keep,1.15-keep,h21(i+5.)); float m=smoothstep(r,r*.55,length(o)); return vec3(o/max(r,.01)*m,m); }
      vec3 runs(vec2 q,float n,float keep){ q.x+=sin(q.y*9.+floor(q.x*n)*3.)*.006; vec2 p=vec2(q.x*n,q.y); float i=floor(p.x), h=h21(vec2(i,3.)); float sp=.1+.22*h, y=1.15-fract(t*sp+h*9.)*1.5, f=fract(p.x)-.5-(h-.5)*.4;
        float dy=(q.y-y)*n, r=.17+.08*h, on=step(1.-keep*.75,h21(vec2(i,8.+floor(t*sp+h*9.)))); float hd=smoothstep(r,r*.5,length(vec2(f,dy*.75))), tr=smoothstep(r*.5,r*.15,abs(f))*smoothstep(0.,.3,dy)*smoothstep(4.5,.5,dy)*.6; return vec3(vec2(f/r,dy*hd/r)*max(hd,tr),max(hd,tr))*on; }
      vec3 wetLens(vec2 u){ vec2 p=u; float wetness=0.;
        if(soaked>.01){ vec2 q=vec2(u.x*shape,u.y); vec3 d=runs(q,7.,soaked)+runs(q+vec2(.37,.2),12.,soaked)*.8+beads(q,16.,soaked*.35)*.7+beads(q+3.1,34.,soaked*.45)*.5;
          float sheet=smoothstep(.75,1.,soaked); d.xy+=(vec2(vn(vec2(q.x*9.,q.y*2.5+t*1.1)),vn(vec2(q.x*13.+4.,q.y*3.+t*1.4)))-.5)*2.2*sheet; p=clamp(u-d.xy*mix(.011,.028,sheet)*smoothstep(.03,.4,soaked),.002,.998); wetness=d.z; }
        vec3 x=texture2D(a,p).rgb; if(soaked>.6) x=mix(x,(x+texture2D(a,p+vec2(.004,.006)).rgb+texture2D(a,p-vec2(.004,.006)).rgb+texture2D(a,p+vec2(-.006,.003)).rgb)*.25,smoothstep(.6,1.,soaked));
        return x*(1.+wetness*.12); }`;
  return {
    uniforms: { soaked }, glsl,
    // every frame. dt: seconds since the last; s: seconds of the page; z: where the walk is; dep: metres in from the mouth; cam: the camera; intro: the forest walk, 0 to 1; here: 1 at the Siddha; W, H: the canvas
    update({ dt, z }) {
      const under2 = Math.exp(-Math.pow((z - mouth) / .8, 2)) * smooth(Math.abs(z - wasZ) / Math.max(dt, .004) / .5); wasZ = z; soaked.value = Math.max(under2, soaked.value * Math.exp(-dt / 3.2));
    },
    level: () => soaked.value,
  };
};
