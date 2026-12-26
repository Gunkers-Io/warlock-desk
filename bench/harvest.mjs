// The nightly job. node bench/harvest.mjs --out <data folder> [--minutes 50]
// Progress is the kill files themselves plus state.json, both written whole or not at all. Stop it anywhere, start it again.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { client, parsed, word, Stop, Bad } from './wcl.mjs';
import { fetchKill, readKill, VERSION } from './read.mjs';
import { tally, same, full, fromReport, thin, GOAL } from './pick.mjs';

const put = (file, x) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file + '.tmp', JSON.stringify(x)); renameSync(file + '.tmp', file); };
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
export function loadKills(out) { const root = join(out, 'kills'), L = []; if (!existsSync(root)) return L; for (const b of readdirSync(root)) for (const f of readdirSync(join(root, b))) if (f.endsWith('.json')) try { const k = JSON.parse(readFileSync(join(root, b, f), 'utf8')); if (k.v === VERSION && Array.isArray(k.players)) L.push(k); } catch { /* half a file: it is read again */ } return L; }

// Our raids: the zones that hold bosses we have a guide for. Old Onyxia zones have the same name, so a zone counts only in the game version that has the others.
export async function findBosses(wcl, names) {
  const d = await wcl.ask('zones', 'worldData{expansions{id name zones{id name frozen encounters{id name}}}}'), want = new Set(names.flat().map(norm));
  const E = d.worldData.expansions.map(e => ({ e, z: (e.zones || []).map(z => ({ ...z, hit: (z.encounters || []).filter(x => want.has(norm(x.name))) })).filter(z => z.hit.length) })).map(x => ({ ...x, n: new Set(x.z.flatMap(z => z.hit.map(h => norm(h.name)))).size })).sort((a, b) => b.n - a.n)[0];
  if (!E || E.n < 3) throw new Error('Our bosses were not found at Warcraft Logs');
  const zones = E.z.filter(z => z.hit.length >= 3 || (z.encounters || []).length <= 2);
  return { zones: zones.map(z => ({ id: z.id, name: z.name })), bosses: Object.fromEntries(zones.flatMap(z => z.encounters.map(b => [b.id, b.name]))), missing: names.filter(n => !zones.some(z => z.encounters.some(b => [n].flat().some(a => norm(a) === norm(b.name))))).map(n => [n].flat()[0]) };
}
export const reportsQuery = (zone, page, limit = 25, end = null) => `reportData{reports(zoneID:${+zone},page:${+page},limit:${+limit}${end ? `,endTime:${+end}` : ''}){has_more_pages data{code startTime guild{id} fights(killType:Kills){id encounterID startTime endTime}}}}`;
export const rankQuery = (boss, cls, spec, page) => `worldData{encounter(id:${+boss}){characterRankings(className:"${word(cls)}",specName:"${word(spec)}",metric:dps,page:${+page})}}`;

