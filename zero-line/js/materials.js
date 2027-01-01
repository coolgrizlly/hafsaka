// Surface shading shared by every character. Shahar's look (hex weave, scratched plate, skin bleed, strand hair) comes from the original hero viewer.
import * as THREE from 'three';
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function tile(n, f) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.max(0, Math.min(1, f(x / n, y / n))) * 255, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const lat = (() => { const r = rng(5); return Array.from({length: 4096}, r); })();
export const vn = (u, v, n) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = t => t * t * (3 - 2 * t), L = (p, q) => lat[((p % n) + (q % n) * 61) & 4095]; return (L(i, j) * (1 - s(a)) + L(i + 1, j) * s(a)) * (1 - s(b)) + (L(i, j + 1) * (1 - s(a)) + L(i + 1, j + 1) * s(a)) * s(b); };
let T = null;
export function tiles() {
  if (T) return T;
  const hex = V => { const q = [V[0] * 8, V[1] * 8]; let b = 9; for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) { const cy = Math.floor(q[1]) + j, cx = Math.floor(q[0]) + i + ((cy & 1) ? .5 : 0), d = Math.hypot(q[0] - cx, (q[1] - cy) * .9); if (d < b) b = d; } return b; };
  const r = rng(91), N = 7, pts = Array.from({length: N * N}, () => [r(), r()]);
  const crack = (u, v) => { // distance to the border between random cells, bent by noise
    u += (vn(u, v, 12) - .5) * .09; v += (vn(v, u, 12) - .5) * .09; const x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = pts[((i + p + N) % N) + ((j + q + N) % N) * N], d = Math.hypot(i + p + c[0] - x, j + q + c[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return 1 - Math.min(1, (b - a) * 5.5); };
  T = {
    weave: tile(256, (u, v) => 1 - Math.min(1, Math.pow(hex([u, v]) / .56, 4))),
    grit: tile(512, (u, v) => vn(u, v, 6) * .35 + vn(u, v, 16) * .25 + vn(u, v, 48) * .2 + vn(u, v, 128) * .2),
    cloth: tile(128, (u, v) => .5 + .25 * Math.sin(u * 64 * 6.2832) * Math.sign(Math.sin(v * 32 * 6.2832)) + .25 * Math.sin(v * 64 * 6.2832) + (vn(u, v, 32) - .5) * .3),
    crack: tile(512, crack),
  };
  return T;
}
// every surface reads its detail from the rest pose, so nothing swims when he moves
export function detail(m, {map, scale, bump, rough = 0, tint = 0, low = 5, skin = false, glow = 0, tear = false, lite = false}) {
  const U = m.userData.u = {dMap: {value: map}, dK: {value: new THREE.Vector4(scale, bump, rough, tint)}, gMap: {value: tiles().grit}, cMap: {value: tiles().crack}, uHeat: {value: 0}, uFlash: {value: 0}, uBurn: {value: 0}, uHot: {value: new THREE.Color('#ff7a2a')}};
  const key = [low, skin, glow, tear, lite].join();
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;varying vec3 vRestN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vRestN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest;varying vec3 vRestN;uniform sampler2D dMap,gMap,cMap;uniform vec4 dK;uniform float uHeat,uFlash,uBurn;uniform vec3 uHot;
      float tri(sampler2D t,float k){vec3 w=pow(abs(normalize(vRestN)),vec3(5.));w/=w.x+w.y+w.z;vec3 p=vRest*k;return texture2D(t,p.zy).r*w.x+texture2D(t,p.xz).r*w.y+texture2D(t,p.xy).r*w.z;}
      vec3 dent(vec3 pos,vec3 n,float h,float f){vec3 sx=dFdx(pos),sy=dFdy(pos);vec3 a=cross(sy,n),b=cross(n,sx);float d=dot(sx,a)*f;vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat ember=0.;
        ${tear || glow ? 'float tn=tri(gMap,2.1)*.75+tri(gMap,7.)*.25;' : ''}
        ${tear ? 'float tq=vColor.a*1.25-tn*.95-.02;if(tq<0.)discard;ember=smoothstep(.045,0.,tq)*step(vColor.a,.985)*.28;' : ''}
        ${tear || glow ? 'if(uBurn>0.){float bq=tn*1.1+.12-uBurn*1.35;if(bq<0.)discard;ember=max(ember,smoothstep(.12,0.,bq));}' : ''}
        float dH=tri(dMap,dK.x);float dL=${lite ? 'dH' : `tri(dMap,${low.toFixed(3)})`};diffuseColor.rgb*=1.+dK.w*(dL-.5)*2.;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+dK.z*(dL-.5)*2.,.08,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${lite ? '' : 'normal=dent(-vViewPosition,normal,dH*dK.y,faceDirection);'}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${glow ? `float ck=tri(cMap,${glow.toFixed(2)});float cw=tri(gMap,1.3);float cr=smoothstep(.62,.97,ck)*smoothstep(.34,.6,cw+uHeat*.35);totalEmissiveRadiance+=mix(uHot,vec3(1.,.86,.55),cr*.6)*cr*(1.6+uHeat*5.);diffuseColor.rgb*=1.-cr*.5;` : ''}
        totalEmissiveRadiance+=vec3(1.,.27,.05)*ember*2.6+vec3(1.,.82,.6)*uFlash*(.1+.75*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.));`);
    if (skin) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      /reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert\( material\.diffuse(Color|Contribution) \)/,
      'vec3 bleed=vec3(.42,.16,.09);float ndl=dot(geometryNormal,directLight.direction);vec3 soft=clamp((vec3(ndl)+bleed)/(1.+bleed),0.,1.);soft*=soft*(3.-2.*soft)*.35+.65;reflectedLight.directDiffuse += soft*directLight.color * BRDF_Lambert( material.diffuse$1 )'));
  };
  return m;
}
function hairMat(color, hot) {
  const m = new THREE.MeshStandardMaterial({vertexColors: true, color, roughness: .62, side: 2, envMapIntensity: .5});
  m.customProgramCacheKey = () => 'hair' + hot;
  m.onBeforeCompile = s => { // strand highlight that runs across the hair
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _tan;varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=normalize((modelViewMatrix*vec4(_tan,0.)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX[^;]*;/, 'vec3 hv=normalize(directLight.direction+geometryViewDir);float th=dot(normalize(vT),hv);float sh=sqrt(max(0.,1.-th*th));reflectedLight.directSpecular+=irradiance*(vColor.r*vec3(.06)*pow(sh,140.)+vColor.r*vec3(.10,.062,.04)*pow(sh,28.));'));
  };
  return m;
}
const tl = new THREE.TextureLoader(), cache = {}; let left = 0;
export const texturesLeft = () => left;
const tex = (u, srgb) => cache[u] ||= (() => { left++; const done = () => left--, t = tl.load('textures/' + u, done, undefined, done); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })();
// hi = desktop shading. On phones: no clearcoat or sheen, one detail layer.
export function materials(who, hi) {
  const t = tiles(), C = c => new THREE.Color(c), lite = !hi;
  const mk = (p, d) => { const {clearcoat, clearcoatRoughness, sheen, sheenRoughness, sheenColor, specularIntensity, ...rest} = p; const m = hi ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(rest); return d ? detail(m, {lite, ...d}) : m; };
  const v = {vertexColors: true};
  if (who === 'hero') return {
    suit: mk({...v, color: '#1b2126', roughness: .62, sheen: .35, sheenRoughness: .5, sheenColor: C('#5c7480'), side: 2}, {map: t.weave, scale: 26, bump: .0007, rough: .1, tint: .15}),
    armor: mk({...v, color: '#0f3a49', metalness: .72, roughness: .36, clearcoat: .7, clearcoatRoughness: .16}, {map: t.grit, scale: 6, bump: .00012, rough: .1, tint: .07}),
    metal: mk({...v, color: '#7d848a', metalness: 1, roughness: .36}, {map: t.grit, scale: 9, bump: .00016, rough: .11, tint: .08}),
    accent: mk({...v, color: '#c26a3a', metalness: 1, roughness: .3}, {map: t.grit, scale: 9, bump: .00016, rough: .1, tint: .08}),
    boot: mk({...v, color: '#15181a', roughness: .55}, {map: t.grit, scale: 14, bump: .0008, rough: .15, tint: .2}),
    glow: new THREE.MeshStandardMaterial({color: '#201008', emissive: '#ff5a26', emissiveIntensity: 2}),
    skin: mk({...v, map: tex('skin.webp', true), roughness: 1, roughnessMap: tex('skin_hr.webp'), bumpMap: hi ? tex('skin_hr.webp') : null, bumpScale: 1.1, side: 2, specularIntensity: .75}, {map: t.grit, scale: 40, bump: .00005, skin: true}),
    eye: mk({...v, map: tex('eye.webp', true), roughness: .25, clearcoat: 1, clearcoatRoughness: .03}),
    teeth: new THREE.MeshStandardMaterial({...v, roughness: .35, color: '#a89c8c', side: 2, envMapIntensity: .25}),
    hair: hairMat('#5a3c2a', 0),
  };
  if (who === 'glared') return {
    skin: mk({...v, color: '#2a2524', roughness: .5, side: 2}, {map: t.grit, scale: 9, bump: .003, rough: .25, tint: .5, glow: 5.5}),
    lamp: new THREE.MeshBasicMaterial({color: C('#ffb45e').multiplyScalar(3.4)}),
    cloth: mk({...v, color: '#2b2f36', roughness: .9, side: 2}, {map: t.cloth, scale: 9, bump: .0006, rough: .05, tint: .2, tear: true}),
    shirt: mk({...v, color: '#8c8577', roughness: .92, side: 2}, {map: t.cloth, scale: 14, bump: .0004, tint: .25, tear: true}),
    coat: mk({...v, color: '#6d5a35', roughness: .58, side: 2, sheen: .3, sheenColor: C('#b89c60')}, {map: t.grit, scale: 7, bump: .0012, rough: .2, tint: .3, tear: true}),
    boot: mk({...v, color: '#1a1613', roughness: .6}, {map: t.grit, scale: 14, bump: .0006, rough: .15, tint: .2, tear: false}),
  };
  const iron = mk({...v, metalness: .85, roughness: .5}, {map: t.grit, scale: 5, bump: .0011, rough: .3, tint: .45});
  return {
    skin: mk({...v, roughness: .55, side: 2, specularIntensity: .6}, {map: t.grit, scale: 30, bump: .0007, rough: .12, tint: .12, skin: true, glow: 3.1}),
    teeth: new THREE.MeshStandardMaterial({...v, roughness: .4, color: '#998c78', side: 2, envMapIntensity: .25}),
    eye: mk({...v, map: tex('eye.webp', true), roughness: .25, clearcoat: 1, clearcoatRoughness: .03}),
    hair: hairMat('#b5aca0', 1),
    cloth: mk({...v, color: '#22252a', roughness: .9, side: 2}, {map: t.cloth, scale: 9, bump: .0006, tint: .2, tear: true}),
    coat: mk({...v, color: '#3c2a20', roughness: .55, side: 2, sheen: .25, sheenColor: C('#8a6a50')}, {map: t.grit, scale: 5, bump: .0022, rough: .25, tint: .35, tear: true}),
    boot: mk({...v, color: '#17130f', roughness: .5}, {map: t.grit, scale: 8, bump: .001, rough: .2, tint: .25}),
    metal: iron, post: iron, cable: mk({...v, color: '#26221e', roughness: .6}, {map: t.grit, scale: 20, bump: .0004}),
    brass: mk({...v, color: '#b07a3a', metalness: 1, roughness: .35}, {map: t.grit, scale: 9, bump: .0003, rough: .2, tint: .2}),
    glass: new THREE.MeshStandardMaterial({color: '#d9a35c', transparent: true, opacity: .2, roughness: .15, side: 2, depthWrite: false, emissive: '#ff9a3c', emissiveIntensity: .12}),
    lamp: new THREE.MeshBasicMaterial({color: C('#ffc277').multiplyScalar(3.6)}), postlamp: new THREE.MeshBasicMaterial({color: C('#ffc277').multiplyScalar(3.6)}),
  };
}
