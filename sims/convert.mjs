// Turns the sim's fight logs into the same shape as a saved real log, with the same code that reads real logs (bench/side.mjs).
// node sims/convert.mjs <fights> <db.json> <out> <version>. Writes <out>/<Class-Spec>/<seconds>.json: one entry per build, with three fights each.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { side } from '../bench/side.mjs';
import { pack } from '../bench/bank.mjs';
export const TREES = { Druid: ['Balance', 'Feral'], Hunter: ['BeastMastery', 'Marksmanship', 'Survival'], Mage: ['Arcane', 'Fire', 'Frost'], Paladin: ['Holy', 'Protection', 'Retribution'], Priest: ['Discipline', 'Holy', 'Shadow'], Rogue: ['Assassination', 'Combat', 'Subtlety'], Shaman: ['Elemental', 'Enhancement'], Warlock: ['Affliction', 'Demonology', 'Destruction'], Warrior: ['Arms', 'Fury'] };
// spells the sim shows under a number that has no name in its own list, or under another name than Warcraft Logs does
// damage nobody cast that still belongs to how you play. Everything else without a cast comes from gear and is left out
const OWN = /^(Melee|Auto Shot|Shoot|Windfury Totem|Windfury Weapon|Flametongue Weapon|Flametongue Attack|Frostbrand Weapon|Lightning Shield|(Deadly|Instant|Wound) Poison.*|Venom.*|Ignite|Deep Wounds?|Seal of .*|Judgement of .*|Holy Strike|Mutilate.*|Death Mark|Shank|Hellfire Effect|Demonic Brand|Shadowguard|Stormstrike|Sweeping Strikes|Whirlwind|.* Trap( Effect)?|Summon Hawk|Hawk.*|Feedback|Moonfire|.* Totem)$/;
export function names(db, table = '') { const S = new Map(), I = new Map(); for (const x of db.spellIcons) S.set(x.id, x); for (const L of [db.items, db.itemIcons]) for (const x of L) if (!I.has(x.id)) I.set(x.id, x); for (const m of table.matchAll(/\{ID: (\d+), Name: "([^"]+)"/g)) if (!S.has(+m[1])) S.set(+m[1], { name: m[2], icon: '' }); return { S, I }; }
export function read(text, dur, cls, { S, I }, missing = {}) {
  const abilities = new Map(), actors = new Map([[1, { id: 1, type: 'Player', subType: cls, name: '' }], [99, { id: 99, type: 'NPC', subType: 'Boss', name: 'Boss' }]]), pets = new Map(), dmg = [], casts = [];
  const petId = n => { if (!pets.has(n)) { pets.set(n, 10 + pets.size); actors.set(pets.get(n), { id: pets.get(n), type: 'Pet', petOwner: 1, name: n }); } return pets.get(n); };
  const spell = s => { const [, kind, n] = s.match(/^(SpellID|ItemID|OtherID): (\d+)/) || []; let id = +n, a; if (kind === 'SpellID') a = S.get(id); else if (kind === 'ItemID') { a = I.get(id); id += 1e8; } else { a = { name: +n === 4 ? (cls === 'Hunter' ? 'Auto Shot' : 'Shoot') : 'Melee', icon: +n === 4 ? (cls === 'Hunter' ? 'ability_whirlwind' : 'ability_shootwand') : 'inv_sword_04' }; id += 2e8; }
    if (!a) missing[s] = (missing[s] || 0) + 1; if (!abilities.has(id)) abilities.set(id, { gameID: id, name: a ? a.name : 'Unknown', icon: a ? a.icon : '' }); return id; };
  for (const line of text.split('\n')) { const m = line.match(/^\[(-?[\d.]+)\] \[([^\]]*)\] (.*)$/); if (!m || !/\(#1\)/.test(m[2])) continue; const t = Math.round(+m[1] * 1000), pet = (m[2].match(/ - (.+)$/) || [])[1]; let who = 1; if (pet) who = petId(pet); let x;
    if ((x = m[3].match(/^\[Target \d+\] \{([^}]+)\} (tick )?(\w+)[^{]*? for ([\d.]+) damage/))) { const v = Math.round(+x[4]); const id = spell(x[1]), k = abilities.get(id).name; if (v > 0) dmg.push({ type: 'damage', timestamp: t, sourceID: who === 1 && cls === 'Shaman' && /Totem/.test(k) && !/Windfury/.test(k) ? petId(k) : who, targetID: 99, abilityGameID: id, amount: v, tick: !!x[2], hitType: /Crit/.test(x[3]) ? 2 : 1 }); }
    // only what the rotation chose is a cast: procs have no APL mark
    else if (who === 1 && (x = m[3].match(/^Casting \{([^}]+)\} \(.*Cast Time = ([^,]+),.*APL:/))) { const id = spell(x[1]); open.set(id, x[2] !== '0s'); casts.push({ type: 'begincast', timestamp: t, sourceID: 1, abilityGameID: id }); if (x[2] === '0s') casts.push({ type: 'cast', timestamp: t, sourceID: 1, abilityGameID: id }); }
    else if (who === 1 && (x = m[3].match(/^Completed cast \{([^}]+)\}/))) { const id = spell(x[1]); if (open.get(id)) { casts.push({ type: 'cast', timestamp: t, sourceID: 1, abilityGameID: id }); open.set(id, false); } } }
  const cast = new Set(casts.map(c => abilities.get(c.abilityGameID).name)), kept = dmg.filter(d => { const k = abilities.get(d.abilityGameID).name.replace(/ \(Rank.*/, ''); if (d.sourceID !== 1 || cast.has(k) || OWN.test(k)) return true; dropped[k] = (dropped[k] || 0) + 1; return false; });
  return side({ actors, abilities }, { start: 0, end: dur * 1000, enemies: [{ id: 99 }] }, { id: 1, name: '', cls }, { dmg: kept, casts, dead: [] });
}
const open = new Map(); export const dropped = {};
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [, , from, dbf, to, ver, table] = process.argv, N = names(JSON.parse(readFileSync(dbf, 'utf8')), table ? readFileSync(table, 'utf8') : ''), missing = {}, index = { v: 1, sim: ver, at: new Date().toISOString().slice(0, 10), specs: {} }, all = {};
  for (const d of readdirSync(from)) { const h = JSON.parse(readFileSync(`${from}/${d}/head.json`, 'utf8')), spec = TREES[h.class][h.tree]; if (!spec) continue; const key = h.class + '-' + spec; (index.specs[key] = index.specs[key] || []).push({ n: h.name, dps: Math.round(h.dps) });
    for (const f of readdirSync(`${from}/${d}`).filter(f => f.endsWith('.log'))) { const [dur, seed] = f.replace('.log', '').split('-').map(Number), s = read(readFileSync(`${from}/${d}/${f}`, 'utf8'), dur, h.class, N, missing); ((all[key] = all[key] || {})[dur] = all[key][dur] || {})[h.name] = all[key][dur][h.name] || []; all[key][dur][h.name][seed - 1] = pack(s); } }
  for (const key in all) { mkdirSync(`${to}/${key}`, { recursive: true }); for (const dur in all[key]) writeFileSync(`${to}/${key}/${dur}.json`, JSON.stringify(Object.entries(all[key][dur]).map(([n, l]) => ({ n, l })))); }
  writeFileSync(`${to}/index.json`, JSON.stringify(index)); console.log(JSON.stringify(index.specs, null, 1)); console.log('No name for:', JSON.stringify(missing), 'Left out, from gear:', JSON.stringify(dropped));
  const need = Object.keys(TREES).flatMap(c => TREES[c].map(s => c + '-' + s)).filter(k => !/Holy|Protection|Discipline/.test(k)), gone = need.filter(k => !all[k]); if (gone.length) { console.error('No fights for', gone.join(', ')); process.exit(1); }
}
