// Warlock desk. Plain answers first; numbers only behind "Why?". All fights run in worker.js through core.js. GPL-3.0.
{
const $ = i => document.getElementById(i), esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const copy = o => JSON.parse(JSON.stringify(o)), avg = a => a.reduce((s, x) => s + x, 0) / a.length;
const NAMES = { WR: 'Wrack', SD: 'Shadow Demo', FD: 'Fire Demo', IP: 'Incinerate, Succubus out', ID: 'Incinerate, no demon' }, FAM = { WR: 0, SD: 1, FD: 1, IP: 2, ID: 2 };
const SLOT = { head: 'Head', neck: 'Neck', shoulder: 'Shoulder', back: 'Back', chest: 'Chest', wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet', finger1: 'Ring 1', finger2: 'Ring 2', trinket1: 'Trinket 1', trinket2: 'Trinket 2', mainHand: 'Weapon', offHand: 'Off hand', ranged: 'Wand' };
const Q = { uncommon: 2, rare: 3, epic: 4, legendary: 4, common: 1 };
let P, SHIP, FACTS, SCAN, TIPS, IX, IT = {}, EN = {}, db = null, SETS = {}, LOG = [];

// ---- workers: a small pool, jobs in order
const N = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1)), W = [], wait = new Map(), que = []; let jid = 0;
const pump = () => { for (const w of W) if (!w.busy && que.length) { const f = que.findIndex(x => !x.lo), j = que.splice(f < 0 ? 0 : f, 1)[0]; w.busy = 1; w.postMessage(j); } };
const addWorker = () => { const w = new Worker('worker.js'); w.onmessage = e => { w.busy = 0; const p = wait.get(e.data.id); wait.delete(e.data.id); if (p) e.data.err ? p[1](new Error(e.data.err)) : p[0](e.data.r); pump(); }; w.onerror = e => { w.busy = 0; for (const p of wait.values()) p[1](new Error(e.message || 'The fight engine did not load')); wait.clear(); }; W.push(w); };
const M = () => P.build || 'WR', ALT = () => M() === 'WR' ? 'SD' : 'WR';
const job = j => new Promise((a, b) => { j.id = ++jid; if (P && P.custom) j.reg = P.custom; wait.set(j.id, [a, b]); que.push(j); pump(); });
const runs = (b, gb, x, talents, cs = [0, 1, 2, 3], n = 500, lo = 0) => Promise.all(cs.map(c => job({ k: 'run', b, gb, x, talents: talents || (talents !== 0 && b === M() && P.talents) || null, race: P.race || 'troll', c, n, lo })));
const stat = (a, b) => { const d = a.map((x, i) => x - b[i]), m = avg(d); return [m, 2.8 * Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, d.length - 1) / d.length)]; };
const hash = p => JSON.stringify([Object.keys(p.slots).sort().map(s => [s, p.slots[s]]), Object.keys(p.enchants).sort().map(s => [s, p.enchants[s]]), (p.owned || []).slice().sort(), p.build || 'WR', p.talents || 0, p.race || 'troll']);
const gbOf = p => { const g = { on: true, slots: {}, enchants: {}, manual: {} }; for (const s in p.slots) if (p.slots[s]) g.slots[s] = { id: p.slots[s] }; for (const s in p.enchants) if (p.enchants[s] && g.slots[s]) g.enchants[s] = { id: p.enchants[s] }; return g; };

