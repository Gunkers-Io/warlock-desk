// Safety check before an update goes live. node tools/check.js
const assert = require('assert'), { Desk: D } = require('./node-desk.js'), { sample } = require('./timport.js');
const p = D.importSimc(sample());
assert.equal(Object.keys(p.slots).length, 16, 'import: 16 slots'); assert.equal(p.build, 'WR'); assert.equal(p.race, 'troll');
assert(!p.unknown.length, 'import: unknown items ' + p.unknown); assert.throws(() => D.importSimc('druid="A"\nlevel=36'), /druid/);
for (const b of ['WR', 'SD', 'FD', 'IP']) {
  assert(Object.keys(D.starter(b).slots).length >= 14, 'starter set ' + b);
  const d = [0, 1].map(c => D.run({ b, gb: D.gb(p), c, n: 250, race: 'troll' })), m = (d[0] + d[1]) / 2;
  assert(m > 450 && m < 1100, b + ' damage looks wrong: ' + m); console.log(b, m.toFixed(1));
}
for (const r of ['troll', 'gnome']) { const n = D.index(r).items.length; assert(n > 1200, 'only ' + n + ' items for ' + r); console.log(r, n, 'items'); }
const t = Object.keys(require('../tips.json')).length; assert(t > 1500, 'only ' + t + ' tooltips'); console.log('all good');
