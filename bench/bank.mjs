// The ghosts, fully read and ready to use, so a visitor of the site never has to read somebody else's log.
// One kill holds some twenty damage dealers: each of them who sits near 50, 75 or 95, or is one of the top five, is kept.
// ghosts/<boss>/<Class-Spec>-<top|95|75|50>.json holds up to five logs. ghosts/index.json says what there is.
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { parsed } from './wcl.mjs';
import { side, plain } from './side.mjs';
import { isConsumable } from './read.mjs';
export const BANDS = { 95: [92, 98], 75: [70, 80], 50: [44, 56] }, KEEP = 5, SHAPE = 2;
const put = (f, x) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f + '.tmp', JSON.stringify(x)); renameSync(f + '.tmp', f); };
const code32 = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); };
const one = s => String(s || '').replace(/\s/g, '');
// rows instead of objects: a third of the size. The site turns them back (unpack in shell.js)
export const pack = s => ({ dur: s.dur, dps: s.dps, A: s.A, d: s.dmg.flat(), c: s.casts.map(c => [c.t, c.c, c.e, c.a, ...(c.tk ? [c.tk] : [])]), o: s.dots, p: s.pos.filter((q, i) => !i || q[0] - s.pos[i - 1][0] > 1).flat(), x: s.died });
export function bankOf(out, now = Date.now) {
  const root = join(out, 'ghosts'), file = join(root, 'index.json'); let I = { v: SHAPE, b: {} }; if (existsSync(file)) try { const o = JSON.parse(readFileSync(file, 'utf8')); if (o.v === 1) { for (const b of Object.values(o.b)) for (const k in b) if (k.startsWith('Mage/')) delete b[k]; o.v = SHAPE; } /* Arcane Missiles were counted wrong */ if (o.v === SHAPE) I = o; } catch { /* made again */ }
  const cell = (boss, sp) => (I.b[boss] = I.b[boss] || {})[sp] = I.b[boss][sp] || {}, path = (boss, sp, g) => join(root, String(boss), sp.replace('/', '-') + '-' + g + '.json');
  // I.b[boss][spec][ghost] = [[code, fight, name code, dps, day], ...]
  const keep = (boss, sp, g, id, s, limit) => { const c = cell(boss, sp), had = c[g] || [], f = path(boss, sp, g); if (had.some(x => x[0] === id[0] && x[1] === id[1] && x[2] === id[2])) return; let L = []; if (existsSync(f)) try { L = JSON.parse(readFileSync(f, 'utf8')); } catch { /* made again */ } L = L.filter(x => had.some(h => h[0] === x.id[0] && h[1] === x.id[1] && h[2] === x.id[2]) && x.id[2] !== id[2]); L.push({ id, ...pack(s), pull: s.pull }); if (limit) L = L.filter(limit).sort((a, b) => b.dps - a.dps); L = L.slice(-KEEP); put(f, L); c[g] = L.map(x => [...x.id, x.dps, x === L[L.length - 1] && !limit ? Math.floor(now() / 864e5) : (had.find(h => h[0] === x.id[0] && h[2] === x.id[2]) || [])[4] || Math.floor(now() / 864e5)]); put(file, I); };
  function add({ code, rep, fi, dmg, casts }, T) {
    const M = rep.masterData, r = { actors: new Map(M.actors.map(a => [a.id, a])), abilities: new Map(M.abilities.map(a => [a.gameID, a])) }, f = { start: fi.startTime, end: fi.endTime, enemies: fi.enemyNPCs || [] }, dead = parsed(rep.dead.data) || [], pull = parsed(rep.pull.data) || [], boss = fi.encounterID, mark = new Map();
    for (const q of (parsed(rep.rankings) || {}).data || []) for (const c of ((q.roles || {}).dps || { characters: [] }).characters || []) mark.set(c.name, c);
    const mine = new Map(); const to = (L, id, e) => { if (!L.has(id)) L.set(id, []); L.get(id).push(e); }; const D = new Map(), C = new Map(); for (const e of dmg) { const a = r.actors.get(e.sourceID); to(D, a && a.petOwner && a.type === 'Pet' ? a.petOwner : e.sourceID, e); } for (const e of casts) to(C, e.sourceID, e);
    for (const a of M.actors) { if (a.type !== 'Player') continue; const n = code32(a.name), c = mark.get(a.name) || (known => known && { spec: known.split('/')[1] })(Object.keys(T[boss] || {}).find(k => k.startsWith(a.subType + '/') && (T[boss][k].l || []).some(x => x[0] === code && x[1] === fi.id && x[2] === n))); if (!c || !c.spec) continue; const sp = a.subType + '/' + one(c.spec), id = [code, fi.id, n], l = ((T[boss] || {})[sp] || {}).l || [], top = l.some(x => x[0] === code && x[1] === fi.id && x[2] === n), band = Object.keys(BANDS).find(b => c.rankPercent >= BANDS[b][0] && c.rankPercent <= BANDS[b][1]); if (!top && !band) continue;
      const have = cell(boss, sp)[band] || []; if (!top && have.length >= KEEP && have.every(h => now() / 864e5 - h[4] < 7)) continue;
      const s = mine.get(a.id) || side(r, f, { id: a.id, name: '', cls: a.subType }, { dmg: D.get(a.id) || [], casts: C.get(a.id) || [], dead }); mine.set(a.id, s); if (s.casts.length + s.dmg.length < 12) continue; if (!top && s.died.length && band !== '50') continue;
      const e = pull.find(x => x.sourceID === a.id), P = new Map(); if (e) for (const u of e.auras || []) { const k = u.name || (r.abilities.get(u.ability) || {}).name || ''; if (u.source === a.id && isConsumable(k)) P.set(plain(k), u.icon || (r.abilities.get(u.ability) || {}).icon || ''); } s.pull = e ? [...P] : null;
      if (top) keep(boss, sp, 'top', id, s, x => l.some(q => q[0] === x.id[0] && q[1] === x.id[1] && q[2] === x.id[2])); if (band) keep(boss, sp, band, id, s); } }
  const has = q => ((cell(q.boss, q.spec).top) || []).some(x => x[0] === q.code && x[1] === q.fight && x[2] === q.who);
  const wanted = (T, bosses, specs) => { const L = []; for (let r = 0; r < 5; r++) for (const boss of bosses.keys()) for (const spec of specs) { const x = (((T[boss] || {})[spec] || {}).l || [])[r]; if (x) L.push({ boss, spec, code: x[0], fight: x[1], who: x[2] }); } return L; };
  const count = () => { const n = { top: 0, 95: 0, 75: 0, 50: 0 }; for (const b of Object.values(I.b)) for (const s of Object.values(b)) for (const g in n) if ((s[g] || []).length) n[g]++; return n; };
  return { add, has, wanted, count, index: I };
}
