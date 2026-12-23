// Ties it together: screens, input, the frame loop, and what happens on each cut.
import { Game, ZONES, rngFrom, seedOf } from './rules.js';
import { THEMES, FINDS, TRAILS, RINGS, whereIs } from './themes.js';
import { save, store, resetProgress, today, makeCode, readCode } from './save.js';
import { CARDS, card } from './journal.js';
import { GUIDE, LABELS, MODES } from './guide.js';
import * as missions from './missions.js';
import * as stage from './stage.js';
import * as sound from './sound.js';
import { useRing, POWER } from './worlds.js';

const $ = id => document.getElementById(id), body = document.body, { fx } = sound;
const num = n => Math.round(n).toLocaleString('en-US'), DUST = '<svg aria-hidden="true"><use href="#i-dust"/></svg>';
let game = null, screen = 'load', theme = 'toy-box', slowmo = 0, runFinds = [], sinceFind = 0, told = {}, ringHint = false, hits = 0, runDust = 0, runCards = 0, banked = false;

function show(name) {
  screen = body.dataset.screen = name; $(name)?.scrollTo?.(0, 0);
  document.querySelector(`#${name} .big, #${name} .back`)?.focus({ preventScroll: true, focusVisible: false });
}
async function toMenu() {
  bank(); game = null;
  if (theme !== save.theme) { show('load'); await useTheme(save.theme); }   // a theme was only being tried out
  stage.clearAll(); stage.setSky(0, true); stage.drift.speed = .3; stage.heroOn();
  $('dim').style.opacity = 0; quiet(); sound.setMusic('menu'); sound.setLight(100); menuText(); show('menu');
}
function menuText() {
  $('best').textContent = save.best ? `Best score ${num(save.best)}` : '';
  $('dash-note').textContent = save.fast ? `Best ${num(save.fast)}` : '60 seconds';
  $('daily-note').textContent = save.daily.date === today() ? `Today ${num(save.daily.score)}` : 'New today';
  $('open-guide').classList.toggle('dot', !save.told.guide);
  $('open-styles').classList.toggle('dot', [...Object.entries(THEMES).map(([id, t]) => ({ id, ...t })), ...TRAILS.map(t => ({ ...t, id: 'trail:' + t.id })), ...RINGS.map(t => ({ ...t, id: 'ring:' + t.id }))].some(t => t.cost && !save.owned.includes(t.id) && t.cost <= save.dust));
}
function quiet() { toasts.length = 0; for (const id of ['hint', 'zone', 'found', 'boss-bar', 'toast']) $(id).classList.remove('on'); $('pops').replaceChildren(); }

// ---------- Starting and ending a run ----------
function start(mode) {
  bank(); stage.clearAll(); stage.setSky(0, true); quiet(); stage.trail.length = 0; stage.drift.speed = .5;
  runFinds = []; sinceFind = 0; told = {}; slowmo = 0; hits = 0; ringHint = true; runDust = 0; runCards = 0; banked = false;
  body.classList.toggle('calm-mode', mode === 'daydream'); body.classList.toggle('dash-mode', mode === 'dash'); body.classList.remove('burst'); toasts.length = 0;
  game = new Game({ mode, width: stage.gameWidth(), on: handle, random: mode === 'daily' ? rngFrom(seedOf('splanet ' + today())) : Math.random });
  hud(true); sound.setMusic(mode === 'dash' ? 'dash' : 'play'); show('play');
  if (mode === 'dash') { ringHint = false; stage.setSky(3, true); meet('light'); hint('Cut everything. Any direction.', 2400); } else hint('Swipe along the ring');
}
function hint(text, ms = 0) { const h = $('hint'); h.textContent = text; h.classList.add('on'); clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => h.classList.remove('on'), ms); }
function tell(key, text) { if (told[key] || save.told[key] > 1) return; told[key] = 1; save.told[key] = (save.told[key] || 0) + 1; hint(text, 2700); }
function say(text) { const z = $('zone'); z.textContent = text; z.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => z.classList.remove('on'), 1600); }
const toasts = [];                    // shown one after another, never on top of each other
function toast(html) { toasts.push(html); if (!toast.busy) nextToast(); }
function nextToast() { const t = $('toast'), h = toasts.shift(); toast.busy = !!h; if (!h) return; t.innerHTML = h; t.classList.add('on'); setTimeout(() => { t.classList.remove('on'); setTimeout(nextToast, 260); }, toasts.length ? 1300 : 2200); }
function meet(id) { if (save.cards[id] || !card(id)) return; save.cards[id] = 1; store(); game?.count('card'); if (game?.dash) runCards++; else toast(`New journal card: ${card(id).name}`); }
function goals() { for (const m of missions.check(game.stats)) { runDust += m.dust; fx.mission(); toast(`Mission done ${DUST}+${m.dust}`); } }
const EVENTS = { hole: 'Black hole', pulsar: 'Pulsar', eclipse: 'Eclipse', wormhole: 'Wormhole' }, EVENT_TIPS = { hole: 'It bends every path and slows time nearby', pulsar: 'Do not swipe through the beams', eclipse: 'Follow the glowing rings', wormhole: 'In one side, out of the other' };
const TIPS = { comet: 'Time slows down', magnet: 'Every ring lines up', shield: 'Blocks one sun' }, POWERS = { comet: 'Slow time', magnet: 'Magnet', shield: 'Shield' };

