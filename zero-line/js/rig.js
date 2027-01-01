// One skeleton for everyone. A pose is a flat list of numbers (hands and feet are positions, solved with IK), so any two poses blend cleanly.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
export const N = 48;
const F = {hip: 0, rot: 3, spine: 6, head: 9, hl: 12, el: 15, hr: 18, er: 21, fl: 24, flr: 27, fr: 29, frr: 32, grip: 34, clav: 36, wl: 38, wr: 40, spin: 42, flip: 43, post: 44, two: 47};
// hands: from the shoulder, in chest space, 1 = full arm. feet: metres from under the hips, y = height. x is always "outwards".
const BASE = {hip: [0, -.02, 0], rot: [0, 0, 0], spine: [2, 0, 0], head: [0, 0, 0], hl: [.16, -.93, .12], el: [.5, -.2, -1], hr: [.16, -.93, .12], er: [.5, -.2, -1], fl: [.10, 0, .02], flr: [0, 12], fr: [.10, 0, -.02], frr: [0, 12], grip: [.5, .5], clav: [0, 0], wl: [0, 0], wr: [0, 0], spin: [0], flip: [0], post: [0, 1, 0], two: [0]};
export function P(o = {}, from = BASE) { const a = from instanceof Float32Array ? Float32Array.from(from) : P.flat(from); for (const k in o) { const v = [].concat(o[k]); for (let i = 0; i < v.length; i++) a[F[k] + i] = v[i]; } return a; }
P.flat = o => { const a = new Float32Array(N); for (const k in o) { const v = o[k]; for (let i = 0; i < v.length; i++) a[F[k] + i] = v[i]; } return a; };
export const lerpP = (o, a, b, t) => { for (let i = 0; i < N; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };
const ease = {io: t => t * t * (3 - 2 * t), in: t => t * t * t, out: t => 1 - (1 - t) ** 3, lin: t => t, snap: t => 1 - (1 - t) ** 5};
// clip: {len, keys:[[time, pose, easing]], ...}
export function sample(o, clip, t) { const k = clip.keys; let i = 0; while (i < k.length - 1 && t > k[i + 1][0]) i++; if (i >= k.length - 1) { o.set(k[k.length - 1][1]); return o; } const a = k[i], b = k[i + 1]; return lerpP(o, a[1], b[1], (ease[b[2]] || ease.io)(Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))))); }

