// The tiny first run. Says if the secrets work and what each request costs. Prints numbers only: no secrets, no player names.
import { client, Bad, Stop } from './wcl.mjs';
import { findBosses, bossNames, killPage } from './harvest.mjs';
import { pages, slices } from './pick.mjs';
import { fetchKill, readKill } from './read.mjs';
const wcl = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET });
await wcl.ask('points', ''); console.log('Secrets work. Points:', wcl.rate());
if (!process.argv.includes('--only-points')) {
  const w = await findBosses(wcl, bossNames()); console.log('Raids:', w.zones.map(z => z.id + ' ' + z.name).join(', '), '| bosses', Object.keys(w.bosses).length, '| not found:', w.missing.join(', ') || 'none');
  const boss = +Object.keys(w.bosses)[Math.floor(Math.random() * 20)], from = slices(Date.now(), Math.random, 6), jobs = [];
  for (const [f] of from) { const n = await pages(async p => (await killPage(wcl, boss, f, p)).length > 0), L = n ? await killPage(wcl, boss, f, n) : []; console.log(w.bosses[boss], 'slice', Math.round((Date.now() - f) / 864e5) + ' days old:', n, 'pages, slowest', L.length ? Math.round(L[L.length - 1].dur) + ' s' : '-'); if (L.length && jobs.length < 3) { const j = L[Math.floor(Math.random() * L.length)]; jobs.push([j.code, j.fight]); } }
  for (const [code, f] of jobs) try { const raw = await fetchKill(wcl, code, f), k = readKill(raw), D = k.players.filter(p => p.role === 'dps'), off = D.filter(p => p.wcl).map(p => Math.abs(p.dps / p.wcl - 1)).sort((a, b) => a - b);
    console.log({ boss: w.bosses[k.boss], dur: k.dur, players: k.players.length, dps: D.length, parses: D.map(p => p.pct).sort((a, b) => a - b).join(' '), events: raw.dmg.length, casts: raw.casts.length, gearKnown: k.players.filter(p => p.info).length, statsKnown: Object.keys((D[0] || {}).st || {}).length, buffsFromOthers: Math.max(0, ...D.map(p => p.raid.length)), medianGapToWarcraftLogs: off.length ? +(off[off.length >> 1] * 100).toFixed(1) + '%' : 'unknown', sizeKB: Math.round(JSON.stringify(k).length / 1024) }); } catch (e) { if (!(e instanceof Bad)) throw e; console.log('Kill could not be read:', e.message); }
  console.log('Points per request:', Object.fromEntries(Object.entries(wcl.cost).map(([k, c]) => [k, +(c.points / c.n).toFixed(1)])), 'now', wcl.rate());
}
