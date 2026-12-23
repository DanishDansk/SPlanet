// Three small goals at a time. `run` goals must be met in one run; `total` goals add up over many.
import { save, store } from './save.js';
import { nameOf } from './themes.js';
const LIST = [
  // id, wording ({kind} becomes the theme's own name), what is counted, goal, stardust, needs this many done first
  ['frost5', 'Split 5 {frost} in one run', 'split:frost', 5, 40, 0], ['row5', 'Make 5 perfect splits in a row', 'row', 5, 60, 0], ['x3', 'Reach a ×3 multiplier', 'mult', 3, 40, 0],
  ['s1', 'Score 1,500 in one run', 'score', 1500, 50, 0], ['boss1', 'Beat a boss planet', 'boss', 1, 60, 0], ['chain3', 'Split 3 planets in one swipe', 'chain', 3, 50, 0],
  ['twin1', 'Split both twins in one swipe', 'twins', 1, 50, 0], ['cool45', 'Go 45 seconds without touching a sun', 'sunFree', 45, 50, 0], ['gold2', 'Split 2 golden rings in one run', 'gold', 2, 50, 0],
  ['nova1', 'Cut a dying star before it blows', 'split:giant', 1, 60, 0], ['rescue1', 'Let a rescue ship cross safely', 'rescue', 1, 60, 0], ['lc80', 'Reach 0.80c in Lightspeed', 'speed', 80, 60, 0],
  ['ocean4', 'Split 4 {ocean} in one run', 'split:ocean', 4, 60, 2], ['diamond1', 'Split a {diamond1}', 'split:diamond', 1, 90, 3], ['probe2', 'Send 2 probes on their way in one run', 'assist', 2, 70, 2], ['burst1', 'Hit the speed of light in Lightspeed', 'burst', 1, 140, 5], ['dash200', 'Cut 200 worlds in one Lightspeed run', 'dashSplit', 200, 100, 3],
  ['gas4', 'Split 4 {gas} in one run', 'split:gas', 4, 70, 3], ['x5', 'Reach a ×5 multiplier', 'mult', 5, 80, 3], ['row10', 'Make 10 perfect splits in a row', 'row', 10, 120, 5],
  ['s2', 'Score 6,000 in one run', 'score', 6000, 100, 5], ['boss3', 'Beat 3 bosses in one run', 'boss', 3, 140, 5], ['cool90', 'Go 90 seconds without touching a sun', 'sunFree', 90, 100, 5],
  ['chain4', 'Split 4 planets in one swipe', 'chain', 4, 90, 6], ['s3', 'Score 15,000 in one run', 'score', 15000, 180, 9],
  ['tsplit', 'Split 100 planets', 'split', 100, 80, 0, 1], ['tperf', 'Make 40 perfect splits', 'perfect', 40, 80, 0, 1], ['tpow', 'Catch 6 power-ups', 'power', 6, 60, 0, 1], ['tfind', 'Find 2 surprises', 'find', 2, 60, 0, 1],
  ['tshy', 'Split 8 {shy}', 'split:shy', 8, 70, 1, 1], ['tcandy', 'Split 5 {candy}', 'split:candy', 5, 80, 2, 1], ['tmoon', 'Split 15 {moon}', 'split:moon', 15, 60, 1, 1], ['tminer', 'Stop 3 mining ships', 'miner', 3, 80, 3, 1], ['tjournal', 'Fill 5 journal cards', 'card', 5, 70, 0, 1], ['tdaily', 'Finish a daily run', 'daily', 1, 50, 1, 1],
].map(([id, text, key, goal, dust, after, total]) => ({ id, text, key, goal, dust, after, total: !!total }));
const byId = id => LIST.find(m => m.id === id);

export function deal() {               // keep three goals on the board, never two that count the same thing
  save.missions = save.missions.filter(m => byId(m.id));
  while (save.missions.length < 3) {
    const used = save.missions.map(m => byId(m.id).key), pool = LIST.filter(m => m.after <= save.done && !used.includes(m.key) && !save.last.includes(m.id));
    const m = pool[Math.floor(Math.random() * pool.length)]; if (!m) break; save.missions.push({ id: m.id, have: 0 });
  }
  store();
}
export const board = theme => save.missions.map(s => { const m = byId(s.id); return { ...m, text: m.text.replace(/\{(\w+)\}/, (_, k) => (k === 'diamond1' ? 'diamond planet' : nameOf(k, theme))), have: Math.min(m.goal, s.have), done: s.have >= m.goal }; });
// Called as things happen in a run. Returns goals that were just met.
export function check(stats) {
  const met = [];
  for (const s of save.missions) { const m = byId(s.id); if (s.have >= m.goal) continue; const now = (m.total ? s.base || 0 : 0) + (stats[m.key] || 0); if (now >= m.goal) { s.have = m.goal; met.push(m); save.done++; save.dust += m.dust; save.last = [m.id, ...save.last].slice(0, 6); } else s.have = m.total ? now : Math.max(s.have, now); }
  if (met.length) store();
  return met;
}
export function endRun() {             // clear finished goals and bank the running totals
  save.missions = save.missions.filter(s => s.have < byId(s.id).goal);
  for (const s of save.missions) if (byId(s.id).total) s.base = s.have; else s.have = 0;
  deal();
}
