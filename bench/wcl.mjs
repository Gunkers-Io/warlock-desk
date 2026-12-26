// Warcraft Logs v2 with client credentials. Never prints the id, the secret or the token.
const LISTS = new Set(['kill list', 'rankings', 'kill']);
const HOST = 'https://www.warcraftlogs.com', RATE = 'rateLimitData{limitPerHour pointsSpentThisHour pointsResetIn databaseLimitPerHour databasePointsSpentThisHour currentRequest}';
export class Stop extends Error {}                  // out of points: finish quietly, the next run carries on
export class NoLists extends Stop {}                // out of database points: no lists or rankings this hour, reading fights may still work
export class Bad extends Error {}                   // this one request is no good: skip it

// what is wrong with the keys, in words, never the keys
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, PUBLIC = ['01a2b377-a073-72e9-8c25-a0599a62cd6a', '01a2b471-db38-7020-b025-63aeed700325'];
export const shape = (id, secret) => id === secret ? (UUID.test(id) ? 'Both hold the client ID: WCL_SECRET is wrong.' : 'Both hold the secret: WCL_ID is wrong.') : UUID.test(secret) && !UUID.test(id) ? 'They look swapped.' : !UUID.test(id) ? 'WCL_ID does not look like a client ID.' : PUBLIC.includes(id) ? 'WCL_ID is one of the two public clients, which have no secret.' : UUID.test(secret) ? 'WCL_SECRET holds a client ID, not a secret.' : /\s/.test(secret) ? 'WCL_SECRET has a space or line break inside.' : secret.length < 30 ? 'WCL_SECRET looks cut off.' : 'Both have the right form, so the secret does not belong to this ID.';
const room = x => typeof x === 'function' ? x() : x;
export function client({ id, secret, fetchFn = fetch, reserve = 150, lists = 5, wait = ms => new Promise(r => setTimeout(r, ms)), timeout = 90000 }) {
  if (!id || !secret) throw new Error('WCL_ID or WCL_SECRET is missing');
  id = id.trim(); secret = secret.trim();            // a pasted space or line end is not part of the key
  let token = null, rate = null; const cost = {};
  const hide = s => [id, secret, token].filter(Boolean).reduce((t, x) => t.split(x).join('***'), String(s)).slice(0, 300);
  const post = async (path, headers, body) => {
    let r, text;
    try { r = await fetchFn(HOST + path, { method: 'POST', redirect: 'error', headers, body, signal: AbortSignal.timeout(timeout) }); text = await r.text(); }
    catch (e) { return { status: 0, json: null, why: hide(e.message) }; }
    let json = null; try { json = JSON.parse(text); } catch { /* an html error page */ }
    return { status: r.status, json, why: 'HTTP ' + r.status };
  };
  async function login() {
    for (let go = 0; go < 3; go++) {
      const r = await post('/oauth/token', { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') }, 'grant_type=client_credentials');
      if (r.status === 200 && r.json && r.json.access_token) { token = r.json.access_token; return; }
      if (r.status === 400 || r.status === 401) throw new Error('Warcraft Logs refused WCL_ID and WCL_SECRET (' + r.status + '). ' + shape(id, secret));
      await wait(4000 * (go + 1));
    }
    throw new Error('Could not sign in to Warcraft Logs');
  }
  // kind is only a label for the price list. need: points this request may cost
  async function ask(kind, query, need = 10) {
    if (!token) await login();
    if (rate && rate.limitPerHour - rate.pointsSpentThisHour - need < room(reserve)) throw new Stop('hourly points used up');
    if (rate && LISTS.has(kind) && rate.databaseLimitPerHour - rate.databasePointsSpentThisHour < room(lists)) throw new NoLists('hourly list points used up');
    for (let go = 0; ; go++) {
      const r = await post('/api/v2/client', { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, JSON.stringify({ query: `query{${RATE} ${query}}` }));
      if (r.status === 429) throw new Stop('Warcraft Logs says slow down');
      if (r.status === 401 && go < 1) { await login(); continue; }
      if ((r.status === 0 || r.status >= 500) && go < 3) { await wait(3000 * 2 ** go); continue; }
      if (!r.json) throw new Bad(r.why);
      const now = r.json.data && r.json.data.rateLimitData;
      if (now) { rate = now; const q = now.currentRequest || {}, c = cost[kind] = cost[kind] || { n: 0, points: 0, lists: 0 }; c.n++; c.points += q.total || 0; c.lists += q.database || 0; }
      if (r.json.errors && r.json.errors.length) { const m = hide(r.json.errors.map(e => e.message).join('; ')); if (/database points/i.test(m)) throw new NoLists(m); if (/rate limit|too many|points remaining/i.test(m)) throw new Stop(m); throw new Bad(m); }
      if (!r.json.data) throw new Bad(r.why);
      return r.json.data;
    }
  }
  return { ask, rate: () => rate, cost };
}
export const parsed = x => typeof x === 'string' ? JSON.parse(x) : x;
export const word = s => { if (!/^[A-Za-z0-9:]+$/.test(String(s))) throw new Bad('odd value from Warcraft Logs'); return String(s); };