// ---- icons, tooltips, links
const icon = t => t ? `<span class="ic q${Q[t.q] || 1}" style="background-image:url(sim/icons.jpg);background-position:-${(t.i % 24) * 36}px -${Math.floor(t.i / 24) * 36}px"></span>` : '<span class="ic none"></span>';
const wh = id => `https://www.wowhead.com/forever/item=${+id}`;
const src = t => (t.f || '').replace(/^Drop: /, '').replace(/^Token: .*\((.*)\)$/, '$1 (tier token)') || (/^(Premier|Outrider|Defiler)/.test(t.n) ? 'PvP reward' : 'Source not known');
const itm = (t, sub) => `<span class="it" data-tip="${t.id}">${icon(t)}<span><b class="q${Q[t.q] || 1}">${esc(t.n)}</b><small>${esc(sub == null ? src(t) : sub)}</small></span></span>`;
const lines = id => { const L = TIPS && TIPS[(IT[id] || {}).wid || id]; return L ? L.map((l, i) => { const k = l.indexOf('|'), q = l.slice(0, k), x = esc(l.slice(k + 1)); return `<div class="${/^q\d?$/.test(q) ? q : ''}">${i ? x : '<b>' + x + '</b>'}</div>`; }).join('') : ''; };
const SIG = '<svg class="bgs" viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="100" cy="100" r="96" stroke-width="3"/><circle cx="100" cy="100" r="84" stroke-width="7" stroke-dasharray="2 9"/><circle cx="100" cy="100" r="74" stroke-width="2"/><path d="M100 26 164 137H36Z M100 174 36 63H164Z" stroke-width="3"/><circle cx="100" cy="100" r="30" stroke-width="3"/><path d="M100 78c14 14 14 30 0 44-14-14-14-30 0-44Z" fill="currentColor"/></svg>';
const pips = n => `<span class="pip" role="img" aria-label="${['', 'Small', 'Solid', 'Big'][n]} upgrade">${[1, 2, 3].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
const tip = id => lines(id) ? `<div class="tip">${lines(id)}<div style="margin-top:8px"><a href="${wh((IT[id] || {}).wid || id)}" target="_blank" rel="noopener">Open on Wowhead</a></div></div>` : '';

// ---- judging a gain
const judge = (d, se, fx) => { const a = Math.abs(d), same = a < 3 || a < se; return { same, up: d > 0, size: a < 8 ? 'small' : a < 20 ? 'solid' : 'big', sure: same ? (a < 2 && !fx ? 3 : 2) : fx ? 2 : a >= 5 && a > 2 * se ? 3 : 2 }; };
const conf = (n, why) => `<div class="conf"><i class="f"></i><i class="${n > 1 ? 'f' : ''}"></i><i class="${n > 2 ? 'f' : ''}"></i><span>${n > 2 ? 'Confident' : n > 1 ? 'Fairly sure' : 'Not sure'}${n < 3 && why ? '. ' + esc(why) : ''}</span></div>`;
// the character sheet: left column head to weapon, right column hands to trinkets
const ORDER = ['head', 'hands', 'neck', 'waist', 'shoulder', 'legs', 'back', 'feet', 'chest', 'finger1', 'wrist', 'finger2', 'mainHand', 'trinket1', 'offHand', 'trinket2', 'ranged'];
const slotsOf = s => { const two = s.slots.mainHand && IT[s.slots.mainHand] && IT[s.slots.mainHand].two; let L = ORDER.filter(x => !(two && x === 'offHand')); if (two) { L = L.filter(x => x !== 'ranged'); L.splice(L.indexOf('trinket2'), 0, 'ranged'); } return L; };
const ENS = ['head', 'back', 'chest', 'wrist', 'hands', 'legs', 'feet', 'mainHand'];
const doll = (s, attr, hit) => slotsOf(s).map(x => { const t = IT[s.slots[x]], e = EN[s.enchants[x]]; return `<button type="button" ${attr(x)} class="${hit(x) ? 'hit' : ''}" aria-label="${SLOT[x]}: ${esc(t ? t.n : 'empty')}"${t ? ` data-tip="${t.id}"` : ''}><span class="it">${icon(t)}<span>${t ? `<b class="q${Q[t.q] || 1}">${esc(t.n)}</b><small>${esc(e ? e.n : ENS.includes(x) ? 'No damage enchant' : SLOT[x])}</small>` : `<small>${SLOT[x]}: empty</small>`}</span></span></button>`; }).join('');
const drawDoll = hit => { if (IX) $('doll').innerHTML = doll(P, x => `data-me="${x}"`, x => x === hit); };
const num = d => (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(0);

// ---- saving
const LS = { get(k) { try { return JSON.parse(localStorage.getItem('wdesk:' + k)); } catch (e) { return null; } }, set(k, v) { localStorage.setItem('wdesk:' + k, JSON.stringify(v)); }, del(k) { localStorage.removeItem('wdesk:' + k); } };
const cid0 = n => String(n || 'me').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60); let CH = '';
const save = async (path, val) => { try { if (!db && !SHIP) { if (!CH) return; LS.set(CH + '/' + path, val); return; } if (db) await db.doc(path).set(val); $('savemsg').textContent = db ? 'Saved.' : 'Changes are not saved in this view.'; } catch (e) { $('savemsg').textContent = 'Could not save that change.'; } };
const setProfile = p => { undo = P; P = p; learn(); P.updated = new Date().toLocaleDateString('en-CA'); save('desk/profile', P); base = {}; resetSides(); drawNext(); drawDoll(); drawWho(); };
let undo = null, base = {};
const baseRuns = b => base[b] || (base[b] = runs(b, gbOf(P)));

// ---- who you are, and the /simc import
const learn = () => { for (const i in P.custom || {}) { const t = P.custom[i]; IT[i] = { id: +i, n: t.name, s: t.slot, q: t.quality, i: t.icon || 0, f: t.from || '', r: '', st: t.stats, two: t.slot === 'twoHand' ? 1 : 0, wid: t.wid }; } };
const drawWho = () => { $('who').innerHTML = `<select id="mychar" aria-label="Character"></select> <select id="mybuild" aria-label="Your build"></select>`; const L = LS.get('chars') || {};
  $('mychar').innerHTML = (SHIP || !CH ? `<option>${esc(P.name || 'My Warlock')}</option>` : Object.keys(L).map(k => `<option value="${esc(k)}"${k === CH ? ' selected' : ''}>${esc(L[k])}</option>`).join('') + '<option value="*new">Add another…</option><option value="*del">Remove this one</option>');
  $('mybuild').innerHTML = Object.keys(NAMES).map(b => `<option value="${b}"${b === M() ? ' selected' : ''}>${NAMES[b]}${b === M() && P.talents ? ' (your talents)' : ''}</option>`).join(''); };
const openImport = () => { $('imsg').textContent = ''; $('itext').value = ''; $('imp').showModal(); $('itext').focus(); };
const doImport = async text => { const m = $('imsg'); m.className = ''; m.textContent = 'Reading…';
  try { const r = await job({ k: 'import', text }), old = SHIP ? P : LS.get(cid0(r.name) + '/desk/profile') || {}, worn = Object.values(r.slots);
    const p = { name: r.name, race: r.race || 'none', build: r.build || old.build || (P && P.name === r.name && P.build) || 'WR', slots: r.slots, enchants: r.enchants, custom: { ...(old.custom || {}), ...r.custom }, skip: old.skip || [], imported: 1,
      owned: [...new Set([...r.owned, ...(old.owned || []), ...Object.values(old.slots || {})])].filter(i => !worn.includes(i)) }; if (r.talents) p.talents = r.talents;
    if (!Object.keys(p.custom).length) delete p.custom; $('imp').close(); await become(p, true); const n = [...r.notes]; if (r.unknown.length) n.push('Not a caster item, so left out: ' + r.unknown.join(', ') + '.'); if (r.level && r.level < 60) n.push('This is built for level 60 raids, so take the answers lightly at ' + r.level + '.');
    $('ans').innerHTML = SIG + `<div><div class="big mid yes">You're in</div><p>${esc(r.name)}: ${worn.length} items worn, ${r.owned.length} more in your bags. Playing ${NAMES[p.build]}${p.talents ? ' with your own talents' : ''}.</p>${n.length ? `<p class="dim" style="font-size:15.5px;margin-top:10px">${n.map(esc).join('<br>')}</p>` : ''}<p style="margin-top:12px">Finding your upgrades now. Search any item in the meantime.</p></div>`; drawDoll();
  } catch (e) { m.className = 'no'; m.textContent = e.message; } };
const become = async (p, scan) => { stopScan(); if (!SHIP) { CH = cid0(p.name); const L = LS.get('chars') || {}; L[CH] = p.name || 'My Warlock'; try { LS.set('chars', L); LS.set('active', CH); } catch (e) {} LOG = LS.get(CH + '/reviews') || []; SETS = (LS.get(CH + '/desk/sets') || {}).sets || {}; }
  const race = P && P.race, same = P && P.name === p.name; P = p; if (!IX || race !== p.race) { IX = await job({ k: 'index', race: p.race }); for (const k in IT) delete IT[k]; IX.items.forEach(t => IT[t.id] = t); IX.ench.forEach(t => EN[t.id] = t); }
  if (!same || scan) SCAN = null; const h = hash(p), sc = !SHIP && LS.get(CH + '/desk/scan'); if (sc && sc.hash === h) SCAN = sc; document.body.classList.remove('new'); setProfile(p); undo = null; drawBoss(); drawLog(); if (!SCAN) $('rescan').click(); };
$('impbtn').onclick = openImport; $('ic').onclick = () => $('imp').close(); $('igo').onclick = () => doImport($('itext').value); $('itext').addEventListener('paste', () => setTimeout(() => $('itext').value.length > 200 && doImport($('itext').value), 30));
const welcome = () => { document.body.classList.add('new'); $('ans').innerHTML = SIG + `<div><div class="big mid">Is it worth it?</div><p>Paste your character once and get a plain yes or no on any drop, talent or upgrade.</p><div class="row act"><button class="go" id="wi">Import from /simc</button></div><p class="dim" style="font-size:16px;margin-top:22px">No addon? Start with a pre-raid set and change what's different.</p><div class="row" style="margin-top:8px">${['WR', 'SD', 'FD', 'IP'].map(b => `<button data-start="${b}">${b === 'IP' ? 'Incinerate' : NAMES[b]}</button>`).join('')}</div></div>`; $('wi').onclick = openImport; };

