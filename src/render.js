import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, SCAT } from './materials.js';

export const MOON = new THREE.Vector3(-0.42, 0.5, -0.76).normalize();
export const LEVELS = { // Tecnica 10: tre livelli
  basso: { ao: 0, pr: 0.8, refl: 0, shadow: 0, bloom: 0, lights: 3, msaa: 0 },
  medio: { ao: 8, pr: 1, refl: 0.33, shadow: 1024, bloom: 1, lights: 5, msaa: 0 },
  alto: { ao: 14, pr: 1.6, refl: 0.5, shadow: 2048, bloom: 1, lights: 8, msaa: 4 },
};
const C3 = (...a) => new THREE.Color(...a);
// Ora del giorno e tempo di ogni livello. lo/hi = cielo all'orizzonte e in alto, luna = disco e alone, sole = luce principale.
const mood = (o) => ({ lo: C3(0.045, 0.085, 0.15), hi: C3(0.008, 0.017, 0.045), nube: C3(0.035, 0.055, 0.09), stelle: 1, luna: 1, fog: C3(0x16232f), scat: C3(0.17, 0.25, 0.4), sole: C3(0xa9c2ff), forza: 2.3, cielo: 1.45, tinta: C3(0x86a6d8), riemp: 0.75, dens: 0.0105, luci: 1, pioggia: 0, esp: 1, ...o });
export const MOODS = {
  notte: mood({}),
  alba: mood({ lo: C3(1.3, 0.6, 0.27), hi: C3(0.16, 0.27, 0.5), nube: C3(1.1, 0.55, 0.38), stelle: 0, luna: 0.25, fog: C3(0xa87858), scat: C3(0.62, 0.3, 0.12), sole: C3(0xffc890), forza: 3.6, cielo: 2.1, tinta: C3(0xb0b8d8), riemp: 1.1, dens: 0.009, luci: 0.75, esp: 0.86 }),
  giorno: mood({ lo: C3(0.62, 0.82, 0.92), hi: C3(0.1, 0.27, 0.62), nube: C3(0.95, 0.97, 1), stelle: 0, luna: 1.6, fog: C3(0x9ab8b4), scat: C3(0.4, 0.36, 0.2), sole: C3(0xfff0cc), forza: 4.6, cielo: 2.7, tinta: C3(0xbcd4ee), riemp: 1.5, dens: 0.0075, luci: 0.4, esp: 0.72 }),
  tramonto: mood({ lo: C3(1.35, 0.42, 0.2), hi: C3(0.13, 0.12, 0.33), nube: C3(0.95, 0.32, 0.28), stelle: 0.35, luna: 0.7, fog: C3(0x70434a), scat: C3(0.75, 0.24, 0.1), sole: C3(0xffa468), forza: 3.4, cielo: 1.8, tinta: C3(0xa898c8), riemp: 0.95, dens: 0.0095, luci: 1, esp: 0.94 }),
  nebbia: mood({ lo: C3(0.1, 0.15, 0.17), hi: C3(0.03, 0.05, 0.07), nube: C3(0.09, 0.12, 0.14), stelle: 0, luna: 0.5, fog: C3(0x34444a), scat: C3(0.16, 0.2, 0.2), sole: C3(0xb8ccd8), forza: 1.7, cielo: 1.8, tinta: C3(0x94acb8), riemp: 0.8, dens: 0.0165, luci: 1.15 }),
  tempesta: mood({ lo: C3(0.07, 0.1, 0.14), hi: C3(0.012, 0.018, 0.032), nube: C3(0.05, 0.065, 0.09), stelle: 0, luna: 0.12, fog: C3(0x1e2a36), scat: C3(0.1, 0.14, 0.2), sole: C3(0x9ab4e0), forza: 1.9, cielo: 1.75, tinta: C3(0x8098c0), riemp: 0.85, dens: 0.0125, luci: 1.1, pioggia: 1 }),
};
const G = { uLo: { value: C3() }, uHi: { value: C3() }, uNube: { value: C3() }, uStelle: { value: 1 }, uLuna: { value: 1 }, uLampo: { value: 0 } };

