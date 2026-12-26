// Runs the simulator off the page's main thread. Jobs in: { id, k: 'run' | 'index' | 'variants' | 'candidates', ... }
self.window = self;
importScripts('sim/data/consumables.js', 'sim/data/config.js', 'sim/data/talents.js', 'sim/data/spells.js', 'sim/data/races.js', 'sim/data/builds.js', 'sim/data/trinkets.js', 'sim/data/pre-bis-gear.js',
  'sim/engine/stats.js', 'sim/engine/spelltable.js', 'sim/engine/rng.js', 'sim/engine/resist.js', 'sim/engine/rotation.js', 'sim/engine/sim.js', 'sim/engine/custom-builds.js',
  'sim/data/items.js', 'sim/data/item-db.js', 'sim/data/pre-raid-bis.js', 'sim/data/enchant-phases.js', 'sim/app/gear-builder.js', 'sim/app/next-gear.js', 'sim/data/item-rolls.js', 'core.js');
onmessage = e => {
  const j = e.data; let r, err;
  try {
    if (j.reg) Desk.register(j.reg);
    if (j.k === 'reg') r = 1;
    else if (j.k === 'import') r = Desk.importSimc(j.text);
    else if (j.k === 'starter') r = Desk.starter(j.b);
    else if (j.k === 'run') r = Desk.run(j);
    else if (j.k === 'index') r = Desk.index(j.race);
    else if (j.k === 'variants') r = { v: Desk.variants(j.p, j.item), base: Desk.gb(j.p), bonus: Desk.bonus(j.item) };
    else if (j.k === 'check') r = Desk.check(j.b, j.talents);
    else if (j.k === 'link') r = { talents: (WL.parseWowheadTalents(j.text) || {}).talents || WL.parseWowheadTalents(j.text) };
    else if (j.k === 'candidates') r = { ids: Desk.candidates(j.p), base: Desk.gb(j.p) };
  } catch (x) { err = String(x && x.message || x); }
  postMessage({ id: j.id, r, err });
};
