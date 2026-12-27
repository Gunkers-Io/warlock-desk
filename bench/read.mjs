// One kill -> one record per player. Reads every damage event and cast, so nothing is cut off at five spells.
import { createHash } from 'node:crypto';
import { parsed, word, Bad } from './wcl.mjs';
export const VERSION = 1;
export const plain = s => String(s || '').replace(/\s*\((Rank|Rang|Rango) ?\d+\)$/i, '').trim();
export const AUTO = /^(Melee|Attack|Auto Shot|Shoot|Shoot Wand|Wand)$/;
export const CONSUMABLE = /elixir|flask|juju|well fed|winterfall|firewater|shadow power|supreme power|fire power|frost power|greater strength|greater agility|greater arcane|mageblood|zanza|r\.o\.i\.d\.s|ground scorpok|cerebral cortex|gizzard gum|lung juice|potion|dark rune|demonic rune|healthstone|sapper|dynamite|grenade|bomb|scroll|gift of arthas|rumsey|sharpen|weightstone|brilliant .*oil|wizard oil|mana oil|thistle tea|nightfin|dragonbreath chili|bandage|mana ruby|mana citrine/i;
export const isConsumable = n => CONSUMABLE.test(n) && !/XP Boost/.test(n);
const who = (a) => createHash('sha256').update(`${a.name}|${a.server || ''}|${a.subType}`).digest('hex').slice(0, 12);
export const guildKey = g => g && g.id ? createHash('sha256').update('g' + g.id).digest('hex').slice(0, 10) : null;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

const PAGE = (f, from, to, type) => `events(dataType:${type},fightIDs:[${f}],startTime:${from},endTime:${to},limit:10000,includeResources:true){data nextPageTimestamp}`;
const inReport = (code, body) => `reportData{report(code:"${word(code)}",allowUnlisted:true){${body}}}`;
// ranks = false leaves out the parses: then it costs nothing from the small allowance for lists
export async function fetchKill(wcl, code, fight, ranks = true) {
  const f = +fight, d = await wcl.ask(ranks ? 'kill' : 'fight', inReport(code, `startTime guild{id} masterData(translate:true){actors{id name server type subType petOwner} abilities{gameID name icon}}
    fights(fightIDs:[${f}],translate:true){id encounterID kill startTime endTime size difficulty friendlyPlayers enemyNPCs{id}}
    pull:events(dataType:CombatantInfo,fightIDs:[${f}],limit:200){data}
    dead:events(dataType:Deaths,fightIDs:[${f}],limit:500){data}
    ${ranks ? `rankings(compare:Parses,fightIDs:[${f}])` : ''}`), 15), rep = d.reportData && d.reportData.report;
  if (!rep) throw new Bad('report is gone or private');
  const fi = (rep.fights || [])[0]; if (!fi || !fi.kill) throw new Bad('not a kill');
  const all = async type => { const out = []; let from = fi.startTime; for (let n = 0; n < 12; n++) { const p = (await wcl.ask(type, inReport(code, PAGE(f, from, fi.endTime, type)), 8)).reportData.report.events; out.push(...(parsed(p.data) || [])); if (p.nextPageTimestamp == null || p.nextPageTimestamp <= from) return out; from = p.nextPageTimestamp; } throw new Bad('fight too long to read'); };
  return { code, rep, fi, dmg: await all('DamageDone'), casts: await all('Casts') };
}