function rain() {
  const n = 1100, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 26, y = Math.random() * 13, z = Math.random() * 34; for (const k of [0, 1]) { p.set([x, y, z], i * 6 + k * 3); e[i * 2 + k] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uK: { value: 0 }, uLampo: G.uLampo }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float e; uniform float uTime; varying float a; void main(){ vec3 c=cameraPosition,s=vec3(26.,13.,34.),o=c+vec3(-13.,-5.,-30.); vec3 q=position+vec3(uTime*3.,-uTime*21.,0.); vec3 w=o+mod(q-o,s); w+=e*vec3(-.07,.5,0.); vec4 v=viewMatrix*vec4(w,1.); a=(1.-e*.8)*smoothstep(.8,3.,-v.z)*smoothstep(30.,12.,-v.z); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying float a; uniform float uK,uLampo; void main(){ gl_FragColor=vec4(vec3(.42,.5,.62)*(1.+uLampo*2.),a*uK*.42); }' })); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 7; m.visible = false; return m;
}
function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uTime: U.uTime, uNoise: { value: null }, uMoon: { value: MOON }, uFogCol: U.uFogCol, uScat: U.uScat, ...G },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime,uStelle,uLuna,uLampo; uniform sampler2D uNoise; uniform vec3 uFogCol,uLo,uHi,uNube; ${SCAT}
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uLo,uHi,smoothstep(0.,.55,y));
        vec2 g=vec2(atan(d.x,-d.z)*70.,d.y*95.),id=floor(g); float r=h(id); vec2 o=fract(g)-.5; float st=step(.965,r)*smoothstep(.22,.0,length(o))*(.6+.4*sin(uTime*2.+r*900.)); 
        vec2 q=d.xz/(d.y+.22); float n=texture2D(uNoise,q*.07+uTime*.0012).r*.65+texture2D(uNoise,q*.19-uTime*.002).g*.35; float cl=smoothstep(.46,.72,n);
        float mu=dot(d,uMoon); float disc=smoothstep(.99885,.99905,mu); float cr=.75+.5*texture2D(uNoise,(d.xy-uMoon.xy)*9.).r;
        c+=vec3(.8,.88,1.)*st*(1.-cl)*uStelle*smoothstep(.02,.25,d.y);
        c+=vec3(2.6,2.55,2.3)*disc*cr*(1.-cl*.75)*uLuna;
        float halo=pow(max(mu,0.),260.)*.55+pow(max(mu,0.),24.)*.13; c+=(vec3(.45,.6,.95)*uStelle+uLo*(1.-uStelle)*.5)*halo*uLuna;
        vec3 cc=uNube+vec3(.35,.42,.6)*pow(max(mu,0.),14.)*.9*uLuna*uStelle+vec3(.7,.8,1.1)*uLampo*n*2.; c=mix(c,cc,cl*.72*smoothstep(0.,.18,d.y));
        c=mix(mist(uFogCol,d),c,smoothstep(-.02,.3,d.y)); gl_FragColor=vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// Tecniche 3 e 4: terreno unico con fango, muschio e acciottolato; pozzanghere e riflesso planare.