// ---- Worth it?
let cur = 0;
const verdict = async id => {
  const t = IT[id], me = ++cur; if (!t) return;
  $('drop').hidden = true; $('q').value = '';
  const worn = Object.values(P.slots).includes(id);
  if (worn) { drawDoll(Object.keys(P.slots).find(s => P.slots[s] === id)); $('ans').innerHTML = SIG + `<div>${itm(t)}<div class="big mid">On you</div><p>You're wearing it already.</p></div>${tip(id)}`; return; }
  let r = SCAN && SCAN.hash === hash(P) && SCAN.rows.find(x => x.id === id), bonus = [], bare = null;
  if (!r) { drawDoll(); $('ans').innerHTML = SIG + `<div>${itm(t)}<div class="big mid dim">Testing</div><p class="dim">Trying it on your character. A few seconds.</p></div>${tip(id)}`; }
  try {
    const V = await job({ k: 'variants', p: P, item: id });
    if (!V.v.length) { if (me === cur) $('ans').innerHTML = `<div><div class="big mid no">Can't wear it</div><p>It doesn't fit with what you have on.</p></div>${tip(id)}`; return; }
    if (!r) {
      const rs = await Promise.all(V.v.map(async v => { const [a, b, x, y] = await Promise.all([runs(M(), v.gb), baseRuns(M()), runs(ALT(), v.gb), baseRuns(ALT())]); return { id, slot: v.slot, for: v.for, notes: v.notes, gb: v.gb, a: stat(a, b), b: stat(x, y) }; }));
      r = rs.sort((a, b) => b.a[0] - a.a[0])[0];
    }
    if (me !== cur) return;
    const gb = r.gb || (V.v.find(v => v.slot === r.slot && v.notes.join() === r.notes.join()) || V.v[0]).gb;
    showVerdict(t, r, null, null);
    const more = V.bonus.map(async b => { const x = { type: b.type, zone: b.zone }; const [a, c] = await Promise.all([runs(M(), gb, x), runs(M(), gbOf(P), x)]); return { ...b, d: stat(a, c)[0] }; });
    if (t.two && r.slot === 'mainHand') { const g = copy(gb); delete g.enchants.mainHand; bare = runs(M(), g).then(async a => stat(a, await baseRuns(M()))[0]); }
    bonus = await Promise.all(more); bare = await bare;
    if (me === cur && (bonus.length || bare != null)) showVerdict(t, r, bonus, bare);
  } catch (e) { if (me === cur) $('ans').innerHTML = `<div><div class="big mid no">No answer</div><p>The test didn't run: ${esc(e.message)}. Reload the page and try again.</p></div>`; }
};
const showVerdict = (t, r, bonus, bare) => {
  const w = judge(r.a[0], r.a[1], t.fx), s = judge(r.b[0], r.b[1], t.fx), old = IT[r.for], open = $('ans').querySelector('details') && $('ans').querySelector('details').open;
  const over = old ? ` over ${old.n}` : '', wit = r.notes.length ? ` (${r.notes.join(', ')})` : '';
  const spec = (bonus || []).filter(b => b.d > r.a[0] + 4 && b.d > 3), names = { beast: 'Beasts', undead: 'Undead', demon: 'Demons', humanoid: 'Humanoids', dragonkin: 'Dragonkin', elemental: 'Elementals', giant: 'Giants', elf: 'Elves' };
  const where = b => b.zone ? 'in Hyjal' : 'against ' + names[b.type];
  let big, cls, txt;
  if (!w.same && w.up) { big = 'Yes'; cls = 'yes'; txt = `Take it${over}${wit}. It's a ${w.size} upgrade for ${NAMES[M()]}${s.same ? `, and no change for ${NAMES[ALT()]}` : s.up ? ` and for ${NAMES[ALT()]} too` : `, but worse for ${NAMES[ALT()]}`}.`; }
  else if (spec.length) { big = 'Sometimes'; cls = 'yes'; txt = `Swap it in${over} ${spec.map(where).join(' or ')}. Leave it off the rest of the time.`; }
  else if (!s.same && s.up) { big = ALT() === 'WR' ? 'For Wrack' : 'For Demo'; cls = 'yes'; txt = `It does nothing for ${NAMES[M()]}. Keep it for ${NAMES[ALT()]}: a ${s.size} upgrade there.`; }
  else if (w.same) { big = 'Skip it'; cls = 'no'; txt = `It's about the same as ${old ? old.n : 'what you have'}. Don't spend anything on it.`; }
  else { big = 'No'; cls = 'no'; txt = `${old ? old.n : 'What you have'} is better.`; }
  if (spec.length && big === 'Yes') txt += ` Even better ${spec.map(where).join(' and ')}.`;
  const own = (P.owned || []).includes(t.id), odds = FACTS.odds[t.id];
  if (FACTS.rare.includes(t.id) && w.up && !w.same) txt += ' It almost never drops, so don\'t farm it.';
  drawDoll(r.slot);
  $('ans').innerHTML = SIG + `<div><div class="swap">${old ? `<span data-tip="${old.id}">${icon(old)}</span><svg width="34" height="16" viewBox="0 0 34 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M0 8h31M24 1l8 7-8 7"/></svg>` : ''}${itm(t)}</div><div class="big ${cls}${big.length > 7 ? ' mid' : ''}">${big}</div><p>${esc(txt)}</p>${bare != null && !w.same && w.up ? `<p style="margin-top:8px">${bare > 3 ? 'Still better before you enchant it.' : 'Only once it has Spellblasting (+65) on it. Without that, keep your old weapon on.'}</p>` : ''}
  ${conf(spec.length ? 2 : w.sure, t.fx ? 'It has a special effect, and those are harder to predict.' : Math.abs(r.a[0]) < 5 ? 'The difference is tiny either way.' : '')}
  <details${open ? ' open' : ''}><summary>Why?</summary><div class="why"><span>${NAMES[M()]}: ${num(r.a[0])} DPS. ${NAMES[ALT()]}: ${num(r.b[0])} DPS.</span>${bare != null ? `<span>Without the weapon enchant: ${num(bare)} DPS.</span>` : ''}${(bonus || []).map(b => `<span>${esc(where(b)[0].toUpperCase() + where(b).slice(1))}: ${num(b.d)} DPS.</span>`).join('')}<span>From: ${esc(src(t))}${t.r && !src(t).includes(t.r) ? ', ' + esc(t.r) : ''}${odds ? '. Drops ' + esc(odds) + ' of the time' : ''}.</span><span class="dim">Tested on a boss that stands still, with normal raid buffs and no flask.</span></div></details>
  <div class="row act"><button data-cmp="${t.id}" data-slot="${esc(r.slot)}">Compare side by side</button>${own ? '<span class="dim">In your bank</span>' : `<button data-own="${t.id}">I own this</button>`}<button data-wear="${t.id}" data-slot="${esc(r.slot)}">I'm wearing it now</button>${own ? '' : (P.skip || []).includes(t.id) ? `<button data-unskip="${t.id}">Show it in my upgrades</button>` : `<button data-skip="${t.id}">Not for me</button>`}</div></div>${tip(t.id)}`;
};
const search = (q, f) => { q = q.toLowerCase().trim(); return IX.items.filter(t => (!f || f(t)) && t.n.toLowerCase().includes(q)).sort((a, b) => (b.n.toLowerCase().startsWith(q) - a.n.toLowerCase().startsWith(q)) || b.il - a.il).slice(0, 30); };
$('q').addEventListener('input', () => { const v = $('q').value; if (!IX || v.trim().length < 2) { $('drop').hidden = true; return; } const L = search(v); $('drop').innerHTML = L.map(t => `<button type="button" data-item="${t.id}">${itm(t)}</button>`).join('') || '<p style="padding:12px">No Warlock item with that name in this phase.</p>'; $('drop').hidden = false; });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('drop').querySelector('button'); if (b && !$('drop').hidden) { e.preventDefault(); verdict(+b.dataset.item); } } if (e.key === 'Escape') $('drop').hidden = true; });
$('q').addEventListener('focus', () => $('q').select());

