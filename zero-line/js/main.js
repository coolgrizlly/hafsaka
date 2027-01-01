// Boot, rendering, automatic quality, menus.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {character, dress} from './load.js';
import {tiles, texturesLeft} from './materials.js';
import {makeWorld, environment, SUN} from './world.js';
import {FX} from './fx.js';
import {Audio} from './audio.js';
import {Input} from './input.js';
import {UI} from './ui.js';
import {Game} from './game.js';
import {POSES} from './poses.js';
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), TEST = Q.has('test');
const store = {get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
const settings = Object.assign({master: .9, music: .7, sfx: .9, voice: 1, diff: 'normal', q: 'auto', sens: 1, invert: false, shake: true}, store.get('zeroline.settings'));
const phone = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches || Math.min(screen.width, screen.height) < 600;
const fail = t => { $('#pct').textContent = t; $('#bar').style.background = '#ff6a24'; };
const canvas = $('#view'); let renderer; try { renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST}); } catch (e) { fail('This browser cannot start 3D graphics. Try a recent Chrome, Safari, Edge or Firefox.'); throw e; }
const gpu = (() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })(), weak = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
const hi = settings.q === 'high' || (settings.q === 'auto' && !phone && !weak) || (settings.q === 'medium' && !phone); if (Q.get('tier')) settings._t = Q.get('tier'); const HI = settings._t ? settings._t === 'hi' : hi;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = HI ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .08, 900); scene.fog = new THREE.FogExp2('#5f6c78', .0125);
const sun = new THREE.DirectionalLight('#ffae6b', 5.2); sun.castShadow = true; const ss = HI ? 2048 : 1024, box = HI ? 17 : 14; sun.shadow.mapSize.set(ss, ss); Object.assign(sun.shadow.camera, {left: -box, right: box, top: box, bottom: -box, near: 10, far: 170}); sun.shadow.bias = -.0004; sun.shadow.normalBias = HI ? .025 : .045; sun.shadow.radius = 2.2; sun.userData.tx = box * 2 / ss * 4; scene.add(sun, sun.target); const rim = new THREE.DirectionalLight('#ff9a5c', 1.1); rim.position.set(-.5, 1.7, -.8); scene.add(rim);
const fill = new THREE.HemisphereLight('#8fa6bd', '#6a5040', 2.5); scene.add(fill);
// ---------- picture: HDR target, bloom, then one film pass (tone map, colour loss, aberration, grain, vignette)
const Film = {uniforms: {tDiffuse: {value: null}, toneMappingExposure: {value: 1.28}, ca: {value: 0}, sat: {value: 1}, flash: {value: 0}, dark: {value: 0}, T: {value: 0}, res: {value: new THREE.Vector2()}}, vertexShader: 'precision highp float;uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `precision highp float;uniform sampler2D tDiffuse;uniform float ca,sat,flash,dark,T;uniform vec2 res;varying vec2 vUv;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 d=vUv-.5;float r=dot(d,d);vec2 o=d*(r*.005+ca*.012);vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
c*=1.-dark*(.35+r*1.3);c+=flash*vec3(1.1,.72,.4)*(.5+r);c=ACESFilmicToneMapping(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),.22);c=mix(c,c*vec3(.95,.99,1.06),(1.-l)*.5);c*=1.-r*.72;
gl_FragColor=sRGBTransferOETF(vec4(c,1.));gl_FragColor.rgb+=(h(vUv*res+fract(T)*61.)-.5)*.028;}`};
const rt = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: HI ? 4 : 2}), comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .55, 1.05); comp.addPass(bloom); const film = new ShaderPass(new THREE.RawShaderMaterial({uniforms: Film.uniforms, vertexShader: Film.vertexShader, fragmentShader: Film.fragmentShader})); comp.addPass(film);
// ---------- automatic quality: resolution first, then shadow rate
const cap = Math.min(devicePixelRatio || 1, HI ? 2 : 1.75), q = {k: settings.q === 'low' ? .62 : settings.q === 'medium' ? .8 : phone ? .85 : 1, acc: 0, n: 0, good: 0}; let skipShadow = 0;
const size = () => { const W = innerWidth, H = innerHeight, big = Math.sqrt(W * H * cap * cap / (HI ? 3.7e6 : 1.5e6)), pr = cap * Math.min(1, 1 / Math.max(big, 1e-3)) * q.k; renderer.setPixelRatio(pr); renderer.setSize(W, H, false); comp.setPixelRatio(pr); comp.setSize(W, H); bloom.setSize(W * pr / 2, H * pr / 2); film.uniforms.res.value.set(W * pr, H * pr); camera.aspect = W / H; camera.updateProjectionMatrix(); q.pr = pr; };
const adapt = ms => { if (settings.q !== 'auto' || document.hidden) return; q.acc += Math.min(ms, 100); q.n++; if (q.acc < 1400) return; const a = q.acc / q.n; q.acc = q.n = 0; q.fps = 1000 / a; const want = phone ? 26 : 17.8; if (a > want && q.k > .5) { q.k = Math.max(.5, q.k * (a > want * 1.6 ? .78 : .9)); q.good = 0; size(); } else if (a > want * 1.25 && q.k <= .5) skipShadow = Math.min(3, skipShadow + 1); else if (a < want * .97 && q.k < 1 && ++q.good > 8 && !q.tried) { q.k = Math.min(1, q.k * 1.1); q.good = 0; q.ups = (q.ups || 0) + 1; if (q.ups > 4) q.tried = true; size(); } };
addEventListener('resize', size);
// ---------- go
const audio = new Audio(); Object.assign(audio.vol, {master: settings.master, music: settings.music, sfx: settings.sfx, voice: settings.voice});
const input = new Input(canvas, $('#touch')); input.sens = settings.sens; const ui = new UI(camera, audio, settings); let G, last = 0, back = 'menu', paused = false, mt = 0, fn = 0;
const frame = ms => { if (!TEST) requestAnimationFrame(frame); const raw = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (!G) return; pads(); if (!paused) { adapt(raw * 1000); G.step(raw); if (G.mode === 'menu') menuCam(raw); } draw(); };
const draw = () => { const u = film.uniforms, g = G.grade; u.ca.value = g.ca; u.sat.value = g.sat; u.flash.value = g.flash; u.dark.value = g.dark; u.T.value = G.T; renderer.info.reset(); fn++; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = fn % (skipShadow + 1) === 0; comp.render(); };
const menuCam = dt => { mt += dt; const h = G.hero; h.pos.set(0, 0, -19); h.y = 0; h.yaw = Math.PI - .25; h.stance = null; h.snap = false; h.speed = 0; h.rig.gaze = null; h.animate(dt); const por = camera.aspect < 1, a = (por ? .3 : .62) + Math.sin(mt * .1) * .2, d = por ? 5 : 4; camera.position.set(Math.sin(a) * d * .55 + .2, 1.15, -19 + d * Math.cos(a)); camera.lookAt(por ? 0 : -1.25, por ? .9 : 1.45, -19.6); if (Math.abs(camera.fov - 42) > .1) { camera.fov = 42; camera.updateProjectionMatrix(); } };
async function boot() {
  const m = await fetch('manifest.json').then(r => r.json()); const tot = m.audio + m.models[HI ? 'hi' : 'lo']; let got = 0; const tick = n => { got += n; const k = Math.min(1, got / tot); $('#bar').style.transform = `scaleX(${k * .9})`; $('#pct').textContent = `Loading the city, ${(got / 1e6).toFixed(1)} of ${(tot / 1e6).toFixed(1)} MB`; };
  const [hero, glared, lamplighter] = await Promise.all([...['hero', 'glared', 'lamplighter'].map(w => character(w, HI, tick)), audio.load(tick)]); $('#pct').textContent = 'Raising the sun'; await new Promise(r => setTimeout(r, 30));
  const noise = tiles().grit; const world = makeWorld(HI, renderer); scene.add(world.root); scene.environment = environment(renderer, noise); scene.environmentIntensity = 1.25; const fx = new FX(scene, HI); $('#bar').style.transform = 'scaleX(.95)';
  G = window.ZL = new Game({scene, camera, world, fx, audio, input, ui, tpl: {hero, glared, lamplighter}, hi: HI, settings, sun}); G.Q = q; G.TEST = TEST; size();
  const warm = [dress(glared), dress(lamplighter)]; warm.forEach((w, i) => { w.scene.position.set(i * 2 - 1, 0, -22); scene.add(w.scene); }); const t0 = performance.now(); while (texturesLeft() && performance.now() - t0 < 15000) await new Promise(r => setTimeout(r, 50));
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 20000))]); } catch {} G.step(.016); menuCam(.016); if (!TEST) draw(); warm.forEach(w => w.scene.removeFromParent()); $('#bar').style.transform = 'none'; G.keep = warm;
  menu(); window.ready = true; if (!TEST) requestAnimationFrame(frame);
}
function menu() { paused = false; audio.pause(false); G.hero.stop(); G.hero.hold = false; G.hero.st = 'free'; G.hero.over = null; G.hero.base = POSES.idle; G.hero.snap = true; G.hero.rig.lid = 0; G.foes.forEach(f => f.dispose()); G.foes = []; G.ui.boss(); G.ui.tip(); G.ui.sub(); G.fence = null; G.mode = 'menu'; G.grade.dark = 0; audio.mood('calm'); audio.muffle(false); input.active = false; const s = store.get('zeroline.save'); $('[data-go=cont]').hidden = !(s && s.cp > 0); ui.screen('menu'); }
const begin = () => { input.active = true; input.clear(); if (input.kind === 'keys') { const p = canvas.requestPointerLock?.(); p?.catch?.(() => { input.noLock = true; }); } if (input.kind === 'touch' && !document.fullscreenElement) { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } };
const fresh = () => { G.mem = G.mem.map(() => true); G.stats = {kills: 0, hits: 0, max: 0, t0: G.T, dmg: 0, punches: 0}; G.combo = 0; G.shards.forEach(s => { s.gone = false; s.o.visible = true; }); };
const pause = on => { if (on === paused || (on && !['play', 'cut'].includes(G.mode)) || (on && G.hero.st === 'dead')) return; paused = on; audio.pause(on); input.active = !on; if (on) { document.exitPointerLock?.(); ui.screen('pause'); } else { ui.screen(G.mode === 'cut' ? 'cut' : 'play'); begin(); } };
const go = {
  new: () => { paused = false; fresh(); begin(); audio.pause(false); ui.screen('play'); G.story.start(); },
  cont: () => { const s = store.get('zeroline.save'); if (!s) return go.new(); fresh(); G.mem = s.mem; Object.assign(G.stats, s.stats, {t0: G.T}); G.shards.forEach((x, i) => { x.gone = !!s.shards[i]; x.o.visible = !x.gone; }); begin(); ui.screen('play'); G.story.load(s.cp); },
  retry: () => { paused = false; audio.pause(false); G.mem = [...(G.cpMem || G.mem)]; begin(); ui.screen('play'); G.ui.boss(); if (G.cp <= 0) G.story.start(); else G.story.load(G.cp); },
  resume: () => pause(false), quit: () => { paused = false; G.story.load(0); menu(); },
  set: () => { back = document.body.dataset.screen; ui.screen('set'); }, how: () => { back = document.body.dataset.screen; ui.screen('how'); }, back: () => ui.screen(back)};
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { audio.unlock(); audio.play('ui', {vol: .6}); go[b.dataset.go](); }));
addEventListener('pointerdown', () => audio.unlock(), {capture: true}); addEventListener('keydown', () => audio.unlock(), {capture: true});
$('#pauseb').addEventListener('click', () => pause(true)); const skip = () => { if (!G?.story.cut || paused) return; if (performance.now() - (ui.ask || 0) < 2500) G.story.skip(); else { ui.ask = performance.now(); $('#skip').textContent = input.kind === 'touch' ? 'Tap again to skip' : 'Press again to skip'; setTimeout(() => { $('#skip').textContent = 'Skip'; }, 2500); } }; $('#skip').addEventListener('click', skip);
input.on = a => { if (!G) return; if (a === 'unlock') return pause(true); if (a === 'pause') { const s = document.body.dataset.screen; if (s === 'set' || s === 'how') go.back(); else if (paused) pause(false); else pause(true); } else if (G.mode === 'cut' && (a === 'skip' || a === 'jump')) skip(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && !TEST) pause(true); });
// gamepad in menus
let pd = {}; const pads = () => { const s = document.body.dataset.screen; if (s === 'play') return; let g; try { g = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch {} if (!g) return; const hit = (k, on) => { const r = on && !pd[k]; pd[k] = on; return r; }; if (s === 'cut') { if (hit('a', g.buttons[0]?.pressed)) skip(); if (hit('p', g.buttons[9]?.pressed)) pause(true); return; } const f = [...document.querySelectorAll(`[data-s=${s}] :is(button,input,select)`)].filter(e => !e.hidden), i = f.indexOf(document.activeElement), d = hit('d', g.buttons[13]?.pressed || g.axes[1] > .6) ? 1 : hit('u', g.buttons[12]?.pressed || g.axes[1] < -.6) ? -1 : 0; if (d) { input.pk(); f[(i + d + f.length) % f.length]?.focus(); } const lr = hit('r', g.buttons[15]?.pressed) ? 1 : hit('l', g.buttons[14]?.pressed) ? -1 : 0, e = document.activeElement; if (lr && e?.type === 'range') { lr > 0 ? e.stepUp(2) : e.stepDown(2); e.dispatchEvent(new Event('input', {bubbles: true})); } else if (lr && e?.tagName === 'SELECT') { e.selectedIndex = (e.selectedIndex + lr + e.length) % e.length; e.dispatchEvent(new Event('input', {bubbles: true})); } if (hit('a', g.buttons[0]?.pressed)) e?.click?.(); if (hit('b', g.buttons[1]?.pressed) && (s === 'set' || s === 'how')) go.back(); };
// settings form
const form = $('form'); for (const e of form.elements) { if (e.type === 'checkbox') e.checked = settings[e.name]; else e.value = settings[e.name]; } form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('input', e => { const t = e.target, v = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; settings[t.name] = v; if (t.name in audio.vol) { audio.vol[t.name] = v; audio.levels(); } if (t.name === 'sens') input.sens = v; if (t.name === 'q') { q.k = {low: .62, medium: .8, high: 1, auto: phone ? .85 : 1}[v]; size(); } const {_t, ...keep} = settings; store.set('zeroline.settings', keep); });
$('[data-s=how] tbody').innerHTML = [['Move', 'W A S D', 'Left stick', 'Left thumb'], ['Camera', 'Mouse', 'Right stick', 'Right thumb'], ['Run', 'Hold Shift', 'Hold LT', 'Push stick all the way'], ['Jump', 'Space', 'A', 'JUMP'], ['Dodge', 'Q', 'B', 'DODGE'], ['Light attack', 'Left click or J', 'X', 'HIT'], ['Heavy attack', 'Right click or K', 'Y', 'HEAVY'], ['Solar Punch', 'F or E', 'RB', 'SUN'], ['Lock on', 'Tab', 'LB', 'LOCK'], ['Pause', 'Esc', 'Start', 'Pause icon']].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
if (TEST) Object.assign(window, {frame, draw, go, size, pauseGame: pause, store, THREE, renderer, camera, film, sun, scene, fill});
boot().catch(e => { console.error(e); fail('Something did not load. Check your connection and refresh.'); });
