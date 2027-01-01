// The nightly job. node bench/harvest.mjs --out <data folder> [--minutes 50]
// Progress is the kill files themselves plus state.json, both written whole or not at all. Stop it anywhere, start it again.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { client, parsed, word, Stop, NoLists, Bad } from './wcl.mjs';
import { fetchKill, readKill, guildKey, VERSION } from './read.mjs';
import { bankOf } from './bank.mjs';
import { book, save as saveBook, bad, check, COUNCIL } from './cheese.mjs';
import { tally, same, full, thin, slices, pages, draw, SLICE, GOAL } from './pick.mjs';

const put = (file, x) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file + '.tmp', JSON.stringify(x)); renameSync(file + '.tmp', file); };
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
export function loadKills(out) { const root = join(out, 'kills'), L = []; if (!existsSync(root)) return L; for (const b of readdirSync(root)) for (const f of readdirSync(join(root, b))) if (f.endsWith('.json')) try { const k = JSON.parse(readFileSync(join(root, b, f), 'utf8')); if (k.v === VERSION && Array.isArray(k.players)) L.push(k); } catch { /* half a file: it is read again */ } return L; }

// Forever's raids. Warcraft Logs leaves them out of its general list, so they are asked for by number.
// 3004 to 3006 hold the same bosses under other numbers (another kind of realm or a test realm): not mixed in.
export const ZONES = [3002, 3003, 3001];
export async function findBosses(wcl, names) {
  const d = await wcl.ask('zones', 'worldData{' + ZONES.map(z => `z${z}:zone(id:${z}){id name encounters{id name}}`).join(' ') + '}'), zones = Object.values(d.worldData).filter(z => z && (z.encounters || []).length), all = zones.flatMap(z => z.encounters);
  if (all.length < 3) throw new Error('Our bosses were not found at Warcraft Logs');
  return { zones: zones.map(z => ({ id: z.id, name: z.name })), bosses: Object.fromEntries(all.map(b => [b.id, b.name])), missing: names.filter(n => !all.some(b => n.some(a => norm(b.name).includes(norm(a))))).map(n => n[0]) };
}
const between = (from, len = SLICE) => `,filter:"date.${Math.round(from)}.${Math.round(from + len)}"`;
export const killsQuery = (boss, from, page) => `worldData{encounter(id:${+boss}){fightRankings(metric:speed,page:${+page}${between(from)})}}`;
export async function killPage(wcl, boss, from, page) { const x = parsed(((await wcl.ask('kill list', killsQuery(boss, from, page), 3)).worldData.encounter || {}).fightRankings) || {}; if (x.error) throw new Bad(x.error); return (x.rankings || []).filter(q => q.report && q.report.code && q.report.fightID).map(q => ({ code: q.report.code, fight: q.report.fightID, boss, src: 'random', guild: guildKey(q.guild), at: Math.round(q.startTime / 60000), dur: q.duration / 1000 })); }
export const rankQuery = (boss, cls, spec, page, from = 0, len) => `worldData{encounter(id:${+boss}){characterRankings(className:"${word(cls)}",specName:"${word(spec)}",metric:dps,page:${+page}${from ? between(from, len) : ''})}}`;

// The pink ghost: the five best ranked logs of every spec on every boss. Only where to find them: the site reads the fight itself.
export const SPECS = ['Druid/Balance', 'Druid/Feral', 'Hunter/BeastMastery', 'Hunter/Marksmanship', 'Hunter/Survival', 'Mage/Arcane', 'Mage/Fire', 'Mage/Frost', 'Paladin/Retribution', 'Priest/Shadow', 'Rogue/Assassination', 'Rogue/Combat', 'Rogue/Subtlety', 'Shaman/Elemental', 'Shaman/Enhancement', 'Warlock/Affliction', 'Warlock/Demonology', 'Warlock/Destruction', 'Warrior/Arms', 'Warrior/Fury'];
// the same name code as in the site (shell.js), so no names are stored
export const nameCode = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); };
const log5 = q => [q.report.code, q.report.fightID, nameCode(q.name), Math.round(q.amount), Math.round(q.duration / 1000)];
export async function ghosts({ wcl, out, bosses, now = Date.now, until = Infinity, most = 60 }) {
  // at most 60 lists a run: the same allowance pays for reading the kills
  const file = join(out, 'top.json'); let T = {}; if (existsSync(file)) try { T = JSON.parse(readFileSync(file, 'utf8')); } catch { /* made again */ }
  const B = book(out); let asked = 0; const get = async (...a) => { try { return parsed(((await wcl.ask('rankings', rankQuery(...a), 3)).worldData.encounter || {}).characterRankings) || {}; } catch (e) { if (e instanceof Bad) return {}; throw e; } };
  try {
  for (const boss of bosses.keys()) for (const sp of SPECS) { const o = (T[boss] = T[boss] || {})[sp] = T[boss][sp] || {}, mark = 'at'; delete o.g; delete o.b; delete o.gn; delete o.ag; if (o[mark] && now() - o[mark] < 3 * 864e5) continue; if (asked >= most) return T; asked++; if (now() > until) throw new Stop('time is up'); const [cls, spec] = sp.split('/');
    let L = ((await get(boss, cls, spec, 1)).rankings || []).filter(q => q.report && q.report.code && q.report.fightID), ok = () => L.filter(q => !bad(B, q.report.code, q.report.fightID, nameCode(q.name)));
    // most of the best Council logs are bugged kills: look before choosing, until five good ones are left
    if (+boss === COUNCIL) for (let i = 0; i < Math.min(40, L.length); i += 8) { const known = L.slice(0, i).filter(q => ok().includes(q)).length; if (known >= 5) break; const need = new Map(); for (const q of L.slice(i, i + 8)) if (!(`${q.report.code}-${q.report.fightID}` in B.f)) { const r = need.get(q.report.code) || { code: q.report.code, fights: [] }; if (!r.fights.some(f => f.fight === q.report.fightID)) r.fights.push({ fight: q.report.fightID, boss }); need.set(q.report.code, r); } if (need.size) { await check(wcl, B, [...need.values()]); saveBook(out, B); } }
    o.l = ok().slice(0, 5).map(log5);
    o[mark] = now(); put(file, T); } } catch (e) { if (!(e instanceof NoLists)) throw e; } // the lists can wait, reading goes on
  return T; }
