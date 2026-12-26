import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, SCAT } from './materials.js';
import { ZONE } from './world.js';

export const MOON = new THREE.Vector3(-0.42, 0.5, -0.76).normalize();
export const LEVELS = { // Tecnica 10: tre livelli
  basso: { ao: 0, pr: 0.8, refl: 0, shadow: 0, bloom: 0, lights: 3, msaa: 0 },
  medio: { ao: 8, pr: 1, refl: 0.33, shadow: 1024, bloom: 1, lights: 5, msaa: 0 },
  alto: { ao: 14, pr: 1.6, refl: 0.5, shadow: 2048, bloom: 1, lights: 8, msaa: 4 },
};
const G = { uDawn: { value: 0 } };

function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uTime: U.uTime, uNoise: { value: null }, uMoon: { value: MOON }, uFogCol: U.uFogCol, uScat: U.uScat, uDawn: G.uDawn },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime,uDawn; uniform sampler2D uNoise; uniform vec3 uFogCol; ${SCAT}
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(vec3(.045,.085,.15),vec3(.008,.017,.045),smoothstep(0.,.6,y));
        c=mix(c,mix(vec3(1.3,.55,.24),vec3(.16,.27,.5),smoothstep(0.,.45,y)),uDawn);
        vec2 g=vec2(atan(d.x,-d.z)*70.,d.y*95.),id=floor(g); float r=h(id); vec2 o=fract(g)-.5; float st=step(.965,r)*smoothstep(.22,.0,length(o))*(.6+.4*sin(uTime*2.+r*900.)); 
        vec2 q=d.xz/(d.y+.22); float n=texture2D(uNoise,q*.07+uTime*.0012).r*.65+texture2D(uNoise,q*.19-uTime*.002).g*.35; float cl=smoothstep(.46,.72,n);
        float mu=dot(d,uMoon); float disc=smoothstep(.99885,.99905,mu); float cr=.75+.5*texture2D(uNoise,(d.xy-uMoon.xy)*9.).r;
        c+=vec3(.8,.88,1.)*st*(1.-cl)*(1.-uDawn)*smoothstep(.02,.25,d.y);
        c+=vec3(2.6,2.55,2.3)*disc*cr*(1.-cl*.75)*(1.-uDawn*.8);
        float halo=pow(max(mu,0.),260.)*.55+pow(max(mu,0.),24.)*.13; c+=vec3(.45,.6,.95)*halo*(1.-uDawn);
        vec3 cc=mix(vec3(.035,.055,.09)+vec3(.35,.42,.6)*pow(max(mu,0.),14.)*.9,vec3(1.1,.5,.35),uDawn); c=mix(c,cc,cl*.72*smoothstep(0.,.18,d.y));
        c=mix(mist(uFogCol,d),c,smoothstep(-.02,.3,d.y)); gl_FragColor=vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// Tecniche 3 e 4: terreno unico con fango, muschio e acciottolato; pozzanghere e riflesso planare.
