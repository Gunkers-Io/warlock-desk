// A look around, for building only.
import { client } from './wcl.mjs';
const w = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET }), t = async (n, q) => { try { return await w.ask(n, q); } catch (e) { console.log(n, 'ERR', e.message); return null; } };
const ids = []; for (let b = 1000; b <= 9000; b += 1000) for (let i = 0; i < 60; i++) ids.push(b + i);
for (let i = 0; i < ids.length; i += 90) { const d = await t('zones', 'worldData{' + ids.slice(i, i + 90).map(z => `z${z}:zone(id:${z}){id name expansion{id name} encounters{id name}}`).join(' ') + '}'); if (d) for (const z of Object.values(d.worldData)) if (z) console.log(z.id, z.name, '|', z.expansion && z.expansion.id + ' ' + z.expansion.name, '|', z.encounters.slice(0, 25).map(e => e.id + ' ' + e.name).join('; ').slice(0, /hyjal|barrow|onyx/i.test(z.name) ? 900 : 90)); }
console.log(w.cost, w.rate());
