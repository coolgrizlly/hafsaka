import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as SK from 'three/addons/utils/SkeletonUtils.js';
import {materials} from './materials.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// streamed download, so the loading bar shows real bytes
export async function bytes(url, tick) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = []; for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); tick && tick(value.length); }
  return new Blob(parts).arrayBuffer();
}
export async function character(who, hi, tick) { const g = await L.parseAsync(await bytes(`models/${who}_${hi ? 'hi' : 'lo'}.glb`, tick), ''); return {who, hi, scene: g.scene}; }
// a dressed copy with its own materials (so one enemy can flash or burn alone)
export function dress(t, shadows = true) {
  const s = SK.clone(t.scene), m = materials(t.who, t.hi);
  s.traverse(o => { if (!o.isMesh) return; o.material = m[o.name] || o.material; o.castShadow = shadows && !['eye', 'glass', 'lamp', 'postlamp', 'teeth'].includes(o.name); o.receiveShadow = o.name !== 'lamp'; o.frustumCulled = false; });
  return {scene: s, mat: m};
}