// ---- Compare
let S = {}, cid = 0, pick = null;
const fresh = () => ({ b: M(), t: P.talents ? copy(P.talents) : null, slots: copy(P.slots), enchants: copy(P.enchants) });
const resetSides = () => { S = { A: fresh(), B: fresh() }; if (IX) drawSides(); };
const fightX = () => { const v = $('fight').value; if (v === 'move') return { move: [20, 3] }; if (v === 'short') return { duration: 100 }; const m = v.split(':'); if (m.length < 2) return {}; const R = FACTS.raids[+m[0]], b = R.bosses[+m[1]]; return { duration: b.t || 180, type: b.type || '', zone: R.zone }; };
const fightBoss = () => { const m = $('fight').value.split(':'); return m.length === 2 ? FACTS.raids[+m[0]].bosses[+m[1]] : null; };
const talOf = s => s.t || IX.builds[s.b];
let view = 'gear';
const drawSide = k => {
  const s = S[k], o = S[k === 'A' ? 'B' : 'A'], T = talOf(s), oT = talOf(o);
  $('b-' + k).innerHTML = Object.keys(NAMES).map(b => `<option value="${b}"${b === s.b ? ' selected' : ''}>${NAMES[b]}${b === s.b && s.t ? ' (changed)' : ''}</option>`).join('');
  $('l-' + k).innerHTML = `<option value="">${hash({ slots: s.slots, enchants: s.enchants }) === hash({ slots: P.slots, enchants: P.enchants }) ? 'Your gear' : 'Changed gear'}</option><option value="*me">Load your gear</option>${Object.keys(SETS).map(n => `<option value="${esc(n)}">Load ${esc(n)}</option>`).join('')}`;
  if (view === 'gear') { $(k).innerHTML = `<div class="doll">${doll(s, x => `data-side="${k}" data-sl="${x}"`, x => s.slots[x] !== o.slots[x] || (s.enchants[x] || 0) !== (o.enchants[x] || 0))}</div>`; return; }
  $(k).innerHTML = `<div class="trees">${['affliction', 'demonology', 'destruction'].map(tr => { const L = WL.TALENTS.filter(t => t.tree === tr), n = L.reduce((a, t) => a + (T[t.key] || 0), 0); return `<div class="tree"><h3>${WL.TREES[tr].name} <span>${n}</span></h3><div class="tg">${L.map(t => { const v = T[t.key] || 0; return `<button type="button" style="grid-area:${t.row + 1}/${t.col + 1};background-image:url(${WL.ICONS['talent_' + t.key] || ''})" class="${v ? 'has' : ''} ${v !== (oT[t.key] || 0) ? 'df' : ''}" data-side="${k}" data-tal="${t.key}" data-pts="${v}" aria-label="${esc(t.name)}, ${v} of ${t.ranks} points">${v ? `<em>${v}</em>` : ''}</button>`; }).join('')}</div></div>`; }).join('')}</div>
  ${s.err ? `<p class="warn">${esc(s.err)}</p>` : ''}<div class="row" style="padding:0 14px 14px"><input data-link="${k}" id="k-${k}" placeholder="Paste a Wowhead talent link" aria-label="Paste a Wowhead talent link" style="flex:1 1 160px">${s.t ? `<button data-rt="${k}">Undo changes</button>` : ''}</div>`;
};
const drawSides = () => { drawSide('A'); drawSide('B'); for (const b of $('seg').children) b.classList.toggle('on', b.dataset.view === view); compare(); };
let ctm;
const compare = () => { clearTimeout(ctm); const me = ++cid; ctm = setTimeout(async () => {
  const A = S.A, B = S.B, same = JSON.stringify([A.b, A.t, A.slots, A.enchants]) === JSON.stringify([B.b, B.t, B.slots, B.enchants]);
  if (same) { $('cans').innerHTML = '<div class="big">Same on both sides</div><p class="dim">Click an item, or pick another build.</p>'; return; }
  if (A.err || B.err) { $('cans').innerHTML = `<div><div class="big no">Finish the talents</div><p>${esc(A.err || B.err)}</p></div>`; return; }
  $('cans').innerHTML = '<div><div class="big dim">Testing</div><p class="dim">Both sides fight the same boss.</p></div>';
  try {
    const x = fightX(), [a, b] = await Promise.all([runs(A.b, gbOf(A), x, A.t || 0), runs(B.b, gbOf(B), x, B.t || 0)]); if (me !== cid) return;
    const [d, se] = stat(b, a), pct = d / avg(a) * 100, boss = fightBoss(), fa = FAM[A.b], fb = FAM[B.b];
    const chg = Object.keys(SLOT).filter(s => A.slots[s] !== B.slots[s]), fx = chg.some(s => (IT[B.slots[s]] || {}).fx || (IT[A.slots[s]] || {}).fx);
    let win = Math.abs(d) < 3 || Math.abs(d) < se ? 0 : d > 0 ? 1 : -1, sure = win ? (fx ? 2 : Math.abs(d) >= 5 && Math.abs(d) > 2 * se ? 3 : 2) : 2, why = '', logs = '';
    if (fa !== fb) {                                       // different specs: real raids get the bigger say
      const L = boss && boss.l && fa < 2 && fb < 2 && boss.l[fa] && boss.l[fb] ? boss.l : FACTS.logs.overall, lp = (L[fb] - L[fa]) / L[fa] * 100, lw = Math.abs(lp) < 3 ? 0 : lp > 0 ? 1 : -1;
      logs = `Real raid logs${L === FACTS.logs.overall ? '' : ' on ' + boss.n}: ${L[fa]} for ${NAMES[A.b]}'s spec, ${L[fb]} for ${NAMES[B.b]}'s.`;
      if (lw === win) sure = 3; else if (lw && (!win || Math.abs(pct) < 8)) { win = lw; sure = 2; why = 'The test calls it close, but real raids are clear.'; } else if (lw) { sure = 1; why = 'The test and real raid logs disagree.'; } else { sure = 2; why = 'Real raids show no difference between the two specs.'; }
    }
    const side = win > 0 ? 'Right side' : 'Left side', sz = Math.abs(pct) < 1 ? 'a little' : Math.abs(pct) < 3 ? 'clearly' : 'a lot';
    $('cans').innerHTML = `<div><div class="big ${win ? 'yes' : ''}">${win ? side + ' wins' : 'No real difference'}</div><p>${win ? (fa !== fb ? esc(NAMES[win > 0 ? B.b : A.b]) + ' is the better pick' : (chg.length === 1 && IT[(win > 0 ? B : A).slots[chg[0]]] ? esc(IT[(win > 0 ? B : A).slots[chg[0]]].n) : 'It') + ' does ' + sz + ' more damage') + (boss ? ' on ' + esc(boss.n) : '') + '.' : 'Wear whichever you like.'}</p>${conf(sure, why || (fx ? 'One of these items has a special effect.' : ''))}</div>
    <details${fa !== fb && sure < 2 ? ' open' : ''}><summary>Why?</summary><div class="why"><span>Left ${avg(a).toFixed(0)}, right ${avg(b).toFixed(0)} DPS in the test.</span>${logs ? `<span>${esc(logs)}</span>` : ''}</div></details>`;
  } catch (e) { if (me === cid) $('cans').innerHTML = `<div><div class="big mid no">No answer</div><p>${esc(e.message)}</p></div>`; }
}, 250); };
const talent = async (k, key, n) => { const s = S[k], t = WL.TALENTS.find(x => x.key === key), T = copy(talOf(s)), v = Math.max(0, Math.min(t.ranks, (T[key] || 0) + n)); if (v) T[key] = v; else delete T[key]; s.t = T; view = 'tal'; await legal(k); };
const legal = async k => { const s = S[k]; s.err = ''; try { const e = await job({ k: 'check', b: s.b, talents: s.t || IX.builds[s.b] }); s.err = e[0] || ''; } catch (x) { s.err = x.message; } drawSides(); };
const openPick = (k, sl) => { pick = [k, sl]; $('pt').textContent = SLOT[sl]; $('pq').value = ''; fillPick(); const s = S[k], t = IT[s.slots[sl]], fit = Object.values(EN).filter(e => e.v && e.s.includes(sl) && (sl !== 'mainHand' || !!(t && t.two) === e.two || !e.two && !(t && t.two)));
  $('pen').innerHTML = fit.length ? `<label for="pe">Enchant</label> <select id="pe"><option value="">None</option>${fit.map(e => `<option value="${e.id}"${e.id === s.enchants[sl] ? ' selected' : ''}>${esc(e.n)}</option>`).join('')}</select>` : ''; $('dlg').showModal(); };
