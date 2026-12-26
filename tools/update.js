// Copies the newest sim files over sim/ and rebuilds the tooltips. node tools/update.js <clone of XNWLK/WarlockSIM>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), root = path.join(__dirname, '..'), src = path.resolve(process.argv[2]);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
for (const f of walk(root + '/sim').filter(f => f.endsWith('.js'))) fs.copyFileSync(path.join(src, path.relative(root + '/sim', f)), f);
fs.copyFileSync(src + '/art/items/icons.jpg', root + '/sim/icons.jpg'); fs.copyFileSync(src + '/LICENSE', root + '/sim/LICENSE.txt');
execFileSync('node', ['tools/tips.js', src + '/data/item-tips.js'], { cwd: root });
const v = (fs.readFileSync(src + '/PATCHNOTES.md', 'utf8').match(/\bv(\d{3,})\b/i) || [])[1], h = root + '/index.html';
if (v) fs.writeFileSync(h, fs.readFileSync(h, 'utf8').replace(/(Warlock Sim<\/a>) v\d+/, '$1 v' + v)); console.log('sim is now v' + (v || '?'));