function ground(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }), un = { uNoise: { value: T.rumore }, uRefl: { value: null }, uTM: { value: new THREE.Matrix4() }, uReflOn: { value: 1 }, uTown: { value: 0 }, uPits: { value: Array.from({ length: 6 }, () => new THREE.Vector2(1e6, 0)) } };
  for (const [k, n] of [['fango', 'F'], ['muschio', 'M'], ['acciottolato', 'C']]) { un['c' + n] = { value: T[k].map }; un['n' + n] = { value: T[k].normalMap }; un['r' + n] = { value: T[k].roughnessMap }; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, un);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise,uRefl,cF,cM,cC,nF,nM,nC,rF,rM,rC; uniform mat4 uTM; uniform vec2 uPits[6]; uniform float uTown,uReflOn,uWet,uPBR,uAO,uTime; 
      vec3 gN; float gPud, gRoad;`)
      .replace('#include <map_fragment>', `
        vec2 w=vFogW.xz; vec3 a1=texture2D(uNoise,w*.021).rgb, a2=texture2D(uNoise,w*.103).rgb; float ax=abs(w.x);
        float town=uTown;
        for(int i=0;i<6;i++){ float e=(a2.g-.5)*(1.-town)*.7; if(w.y<uPits[i].x+e&&w.y>uPits[i].y-e&&ax<mix(1e3,5.05,town)) discard; }
        float road=1.-smoothstep(4.3,5.7,ax+(a2.r-.5)*3.4); gRoad=max(road,town);
        vec2 u1=w*.23,u2=w*.19,u3=w*.21;
        vec3 cr=mix(texture2D(cF,u1).rgb,texture2D(cC,u3).rgb,town); vec3 cg=mix(texture2D(cM,u2).rgb,vec3(.0),0.);
        vec3 nr=mix(texture2D(nF,u1).xyz,texture2D(nC,u3).xyz,town)*2.-1.; vec3 ng=texture2D(nM,u2).xyz*2.-1.; nr.xy+=(mix(texture2D(nF,u1*4.7).xy,texture2D(nC,u3*5.1).xy,town)*2.-1.)*.38; // dettaglio da vicino
        float trk=(exp(-pow((ax-1.5+(a2.g-.5)*.5)/.3,2.))+.6*exp(-pow((ax+(a2.r-.5)*1.2)/.42,2.)))*road*(1.-town); vec2 hp=vec2(w.x*2.2,w.y*1.25); vec2 hf=fract(hp+vec2(0.,floor(hp.x)*.5))-.5; float hoof=smoothstep(.09,.0,abs(length(hf*vec2(1.,1.5))-.23))*smoothstep(.5,.62,a2.b+.12)*road*(1.-town)*step(ax,2.6);
        float rr=mix(texture2D(rF,u1).g,texture2D(rC,u3).g,town), rg=texture2D(rM,u2).g; float hh=mix(texture2D(rF,u1).r,texture2D(rC,u3).r,town);
        float rut=.075*exp(-pow((ax-1.5)/.42,2.)); float pn=a1.r*.62+a2.g*.38+rut*(1.-town*.5)-hh*.07;
        gPud=smoothstep(.505,.555,pn)*gRoad*(1.-smoothstep(4.6,5.6,ax))*uWet;
        vec3 fl=mix(mix(vec3(.05,.07,.03),vec3(.1,.075,.05),road),vec3(.13,.12,.11),town);
        vec3 gc=mix(cg,cr,gRoad)*(.72+.55*a1.g); gc*=mix(1.,.62,gRoad*uWet)*(1.-.28*trk-.35*hoof); gc=mix(gc,gc*.28,gPud);
        gc*=mix(1.,.45+.55*smoothstep(8.2,5.2,ax),town*uAO);
        diffuseColor.rgb=mix(fl,gc,uPBR); gN=normalize(mix(vec3(0.,0.,1.),mix(ng,nr,gRoad),uPBR));
        gN=normalize(mix(gN,vec3((a2.b-.5)*.05+sin(w.y*5.+uTime*1.4)*.004,(texture2D(uNoise,w*.31+uTime*.01).g-.5)*.06,1.),gPud));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.9,mix(mix(rg,rr*mix(1.,.72,uWet),gRoad),.06,gPud),uPBR);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN.x,gN.z,gN.y,0.)).xyz);')
      .replace('#include <opaque_fragment>', `
        outgoingLight-=min(reflectedLight.directSpecular,outgoingLight)*mix(.35,.9,gPud);
        if(uReflOn*uWet>0.){ vec3 V=normalize(cameraPosition-vFogW); float fr=pow(1.-max(V.y,0.),4.); vec4 rc=uTM*vec4(vFogW,1.); vec2 ru=rc.xy/rc.w+gN.xy*vec2(.09,.05)*mix(.8,1.,gPud);
          float bl=mix(.03,.0055,gPud); vec3 rs=vec3(0.); float ws=0.; for(int i=-3;i<=3;i++){ float f=float(i); float k=exp(-f*f*.16); rs+=min(texture2D(uRefl,clamp(ru+vec2(0.,f*bl),.002,.998)).rgb,vec3(6.))*k; ws+=k; }
          rs/=ws; float am=mix(.05+.2*fr*(1.-roughnessFactor*.6),.16+.84*fr,gPud)*gRoad; outgoingLight=mix(outgoingLight,rs,clamp(am,0.,1.)*uWet); }
        #include <opaque_fragment>`);
  };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(320, 360), m); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.layers.set(1); g.frustumCulled = false; g.userData.un = un;
  return g;
}

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uTime: U.uTime, uGrade: { value: 1 }, uExp: { value: 1.8 }, uMood: { value: 1 }, uCon: { value: 0.32 }, uTeal: { value: 0.5 }, uOra: { value: 0.45 }, uVig: { value: 0.55 }, uGrain: { value: 0.035 }, uBlur: { value: 0 }, uHit: { value: 0 }, uAsp: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime,uGrade,uMood,uExp,uCon,uTeal,uOra,uVig,uGrain,uBlur,uHit,uAsp;
    vec3 aces(vec3 v){ v*=.6; v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*3.7)*43758.5453); }
    void main(){ vec2 c=vUv-vec2(.5,.56); vec3 col=texture2D(tDiffuse,vUv).rgb; float s=uBlur*smoothstep(.2,.52,abs(c.x)); 
      if(s>.001){ float j=h(vUv*91.); for(int i=1;i<8;i++) col+=texture2D(tDiffuse,vUv-c*s*.13*(float(i)-j)/7.).rgb; col/=8.; }
      col=aces(col*uExp*uMood); col=mix(col*12.92,1.055*pow(max(col,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),col));
      float l=dot(col,vec3(.2126,.7152,.0722)); vec3 g=col;
      g+=vec3(-.055,.012,.045)*uTeal*(1.-smoothstep(0.,.5,l))*smoothstep(0.,.08,l); g+=vec3(.075,.02,-.07)*uOra*smoothstep(.3,.9,l);
      g=mix(g,g*g*(3.-2.*g),uCon); g*=1.-uVig*smoothstep(.35,.95,length(c*vec2(1.25,1.1))); g+=(h(vUv)-.5)*uGrain;
      col=mix(col,g,uGrade); col=mix(col,vec3(.55,.03,.02),uHit*smoothstep(.2,.75,length(c))); gl_FragColor=vec4(col,1.); }`,
};

export class Render {
  constructor(canvas, scene, camera, T) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping; // il tone mapping avviene una volta sola, nell'ultimo passaggio
    r.info.autoReset = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = scene; this.camera = camera; camera.layers.enable(1);
    this.on = { instancing: true, pbr: true, riflessi: true, bloom: true, volumetria: true, grading: true, ombre: true, occlusione: true, camera: true, vibrazione: true, sfocatura: true };
    this.sky = sky(); this.sky.material.uniforms.uNoise.value = T.rumore; scene.add(this.sky);
    this.es = new THREE.Scene(); this.es.add(new THREE.Mesh(this.sky.geometry, this.sky.material)); this.pm = new THREE.PMREMGenerator(r); scene.environmentIntensity = 0.75;
    scene.fog = new THREE.FogExp2(0x16232f, 0.0095); scene.fog.color = U.uFogCol.value;
    this.ground = ground(T); scene.add(this.ground);
    this.hemi = new THREE.HemisphereLight(0x86a6d8, 0x4a3d2c, 1.45); scene.add(this.hemi);
    const m = this.moon = new THREE.DirectionalLight(0xa9c2ff, 2.3); m.castShadow = true; const c = m.shadow.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 110; c.layers.enable(1);
    m.shadow.bias = -0.0004; m.shadow.normalBias = 0.045; m.shadow.radius = 4; scene.add(m, m.target);
    const fl = this.fill = new THREE.DirectionalLight(0x9fb6e0, 0.75); fl.position.set(0.5, 0.75, 1); scene.add(fl); // luce di riempimento: il cavaliere resta leggibile da dietro
    this.lights = []; for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xff9a48, 0, 17, 1.7); scene.add(l); this.lights.push(l); }
    this.vcam = new THREE.PerspectiveCamera(); this.vcam.layers.set(0);
    this.final = new ShaderPass(new THREE.ShaderMaterial(FINAL)); this.fu = this.final.uniforms; this.makeAO();
    this.pits = []; this.rain = rain(); scene.add(this.rain); this.setMood('notte'); this.setLevel('alto');
  }
  // Un livello = un cielo. to e k servono a sfumare verso un altro cielo (l'alba dopo lo Sceriffo).
  setMood(name, to, k = 0) {
    const a = MOODS[name], b = MOODS[to] || a, m = (this.mood = {}); for (const n in a) m[n] = a[n].isColor ? a[n].clone().lerp(b[n], k) : THREE.MathUtils.lerp(a[n], b[n], k);
    G.uLo.value.copy(m.lo); G.uHi.value.copy(m.hi); G.uNube.value.copy(m.nube); G.uStelle.value = m.stelle; G.uLuna.value = m.luna; U.uFogCol.value.copy(m.fog); U.uScat.value.set(m.scat.r, m.scat.g, m.scat.b); U.uFogDen.value = m.dens;
    this.moon.color.copy(m.sole); this.hemi.color.copy(m.tinta); this.fill.intensity = m.riemp; this.rain.visible = m.pioggia > 0.05; this.rain.material.uniforms.uK.value = m.pioggia; this.next = 3;
    if (!to) { const e = this.pm.fromScene(this.es, 0.02); this.scene.environment = e.texture; this.env?.dispose(); this.env = e; }
  }
  weather(dt) { // lampi del temporale
    G.uLampo.value = Math.max(0, G.uLampo.value - dt * 3.2); if (this.mood.pioggia < 0.5) return false; this.next -= dt; if (this.next > 0) return false;
    const again = Math.random() < 0.4; this.next = again ? 0.16 : 5 + Math.random() * 7; G.uLampo.value = 0.6 + Math.random() * 0.4; return !again;
  }
  setLevel(name) {
    this.level = name; const q = this.q = LEVELS[name]; this.scale ||= 1;
    this.disposeTargets();
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr) * (q.pr < 1 ? q.pr : 1));
    this.lights.forEach((l, i) => (l.visible = i < q.lights));
    this.moon.castShadow = q.shadow > 0; this.moon.shadow.mapSize.set(q.shadow || 512, q.shadow || 512);
    this.resize();
  }
  disposeTargets() {
    this.composer?.dispose(); this.bloom?.dispose(); this.refl?.dispose(); this.refl = null; this.srt?.depthTexture.dispose(); this.srt?.dispose(); this.art?.dispose(); this.srt = this.art = null;
    if (this.moon.shadow.map) { this.moon.shadow.map.dispose(); this.moon.shadow.map = null; }
  }
  resize() {
    const w = innerWidth, h = innerHeight, q = this.q, pr = this.r.getPixelRatio(); this.r.setSize(w, h, false);
    this.composer?.dispose(); this.bloom?.dispose(); this.refl?.dispose(); this.refl = null; this.srt?.depthTexture.dispose(); this.srt?.dispose(); this.art?.dispose(); this.srt = this.art = null;
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: q.msaa });
    this.composer = new EffectComposer(this.r, rt); this.composer.setPixelRatio(pr); this.composer.setSize(w, h);
    if (q.ao) {
      const W = Math.floor(w * pr), H = Math.floor(h * pr); this.srt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
      this.art = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { depthBuffer: false }); this.aoQ.material.defines.N = q.ao; this.aoQ.material.needsUpdate = true;
      const a = this.aoQ.material.uniforms, c = this.aoMix.material.uniforms; a.tD.value = c.tD.value = this.srt.depthTexture; c.tS.value = this.srt.texture; c.tA.value = this.art.texture; a.uPx.value.set(W >> 1, H >> 1); c.uPx.value.set(2 / W, 2 / H); this.composer.addPass(this.aoMix);
    } else this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.36, 0.55, 1.05); this.composer.addPass(this.bloom); this.composer.addPass(this.final);
    if (q.refl) this.refl = new THREE.WebGLRenderTarget(Math.max(2, w * pr * q.refl | 0), Math.max(2, h * pr * q.refl | 0), { type: THREE.HalfFloatType });
    this.camera.aspect = w / h; this.fu.uAsp.value = w / h;
  }
  // Occlusione ambientale a schermo: scurisce davvero gli angoli tra muri, travi, zoccoli e terreno.
  makeAO() {
    const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.aoQ = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { N: 8 }, uniforms: { tD: { value: null }, uPI: { value: new THREE.Matrix4() }, uP: { value: 1 }, uPx: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `varying vec2 vUv; uniform sampler2D tD; uniform mat4 uPI; uniform float uP; uniform vec2 uPx;
      vec3 P(vec2 u){ vec4 p=uPI*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=P(vUv); if(-p.z>90.){ gl_FragColor=vec4(1.); return; } vec2 e=1./uPx; vec3 l=p-P(vUv-vec2(e.x,0.)),r=P(vUv+vec2(e.x,0.))-p,d=p-P(vUv-vec2(0.,e.y)),t=P(vUv+vec2(0.,e.y))-p;
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t)); float R=.85,rs=min(R*uP*.5/-p.z,.16),g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.;
        for(int i=0;i<N;i++){ float f=(float(i)+.5)/float(N),a=g+f*15.1; vec3 v=P(vUv+vec2(cos(a)*uPx.y/uPx.x,sin(a))*f*rs)-p; float q=dot(v,v); o+=max(0.,dot(v,n)-.012-.002*-p.z)/(q+.03)*smoothstep(R*R*1.6,0.,q); }
        o=clamp(1.-o*1.25/float(N),0.,1.); gl_FragColor=vec4(vec3(mix(o,1.,smoothstep(45.,90.,-p.z))),1.); }` }));
    this.aoMix = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tS: { value: null }, tA: { value: null }, tD: { value: null }, uK: { value: 1 }, uPx: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `varying vec2 vUv; uniform sampler2D tS,tA,tD; uniform float uK; uniform vec2 uPx; float z(vec2 u){ return 1./(1.0001-texture2D(tD,u).r); }
      void main(){ vec4 c=texture2D(tS,vUv); if(uK>0.){ float z0=z(vUv),s=0.,w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vUv+(vec2(x,y)+.5)*uPx; float k=exp(-abs(z(u)-z0)/z0*14.)+.0001; s+=texture2D(tA,u).r*k; w+=k; } float l=dot(c.rgb,vec3(.3,.6,.1)); c.rgb*=mix(1.,pow(s/w,1.35),1.-smoothstep(.7,2.,l)); } gl_FragColor=c; }` }), 'tPrev');
  }
  mirror() { // Tecnica 4: camera specchiata rispetto alla strada
    const c = this.camera, v = this.vcam, e = c.matrixWorld.elements; c.updateMatrixWorld();
    const p = new THREE.Vector3(e[12], -e[13], e[14]), f = new THREE.Vector3(-e[8], e[9], -e[10]);
    v.position.copy(p); v.up.set(-e[4], e[5], -e[6]).multiplyScalar(1); v.up.set(e[4], -e[5], e[6]).negate(); v.lookAt(p.add(f)); v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    const un = this.ground.userData.un; un.uTM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    un.uRefl.value = this.refl.texture; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.scene, v); this.r.setRenderTarget(null);
  }
  frame(lamps, px, pz, speed) {
    const o = this.on, q = this.q, r = this.r; r.info.reset();
    U.uPBR.value = +o.pbr; U.uWet.value = +o.riflessi; U.uEmi.value = o.bloom ? 1 : 0.55; U.uVol.value = +o.volumetria; U.uAO.value = +o.ombre;
    this.scene.fog.density = o.volumetria ? U.uFogDen.value : 0.004;
    this.fu.uGrade.value = +o.grading; this.fu.uBlur.value = o.camera && o.sfocatura ? Math.max(0, (speed - 12) / 12) : 0; this.bloom.enabled = o.bloom && !!q.bloom;
    const M = this.mood, fl = G.uLampo.value; this.moon.intensity = M.forza + fl * 3; this.hemi.intensity = M.cielo + fl * 3.5; this.fu.uMood.value = M.esp; U.uEmi.value *= Math.min(1, 0.35 + 0.65 * M.luci);
    const un = this.ground.userData.un, near = this.pits.filter((p) => -(p.d + p.len) < pz + 12 && -p.d > pz - 150).slice(0, 6); un.uPits.value.forEach((v, i) => (near[i] ? v.set(-near[i].d, -(near[i].d + near[i].len)) : v.set(1e6, 1e6 + 1)));
    const m = this.moon, tx = Math.round((pz - 12) * 8) / 8; m.target.position.set(0, 0, tx); m.position.copy(MOON).multiplyScalar(55).add(m.target.position); const sh = q.shadow > 0 && o.ombre; if (m.castShadow !== sh) m.castShadow = sh;
    r.shadowMap.needsUpdate = sh;
    // le luci vere sono poche: seguono le lanterne più vicine, sfumando prima di cambiare posto
    const L = lamps.filter((l) => l.z < pz + 9 && l.z > pz - 75).map((l) => ((l.d = Math.abs(l.z - (pz - 5)) + Math.abs(l.x - px) * 0.2), l)).sort((a, b) => a.d - b.d), n = q.lights, lim = L.length > n ? L[n].d : 80;
    for (let i = 0; i < n; i++) { const a = this.lights[i], l = L[i]; if (!l) { a.intensity = 0; continue; } a.position.set(l.x, l.y - 0.1, l.z); a.color.setRGB(...l.c); a.intensity = 26 * this.mood.luci * l.k * Math.min(1, Math.max(0, (lim - l.d) / 9)) * (0.92 + 0.08 * Math.sin(U.uTime.value * 11 + l.z)) * U.uEmi.value; }
    this.ground.position.set(0, 0, pz - 130); 
    const rf = !!this.refl && o.riflessi; this.ground.userData.un.uReflOn.value = +rf; if (rf) this.mirror();
    if (this.srt) { r.setRenderTarget(this.srt); r.clear(); r.render(this.scene, this.camera); if (o.occlusione) { this.aoQ.material.uniforms.uPI.value.copy(this.camera.projectionMatrixInverse); this.aoQ.material.uniforms.uP.value = this.camera.projectionMatrix.elements[5]; r.setRenderTarget(this.art); this.aoQ.render(r); } this.aoMix.material.uniforms.uK.value = +o.occlusione; r.setRenderTarget(null); }
    this.composer.render();
  }
}
