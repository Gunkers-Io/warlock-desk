// The tiny first run. Says if the secrets work and what each request costs. Prints numbers only: no secrets, no player names.
import { client, Bad, Stop } from './wcl.mjs';
import { findBosses, bossNames, reportsQuery } from './harvest.mjs';
import { fetchKill, readKill } from './read.mjs';
const wcl = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET });
await wcl.ask('points', ''); console.log('Secrets work. Points:', wcl.rate());
if (!process.argv.includes('--only-points')) {
  const w = await findBosses(wcl, bossNames()); console.log('Raids:', w.zones.map(z => z.id + ' ' + z.name).join(', '), '| bosses', Object.keys(w.bosses).length, '| not found:', w.missing.join(', ') || 'none');
  let jobs = []; try { const r = (await wcl.ask('reports', reportsQuery(w.zones[0].id, 1, 5))).reportData.reports; jobs = r.data.flatMap(x => x.fights.filter(f => w.bosses[f.encounterID]).slice(0, 1).map(f => [x.code, f.id])); console.log('Random raids can be listed:', r.data.length, 'reports,', jobs.length, 'with kills'); } catch (e) { if (e instanceof Stop) throw e; console.log('RANDOM RAIDS CANNOT BE LISTED:', e.message); }
  for (const [code, f] of jobs.slice(0, 2)) try { const raw = await fetchKill(wcl, code, f), k = readKill(raw), D = k.players.filter(p => p.role === 'dps'), off = D.filter(p => p.wcl).map(p => Math.abs(p.dps / p.wcl - 1)).sort((a, b) => a - b);
    console.log({ boss: w.bosses[k.boss], dur: k.dur, players: k.players.length, dps: D.length, events: raw.dmg.length, casts: raw.casts.length, gearKnown: k.players.filter(p => p.info).length, statsKnown: Object.keys((D[0] || {}).st || {}).length, buffsFromOthers: Math.max(0, ...D.map(p => p.raid.length)), medianGapToWarcraftLogs: off.length ? +(off[off.length >> 1] * 100).toFixed(1) + '%' : 'unknown', sizeKB: Math.round(JSON.stringify(k).length / 1024) }); } catch (e) { if (!(e instanceof Bad)) throw e; console.log('Kill could not be read:', e.message); }
  console.log('Points per request:', Object.fromEntries(Object.entries(wcl.cost).map(([k, c]) => [k, +(c.points / c.n).toFixed(1)])), 'now', wcl.rate());
}
