// The script of Chapter 1: what happens, where, and every camera move.
import * as THREE from 'three';
import {POSES, CLIPS} from './poses.js';
import {P, N} from './rig.js';
import {Boss} from './boss.js';
import {LINES, CAST} from './script-data.js';
import {clamp} from './actor.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + (b - a) * Math.random();
const io = t => t * t * (3 - 2 * t);
export function chapter1(G) {
  const h = G.hero, flags = {}, did = {}; let cut = null, shot = null, boss = null, stage = 0, tip = null, tape = null;
  // ---------- cutscene tools. Skipping makes every wait resolve at once.
  // Loading a checkpoint abandons the scene: its promises never resolve, so nothing of it runs later.
  const never = () => new Promise(() => {});
  const wait = s => !cut ? never() : cut.skip ? Promise.resolve() : new Promise(k => { cut.waits.push({t: s, k}); });
  const abandon = () => { if (!cut) return; cut.dead = true; cut = null; shot = null; G.audio.hush(); G.ui.sub(); G.ui.title(); G.ui.null(false); G.ui.bars(false); tape?.removeFromParent(); tape = null; G.focus = null; };
  const say = async (id, after = .25) => { if (!cut) return never(); if (cut.skip) return; const c = cut, [who, t] = LINES[id]; G.ui.sub(CAST[who].name, t); await G.audio.say(id); if (c.dead) return never(); G.ui.sub(); await wait(after); };
  const bark = id => { if (flags['b' + id] || cut) return; flags['b' + id] = 1; const [who, t] = LINES[id]; G.ui.sub(CAST[who].name, t); G.audio.say(id).then(() => { if (!cut) G.ui.sub(); }); };
  // camera move: from/to positions and targets; `on` may be a function for moving subjects
  const cam = (a, b, ta, tb, sec, fov = 32, e = io) => { shot = {a, b: b || a, ta, tb: tb || ta, sec, fov, t: 0, e}; for (const s of [h, boss?.a]) if (s && !shot.tr) { const p = s.bone('head'); if (p.distanceTo(a) < 2.3 && p.distanceTo(ta) < .4) { shot.tr = s; shot.p0 = p; shot.d = V(); } } if (cut && !cut.skip) { G.camera.fov = fov; G.camera.updateProjectionMatrix(); } };
  const bone = (n, x = 0, y = 0, z = 0, a = h) => a.bone(n).add(V(x, y, z));
  async function scene(fn, done) { cut = {waits: [], skip: false}; G.mode = 'cut'; G.input.clear(); G.lock = null; G.ui.bars(true); h.speed = 0; h.over = null; const c = cut; await fn(); if (c.dead) return; cut = null; shot = null; G.audio.hush(); G.ui.sub(); G.ui.title(); G.ui.bars(false); G.focus = null; G.grade.dark = 0; done && done(); }
  const skip = () => { if (!cut || cut.skip) return; cut.skip = true; G.audio.hush(); G.audio.silence(false); for (const w of cut.waits) w.k(); cut.waits = []; };
  const expr = (a, w) => { a.rig.want = w; };
  // ---------- props
  const mkTape = () => { const g = new THREE.Group(), m = (w, y, d, c, x, yy, z, e) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, y, d), new THREE.MeshStandardMaterial({color: c, roughness: .45, metalness: .4, emissive: e || '#000', emissiveIntensity: 3})); o.position.set(x, yy, z); g.add(o); }; m(.062, .1, .02, '#2a2d30', 0, 0, 0); m(.048, .034, .004, '#8d9a9c', 0, .022, .011); m(.05, .014, .006, '#b9a98c', 0, -.02, .011); m(.05, .01, .006, '#5a2018', 0, -.036, .011); m(.007, .007, .006, '#ff3018', .022, .044, .011, '#ff2010'); const r = new THREE.Mesh(new THREE.TorusGeometry(.0085, .0025, 6, 14), new THREE.MeshStandardMaterial({color: '#ddd', metalness: .8, roughness: .3})); for (const s of [-1, 1]) { const q = r.clone(); q.position.set(s * .012, .022, .014); g.add(q); } return g; };
  const shard = (x, z) => { const o = mkTape(); o.scale.setScalar(2.6); o.position.set(x, .95, z); const gl = new THREE.Sprite(new THREE.SpriteMaterial({map: G.orb.material.map, color: new THREE.Color(.35, 1.1, 1.5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false})); gl.scale.setScalar(.55); o.add(gl); G.scene.add(o); G.shards.push({o, p: V(x, 0, z), gone: false}); };
  shard(9.6, -47); shard(9.4, -113);
  // ---------- objective and tips
  const goal = (t, p) => { G.goal = p; G.ui.goal(t); };
  const teach = (act, text, ok, min = .6) => { tip = {act, ok, min, t: 0}; G.ui.tip(act ? G.input.label(act) : '', text); };
  const S = {get cut() { return cut; }, skip, bossHit: (e, d, o) => boss.hit(d, o), get boss() { return boss; }, did: k => { did[k] = (did[k] || 0) + 1; }};
  S.onLit = () => { if (stage >= 2 && stage < 6) bark('sh_202'); }; S.low = () => bark('sh_206'); S.noBeat = () => bark('sh_208'); S.onLose = i => G.after(2.6, () => { if (G.mode === 'play') { if (i === 0) bark('sh_204'); if (i === 1) bark('sh_207'); } });
  const mood = () => { if (G.mode !== 'play' || boss?.a.on) return; const n = G.foes.filter(f => f.st !== 'sleep' && f.st !== 'dead').length; G.audio.mood(h.st === 'dead' ? 'none' : n > 2 ? 'hot' : n ? 'fight' : stage >= 2 ? 'tense' : 'calm', n ? .8 : 3); };
  // ---------- checkpoints
  const CP = [[0, 3], [1, -30.5], [0, -78], [0, -126.5]];
  G.save = () => { try { localStorage.setItem('zeroline.save', JSON.stringify({cp: G.cp, mem: G.mem, shards: G.shards.map(s => s.gone), stats: G.stats})); } catch {} };
  const check = n => { if (G.cp >= n) return; G.cp = n; G.cpMem = [...G.mem]; G.save(); G.ui.note('Checkpoint'); h.hp = Math.min(h.maxHp, h.hp + 30); };
  S.load = n => { // rebuild the street at a checkpoint
    G.timers = [];    abandon(); G.foes.forEach(e => e.dispose()); G.foes = []; if (boss) { boss.a.dispose(); boss = null; G.boss = null; } G.bl.intensity = 0; G.fence = null; G.cp = n; G.cpMem = [...G.mem]; for (const k in flags) delete flags[k]; tip = null; G.ui.tip(); stage = n === 0 ? 0 : n + 2; G.light = n ? 40 : 0;
    Object.assign(h, {st: 'free', hold: false, over: null, stance: null, flipA: 0, spin: 0, y: 0, vy: 0, chain: 0, ifr: 0, speed: 0, grounded: true, charge: 0}); h.stop(); h.rig.lid = 0; h.pos.set(CP[n][0], 0, CP[n][1]); h.vel.set(0, 0, 0); h.yaw = Math.PI; h.snap = true; G.costs(); h.hp = h.maxHp; G.cy = 0; G.cr = null; G.cam.t.set(h.pos.x, 1.5, h.pos.z); G.mode = 'play'; G.audio.muffle(false); G.audio.silence(false); G.grade.dark = 0; G.slowT = G.stopT = 0;
    const w = G.world, gone = n >= 2; w.bus.visible = !gone; w.busWall.off = gone; w.bus.userData.side.visible = true; w.bus.position.set(.4, 0, -36); w.bus.rotation.set(0, Math.PI / 2 - .12, 0); for (const c of w.chunks) { c.on = false; c.o.position.copy(c.home); c.o.rotation.set(0, 0, 0); if (gone) c.o.visible = Math.hypot(c.home.y - 6, c.home.z + 48) > 6; else c.o.visible = true; }
    if (stage === 3) { goal('Break through the bus', V(0, 1, -36)); G.light = 70; } if (stage === 4) { goal('Keep walking toward the sun', V(0, 1, -124)); } if (stage === 5) { goal('Enter the plaza', V(0, 1, -134)); } mood();
  };
  S.start = () => { tape?.removeFromParent(); G.cp = -1; G.cpMem = [...G.mem]; G.stats.t0 = G.T; S.load(0); opening(); };
  // ================= SCENE 1: he wakes
  async function opening() {
    h.pos.set(0, 0, 3); h.yaw = Math.PI - .5; h.base = POSES.idle; h.hold = true; h.play('wake'); h.t = 0; h.rate = 0; h.rig.lid = 1; h.snap = true; expr(h, {}); tape = mkTape(); tape.scale.setScalar(1.25); tape.position.set(.78, .05, 2.3); tape.rotation.set(-.5, .35, 0); G.scene.add(tape); G.bl.position.set(3, 3.2, -1); G.bl.intensity = 16; G.audio.mood('calm', 4);
    await scene(async () => {
      cam(V(-3.4, 11, 14), V(-1.6, 3.2, 9), V(1.5, 9, -60), V(.4, 1.2, 0), 7.5, 42); G.ui.title('ZERO LINE CITY', '05:47 in the morning. For the nineteenth day.'); await wait(5.2); G.ui.title(); await wait(1.6);
      const hd = bone('head'); cam(hd.clone().add(V(.5, .62, -.1)), hd.clone().add(V(.36, .5, -.1)), hd.clone().add(V(0, .05, 0)), null, 7, 30); G.shake = .3; await wait(1.4); h.rig.lid = .55; await wait(.35); h.rig.lid = 1; await wait(.3); h.rig.lid = .1; expr(h, {browDown: .5, squint: .8}); await wait(.7); h.rig.lid = 0; await say('sh_101');
      h.rate = 1; h.hold = true; cam(V(2.5, .75, .2), V(2.1, .95, .1), V(0, .55, 3), V(0, .8, 3.1), 5, 34); expr(h, {browDown: .4, squint: .4}); await wait(2); G.audio.play('click'); await wait(.5);
      cam(V(1.0, .2, 2.95), V(.94, .17, 2.8), V(.66, .04, 2.1), V(.64, .06, 2.1), 6, 30); await say('rec_101', .1);
      const fc = (x, y, z, dx = 0) => { const p = bone('head'), f = h.forward(V()), r = V(f.z, 0, -f.x); return p.clone().addScaledVector(f, z).addScaledVector(r, x).add(V(0, y, 0)); }; const at = () => bone('head', 0, .035, 0);
      cam(fc(.3, .05, .82), fc(.22, .05, .74), at(), null, 5, 30); h.over = P({head: [16, -14, 0]}, CLIPS.wake.keys[3][1]); expr(h, {browUp: .7, sad: .2}); await say('sh_102', .5); h.over = null;
      cam(V(1.4, 1.5, 8.2), V(.8, 1.9, 7), V(-.2, 1.2, -2), V(0, 2.4, -20), 11, 36); await say('rec_102', .2);
      h.over = P({hr: [-.1, -.1, .5], er: [.6, -1, 0], grip: [.2, .15], wr: [-40, 20], head: [20, -6, 0]}, CLIPS.wake.keys[3][1]); cam(fc(-.5, -.1, .95), fc(-.42, -.06, .8), at().add(V(0, -.1, 0)), null, 6, 32); G.hl.userData.k = 1; expr(h, {browDown: .5, browUp: .3}); flags.palm = true; await wait(.9); await say('sh_103', .15); await say('rec_103', .3); flags.palm = false; h.over = null;
      h.play('stand'); h.hold = true; cam(V(-2.6, .5, .1), V(-2.2, 1.2, -.6), V(0, .8, 3), V(0, 1.5, 3), 8, 38); expr(h, {browDown: .5, press: .3}); await say('rec_104', .2); h.hold = false; h.base = POSES.idle; h.yaw = Math.PI; await wait(.25);
      cam(fc(.34, .02, .86), fc(.24, .03, .72), at(), null, 6, 29); expr(h, {browDown: .25, sad: .25}); await say('sh_104', .5);
      cam(V(.9, 1.7, 6.6), V(.6, 1.9, 7), V(0, 1.6, -4), V(0, 2, -14), 3, 44); await wait(1.5);
    }, () => { tape?.removeFromParent(); tape = null; flags.palm = false; h.over = null; h.hold = false; h.stop(); h.rig.lid = 0; h.base = POSES.idle; h.pos.set(0, 0, 3); h.yaw = Math.PI; h.snap = true; G.cam.t.set(0, 1.5, 3); G.cr = null; G.mode = 'play'; G.cp = 0; G.save(); G.bl.intensity = 0; stage = 1; goal('Walk toward the sun', V(0, 1, -24)); teach('move', 'Move', () => h.pos.distanceTo(V(0, 0, 3)) > 2.2); });
  }
  // ================= SCENE 2: the man with the lamps
  async function intro() {
    G.foes.forEach(e => e.dispose()); G.foes = []; const b = boss.a; b.pos.set(0, 0, -145.5); b.yaw = Math.PI; b.stance = POSES.lKneel; b.snap = true; boss.noGaze = true; boss.lamps(.7); h.pos.set(0, 0, -133); h.yaw = Math.PI; G.audio.mood('sad', 1.5); h.stance = null; h.stop(); h.st = 'free'; h.snap = true; G.fence = [-169, -129.6];
    await scene(async () => {
      G.focus = V(0, 0, -141); cam(V(5.5, 1, -140.5), V(4.2, 1.6, -139.6), V(0, 1.6, -145.8), null, 7, 34); expr(b, {sad: .6, browUp: .5}); await wait(1); await say('lam_301', .3);
      cam(V(-1.4, 1.75, -131.2), V(-1.2, 1.9, -131.8), V(.4, 1.5, -145), null, 4, 32); b.stance = null; G.audio.play('clang', {vol: .5}); await wait(1.9); flags.turn = true; boss.noGaze = false; G.audio.play('step1', {rate: .5}); await wait(1.3);
      const bf = (x, y, z) => { const p = b.bone('head'), f = b.forward(V()), r = V(f.z, 0, -f.x); return p.addScaledVector(f, z).addScaledVector(r, x).add(V(0, y, 0)); }, bh = () => b.bone('head').add(V(0, .05, 0)); boss.lamps(.55); b.over = null;
      cam(bf(.5, -.15, 2), bf(.36, -.08, 1.7), bh(), null, 6, 29); expr(b, {browUp: .8, sad: .5}); await say('lam_302', .25);
      const hf = (x, y, z) => { const p = h.bone('head'), f = h.forward(V()), r = V(f.z, 0, -f.x); return p.addScaledVector(f, z).addScaledVector(r, x).add(V(0, y, 0)); }; cam(hf(-.34, 0, .95), hf(-.28, .01, .86), h.bone('head').add(V(0, .03, 0)), null, 4, 29); expr(h, {browDown: .45, press: .2}); await say('sh_301', .3);
      cam(bf(-.42, -.2, 1.6), bf(-.3, -.14, 1.35), bh(), null, 4, 28); expr(b, {browDown: .8, sad: .8, sneer: .3}); await say('lam_303', .3);
      cam(V(2.6, .5, -139.4), V(3.2, .7, -138.6), V(0, 2, -145.5), V(0, 2.3, -145.5), 3, 46); b.play('lRoar'); boss.lamps(1.5); G.audio.mood('boss', .4); await wait(.85); G.audio.play('roar'); G.shake = 1.2; G.fx.ring(b.pos, 8, .7); G.fx.embers(b.pos, 50, {r: 2, h: 3}); await wait(1.5);
    }, () => { flags.turn = false; b.stance = null; b.over = null; b.stop(); b.yaw = 0; boss.noGaze = false; boss.lamps(1); h.yaw = Math.PI; G.cy = 0; G.cam.t.set(0, 1.5, -133); G.cr = null; G.mode = 'play'; stage = 7; G.boss = b; boss.start(); G.lock = b; G.audio.mood('boss', .5); G.ui.boss('THE LAMPLIGHTER', boss); goal('Put out his light', null); teach('dodge', 'Dodge his sweeps. Jump the shockwaves.', () => false); tip.max = 7; });
  }
  // ================= SCENE 3: morning, and then nothing
  S.bossDown = () => { G.ui.boss(); G.lock = null; G.ui.tip(); G.foes.forEach(e => { if (e.st !== 'dead') G.strike(e, 999, {}); }); G.after(1.7, outro); };
  async function outro() {
    if (!boss) return; const b = boss.a; G.audio.mood('sad', 1.2); G.goal = null; G.ui.goal('');
    await scene(async () => {
      b.hold = true; b.play('lDie'); b.t = .7; h.stop(); h.st = 'free'; h.stance = null; b.pos.set(0, 0, -141); b.yaw = .35; b.snap = true; const f = b.forward(V()); h.pos.copy(b.pos).addScaledVector(f, 2.3); h.yaw = b.yaw + Math.PI; h.snap = true; h.y = 0; G.focus = b.pos.clone(); G.grade.dark = 0; const sd = V(f.z, 0, -f.x), mid = b.pos.clone().addScaledVector(f, 1.1);
      cam(mid.clone().addScaledVector(sd, 5.4).setY(1.1), mid.clone().addScaledVector(sd, 4.5).setY(1.3), mid.clone().setY(1.2), null, 6, 36); expr(b, {sad: .9, browUp: .9}); boss.lamps(.5); await wait(2.6); h.over = P({}, POSES.kneel); await wait(.8);
      const bf = (x, y, z) => b.bone('head').addScaledVector(f, z).addScaledVector(sd, x).add(V(0, y, 0)); cam(bf(.5, -.5, 1.3), bf(.4, -.46, 1.15), b.bone('head').add(V(0, .03, 0)), null, 5, 29); await say('lam_306', .5);
      const hf = (x, y, z) => h.bone('head').addScaledVector(f, -z).addScaledVector(sd, x).add(V(0, y, 0)); cam(hf(.36, .02, .92), hf(.28, .02, .84), h.bone('head').add(V(0, .03, 0)), null, 5, 28); expr(h, {sad: .55, browUp: .6}); await wait(.4); await say('sh_302', .5);
      cam(bf(-.36, -.52, 1.25), bf(-.26, -.48, 1.05), b.bone('head').add(V(0, .05, 0)), null, 8, 29); expr(b, {smile: .5, browUp: .5}); await say('lam_307', .3); flags.out = true; await wait(2); b.rig.lid = 1; expr(b, {}); G.audio.mood('none', .6); await wait(1.4);
      // Null: every sound in the city stops
      G.audio.silence(true); flags.still = true; h.over = null; cam(mid.clone().addScaledVector(sd, -3.2).setY(1.6), mid.clone().addScaledVector(sd, -2.7).setY(1.6), h.pos.clone().setY(1.5), null, 14, 34, t => t); await wait(1.9); G.ui.null(true); await say('nul_401', .9); h.over = POSES.clutch; expr(h, {browDown: .9, squint: 1, stretch: .6, jawOpen: .25}); cam(hf(.34, -.3, .85), hf(.24, -.26, .66), h.bone('head').add(V(0, .02, 0)), null, 9, 28, t => t); G.shake = .7; await say('nul_402', .8); G.ui.null(false); G.audio.silence(false, .5); flags.still = false; G.audio.play('wave'); expr(h, {browUp: .8, jawOpen: .1}); h.over = null; await wait(.9); await say('sh_303', .6);
      cam(h.pos.clone().add(V(-.8, 1.9, 3.4)), h.pos.clone().add(V(-1.4, 4.5, 8)), h.pos.clone().add(V(0, 1.6, -4)), h.pos.clone().add(V(2, 7, -30)), 6, 40); h.yaw = Math.PI; G.audio.mood('calm', 2); await wait(3.4);
    }, () => { flags.out = true; G.ui.null(false); G.mode = 'end'; h.over = null; try { localStorage.setItem('zeroline.ch1', JSON.stringify({done: true, mem: G.mem})); localStorage.removeItem('zeroline.save'); } catch {} G.ui.end(G); });
  }
  // ================= the punch that opens the street
  S.onBlast = (p, f) => { const w = G.world; if (!w.busWall.off && p.z < -19 && p.z > -37 && f.z < -.35) { w.busWall.off = true; flags.bus = {v: V(-3.2, 9.5, -19), w: V(2.6, .5, 1.7), n: 0}; G.time(2.1, .28); G.audio.play('glass'); G.audio.play('clang', {rate: .6}); G.shake = 2; w.bus.userData.side.visible = false; for (let i = 0; i < 16; i++) G.fx.sparks(V(rnd(-4, 4), rnd(.4, 2.6), -35), 6, {v: 14, d: V(0, .3, -1)}); G.fx.puff(V(0, .4, -35), 26, {v: 6, s: 2.4, r: 4, l: 1.8}); goal('Go through', V(0, 1, -52)); stage = Math.max(stage, 4); } };
  const busFly = dt => { const q = flags.bus, b = G.world.bus; if (!q || q.done) return; q.v.y -= 13 * dt; b.position.addScaledVector(q.v, dt); b.rotation.x += q.w.x * dt; b.rotation.y += q.w.y * dt; b.rotation.z += q.w.z * dt; if (Math.random() < dt * 40) G.fx.puff(b.position, 2, {v: 1, s: 1.6, a: .35});
    if (!q.hit && b.position.z < -45) { q.hit = true; G.audio.play('collapse'); G.shake = 1.8; G.time(1.3, .4); for (const c of G.world.chunks) { const dz = c.home.z + 48.5, dy = c.home.y - 6, d = Math.hypot(dz, dy); if (d < 7.5) { c.on = true; c.v.set(rnd(1.5, 7) * (1 - d / 11), rnd(0, 4), rnd(-4, 1)); c.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)); } } for (let i = 0; i < 9; i++) G.fx.puff(V(-7.5, rnd(1, 11), rnd(-54, -43)), 7, {v: 5, s: 3.4, l: 2.2, a: .55}); G.fx.sparks(V(-8, 5, -48), 60, {v: 12}); q.v.set(1.5, 1, -6); q.w.multiplyScalar(.5); }
    if (b.position.y < 1 && q.v.y < 0) { q.n++; b.position.y = 1; q.v.y *= -.2; q.v.x *= .4; q.v.z *= .45; q.w.multiplyScalar(.3); G.audio.play('slam', {at: b.position}); G.fx.puff(b.position, 16, {v: 5, s: 2.2}); if (q.n > 2) { q.done = true; const r = new THREE.Vector3(-6.4, 1.25, b.position.z); b.position.copy(r); b.rotation.set(0, .08, Math.PI / 2); G.world.solid(-8.5, -4.9, r.z - 5.4, r.z + 5.4, 2.6); } } };
  // ---------- every frame
  const camStep = (raw) => { const c = G.camera; if (!shot) return; shot.t += raw; const k = shot.e(clamp(shot.t / shot.sec, 0, 1)), t = G.T; if (shot.tr) shot.d.lerp(shot.tr.bone('head').sub(shot.p0), 1 - Math.exp(-raw * 9)); c.position.lerpVectors(shot.a, shot.b, k); if (shot.d) c.position.add(shot.d); c.position.add(V(Math.sin(t * .9) * .006, Math.sin(t * 1.3) * .005, 0)); c.rotation.set(0, 0, 0); c.lookAt(V().lerpVectors(shot.ta, shot.tb, k).add(shot.d || V())); const por = c.aspect < 1 ? 1.45 : 1; if (Math.abs(c.fov - shot.fov * por) > .01) { c.fov = shot.fov * por; c.updateProjectionMatrix(); } G.shaky(raw); };
  S.step = (dt, raw) => {
    if (cut) { const w = cut.waits; for (const q of [...w]) { q.t -= raw; if (q.t <= 0) { w.splice(w.indexOf(q), 1); q.k(); } } camStep(raw); }
    if (boss) { boss.step(dt); if (flags.turn) { const b = boss.a; b.yaw += Math.atan2(Math.sin(-b.yaw), Math.cos(-b.yaw)) * (1 - Math.exp(-raw * 2.4)); } if (flags.out) boss.lamps(Math.max(0, boss.lampK - raw * .5)); }
    if (flags.still) { G.grade.sat = Math.max(.12, G.grade.sat - raw * 2); G.grade.dark = Math.min(.75, G.grade.dark + raw); } else if (cut) G.grade.dark = Math.max(0, G.grade.dark - raw);
    if (flags.palm) { h.hand('R', G.orb.position); G.orb.position.y += .07; G.orb.visible = true; G.orb.scale.setScalar(.22 + Math.sin(G.T * 5) * .02); G.hl.position.copy(G.orb.position); G.hl.intensity = .55 + Math.sin(G.T * 5) * .08; }
    busFly(dt); if (G.mode !== 'play') return; mood.t = (mood.t || 0) - raw; if (mood.t < 0) { mood.t = .5; mood(); } const z = h.pos.z;
    if (tip) { tip.t += raw; if (tip.t > tip.min && (tip.ok() || tip.t > (tip.max || 40))) { G.ui.tip(null, null, true); const n = tip.next; tip = null; n && n(); } }
    if (stage === 1) { if (!tip && !flags.t1) { flags.t1 = 1; teach('look', 'Look around', () => tip.t > 2.4); } else if (!tip && !flags.t2) { flags.t2 = 1; teach('run', 'Run', () => did.run > 20); } if (z < -5 && !flags.t3) { flags.t3 = 1; teach('jump', 'Jump the gantry', () => did.jump && h.pos.z < -10); } if (z < -10.3) { stage = 2; G.spawn(-2.2, -19, {asleep: true, wakeR: 7.5}); flags.w1 = 1; goal('Stand in the light', V(0, 1, -17)); } }
    if (stage === 2) { const act = G.foes.find(e => e.st !== 'sleep' && e.st !== 'dead'); if (act && !flags.f1) { flags.f1 = 1; G.lock = act; goal('Survive', null); teach('light', 'Strike. Four in a row ends with a kick.', () => did.light > 3); tip.next = () => teach('heavy', 'Heavy blow. After two strikes it launches them.', () => did.heavy > 0 || did.launch > 0); }
      if (G.stats.kills > 0 && !flags.f2) { flags.f2 = 1; bark('sh_201'); G.after(2.8, () => { if (G.mode !== 'play' || stage !== 2) return; G.spawn(3, -28); G.spawn(-3.4, -29); teach('dodge', 'Roll through an attack at the last moment', () => did.dodge > 0); }); } if (flags.f2 && !G.foes.length && G.stats.kills >= 3) { stage = 3; check(1); goal('Break through the bus', V(0, 1, -36)); } }
    if (stage === 3) { if (G.light < 100) { if (!flags.l1) { flags.l1 = 1; if (G.cp === 1) teach(null, 'Stand still in the sunlight. Shahar stores it.', () => G.light >= 100); tip.max = 90; } } else if (!flags.l2) { flags.l2 = 1; bark('sh_203'); G.ui.tip(null, null); tip = null; teach('power', 'Solar Punch. Face the bus and let go.', () => G.stats.punches > 0 && G.world.busWall.off); tip.max = 120; } }
    if (stage === 4) { if (z < -47 && !flags.a1) { flags.a1 = 1; G.fence = [-79, -40]; goal('Clear the street', null); for (const [x, q] of [[-3, -60], [3.4, -62], [0, -66], [-5, -68]]) G.spawn(x, q); teach('lock', 'Lock on to one of them', () => did.lock > 0); tip.max = 9; } if (flags.a1 && !flags.a2 && G.foes.filter(e => e.st !== 'dead').length <= 1) { flags.a2 = 1; for (const [x, q] of [[-5, -74], [5, -75], [0, -77], [6.5, -58], [-6.5, -56]].slice(0, G.settings.diff === 'story' ? 3 : 5)) G.spawn(x, q); } if (flags.a2 && !G.foes.length) { G.fence = null; stage = 5; check(2); bark('sh_205'); goal('Keep walking toward the sun', V(0, 1, -124)); } if (G.cp === 2 && !flags.a1) { stage = 5; } }
    if (stage === 5) { if (z < -92 && !flags.s1) { flags.s1 = 1; for (const [x, q] of [[-2, -101], [3, -104], [0, -108]]) G.spawn(x, q, {asleep: true, wakeR: 7}); } if (z < -124) { check(3); goal('Enter the plaza', V(0, 1, -134)); if (!boss) { boss = new Boss(G); const b = boss.a; b.pos.set(0, 0, -145.5); b.yaw = Math.PI; b.stance = POSES.lKneel; b.hp = b.maxHp; boss.noGaze = true; boss.lamps(.7); } } if (z < -131.5 && boss && h.grounded && h.st === 'free') { stage = 6; intro(); } }
  };
  return S;
}