export async function harvest({ wcl, out, names, goal = GOAL, until = Infinity, now = Date.now, rnd = Math.random, log = console.log }) {
  const file = join(out, 'state.json'); let st = { v: 1, zones: null, bad: {}, page: {}, asked: {}, runs: [] }; if (existsSync(file)) try { st = { ...st, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { log('state.json was broken, starting it again'); }
  const kills = loadKills(out), seen = new Set([...kills.map(k => k.code + '-' + k.fight), ...Object.keys(st.bad)]); let B = tally(kills), added = 0, why = 'done', errors = 0; const save = () => put(file, st), start = now();
  const take = async j => { const id = j.code + '-' + j.fight; if (seen.has(id) || full(B, j.boss, j.src, goal)) return; if (now() > until) throw new Stop('time is up'); let k;
    // cheap checks before spending points
    const early = j.guild && ((B[j.boss] || {}).guild || {})[j.guild] >= goal.perGuild ? 'enough of this guild' : j.at && kills.some(o => o.boss === j.boss && Math.abs(o.at - j.at) <= 5 && Math.abs(o.dur - j.dur) < 1.5) ? 'same kill twice' : ''; if (early) { st.bad[id] = early; seen.add(id); save(); return; }
    try { k = readKill(await fetchKill(wcl, j.code, j.fight), j.src); errors = 0; } catch (e) { if (e instanceof Stop) throw e; if (!(e instanceof Bad) && !(e instanceof TypeError)) throw e; st.bad[id] = String(e.message).slice(0, 80); seen.add(id); save(); if (++errors >= 15) throw new Error('15 kills in a row could not be read. Last: ' + e.message); return; }
    seen.add(id); const twin = kills.find(o => same(o, k)); if (twin || (k.guild && ((B[k.boss] || {}).guild || {})[k.guild] >= goal.perGuild)) { st.bad[id] = twin ? 'same kill as ' + twin.code + '-' + twin.fight : 'enough of this guild'; save(); return; }
    put(join(out, 'kills', String(k.boss), id + '.json'), k); kills.push(k); B = tally(kills); added++; if (added % 10 === 0) log(added + ' kills added'); };
  try {
    if (!st.zones) { Object.assign(st, await findBosses(wcl, names)); save(); }
    const bosses = new Map(Object.entries(st.bosses).map(([i, n]) => [+i, n]));
    // 1. random raids: pages of recent reports, walked from a fixed moment so pages do not shift
    for (const z of st.zones) { let pg = st.page[z.id], empty = 0;
      if (!pg || pg.over && now() - pg.end > 7 * 864e5) pg = st.page[z.id] = { end: now(), n: 0, over: false, ids: (pg || {}).ids || [] };
      while (!pg.over) { if (now() > until) throw new Stop('time is up');
        let r; try { r = (await wcl.ask('reports', reportsQuery(z.id, pg.n + 1, 25, pg.end), 20)).reportData.reports; } catch (e) { if (!(e instanceof Bad)) throw e; log('Report list refused: ' + e.message); pg.over = true; pg.refused = String(e.message).slice(0, 120); save(); break; }
        const list = r.data || [], before = added; for (const f of list.flatMap(x => x.fights || [])) if (bosses.has(f.encounterID) && !pg.ids.includes(f.encounterID)) pg.ids.push(f.encounterID);
        for (const [, rep] of list.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0])) for (const j of fromReport(rep, bosses, B, seen, goal)) await take(j);
        pg.n++; empty = added === before ? empty + 1 : 0; pg.over = !r.has_more_pages || !list.length || empty >= 25 || pg.ids.length > 0 && pg.ids.every(b => full(B, b, 'random', goal)); save(); } }
    // 2. thin specs: ask the ranking of that spec. Strong logs from page 1, others spread over all pages
    const specs = [...new Set(kills.flatMap(k => k.players.filter(p => p.role === 'dps' && p.spec).map(p => p.cls + '/' + p.spec)))];
    for (let go = true; go;) { go = false; for (const t of thin(B, bosses, specs, goal)) { const key = `${t.boss}/${t.spec}/${t.want}`, n = st.asked[key] || 0; if (n >= 2) continue; if (now() > until) throw new Stop('time is up'); const [cls, spec] = t.spec.split('/'); let L = [], page = t.want === 'top' ? 1 : 2 + Math.floor(rnd() * 18);
        try { for (let i = 0; i < 3 && !L.length; i++, page = Math.ceil(page / 3)) { const x = parsed(((await wcl.ask('rankings', rankQuery(t.boss, cls, spec, page), 3)).worldData.encounter || {}).characterRankings) || {}; L = (x.rankings || []).filter(q => q.report && q.report.code && q.report.fightID); if (page === 1) break; } } catch (e) { if (!(e instanceof Bad)) throw e; }
        st.asked[key] = n + 1; save(); go = true; const pickd = L.map(q => [rnd(), q]).sort((a, b) => a[0] - b[0]).slice(0, 2); for (const [, q] of pickd) await take({ code: q.report.code, fight: q.report.fightID, boss: t.boss, src: t.want }); B = tally(kills); } }
  } catch (e) { if (!(e instanceof Stop)) { save(); throw e; } why = e.message; }
  const r = wcl.rate(); st.runs = [...st.runs.slice(-59), { at: new Date(start).toISOString(), added, why, spent: r && r.pointsSpentThisHour, cost: Object.fromEntries(Object.entries(wcl.cost).map(([k, c]) => [k, +(c.points / c.n).toFixed(1)])) }]; save();
  return { added, why, total: kills.length, table: Object.entries(st.bosses || {}).map(([i, n]) => ({ boss: n, kills: (B[i] || {}).n || 0, random: (B[i] || {}).random || 0, players: kills.filter(k => k.boss === +i).reduce((s, k) => s + k.players.length, 0) })), cost: st.runs[st.runs.length - 1].cost, missing: st.missing };
}

const HERE = dirname(fileURLToPath(import.meta.url));
export const bossNames = () => JSON.parse(readFileSync(join(HERE, '../facts.json'), 'utf8')).raids.flatMap(r => r.bosses.map(b => [...new Set([b.n, ...(b.m || [])])]));
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, wcl = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET });
  const r = await harvest({ wcl, out: arg('out', 'data'), names: bossNames(), until: Date.now() + arg('minutes', 50) * 60000 });
  console.log(`Added ${r.added} kills (${r.total} in all). Stopped: ${r.why}. Points per request:`, r.cost); console.table(r.table); if ((r.missing || []).length) console.log('Not found at Warcraft Logs:', r.missing.join(', '));
}