const e = new THREE.Euler(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), a = V(), b = V(), c = V(), d = V(), n = V(), h = V(), pole = V();
const quat = (q, x, y, z) => q.setFromEuler(e.set(x * D, y * D, z * D, 'YXZ'));
function frame(out, dir, nor) { a.copy(dir).normalize(); c.copy(nor).addScaledVector(a, -nor.dot(a)).normalize(); b.crossVectors(c, a); m1.makeBasis(a, b, c); return out.setFromRotationMatrix(m1); }
export class Rig {
  constructor(model, size = 1) {
    this.B = {}; this.model = model; this.size = size; this.rest = {}; this.morph = [];
    model.traverse(o => { if (o.isBone) this.B[o.name] = o; if (o.morphTargetDictionary && Object.keys(o.morphTargetDictionary).length) this.morph.push(o); });
    const B = this.B, r = this.rest; for (const k in B) r[k] = B[k].position.clone();
    this.hipY = r.root.y; this.hipZ = r.root.z; this.L = {};
    const chain = (key, up, lo, en, leg) => { const u = r[lo].clone(), l = r[en].clone(), nn = leg ? V(1, 0, 0) : V().crossVectors(u, l).normalize(); this.L[key] = {up: B[up], lo: B[lo], en: B[en], lu: u.length(), ll: l.length(), ru: frame(new THREE.Quaternion(), u, nn).invert(), rl: frame(new THREE.Quaternion(), l, nn).invert()}; };
    for (const s of ['L', 'R']) { chain('a' + s, 'upperarm01_' + s, 'lowerarm01_' + s, 'wrist_' + s); chain('l' + s, 'upperleg01_' + s, 'lowerleg01_' + s, 'foot_' + s, true); }
    this.arm = this.L.aL.lu + this.L.aL.ll; this.k = this.hipY / 1.038; this.ankle = .083 * this.k;
    this.curl = {}; for (const s of ['L', 'R']) { const f = x => this.sum(`finger${x}_${s}`), ax = f('5-1').sub(f('2-1')).normalize(), dir = f('3-2').sub(f('3-1')), out = V(s === 'L' ? 1 : -1, 1, 0); if (ax.clone().cross(dir).dot(out) > 0) ax.negate(); this.curl[s] = ax; }
    this.pose = P(); this.blink = 2; this.lid = 0; this.gaze = null; this.face = {}; this.want = {}; this.look = [0, 0]; this.talk = null;
  }
  sum(k) { const v = V(); let o = this.B[k]; while (o && o.isBone) { v.add(this.rest[o.name]); o = o.parent; } return v; }
  // tgt is in the space of `par` (world rotation pq, position pp of the chain's base joint), model space throughout
  ik(L, base, tgt, pol, pq) {
    d.subVectors(tgt, base); const max = (L.lu + L.ll) * .9985; let len = d.length(); if (len > max) { d.multiplyScalar(max / len); len = max; } if (len < Math.abs(L.lu - L.ll) + .01) len = Math.abs(L.lu - L.ll) + .01;
    const A = (L.lu * L.lu + len * len - L.ll * L.ll) / (2 * len), H = Math.sqrt(Math.max(0, L.lu * L.lu - A * A)); d.normalize(); h.copy(pol).addScaledVector(d, -pol.dot(d)).normalize();
    n.copy(h).multiplyScalar(H).addScaledVector(d, A); const u = V3a.copy(n), l = V3b.copy(d).multiplyScalar(len).sub(u), nor = V3c.crossVectors(u, l); if (nor.lengthSq() < 1e-7) nor.crossVectors(h, d).negate();
    frame(q1, u, nor).multiply(L.ru); frame(q2, l, nor).multiply(L.rl);                       // model-space rotations of both bones
    L.up.quaternion.copy(q3.copy(pq).invert().multiply(q1)); L.lo.quaternion.copy(q3.copy(q1).invert().multiply(q2)); L.q = (L.q || new THREE.Quaternion()).copy(q2); L.end = (L.end || V()).copy(base).add(u).add(l);
  }
  apply(p, dt, lean = 0) {
    const B = this.B, k = this.k, r = this.rest; this.pose = p;
    const R = B.root; R.position.set(p[0] * k, this.hipY + p[1] * k, this.hipZ + p[2] * k); quat(R.quaternion, p[3], p[4], p[5] + lean);
    quat(B.spine04.quaternion, p[6] * .3, p[7] * .3, p[8] * .3); quat(B.spine02.quaternion, p[6] * .4, p[7] * .4, p[8] * .4); quat(B.spine01.quaternion, p[6] * .3, p[7] * .3, p[8] * .3);
    quat(B.neck01.quaternion, p[9] * .4, p[10] * .4, p[11] * .4); quat(B.head.quaternion, p[9] * .6 + this.look[0], p[10] * .6 + this.look[1], p[11] * .6);
    quat(B.clavicle_L.quaternion, 0, -p[F.clav] * .5, p[F.clav]); quat(B.clavicle_R.quaternion, 0, p[F.clav + 1] * .5, -p[F.clav + 1]);
    // chest transform in model space
    const cq = QA.copy(R.quaternion), cp = V3d.copy(R.position); for (const s of ['spine04', 'spine02', 'spine01']) { cp.add(a.copy(r[s]).applyQuaternion(cq)); cq.multiply(B[s].quaternion); }
    this.chestQ = (this.chestQ || new THREE.Quaternion()).copy(cq); this.chestP = (this.chestP || V()).copy(cp);
    const hip = QB.copy(R.quaternion), hp = R.position;
    for (const s of ['R', 'L']) { // right first: a two-handed weapon places the left hand
      const sg = s === 'L' ? 1 : -1, hi = s === 'L' ? F.hl : F.hr, ei = s === 'L' ? F.el : F.er, cl = B['clavicle_' + s], clq = QC.copy(cq).multiply(cl.quaternion);
      const base = V3e.copy(cp).add(a.copy(r['clavicle_' + s]).applyQuaternion(cq)).add(a.copy(r['upperarm01_' + s]).applyQuaternion(clq));
      const tgt = V3f.set(p[hi] * sg, p[hi + 1], p[hi + 2]).multiplyScalar(this.arm).applyQuaternion(cq).add(base);
      if (s === 'L' && this.weapon && p[F.two] > .01) { const g = V3g.set(p[F.post], p[F.post + 1], p[F.post + 2]).normalize().applyQuaternion(cq).multiplyScalar(-.52 * k).add(this.L.aR.end); tgt.lerp(g, p[F.two]); }
      pole.set(p[ei] * sg, p[ei + 1], p[ei + 2]).applyQuaternion(cq); this.ik(this.L['a' + s], base, tgt, pole, clq);
      const wi = s === 'L' ? F.wl : F.wr; quat(B['wrist_' + s].quaternion, p[wi], p[wi + 1] * sg, 0);
      const fi = s === 'L' ? F.fl : F.fr, hb = V3e.copy(hp).add(a.copy(r['upperleg01_' + s]).applyQuaternion(hip)), ft = V3f.set(p[fi] * sg * k, p[fi + 1] * k + this.ankle, p[fi + 2] * k); // feet live in ground space
      const fr = s === 'L' ? F.flr : F.frr, lift = Math.max(0, p[fr]); ft.y += Math.sin(lift * D) * .13 * k; ft.z += (1 - Math.cos(lift * D)) * .13 * k;
      pole.set(.16 * sg + Math.sin(p[fr + 1] * D) * sg * .5, .1, 1).applyAxisAngle(Y, p[4] * D * .6); this.ik(this.L['l' + s], hb, ft, pole, hip);
      const L = this.L['l' + s]; quat(q1, p[fr], p[fr + 1] * sg, 0); L.en.quaternion.copy(q2.copy(L.q).invert().multiply(q1)); if (B['toe1-1_' + s]) quat(B['toe1-1_' + s].quaternion, -lift * .6, 0, 0);
      const g = p[s === 'L' ? F.grip : F.grip + 1]; for (let f = 2; f < 6; f++) for (let j = 1; j < 4; j++) B[`finger${f}-${j}_${s}`].quaternion.setFromAxisAngle(this.curl[s], g * [0, 1.35, 1.6, 1.1][j] * (1 + (f - 2) * .03)); quat(B['finger1-2_' + s].quaternion, g * 20, -g * 30 * sg, 0);
    }
    if (this.weapon) { const w = this.weapon; w.position.copy(this.L.aR.end).add(a.set(0, -.02, .05).applyQuaternion(cq)); w.quaternion.setFromUnitVectors(Y, a.set(p[F.post], p[F.post + 1], p[F.post + 2]).normalize().applyQuaternion(cq)); }
    this.eyes(dt);
  }
  eyes(dt) {
    const B = this.B; this.blink -= dt; if (this.blink < -.15) this.blink = 1.8 + Math.random() * 3.6; const lid = Math.max(this.lid, this.blink < 0 ? Math.sin(-this.blink / .15 * Math.PI) : 0);
    let gx = 0, gy = 0;
    if (this.gaze) { B.head.updateWorldMatrix(true, false); a.copy(this.gaze); B.head.worldToLocal(a); a.y -= .045 * this.k; a.z -= .09 * this.k; if (a.z > 0) { gy = THREE.MathUtils.clamp(Math.atan2(a.x, a.z) / D, -26, 26); gx = THREE.MathUtils.clamp(-Math.atan2(a.y, Math.hypot(a.x, a.z)) / D, -14, 14); } }
    this.sac = (this.sac || 0) - dt; if (this.sac < 0) { this.sac = .4 + Math.random() * 1.6; this.jit = [(Math.random() - .5) * 2.4, (Math.random() - .5) * 3.4]; }
    for (const s of ['L', 'R']) { quat(B['eye_' + s].quaternion, gx + this.jit[0], gy + this.jit[1], 0); quat(B['orbicularis03_' + s].quaternion, lid * 34 + Math.max(0, gx) * .5, 0, 0); }
    const kf = 1 - Math.exp(-dt * 7), kt = 1 - Math.exp(-dt * 26), tk = this.talk ? this.talk() : null;
    for (const m of this.morph) for (const key in m.morphTargetDictionary) { const i = m.morphTargetDictionary[key]; let w = this.want[key] || 0, fast = false; if (tk && key in tk) { w = Math.min(1, w * .5 + tk[key]); fast = true; } this.face[key] = m.morphTargetInfluences[i] += (w - m.morphTargetInfluences[i]) * (fast ? kt : kf); }
  }
  hand(s, o) { return o.copy(this.L['a' + s].end).applyMatrix4(this.model.matrixWorld); }
}
const Y = V(0, 1, 0), V3a = V(), V3b = V(), V3c = V(), V3d = V(), V3e = V(), V3f = V(), V3g = V(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QC = new THREE.Quaternion();