const handle = (name, d) => ({
  spawn() {
    stage.spawn(d);
    if (game?.dash) { if (d.sun) tell('dashsun', 'Suns slow you down'); return; }
    if (d.boss) { meet('boss'); return; }
    if (d.kind === 'giant') { fx.boss(); tell('giant', 'Cut the dying star before it blows'); return; }
    if (d.ship) { fx.ship(); meet(d.ship); tell(d.ship, d.ship === 'rescue' ? 'Do not cut the rescue ship. Clear its way' : 'Mining ship! Cut it before it steals a planet'); return; }
    if (d.probe) { meet('probe'); tell('probe', 'A clean cut slings the probe onward'); }
    if (d.link?.star) { meet('binary'); tell('binary', 'Twin stars. Keep clear'); return; }
    if (d.link) meet('twins'); if (d.gold) meet('gold'); if (d.sun) meet('sun');
    if (d.sun) tell('sun', 'Leave the sun alone'); else if (d.gold) tell('gold', 'Golden rings refill your light');
    else if (d.power) tell('power', 'Pop bubbles for a power-up'); else if (d.kind === 'shy') tell('shy', 'Shy planets show their ring at the top'); else if (d.kind === 'rogue') tell('rogue', 'Rogue planets appear at the top'); else if (d.link) tell('twins', 'Swipe along the bridge to split both');
  },
  leave() { stage.drop(d); }, peek() { stage.peek(d); },
  miss() { stage.drop(d); fx.miss(); },
  scene() { stage.openScene(d); (d.type === 'eclipse' ? fx.eclipse : fx.hole)(); meet(d.type); if ((save.told[d.type] || 0) < 2) tell(d.type, EVENT_TIPS[d.type]); else say(EVENTS[d.type]); }, sceneEnd() { stage.closeScene(); },
  boom() { stage.boom(d); fx.sun(); stage.quake(1.4); meet('boom'); pop('Supernova', stage.at(d), 'bad'); navigator.vibrate?.([60, 30, 160]); if (!save.calm) $('flash').animate([{ opacity: .9 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); },
  zap() { fx.zap(); stage.quake(.5); pop('Zapped', stage.at(d), 'bad'); navigator.vibrate?.(60); },
  warp() { fx.warp(); },
  rescued() { fx.power(); pop('Thank you!', stage.at(d), 'good'); goals(); }, shipBump() { fx.wrong(); pop('It got hit', stage.at(d), 'bad'); }, grab() { fx.wrong(); },
  stolen() { stage.drop(d.rock); stage.drop(d.ship); fx.miss(); hint('The miner stole one', 1600); },
  shipCut() { const p = stage.shipHit(d.rock, d.bad); if (d.bad) { fx.wrong(); stage.quake(.6); pop('That was a rescue ship', p, 'bad'); } else { fx.split('clean', 4); pop(`Miner stopped\n+${d.points}`, p, 'good'); goals(); } },
  burst() { body.classList.add('burst'); fx.burst(); say('Speed of light'); stage.quake(.8); goals(); if (!save.calm) $('flash').animate([{ opacity: .7 }, { opacity: 0 }], { duration: 500 }); }, burstEnd() { body.classList.remove('burst'); },
  final() { fx.final(); body.classList.remove('burst'); $('hint').classList.remove('on'); setTimeout(() => { if (game?.phase === 'final') stage.skySlash(.35); }, 420); },
  finalCut() { fx.shatter(); stage.quake(1.2); if (d) say(`${d} at once`); },
  zone() { stage.setSky(d); stage.drift.speed = .5 + d * .25; $('boss-bar').classList.remove('on'); sound.setMusic('play'); setTimeout(() => { if (game && !game.over && screen === 'play') { say(ZONES[d].name); fx.zone(); } }, 900); },
  boss() { say(d.name); $('boss-bar').firstChild.textContent = d.name; $('boss-bar').classList.add('on'); fx.boss(); sound.setMusic('boss'); setTimeout(() => { if (game?.boss === d) tell('boss', 'Cut the glowing ring'); }, 1500); },
  bossGone() { hint('It got away', 1800); },
  bossWrong() { fx.wrong(); pop(d.other ? 'Not that ring yet' : 'Follow the glowing ring', new Point(d.rock), 'bad'); },
  bossHit() {
    if (!d.last) { fx.ring(d.ring); pop(`+${d.points}`, stage.bossRing(d.rock, d.angle), d.grade); stage.quake(.35); return; }
    const p = stage.split(d.rock, d.angle, 'perfect'); fx.won(); stage.quake(1.2); if (!save.calm) slowmo = 1.1; runDust += 15; pop(`+${d.points}`, p, 'perfect'); goals(); navigator.vibrate?.([20, 40, 60]);
    maybeFind({ kind: 'boss' }, p, 'perfect');
  },
  power() { const p = stage.catchPower(d.rock); fx.power(); meet(d.power); pop(TIPS[d.power], p, 'good'); goals(); },
  sun() {
    const p = stage.nova(d.rock); if (d.blocked && game.dash) { fx.slash(3); return; } if (d.blocked) { fx.power(); pop('Blocked', p, 'good'); return; }
    fx.sun(); stage.quake(1); pop(game.dash ? 'Slowed down' : 'Too hot', p, 'bad'); navigator.vibrate?.(120);
    if (!save.calm) $('flash').animate([{ opacity: .85 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  },
  split() {
    const { rock, grade, points, chain, angle, twins, assist } = d, p = stage.split(rock, angle, grade, game.dash); meet(rock.kind);
    if (game.dash) { if (!d.last) { fx.slash(game.streak); if (grade === 'perfect' || rock.kind === 'diamond') pop(`+${num(points)}`, p, grade); } return; }
    if (ringHint) { ringHint = false; $('hint').classList.remove('on'); if (grade === 'rough') hint('Closer to the ring scores more', 2400); }
    fx.split(grade, game.streak, Math.max(.6, rock.r / 80)); if (rock.gold) fx.gold();
    if (grade === 'perfect') navigator.vibrate?.(12);
    const word = twins ? 'Both twins' : assist ? 'Gravity assist' : rock.kind === 'giant' ? 'Just in time' : rock.kind === 'diamond' ? 'Diamond' : chain > 2 ? `${chain} in one swipe` : grade === 'perfect' ? 'Perfect' : '';
    pop(`${word ? word + '\n' : ''}+${points}`, p, grade);
    const m = game.multiplier; if (m > hits) { if (hits) { fx.step(m); if (!save.calm) slowmo = Math.max(slowmo, .28); } hits = m; } else if (m < hits) hits = m;
    if (grade !== 'rough') maybeFind(rock, p, grade);
    goals();
  },
  over() { finish(); },
})[name]?.();
class Point { constructor(k) { const w = stage.gameWidth() / 100; this.x = k.x / 100 - w / 2; this.y = 5 - (k.y - k.r) / 100; } }

// A clean cut sometimes has something hiding in the core.
const fits = f => (!f.theme || f.theme === theme);
function maybeFind(rock, p, grade) {
  sinceFind++;
  const kind = rock.gold ? 'gold' : rock.kind, pool = FINDS.filter(f => fits(f) && (f.from === kind || (f.from === 'any' && kind !== 'boss' && (!f.perfect || grade === 'perfect')))); if (!pool.length) return;
  const have = Object.keys(save.finds).length, first = have === 0 && sinceFind >= 4;
  const chance = kind === 'boss' ? .7 : kind === 'moon' ? .03 : kind === 'gold' ? .3 : kind === 'candy' || kind === 'shy' ? .22 : sinceFind > 7 ? .16 : .03;
  if (!first && Math.random() > chance) return;
  const fresh = pool.filter(f => !save.finds[f.id]), from = fresh.length && Math.random() < .8 ? fresh : pool, f = from[Math.floor(Math.random() * from.length)];
  sinceFind = 0; const isNew = !save.finds[f.id]; save.finds[f.id] = (save.finds[f.id] || 0) + 1; runDust += isNew ? 20 : 5; store(); game.count('find'); goals();
  if (isNew) runFinds.push(f.name);
  stage.showFind(f.id, p); fx.find(); if (!save.calm) slowmo = Math.max(slowmo, .7);
  const box = $('found'); box.children[0].textContent = f.name; box.children[1].textContent = isNew ? 'New in your album' : `Found ${save.finds[f.id]} times`;
  box.classList.add('on'); clearTimeout(maybeFind.t); maybeFind.t = setTimeout(() => box.classList.remove('on'), 1800);
}
// Pay out a run once, whether it ended or was left early. Mission stardust is already paid.
function bank() {
  if (!game || banked) return 0; banked = true;
  const earned = Math.round((game.perfects + (game.splits - game.perfects) * .4) * (game.calm ? .4 : game.dash ? .3 : 1)) + game.bosses * 15 + runFinds.length * 20;
  save.dust += earned; missions.endRun(); store(); return earned;
}
function finish() {
  const g = game, best = g.dash ? g.score > save.fast : !g.calm && g.score > save.best; save.runs++;
  if (g.mode === 'daily') { g.count('daily'); goals(); if (save.daily.date !== today() || g.score > save.daily.score) save.daily = { date: today(), score: g.score }; }
  if (best) save[g.dash ? 'fast' : 'best'] = g.score; if (g.dash) { g.stats.speed = Math.floor(g.top * 100); goals(); } if (!g.calm && !g.dash) save.far = Math.max(save.far, g.distance);
  const fromMissions = runDust - g.bosses * 15 - runFinds.length * 20, earned = bank() + Math.max(0, fromMissions);
  quiet(); fx.over(); sound.setMusic('menu'); sound.setLight(100);
  $('over-title').textContent = g.calm ? 'Nice daydream' : g.dash ? 'Lightspeed' : g.mode === 'daily' ? 'Daily run' : 'Lights out';
  $('final').textContent = num(g.score);
  $('record').textContent = g.calm ? '' : best ? 'New best score' : g.mode === 'daily' ? `Best today ${num(save.daily.score)}` : `Best ${num(g.dash ? save.fast : save.best)}`;
  $('earned').lastChild.textContent = `+${num(earned)} stardust`;
const clock = t => `${Math.floor(t / 60)} min ${Math.round(t % 60)} s`;
  const rows = g.dash ? [['Worlds cut', num(g.splits)], ['Cuts per second', (g.splits / Math.max(1, Math.min(60, g.t))).toFixed(1)], ['Top speed', `${g.top >= .985 ? '0.99+' : g.top.toFixed(2)}c`], ['Time on your clock', clock(Math.min(60, g.t))], ['Time on Earth', clock(g.earth)]] : [['Perfect splits', `${g.perfects} of ${g.splits}`], ['Bosses beaten', g.bosses], ['Longest streak', g.bestStreak], ['Distance', `${num(g.distance)} light-years`]];
  $('facts').innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('s-note').textContent = g.dash ? 'Moving clocks run slow. That is real physics, and it set your score.' : '';
  $('s-finds').textContent = runFinds.length ? `Added to your album: ${runFinds.join(', ')}` : runCards ? `${runCards} new journal ${runCards === 1 ? 'card' : 'cards'}` : '';
  $('copy').hidden = g.mode !== 'daily'; $('copy').textContent = 'Copy result';
  setTimeout(() => { if (game === g) { show('over'); $('dim').style.opacity = 0; } }, 900);
}
function pause() { if (screen !== 'play' || game.over) return; $('quit').textContent = game.calm ? 'Finish' : 'Main menu'; goalList($('pause-goals')); $('toast').classList.remove('on'); game.strokeEnd(); show('pause'); sound.hush(true); }
function resume() { sound.hush(false); show('play'); last = performance.now(); }

// ---------- Score and floating words ----------
let shown = {};
function hud(force) {
  const g = game, s = { score: num(g.score), times: g.dash ? `×${g.gamma.toFixed(1)}` : g.multiplier > 1 ? `×${g.multiplier}` : '', light: Math.round(g.light) };
  if (force || s.score !== shown.score) $('score').textContent = s.score;
  if (force || s.times !== shown.times) $('times').textContent = s.times;
  if (force || s.light !== shown.light) { $('fill').style.width = s.light + '%'; $('light').setAttribute('aria-valuenow', s.light); $('light').classList.toggle('low', !g.dash && s.light < 30); if (g.dash) { $('speed').textContent = `${g.speed >= .985 ? '0.99' : g.speed.toFixed(2)}c`; stage.setSpeed(g.phase === 'final' ? 0 : g.speed); } $('dim').style.opacity = g.calm || g.dash ? 0 : Math.max(0, (35 - s.light) / 35) * .8; sound.setLight(g.dash ? 100 : s.light); }
  const on = [g.slow > 0 && ['comet', g.slow / 5], g.magnet > 0 && ['magnet', g.magnet / 6], g.shield && ['shield', 1]].filter(Boolean); s.on = on.map(o => o[0]).join();
  if (g.dash) { const t = g.phase === 'final' ? 'Time' : g.burst > 0 ? `Speed of light ${Math.ceil(g.burst)}` : `${Math.ceil(g.left)} s left`; if (force || t !== shown.time) $('powers').innerHTML = `<span>${t}</span>`; s.time = t; shown = s; return; }
  if (force || s.on !== shown.on) $('powers').innerHTML = on.map(([k]) => `<span style="--c:${POWER[k]}">${POWERS[k]}<i></i></span>`).join('');
  on.forEach(([, k], i) => { $('powers').children[i].lastChild.style.width = k * 100 + '%'; });
  if (g.boss) $('boss-bar').lastElementChild.firstChild.style.width = Math.max(0, 1 - g.boss.t / (g.calm ? 40 : 16)) * 100 + '%';
  shown = s;
}
function pop(text, p, kind) {
  const e = document.createElement('p'), [x, y] = stage.toScreen(p); e.className = 'pop ' + kind; e.textContent = text; e.style.whiteSpace = 'pre'; $('pops').append(e);
  if ($('pops').childElementCount > 9) $('pops').firstChild.remove();
  const w = e.offsetWidth, h = e.offsetHeight, X = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)), Y = Math.max(90, Math.min(innerHeight - h - 10, y - h / 2)), at = (dy, s) => `translate(${X}px,${Y + dy}px) scale(${s})`;
  e.animate([{ opacity: 0, transform: at(0, .5) }, { opacity: 1, transform: at(-6, 1.1), offset: .16 }, { opacity: 1, transform: at(-22, 1), offset: .7 }, { opacity: 0, transform: at(-46, 1) }], { duration: 750, easing: 'ease-out' }).onfinish = () => e.remove();
}

// ---------- Swiping with a mouse or finger ----------
let finger = null, from = null, swish = 0;
addEventListener('pointerdown', e => {
  sound.wake(); if (finger !== null || e.target.closest('button,input,label,.card')) return;
  finger = e.pointerId; from = { x: e.clientX, y: e.clientY }; stage.trail.length = 0; if (screen === 'play') game.strokeStart(...stage.toGame(e.clientX, e.clientY));
});
addEventListener('pointermove', e => {
  if (e.pointerId !== finger) return; const list = e.getCoalescedEvents?.() || [], now = performance.now();
  for (const c of list.length ? list : [e]) {
    const p = { x: c.clientX, y: c.clientY }, d = Math.hypot(p.x - from.x, p.y - from.y);
    if (screen === 'play') { if (!game.stroke) game.strokeStart(...stage.toGame(from.x, from.y)); game.strokeMove(...stage.toGame(p.x, p.y)); } else if (screen === 'menu') stage.sliceHero(from, p);
    stage.trail.push({ ...p, t: now }); from = p; if (d > innerHeight * .05 && now - swish > 260) { swish = now; fx.swish(); }
  }
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === finger) { finger = null; game?.strokeEnd(); } });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.key !== 'Escape' && e.key !== 'p') return; if (screen === 'play') pause(); else if (screen === 'pause') resume(); else if (['album', 'missions', 'styles', 'settings', 'guide'].includes(screen)) back(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.hush(true); } else if (screen !== 'pause' && !(screen === 'guide' && guideFrom === 'pause')) sound.hush(false); });
addEventListener('blur', () => { if (screen === 'play') pause(); });