const fillPick = () => { const [k, sl] = pick, f = IX.slots.find(x => x.k === sl).f, q = $('pq').value, own = new Set([...(P.owned || []), ...Object.values(P.slots)]), W0 = { sp: 1, shadowSp: 1, hitPct: 6.6, critPct: 10.8, hastePct: 7.5, int: .28 };
  const est = t => Object.keys(t.st || {}).reduce((a, x) => a + (W0[x] || 0) * t.st[x], 0) + (t.fx ? 8 : 0) + (own.has(t.id) ? 1000 : 0);
  const L = IX.items.filter(t => f.includes(t.s) && t.n.toLowerCase().includes(q.toLowerCase().trim())).sort((a, b) => est(b) - est(a)).slice(0, 40);
  $('pl').innerHTML = L.map(t => `<button type="button" class="it" data-pick="${t.id}">${itm(t, own.has(t.id) ? 'You own this' : null)}</button>`).join('') + '<button type="button" class="it" data-pick="0">Leave it empty</button>'; };
$('pq').addEventListener('input', () => fillPick()); $('pc').onclick = () => $('dlg').close();
$('pen').addEventListener('change', e => { const [k, sl] = pick; if (e.target.value) S[k].enchants[sl] = +e.target.value; else delete S[k].enchants[sl]; drawSides(); });
const put = (s, sl, id) => { if (!id) { delete s.slots[sl]; delete s.enchants[sl]; return; } s.slots[sl] = id; if (sl === 'mainHand') { if (IT[id].two) { delete s.slots.offHand; delete s.enchants.offHand; s.enchants.mainHand = 7662; } else if (!s.enchants.mainHand || (EN[s.enchants.mainHand] || {}).two) s.enchants.mainHand = 2504; } if (sl === 'offHand' && s.slots.mainHand && IT[s.slots.mainHand].two) { delete s.slots.mainHand; delete s.enchants.mainHand; } };
$('fight').addEventListener('change', compare); $('swapB').onclick = () => { S.B = copy(S.A); drawSides(); };
$('useB').onclick = () => { const B = S.B, p = copy(P), old = Object.values(P.slots); p.slots = copy(B.slots); p.enchants = copy(B.enchants); const now = Object.values(p.slots); p.owned = [...new Set([...(p.owned || []), ...old])].filter(i => !now.includes(i)); setProfile(p); $('cans').innerHTML = '<div class="big yes">Saved</div><p>That is your gear now.</p><button data-undo style="margin-top:10px">Undo</button>'; clearTimeout(ctm); };