function ground(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }), un = { uNoise: { value: T.rumore }, uRefl: { value: null }, uTM: { value: new THREE.Matrix4() }, uReflOn: { value: 1 } };
  for (const [k, n] of [['fango', 'F'], ['muschio', 'M'], ['acciottolato', 'C']]) { un['c' + n] = { value: T[k].map }; un['n' + n] = { value: T[k].normalMap }; un['r' + n] = { value: T[k].roughnessMap }; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, un);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise,uRefl,cF,cM,cC,nF,nM,nC,rF,rM,rC; uniform mat4 uTM; uniform float uReflOn,uWet,uPBR,uAO,uTime; 
      vec3 gN; float gPud, gRoad;`)
      .replace('#include <map_fragment>', `
        vec2 w=vFogW.xz; vec3 a1=texture2D(uNoise,w*.021).rgb, a2=texture2D(uNoise,w*.103).rgb; float ax=abs(w.x);
        float town=smoothstep(${ZONE[1] - 6}.,${ZONE[1] + 2}.,-w.y+(a2.r-.5)*8.); float road=1.-smoothstep(4.3,5.7,ax+(a2.r-.5)*3.4); gRoad=max(road,town);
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
  uniforms: { tDiffuse: { value: null }, uTime: U.uTime, uGrade: { value: 1 }, uExp: { value: 1.8 }, uCon: { value: 0.32 }, uTeal: { value: 0.5 }, uOra: { value: 0.45 }, uVig: { value: 0.55 }, uGrain: { value: 0.035 }, uBlur: { value: 0 }, uHit: { value: 0 }, uAsp: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime,uGrade,uExp,uCon,uTeal,uOra,uVig,uGrain,uBlur,uHit,uAsp;
    vec3 aces(vec3 v){ v*=.6; v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*3.7)*43758.5453); }
    void main(){ vec2 c=vUv-vec2(.5,.56); vec3 col=texture2D(tDiffuse,vUv).rgb; float s=uBlur*smoothstep(.2,.52,abs(c.x)); 
      if(s>.001){ float j=h(vUv*91.); for(int i=1;i<8;i++) col+=texture2D(tDiffuse,vUv-c*s*.13*(float(i)-j)/7.).rgb; col/=8.; }
      col=aces(col*uExp); col=mix(col*12.92,1.055*pow(max(col,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),col));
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
    const es = new THREE.Scene(); es.add(new THREE.Mesh(this.sky.geometry, this.sky.material)); U.uFogCol.value.set(0x16232f);
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(es, 0.02); scene.environment = this.env.texture; scene.environmentIntensity = 0.75; pm.dispose();
    scene.fog = new THREE.FogExp2(0x16232f, 0.0095); scene.fog.color = U.uFogCol.value;
    this.ground = ground(T); scene.add(this.ground);
    this.hemi = new THREE.HemisphereLight(0x86a6d8, 0x4a3d2c, 1.45); scene.add(this.hemi);
    const m = this.moon = new THREE.DirectionalLight(0xa9c2ff, 2.3); m.castShadow = true; const c = m.shadow.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 110; c.layers.enable(1);
    m.shadow.bias = -0.0004; m.shadow.normalBias = 0.045; m.shadow.radius = 4; scene.add(m, m.target);
    const fl = this.fill = new THREE.DirectionalLight(0x9fb6e0, 0.75); fl.position.set(0.5, 0.75, 1); scene.add(fl); // luce di riempimento: il cavaliere resta leggibile da dietro
    this.lights = []; for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xff9a48, 0, 17, 1.7); scene.add(l); this.lights.push(l); }
    this.vcam = new THREE.PerspectiveCamera(); this.vcam.layers.set(0);
    this.final = new ShaderPass(new THREE.ShaderMaterial(FINAL)); this.fu = this.final.uniforms; this.makeAO();
    this.setLevel('alto');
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
    this.moon.intensity = THREE.MathUtils.lerp(2.3, 3.4, G.uDawn.value);
    const m = this.moon, tx = Math.round((pz - 12) * 8) / 8; m.target.position.set(0, 0, tx); m.position.copy(MOON).multiplyScalar(55).add(m.target.position); const sh = q.shadow > 0 && o.ombre; if (m.castShadow !== sh) m.castShadow = sh;
    r.shadowMap.needsUpdate = sh;
    // le luci vere sono poche: seguono le lanterne più vicine, sfumando prima di cambiare posto
    const L = lamps.filter((l) => l.z < pz + 9 && l.z > pz - 75).map((l) => ((l.d = Math.abs(l.z - (pz - 5)) + Math.abs(l.x - px) * 0.2), l)).sort((a, b) => a.d - b.d), n = q.lights, lim = L.length > n ? L[n].d : 80;
    for (let i = 0; i < n; i++) { const a = this.lights[i], l = L[i]; if (!l) { a.intensity = 0; continue; } a.position.set(l.x, l.y - 0.1, l.z); a.color.setRGB(...l.c); a.intensity = 26 * l.k * Math.min(1, Math.max(0, (lim - l.d) / 9)) * (0.92 + 0.08 * Math.sin(U.uTime.value * 11 + l.z)) * U.uEmi.value; }
    this.ground.position.set(0, 0, pz - 130); 
    const rf = !!this.refl && o.riflessi; this.ground.userData.un.uReflOn.value = +rf; if (rf) this.mirror();
    if (this.srt) { r.setRenderTarget(this.srt); r.clear(); r.render(this.scene, this.camera); if (o.occlusione) { this.aoQ.material.uniforms.uPI.value.copy(this.camera.projectionMatrixInverse); this.aoQ.material.uniforms.uP.value = this.camera.projectionMatrix.elements[5]; r.setRenderTarget(this.art); this.aoQ.render(r); } this.aoMix.material.uniforms.uK.value = +o.occlusione; r.setRenderTarget(null); }
    this.composer.render();
  }
  dawn(k) { G.uDawn.value = k; U.uFogCol.value.set(0x16232f).lerp(new THREE.Color(0xb06a48), k); U.uScat.value.setRGB(0.17 + 0.5 * k, 0.25 + 0.02 * k, 0.4 - 0.3 * k); this.moon.color.set(0xa9c2ff).lerp(new THREE.Color(0xffc090), k); this.hemi.intensity = 1.45 + k * 0.5; }
}