export async function harvest({ wcl, out, names, goal = GOAL, until = Infinity, now = Date.now, rnd = Math.random, log = console.log, lists = 60 }) {
  const file = join(out, 'state.json'); let st = { v: 1, zones: null, bad: {}, plan: {}, asked: {}, runs: [] }; if (existsSync(file)) try { st = { ...st, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { log('state.json was broken, starting it again'); }
  const kills = loadKills(out), seen = new Set([...kills.map(k => k.code + '-' + k.fight), ...Object.keys(st.bad)]); let B = tally(kills), added = 0, tops = 0, T = {}, topOne = null, why = 'done', errors = 0; const save = () => put(file, st), start = now();
  const bank = bankOf(out, now); const take = async j => { const id = j.code + '-' + j.fight; if (seen.has(id) || full(B, j.boss, j.src, goal)) return; if (now() > until) throw new Stop('time is up'); let k;
    // cheap checks before spending points
    const early = j.guild && ((B[j.boss] || {}).guild || {})[j.guild] >= goal.perGuild ? 'enough of this guild' : j.at && kills.some(o => o.boss === j.boss && Math.abs(o.at - j.at) <= 5 && Math.abs(o.dur - j.dur) < 1.5) ? 'same kill twice' : ''; if (early) { st.bad[id] = early; seen.add(id); save(); return; }
    try { const raw = await fetchKill(wcl, j.code, j.fight); try { k = readKill(raw, j.src); } finally { bank.add(raw, T); } errors = 0; } catch (e) { if (e instanceof Stop) throw e; if (!(e instanceof Bad) && !(e instanceof TypeError)) throw e; st.bad[id] = String(e.message).slice(0, 80); seen.add(id); save(); if (++errors >= 15) throw new Error('15 kills in a row could not be read. Last: ' + e.message); return; }
    seen.add(id); const twin = kills.find(o => same(o, k)); if (twin || (k.guild && ((B[k.boss] || {}).guild || {})[k.guild] >= goal.perGuild)) { st.bad[id] = twin ? 'same kill as ' + twin.code + '-' + twin.fight : 'enough of this guild'; save(); return; }
    put(join(out, 'kills', String(k.boss), id + '.json'), k); kills.push(k); B = tally(kills); added++; if (added % 10 === 0) log(added + ' kills added'); };
  try {
    if (!st.zones) { Object.assign(st, await findBosses(wcl, names)); save(); }
    const bosses = new Map(Object.entries(st.bosses).map(([i, n]) => [+i, n]));
    T = await ghosts({ wcl, out, bosses, now, until, most: lists });
    // the pink ghosts, best log first on every boss, then the second best. Two of these for each random kill, so the average ghosts grow too
    const pink = bank.wanted(T, bosses, SPECS); topOne = async ranks => { for (;;) { const q = pink.shift(); if (!q) return false; const id = q.code + '-' + q.fight; if (st.bad[id] || bank.has(q)) continue; if (now() > until) throw new Stop('time is up'); try { bank.add(await fetchKill(wcl, q.code, q.fight, ranks), T); if (bank.has(q)) tops++; else { st.bad[id] = 'top log not in it'; save(); } errors = 0; } catch (e) { if (e instanceof Stop) pink.unshift(q); if (e instanceof Stop || !(e instanceof Bad || e instanceof TypeError)) throw e; st.bad[id] = String(e.message).slice(0, 80); save(); if (++errors >= 15) throw new Error('15 kills in a row could not be read. Last: ' + e.message); } return true; } };
    // 1. random kills, one page per boss in turn, so all bosses fill up together
    for (let busy = true; busy;) { busy = false; for (const boss of bosses.keys()) { if (full(B, boss, 'random', goal)) continue; if (now() > until) throw new Stop('time is up');
      let p = st.plan[boss]; if (!p || p.tries >= 60) { if (p && now() - p.made < 7 * 864e5 && p.round >= 3) continue; p = st.plan[boss] = { made: now(), round: p && now() - p.made < 7 * 864e5 ? p.round + 1 : 1, tries: 0, s: slices(now(), rnd) }; }
      busy = true; for (const s of p.s) if (s[1] == null) { s[1] = await pages(async n => (await killPage(wcl, boss, s[0], n)).length > 0); save(); }
      p.tries++; const d = draw(p.s, rnd); if (!d) { p.tries = 60; save(); continue; } const L = (await killPage(wcl, boss, d.from, d.page)).filter(j => !seen.has(j.code + '-' + j.fight)); save();
      for (const [, j] of L.map(q => [rnd(), q]).sort((a, b) => a[0] - b[0]).slice(0, 4)) { await take(j); await topOne(true); } } }
    while (await topOne(true));
    // 2. thin specs: ask the ranking of that spec. Strong logs from page 1, others spread over all pages
    const specs = [...new Set(kills.flatMap(k => k.players.filter(p => p.role === 'dps' && p.spec).map(p => p.cls + '/' + p.spec)))];
    for (let go = true; go;) { go = false; for (const t of thin(B, bosses, specs, goal)) { const key = `${t.boss}/${t.spec}/${t.want}`, n = st.asked[key] || 0; if (n >= 2) continue; if (now() > until) throw new Stop('time is up'); const [cls, spec] = t.spec.split('/'); let L = [], page = 1; const day = () => t.want === 'top' ? 0 : slices(now(), rnd, 1)[0][0];
        try { for (let i = 0; i < 4 && !L.length; i++) { const x = parsed(((await wcl.ask('rankings', rankQuery(t.boss, cls, spec, page, day()), 3)).worldData.encounter || {}).characterRankings) || {}; L = (x.rankings || []).filter(q => q.report && q.report.code && q.report.fightID); if (t.want === 'top') break; } } catch (e) { if (!(e instanceof Bad)) throw e; }
        st.asked[key] = n + 1; save(); go = true; const pickd = L.map(q => [rnd(), q]).sort((a, b) => a[0] - b[0]).slice(0, 2); for (const [, q] of pickd) await take({ code: q.report.code, fight: q.report.fightID, boss: t.boss, src: t.want }); B = tally(kills); } }
  } catch (e) { if (!(e instanceof Stop)) { save(); throw e; } why = e.message;
    // no lists left this hour, but plenty of points: read top logs without their parses
    if (e instanceof NoLists && topOne) try { while (await topOne(false)); } catch (e) { if (!(e instanceof Stop)) { save(); throw e; } why = e.message; } }
  const r = wcl.rate(); st.runs = [...st.runs.slice(-59), { at: new Date(start).toISOString(), added, why, spent: r && r.pointsSpentThisHour, cost: Object.fromEntries(Object.entries(wcl.cost).map(([k, c]) => [k, `${(c.points / c.n).toFixed(1)}, of which lists ${(c.lists / c.n).toFixed(1)}`])) }]; save();
  return { added, tops, bank: bank.count(), why, total: kills.length, table: Object.entries(st.bosses || {}).map(([i, n]) => ({ boss: n, kills: (B[i] || {}).n || 0, random: (B[i] || {}).random || 0, players: kills.filter(k => k.boss === +i).reduce((s, k) => s + k.players.length, 0) })), cost: st.runs[st.runs.length - 1].cost, missing: st.missing };
}

// The site and this job share one allowance per Warcraft Logs account. By day most of the lists are left for visitors, from midnight to eight we use nearly all of it.
export const night = (h = new Date().getUTCHours()) => h < 8;
const HERE = dirname(fileURLToPath(import.meta.url));
export const bossNames = () => JSON.parse(readFileSync(join(HERE, '../facts.json'), 'utf8')).raids.flatMap(r => r.bosses.map(b => [...new Set([b.n, ...(b.m || [])])]));
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, wcl = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET, reserve: () => night() ? 25 : 550, lists: () => night() ? 20 : 170 });
  const r = await harvest({ wcl, out: arg('out', 'data'), names: bossNames(), until: Date.now() + arg('minutes', 50) * 60000 });
  const q = wcl.rate(); writeFileSync(join(arg('out', 'data'), '..', 'next'), `${r.why === 'done' ? 'done' : 'stop'} ${(q ? q.pointsResetIn : 600) + 20}\n`);
  console.log(`Added ${r.added} kills (${r.total} in all) and ${r.tops} top logs. Saved ghosts: ${JSON.stringify(r.bank)}. Stopped: ${r.why}. Points per request:`, r.cost); console.table(r.table); if ((r.missing || []).length) console.log('Not found at Warcraft Logs:', r.missing.join(', '));
}