// ---- Next upgrades
let nb = 'a';
const drawNext = () => {
  if (!IX || !P) return; for (const x of $('nseg').children) x.textContent = NAMES[x.dataset.nb === 'a' ? M() : ALT()];
  if (!SCAN) { $('nfree').innerHTML = $('nraid').innerHTML = $('strip').innerHTML = ''; $('scanmsg').textContent = 'Not checked yet.'; return; } const stale = SCAN.hash !== hash(P), worn = new Set([...Object.values(P.slots), ...(P.owned || [])]), rows = SCAN.rows.filter(r => IT[r.id] && !worn.has(r.id) && !(P.skip || []).includes(r.id) && r[nb][0] >= 3).sort((x, y) => y[nb][0] - x[nb][0]), top = Math.max(8, ...rows.map(r => r[nb][0]));
  const row = r => { const t = IT[r.id], j = judge(r[nb][0], r[nb][1], t.fx); return `<button type="button" class="up" data-item="${r.id}">${itm(t, src(t) + (r.notes.length ? ', ' + r.notes.join(', ') : ''))}${pips(j.size === 'big' ? 3 : j.size === 'solid' ? 2 : 1)}</button>`; };
  const free = rows.filter(r => !IT[r.id].r), raid = rows.filter(r => IT[r.id].r);
  const quick = FACTS.ench.filter(e => EN[e.id] && P.enchants[e.slot] !== e.id && !(e.or || []).includes(P.enchants[e.slot])).map(e => `<a class="up" href="${wh(e.item)}" target="_blank" rel="noopener"><span class="it">${icon({ q: 'uncommon', i: EN[e.id].i })}<span><b class="q2">${esc(e.n)}</b><small>${esc(e.t)}</small></span></span>${pips(1)}</a>`).join('');
  $('nfree').innerHTML = quick + free.slice(0, 9).map(row).join('') || '<p>Nothing worth the time. Your next gains come from raids.</p>'; $('nraid').innerHTML = raid.slice(0, 14).map(row).join('');
  $('strip').innerHTML = `<h2>Best upgrades out there</h2><div class="cards">${rows.slice(0, 8).map(row).join('')}</div>`;
  $('scanmsg').textContent = stale ? 'Your gear changed since this list was made.' : 'Up to date with your gear.';
};
let tok = 0; const stopScan = () => { tok++; for (let i = que.length - 1; i >= 0; i--) if (que[i].lo) { const w = wait.get(que[i].id); wait.delete(que[i].id); que.splice(i, 1); if (w) w[1](new Error('cancelled')); } $('rescan').disabled = false; };
$('rescan').onclick = async () => { stopScan(); const me = tok, btn = $('rescan'), p = copy(P), h = hash(p); btn.disabled = true; try {
  const C = await job({ k: 'candidates', p }), V = []; for (const id of C.ids) (await job({ k: 'variants', p, item: id })).v.forEach(v => V.push({ id, ...v }));
  const pass = async (L, cs, n, from, to) => { const B0 = {}; for (const b of [M(), ALT()]) B0[b] = await runs(b, C.base, {}, null, cs, n, 1); let done = 0; return Promise.all(L.map(async v => { const [a, b] = await Promise.all([runs(M(), v.gb, {}, null, cs, n, 1), runs(ALT(), v.gb, {}, null, cs, n, 1)]); if (me === tok) $('scanmsg').textContent = `Testing items: ${Math.round(from + ++done / L.length * (to - from))}%`; return { ...v, a: stat(a, B0[M()]), b: stat(b, B0[ALT()]) }; })); };
  let r = await pass(V, [0], 250, 0, 30); r = await pass(r.filter(v => v.a[0] > .5 || v.b[0] > 1.5), [0, 1, 2, 3], 400, 30, 100); if (me !== tok) return;
  const best = {}; r.forEach(v => { if (!best[v.id] || v.a[0] > best[v.id].a[0]) best[v.id] = v; });
  SCAN = { hash: h, date: new Date().toLocaleDateString('en-CA'), rows: Object.values(best).filter(v => v.a[0] > 2 || v.b[0] > 2).map(v => ({ id: v.id, slot: v.slot, for: v.for || null, notes: v.notes, a: v.a.map(x => +x.toFixed(1)), b: v.b.map(x => +x.toFixed(1)) })) };
  save('desk/scan', SCAN); drawNext(); } catch (e) { if (me === tok) $('scanmsg').textContent = 'That stopped early: ' + e.message; } if (me === tok) btn.disabled = false; };

// ---- Bosses
let ri = 0, bi = 0;
const drawBoss = () => { const R = FACTS.raids[ri], b = R.bosses[bi], own = new Set([...Object.values(P.slots), ...(P.owned || [])]);
  $('raids').innerHTML = FACTS.raids.map((r, i) => `<button data-raid="${i}" class="${i === ri ? 'go' : ''}">${esc(r.n)}</button>`).join('');
  $('bl').innerHTML = R.bosses.map((x, i) => `<button data-boss="${i}" class="${i === bi ? 'on' : ''}">${esc(x.n)}</button>`).join('');
  const drops = (SCAN ? SCAN.rows : []).filter(r => IT[r.id] && IT[r.id].r === (R.k === 'onyxia' ? "Onyxia's Lair" : R.n) && b.m.some(m => IT[r.id].f.includes(m)) && !own.has(r.id) && Math.max(r.a[0], r.b[0]) >= 3), sw = (b.swap || []).map(i => IT[i]).filter(Boolean);
  const jw = IT[270225] || IT[270276]; if (R.zone === 'forest' && jw) sw.unshift(jw);
  $('bc').innerHTML = `<h2>${esc(b.n)}</h2><span class="spec">Best build here: ${NAMES[b.b]}</span>${b.unsure ? conf(1, 'We have very little on this boss.') : ''}
  <h3>Your job</h3><ul>${b.job.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${b.hold ? `<h3>Save it</h3><p style="font-size:19px">${esc(b.hold)}</p>` : ''}${b.call ? `<h3>Call out</h3><p class="shout">${esc(b.call)}</p>` : ''}
  ${sw.length ? `<h3>Swap in, if you have it</h3><div class="cards">${sw.map(t => `<button type="button" class="up" data-item="${t.id}">${itm(t)}<span class="${own.has(t.id) ? 'yes' : 'dim'}">${own.has(t.id) ? 'You own it' : 'Not yet'}</span></button>`).join('')}</div>` : ''}
  ${drops.length ? `<h3>Roll on</h3><div class="cards">${drops.map(r => `<button type="button" class="up" data-item="${r.id}">${itm(IT[r.id], IT[r.id].f.startsWith('Token') ? 'Tier token' : '')}<span>${r.a[0] >= 3 ? 'For you' : 'For ' + NAMES[ALT()]}</span></button>`).join('')}</div>` : ''}
  <div class="row act"><button data-boss="${bi - 1}" ${bi ? '' : 'disabled'}>Previous boss</button><button class="go" data-boss="${bi + 1}" ${bi < R.bosses.length - 1 ? '' : 'disabled'}>Next boss</button></div>`; };
const drawRules = () => { const r = FACTS.rules; $('rul').innerHTML = `<h3>Wrack opener</h3><ol>${r.open.map(x => `<li>${esc(x)}</li>`).join('')}</ol><h3>Between Wracks</h3><ol>${r.between.map(x => `<li>${esc(x)}</li>`).join('')}</ol><h3>Cut a Wrack only when</h3><p>Corruption or Agony has dropped. Wait for the next tick, then refresh.</p>`;
  $('bag').innerHTML = FACTS.bag.map(b => `<a class="up" href="${wh(b.item)}" target="_blank" rel="noopener"><span class="it"><span class="ic q1" style="background-position:center;background-size:36px;background-image:url(${WL.ICONS['consumable_' + b.i] || ''})"></span><span><b>${esc(b.n)}</b><small>${esc(b.t || '')}</small></span></span>${pips(b.v > 40 ? 3 : b.v > 20 ? 2 : 1)}</a>`).join(''); };