export function readKill({ code, rep, fi, dmg, casts }, src = 'random') {
  const S = fi.startTime, dur = (fi.endTime - S) / 1000, A = new Map(rep.masterData.actors.map(a => [a.id, a])), N = new Map(rep.masterData.abilities.map(a => [a.gameID, plain(a.name)]));
  const rank = {}; for (const f of (parsed(rep.rankings) || {}).data || []) for (const role of ['dps', 'tanks', 'healers']) for (const c of ((f.roles || {})[role] || { characters: [] }).characters || []) if (c.name) rank[c.name] = { role, spec: c.spec, pct: c.rankPercent, of: c.totalParses, amount: c.amount };
  const P = new Map(), owner = id => { const a = A.get(id); return a && a.type === 'Pet' ? a.petOwner : id; }, inside = t => t >= S - 3500 && t <= fi.endTime + 200;
  const pulls = new Map(); for (const e of parsed(rep.pull.data) || []) if (e.type === 'combatantinfo' || e.gear) pulls.set(e.sourceID, e);
  for (const [id, a] of A) if (a.type === 'Player' && (pulls.has(id) || (fi.friendlyPlayers || []).includes(id))) P.set(id, { a, spells: {}, pets: {}, total: 0, casts: [], ticks: new Map(), begun: new Map() });
  if (P.size < 5) throw new Bad('too few players in this log');
  for (const e of dmg) { if (e.type !== 'damage' || !inside(e.timestamp)) continue; const v = (e.amount || 0) + (e.absorbed || 0), o = P.get(owner(e.sourceID)); if (!o || !v || P.has(e.targetID)) continue; o.total += v; const t = (e.timestamp - S) / 1000, pet = e.sourceID !== o.a.id;
    if (pet) { const n = (A.get(e.sourceID) || {}).name || 'Pet', k = /Infernal|Doomguard|Treant|Shadowfiend|Water Elemental|Spirit Wolf|Totem|Mirror Image/i.test(n) ? n.replace(/ [IVX]+$/, '') : 'Pet'; o.pets[k] = (o.pets[k] || 0) + v; continue; }
    const k = N.get(e.abilityGameID) || 'Unknown', s = o.spells[k] = o.spells[k] || { v: 0, hits: 0, crit: 0, tick: 0, casts: 0 }; s.v += v; if (e.tick) { s.tick++; const m = o.ticks.get(k) || new Map(), id = e.targetID + '.' + (e.targetInstance || 0); if (!m.has(id)) m.set(id, []); m.get(id).push(t); o.ticks.set(k, m); } else s.hits++; if (e.hitType === 2) s.crit++; }
  for (const e of casts) { const o = P.get(e.sourceID); if (!o || !inside(e.timestamp)) continue; const t = (e.timestamp - S) / 1000, k = N.get(e.abilityGameID) || 'Unknown'; if (e.type === 'begincast') { o.begun.set(k, t); continue; } if (e.type !== 'cast') continue; const s = o.spells[k] = o.spells[k] || { v: 0, hits: 0, crit: 0, tick: 0, casts: 0 }; s.casts++; if (AUTO.test(k)) continue; const b = o.begun.get(k); o.begun.delete(k); o.casts.push([b != null && t - b < 12 ? b : t, t, k]); }
  const died = new Map(); for (const e of parsed(rep.dead.data) || []) if (P.has(e.targetID) && inside(e.timestamp) && !died.has(e.targetID)) died.set(e.targetID, r1((e.timestamp - S) / 1000));
  if (pulls.size < P.size * .7) throw new Bad('gear was not recorded');
  if (!Object.values(rank).some(r => r.role === 'dps')) throw new Bad('not ranked, so no parses');
  const players = []; for (const [id, o] of P) { const e = pulls.get(id) || {}, r = rank[o.a.name] || {}, C = o.casts.sort((a, b) => a[0] - b[0]);
    if (!o.total) continue;
    // idle: seconds beyond 2 with no cast going and no tick of a channelled or running spell that was just cast
    let idle = 0, end = 0; for (const c of C) { if (c[0] - end > 2) idle += c[0] - end - 2; end = Math.max(end, c[1], c[0] + 1.5); const own = o.ticks.get(c[2]); if (/^(Wrack|Mind Flay|Arcane Missiles|Drain |Blizzard|Rain of Fire|Hellfire|Hurricane|Volley|Starshards|Penance)/.test(c[2]) && own) { const T = [...own.values()].flat().filter(t => t > c[1] && t < c[1] + 11), nx = C[C.indexOf(c) + 1]; for (const t of T) if (!nx || t <= nx[0] + .2) end = Math.max(end, t); } } if (dur - end > 2) idle += dur - end - 2;
    const up = {}; for (const [k, m] of o.ticks) { const T = [...m.values()].sort((a, b) => b.length - a.length)[0].sort((a, b) => a - b); if (T.length < 4) continue; const g = T.slice(1).map((t, i) => t - T[i]).filter(x => x > .25), per = med(g); if (per) up[k] = r2(Math.min(1, (per + g.reduce((s, x) => s + Math.min(x, per * 1.3), 0)) / dur)); }
    const st = {}; for (const k of ['strength', 'agility', 'stamina', 'intellect', 'spirit', 'critMelee', 'critRanged', 'critSpell', 'hasteMelee', 'hasteRanged', 'hasteSpell', 'hitMelee', 'hitRanged', 'hitSpell', 'attackPower', 'spellPower', 'expertise', 'armor']) if (Number.isFinite(e[k]) && e[k]) st[k] = e[k];
    const gear = (e.gear || []).map((g, i) => [i, g.id, g.itemLevel || 0, g.permanentEnchant || 0, g.temporaryEnchant || 0]).filter(g => g[1]), worn = gear.filter(g => g[0] !== 3 && g[0] !== 18 && g[2] > 0), au = e.auras || [];
    players.push({ p: who(o.a), cls: o.a.subType, spec: r.spec || null, role: r.role || null, dps: r1(o.total / dur), wcl: r.amount ? r1(r.amount) : null, info: pulls.has(id) ? 1 : 0, pct: r.pct ?? null, of: r.of ?? null, il: worn.length ? r1(worn.reduce((s, g) => s + g[2], 0) / worn.length) : null, died: died.get(id) ?? null, idle: r1(idle), n: C.length,
      s: Object.fromEntries(Object.entries(o.spells).map(([k, s]) => [k, [r1(s.v / dur), s.casts, s.hits, s.crit, s.tick]])), up, pets: Object.fromEntries(Object.entries(o.pets).map(([k, v]) => [k, r1(v / dur)])), open: C.slice(0, 10).map(c => [r1(c[1]), c[2]]),
      own: [...new Set(au.filter(a => a.source === id).map(a => plain(a.name || N.get(a.ability))))].filter(Boolean).sort(), raid: [...new Set(au.filter(a => a.source !== id).map(a => plain(a.name || N.get(a.ability))))].filter(Boolean).sort(), st, gear }); }
  return { v: VERSION, code, fight: fi.id, boss: fi.encounterID, at: Math.round((rep.startTime + S) / 60000), dur: r1(dur), size: fi.size || null, diff: fi.difficulty ?? null, guild: guildKey(rep.guild), src, players };
}
