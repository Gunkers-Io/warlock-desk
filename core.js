// Warlock desk: the one calculation core. Used by worker.js in the page and by tools/scan.js in Node, so both always agree.
// Runs on Xn's Forever Warlock Sim (GPL-3.0, see sim/LICENSE.txt). This file is GPL-3.0 too.
(function (root) {
  const D = root.Desk = {}, WL = root.WL, copy = o => JSON.parse(JSON.stringify(o));
  // Cautious settings: normal raid buffs, no flask, 50 ms lag, Rank 9 Shadow Bolt and 20% weaker Succubus melee for Demo.
  D.BUILDS = {
    WR: { key: 'wrack_ds' },
    SD: { key: 'demo_pact_succ_sb', melee: 80, patch: { ranks: {}, rotation: ['curseOfElements', 'deathCoilFinisher', 'bane', 'searingPainBrand', 'corruption', 'lifeTapNeed', 'activateTrinket', 'shadowBolt'], params: { searingPainBrand: { sec: 3 }, lifeTapNeed: { pct: 80, sec: 45 } } } },
    FD: { key: 'demo_pact_fire' }, IP: { key: 'destro_incin_succ', melee: 80 }, ID: { key: 'destro_incin_ds' }
  };
  D.BUFFS = ['arcaneIntellect', 'markOfTheWild', 'fortitude', 'divineSpirit', 'blessingOfKings', 'blessingOfWisdom', 'moonkinAura'];
  D.CONS = ['greaterArcaneElixir', 'shadowPower', 'firePower', 'bakedSalmon', 'buildOil', 'wizardOil', 'majorManaPotion'];
  D.EN = { two: 7662, one: 2504 };
  // Rough worth per stat point (Wrack, his gear). Only used to pick which items are worth simulating.
  D.W = { sp: .77, hitPct: 5.1, critPct: 8.3, hastePct: 5.8, int: .22, pierce: .15, spi: .05, mp5: .5, sta: 0 };
  D.TYPES = { beast: 'Beasts', undead: 'Undead', demon: 'Demons', humanoid: 'Humanoids', dragonkin: 'Dragonkin', elemental: 'Elementals', giant: 'Giants', elf: 'Elves' };

  D.gb = p => {
    const g = { on: true, slots: {}, enchants: {}, manual: {} };
    for (const s in p.slots) if (p.slots[s]) g.slots[s] = { id: p.slots[s] };
    for (const s in p.enchants) if (p.enchants[s] && g.slots[s]) g.enchants[s] = { id: p.enchants[s] };
    return g;
  };
  D.cfg = (gb, x = {}) => {
    const c = WL.pageDefaultConfig ? WL.pageDefaultConfig() : WL.applyPageDefaults(copy(WL.DEFAULT_CONFIG));
    c.gearMode = null;
    for (const k in c.buffs) c.buffs[k].on = D.BUFFS.includes(k);
    const on = x.cons || D.CONS; for (const k in c.consumables) c.consumables[k].on = on.includes(k);
    Object.assign(c.fight, { latencyMs: 50, lifeTapWhileMoving: true, duration: x.duration || 180, zone: x.zone || '', bossType: x.type || '' });
    if (x.move) Object.assign(c.fight, { moveEvery: x.move[0], moveDuration: x.move[1] });
    return WL.nextGearCfg(c, gb);
  };
  D.run = j => {                                  // one chunk of fights; same seed for the same chunk, so differences are paired
    const B = D.BUILDS[j.b], b = Object.assign({}, WL.BUILDS.find(x => x.key === B.key), B.patch, j.talents ? { talents: j.talents } : null, j.patch), c = D.cfg(j.gb, j.x);
    c.pets.succubus.melee.dmgPct = B.melee || 100;
    c.fight.seed = 1000003 * (j.c + 1); c.fight.iterations = j.n || 500;
    return WL.simulate(b, WL.RACES[j.race] ? j.race : 'troll', c, { log: false }).dps;
  };
  D.check = (b, talents) => WL.validateBuild(Object.assign({}, WL.BUILDS.find(x => x.key === D.BUILDS[b].key), { talents })) || [];
  D.stat = (a, b) => {                            // mean difference of paired chunks and its rough 95% margin
    const d = a.map((x, i) => x - b[i]), m = d.reduce((s, x) => s + x, 0) / d.length;
    return [m, 2.8 * Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, d.length - 1) / d.length)];
  };
  const fits = (s, it) => WL.gearFits(s, it);
  D.slotsOf = it => WL.GEAR_SLOTS.filter(s => fits(s.key, it)).map(s => s.key);
  const ownedIn = (p, slot, f) => (p.owned || []).filter(i => WL.ITEMS[i] && fits(slot, WL.ITEMS[i]) && (!f || f(WL.ITEMS[i])));
  D.put = (p, slot, id) => {                      // his gear with this item on; weapon pairs are completed from what he owns
    const g = D.gb(p), it = WL.ITEMS[id]; g.slots[slot] = { id: +id };
    const two = it.slot === 'twoHand', cur = WL.ITEMS[p.slots.mainHand], had2 = cur && cur.slot === 'twoHand', notes = [];
    if (slot === 'mainHand') {
      if (two) { delete g.slots.offHand; delete g.enchants.offHand; g.enchants.mainHand = { id: D.EN.two }; }
      else {
        g.enchants.mainHand = { id: D.EN.one };
        if (had2) { const o = ownedIn(p, 'offHand')[0]; if (o) { g.slots.offHand = { id: o }; notes.push('with ' + WL.ITEMS[o].name); } else notes.push('with an empty off hand'); }
      }
    } else if (slot === 'offHand' && had2) {
      const m = ownedIn(p, 'mainHand', x => x.slot !== 'twoHand')[0]; if (!m) return null;
      g.slots.mainHand = { id: m }; g.enchants.mainHand = { id: D.EN.one }; notes.push('with ' + WL.ITEMS[m].name);
    }
    return { gb: g, notes };
  };
  const legal = gb => {
    const seen = {}; for (const s in gb.slots) { const i = gb.slots[s].id; if (seen[i] && WL.ITEMS[i].unique) return false; seen[i] = 1; }
    return !WL.gearUniqueOver(gb).length;
  };
  D.variants = (p, id) => {                       // every sensible way for him to wear the item
    const it = WL.ITEMS[id], out = [];
    for (const slot of D.slotsOf(it)) {
      const a = D.put(p, slot, id); if (!a || !legal(a.gb)) continue;
      const old = p.slots[slot], n = a.notes;
      out.push({ slot, for: old || null, notes: n, gb: a.gb });
      if (it.set) for (const o of p.owned || []) {  // a set piece may pay off together with one lying in the bank
        const t = WL.ITEMS[o]; if (!t || t.set !== it.set || +o === +id) continue;
        const s2 = D.slotsOf(t)[0]; if (s2 === slot || p.slots[s2] === +o) continue;
        const g = copy(a.gb); g.slots[s2] = { id: +o }; if (legal(g)) out.push({ slot, for: old || null, notes: n.concat('with your ' + t.name), gb: g });
      }
    }
    return out;
  };
  D.bonus = id => {                               // enemy types and areas where the item does more
    const T = Object.assign({}, WL.TRINKET_FX && WL.TRINKET_FX[id], WL.ITEM_FX && WL.ITEM_FX[id]), f = [];
    ['use', 'equip', 'proc'].concat(Object.keys(T)).forEach(k => { const o = T[k]; if (o && typeof o === 'object') { for (const v in o.vs || {}) if (D.TYPES[v] && !f.some(x => x.type === v)) f.push({ type: v }); if (o.zones && o.zones.forest && !f.some(x => x.zone)) f.push({ zone: 'forest' }); } });
    return f.slice(0, 3);
  };
  D.side = race => /^(human|gnome)$/.test(race || '') ? 'Alliance' : 'Horde';
  D.listed = (id, race) => WL.nextGearListed(id, WL.ITEMS[id], { phase: 1, raid: true, faction: D.side(race) });
  D.register = L => { for (const i in L || {}) WL.ITEMS[i] = L[i]; };     // random-suffix items of an import, under numbers of their own
  D.from = it => WL.nextGearSource ? WL.nextGearSource(it) || it.from || '' : it.from || '';
  D.index = race => ({
    items: Object.keys(WL.ITEMS).filter(i => D.listed(i, race)).map(i => { const t = WL.ITEMS[i]; return { id: +i, n: t.name, s: t.slot, q: t.quality, i: t.icon, f: t.from || t.raid || '', r: t.raid || '', st: t.stats, fx: (x => x && (x.proc || x.use) ? 1 : 0)(WL.TRINKET_FX[i] || WL.ITEM_FX[i]), two: t.slot === 'twoHand' ? 1 : 0, set: t.set || 0, il: t.ilvl }; }),
    ench: Object.keys(WL.ENCHANTS).map(i => { const e = WL.ENCHANTS[i]; return { id: +i, n: e.name, i: e.icon, s: e.slots, wh: e.wh || '', v: e.stats && (e.stats.sp || e.stats.hastePct || e.stats.critPct || e.stats.hitPct || e.stats.shadowSp || e.stats.int || 0) ? 1 : 0, two: !!e.twoHand }; }),
    slots: WL.GEAR_SLOTS.map(s => ({ k: s.key, n: s.name, f: s.fits })),
    builds: Object.fromEntries(Object.keys(D.BUILDS).map(k => [k, WL.BUILDS.find(x => x.key === D.BUILDS[k].key).talents]))
  });
  const est = (st, fire) => { let v = 0; for (const k in st || {}) v += (D.W[k === (fire ? 'fireSp' : 'shadowSp') ? 'sp' : k] || 0) * st[k]; return v; };
  D.candidates = p => {                           // short list per slot: best looking raid and non-raid items he does not wear
    const worn = new Set(Object.values(p.slots)), skip = new Set((p.skip || []).concat(p.owned || [])), out = new Set();
    const pool = Object.keys(WL.ITEMS).filter(i => D.listed(i, p.race) && !worn.has(+i) && !skip.has(+i));
    WL.GEAR_SLOTS.forEach(s => {
      const L = pool.filter(i => fits(s.key, WL.ITEMS[i])).map(i => [i, est(WL.ITEMS[i].stats, /^(FD|IP|ID)$/.test(p.build || ''))]).sort((a, b) => b[1] - a[1]);
      if (/^trinket/.test(s.key)) { L.filter(x => (WL.TRINKET_FX && WL.TRINKET_FX[x[0]]) || x[1] > 5).slice(0, 14).forEach(x => out.add(+x[0])); return; }
      const two = x => WL.ITEMS[x[0]].slot === 'twoHand';
      (s.key === 'mainHand' ? [L.filter(two), L.filter(x => !two(x))] : [L]).forEach(M => {
        M.filter(x => !WL.ITEMS[x[0]].raid).slice(0, 3).forEach(x => out.add(+x[0]));
        M.filter(x => WL.ITEMS[x[0]].raid).slice(0, 5).forEach(x => out.add(+x[0]));
      });
      L.filter(x => WL.ITEMS[x[0]].set === 2100).forEach(x => out.add(+x[0]));
    });
    return [...out];
  };
  // ---- SimulationCraft import (/simc in WoW Forever, addon 12.1.7): everything in the text is data and is only read, never run
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', NODES = WL.TALENTS.slice().sort((a, b) => a.wid - b.wid);
  D.decodeTalents = str => {                      // the game's loadout string: version, spec, 128-bit hash, then one entry per talent in id order
    const bits = []; for (const ch of String(str)) { const v = B64.indexOf(ch); if (v < 0) return null; for (let i = 0; i < 6; i++) bits.push(v >> i & 1); }
    let q = 0; const rd = n => { let v = 0; for (let i = 0; i < n; i++) v += (bits[q++] || 0) * 2 ** i; return v; };
    if (rd(8) !== 2) return null; rd(16); q += 128; const T = {};
    for (const n of NODES) { if (!rd(1)) continue; if (!rd(1)) continue; T[n.key] = rd(1) ? rd(6) : n.ranks; if (rd(1)) rd(2); }
    return T;
  };
  D.closest = T => { let best = 'WR', top = -1; for (const k in D.BUILDS) { const t = WL.BUILDS.find(b => b.key === D.BUILDS[k].key).talents, n = Object.keys(T).reduce((a, x) => a + Math.min(T[x], t[x] || 0), 0); if (n > top) { top = n; best = k; } } return best; };
  D.importSimc = text => {
    const L = String(text || '').slice(0, 200000).split(/\r?\n/), o = { slots: {}, enchants: {}, owned: [], custom: {}, unknown: [], notes: [] }; let name = '', bag = false, cn = 0;
    const MAP = { main_hand: 'mainHand', off_hand: 'offHand' }, KEYS = WL.GEAR_SLOTS.map(x => x.key).filter(k => k !== 'shirt' && k !== 'tabard');
    const cls = L.map(l => /^(warlock|druid|hunter|mage|paladin|priest|rogue|shaman|warrior|deathknight|monk|demonhunter|evoker)="([^"]{1,60})"/.exec(l)).find(Boolean);
    if (!cls) throw new Error('That does not look like a /simc export. Copy the whole text from the addon window.');
    o.name = cls[2]; if (cls[1] !== 'warlock') throw new Error(cls[2] + ' is a ' + cls[1] + '. This tool only knows Warlocks.');
    const take = (id, bonus, nm) => {             // → a number in WL.ITEMS, or 0
      const base = nm.replace(/ \(\d+\)$/, ''), e = WL.rolledItem(+id, bonus); // the sim's own table of random suffixes ("of Shadow Wrath")
      if (!e) return WL.ITEMS[id] ? +id : 0;
      if (e.id) return e.id;
      if (e.custom.rollUnknown) o.notes.push(base + ': the random bonus is not known, so it counts without it.');
      const n = 900000000 + (+id % 1000000) * 100 + cn++ % 100, ref = WL.ITEMS[id];
      o.custom[n] = Object.assign({ icon: ref ? ref.icon : 0, from: 'Random drop', src: 'drop', wid: +id }, e.custom, { name: base || e.custom.name }); WL.ITEMS[n] = o.custom[n]; return n;
    };
    for (let l of L) {
      if (/^###/.test(l)) { bag = /Gear from Bags/.test(l); continue; }
      let m = /^race=([a-z_]+)/.exec(l); if (m) { const r = m[1].replace(/^(scourge|forsaken)$/, 'undead'); if (WL.RACES[r] && r !== 'none') o.race = r; else o.notes.push('Your race is not in the simulator, so racials are left out.'); continue; }
      m = /^level=(\d+)/.exec(l); if (m) { o.level = +m[1]; continue; }
      m = /^talents=([A-Za-z0-9+/]+)/.exec(l); if (m) { const T = D.decodeTalents(m[1]); if (T && Object.values(T).reduce((a, x) => a + x, 0) > 0) { const b = D.closest(T); if (!D.check(b, T).length) { o.build = b; const std = WL.BUILDS.find(x => x.key === D.BUILDS[b].key).talents; if (JSON.stringify(Object.entries(std).sort()) !== JSON.stringify(Object.entries(T).sort())) o.talents = T; } else o.notes.push('Your talents could not be used' + (o.level && o.level < 60 ? ' (not level 60 yet)' : '') + '. Pick your build at the top.'); } continue; }
      m = /^(# )?([a-z_]+\d?)=,id=(\d+)(.*)$/.exec(l);
      if (m) { const k = MAP[m[2]] || m[2]; if (!KEYS.includes(k)) { name = ''; continue; } const bonus = ((m[4].match(/(?:^|,)bonus_id=([\d/]+)/) || [])[1] || '').split('/').filter(Boolean).map(Number), en = +((m[4].match(/(?:^|,)enchant_id=(\d+)/) || [])[1] || 0), id = take(+m[3], bonus, name);
        if (m[1]) { if (bag && id && D.slotsOf(WL.ITEMS[id]).length && est(WL.ITEMS[id].stats) + ((WL.TRINKET_FX[id] || WL.ITEM_FX[id]) ? 5 : 0) > 0) o.owned.push(id); }
        else if (!id) o.unknown.push(name.replace(/ \(\d+\)$/, '') || 'item ' + m[3]);
        else { o.slots[k] = id; if (en && WL.ENCHANTS[en]) o.enchants[k] = en; }
        name = ''; continue; }
      m = /^# (.{1,90} \(\d+\))$/.exec(l); if (m) name = m[1];
    }
    if (!Object.keys(o.slots).length) throw new Error('No gear in that text. Copy the whole window, from the first line to the last.');
    o.owned = [...new Set(o.owned)].filter(i => !Object.values(o.slots).includes(i)); return o;
  };
  D.starter = b => ({ slots: Object.assign({}, WL.PRE_RAID_BIS[D.BUILDS[b].key]), enchants: {}, owned: [], skip: [], build: b, race: 'troll' });

  D.hash = p => JSON.stringify([Object.keys(p.slots).sort().map(s => [s, p.slots[s]]), Object.keys(p.enchants).sort().map(s => [s, p.enchants[s]]), (p.owned || []).slice().sort(), p.build || 'WR', p.talents || 0, p.race || 'troll']);
})(typeof window !== 'undefined' ? window : self);
