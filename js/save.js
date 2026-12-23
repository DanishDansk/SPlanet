// Progress lives in this browser only. If storage is blocked the game still plays.
import { THEMES, FINDS, TRAILS, RINGS } from './themes.js';
import { CARDS } from './journal.js';
const KEY = 'splanet-save-1';
const progress = () => ({ best: 0, fast: 0, far: 0, runs: 0, finds: {}, cards: {}, dust: 0, owned: [], trail: 'classic', ring: 'classic', missions: [], done: 0, last: [], daily: {}, told: {} });
export const save = { ...progress(), theme: 'toy-box', music: true, sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };

// Saved data and pasted codes can say anything, so only known names and sensible numbers get through.
const SHOP = [...Object.keys(THEMES).filter(k => THEMES[k].cost), ...TRAILS.filter(t => t.cost).map(t => 'trail:' + t.id), ...RINGS.filter(t => t.cost).map(t => 'ring:' + t.id)];
const whole = (v, max = 1e9) => (Number.isFinite(+v) ? Math.min(max, Math.max(0, Math.floor(+v))) : 0), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
function clean(raw) {
  const r = obj(raw), out = {}, own = k => Object.prototype.hasOwnProperty.call(r, k);
  for (const k of ['best', 'fast', 'far', 'runs', 'dust', 'done']) if (own(k)) out[k] = whole(r[k]);
  if (own('finds')) { out.finds = {}; for (const f of FINDS) { const n = whole(obj(r.finds)[f.id], 9999); if (n) out.finds[f.id] = n; } }
  if (own('cards')) { out.cards = {}; for (const c of CARDS) if (obj(r.cards)[c.id]) out.cards[c.id] = 1; }
  if (Array.isArray(r.owned)) out.owned = SHOP.filter(id => r.owned.includes(id));
  if (Array.isArray(r.missions)) out.missions = r.missions.slice(0, 3).map(m => ({ id: String(obj(m).id), have: whole(obj(m).have), base: whole(obj(m).base) }));
  if (Array.isArray(r.last)) out.last = r.last.slice(0, 6).map(String);
  if (own('daily') && /^\d{4}-\d\d-\d\d$/.test(obj(r.daily).date)) out.daily = { date: r.daily.date, score: whole(r.daily.score) };
  if (own('told')) { out.told = {}; for (const k of Object.keys(obj(r.told)).slice(0, 40)) out.told[k] = whole(r.told[k], 9); }
  const mine = out.owned || [], has = (list, id, tag) => list.some(t => t.id === id && (!t.cost || mine.includes(tag + id)));
  if (has(TRAILS, r.trail, 'trail:')) out.trail = r.trail; if (has(RINGS, r.ring, 'ring:')) out.ring = r.ring;
  if (Object.keys(THEMES).includes(r.theme) && (!THEMES[r.theme].cost || mine.includes(r.theme))) out.theme = r.theme;
  for (const k of ['music', 'sound', 'calm']) if (typeof r[k] === 'boolean') out[k] = r[k];
  return out;
}
try { Object.assign(save, clean(JSON.parse(localStorage.getItem(KEY)))); } catch { /* start fresh */ }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* nothing to do */ } }
export function resetProgress() { Object.assign(save, progress(), { theme: 'toy-box' }); store(); }
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- Backup codes: progress as a short line of text, with a check so typos are caught ----------
const sum = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
export function makeCode() {
  const s = save, n = v => whole(v).toString(36);
  const body = [n(s.best), n(s.fast), n(s.far), n(s.runs), n(s.dust), n(s.done), FINDS.map(f => (s.finds[f.id] ? f.id + '-' + n(s.finds[f.id]) : '')).filter(Boolean).join('_'), CARDS.filter(c => s.cards[c.id]).map(c => c.id).join('_'), s.owned.join('_'), s.theme, s.trail, s.ring].join('~');
  return `SPLANET1.${body}.${sum(body)}`;
}
export function readCode(text) {       // returns true if the code was good and is now in use
  const m = /^SPLANET1\.([a-z0-9~_:-]*)\.([a-z0-9]+)$/.exec(String(text).replace(/\s+/g, '')); if (!m || sum(m[1]) !== m[2]) return false;
  const p = m[1].split('~'); if (p.length !== 12) return false;
  const n = v => parseInt(v, 36), finds = {}, cards = {};
  for (const f of p[6].split('_')) { const [id, c] = f.split('-'); if (id) finds[id] = n(c); }
  for (const c of p[7].split('_')) if (c) cards[c] = 1;
  Object.assign(save, progress(), clean({ best: n(p[0]), fast: n(p[1]), far: n(p[2]), runs: n(p[3]), dust: n(p[4]), done: n(p[5]), finds, cards, owned: p[8].split('_'), theme: p[9], trail: p[10], ring: p[11] })); store(); return true;
}
