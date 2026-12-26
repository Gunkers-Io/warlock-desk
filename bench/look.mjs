// A look around, for building only. No names.
import { client, parsed } from './wcl.mjs';
const w = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET, reserve: 60 }), t = async (n, q, show) => { try { const d = await w.ask(n, q); console.log(n, show(d)); return d; } catch (e) { console.log(n, 'ERR', e.message); } };
const kills = (a) => `worldData{encounter(id:3343){fightRankings(metric:speed,${a})}}`, L = d => (parsed(d.worldData.encounter.fightRankings) || {}), sh = d => { const c = L(d), r = c.rankings || []; return JSON.stringify({ more: c.hasMorePages, err: c.error, n: r.length }) + (r.length ? ` ${Math.round(r[0].duration / 1000)}s to ${Math.round(r[r.length - 1].duration / 1000)}s, days old ${[r[0], r[r.length - 1]].map(q => Math.round((Date.now() - q.startTime) / 864e5))}` : ''); };
const f = await t('all p1', kills('page:1'), sh), R = L(f).rankings; console.log(JSON.stringify(R.slice(0, 3).map(r => r.server)), 'guild keys', Object.keys(R[0].guild || {}));
const s = R[0].server, slug = String(s.name).toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '-'), reg = s.region;
for (const p of [1, 8, 20]) await t(`realm ${slug} p${p}`, kills(`serverRegion:"${reg}",serverSlug:"${slug}",page:${p}`), sh);
for (const p of [1, 20]) await t(`region ${reg} p${p}`, kills(`serverRegion:"${reg}",page:${p}`), sh);
for (const b of [1, 5, 60]) for (const p of [1, 20]) await t(`bracket ${b} p${p}`, kills(`bracket:${b},page:${p}`), sh);
const now = Date.now(); for (const [a, b] of [[4, 3], [10, 9]]) for (const p of [1, 10, 20]) await t(`date ${a}d p${p}`, kills(`filter:"date.${now - a * 864e5}.${now - b * 864e5}",page:${p}`), sh);
await t('zone', 'worldData{zone(id:3002){brackets{type min max bucket} partitions{id name default} difficulties{id name sizes}} regions{slug}}', d => JSON.stringify(d.worldData));
console.log(w.cost, w.rate());
