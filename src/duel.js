// Two Warcraft Logs fights of the same boss -> one race. Pure functions, no page code.
// The ghost is put in your gear: every hit and tick counts as YOUR average for that spell, so gear, crits and luck drop out.
export const KEYS = ['corruption', 'baneOfAgony', 'siphonLife', 'wrack', 'shadowBolt', 'other'];
const DOT = ['corruption', 'baneOfAgony', 'siphonLife'], FULL = 6, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const kind = k => KEYS.includes(k) ? k : 'other';
const near = (L, t) => { let lo = 0, hi = L.length; while (lo < hi) { const m = (lo + hi) >> 1; if (L[m][0] <= t) lo = m + 1; else hi = m; } return lo; };
export const at = (L, t) => { if (!L.length) return null; const i = near(L, t); if (!i) return L[0].slice(1); if (i === L.length) return L[i - 1].slice(1); const a = L[i - 1], b = L[i], q = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 1; return a.slice(1).map((v, k) => v + (b[k + 1] - v) * q); };

// what one Warlock did: casts with their ticks, DoT windows, damage events, path
export function side(rec, raw) {
  const own = rec.dmg.filter(d => !(d.hit === 'miss' || d.hit === 'resist')), W = own.filter(d => d.key === 'wrack' && d.pet == null).map(d => d.t), casts = rec.casts.filter(c => c.t >= -1 && c.status !== 'stopped' && !c.offGcd), out = [];
  casts.forEach((c, i) => { const next = casts[i + 1] ? casts[i + 1].t : rec.dur, ch = c.key === 'wrack' && !c.missed, tk = ch ? W.filter(t => t > c.t + .2 && t <= Math.min(next + .15, c.t + 7)) : [];
    out.push({ t: r2(c.t), e: r2(ch ? Math.min(next, tk.length ? Math.max(tk[tk.length - 1], Math.min(next, c.t + 6)) : c.end || next) : Math.max(c.end || c.t, c.t + 1.4)), k: c.key, n: ch ? tk.length : null, tk: tk.map(r2), miss: c.missed ? 1 : 0, mana: c.mana ?? null }); });
  const dots = {}; for (const k of DOT) { const L = rec.debuffs.filter(d => d.key === k && d.target && d.target.boss).flatMap(d => d.intervals).map(v => [r1(Math.max(0, v.start)), r1(Math.min(rec.dur, v.end))]).sort((a, b) => a[0] - b[0]), M = []; for (const v of L) { const z = M[M.length - 1]; if (z && v[0] <= z[1] + .05) z[1] = Math.max(z[1], v[1]); else M.push(v); } dots[k] = M; }
  const S = rec.start, me = rec.player.id, P = []; for (const e of [...(raw.Casts || []), ...(raw.raid || [])]) if (e.sourceID === me && e.resourceActor === 1 && isFinite(e.x) && e.timestamp >= S - 3000 && e.timestamp <= S + rec.dur * 1000 + 500) P.push([r1((e.timestamp - S) / 1000), e.x / 100, e.y / 100]); P.sort((a, b) => a[0] - b[0]);
  return { name: rec.player.name, dur: r1(rec.dur), dps: Math.round(rec.dps), casts: out, dots, dmg: own.map(d => [r2(d.t), d.pet != null ? 5 : KEYS.indexOf(kind(d.key)), Math.round(d.amount)]), pos: P.filter((p, i) => !i || p[0] - P[i - 1][0] > .15).map(p => p.map(r1)), died: (rec.deaths || []).map(d => [r1(d.t), r1(d.until)]) };
}
export function room(rec, raw, rep) { const S = rec.start, me = rec.player.id, B = {}, H = [], ids = new Set(rec.bosses.map(b => b.id)); for (const e of raw.DamageDone || []) if (e.resourceActor === 2 && ids.has(e.targetID) && isFinite(e.x)) { const t = (e.timestamp - S) / 1000; if (t < 0 || t > rec.dur) continue; (B[e.targetID] = B[e.targetID] || []).push([r1(t), e.x / 100, e.y / 100]); if (e.maxHitPoints) H.push([r1(t), r1(100 * e.hitPoints / e.maxHitPoints)]); }
  const thin = (L, g) => L.sort((a, b) => a[0] - b[0]).filter((p, i, A) => !i || p[0] - A[i - 1][0] >= .1).reduce((o, p) => { const z = o[o.length - 1]; if (!z || p[0] - z[0] >= g) o.push(p.map(r1)); return o; }, []);
  const bosses = Object.entries(B).sort((a, b) => b[1].length - a[1].length).slice(0, 4).map(([id, L]) => ({ name: (rec.bosses.find(b => b.id === +id) || {}).name || '', pos: thin(L, 1) }));
  const R = {}; for (const e of raw.raid || []) if (e.sourceID !== me && e.resourceActor === 1 && isFinite(e.x)) { const a = rep.actors.get(e.sourceID), t = (e.timestamp - S) / 1000; if (!a || a.type !== 'Player' || t < -2 || t > rec.dur) continue; (R[e.sourceID] = R[e.sourceID] || { c: a.subType, pos: [] }).pos.push([r1(t), e.x / 100, e.y / 100]); }
  return { bosses, hp: thin(H, 1.5), raid: Object.values(R).filter(p => p.pos.length > 3).map(p => ({ c: p.c, pos: thin(p.pos, 1.6) })) }; }