// ---- After the raid
const val = i => { const v = parseFloat(String($(i).value).replace(',', '.').replace('%', '')); return isFinite(v) ? v : null; };
const cost = r => { const C = FACTS.costs, L = [], T = C.ticks; if (r.died) L.push([999, 'Stay alive', 'Nothing costs more than dying. On fights with a lot of movement, drop a cast before you risk it.']);
  if (r.tpc != null) { const x = Math.max(2, Math.min(6, r.tpc)); let c = 0; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, b] = [T[i - 1], T[i]]; c = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); break; } if (x < 4) L.push([c, 'Let Wrack run longer', `You get about ${r.tpc.toFixed(1)} ticks out of each Wrack. Aim for 4 or more. If Corruption and Agony are up, leave it alone.`]); }
  [['corr', 'corruption', 'Keep Corruption up', 'Refresh it between Wracks when it is nearly gone.'], ['agony', 'agony', 'Keep Agony up', 'Put it straight back when it drops, even if you have to cut Wrack.'], ['siph', 'siphon', 'Keep Siphon Life up', 'Refresh it between Wracks, never during one.']].forEach(([k, c, h, t]) => { if (r[k] != null && r[k] < 93) L.push([C[c] * (95 - r[k]) / 100, h, `It was up ${Math.round(r[k])}% of the time. Aim for 95%. ${t}`]); });
  return L.sort((a, b) => b[0] - a[0]); };
const drawLog = () => { $('rlog').innerHTML = LOG.slice().sort((a, b) => a.at < b.at ? 1 : -1).map(r => `<div class="lg"><b>${esc(r.boss)}</b><span class="dim">${esc(String(r.at).slice(0, 10))}</span><span class="hb">${[0, 1, 2, 3, 4, 5].map(i => `<i><u style="width:${Math.max(0, Math.min(1, (+r.tpc || 0) - i)) * 100}%"></u></i>`).join('')}</span><span>${r.tpc != null ? (+r.tpc).toFixed(1) : '?'} of 6</span></div>`).join('') || '<p>No raids saved yet.</p>'; };
$('rform').addEventListener('submit', async e => { e.preventDefault(); const c = val('r-casts'), k = val('r-ticks'), n = new Date(), r = { boss: $('r-boss').value, dps: val('r-dps'), tpc: c && k ? k / c : null, corr: val('r-corr'), agony: val('r-agony'), siph: val('r-siph'), died: !!$('r-died').value, at: n.toLocaleDateString('en-CA') + ' ' + n.toTimeString().slice(0, 5) };
  const L = cost(r), known = [r.tpc, r.corr, r.agony, r.siph].filter(x => x != null).length; $('rans').hidden = false;
  $('rans').innerHTML = SIG + (!known && !r.died ? '<div><div class="big mid">Add a number</div><p>Fill in Wrack casts and ticks, or an uptime, and I can tell you what to fix.</p></div>' : L.length ? `<div><div class="big mid">${esc(L[0][1])}</div><p>${esc(L[0][2])}</p>${conf(L[0][0] > 8 ? 3 : 2, 'The gap is small.')}</div><div>${L.slice(1, 3).map(x => `<h3 style="font-size:23px;margin-bottom:4px">${esc(x[1])}</h3><p style="margin-bottom:14px">${esc(x[2])}</p>`).join('') || '<p>Everything else looks fine.</p>'}</div>` : '<div><div class="big yes">Clean</div><p>Nothing here needs fixing. More damage now comes from gear and cooldown timing.</p></div>');
  if (known || r.died) { LOG.push(r); drawLog(); if (db) try { await db.doc('reviews/r' + n.getTime()).set(r); } catch (x) { $('savemsg').textContent = 'Could not save this raid.'; } else if (!SHIP && CH) LS.set(CH + '/reviews', LOG); $('rform').reset(); } });

// ---- clicks
$('nav').innerHTML = [['item', 'Worth it?', 'curseOfElements'], ['compare', 'Compare', 'talent_soulLink'], ['next', 'Upgrades', 'talent_demonicPact'], ['bosses', 'Bosses', 'baneOfDoom'], ['review', 'My logs', 'wrack']].map(([h, n, i]) => `<a href="#${h}"><i style="background-image:url(${WL.ICONS[i] || ''})"></i>${n}</a>`).join('');
const place = e => { const t = $('tt'), w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(6, Math.min(e.clientX + 16, innerWidth - w - 8)) + 'px'; t.style.top = Math.max(6, Math.min(e.clientY + 16, innerHeight - h - 8)) + 'px'; };
document.addEventListener('mousemove', e => { const t = $('tt'), x = e.target.closest && e.target.closest('[data-tip],[data-tal]'); if (!x || matchMedia('(hover:none)').matches) { t.hidden = true; t.k = ''; return; }
  const k = x.dataset.tip || x.dataset.tal + x.dataset.pts; if (t.k !== k) { t.k = k; if (x.dataset.tip) t.innerHTML = lines(x.dataset.tip); else { const g = WL.TALENTS.find(z => z.key === x.dataset.tal), v = +x.dataset.pts, D = WL.TALENT_TEXT[g.key] || []; t.innerHTML = `<b>${esc(g.name)}</b><div>${v} of ${g.ranks}</div><div style="color:var(--gold)">${esc(D[Math.max(0, v - 1)] || '')}</div><div class="q2">Click to add, right-click to remove</div>`; } }
  t.hidden = !t.innerHTML; place(e); });
document.addEventListener('scroll', () => { $('tt').hidden = true; }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('q').focus(); } });
const show = () => { const v = ['item', 'compare', 'next', 'bosses', 'review'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'item'; for (const s of document.querySelectorAll('section')) s.hidden = s.id !== 's-' + v; for (const a of $('nav').children) a.classList.toggle('on', a.hash === '#' + v); };
addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
let press;
document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-tal]'); if (b && e.pointerType !== 'mouse') { press = setTimeout(() => { press = 'done'; talent(b.dataset.side, b.dataset.tal, -1); }, 480); } });
document.addEventListener('pointerup', () => { if (press !== 'done') clearTimeout(press); });
document.addEventListener('contextmenu', e => { const b = e.target.closest('[data-tal]'); if (b) { e.preventDefault(); if (press !== 'done') { clearTimeout(press); talent(b.dataset.side, b.dataset.tal, -1); } } });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!e.target.closest('.find')) $('drop').hidden = true; if (!b) return; const d = b.dataset;
  if (d.item) { location.hash = 'item'; verdict(+d.item); scrollTo(0, 0); }
  else if (d.cmp) { S = { A: fresh(), B: fresh() }; view = 'gear'; put(S.B, d.slot, +d.cmp); location.hash = 'compare'; drawSides(); }
  else if (d.own) { const p = copy(P); p.owned = [...new Set([...(p.owned || []), +d.own])]; setProfile(p); b.outerHTML = '<span class="dim">Added to your bank</span>'; }
  else if (d.skip || d.unskip) { const p = copy(P), i = +(d.skip || d.unskip); p.skip = (p.skip || []).filter(x => x !== i); if (d.skip) p.skip.push(i); setProfile(p); b.outerHTML = `<span class="dim">${d.skip ? 'Hidden from your upgrades' : 'Back in your upgrades'}</span>`; }
  else if (d.wear) { const p = copy(P), id = +d.wear, old = p.slots[d.slot], oh = p.slots.offHand; put(p, d.slot, id); p.owned = [...new Set([...(p.owned || []), old, oh])].filter(i => i && i !== id && !Object.values(p.slots).includes(i)); setProfile(p); $('ans').innerHTML = `<div><div class="big mid yes">Saved</div><p>${esc(IT[id].n)} is on. Every page uses it now.</p><div class="act"><button data-undo>Undo</button></div></div>${tip(id)}`; }
  else if ('undo' in d && undo) { const u = undo; setProfile(u); undo = null; b.outerHTML = '<span class="dim">Undone</span>'; }
  else if (d.sl) openPick(d.side, d.sl);
  else if (d.pick) { put(S[pick[0]], pick[1], +d.pick); $('dlg').close(); drawSides(); }
  else if (d.tal) { if (press === 'done') { press = 0; return; } talent(d.side, d.tal, e.shiftKey ? -1 : 1); }
  else if (d.rt) { S[d.rt].t = null; S[d.rt].err = ''; drawSides(); }
  else if (d.start) job({ k: 'starter', b: d.start }).then(p => become({ ...p, name: 'My Warlock' }, true)).then(() => { $('ans').innerHTML = SIG + '<div><div class="big mid yes">Ready</div><p>This is a good pre-raid set. Click any slot on your character to put in what you really wear.</p></div>'; });
  else if (d.view) { view = d.view; drawSides(); }
  else if (d.nb) { nb = d.nb; for (const x of $('nseg').children) x.classList.toggle('on', x === b); drawNext(); }
  else if (d.me) { S = { A: fresh(), B: fresh() }; view = 'gear'; location.hash = 'compare'; drawSides(); openPick('B', d.me); }
  else if (b.id === 'saveB') { const s = S.B, base = NAMES[s.b] + ' set'; let n = base, i = 2; while (SETS[n]) n = base + ' ' + i++; SETS[n] = { b: s.b, t: s.t, slots: s.slots, enchants: s.enchants }; save('desk/sets', { sets: SETS }); drawSides(); $('savemsg').textContent = 'Saved as ' + n + '.'; b.textContent = 'Saved'; setTimeout(() => b.textContent = 'Save right side', 1600); }
  else if (d.raid) { ri = +d.raid; bi = 0; drawBoss(); }
  else if (d.boss) { bi = +d.boss; drawBoss(); if (b.closest('.act')) scrollTo(0, 0); } });
