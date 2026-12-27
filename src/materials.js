import * as THREE from 'three';

// Valori condivisi da tutti i materiali: sono anche gli interruttori del pannello.
export const U = {
  uTime: { value: 0 }, uPBR: { value: 1 }, uAO: { value: 1 }, uEmi: { value: 1 }, uVol: { value: 1 },
  uWind: { value: 1 }, uWet: { value: 1 }, uFogCol: { value: new THREE.Color(0x16232f) }, uFogDen: { value: 0.0105 }, uScat: { value: new THREE.Color(0.17, 0.25, 0.4) }, uNoise: { value: null },
  uMoon: { value: new THREE.Vector3(-0.42, 0.5, -0.76).normalize() },
};

// Tecnica 6: nebbia che cresce con la distanza e verso il basso (sostituisce quella di Three.js).
const C = THREE.ShaderChunk;
// La foschia si accende verso la luna: gli alberi lontani diventano sagome leggibili.
export const SCAT = 'uniform vec3 uScat,uMoon; vec3 mist(vec3 base,vec3 d){ float m=max(dot(normalize(d*vec3(1.,.45,1.)),normalize(uMoon*vec3(1.,.45,1.))),0.); return base+uScat*(pow(m,5.)*.62+pow(m,24.)*.5); }';
C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length(mvPosition.xyz); vFogW = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW; uniform float fogDensity; ' + SCAT + '\n#endif';
C.fog_fragment = `#ifdef USE_FOG
 { float dd=fogDensity*(0.8+1.5*exp(-max(vFogW.y,0.)*.33)); float a=dd*distance(vFogW,cameraPosition); float ff=1.-exp(-a*a*.8-a*.18);
 gl_FragColor.rgb = mix(gl_FragColor.rgb, mist(fogColor, vFogW-cameraPosition), ff); }
#endif`;

