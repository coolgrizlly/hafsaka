// A body in the world: movement, blended animation, hit reactions.
import * as THREE from 'three';
import {Rig, P, N, sample, lerpP} from './rig.js';
import {POSES, CLIPS, gait, cadence} from './poses.js';
import {dress} from './load.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), q = new THREE.Quaternion();
export const wrap = x => Math.atan2(Math.sin(x), Math.cos(x)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
const X = V(1, 0, 0);
export class Actor {
  constructor(tpl, kind, shadows = true) {
    const d = dress(tpl, shadows); this.kind = kind; this.obj = new THREE.Group(); this.model = d.scene; this.mat = d.mat; this.obj.add(d.scene); this.rig = new Rig(d.scene); this.rig.model = d.scene; this.pos = this.obj.position; this.vel = V(); this.yaw = 0; this.y = 0; this.vy = 0; this.base = POSES.idle; this.ph = Math.random(); this.speed = 0; this.clip = null; this.t = 0; this.cur = P({}, this.base); this.tgt = new Float32Array(N); this.tmp = new Float32Array(N); this.flash = 0; this.heat = 0; this.dt = 0; this.T = Math.random() * 9; this.rad = .42; this.soft = 0;
    if (kind === 'lamp') { const w = new THREE.Group(); for (const n of ['post', 'postlamp']) w.add(d.scene.getObjectByName(n)); d.scene.add(w); this.rig.weapon = w; }
  }
  play(c, o = {}) { this.clip = CLIPS[c]; this.cn = c; this.t = 0; this.rate = o.rate || 1; this.fresh = true; this.onEnd = o.end; }
  stop() { this.clip = null; this.cn = null; }
  forward(o = V()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  // k: how hard the body follows the target pose
  animate(dt) {
    this.T += dt; const sp = this.speed, moving = sp > .15, k = this.rig.k; this.ph = (this.ph + dt / cadence(Math.max(sp, .8), k, this.kind) * (moving ? 1 : 0)) % 1;
    if (moving && this.grounded !== false) gait(this.tgt, this.move || this.base, this.ph, sp, k, this.kind); else this.tgt.set(this.stance || this.base);
    if (this.kind === 'hero' && this.grounded === false) this.tgt.set(this.vy > 0 ? POSES.jumpU : POSES.jumpD);
    let rate = moving ? 20 : 9;
    if (this.clip) { this.t += dt * this.rate; sample(this.tgt, this.clip, this.t); rate = 38; if (this.t >= this.clip.len) { const e = this.onEnd; if (!this.hold) this.stop(); this.onEnd = null; e && e(); } }
    if (this.over) { lerpP(this.tgt, this.tgt, this.over, this.overK ?? 1); }
    const t = this.T, br = this.kind === 'hero' ? 1 : 1.6; this.tgt[6] += Math.sin(t * 1.7) * 1.1 * br; this.tgt[36] += Math.sin(t * 1.7) * 1.3; this.tgt[37] += Math.sin(t * 1.7) * 1.3; this.tgt[10] += Math.sin(t * .6) * 1.6; if (this.kind === 'glared') { this.tgt[11] += Math.sin(t * 7.3) * Math.max(0, Math.sin(t * .9)) * 7; this.tgt[8] += Math.sin(t * 2.3) * 3; }
    lerpP(this.cur, this.cur, this.tgt, this.snap ? 1 : 1 - Math.exp(-dt * rate)); this.snap = false;
    this.obj.rotation.y = this.yaw + (this.spin || 0); this.pos.y = this.y;
    const f = this.flipA || 0; if (f) { this.model.rotation.x = f; const h = .5 * k; this.model.position.set(0, h - Math.cos(f) * h, -Math.sin(f) * h); } else if (this.model.rotation.x) { this.model.rotation.x = 0; this.model.position.set(0, 0, 0); }
    this.obj.updateMatrixWorld(true); this.rig.apply(this.cur, dt);
    this.flash = Math.max(0, this.flash - dt * 7); for (const m in this.mat) { const u = this.mat[m].userData.u; if (u) { u.uFlash.value = this.flash; u.uHeat.value = this.heat; } }
  }
  burn(k) { for (const m in this.mat) { const u = this.mat[m].userData.u; if (u) u.uBurn.value = k; } }
  hand(s, o = V()) { return this.rig.hand(s, o); }
  bone(n, o = V()) { return this.rig.B[n].getWorldPosition(o); }
  dispose() { this.obj.removeFromParent(); for (const m in this.mat) this.mat[m].dispose(); }
}
