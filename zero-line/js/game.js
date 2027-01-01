// Chapter 1: The Frozen Dawn.
import * as THREE from 'three';
import {Actor, clamp, damp, turn, wrap} from './actor.js';
import {POSES, CLIPS} from './poses.js';
import {P} from './rig.js';
import {SUN} from './world.js';
import {chapter1} from './chapter1.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + (b - a) * Math.random(), v1 = V(), v2 = V(), v3 = V();
export const MEM = [
  {id: 'door', name: 'The blue door', cost: 'You no longer know where you were heading. The waypoint is gone.'},
  {id: 'song', name: 'Her song', cost: 'Sunlight no longer heals you.'},
  {id: 'beat', name: 'The fourth strike', cost: 'Your combo ends one blow early.'},
  {id: 'faces', name: 'Their faces', cost: 'You can no longer read your enemies. Health bars and warnings are gone.'},
  {id: 'name', name: 'Your own name', cost: 'There is less of you to hurt. Maximum health is halved.'}];
export const DIFF = {story: {dmg: .5, hp: .8, tok: 1, pace: 1.35}, normal: {dmg: 1, hp: 1, tok: 2, pace: 1}, hard: {dmg: 1.55, hp: 1.25, tok: 3, pace: .78}};
const ATK = {jab: {d: 8, r: 1.75, arc: 1.1, push: 1.6, stop: .045, s: 'hit'}, cross: {d: 10, r: 1.85, arc: 1, push: 2.4, stop: .055, s: 'hit'}, hook: {d: 14, r: 1.85, arc: 1.3, push: 3.2, stop: .07, s: 'hit'}, spin: {d: 26, r: 2.3, arc: 3.2, push: 8, stop: .12, s: 'heavy', down: true}, heavy: {d: 30, r: 2.2, arc: .9, push: 7, stop: .12, s: 'heavy', stun: true}, launch: {d: 24, r: 1.95, arc: 1, push: 2, stop: .11, s: 'heavy', up: 6.4}};
export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // scene, camera, world, fx, audio, input, ui, tpl, hi, settings, sun
    this.T = 0; this.scale = 1; this.slow = 0; this.slowT = 0; this.stopT = 0; this.shake = 0; this.kick = 0; this.foes = []; this.boss = null; this.mode = 'menu'; this.mem = MEM.map(() => true); this.light = 0; this.combo = 0; this.comboT = 0; this.stats = {kills: 0, hits: 0, max: 0, t0: 0, dmg: 0, punches: 0}; this.pulse = 0; this.grade = {ca: 0, sat: 1, flash: 0, dark: 0};
    const h = this.hero = new Actor(this.tpl.hero, 'hero'); this.scene.add(h.obj); h.maxHp = 100; h.hp = 100; h.st = 'free'; h.stT = 0; h.chain = 0; h.ifr = 0; h.base = POSES.idle; h.grounded = true; h.pos.set(0, 0, 3); h.yaw = Math.PI; h.rig.talk = () => this.audio.mouth('shahar');
    this.cy = 0; this.pit = .12; this.timers = []; this.cd = 4; this.cam = {p: V(0, 2, 8), t: V(0, 1.4, 0)}; this.lock = null;
    this.hl = new THREE.PointLight('#ff8a3c', 0, 9, 1.6); this.bl = new THREE.PointLight('#ffb35c', 0, 16, 1.5); this.scene.add(this.hl, this.bl); this.bl.position.set(0, -20, 0);
    this.orb = new THREE.Sprite(new THREE.SpriteMaterial({map: this.fx.glow.mesh.material.uniforms.t.value.clone(), color: new THREE.Color(2.4, 1.1, .4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false})); this.orb.material.map.repeat.set(.5, .5); this.orb.material.map.offset.set(.5, .5); this.orb.material.map.needsUpdate = true; this.orb.visible = false; this.scene.add(this.orb);
    this.shards = []; this.story = chapter1(this);
  }
  get diff() { return DIFF[this.settings.diff] || DIFF.normal; }
  has(id) { return this.mem[MEM.findIndex(m => m.id === id)]; }
  after(s, f) { this.timers.push({t: s, f}); } // game-time timer: stops while paused
  time(s, k) { this.slow = k; this.slowT = s; }
  // heading toward a target that bends around cars, rubble and the fountain
  steer(a, to, far) { a.stk = (a.stk || 0) - 1; if (a.stk > 0) return to + a.off; a.stk = 6; const o = V(a.pos.x, .5, a.pos.z), free = y => this.world.ray(o, v3.set(Math.sin(y), 0, Math.cos(y)), Math.min(far, a.rad + 2.6), .4) >= Math.min(far, a.rad + 2.6) - .01; const s = a.off ? Math.sign(a.off) : 1; a.off = 0; if (!free(to)) for (const k of [.5, .95, 1.4, 1.85]) { if (free(to + k * s)) { a.off = k * s; break; } if (free(to - k * s)) { a.off = -k * s; break; } } return to + a.off; }
  // ---------- enemies
  spawn(x, z, o = {}) { const e = new Actor(this.tpl.glared, 'glared', this.hi || this.foes.length < 4); Object.assign(e, {hp: 58 * this.diff.hp, maxHp: 58 * this.diff.hp, st: o.asleep ? 'sleep' : 'wake', cool: rnd(.6, 1.8), side: Math.random() < .5 ? 1 : -1, base: POSES.gIdle, poise: 0, rad: .4, sz: rnd(.94, 1.06), wakeR: o.wakeR || 9}); e.pos.set(x, 0, z); e.yaw = o.yaw ?? Math.atan2(this.hero.pos.x - x, this.hero.pos.z - z); e.obj.scale.setScalar(e.sz); if (e.st === 'sleep') e.stance = POSES.gKneel; else e.play('gWake', {end: () => { e.st = 'chase'; }}); e.snap = true; e.heat = .1; this.scene.add(e.obj); this.foes.push(e); return e; }
  wake(e) { if (e.st !== 'sleep') return; e.stance = null; e.st = 'wake'; e.play('gWake', {end: () => { e.st = 'chase'; }}); this.audio.play(['moan1', 'moan2', 'moan3'], {at: e.pos, vol: .9}); }
  tokens() { return this.foes.filter(f => f.st === 'attack').length; }
  foe(e, dt) {
    const h = this.hero, dx = h.pos.x - e.pos.x, dz = h.pos.z - e.pos.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz); e.stT = (e.stT || 0) + dt; let want = 0, str = 0; e.rig.gaze = h.bone('head', e.gz ||= V()); e.cool -= dt; e.poise = Math.max(0, e.poise - dt * 12);
    const live = h.st !== 'dead' && this.mode === 'play';
    if (e.st === 'sleep') { if (d < e.wakeR && live) this.wake(e); e.heat = .1; }
    else if (e.st === 'chase') {
      e.heat = damp(e.heat, .25, 4, dt); e.yaw = turn(e.yaw, to, 6, dt); e.stance = d < 5 ? POSES.gReach : null; e.move = d < 5 ? POSES.gReach : null;
      const blocked = this.world.ray(v1.set(e.pos.x, .5, e.pos.z), v2.set(dx / d, 0, dz / d), d, .4) < d - .01; e.move = d < 5 && !blocked ? POSES.gReach : null; if (live && !blocked && e.cool < 0 && this.tokens() < this.diff.tok) { if (d < 1.9) this.foeAtk(e, 'gClaw'); else if (d > 3.2 && d < 5.4 && Math.random() < dt * 1.3) this.foeAtk(e, 'gLunge'); }
      if (!live) want = 0; else if (d > 6) want = 3.5; else if (blocked || d > 2.6 || (e.cool < 0 && d > 1.5)) want = 2; else if (d < 1.2) want = -1; else str = e.side * .9;
    } else if (e.st === 'attack') {
      const c = e.clip; if (!c) { e.st = 'chase'; e.cool = rnd(1.1, 2.4) * this.diff.pace; } else { const t = e.t; if (t < c.tell) { e.yaw = turn(e.yaw, to, 7, dt); e.heat = damp(e.heat, 1, 8, dt); } else e.heat = damp(e.heat, .2, 3, dt); if (t > c.hit[0] - .12 && t < c.hit[1]) { const f = e.forward(v1); const sp = Math.min(c.move / .3, Math.max(0, d - .9) * 7); e.pos.addScaledVector(f, sp * dt); } if (!e.did && t > c.hit[0] && t < c.hit[1] && d < (e.cn === 'gLunge' ? 1.35 : 1.75) && Math.abs(wrap(to - e.yaw)) < 1 && h.y < 1) { e.did = true; this.hurt((e.cn === 'gLunge' ? 15 : 11), e, e.cn === 'gLunge'); } }
    } else if (e.st === 'hit') { if (!e.clip) { e.st = 'chase'; e.cool = Math.max(e.cool, rnd(.25, .8)); } }
    else if (e.st === 'dead') { e.dieT += dt; const k = clamp((e.dieT - .5) / 1.3, 0, 1); e.burn(k); e.heat = 1 + k; if (Math.random() < dt * 30 * (1 - k)) this.fx.embers(v1.copy(e.pos).setY(.6), 2, {r: .35, h: 1.2}); if (k >= 1) { e.gone = true; } }
    // a foe that makes no progress toward you for a while tries the other way round
    if (e.st === 'chase' && d > 2.8 && live) { e.pt = (e.pt || 0) + dt; if (e.pt > 2.5) { if (e.px !== undefined && Math.hypot(e.pos.x - e.px, e.pos.z - e.pz) < .8) { e.off = -(e.off || .5); e.stk = 45; } e.px = e.pos.x; e.pz = e.pos.z; e.pt = 0; } }
    // body
    e.speed = damp(e.speed, Math.abs(want) + Math.abs(str), 7, dt); if (want || str) { const w = want > 0 && e.st === 'chase' ? this.steer(e, to, d) : e.yaw; if (e.off && want > 0) e.yaw = turn(e.yaw, w, 9, dt); const s = Math.sin(w), c = Math.cos(w); e.pos.x += (s * want + c * str) * dt; e.pos.z += (c * want - s * str) * dt; }
    e.pos.addScaledVector(e.vel, dt); e.vel.multiplyScalar(Math.exp(-dt * (e.y > 0 ? .8 : 6))); if (e.y > 0 || e.vy > 0) { e.vy -= 17 * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; e.vy = 0; this.fx.puff(e.pos, 5, {v: 2, s: .8}); this.audio.play('land', {at: e.pos}); } }
    if (e.st !== 'dead' && e.st !== 'sleep') for (const o of this.foes) if (o !== e && o.st !== 'dead') { const x = e.pos.x - o.pos.x, z = e.pos.z - o.pos.z, q = x * x + z * z; if (q < 1.1 && q > 1e-5) { const k = (1.05 - Math.sqrt(q)) * .5 * Math.min(1, dt * 12) / Math.sqrt(q); e.pos.x += x * k; e.pos.z += z * k; } }
    if (e.st !== 'dead') this.world.block(e.pos, e.rad, e.y); if (this.fence) { e.pos.z = clamp(e.pos.z, this.fence[0], this.fence[1]); }
    e.step = this.feet(e, .25); e.animate(dt);
  }
  foeAtk(e, c) { e.st = 'attack'; e.did = false; e.play(c, {rate: 1 / Math.sqrt(this.diff.pace)}); this.audio.play(c === 'gLunge' ? 'shriek' : ['moan1', 'moan2', 'moan3'], {at: e.pos, vol: .8, rate: 1.15}); if (this.has('faces')) this.fx.flash(e.bone('head', v1), .55, [3, .7, .2], .3); }
  feet(a, vol) { if (a.speed < .4 || a.grounded === false) return; const s = Math.floor(a.ph * 2); if (s !== a.fs) { a.fs = s; this.audio.play(['step1', 'step2', 'step3', 'step4'], {at: a.pos, vol: vol * (.5 + a.speed * .12), rate: a.kind === 'lamp' ? .5 : 1}); if (a.speed > 4) this.fx.puff(a.pos, 1, {v: .6, s: .5, a: .22}); if (a.kind === 'lamp') { this.shake = Math.max(this.shake, .12); this.fx.puff(a.pos, 3, {v: 1.4, s: .9, a: .3}); } } }
  // ---------- damage to enemies
  strike(e, dmg, o = {}) {
    if (e.st === 'dead' || e.inv) return false; const h = this.hero, isB = e === this.boss; if (isB && e.st === 'stun') dmg *= 1.6; e.hp -= dmg; e.flash = 1; this.stats.hits++; this.stats.dmg += dmg; this.combo++; this.comboT = 2.4; this.stats.max = Math.max(this.stats.max, this.combo); if (!o.sun) this.light = Math.min(100, this.light + 2.5);
    const p = o.p || v1.copy(e.pos).setY(e.y + (isB ? 1.7 : 1.25)).addScaledVector(v2.subVectors(h.pos, e.pos).setY(0).normalize(), isB ? .55 : .25).clone(), dir = o.dir || v2.subVectors(e.pos, h.pos).setY(0).normalize().clone(); this.fx.flash(p, o.big ? 1.5 : .8); this.fx.sparks(p, o.big ? 34 : 14, {v: o.big ? 10 : 6, d: dir}); if (o.big) { this.fx.ring(p, 1.5, .28, '#ffc080', v3.copy(p).add(dir)); this.fx.puff(p, 5, {v: 2.5, s: .8, a: .3}); } if (isB) this.audio.play('clang2', {at: e.pos, vol: .7});
    this.stopT = Math.max(this.stopT, o.stop || .05); this.shake = Math.max(this.shake, o.big ? .5 : .2); this.grade.ca = Math.max(this.grade.ca, o.big ? .8 : .25); this.input.rumble(o.big ? .8 : .35, o.big ? 160 : 70); this.ui.hitNum(e, dmg, o.big);
    if (isB) { this.story.bossHit?.(e, dmg, o); return true; }
    e.yaw = Math.atan2(-dir.x, -dir.z); e.stance = null; if (e.st === 'sleep') e.st = 'chase';
    if (e.hp <= 0) { e.st = 'dead'; e.dieT = 0; e.hold = true; e.play('gDie'); e.vel.copy(dir).multiplyScalar((o.push || 2) * 1.1); if (o.up || o.down) { e.vy = o.up ? 5 : 3.6; e.y = .02; } this.stats.kills++; this.audio.play('burnout', {at: e.pos}); this.fx.embers(p, 20, {r: .3}); if (!this.foes.some(f => f.st !== 'dead' && f.st !== 'sleep') && this.mode === 'play' && this.stats.kills > 1) { this.time(.55, .22); } return true; }
    e.st = 'hit'; e.heat = .8; if (o.up) { e.vy = o.up; e.y = .02; e.play('gDown'); } else if (o.down) { e.vy = 3.4; e.y = .02; e.play('gDown'); } else e.play(Math.random() < .5 ? 'gHit' : 'gHit2', {rate: o.stun ? .6 : 1}); e.vel.copy(dir).multiplyScalar(o.push || 2); return true;
  }
  // ---------- damage to Shahar
  hurt(dmg, from, heavy, o = {}) {
    const h = this.hero; if (this.mode !== 'play' || h.st === 'dead' || h.st === 'power') return false;
    if (h.ifr > 0) { if (h.st === 'dodge' && !h.perfect) { h.perfect = true; this.time(.5, .3); this.light = Math.min(100, this.light + 18); this.ui.note('Perfect dodge'); this.audio.play('whoosh_h', {rate: .6}); this.grade.ca = .8; } return false; }
    dmg *= this.diff.dmg; h.hp -= dmg; h.flash = .6; h.ifr = heavy ? 1.3 : .55; this.combo = 0; const d = o.dir || v2.subVectors(h.pos, from.pos).setY(0).normalize().clone(); h.vel.copy(d).multiplyScalar(heavy ? 9 : 4); h.yaw = Math.atan2(-d.x, -d.z); h.chain = 0; this.fx.flash(v1.copy(h.pos).setY(1.3), 1, [2.5, .6, .3]); this.fx.sparks(v1, 12, {d, c: [2.6, .7, .3]}); this.audio.play('hurt'); this.shake = Math.max(this.shake, heavy ? .8 : .4); this.grade.ca = 1; this.ui.hurt(); this.stopT = .07; this.input.rumble(1, 220);
    if (h.hp <= 0) { h.hp = 0; this.die(); return true; } if (heavy) { h.st = 'down'; h.play('down', {end: () => { h.st = 'free'; }}); h.vy = 3; h.y = Math.max(h.y, .02); } else { h.st = 'hit'; h.play(Math.random() < .5 ? 'hitA' : 'hitB', {end: () => { h.st = 'free'; }}); } if (h.hp < h.maxHp * .3) this.story.low?.(); return true;
  }
  die() { const h = this.hero; h.st = 'dead'; h.hold = true; h.play('die'); this.time(1.6, .3); this.audio.muffle(true); this.audio.mood('none'); this.lock = null; this.ui.die(this); }
  // ---------- Solar punch
  power() {
    const h = this.hero; if (!this.canPower()) { this.ui.note(this.light < 100 ? 'Stand in sunlight to charge' : ''); this.audio.play('ui', {rate: .6}); return; }
    const last = !this.mem.some(Boolean); if (last && h.hp <= 35) { this.ui.note('Nothing left to give'); return; }
    h.st = 'power'; h.chain = 0; h.struck = false; const t = this.aim(13, 1.5); if (t) h.yaw = Math.atan2(t.pos.x - h.pos.x, t.pos.z - h.pos.z); h.play('power', {end: () => { h.st = 'free'; }}); this.audio.play('charge'); this.light = 0; this.stats.punches++; this.story.onPower?.();
  }
  canPower() { const h = this.hero; return this.light >= 100 && h.grounded && (h.st === 'free' || h.st === 'attack'); }
  blast() {
    const h = this.hero, f = h.forward(V()), o = h.hand('R'); this.fx.blast(o, f, 17); this.fx.flash(o, 4, [4, 2.4, 1.1], .3); this.fx.sparks(o, 90, {v: 19, d: f, l: 1.5}); this.fx.ring(h.pos, 7, .6); this.fx.ring(o, 3, .4, '#ffd9a0', v3.copy(o).add(f)); this.fx.mark(v1.copy(h.pos).addScaledVector(f, 1.6), 3); for (let i = 1; i < 9; i++) this.fx.puff(v1.copy(h.pos).addScaledVector(f, i * 1.8), 5, {v: 4, s: 1.8, a: .42, l: 1.5}); this.fx.embers(o, 40, {r: 1.4, h: 1.4});
    this.audio.play('blast'); this.shake = 1.5; this.kick = 1; this.grade.flash = 1; this.grade.ca = 1.6; this.stopT = .14; this.time(.9, .35); this.input.rumble(1, 600); this.hl.intensity = 60; const all = this.boss && this.boss.st !== 'dead' ? [...this.foes, this.boss] : this.foes;
    for (const e of all) { const dx = e.pos.x - h.pos.x, dz = e.pos.z - h.pos.z, d = Math.hypot(dx, dz), al = dx * f.x + dz * f.z, side = Math.abs(dx * f.z - dz * f.x); if ((al > -.5 && al < 17 && side < 1.6 + al * .22) || d < 3) this.strike(e, e === this.boss ? 120 : 160, {big: true, sun: true, push: 15, down: true, dir: v2.set(dx, 0, dz).normalize().clone(), stop: .1}); }
    this.story.onBlast?.(h.pos, f);
    // the price
    const i = this.mem.indexOf(true); if (i >= 0) { this.mem[i] = false; this.ui.lose(i); this.after(.35, () => this.audio.play('memory', {vol: .9})); this.costs(); this.story.onLose?.(i); } else { h.hp = Math.max(1, h.hp - 35); this.ui.hurt(); this.ui.note('No memories left. It took blood.'); }
  }
  costs() { const h = this.hero, m = this.has('name') ? 100 : 50; h.maxHp = m; h.hp = Math.min(h.hp, m); this.ui.mem(this.mem); }
  restore() { const i = this.mem.lastIndexOf(false); if (i < 0) { this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + 50); this.ui.note('A tape of your own voice. It steadies you.'); } else { this.mem[i] = true; this.costs(); this.ui.note(`Memory returned: ${MEM[i].name}`); } this.audio.play('pickup'); }
  aim(range, arc) { const h = this.hero, all = this.boss && this.boss.st !== 'dead' && this.boss.on ? [...this.foes, this.boss] : this.foes; if (this.lock && this.lock.st !== 'dead') { return this.lock; } let b = null, s = 1e9; const yaw = this.wish ?? h.yaw; for (const e of all) { if (e.st === 'dead') continue; const dx = e.pos.x - h.pos.x, dz = e.pos.z - h.pos.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dx, dz) - yaw)); if (d > range || a > arc) continue; const q = d + a * 2.2 + (e.st === 'sleep' ? 3 : 0); if (q < s) { s = q; b = e; } } return b; }
  attack(c) { const h = this.hero; h.st = 'attack'; h.struck = new Set(); h.wh = false; h.tg = this.aim(5.2, 2.2); if (h.tg) h.ayaw = Math.atan2(h.tg.pos.x - h.pos.x, h.tg.pos.z - h.pos.z); else h.ayaw = this.wish ?? h.yaw; h.stance = POSES.guard; h.fightT = 3.5; h.play(c, {end: () => { h.st = 'free'; h.chain = 0; h.spin = 0; }}); }
  player(dt) {
    const h = this.hero, I = this.input, w = this.world; I.poll(dt); let mx = I.mx, my = I.my; const on = this.mode === 'play' && h.st !== 'dead'; if (!on) { mx = my = 0; } const mag = Math.hypot(mx, my); this.wish = mag > .2 ? Math.atan2(mx, my) + this.cy : null; h.ifr = Math.max(0, h.ifr - dt); h.fightT = (h.fightT || 0) - dt;
    const near = this.foes.some(e => e.st !== 'sleep' && e.st !== 'dead' && e.pos.distanceToSquared(h.pos) < 60) || this.boss?.on; if (near) h.fightT = Math.max(h.fightT, .6); h.stance = h.fightT > 0 ? POSES.guard : null;
    const lit = this.lit = h.st !== 'dead' && this.mode !== 'menu' && w.lit(h.pos.x, h.pos.z); if (on && lit) { this.light = Math.min(100, this.light + dt * (h.speed < .3 ? 30 : 14)); if (this.has('song')) h.hp = Math.min(h.maxHp, h.hp + dt * 2.5); this.story.onLit?.(); }
    if (on) {
      const st = h.st, c = h.clip, can = st === 'free' || (st === 'attack' && c && h.t > (c.next || 99));
      if ((can || (st === 'attack' && c && h.t > c.hit[1])) && h.grounded && I.take('dodge')) { h.st = 'dodge'; h.perfect = false; h.yaw = this.wish ?? h.yaw + (near ? Math.PI : 0); h.ifr = .42; h.chain = 0; h.spin = 0; h.play('dodge', {end: () => { h.st = 'free'; h.flipA = 0; }}); this.audio.play('dodge'); this.fx.puff(h.pos, 4, {v: 1.6, s: .7, a: .3}); this.story.did?.('dodge'); }
      else if ((st === 'free' || can) && h.grounded && I.take('power')) this.power();
      else if (can && h.grounded && I.take('light')) { const four = this.has('beat'), n = st === 'attack' ? h.chain : 0, seq = four ? ['jab', 'cross', 'hook', 'spin'] : ['jab', 'cross', 'hook']; this.attack(seq[n % seq.length]); h.chain = (n + 1) % seq.length; if (!four && n === 2) this.story.noBeat?.(); this.story.did?.('light'); }
      else if (can && h.grounded && I.take('heavy')) { const up = st === 'attack' && h.chain === 2; this.attack(up ? 'launch' : 'heavy'); h.chain = 0; this.story.did?.(up ? 'launch' : 'heavy'); }
      else if (st === 'free' && h.grounded && I.take('jump')) { h.vy = 6.3; h.grounded = false; h.y += .02; this.audio.play('dodge', {vol: .6}); this.story.did?.('jump'); }
      if (I.take('lock')) { if (this.lock) this.lock = null; else { const sv = this.wish; this.wish = this.cy + Math.PI; this.lock = this.aim(18, 1.3) || this.aim(18, 3.2); this.wish = sv; } this.audio.play('ui'); this.story.did?.('lock'); }
    }
    if (this.lock && (this.lock.st === 'dead' || this.lock.gone || this.lock.pos.distanceTo(h.pos) > 24)) { this.lock = null; const s = this.wish; this.wish = h.yaw; if (on) this.lock = this.aim(9, 3.2); this.wish = s; }
    let sp = 0;
    if (h.st === 'free') { if (mag > .12 && on) { const run = I.run && !(h.fightT > 0 && near && mag < .5); sp = (run ? 6.4 : near ? 3.6 : 2.5) * Math.min(1, mag * 1.1); h.yaw = turn(h.yaw, this.wish, 11, dt); if (run) this.story.did?.('run'); } else if (near && !run0) { const t = this.lock || this.aim(7, 3.2); if (t) h.yaw = turn(h.yaw, Math.atan2(t.pos.x - h.pos.x, t.pos.z - h.pos.z), 7, dt); } }
    h.speed = damp(h.speed, h.st === 'free' ? sp : 0, sp > h.speed ? 9 : 12, dt); const f = h.forward(v1); if (h.st === 'free') h.pos.addScaledVector(f, h.speed * dt);
    if (h.st === 'attack' && h.clip) { const c = h.clip, A = ATK[h.cn], t = h.t; h.yaw = turn(h.yaw, h.ayaw, 24, dt); if (c.spin) { const k = clamp((t - c.spinT[0]) / (c.spinT[1] - c.spinT[0]), 0, 1); h.spin = k >= 1 ? 0 : -k * Math.PI * 2; } const d = h.tg ? h.tg.pos.distanceTo(h.pos) - (h.tg === this.boss ? 1.25 : .95) : 99; if (t < c.hit[1]) { const go = h.tg ? clamp(d * 9, -2, c.move / .12 + (d > 1 ? 5 : 0)) : c.move / c.hit[1]; h.pos.addScaledVector(f, go * dt); }
      if (t > c.hit[0] - .06 && !h.wh) { h.wh = true; this.audio.play(A.s === 'heavy' ? 'whoosh_h' : 'whoosh', {rate: A.s === 'heavy' ? 1 : 1.2}); }
      if (t > c.hit[0] && t < c.hit[1]) { if (A.s === 'heavy') { const hp = h.hand(h.cn === 'spin' ? 'R' : 'R', v3); this.fx.sparks(hp, 1, {v: 1.5, l: .6}); } const all = this.boss?.on ? [...this.foes, this.boss] : this.foes; for (const e of all) { if (h.struck.has(e) || e.st === 'dead') continue; const dx = e.pos.x - h.pos.x, dz = e.pos.z - h.pos.z, d = Math.hypot(dx, dz) - (e === this.boss ? .5 : 0); if (d < A.r && Math.abs(wrap(Math.atan2(dx, dz) - h.yaw)) < A.arc && Math.abs(e.y - h.y) < 1.6) { h.struck.add(e); const big = A.s === 'heavy'; if (this.strike(e, A.d * (1 + (this.light >= 100 ? .15 : 0)), {big, push: A.push, stop: A.stop, up: A.up, down: A.down, stun: A.stun})) this.audio.play(big ? ['heavy1', 'heavy2'] : ['hit1', 'hit2', 'hit3'], {vol: 1}); } } }
    }
    if (h.st === 'dodge' && h.clip) { const t = h.t, c = h.clip, k = clamp((t - c.flip[0]) / (c.flip[1] - c.flip[0]), 0, 1); h.flipA = k >= 1 ? 0 : k * Math.PI * 2; h.pos.addScaledVector(f, 8.6 * Math.max(0, 1 - t / .56) * dt * 1.35); }
    if (h.st === 'power' && h.clip) { const t = h.t; h.ifr = .5; if (t < 1.08) { h.charge = clamp(t / 1, 0, 1); if (Math.random() < dt * 40) this.fx.suck(h.hand('R', v3), 3); this.shake = Math.max(this.shake, h.charge * .18); this.grade.dark = damp(this.grade.dark, .55, 5, dt); if (!this.world.solids.length) return; } else { if (!h.struck) { h.struck = true; h.charge = 0; this.grade.dark = 0; this.blast(); } if (t < 1.3) h.pos.addScaledVector(f, 9 * dt); } } else { h.charge = 0; this.grade.dark = damp(this.grade.dark, 0, 6, dt); }
    h.pos.addScaledVector(h.vel, dt); h.vel.multiplyScalar(Math.exp(-dt * 6));
    // ground, walls, limits
    for (const e of this.foes) if (e.st !== 'dead' && e.y < 1) this.apart(h, e, .78); if (this.boss && this.boss.st !== 'dead' && this.boss.obj.visible) this.apart(h, this.boss, 1.05); const fl = w.block(h.pos, h.rad, h.y); if (this.fence) h.pos.z = clamp(h.pos.z, this.fence[0], this.fence[1]);
    h.vy -= 17 * dt; h.y += h.vy * dt; if (h.y <= fl) { if (!h.grounded && h.vy < -3) { this.audio.play('land', {vol: .7}); this.fx.puff(h.pos, 5, {v: 1.8, s: .7, a: .35}); } h.y = fl; h.vy = 0; h.grounded = true; } else if (h.y > fl + .05) h.grounded = false;
    this.feet(h, .55); const tg = this.lock || (near ? this.aim(8, 1.6) : null); h.rig.gaze = tg ? tg.bone('head', this.gz ||= V()) : null; if (h.st !== 'dead') { h.rig.want = h.st === 'attack' || h.st === 'power' ? {browDown: .9, sneer: .5, press: .4} : h.st === 'hit' || h.st === 'down' ? {browDown: .6, jawOpen: .35, stretch: .6, squint: .8} : near ? {browDown: .55, press: .25} : {browDown: .15}; }
    h.heat = 0; h.animate(dt); const gl = .6 + this.light / 100 * 2.6 + (h.charge || 0) * 8 + (lit ? .6 : 0) + (this.light >= 100 ? Math.sin(this.T * 6) * .8 : 0); h.mat.glow.emissiveIntensity = damp(h.mat.glow.emissiveIntensity, gl, 8, dt);
    const c = h.charge || (this.light >= 100 && this.mode === 'play' ? .12 : 0); h.hand('R', v1); v1.addScaledVector(f, .06); this.orb.visible = c > .01; this.orb.position.copy(v1); this.orb.scale.setScalar(.2 + c * 1.5 + Math.random() * .05 * c); this.hl.position.copy(v1); this.hl.intensity = damp(this.hl.intensity, c * 16, 7, dt);
  }
  apart(h, e, r) { const x = h.pos.x - e.pos.x, z = h.pos.z - e.pos.z, d = Math.hypot(x, z); if (d < r && d > 1e-4 && h.st !== 'dodge') { h.pos.x += x / d * (r - d); h.pos.z += z / d * (r - d); } }
  // ---------- camera
  follow(dt) {
    const h = this.hero, c = this.camera, [lx, ly] = this.input.look(); this.cy = wrap(this.cy - lx); this.pit = clamp(this.pit + ly * (this.settings.invert ? -1 : 1), -.35, .95); if (lx || ly) this.man = 1.6; else this.man = (this.man || 0) - dt;
    const t = this.lock; if (t) { const a = Math.atan2(h.pos.x - t.pos.x, h.pos.z - t.pos.z), d = t.pos.distanceTo(h.pos); this.cy = turn(this.cy, a + clamp(.35 - d * .02, .1, .35), 5, dt); this.pit = damp(this.pit, t === this.boss ? .06 : .17, 3, dt); } else if (this.man < 0 && h.speed > 1 && this.input.kind !== 'keys') this.cy = turn(this.cy, h.yaw + Math.PI, 1.1 * Math.min(1, Math.abs(Math.sin(wrap(h.yaw + Math.PI - this.cy))) + .1), dt);
    const por = c.aspect < .8, boss = this.boss?.on, dist = (boss ? 5.2 : this.foes.some(e => e.st === 'chase' || e.st === 'attack') ? (this.foes.length > 2 ? 5.5 : 4.8) : 3.7) + (por ? 1.5 : 0) + (h.charge || 0) * -.9 + h.speed * .09; this.cd = damp(this.cd, dist, 3, dt); const cp = Math.cos(this.pit), d = v2.set(Math.sin(this.cy) * cp, Math.sin(this.pit), Math.cos(this.cy) * cp), sh = v3.set(Math.cos(this.cy), 0, -Math.sin(this.cy)).multiplyScalar(por ? 0 : .42);
    const look = v1.set(h.pos.x, h.y * .6 + 1.5, h.pos.z).add(sh); this.cam.t.lerp(look, 1 - Math.exp(-dt * 13)); const hit = this.world.ray(this.cam.t, d, this.cd); this.cr = hit < this.cd ? Math.min(this.cr ?? hit, hit - .25) : damp(this.cr ?? this.cd, this.cd, 5, dt); this.cam.p.copy(this.cam.t).addScaledVector(d, Math.max(.8, Math.min(this.cr, this.cd))); this.cam.p.y = Math.max(.25, this.cam.p.y); c.position.copy(this.cam.p); c.lookAt(this.cam.t); this.fov(56 + (por ? 12 : 0) + Math.max(0, h.speed - 4) * 1.6 + this.kick * 16 - (h.charge || 0) * 9, dt); this.shaky(dt);
  }
  fov(f, dt) { const c = this.camera; const n = damp(c.fov, f, 8, dt); if (Math.abs(n - c.fov) > .01) { c.fov = n; c.updateProjectionMatrix(); } this.kick = damp(this.kick, 0, 5, dt); }
  shaky(dt) { const s = this.shake * this.shake * (this.settings.shake ? 1 : .15), c = this.camera, t = this.T * 31; c.position.x += Math.sin(t * 1.1) * s * .1; c.position.y += Math.sin(t * 1.7 + 1) * s * .1; c.rotation.z += Math.sin(t * 1.3 + 2) * s * .022; this.shake = Math.max(0, this.shake - dt * 1.9); }
  // ---------- frame
  step(raw) {
    raw = Math.min(raw, .05); let k = 1; if (this.stopT > 0) { this.stopT -= raw; k = .04; } else if (this.slowT > 0) { this.slowT -= raw; k = this.slow; } const dt = raw * k; this.T += raw; this.scale = k; if (this.timers.length) { const due = this.timers.filter(q => (q.t -= raw) <= 0); if (due.length) { this.timers = this.timers.filter(q => q.t > 0); due.forEach(q => q.f()); } }
    this.comboT -= dt; if (this.comboT < 0) this.combo = 0; this.grade.ca = damp(this.grade.ca, 0, 6, raw); this.grade.flash = damp(this.grade.flash, 0, 7, raw); const sat = .55 + .09 * this.mem.filter(Boolean).length; this.grade.sat = damp(this.grade.sat, this.mode === 'menu' ? 1 : sat, 2, raw);
    if (this.mode !== 'menu') this.player(dt); for (const e of this.foes) this.foe(e, dt); if (this.foes.some(e => e.gone)) { for (const e of this.foes) if (e.gone) e.dispose(); this.foes = this.foes.filter(e => !e.gone); }
    this.story.step(dt, raw); if (this.mode === 'play' || this.mode === 'free') this.follow(raw);
    for (const s of this.shards) if (!s.gone) { s.o.rotation.y += dt * 1.6; s.o.position.y = .95 + Math.sin(this.T * 2) * .07; if (Math.random() < dt * 6) this.fx.embers(s.o.position, 1, {r: .2, h: .3, c: [.8, 2, 2.6]}); if (this.mode === 'play' && this.hero.pos.distanceTo(s.p) < 1.3) { s.gone = true; s.o.visible = false; this.fx.flash(s.o.position, 1.2, [.8, 2, 2.6]); this.restore(); } }
    this.physics(dt); this.fx.step(dt, this.camera.position); const c = this.camera; this.audio.ear = {x: c.position.x, z: c.position.z, yaw: Math.atan2(-c.matrixWorld.elements[8], -c.matrixWorld.elements[10]) + Math.PI}; this.sunFollow(); this.ui.hud(this, raw);
  }
  sunFollow() { const s = this.sun, f = this.focus || this.hero.pos, g = s.userData.tx; const x = Math.round(f.x / g) * g, z = Math.round((f.z - 3) / g) * g; s.target.position.set(x, 0, z); s.position.set(x, 0, z).addScaledVector(SUN, 95); s.target.updateMatrixWorld(); }
  physics(dt) { for (const c of this.world.chunks) if (c.on) { c.v.y -= 15 * dt; c.o.position.addScaledVector(c.v, dt); c.o.rotation.x += c.w.x * dt; c.o.rotation.y += c.w.y * dt; c.o.rotation.z += c.w.z * dt; if (c.o.position.y < .35) { c.o.position.y = .35; if (Math.abs(c.v.y) > 3) { this.fx.puff(c.o.position, 3, {v: 2.6, s: 1.6, a: .4}); this.audio.play('rubble', {at: c.o.position, vol: .7}); this.shake = Math.max(this.shake, .25); } c.v.y *= -.22; c.v.x *= .5; c.v.z *= .5; c.w.multiplyScalar(.35); if (c.v.length() < .6) { c.on = false; } } } }
}
const run0 = false;