const LINE = { cut: ['Wrack cut short', 'Hold it until tick 4.'], idle: ['Nothing cast', 'Moving? Refresh a DoT or Life Tap.'], early: ['Refreshed too early', 'Let the last ticks land first.'], corruption: ['Corruption fell off', 'Back up before the next Wrack.'], baneOfAgony: ['Agony fell off', 'Put it straight back.'], siphonLife: ['Siphon Life fell off', 'Slip it in between Wracks.'], dead: ['You died', 'Nothing costs more.'], other: ['The ghost pulled ahead', 'It simply fit in more ticks.'] };
export const lines = LINE;
const up = (L, a, b) => L.reduce((s, v) => s + Math.max(0, Math.min(b, v[1]) - Math.max(a, v[0])), 0);

// Wracks stopped before tick 4 with nothing to refresh: Corruption or Agony had not run out
export const cuts = (s, T) => s.casts.filter(c => c.k === 'wrack' && c.n != null && c.t < T && c.n < 4 && !['corruption', 'baneOfAgony'].some(k => s.dots[k].some(v => v[1] <= c.e + .3 && v[1] >= c.t)));

export function duel(you, ghost, room, boss) {
  const T = Math.min(you.dur, ghost.dur), sum = KEYS.map(() => [0, 0]), gs = KEYS.map(() => [0, 0]); you.dmg.forEach(d => { sum[d[1]][0] += d[2]; sum[d[1]][1]++; }); ghost.dmg.forEach(d => { gs[d[1]][0] += d[2]; gs[d[1]][1]++; });
  let a = 0, b = 0; KEYS.forEach((k, i) => { if (sum[i][1] && gs[i][1] && i < 5) { a += sum[i][0] / sum[i][1] * gs[i][1]; b += gs[i][0]; } }); const gear = b ? a / b : 1, avg = KEYS.map((k, i) => sum[i][1] && i !== 5 ? sum[i][0] / sum[i][1] : gs[i][1] ? gs[i][0] / gs[i][1] * gear : 0);
  const curve = (d, f) => { const o = []; let c = 0, j = 0; const L = d.slice().sort((x, y) => x[0] - y[0]); for (let t = 0; t <= T + 1e-6; t += .5) { while (j < L.length && L[j][0] <= t) { c += f(L[j]); j++; } o.push(c); } return o; };
  const yc = curve(you.dmg, d => d[1] === 5 ? d[2] : avg[d[1]]), gc = curve(ghost.dmg, d => d[1] === 5 ? d[2] * gear : avg[d[1]]), n = yc.length, delta = yc.map((v, i) => Math.round(v - gc[i])), sd = you.dmg.filter(d => d[0] <= T).reduce((s, d) => s + d[2], 0) / T;
  // seconds behind: how long ago the ghost had what you have now
  const sec = yc.map((v, i) => { const ahead = v >= gc[i], X = ahead ? yc : gc, val = ahead ? gc[i] : v; let j = i; while (j > 0 && X[j] > val) j--; const q = X[j + 1] > X[j] ? (val - X[j]) / (X[j + 1] - X[j]) : 0; return r1((ahead ? 1 : -1) * (i - j - Math.min(1, q)) / 2); });
  // where it went: each cause priced in ticks you did not get, at your own averages
  const good = m => m.casts.filter(c => c.k === 'wrack' && c.n != null && c.t < T), GW = good(ghost), gt = GW.length ? GW.reduce((s, c) => s + c.n, 0) / GW.length : 4.5, per = k => ({ corruption: 3, baneOfAgony: 2, siphonLife: 3 })[k], ev = [];
  for (const c of cuts(you, T)) ev.push({ t: c.e, a: c.t, k: 'cut', n: c.n, v: Math.max(0, Math.min(gt, 5) - c.n) * avg[3] * .55 });
  for (const k of DOT) { let z = 0; for (const v of [...you.dots[k], [T, T]]) { if (v[0] - z > (z ? 1.2 : 6) && v[0] <= T + .01) { const g = up(ghost.dots[k], z, v[0]) / (v[0] - z); ev.push({ t: Math.min(v[0], z + 6), a: z, b: v[0], k, n: r1(v[0] - z), v: Math.max(.35, g) * (v[0] - z) / per(k) * avg[KEYS.indexOf(k)] }); } z = Math.max(z, v[1]); } }
  const C = you.casts; let e = 0; for (const c of [...C, { t: T }]) { const g = Math.min(c.t, T) - e, dead = you.died.some(d => d[0] <= Math.min(c.t, T) && d[1] >= e); if (g > (e ? 1.6 : 3) && e < T) ev.push({ t: e + Math.min(g, 5), a: e, b: Math.min(c.t, T), k: dead ? 'dead' : 'idle', n: r1(g), v: (dead ? 1 : .6) * g * (sd * .75) }); e = Math.max(e, c.e || c.t); }
  const tot = {}; ev.forEach(x => { tot[x.k] = (tot[x.k] || 0) + x.v; }); const gap = Math.max(0, gc[n - 1] - yc[n - 1]), all = Object.values(tot).reduce((s, v) => s + v, 0), why = Object.entries(tot).map(([k, v]) => ({ k, v: all > gap && all ? v * gap / all : v, c: ev.filter(x => x.k === k).length })).sort((x, y) => y.v - x.v);
  // the moments worth watching
  const M = []; for (const x of ev.slice().sort((x, y) => y.v - x.v)) if (M.length < 5 && !M.some(m => Math.abs(m.t - x.t) < 9) && x.v > avg[3] && M.filter(m => m.k === x.k).length < 3) M.push(x); M.sort((x, y) => x.t - y.t);
  const spare = Math.round(gap / T) - why.reduce((s, w) => s + Math.round(w.v / T), 0); if (spare > 4) why.push({ k: 'other', v: spare * T, c: 0 });
  const S = s => { const w = good(s); return { ticks: w.length ? r2(w.reduce((q, c) => q + c.n, 0) / w.length) : null, wracks: w.length, up: Object.fromEntries(DOT.map(k => [k, Math.round(100 * up(s.dots[k], 0, T) / T)])), idle: null }; };
  return { v: 1, boss, T: r1(T), you: { ...you, dmg: undefined }, ghost: { ...ghost, dmg: undefined }, hits: { you: you.dmg.filter(d => d[0] <= T).map(d => d.slice(0, 2)), ghost: ghost.dmg.filter(d => d[0] <= T).map(d => d.slice(0, 2)) }, room, delta, sec, gear: r2(1 / gear), dps: { you: Math.round(yc[n - 1] / T), ghost: Math.round(gc[n - 1] / T), raw: ghost.dps }, why: why.map(w => ({ ...w, v: Math.round(w.v / T) })), moments: M.map(m => ({ ...m, t: r1(m.t), a: r1(m.a), v: Math.round(m.v) })), stats: { you: S(you), ghost: S(ghost) } };
}
