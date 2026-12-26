// Loads the same files as worker.js into Node. exports Desk and WL.
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..');
const ctx = { console, JSON, Date }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
const w = fs.readFileSync(root + '/worker.js', 'utf8'), files = [...w.slice(0, w.indexOf('onmessage')).matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
module.exports = { Desk: ctx.Desk, WL: ctx.WL };
