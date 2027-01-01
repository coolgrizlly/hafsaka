// node squeeze.mjs in.glb out.glb "suit=40000,armor=..." : reduce triangles, then compress with meshopt
import {NodeIO} from '@gltf-transform/core'; import {EXTMeshoptCompression, KHRMeshQuantization} from '@gltf-transform/extensions';
import {MeshoptEncoder as E, MeshoptDecoder as D, MeshoptSimplifier as Z} from 'meshoptimizer'; import {reorder, prune, dedup} from '@gltf-transform/functions'; import fs from 'fs';
await Promise.all([E.ready, D.ready, Z.ready]); const [,, a, b, spec = ''] = process.argv, want = Object.fromEntries(spec.split(',').filter(Boolean).map(s => s.split('=')));
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({'meshopt.encoder': E, 'meshopt.decoder': D}); const doc = await io.read(a); let tot = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), C = p.getAttribute('COLOR_0'), n = P.getCount(), I = new Uint32Array(p.getIndices().getArray()), goal = want[m.getName()] * 3;
  let out = I;
  if (goal && goal < I.length) {
    const at = new Float32Array(n * 6), e = []; for (let i = 0; i < n; i++) { N.getElement(i, e); at.set(e.slice(0, 3), i * 6); if (C) { C.getElement(i, e); at.set(e.slice(0, 3), i * 6 + 3); } }
    out = Z.simplifyWithAttributes(I, new Float32Array(P.getArray()), 3, at, 6, [.25, .25, .25, .4, .4, .4], null, goal, .03, ['Prune'])[0];
  }
  const map = new Int32Array(n).fill(-1); let k = 0; const keep = []; const idx = new Uint32Array(out.length); out.forEach((v, i) => { if (map[v] < 0) { map[v] = k++; keep.push(v); } idx[i] = map[v]; });
  const cut = A => { const s = A.getElementSize(), o = new (A.getArray().constructor)(k * s), src = A.getArray(); keep.forEach((v, i) => o.set(src.subarray(v * s, v * s + s), i * s)); return A.clone().setArray(o); };
  for (const s of p.listSemantics()) p.setAttribute(s, cut(p.getAttribute(s)));
  for (const t of p.listTargets()) for (const s of t.listSemantics()) t.setAttribute(s, cut(t.getAttribute(s)));
  p.setIndices(p.getIndices().clone().setArray(k < 65536 ? new Uint16Array(idx) : idx)); tot += idx.length / 3; console.log(m.getName(), I.length / 3, '->', idx.length / 3);
}
await doc.transform(prune({keepAttributes: true, keepLeaves: true}), reorder({encoder: E, target: 'size'}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(b, doc); console.log('total', tot, (fs.statSync(b).size / 1e6).toFixed(2) + ' MB');
