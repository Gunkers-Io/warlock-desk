// Raw answers for the log review page. Names of everybody but the player are replaced before anything is saved.
import { writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const [, , site, out] = process.argv, imp = f => import(pathToFileURL(resolve(site, f)).href);
const { makeApi } = await imp('wcl/api.js'), { loadReport } = await imp('wcl/report.js'), { parseLink } = await imp('wcl/links.js'), R = await imp('src/read.js');
const tk = (await (await fetch('https://www.warcraftlogs.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(process.env.WCL_ID.trim() + ':' + process.env.WCL_SECRET.trim()).toString('base64') }, body: 'grant_type=client_credentials' })).json()).access_token;
const api = makeApi({ getToken: () => tk, fetchFn: (u, o) => fetch(u.replace('/v2/user', '/v2/client'), o) }), ask = q => api.query('forever', q, {});
let last = [0, 0]; const cost = async w => { const r = (await ask('query{rateLimitData{pointsSpentThisHour databasePointsSpentThisHour}}')).rateLimitData, n = [r.pointsSpentThisHour, r.databasePointsSpentThisHour]; console.log(`COST ${w}: ${(n[0] - last[0]).toFixed(1)} points, ${(n[1] - last[1]).toFixed(1)} list. Total ${n[0].toFixed(0)}/${n[1].toFixed(0)}`); last = n; };
const js = x => typeof x === 'string' ? JSON.parse(x) : x;
await cost('start');
for (const [code, who] of [['A3npTQtxZzRm4B21', process.argv[4] ? 1 : 0], ['QP1KXLCG6ay7qNhF', 0]]) { try {
  const rep = await loadReport(api, parseLink('https://forever.warcraftlogs.com/reports/' + code)); await cost('open'); const M = (await R.marks(api, [code]))[code] || {}; await cost('parses');
  const all = R.roster(rep), fs = rep.fights.filter(f => f.encounterID > 0 && f.kill), spec = (p, f) => ((M[f.reportFight] || {}).p || []).find(x => x.name === p.name), me = all.find(p => /^Crude Snail$/i.test(p.name)); console.log(code, fs.length, 'kills', !!me);
  const others = who ? all.filter(p => p !== me && fs.some(f => (spec(p, f) || {}).role === 'dps')) : [];
  const graph = {}; for (const f of fs) graph[f.uid] = js((await ask(`query{reportData{report(code:"${code}",allowUnlisted:true){graph(dataType:DamageDone,fightIDs:[${f.reportFight}],startTime:${f.start},endTime:${f.end})}}}`)).reportData.report.graph); await cost('graphs');
  const alias = new Map(all.map((p, i) => [p.name, p === me ? 'Crude Snail' : p.cls + ' ' + i])), nm = n => alias.get(n) || n; const P = [];
  for (const p of [me, ...others].filter(Boolean)) { const F = fs.filter(f => p.fights.includes(f.uid)); if (!F.length) continue; const ids = F.map(f => f.reportFight), a = Math.min(...F.map(f => f.start)) - 4000, b = Math.max(...F.map(f => f.end)), ev = await R.events(api, rep, F, p); await cost(p.cls + ' events'); const E = q => api.events('forever', code, { fightIDs: ids, startTime: a, endTime: b, ...q }).catch(e => { console.log('NO', JSON.stringify(q), e.message, e.detail || ''); return []; });
    const info = await E({ dataType: 'CombatantInfo', sourceID: p.id }), buffs = await E({ dataType: 'Buffs', targetID: p.id }); await cost('buffs ' + buffs.length); const debuffs = await E({ dataType: 'Debuffs', targetID: p.id, hostilityType: 'Friendlies' }); await cost('debuffs ' + debuffs.length);
    P.push({ p: { ...p, name: nm(p.name) }, ev, info, buffs, debuffs }); }
  const cid = (Object.values(M).flatMap(f => f.p).find(x => x.name === me.name) || {}).cid; console.log('has character id', !!cid);
  let past = null; try { past = (await ask(`query{characterData{character(id:${+cid}){${fs.map(f => `e${f.encounterID}:encounterRankings(encounterID:${f.encounterID},metric:dps)`).join(' ')}}}}`)).characterData.character; } catch (e) { console.log('NO past', e.message, e.detail || ''); } await cost('earlier kills');
  for (const f of Object.values(M)) for (const x of f.p) { x.name = nm(x.name); delete x.cid; }
  for (const g of Object.values(graph)) for (const s of ((g.data || g).series) || []) { s.name = nm(s.name); delete s.guid; }
  const o = { code, start: rep.startTime, end: rep.endTime, fights: rep.fights, actors: [...rep.actors.values()].map(a => ({ ...a, name: nm(a.name), server: '' })), abilities: [...rep.abilities.values()], M, graph, P, past };
  writeFileSync(`${out}/${code}.json.gz`, gzipSync(JSON.stringify(o)));
} catch (e) { console.log('FAILED', code, e.message, e.detail || '', e.stack); } }
