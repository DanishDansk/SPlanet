// Game rules only: no drawing, no sound, no page. The screen is always 1000 units
// high and `width` follows the window. Everything you might want to tune is up here.
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const RULES = {
  gravity: 880,
  perfect: 9 * Math.PI / 180,          // how close to the ring a swipe must be
  clean: 23 * Math.PI / 180,
  points: { perfect: 3, clean: 2, rough: 1 },
  light: { perfect: 6, clean: 4, rough: 1.5, miss: -6, sun: -26, gold: 20, boss: 35, bossWrong: -4, giant: 14, boom: -12, zap: -9, ship: -12, stolen: -6 },
  drain: { start: 1.5, end: 5, boss: .5 },   // light lost per second: first, at full speed, and the share during a boss
  rampSeconds: 150,
  splitsPerStep: 4, maxMultiplier: 5,
  chainPoints: 15, chainGap: 0.4, twinPoints: 60, probePoints: 80, minerPoints: 40,
  firstSun: 13,
  boss: { seconds: 16, points: 250, pointsPerZone: 150, clean: 26 * Math.PI / 180 },
  comet: 5, magnet: 6, slow: .5,       // seconds each lasts, and how slow time runs
  events: { first: 9, gap: 13 },       // seconds before a zone's first space event, and between them
  hole: { seconds: 8, reach: 460, pull: 850, timeSlow: .5 },
  giant: { seconds: 6.5, push: 620 }, pulsar: { seconds: 9, turn: 1.05, width: .09 }, eclipse: { seconds: 9 }, wormhole: { seconds: 9 },
  // Lightspeed: speed runs from 0 to 100, and 100 is the speed of light.
  dash: { seconds: 60, start: 35, gain: { perfect: 5.4, clean: 4.2, rough: 3 }, sun: -28, fade: 7, drag: 19, burstAt: 97, burst: 4, after: 58, gravity: 1650 },
};
export const WORLDS = {
  meadow: { value: 10 }, isles: { value: 10 },
  frost:  { value: 12 },               // throws out two little moons
  gas:    { value: 18 },
  ocean:  { value: 20 },
  shy:    { value: 22 },               // hides its ring until the top of its flight
  rogue:  { value: 26 },               // hides completely until the top of its flight
  candy:  { value: 40 },
  giant:  { value: 60 },               // a dying star: cut it before it blows
  diamond: { value: 70 },
  moon:   { value: 8 },
};
// Each zone has its own space events, so the screen never gets too busy.
export const ZONES = [
  { at: 0,   name: 'Sunny side',  boss: ['meadow', 'The Big Garden'],  events: ['rescue', 'giant'], mix: { meadow: 6, isles: 3 } },
  { at: 30,  name: 'Coral drift', boss: ['isles', 'The Great Atoll'],  events: ['giant', 'hole', 'rescue'], mix: { isles: 5, meadow: 3, frost: 2, ocean: 1.4, shy: 1.2, candy: .8 } },
  { at: 70,  name: 'Teal deep',   boss: ['frost', 'The Old Glacier'],  events: ['hole', 'miner', 'wormhole'], mix: { frost: 4, isles: 2, gas: 3, ocean: 2.4, shy: 1.4, diamond: .5, candy: .8 } },
  { at: 115, name: 'Long night',  boss: ['gas', 'The Storm Giant'],    events: ['eclipse', 'pulsar', 'miner'], mix: { gas: 5, frost: 3, rogue: 2.6, ocean: 1, shy: 1.2, meadow: 1, diamond: .6, candy: 1 } },
  { at: 170, name: 'Rose dawn',   boss: ['candy', 'The Sugar King'],   events: ['wormhole', 'giant', 'pulsar', 'hole'], mix: { gas: 3, frost: 3, isles: 2, meadow: 2, shy: 2, ocean: 1.6, rogue: 1.4, diamond: .8, candy: 2 } },
];
const LOOP = 60;                       // after the last zone they come round again, this many seconds each
const startOf = (n, calm) => (calm ? n * 40 : n < ZONES.length ? ZONES[n].at : 170 + LOOP * (n - ZONES.length + 1));

