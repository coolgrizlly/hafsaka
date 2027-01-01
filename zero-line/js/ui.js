// Everything drawn on top of the picture.
import * as THREE from 'three';
import {MEM} from './game.js';
const $ = s => document.querySelector(s), v = new THREE.Vector3();
export class UI {
  constructor(cam, audio, settings) { this.cam = cam; this.audio = audio; this.set = settings; this.pool = []; this.nt = 0; this.lag = 1; $('#mems').innerHTML = MEM.map(m => `<li>${m.name}</li>`).join(''); this.li = [...$('#mems').children]; this.e = Object.fromEntries(['hp', 'lag', 'sun', 'way', 'reticle', 'combo', 'goal', 'tip', 'note', 'boss', 'sub', 'vig'].map(k => [k, $('#' + k)])); this.pow = $('#touch .b5'); this.vital = $('#vital'); }
  screen(s) { document.body.dataset.screen = s; if (!['play', 'cut', 'load'].includes(s)) { const b = $(`[data-s=${s}] nav button:not([hidden])`); b?.focus({preventScroll: true}); } else document.activeElement?.blur?.(); }
  sub(who, t) { const e = this.e.sub; if (!t) { e.classList.remove('on'); return; } const n = who === 'Shahar' && this.noName ? '???' : who; e.dataset.w = who; e.children[0].textContent = n; e.children[1].textContent = t; e.classList.add('on'); }
  bars(on) { $('#film').classList.toggle('on', on); this.screen(on ? 'cut' : 'play'); this.ask = 0; $('#skip').textContent = 'Skip'; }
  title(a, b) { const e = $('#title'); if (!a) return e.classList.remove('on'); e.children[0].textContent = a; e.children[1].textContent = b; e.classList.add('on'); }
  goal(t) { this.e.goal.textContent = t || ''; }
  tip(k, t, ok) { const e = this.e.tip; clearTimeout(this.tt); if (ok) { e.classList.add('ok'); this.tt = setTimeout(() => e.classList.remove('on'), 450); return; } if (!t) return e.classList.remove('on'); e.classList.remove('ok'); e.children[0].textContent = k; e.children[1].textContent = t; e.classList.add('on'); }
  note(t) { if (!t) return; if (performance.now() < (this.lu || 0)) return; const e = this.e.note; e.textContent = t; e.classList.add('on'); clearTimeout(this.nt); this.nt = setTimeout(() => e.classList.remove('on'), 2200); }
  boss(n, b) { this.b = b; this.e.boss.classList.toggle('on', !!n); this.e.goal.classList.toggle('bs', !!n); if (n) this.e.boss.firstElementChild.textContent = n; }
  null(on) { $('#null').classList.toggle('on', on); }
  hurt() { this.hv = 1; }
  hitNum() {}
  lose(i) { const e = $('#lost'), m = MEM[i]; this.lu = performance.now() + 4300; this.e.note.classList.remove('on'); e.children[1].textContent = m.name; e.children[2].textContent = m.cost; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  mem(a) { a.forEach((k, i) => this.li[i].classList.toggle('gone', !k)); this.noName = !a[4]; }
  die(G) { G.after(2.2, () => { document.exitPointerLock?.(); this.screen('dead'); }); }
  end(G) { const s = G.stats, t = Math.round(G.T - s.t0), d = [['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Freed from the light', s.kills], ['Best combo', s.max], ['Solar punches', s.punches]]; $('[data-s=end] dl').innerHTML = d.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('.kept').innerHTML = MEM.map((m, i) => `<li class="${G.mem[i] ? '' : 'gone'}">${m.name}</li>`).join(''); document.exitPointerLock?.(); this.screen('end'); }
  put(el, p, W, H) { v.copy(p).project(this.cam); const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; if (on) el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px)`; return on; }
  hud(G, dt) {
    const h = G.hero, e = this.e, W = innerWidth, H = innerHeight, k = h.hp / 100; this.lag += (k - this.lag) * Math.min(1, dt * (k < this.lag ? 2.5 : 20)); e.hp.setAttribute('width', (220 * k).toFixed(1)); e.lag.setAttribute('width', (220 * Math.max(k, this.lag)).toFixed(1)); e.sun.setAttribute('cy', (106 - G.light * .46).toFixed(1)); const full = G.light >= 100; if (full !== this.full) { this.full = full; this.vital.classList.toggle('full', full); this.pow.classList.toggle('full', full); }
    this.hv = Math.max(0, (this.hv || 0) - dt * 1.6); const low = h.hp < h.maxHp * .3 && h.st !== 'dead' && G.mode === 'play' ? .35 + Math.sin(G.T * 5) * .12 : 0; e.vig.style.opacity = Math.max(this.hv, low, h.st === 'dead' ? .7 : 0).toFixed(2); if (low && (this.hb = (this.hb || 0) - dt) < 0) { this.hb = 1.05; this.audio.play('heart', {vol: .7}); }
    const w = G.goal && G.has('door') && G.mode === 'play' && this.put(e.way, G.goal.clone().setY(1.9), W, H); e.way.style.opacity = w ? 1 : 0; if (w) e.way.lastElementChild.textContent = Math.round(h.pos.distanceTo(G.goal)) + ' m';
    const l = G.lock; e.reticle.style.opacity = l && G.mode === 'play' && this.put(e.reticle, l.bone('spine01' in l.rig.B ? 'spine01' : 'head', v.clone()), W, H) ? 1 : 0; e.combo.style.opacity = G.combo > 2 ? 1 : 0; if (G.combo > 2 && this.cb !== G.combo) { this.cb = G.combo; e.combo.innerHTML = `${G.combo}<small>hits</small>`; }
    let i = 0; if (G.has('faces') && G.mode === 'play') for (const f of G.foes) { if (f.st === 'dead' || f.st === 'sleep' || f.hp >= f.maxHp) continue; const b = this.pool[i] ||= (() => { const d = document.createElement('div'); d.className = 'eb'; d.appendChild(document.createElement('i')); $('#bars').appendChild(d); return d; })(); if (!this.put(b, f.bone('head', new THREE.Vector3()).add(new THREE.Vector3(0, .32, 0)), W, H)) continue; b.style.display = ''; b.firstChild.style.transform = `scaleX(${Math.max(0, f.hp / f.maxHp)})`; i++; } for (; i < this.pool.length; i++) this.pool[i].style.display = 'none';
    if (this.b) { const k = Math.max(0, this.b.a.hp / this.b.a.maxHp), d = e.boss.lastElementChild, show = G.has('faces'); d.style.visibility = show ? '' : 'hidden'; d.children[0].style.transform = d.children[1].style.transform = `scaleX(${k})`; }
  }
}