// ---------- Panels ----------
const back = () => { if (screen === 'guide' && guideFrom === 'pause') { show('pause'); return; } menuText(); show('menu'); };
function goalList(ul) { ul.innerHTML = missions.board(theme).map(m => `<li><span class="${m.done ? 'done' : ''}">${m.text}</span><span class="dust">${DUST}${m.dust}</span>${m.goal > 1 ? `<div class="bar"><i style="width:${m.have / m.goal * 100}%"></i></div><small>${num(m.have)} of ${num(m.goal)}</small>` : ''}</li>`).join(''); }
let page = 'finds';
function openAlbum() {
  $('album-tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === page)); $('finds').replaceChildren(); $('journal').replaceChildren();
  if (page === 'journal') {
    const n = CARDS.filter(c => save.cards[c.id]).length; $('album-note').textContent = n === CARDS.length ? 'Your journal is full.' : `${n} of ${CARDS.length} cards. Meet something new to fill one in.`;
    $('journal').innerHTML = CARDS.map(c => { const k = save.cards[c.id]; return `<li class="${k ? '' : 'hid'}"><svg viewBox="0 0 64 64" aria-hidden="true">${c.art}</svg><span><b>${k ? c.name : 'Not met yet'}</b>${k ? c.fact : c.hint}</span></li>`; }).join('');
    if (screen !== 'album') show('album'); return;
  }
  const n = FINDS.filter(f => save.finds[f.id]).length;
  $('album-note').textContent = n === FINDS.length ? 'You found everything.' : `${n} of ${FINDS.length} found. Clean cuts sometimes reveal a surprise in the core.`;
  $('finds').innerHTML = FINDS.map(f => { const k = save.finds[f.id]; return `<li class="${k ? '' : 'hid'}"><canvas width="220" height="220" data-id="${f.id}"></canvas>${k ? `<b>${f.name}</b><small>${f.note}${k > 1 ? ` Found ${k} times.` : ''}</small>` : `<b>Not found yet</b><small>${whereIs(f, theme)}</small>`}</li>`; }).join('');
  if (screen !== 'album') show('album'); stage.drawAlbum([...$('finds').querySelectorAll('canvas')].map(canvas => ({ canvas, id: canvas.dataset.id, found: !!save.finds[canvas.dataset.id] })));
}
$('album-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fx.tap(); page = b.dataset.tab; openAlbum(); } });
// How to play: pictures are drawn one at a time, so the screen opens at once.
let part = 'basics', guideFrom = 'menu', drawing = 0;
const SIGNS = { slash: '<path d="M5 13l5 5L19 7"/>', fast: '<path d="M13 3L6 13h6l-1 8 7-11h-6z" fill="currentColor"/>', no: '<path d="M6 6l12 12M18 6L6 18"/>', watch: '<path d="M12 5v9M12 18.5v.5"/>' };
function openGuide() {
  $('guide-tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === part)); save.told.guide = 1; store();
  $('guide-list').innerHTML = GUIDE[part].map(g => `<li><canvas width="320" height="220" data-pic="${g.pic}"></canvas><span>${g.do ? `<em class="${g.do}"><svg viewBox="0 0 24 24" aria-hidden="true">${SIGNS[g.do]}</svg>${LABELS[g.do]}</em>` : ''}<b>${g.name}</b>${g.text}</span></li>`).join('');
  $('guide-modes').innerHTML = part === 'basics' ? `<h3>Ways to play</h3><dl>${MODES.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : '';
  if (screen !== 'guide') show('guide'); else $('guide').scrollTo(0, 0);
  const run = ++drawing, list = [...$('guide-list').querySelectorAll('canvas')]; (function next() { const c = list.shift(); if (!c || run !== drawing || screen !== 'guide') return; stage.portrait(c, c.dataset.pic); setTimeout(next); })();
}
$('guide-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fx.tap(); part = b.dataset.tab; openGuide(); } });
let tab = 'themes';
const SETS = { themes: { list: Object.entries(THEMES).map(([id, t]) => ({ id, ...t })), key: 'theme', own: '' }, trails: { list: TRAILS, key: 'trail', own: 'trail:' }, rings: { list: RINGS, key: 'ring', own: 'ring:' } };
function openStyles() {
  const { list, key, own } = SETS[tab]; $('dust').textContent = num(save.dust);
  $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  $('goods').innerHTML = list.map(g => {
    const mine = !g.cost || save.owned.includes(own + g.id), on = save[key] === g.id, short = g.cost - save.dust;
    const act = on ? '<button disabled>In use</button>' : mine ? `<button data-use="${g.id}">Use</button>` : `<button class="buy" data-buy="${g.id}" ${short > 0 ? 'disabled' : ''} aria-label="Buy ${g.name} for ${g.cost} stardust">${DUST}${g.cost}</button>`;
    return `<li class="${on ? 'on' : ''}">${tab === 'themes' ? `<img src="img/${g.id}.jpg" alt="" width="360" height="240">` : `<canvas width="${tab === 'rings' ? 220 : 240}" height="${tab === 'rings' ? 220 : 160}" class="${tab === 'rings' ? 'sq' : ''}" data-id="${g.id}"></canvas>`}<span><b>${g.name}</b>${g.about ? `<small>${g.about}</small>` : ''}</span><div class="acts">${act}${tab === 'themes' && !mine ? `<button data-try="${g.id}">Try one run</button>` : ''}</div></li>`;
  }).join('');
  if (screen !== 'styles') show('styles');
  $('goods').querySelectorAll('canvas').forEach(c => (tab === 'rings' ? stage.drawRing(c, c.dataset.id) : stage.sampleTrail(c, c.dataset.id)));
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fx.tap(); tab = b.dataset.tab; openStyles(); } });
async function wear(id) {
  const { key } = SETS[tab]; save[key] = id; store();
  if (key === 'theme') { show('load'); await useTheme(id); } else if (key === 'trail') stage.useTrail(id); else { useRing(id); stage.heroOn(); }
}
$('goods').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const { list, own } = SETS[tab];
  if (b.dataset.try) { fx.tap(); show('load'); await useTheme(b.dataset.try); start('voyage'); return; }
  const id = b.dataset.buy || b.dataset.use;
  if (b.dataset.buy) { const g = list.find(x => x.id === id); if (save.dust < g.cost) return; save.dust -= g.cost; save.owned.push(own + id); fx.buy(); } else fx.tap();
  await wear(id); openStyles();
});
async function useTheme(id) {
  theme = id; document.documentElement.dataset.themeName = id; document.querySelector('meta[name=theme-color]').content = THEMES[id].skies[0]; sound.setSoundTheme(id);
  $('load-fill').style.width = 0; await stage.setTheme(id, k => { $('load-fill').style.width = k * 100 + '%'; }); stage.heroOn();
}
async function copyResult() {
  const g = game, d = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), text = `Splanet daily run, ${d}\n${num(g.score)} points\n${g.perfects} perfect splits, ${g.bosses} ${g.bosses === 1 ? 'boss' : 'bosses'} beaten`;
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying is blocked here'; }
}
let asked = false;
const on = (id, f) => $(id).addEventListener('click', () => { fx.tap(); f(); });
on('play', () => start('voyage')); on('dash', () => start('dash')); on('daily', () => start('daily')); on('daydream', () => start('daydream')); on('again', () => start(game.mode)); on('to-menu', toMenu); on('copy', copyResult);
on('pause-button', pause); on('resume', resume); on('restart', () => { sound.hush(false); start(game.mode); });
on('quit', () => { sound.hush(false); if (game.calm && game.splits) { game.over = true; show('play'); finish(); } else toMenu(); });
on('open-guide', () => { guideFrom = 'menu'; openGuide(); }); on('pause-guide', () => { guideFrom = 'pause'; openGuide(); });
on('open-missions', () => { goalList($('mission-list')); show('missions'); }); on('open-album', openAlbum); on('open-styles', openStyles);
on('open-settings', () => { asked = false; $('reset').textContent = 'Erase progress'; $('code').value = ''; $('code-note').textContent = ''; for (const k of ['music', 'sound', 'calm']) $('set-' + k).checked = save[k]; show('settings'); });
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => { fx.tap(); back(); }));
for (const k of ['music', 'sound', 'calm']) $('set-' + k).addEventListener('change', e => { save[k] = e.target.checked; store(); sound.levels(); stage.setCalm(save.calm); });
on('reset', async () => { if (!asked) { asked = true; $('reset').textContent = 'Tap again to erase everything'; return; } resetProgress(); missions.deal(); asked = false; stage.useTrail('classic'); useRing('classic'); show('load'); await useTheme('toy-box'); show('settings'); $('reset').textContent = 'Progress erased'; });
on('copy-code', async () => { const c = makeCode(); try { await navigator.clipboard.writeText(c); $('code-note').textContent = 'Copied. Paste it somewhere safe.'; } catch { $('code').value = c; $('code').select(); $('code-note').textContent = 'Your code is in the box. Copy it from there.'; } });
on('use-code', async () => {
  if (!$('code').value.trim()) { $('code-note').textContent = 'Paste a code into the box first.'; return; }
  if (!readCode($('code').value)) { $('code-note').textContent = 'That code is not complete. Copy the whole line and try again.'; return; }
  missions.deal(); stage.useTrail(save.trail); useRing(save.ring); show('load'); await useTheme(save.theme); show('settings'); $('code').value = ''; $('code-note').textContent = 'Progress restored.';
});
stage.whenHeroCut(() => { if (screen === 'menu') fx.split('clean', 3); });

// ---------- Frame loop ----------
let last = 0;
function tick(raw) {
  const dt = Math.min(raw, .05); let use = dt;
  const still = screen === 'pause' || (screen === 'guide' && guideFrom === 'pause'); if (still) use = 0;
  if (screen === 'play' && game) {
    if (slowmo > 0) { slowmo -= dt; use = dt * .35; }
    if (game.dash && game.phase === 'final' && !game.slashed) { game.update(dt); use = dt * .04; stage.setSpeed(0); }
    if (game.slow > 0) use *= .5;
    game.tick(dt); game.width = stage.gameWidth(); if (use !== dt * .04) game.update(use); if (game && screen === 'play') { stage.follow(game.rocks, use); hud(); }
    if ((tick.n = (tick.n || 0) + 1) % 30 === 0 && !game.over) goals();
  }
  stage.step(use, still ? 0 : dt);
}
function frame(now) { const raw = (now - last) / 1000; last = now; tick(raw); stage.render(now); if (raw < .5 && !document.hidden) stage.watch(raw); requestAnimationFrame(frame); }

(async () => {
  try { stage.init(); } catch (e) { $('load').classList.add('fail'); $('load-text').textContent = 'Splanet needs WebGL, and this browser has it turned off. Try another browser or turn on hardware acceleration.'; throw e; }
  const mine = THEMES[save.theme] && (!THEMES[save.theme].cost || save.owned.includes(save.theme)); if (!mine) save.theme = 'toy-box';
  stage.setCalm(save.calm); stage.useTrail(save.trail); useRing(save.ring); missions.deal(); await useTheme(save.theme); toMenu();
  requestAnimationFrame(t => { last = t; frame(t); });
})();