export function rngFrom(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function seedOf(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function pick(mix, r) {
  let sum = 0;
  for (const k in mix) sum += mix[k];
  r *= sum;
  for (const k in mix) if ((r -= mix[k]) <= 0) return k;
  return Object.keys(mix)[0];
}
const turnTo = (a, dt) => a + (Math.round(a / Math.PI) * Math.PI - a) * Math.min(1, dt * 9);
const isPlanet = k => !(k.sun || k.power || k.boss || k.ship || k.hover || k.link);

export class Game {
  // mode: 'voyage', 'daily' (the same planets for everyone that day), 'daydream' (no way to lose) or 'dash' (Lightspeed)
  constructor({ mode = 'voyage', width = 1600, on = () => {}, random = Math.random } = {}) {
    Object.assign(this, { mode, width, on, random, calm: mode === 'daydream', dash: mode === 'dash' });
    this.t = 0; this.clock = 0;        // clock stops during a boss, so bosses never change what comes later
    this.light = this.dash ? RULES.dash.start : 100; this.score = 0; this.streak = 0; this.bestStreak = 0; this.row = 0;
    this.splits = 0; this.perfects = 0; this.missed = 0; this.bosses = 0; this.sunFree = 0;
    this.stats = {};                   // everything missions can count
    this.rocks = []; this.queue = []; this.scene = null; this.boss = null; this.phase = this.dash ? 'dash' : 'waves'; this.wait = 0;
    this.wave = 0; this.nextWaveAt = 0.4; this.since = { gold: 0, power: 3, twins: 0, probe: 2, binary: 3 }; this.nextEvent = RULES.events.first; this.eventNo = 0;
    this.slow = 0; this.magnet = 0; this.shield = false; this.zapSafe = 0;
    this.burst = 0; this.top = 0; this.earth = 0;                      // Lightspeed: seconds of burst left, best speed, seconds passed on Earth
    this.zone = 0; this.over = false; this.stroke = null; this.id = 0;
  }
  get multiplier() { return Math.min(RULES.maxMultiplier, 1 + Math.floor(this.streak / RULES.splitsPerStep)); }
  get distance() { return Math.round(this.t * 3 + this.t * this.t * .015); }
  get small() { return clamp(this.width / 900, .7, 1); }
  get speed() { return Math.min(.995, this.light / 100); }              // as a share of the speed of light
  get gamma() { return 1 / Math.sqrt(1 - this.speed ** 2); }            // the Lorentz factor: how much time stretches at this speed
  get left() { return Math.max(0, RULES.dash.seconds - this.t); }
  count(key, n = 1) { this.stats[key] = (this.stats[key] || 0) + n; }
  most(key, n) { this.stats[key] = Math.max(this.stats[key] || 0, n); }

  planWave() {
    const i = this.wave++, at = this.nextWaveAt, r = this.random, s = this.since;
    const hard = this.calm ? Math.min(.3, at / 300) : clamp(at / RULES.rampSeconds, 0, 1), zone = this.zone, Z = ZONES[zone % ZONES.length];
    let count = 1;
    if (i > 1 && r() < lerp(.5, .95, hard)) count++;
    if (i > 4 && r() < lerp(.2, .8, hard)) count++;
    if (i > 9 && r() < lerp(.05, .6, hard)) count++;
    for (const k in s) s[k]++;
    const due = (k, after, chance, ok) => { const hit = r() < chance && s[k] > after && ok; if (hit) s[k] = 0; return hit; };
    const gold = due('gold', 5, .5, !this.calm), twins = due('twins', 7, .3, at > 24), power = due('power', 8, .35, at > 12), probe = due('probe', 9, .3, at > 34), binary = due('binary', 8, .4, zone >= 4 && !this.calm);
    const kindOf = r();
    if (at >= this.nextEvent) {
      const type = Z.events[this.eventNo++ % Z.events.length]; this.nextEvent = at + RULES.events.gap + r() * 4;
      if (startOf(zone + 1, this.calm) - at > 5) this.queue.push({ at, event: type, lane: .3 + r() * .4, high: r(), side: r() < .5 ? -1 : 1 });
    }
    if (power) this.queue.push({ at: at + .5, power: ['comet', 'magnet', this.calm ? 'magnet' : 'shield'][Math.floor(kindOf * 3)], lane: .2 + r() * .6, drift: r(), size: 56, apex: 700, angle: 0, spin: 0 });
    let when = at;
    for (let n = 0; n < count; n++) {
      const sun = !this.calm && at > RULES.firstSun && n > 0 && r() < lerp(.16, .42, hard);
      const q = {
        at: when, sun, kind: sun ? 'sun' : i === 0 ? 'meadow' : pick(Z.mix, r()), gold: gold && n === 0,
        lane: (n + .2 + r() * .6) / count, drift: r(),
        size: lerp(70, 96, r()) * (sun ? .62 : 1), apex: i === 0 ? 640 : lerp(560, 830, r()),
        angle: (r() - .5) * (i === 0 ? .5 : lerp(1.6, 3.1, hard)),
        spin: (r() < .5 ? -1 : 1) * lerp(.05, lerp(.4, 1.8, hard), r()) * (i === 0 ? .2 : 1),
      };
      if (twins && n === 0) Object.assign(q, { twins: true, kind: ['meadow', 'isles', 'gas'][Math.floor(r() * 3)], gold: false, apex: 720, spin: clamp(q.spin, -.35, .35), angle: q.angle * .5, lane: clamp(q.lane, .3, .7) });
      else if (probe && n === 0) Object.assign(q, { probe: true, kind: q.kind === 'shy' || q.kind === 'rogue' ? 'gas' : q.kind });
      this.queue.push(q); when += lerp(.08, .32, r());
    }
    if (binary) this.queue.push({ at: when + .2, twins: true, star: true, sun: true, kind: 'sun', lane: .3 + r() * .4, drift: r(), size: 72, apex: 690, angle: r() * 3, spin: 3.2 });
    this.nextWaveAt = at + lerp(1.65, 1.0, hard) + count * .14 + (this.calm ? .35 : 0) + (i === 0 ? .8 : 0);
  }

  spawn(q) {
    if (q.event) return this.startEvent(q);
    const small = this.small, r = q.size * small, g = q.g || RULES.gravity;
    const span = Math.min(this.width - 230 * small, 1250), left = (this.width - span) / 2;
    const x = left + q.lane * span, vy = -Math.sqrt(2 * g * q.apex), target = left + span * lerp(q.lane, q.drift, .45);
    const base = { kind: q.power ? 'power' : q.kind, power: q.power, free: !!q.power || this.dash, sun: q.sun, gold: q.gold, probe: q.probe, g, r, x, y: 1000 + r * 1.5, vx: (target - x) / (-2 * vy / g), vy, a: q.angle, spin: q.spin, hidden: q.kind === 'shy' || q.kind === 'rogue' };
    if (!q.twins) return this.add(base);
    const link = { x, y: base.y + 60, vx: base.vx * .4, vy, a: q.angle, spin: q.spin, d: r * .66 * (q.star ? 1.6 : 1.85), star: q.star };
    for (const side of [-1, 1]) this.add({ ...base, r: r * .66, link, side, free: side > 0, x: x + side * link.d * Math.cos(link.a), y: link.y + side * link.d * Math.sin(link.a) });
  }
  add(k) { k.id = ++this.id; k.entry = null; k.safe ||= 0; k.g ||= RULES.gravity; this.rocks.push(k); this.on('spawn', k); return k; }
  addLight(n) { if (!this.calm && !this.dash) this.light = clamp(this.light + n, 0, 100); }
  addSpeed(n) { if (this.burst <= 0) this.light = clamp(this.light + n, 8, 100); }

  // ---------- Space events ----------
  startEvent(q) {
    const w = this.width, small = this.small, type = q.event, x = w * q.lane;
    if (type === 'giant') return this.add({ kind: 'giant', free: true, hover: true, t: 0, r0: 66 * small, r: 66 * small, x, y: 1150, vx: 0, vy: 0, to: 360 + q.high * 90, a: (q.high - .5) * 1.6, spin: .12 });
    if (type === 'rescue') return this.add({ kind: 'ship', ship: 'rescue', free: true, t: 0, r: 50 * small, x: q.side > 0 ? -70 : w + 70, y0: 300 + q.high * 130, y: 340, vx: q.side * w / 5.2, vy: 0, a: 0, spin: 0 });
    if (type === 'miner') return this.add({ kind: 'ship', ship: 'miner', free: true, t: 0, r: 52 * small, x: q.side > 0 ? -80 : w + 80, y: 180, vx: 0, vy: 0, a: 0, spin: 0 });
    const s = { type, t: 0, life: RULES[type].seconds, x, y: 340 + q.high * 120, r: 58 * small, a: q.high * 3 };
    if (type === 'pulsar') Object.assign(s, { x: w * (.42 + q.high * .16), y: 430, r: 34 * small });
    if (type === 'wormhole') Object.assign(s, { r: 82 * small, x: w * (q.side > 0 ? .24 : .76), y: 600, x2: w * (q.side > 0 ? .74 : .26), y2: 400 });
    this.endScene(); this.scene = s; this.on('scene', s);
  }
  endScene() { if (this.scene) { this.on('sceneEnd', this.scene); this.scene = null; } }
  moveScene(dt) {
    const s = this.scene; if (!s) return;
    s.t += dt; if (s.type === 'pulsar') s.a += RULES.pulsar.turn * dt;
    if (s.t > s.life) return this.endScene();
    if (s.type === 'wormhole') for (const k of this.rocks) {
      if (!isPlanet(k) && !k.sun || k.link || k.held || this.t < (k.warp || 0)) continue;
      const a = Math.hypot(k.x - s.x, k.y - s.y) < s.r * .9, b = !a && Math.hypot(k.x - s.x2, k.y - s.y2) < s.r * .9; if (!a && !b) continue;
      k.x = a ? s.x2 : s.x; k.y = a ? s.y2 : s.y; k.vy = Math.min(k.vy, -320); k.warp = this.t + 1.2; k.entry = null; this.on('warp', { rock: k, x: k.x, y: k.y });
    }
  }
  moveGiant(k, dt) {                   // rises, swells, and collapses if nobody cuts it
    k.t += dt; const life = RULES.giant.seconds; k.y = lerp(1150, k.to, 1 - Math.exp(-3 * k.t)) + Math.sin(k.t * 1.4) * 10; k.a += k.spin * dt; k.swell = clamp(k.t / life, 0, 1);
    k.r = k.r0 * (1 + k.swell ** 1.6);
    if (k.t < life) return;
    k.gone = true; this.addLight(RULES.light.boom); this.streak = this.row = 0;
    for (const o of this.rocks) if (!o.boss && !o.ship && !o.hover) { const v = o.link || o, dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy) || 1, f = RULES.giant.push * clamp(1.25 - d / 900, .15, 1) / d; v.vx += dx * f; v.vy += dy * f - 160; if (!o.link) o.spin *= 2.5; }
    this.on('boom', k);
  }
  moveShip(k, dt) {
    k.t += dt;
    if (k.ship === 'rescue') {
      k.x += k.vx * dt; k.y = k.y0 + Math.sin(k.t * 1.5) * 24; const p = k.vx > 0 ? k.x / this.width : 1 - k.x / this.width;
      if (!k.hurt && !k.done) for (const o of this.rocks) if (isPlanet(o) && !o.gone && Math.hypot(o.x - k.x, o.y - k.y) < o.r * .85 + k.r * .7) { k.hurt = true; k.vx *= 1.8; this.on('shipBump', k); break; }
      if (!k.hurt && !k.done && p > .8) { k.done = true; k.vx *= 1.6; this.count('rescue'); this.on('rescued', k); const i = (k.id * 7) % 3; this.add({ kind: 'power', power: ['comet', 'magnet', this.calm ? 'magnet' : 'shield'][i], free: true, r: 56 * this.small, x: clamp(k.x, 90, this.width - 90), y: k.y + 60, vx: -Math.sign(k.vx) * 90, vy: -330, a: 0, spin: 0, safe: this.t + .25 }); }
      if (p > 1.2) { k.gone = true; this.on('leave', k); }
      return;
    }
    const o = k.target;                // the miner hunts one planet, grabs it and carries it off
    if (k.fled || k.t > 14) { k.y -= 620 * dt; k.x += (k.x < this.width / 2 ? -240 : 240) * dt; }
    else if (k.holding) {
      if (o.gone || o.held !== k) { k.holding = false; k.fled = true; return; }
      k.y -= 135 * dt; o.x = k.x; o.y = k.y + o.r + k.r * 1.5;
      if (o.y < -o.r) { o.gone = true; k.gone = true; this.addLight(RULES.light.stolen); this.on('stolen', { rock: o, ship: k }); return; }
    } else {
      if (!o || o.gone || o.y > 900) k.target = this.rocks.filter(q => isPlanet(q) && !q.gone && !q.held && !q.free && q.y < 800).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0] || null;
      const tx = k.target ? k.target.x : this.width / 2, ty = k.target ? Math.max(90, k.target.y - k.target.r - k.r * 1.5) : 200, dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d / dt, 470);
      k.x += dx / d * v * dt; k.y += dy / d * v * dt;
      if (k.target && d < 24 && k.t > 1) { k.holding = true; k.target.held = k; this.on('grab', { rock: k.target, ship: k }); }
    }
    if (k.y < -200) { k.gone = true; this.on('leave', k); }
  }

  // ---------- Bosses: three rings, and only the glowing one can be cut ----------
  startBoss() {
    const z = ZONES[this.zone % ZONES.length], r = Math.min(185, this.width * .255), rnd = this.random, first = (rnd() - .5) * 1.2;
    const speed = Math.min(.95, .12 + this.zone * .14);
    this.boss = this.add({ kind: 'boss', look: z.boss[0], name: z.boss[1], boss: true, free: true, r, x: this.width / 2, y: 1000 + r * 2, vx: 0, vy: 0, a: 0, spin: 0, t: 0, step: 0, leaving: false,
      rings: [0, 1, 2].map(i => ({ a: first + i * 1.05, spin: speed * (i % 2 ? -1 : 1) * (.7 + rnd() * .6) })) });
    const suns = this.calm ? 0 : this.zone > 2 ? 2 : this.zone > 0 ? 1 : 0;
    for (let i = 0; i < suns; i++) this.add({ kind: 'sun', sun: true, free: true, r: 46 * this.small, x: -200, y: 1300, vx: 0, vy: 0, a: 0, spin: 0, orbit: i * Math.PI });
    this.phase = 'boss'; this.on('boss', this.boss);
  }
  endBoss() {
    for (const k of this.rocks) if (k.orbit !== undefined) { k.orbit = undefined; k.vy = -200; }
    this.boss = null; this.phase = 'waves'; this.zone++; this.eventNo = 0; this.nextEvent = this.clock + RULES.events.first * .7; this.on('zone', this.zone % ZONES.length);
  }
  moveBoss(k, dt) {
    k.t += dt;
    const max = this.calm ? 40 : RULES.boss.seconds;
    if (k.t > max && !k.leaving) { k.leaving = true; this.on('bossGone', k); }
    if (k.leaving) { k.vy += 700 * dt; k.y += k.vy * dt; if (k.y > 1000 + k.r * 2) { k.gone = true; this.on('leave', k); this.endBoss(); } }
    else { const e = 1 - Math.exp(-3.2 * k.t); k.y = lerp(1000 + k.r * 2, 500, e) + Math.sin(k.t * 1.7) * 12; k.x = this.width / 2 + Math.sin(k.t * .8) * Math.min(60, this.width * .04); }
    for (const g of k.rings) g.a += g.spin * dt;
  }

  tick(real) { this.slow = Math.max(0, this.slow - real); this.magnet = Math.max(0, this.magnet - real); }   // power-ups run on real time

  // ---------- Lightspeed: sixty seconds, everything can be cut from any side, and speed is the score ----------
  planDash() {
    const at = this.nextWaveAt, r = this.random, k = at / RULES.dash.seconds, i = this.wave++, n = 1 + (r() < .75 ? 1 : 0) + (r() < .3 + k * .5 ? 1 : 0) + (this.burst > 0 ? 2 : 0), G = RULES.dash.gravity, small = this.small;
    for (let j = 0; j < n; j++) {
      const sun = i > 5 && j > 0 && this.burst <= 0 && r() < .13 + k * .1, kind = sun ? 'sun' : pick({ meadow: 4, isles: 4, gas: 3, ocean: 2.5, frost: 2, candy: 1.4, diamond: .4 }, r()), size = lerp(64, 88, r()) * (sun ? .62 : 1), spin = (r() - .5) * 3;
      if (r() < .32) { const d = r() < .5 ? 1 : -1, v = Math.max(520, this.width * .62); this.add({ kind, sun, free: true, g: G * .55, r: size * small, x: d > 0 ? -90 : this.width + 90, y: 420 + r() * 330, vx: d * v * lerp(.8, 1.2, r()), vy: -420 - r() * 240, a: r() * 3, spin }); }
      else this.spawn({ kind, sun, g: G, lane: (j + r()) / n, drift: r(), size, apex: lerp(520, 840, r()), angle: r() * 3, spin });
    }
    this.nextWaveAt = at + lerp(.52, .34, k) * (this.burst > 0 ? .6 : 1);
  }
  updateDash(dt) {
    const D = RULES.dash;
    if (this.phase === 'final') { this.wait += dt; if (this.wait > .75 && !this.slashed) this.finalCut(); if (this.wait > 2.1) { this.over = true; this.on('over'); } return; }
    this.earth += dt * this.gamma; this.top = Math.max(this.top, this.speed); this.most('speed', Math.floor(this.top * 100));
    if (this.burst > 0) { this.burst -= dt; if (this.burst <= 0) { this.burst = 0; this.light = D.after; this.on('burstEnd'); } }
    else { this.light = Math.max(8, this.light - (D.fade + D.drag * this.speed ** 2) * dt); if (this.light >= D.burstAt) { this.burst = D.burst; this.light = 99.5; this.count('burst'); this.on('burst'); } }
    while (this.t >= this.nextWaveAt) this.planDash();
    this.moveRocks(dt);
    if (this.t >= D.seconds) { this.phase = 'final'; this.wait = 0; this.strokeEnd(); this.finalAngle = -.35; this.on('final'); }
  }
  finalCut() {                         // time stops, one line crosses the sky, then everything comes apart
    this.slashed = true; this.burst = 1; const all = this.rocks.filter(k => !k.sun);
    this.on('finalCut', all.length); for (const k of all) if (!k.gone) this.cut(k, k.a + (k.id % 2 ? .1 : -.1), true); this.burst = 0;
  }

  update(dt) {
    if (this.over) return;
    this.t += dt; if (this.dash) return this.updateDash(dt);
    this.sunFree += dt; this.most('sunFree', Math.floor(this.sunFree)); this.most('time', Math.floor(this.t));
    if (this.phase === 'waves') {
      this.clock += dt;
      while (this.clock >= this.nextWaveAt) this.planWave();
      const now = this.queue.filter(q => q.at <= this.clock); this.queue = this.queue.filter(q => q.at > this.clock); now.forEach(q => this.spawn(q));
      if (this.clock >= startOf(this.zone + 1, this.calm)) {
        this.phase = 'clearing'; this.wait = 0; this.endScene(); for (const q of this.queue) if (!q.event) this.spawn(q); this.queue = [];
        for (const k of this.rocks) { if (k.hover) { k.hover = false; k.vy = -200; } if (k.ship === 'miner') k.fled = true; if (k.held) { k.held = null; k.vy = -60; } }
      }
    } else if (this.phase === 'clearing') { this.wait += dt; if (!this.rocks.length || this.wait > 2.6) this.startBoss(); }
    const ramp = this.clock / RULES.rampSeconds, { start, end, boss } = RULES.drain;
    this.addLight(-(ramp < 1 ? lerp(start, end, ramp) : end + (ramp - 1) * 7) * dt * (this.phase === 'waves' ? 1 : boss));
    this.moveScene(dt); this.moveRocks(dt); this.checkEnd();
  }

  moveRocks(dt) {
    const h = this.scene?.type === 'hole' ? this.scene : null, H = RULES.hole;
    const near = o => { if (!h) return 0; const d = Math.hypot(h.x - o.x, h.y - o.y); return clamp(1 - d / H.reach, 0, 1); };
    const pull = (o, dt) => { if (!h) return; const dx = h.x - o.x, dy = h.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < H.reach) { const f = H.pull * (1 - d / H.reach) / d * dt; o.vx += dx * f; o.vy += dy * f; } };
    for (const l of new Set(this.rocks.map(k => k.link).filter(Boolean))) { l.vy += RULES.gravity * dt; pull(l, dt); l.x += l.vx * dt; l.y += l.vy * dt; l.a = this.magnet > 0 && !l.star ? turnTo(l.a, dt) : l.a + l.spin * dt; }
    for (const k of this.rocks.slice()) {
      if (k.gone) continue;
      if (k.entry && this.t - k.entry.t > .3) k.entry = null;
      if (k.boss) { this.moveBoss(k, dt); continue; }
      if (k.ship) { this.moveShip(k, dt); continue; }
      if (k.hover) { this.moveGiant(k, dt); continue; }
      if (k.held) { if (k.held.gone || !k.held.holding) { k.held = null; k.vy = -80; k.vx = 0; } else { k.a += k.spin * dt * .3; continue; } }
      if (k.orbit !== undefined) { const b = this.boss; k.orbit += dt * 1.1; if (b) { k.x = b.x + Math.cos(k.orbit) * Math.min(b.r * 2.3, this.width / 2 - k.r * 1.2); k.y = b.y + Math.sin(k.orbit) * b.r * 2.1; } continue; }
      if (k.link) { const l = k.link; k.x = l.x + k.side * l.d * Math.cos(l.a); k.y = l.y + k.side * l.d * Math.sin(l.a); k.a = l.a; k.vx = l.vx; k.vy = l.vy; }
      else {
        k.near = k.sun ? 0 : near(k); const d = dt * (1 - H.timeSlow * k.near);       // clocks run slower close to a black hole
        k.vy += k.g * d; if (!k.sun) pull(k, d); k.x += k.vx * d; k.y += k.vy * d; k.a = this.magnet > 0 && !k.sun ? turnTo(k.a, dt) : k.a + k.spin * d;
      }
      if (k.hidden && k.vy > -340) { k.hidden = false; this.on('peek', k); }
      if (k.y > 1010 + k.r * 1.5 && k.vy > 0) {
        k.gone = true;
        if (!k.sun && !k.free) { this.missed++; this.streak = this.row = 0; this.addLight(RULES.light.miss); this.on('miss', k); } else this.on('leave', k);
      }
    }
    this.rocks = this.rocks.filter(k => !k.gone);
  }
  checkEnd() { if (this.light <= 0 && !this.over) { this.over = true; this.on('over'); } }

  // ---------- Swiping ----------
  strokeStart(x, y) { this.stroke = { x, y, chain: 0, last: -9 }; }
  strokeEnd() { this.stroke = null; for (const k of this.rocks) k.entry = null; }
  strokeMove(x, y) {
    const s = this.stroke;
    if (!s || this.over || this.phase === 'final') return;
    const dx = x - s.x, dy = y - s.y, len2 = dx * dx + dy * dy;
    if (len2 < 4) return;
    const P = this.scene;              // a pulsar's beams burn any swipe that crosses them
    if (P?.type === 'pulsar' && P.t > .8 && this.t > this.zapSafe && Math.hypot(x - P.x, y - P.y) > P.r * 1.6 && Game.off(Math.atan2(y - P.y, x - P.x), P.a) < RULES.pulsar.width) {
      this.zapSafe = this.t + .9; this.streak = this.row = 0; this.addLight(RULES.light.zap); this.on('zap', { x, y }); this.checkEnd(); if (this.over) return;
    }
    for (const k of this.rocks.slice()) {
      if (this.t < k.safe || k.gone) continue;
      const R = k.r * (k.sun ? 1 : k.ship ? .85 : k.power ? 1.25 : 1.1), ax = s.x - k.x, ay = s.y - k.y;
      const b = ax * dx + ay * dy, disc = b * b - len2 * (ax * ax + ay * ay - R * R);
      if (disc < 0) continue;
      const q = Math.sqrt(disc), u0 = (-b - q) / len2, u1 = (-b + q) / len2;
      if (u1 < 0 || u0 > 1) continue;
      const from = Math.max(0, u0), to = Math.min(1, u1);
      k.entry ||= { x: ax + dx * from, y: ay + dy * from, t: this.t };
      const ex = ax + dx * to, ey = ay + dy * to, chord = Math.hypot(ex - k.entry.x, ey - k.entry.y), quick = this.dash && !k.sun;
      if (chord > (quick ? this.burst > 0 ? .1 : .6 : 1.3) * R || (u1 <= 1 && chord > (quick ? .3 : .8) * R)) this.cut(k, Math.atan2(ey - k.entry.y || dy, ex - k.entry.x || dx));
      else if (u1 <= 1) k.entry = null;            // only brushed the edge
      if (this.over) break;
    }
    s.x = x; s.y = y;
  }
  remove(k) { k.gone = true; this.rocks = this.rocks.filter(o => o !== k); }
  static off(a, b) { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); }

  cut(k, angle, last = false) {
    if (k.boss) return this.cutBoss(k, angle);
    this.remove(k);
    if (k.sun) {
      if (this.burst > 0) { this.on('sun', { rock: k, blocked: true }); return; }
      if (this.shield) { this.shield = false; this.on('sun', { rock: k, blocked: true }); return; }
      this.streak = this.row = 0; this.sunFree = 0; this.addLight(RULES.light.sun); if (this.dash) this.addSpeed(RULES.dash.sun);
      this.on('sun', { rock: k }); this.checkEnd(); return;
    }
    if (k.ship) {
      const bad = k.ship === 'rescue'; if (bad) { this.streak = this.row = 0; this.addLight(RULES.light.ship); } else { this.score += RULES.minerPoints; this.count('miner'); }
      this.on('shipCut', { rock: k, bad, points: bad ? 0 : RULES.minerPoints }); this.checkEnd(); return;
    }
    if (k.power) {
      if (k.power === 'comet') this.slow = RULES.comet; else if (k.power === 'magnet') this.magnet = RULES.magnet; else this.shield = true;
      this.count('power'); this.on('power', { rock: k, power: k.power }); return;
    }
    const off = Game.off(angle, k.a), grade = off < RULES.perfect ? 'perfect' : off < RULES.clean ? 'clean' : 'rough';
    this.splits++; this.count('split'); this.count('split:' + k.kind); if (k.gold) this.count('gold');
    if (grade === 'perfect') { this.perfects++; this.count('perfect'); this.most('row', ++this.row); } else this.row = 0;
    if (grade === 'rough' && !this.dash) this.streak = 0;
    else this.bestStreak = Math.max(this.bestStreak, ++this.streak);
    const s = this.stroke; let chain = 1, twins = false, assist = false, points;
    if (s) { s.chain = this.t - s.last < RULES.chainGap ? s.chain + 1 : 1; s.last = this.t; chain = s.chain; }
    this.most('chain', chain);
    if (this.dash) {
      points = Math.round(WORLDS[k.kind].value * RULES.points[grade] * this.gamma); this.count('dashSplit'); if (!last) this.addSpeed(RULES.dash.gain[grade]);
    } else {
      this.most('mult', this.multiplier); points = WORLDS[k.kind].value * RULES.points[grade] * this.multiplier;
      if (chain > 1) points += RULES.chainPoints * chain;
      if (k.link) {                    // twins pay extra when one swipe takes both
        const l = k.link, other = this.rocks.find(o => o.link === l);
        if (other) { l.first = s; other.link = null; other.vx = l.vx; other.vy = l.vy; other.spin = l.spin; other.free = false; other.twinOf = l; }
      } else if (k.twinOf && s && k.twinOf.first === s) { twins = true; points += RULES.twinPoints; this.count('twins'); }
      if (k.probe && grade !== 'rough') { assist = true; points += RULES.probePoints; this.count('assist'); }
      this.addLight(RULES.light[grade] + (k.gold ? RULES.light.gold : 0) + (k.kind === 'giant' ? RULES.light.giant : 0));
    }
    this.score += points; if (!this.dash) this.most('score', this.score);
    this.on('split', { rock: k, angle, grade, points, chain, twins, assist, last });
    if (k.kind === 'frost' && !last) for (const d of [-1, 1])
      this.add({ kind: 'moon', free: true, g: k.g, r: k.r * .5, x: k.x + d * k.r * .5, y: k.y, vx: k.vx + d * 190, vy: Math.min(k.vy, 0) * .5 - (this.dash ? 620 : 430), a: d * .6, spin: d * .6, safe: this.t + (this.dash ? .09 : .16) });
  }

  cutBoss(k, angle) {
    k.entry = null; k.safe = this.t + .3;
    if (k.leaving || k.t < .7) return;
    const ring = k.rings[k.step], off = Game.off(angle, ring.a);
    if (off > RULES.boss.clean) {
      const other = k.rings.some((g, i) => i > k.step && Game.off(angle, g.a) < RULES.clean);
      this.streak = this.row = 0; this.addLight(RULES.light.bossWrong); this.on('bossWrong', { rock: k, other }); this.checkEnd(); return;
    }
    const last = ++k.step === 3, perfect = off < RULES.perfect;
    this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); this.most('mult', this.multiplier);
    if (perfect) { this.count('perfect'); this.most('row', ++this.row); } else this.row = 0;
    let points = (perfect ? 90 : 60);
    if (last) { points += RULES.boss.points + RULES.boss.pointsPerZone * this.zone; this.bosses++; this.count('boss'); this.addLight(RULES.light.boss); }
    else k.t = Math.max(.8, k.t - 2);  // every ring buys a little time
    this.score += points; this.most('score', this.score);
    this.on('bossHit', { rock: k, ring: k.step - 1, angle, points, last, grade: perfect ? 'perfect' : 'clean' });
    if (last) { this.remove(k); this.endBoss(); }
  }
}