export function patch(m, o = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    let v = s.vertexShader, f = s.fragmentShader;
    v = v.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; varying float vRnd;');
    let uvc = '#include <uv_vertex>\n vRnd=0.;\n#ifdef USE_INSTANCING\n vRnd=fract(dot(instanceMatrix[3].xyz,vec3(.1373,.7317,.2191)));\n#endif\n';
    if (o.box) uvc += `{
      vec3 bs=vec3(1.);
      #ifdef USE_INSTANCING
        bs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      #endif
      vec3 bp=position*bs, an=abs(normal); vec2 q, z;
      if(an.x>an.y&&an.x>an.z){q=bp.zy;z=bs.zy;}else if(an.y>an.z*.9){q=${o.roof ? 'vec2(bp.z,bp.x*(instanceMatrix[0].y<0.?-1.:1.))' : 'bp.xz'};z=bs.xz;}else{q=bp.xy;z=bs.xy;}
      ${o.grain ? 'if(z.x>z.y) q=q.yx;' : ''}
      q=q*${o.box.toFixed(3)}+floor(vRnd*13.)*.37;
      #ifdef USE_MAP
        vMapUv=q;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv=q;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv=q;
      #endif
    }`;
    if (o.atlas) uvc += `{ float id=floor(instanceColor.r*16.+.5); vMapUv=(uv+vec2(mod(id,4.),3.-floor(id/4.)))/4.; }`;
    v = v.replace('#include <uv_vertex>', uvc);
    if (o.atlas) v = v.replace('#include <color_vertex>', 'vColor=vec4(1.);');
    if (o.sway) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float a=uTime*1.3+vRnd*40.+position.x*.6; float k=${o.sway === 2 ? 'uv.y*.12' : '.05*smoothstep(1.,5.,position.y)'};
        transformed.x+=sin(a)*k*uWind; transformed.z+=cos(a*.8+position.y)*k*uWind; }`);
    if (o.cape) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float d=1.-uv.y; float w=sin(uTime*9.-d*5.+uv.x*2.)*.09*d+sin(uTime*5.3+uv.x*5.-d*3.)*.05*d;
        transformed.y=-d*(.7-.3*uWind); transformed.z=d*(.14+.34*uWind)+w*.8; transformed.x=position.x*(1.+d*.75); }`);
    if (o.banner) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float d=1.-uv.y; transformed.z+=sin(uTime*2.+vRnd*30.+d*3.+uv.x*2.)*.09*d; }`);
    f = f.replace('#include <common>', '#include <common>\nuniform float uTime,uPBR,uAO,uEmi; varying float vRnd;');
    if (m.map && !o.cut && !o.atlas) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb=mix(diffuse*textureLod(map,vMapUv,12.).rgb,diffuseColor.rgb,uPBR);`);
    if (m.roughnessMap) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      ${o.pho ? 'diffuseColor.rgb*=mix(1.,mix(1.,texture2D(roughnessMap,vRoughnessMapUv).b,.75),uPBR*uAO);' : 'diffuseColor.rgb*=mix(1.,.72+.56*texture2D(roughnessMap,vRoughnessMapUv*5.3+.31).r,uPBR);'}`); // foto: occlusione delle fughe; codice: grana fine da vicino
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef USE_NORMALMAP
        normal=normalize(mix(nonPerturbedNormal,normal,uPBR));
      #endif
      roughnessFactor=mix(.7,roughnessFactor,uPBR);`);
    if (o.water) f = f.replace('uniform float uTime,', 'uniform sampler2D uNoise; uniform float uTime,').replace('normal=normalize(mix(nonPerturbedNormal,normal,uPBR));', '').replace('#include <normal_fragment_maps>', '').replace('roughnessFactor=mix(.7,roughnessFactor,uPBR);', `
      { vec2 w=vFogW.xz; vec2 n=texture2D(uNoise,w*vec2(.09,.16)+vec2(uTime*.05,0.)).rg+texture2D(uNoise,w*vec2(.23,.3)-vec2(uTime*.07,uTime*.02)).gr-1.; normal=normalize((viewMatrix*vec4(n.x*.4,1.,n.y*.4,0.)).xyz); diffuseColor.rgb+=vec3(.25,.32,.33)*smoothstep(.1,.4,n.x+n.y)*.2; }`);
    if (o.ao) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb*=mix(1.,.3+.7*smoothstep(-.1,1.1,vFogW.y),uAO);`);
    if (o.cut) f = f.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;');
    if (o.leaf) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 vd=normalize(vFogW-cameraPosition); float th=max(dot(vd,uMoon),0.); // luna attraverso le foglie
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.8,.86,.95)*(pow(th,3.)*1.15+.10)*(.5+.5*vRnd)*length(uScat)*2.; }`);
    if (o.glow) f = f.replace('#include <emissivemap_fragment>', `{
      float fl=1.; if(vRnd>.72) fl=.72+.28*sin(uTime*(9.+vRnd*11.)+vRnd*70.)*sin(uTime*5.7+vRnd*30.);
      totalEmissiveRadiance*=vColor.rgb*fl*uEmi; diffuseColor.rgb*=.15; }${o.pane ? '\n#include <emissivemap_fragment>' : ''}`);
    if (o.pane) { s.vertexShader = v = v.replace('varying float vRnd;', 'varying float vRnd; varying vec2 vPane;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vPane=vec2(length(instanceMatrix[0].xyz)>length(instanceMatrix[2].xyz)?position.x*length(instanceMatrix[0].xyz):position.z*length(instanceMatrix[2].xyz),position.y*length(instanceMatrix[1].xyz));`);
      f = f.replace('varying float vRnd;', 'varying float vRnd; varying vec2 vPane;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q=vPane*vec2(7.,5.); vec2 r=abs(fract(vec2(q.x+q.y,q.x-q.y))-.5); float lead=smoothstep(.5,.44,max(r.x,r.y)); // piombature a rombi
        float cand=exp(-length((vPane-vec2(.12*(vRnd-.5),-.18))*vec2(2.6,2.))*1.9); float cur=smoothstep(.10,.30,abs(vPane.x)+.05*sin(vPane.y*3.+vRnd*9.)); cur*=.55+.25*sin(vPane.x*70.);
        totalEmissiveRadiance*=mix(.12,1.,lead)*(.32+1.7*cand)*(1.-cur*.6); }`); }
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify(o) + (m.map ? 1 : 0);
  return m;
}

const std = (t, p) => new THREE.MeshStandardMaterial({ ...(t || {}), ...p });
export function buildMaterials(T) {
  const cut = { alphaTest: 0.42, vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.35 };
  return {
    pietra: patch(std(T.pietra, {}), { box: 0.36, ao: 1, pho: 1 }),
    mattoni: patch(std(T.mattoni, {}), { box: 0.5, ao: 1, pho: 1 }),
    intonaco: patch(std(T.intonaco, {}), { box: 0.3, ao: 1, pho: 1 }),
    legno: patch(std(T.legno, {}), { box: 0.7, grain: 1, ao: 1, pho: 1 }),
    tetto: patch(std(T.scandole, {}), { box: 0.4, roof: 1, pho: 1 }),
    terra: patch(std(T.fango, {}), { box: 0.3, pho: 1 }), acqua: patch(std(null, { color: 0x0c1c20, roughness: 0.2, metalness: 0.1, envMapIntensity: 1.7 }), { water: 1 }),
    lastrico: patch(std(T.acciottolato, {}), { box: 0.42, ao: 1, pho: 1 }),
    tettoPaglia: patch(std(T.paglia, {}), { box: 0.5, roof: 1, pho: 1 }),
    porta: patch(std(T.porta, {}), { box: 0.8, ao: 1, pho: 1 }),
    corteccia: patch(std(T.corteccia, {}), { ao: 1, pho: 1 }), cortecciaPino: patch(std(T.cortecciaPino, {}), { ao: 1, pho: 1 }),
    ...Object.fromEntries(Object.entries({ botte: [2.1, 1.9, 1.6], cassa: [1.2, 1.35, 1.3], forziere: [1.5, 1.4, 1.2], sasso: [2.6, 2.8, 3], tronco: [2.4, 2.3, 2.2], ceppo: [1.4, 1.4, 1.4] }).map(([k, c]) => [k, patch(std(T[k], { color: new THREE.Color(...c) }), { ao: 1, pho: 1 })])), // modelli con le loro foto
    metallo: patch(std(T.metallo, { metalness: 0.75 }), { box: 0.9 }),
    paglia: patch(std(T.paglia, {}), { box: 0.9, ao: 1, pho: 1 }),
    vetro: patch(std(null, { color: 0x20242a, roughness: 0.15, emissive: 0xffffff, emissiveIntensity: 1 }), { glow: 1 }),
    finestra: patch(std(null, { color: 0x20242a, roughness: 0.12, emissive: 0xffffff, emissiveIntensity: 1.5 }), { pane: 1, glow: 1 }),
    crini: patch(std(null, { map: T.crini, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true, roughness: 0.55 }), { cut: 1 }),
    foglie: patch(std(null, { map: T.foglie, ...cut }), { cut: 1, leaf: 1, sway: 1 }),
    aghi: patch(std(null, { map: T.aghi, ...cut }), { cut: 1, leaf: 1, sway: 1 }),
    erba: patch(std(null, { map: T.erba, ...cut }), { cut: 1, leaf: 1, sway: 2, ao: 1 }),
    felce: patch(std(null, { map: T.felce, ...cut }), { cut: 1, leaf: 1, sway: 2, ao: 1 }),
    insegna: patch(std(null, { map: T.insegne, roughness: 0.6, side: THREE.DoubleSide }), { atlas: 1 }),
    stendardo: patch(std(null, { map: T.insegne, roughness: 0.85, side: THREE.DoubleSide }), { atlas: 1, banner: 1 }),
    corda: patch(std(null, { color: 0x3a2c1c, roughness: 1 }), {}),
    pelle: patch(std(T.stoffa, { vertexColors: true, roughness: 0.85, normalScale: new THREE.Vector2(0.5, 0.5) }), {}),
    manto: patch(std(null, { normalMap: T.stoffa.normalMap, vertexColors: true, roughness: 0.48, normalScale: new THREE.Vector2(0.12, 0.12) }), {}),
    mantello: patch(std(T.stoffa, { color: 0x1f5a2c, side: THREE.DoubleSide }), { cape: 1 }),
    oro: patch(std(null, { color: 0xffc23c, metalness: 1, roughness: 0.28, emissive: 0xff9010, emissiveIntensity: 0.32 }), {}),
    piuma: patch(std(null, { color: 0xc8261c, roughness: 0.6, side: THREE.DoubleSide }), {}),
    freccia: patch(std(null, { vertexColors: true, roughness: 0.6, emissive: 0x332a18 }), {}),
  };
}
