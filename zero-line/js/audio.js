// Music that builds in layers, positional effects, voices with lip-sync data, and Null's total silence.
import {LINES, CAST} from './script-data.js';
import {bytes} from './load.js';
const SFX = ['hit1', 'hit2', 'hit3', 'heavy1', 'heavy2', 'whoosh', 'whoosh_h', 'step1', 'step2', 'step3', 'step4', 'land', 'hurt', 'charge', 'blast', 'collapse', 'rubble', 'glass', 'clang', 'clang2', 'slam', 'moan1', 'moan2', 'moan3', 'shriek', 'burnout', 'roar', 'memory', 'pickup', 'ui', 'click', 'heart', 'dodge', 'wave', 'wind'], LAYERS = ['pad', 'pulse', 'drums', 'strings', 'brass', 'choir'];
const MIX = {none: [0, 0, 0, 0, 0, 0], calm: [.8, 0, 0, 0, 0, 0], tense: [.7, .45, 0, 0, 0, 0], fight: [.5, .7, .75, 0, 0, 0], hot: [.45, .75, .85, .5, 0, 0], boss: [.4, .6, .85, .25, .7, 0], boss2: [.3, .7, .9, .6, .8, .5], boss3: [.3, .8, 1, .75, .9, .9], sad: [1, 0, 0, 0, 0, .35]};
export class Audio {
  constructor() { this.raw = {}; this.buf = {}; this.vol = {master: .9, music: .7, sfx: .9, voice: 1}; this.ear = {x: 0, z: 0, yaw: 0}; this.cur = null; this.last = {}; }
  async load(tick) { const get = async (k, u) => { try { this.raw[k] = await bytes(u, tick); } catch (e) { console.warn('missing audio', u); } }; this.loop = await fetch('audio/music/loop.json').then(r => r.json()).catch(() => null); await Promise.all([...SFX.map(s => get(s, `audio/sfx/${s}.mp3`)), ...LAYERS.map(s => get('m_' + s, `audio/music/${s}.mp3`)), ...Object.entries(LINES).map(([id, [c]]) => get('v_' + id, `audio/${c}/${id}.mp3`))]); }
  // must be called from a tap or key press
  async unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; const c = this.ctx = new X({latencyHint: 'interactive'}); c.resume();
    const g = (to, v = 1) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18; comp.connect(c.destination);
    this.out = g(comp); this.world = g(this.out); this.music = g(this.world); this.fx = g(this.world); this.vo = g(this.out); this.duck = g(this.music); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.connect(this.duck); this.an = c.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = .35; this.an.connect(this.vo); this.fd = new Uint8Array(512); this.levels();
    await Promise.all(Object.entries(this.raw).map(async ([k, b]) => { try { this.buf[k] = await c.decodeAudioData(b.slice(0)); } catch (e) { console.warn('bad audio', k); } }));
    this.layers = {}; if (this.loop) { const t = c.currentTime + .1; for (const l of LAYERS) { const b = this.buf['m_' + l]; if (!b) continue; const s = c.createBufferSource(), n = g(this.lp, 0); s.buffer = b; s.loop = true; s.loopStart = this.loop.start; s.loopEnd = this.loop.end; s.connect(n); s.start(t, this.loop.start); this.layers[l] = n; } } this.wind = this.play('wind', {vol: .5, loop: true}); this.mood(this.want || 'none', .5);
  }
  levels() { if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol; this.out.gain.setTargetAtTime(v.master, t, .05); this.music.gain.setTargetAtTime(v.music * .62, t, .05); this.fx.gain.setTargetAtTime(v.sfx, t, .05); this.vo.gain.setTargetAtTime(v.voice * 1.25, t, .05); }
  mood(m, time = 1.4) { this.want = m; if (!this.layers) return; LAYERS.forEach((l, i) => this.layers[l]?.gain.setTargetAtTime(MIX[m][i], this.ctx.currentTime, time / 2.5)); }
  muffle(on) { if (this.ctx) this.lp.frequency.setTargetAtTime(on ? 380 : 20000, this.ctx.currentTime, on ? .08 : .5); }
  silence(on, time = .02) { if (this.ctx) this.world.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, time); }   // Null swallows every sound
  play(name, o = {}) {
    if (!this.ctx) return; if (Array.isArray(name)) name = name[Math.floor(Math.random() * name.length)]; const b = this.buf[name]; if (!b) return; const c = this.ctx, t = c.currentTime; if (!o.loop) { if (t - (this.last[name] || -1) < .03) return; this.last[name] = t; }
    let v = o.vol ?? 1, pan = 0; if (o.at) { const dx = o.at.x - this.ear.x, dz = o.at.z - this.ear.z, d = Math.hypot(dx, dz); v *= 1 / (1 + Math.max(0, d - 3) * .16); if (v < .02) return; pan = Math.max(-.8, Math.min(.8, (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / (d + 2))); }
    const s = c.createBufferSource(); s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = (o.rate || 1) * (o.loop ? 1 : .94 + Math.random() * .12); const g = c.createGain(); g.gain.value = v; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.fx); } else g.connect(this.fx); s.start(); return {stop: (f = .1) => { g.gain.setTargetAtTime(0, c.currentTime, f / 3); s.stop(c.currentTime + f * 2); }};
  }
  // speak a line; resolves when it ends. `talk` feeds the speaker's mouth.
  say(id) {
    this.hush(); const [who, text] = LINES[id], b = this.buf['v_' + id], est = Math.max(1.3, text.length * .07); const cur = this.cur = {id, who, t0: performance.now()}; if (this.ctx) this.duck.gain.setTargetAtTime(.5, this.ctx.currentTime, .1);
    const fin = new Promise(k => { cur.end = () => { if (cur.over) return; cur.over = true; clearTimeout(cur.tm); if (this.ctx) this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, .3); if (this.cur === cur) this.cur = null; k(); }; });
    if (b) { const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.an); s.onended = cur.end; s.start(); cur.stop = () => { try { s.stop(); } catch {} }; cur.dur = b.duration; }
    else if (window.speechSynthesis && window.SpeechSynthesisUtterance && this.vol.voice * this.vol.master > 0 && navigator.userActivation?.hasBeenActive !== false) { // the file is missing: browser voice, tuned per character
      const c = CAST[who].tts, u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); u.voice = vs.find(v => c.want.test(v.name)) || vs[Object.keys(CAST).indexOf(who) % Math.max(1, vs.length)] || null; u.lang = 'en-US'; u.pitch = c.pitch; u.rate = c.rate; u.volume = Math.min(1, this.vol.voice * this.vol.master); u.onend = u.onerror = cur.end; speechSynthesis.speak(u); cur.stop = () => speechSynthesis.cancel(); cur.fake = true; cur.dur = est; cur.tm = setTimeout(cur.end, est * 2200); }
    else { cur.fake = true; cur.dur = est; cur.tm = setTimeout(cur.end, est * 1000); }
    return fin;
  }
  hush() { const c = this.cur; if (c) { c.stop?.(); c.end(); } }
  mouth(who) { // {jawOpen, pucker, stretch...} for this speaker right now, or null
    const c = this.cur; if (!c || c.who !== who) return null;
    if (c.fake) { const t = (performance.now() - c.t0) / 1000, k = Math.abs(Math.sin(t * 9)) * (.6 + .4 * Math.sin(t * 3.1)); return {jawOpen: k * .5, pucker: Math.max(0, Math.sin(t * 4.3)) * .35, stretch: Math.max(0, -Math.sin(t * 4.3)) * .3, press: k < .08 ? .4 : 0}; }
    this.an.getByteFrequencyData(this.fd); const hz = this.ctx.sampleRate / 1024, band = (a, b) => { let s = 0, n = 0; for (let i = Math.floor(a / hz); i < b / hz; i++) { s += this.fd[i]; n++; } return s / n / 255; };
    const lo = band(120, 420), mid = band(450, 1100), hi = band(1500, 3200), air = band(4500, 8500), e = Math.max(lo, mid); if (e < .12) return {jawOpen: 0, pucker: 0, stretch: 0, press: .12};
    return {jawOpen: Math.min(.55, Math.max(0, mid * .9 - .15)), pucker: Math.min(.6, Math.max(0, (lo - mid * .9 - hi * .5) * 1.5)), stretch: Math.min(.55, Math.max(0, (hi - .22) * 1.4 + air * .3)), press: Math.max(0, .3 - mid) * .6}; }
  pause(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
}
