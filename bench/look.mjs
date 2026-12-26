// A look around, for building only.
import { client } from './wcl.mjs';
const w = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET }), t = async (n, q) => { try { return await w.ask(n, q); } catch (e) { console.log(n, 'ERR', e.message); return null; } };
const d = await t('exp', 'worldData{expansions{id name zones{id name encounters{id name}}}}'); for (const e of d.worldData.expansions) console.log(e.id, e.name, '|', (e.zones || []).map(z => `${z.id} ${z.name}(${(z.encounters || []).length})`).join('; ').slice(0, 700));
const s = await t('schema', 'a:__type(name:"WorldData"){fields{name args{name type{name kind ofType{name}}}}} b:__type(name:"ReportData"){fields{name args{name type{name kind}}}} c:__type(name:"Report"){fields{name}}'); if (s) for (const k of ['a', 'b', 'c']) console.log(JSON.stringify(s[k].fields.map(f => f.args ? f.name + '(' + f.args.map(a => a.name).join(',') + ')' : f.name)));
const r = await t('reports', 'reportData{reports(limit:5){data{code zone{id name expansion{id name}} masterData{gameVersion}}}}'); if (r) console.log(JSON.stringify(r.reportData.reports.data.map(x => [x.zone, x.masterData])));
console.log(w.cost, w.rate());
