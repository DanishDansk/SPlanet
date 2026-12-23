// Every sound and all the music is made here with Web Audio. There are no audio files.
import { save } from './save.js';
import { THEMES } from './themes.js';
let ac, out, musicBus, fxBus, tone, noiseBuf, timer, nextAt = 0, beat = 0, mode = 'menu', theme = 'toy-box', bright = 1;

export function wake() {               // browsers only allow sound after a tap or click
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A();
    out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    musicBus = ac.createGain(); tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 6000;
    musicBus.connect(tone).connect(out);
    fxBus = ac.createGain(); fxBus.connect(out);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    levels(); nextAt = ac.currentTime + .1; timer = setInterval(schedule, 60);
  }
  if (ac.state === 'suspended') ac.resume();
}
export function levels() { if (!ac) return; musicBus.gain.setTargetAtTime(save.music ? .34 : 0, ac.currentTime, .08); fxBus.gain.setTargetAtTime(save.sound ? .8 : 0, ac.currentTime, .02); }
export function hush(on) { if (ac) on ? ac.suspend() : ac.resume(); }
export function setMusic(m) { mode = m; }
export function setSoundTheme(t) { theme = t; }
export function setLight(l) { if (!ac) return; const b = Math.max(.12, Math.min(1, l / 35)); if (Math.abs(b - bright) > .04) { bright = b; tone.frequency.setTargetAtTime(500 + 5500 * b * b, ac.currentTime, .3); } }

const hz = n => 440 * 2 ** ((n - 69) / 12);
function note(n, t, len, vol, type, bus, slide = 0) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(hz(n), t);
  if (slide) o.frequency.exponentialRampToValueAtTime(hz(n + slide), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(g).connect(bus); o.start(t); o.stop(t + len + .02);
}
function hiss(t, len, vol, from, to, q = 1, bus = fxBus) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + len);
}