document.addEventListener('change', async e => { const d = e.target.dataset || {}, id = e.target.id;
  if (id === 'mybuild') { stopScan(); const p = copy(P); p.build = e.target.value; delete p.talents; setProfile(p); SCAN = SCAN && SCAN.hash === hash(P) ? SCAN : null; drawNext(); $('rescan').click(); return; }
  if (id === 'mychar') { const v = e.target.value; if (v === '*new') { drawWho(); openImport(); } else if (v === '*del') { const L = LS.get('chars') || {}; for (const k of ['desk/profile', 'desk/scan', 'desk/sets', 'reviews']) LS.del(CH + '/' + k); delete L[CH]; LS.set('chars', L); LS.set('active', Object.keys(L)[0] || ''); location.reload(); } else if (LS.get(v + '/desk/profile')) become(LS.get(v + '/desk/profile')).then(() => verdict(278671)); return; }
  if (d.build) { const s = S[d.build]; s.b = e.target.value; s.t = null; s.err = ''; drawSides(); }
  else if (d.load && e.target.value) { const v = e.target.value, x = v === '*me' ? fresh() : SETS[v]; S[d.load] = { ...copy(x) }; drawSides(); }
  else if (d.link && e.target.value.trim()) { const s = S[d.link]; try { const r = await job({ k: 'link', text: e.target.value }); if (!r.talents) throw new Error('That is not a Wowhead talent link.'); s.t = r.talents; if (s.t.wrack) s.b = 'WR'; else if (s.t.demonicPact) s.b = s.t.improvedShadowBolt ? 'SD' : 'FD'; else if (s.t.incinerate) s.b = s.t.demonicSacrifice ? 'ID' : 'IP'; view = 'tal'; await legal(d.link); } catch (x) { s.err = x.message; view = 'tal'; drawSides(); } } });

// ---- start
const j = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' did not load'); return r.json(); });
(async () => {
  show();
  try {
    addWorker(); FACTS = await j('facts.json'); [SHIP, SCAN] = await Promise.all([...(document.querySelector('meta[name=desk-public]') ? [null, null] : [j('profile.json'), j('scan.json')])]); if (!SHIP) SCAN = null;
    j('tips.json').then(t => { TIPS = t; const a = $('ans').querySelector('[data-cmp]'); if (a && !$('ans').querySelector('.tip')) $('ans').insertAdjacentHTML('beforeend', tip(+a.dataset.cmp)); });
    for (let i = 1; i < N; i++) addWorker();
    $('fight').innerHTML = '<option value="">Normal boss, standing still</option><option value="move">Lots of moving</option><option value="short">Short kill, under 2 minutes</option>' + FACTS.raids.map((r, i) => `<optgroup label="${esc(r.n)}">${r.bosses.map((b, k) => `<option value="${i}:${k}">${esc(b.n)}</option>`).join('')}</optgroup>`).join('');
    $('r-boss').innerHTML = FACTS.raids.map(r => `<optgroup label="${esc(r.n)}">${r.bosses.map(b => `<option>${esc(b.n)}</option>`).join('')}</optgroup>`).join('');
    drawRules();
    if (SHIP) {
      const use = window.claude && claude.use ? Promise.race([claude.use('db'), new Promise(r => setTimeout(r, 6000, null))]) : Promise.resolve(null);
      db = await use.catch(() => null); let p = null;
      if (db) { const get = async x => { try { const s = await db.doc(x).get(); return s.exists ? copy(s.data()) : null; } catch (e) { return null; } };
        const [q, sc, st] = await Promise.all([get('desk/profile'), get('desk/scan'), get('desk/sets')]); p = q; if (st && st.sets) SETS = st.sets; const h = hash(q && q.slots ? q : SHIP); if (sc && sc.rows && sc.rows.every(r => r.a) && sc.hash === h) SCAN = sc;
        try { (await db.collection('reviews').get()).docs.forEach(d => LOG.push(copy(d.data()))); } catch (e) {} }
      P = p && p.slots ? p : SHIP;
    } else { CH = LS.get('active') || ''; P = CH && LS.get(CH + '/desk/profile'); if (P) { SCAN = LS.get(CH + '/desk/scan'); SETS = (LS.get(CH + '/desk/sets') || {}).sets || {}; LOG = LS.get(CH + '/reviews') || []; } }
    if (!P) { P = await job({ k: 'starter', b: 'WR' }); P.name = ''; }
    IX = await job({ k: 'index', race: P.race }); IX.items.forEach(t => IT[t.id] = t); IX.ench.forEach(t => EN[t.id] = t); learn();
    drawWho(); drawNext(); drawBoss(); drawLog(); resetSides(); drawDoll(); if (!SHIP && !CH) welcome(); else verdict(278671);
  } catch (e) { $('ans').innerHTML = `<div><div class="big mid no">Didn't load</div><p>${esc(e.message)}. Reload the page.</p></div>`; }
})();
}
