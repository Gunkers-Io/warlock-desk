// A look around, for building only. No names.
import { client, parsed } from './wcl.mjs'; import { reportsQuery } from './harvest.mjs';
const w = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET });
const r = (await w.ask('reports', reportsQuery(3002, 3, 12, Date.now() - 2 * 864e5))).reportData.reports.data; let raw = 0;
for (const x of r) { const F = x.fights.slice(0, 13); if (!F.length) { console.log('no kills'); continue; } const ids = F.map(f => f.id); let d; try { d = (await w.ask('k', `reportData{report(code:"${x.code}",allowUnlisted:true){a:events(dataType:CombatantInfo,fightIDs:[${ids}],limit:2000){data nextPageTimestamp} rankings(compare:Parses,fightIDs:[${ids}])}}`)).reportData.report; } catch (e) { console.log('ERR', e.message); continue; }
  const n = {}; for (const e of parsed(d.a.data) || []) n[e.fight] = (n[e.fight] || 0) + 1; const K = (parsed(d.rankings) || {}).data || []; console.log('age h', Math.round((Date.now() - x.startTime) / 36e5), 'fight:gear/dps ranked', F.map(f => { const k = K.find(q => q.fightID === f.id); return `${f.id}:${n[f.id] || 0}/${k ? Object.entries(k.roles || {}).map(([a, b]) => a[0] + (b.characters || []).length).join('') : 'none'}`; }).join(' '));
  if (!raw && K.length) { raw = 1; const k = JSON.parse(JSON.stringify(K[K.length - 1])); console.log(JSON.stringify(k, (key, v) => key === 'name' || key === 'server' || key === 'id' ? undefined : v).slice(0, 1500)); } }
console.log(w.cost, w.rate());