// Music: four chords, a walking bass and a tune picked from the chord as it goes.
const CHORDS = [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [55, 59, 62, 65]];
const PELOG = [[60, 61, 63, 67], [55, 60, 61, 63], [56, 60, 63, 67], [55, 56, 60, 63]];   // close to a five-note gamelan scale
let last = 2;
function schedule() {
  if (ac.state !== 'running') return;
  if (nextAt < ac.currentTime - .5) nextAt = ac.currentTime + .05;
  while (nextAt < ac.currentTime + .2) {
    const boss = mode === 'boss' || mode === 'dash', play = mode === 'play' || boss, step = 60 / (mode === 'dash' ? 158 : boss ? 132 : play ? 112 : 88) / 2, i = beat % 8, T = THEMES[theme], gong = T.scale === 'pelog', c = (gong ? PELOG : CHORDS)[Math.floor(beat / 8) % 4], [lead, bass] = T.wave, soft = lead === 'square' ? .35 : 1;
    if (i === 0) for (const n of c.slice(0, 3)) note(n, nextAt, step * 8, .07, 'sine', musicBus);
    if (i % 4 === 0 || (play && i === 3)) note(c[i === 3 ? 2 : 0] - 24, nextAt, step * 2.4, .34, bass, musicBus);
    if (Math.random() < (play ? .62 : .42)) { last = Math.max(0, Math.min(7, last + Math.floor(Math.random() * 5) - 2)); note(c[last % 4] + (last > 3 ? 24 : 12), nextAt, .5, .17 * soft, lead, musicBus); if (gong) note(c[last % 4] + (last > 3 ? 24 : 12) + 16.3, nextAt, .3, .05, 'sine', musicBus); }
    if (play && i % 2) hiss(nextAt, .04, .1, 8000, 6000, 1, musicBus);
    if (boss && i % 2 === 0) note(c[0] - 24, nextAt, step, .22, 'sawtooth', musicBus);
    if (play && i % 4 === 2) hiss(nextAt, .09, .16, 1800, 900, .8, musicBus);
    beat++; nextAt += step;
  }
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const ready = () => ac && ac.state === 'running';
export const fx = {
  swish() { if (ready()) hiss(ac.currentTime, .13, .1, 1200, 3800, 1.2); },
  split(grade, streak, size = 1) {
    if (!ready()) return; const t = ac.currentTime;
    hiss(t, .16, .5, 900 / size, 220, .7); note(43, t, .16, .5, 'sine', fxBus, -14);
    if (grade !== 'rough') { const n = 67 + SCALE[Math.min(streak - 1, 10)]; note(n, t, .5, .26, 'triangle', fxBus); if (grade === 'perfect') { note(n + 7, t + .05, .6, .2, 'triangle', fxBus); note(n + 12, t + .1, .8, .16, 'sine', fxBus); } }
  },
  step(m) { if (ready()) for (let i = 0; i < 3; i++) note(64 + m * 2 + i * 4, ac.currentTime + i * .06, .25, .18, 'square', fxBus); },
  sun() { if (!ready()) return; const t = ac.currentTime; hiss(t, .9, .9, 2400, 60, .5); note(38, t, .9, .8, 'sawtooth', fxBus, -20); },
  miss() { if (ready()) note(52, ac.currentTime, .22, .2, 'sine', fxBus, -7); },
  gold() { if (ready()) [76, 80, 83, 88].forEach((n, i) => note(n, ac.currentTime + i * .05, .5, .16, 'triangle', fxBus)); },
  find() { if (ready()) [60, 67, 72, 76, 79, 84].forEach((n, i) => note(n, ac.currentTime + i * .09, .9, .22, 'triangle', fxBus)); },
  zone() { if (ready()) [55, 62, 67].forEach((n, i) => note(n, ac.currentTime + i * .12, 1.2, .2, 'sine', fxBus)); },
  over() { if (ready()) [67, 64, 60, 55].forEach((n, i) => note(n, ac.currentTime + i * .17, .8, .24, 'triangle', fxBus)); },
  power() { if (ready()) [72, 79, 84].forEach((n, i) => note(n, ac.currentTime + i * .05, .4, .2, 'sine', fxBus, 3)); },
  hole() { if (ready()) { hiss(ac.currentTime, 1.3, .3, 300, 70, 2); note(36, ac.currentTime, 1.5, .4, 'sine', fxBus, -7); } },
  slash(n) { if (!ready()) return; const t = ac.currentTime; hiss(t, .09, .42, 5200, 1500, 1.4); note(74 + SCALE[n % 8], t, .16, .13, 'triangle', fxBus); note(41, t, .09, .34, 'sine', fxBus, -10); },
  burst() { if (!ready()) return; const t = ac.currentTime; hiss(t, 1.1, .5, 300, 7000, .8); [57, 64, 69, 76, 81].forEach((n, i) => note(n, t + i * .05, 1.4, .17, 'sawtooth', fxBus, 12)); },
  final() { if (!ready()) return; const t = ac.currentTime; hiss(t, .32, .7, 7000, 900, 2); note(88, t, 1.1, .16, 'sine', fxBus, -2); },
  shatter() { if (!ready()) return; const t = ac.currentTime; hiss(t, .8, .9, 1800, 90, .5); [48, 55, 60, 67, 72, 79].forEach((n, i) => note(n, t + i * .03, 1.3, .2, 'triangle', fxBus)); },
  zap() { if (!ready()) return; const t = ac.currentTime; hiss(t, .22, .5, 6000, 1200, 3); note(86, t, .2, .2, 'square', fxBus, -24); },
  warp() { if (ready()) note(60, ac.currentTime, .3, .2, 'sine', fxBus, 19); },
  eclipse() { if (ready()) [48, 51, 55].forEach((n, i) => note(n, ac.currentTime + i * .2, 2, .2, 'sine', fxBus)); },
  ship() { if (ready()) [76, 72].forEach((n, i) => note(n, ac.currentTime + i * .14, .2, .16, 'square', fxBus)); },
  boss() { if (ready()) [40, 40, 47].forEach((n, i) => note(n, ac.currentTime + i * .22, .5, .5, 'sawtooth', fxBus)); },
  ring(i) { if (!ready()) return; const t = ac.currentTime; hiss(t, .3, .6, 1600, 200, .7); [64, 67, 71].forEach((n, k) => note(n + i * 4, t + k * .04, .6, .22, 'triangle', fxBus)); },
  wrong() { if (ready()) note(45, ac.currentTime, .25, .3, 'square', fxBus, -3); },
  won() { if (ready()) [60, 64, 67, 72, 76, 84].forEach((n, i) => note(n, ac.currentTime + i * .08, 1, .24, 'triangle', fxBus)); },
  mission() { if (ready()) [72, 76, 83].forEach((n, i) => note(n, ac.currentTime + i * .08, .7, .2, 'sine', fxBus)); },
  buy() { if (ready()) [67, 74, 79, 86].forEach((n, i) => note(n, ac.currentTime + i * .06, .5, .2, 'triangle', fxBus)); },
  tap() { if (ready()) note(76, ac.currentTime, .09, .2, 'triangle', fxBus, 5); },
};
