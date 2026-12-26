// Which kills to read next. Random kills first: they show what ordinary looks like.
// Warcraft Logs shows only the fastest 1,000 kills of a list, but lets us cut the list by date. Six hours of one boss fit in 1,000,
// so every ranked kill can be drawn: pick slices at random, count them, then draw a page in proportion to how full each slice is.
export const GOAL = { random: 48, total: 60, perGuild: 2, enough: 25, top: 5 };
export const tally = kills => { const B = {}; for (const k of kills) { const b = B[k.boss] = B[k.boss] || { n: 0, random: 0, guild: {}, spec: {} }; b.n++; b.size = k.size; if (k.src === 'random') b.random++; if (k.guild) b.guild[k.guild] = (b.guild[k.guild] || 0) + 1; for (const p of k.players) if (p.role === 'dps' && p.spec) { const s = b.spec[p.cls + '/' + p.spec] = b.spec[p.cls + '/' + p.spec] || { n: 0, top: 0 }; s.n++; if (p.pct >= 95) s.top++; } } return B; };
// the same evening is often uploaded by several people
export const same = (a, b) => { if (a.boss !== b.boss || Math.abs(a.at - b.at) > 15 || Math.abs(a.dur - b.dur) > 4) return false; const A = new Set(a.players.map(p => p.p)); return b.players.filter(p => A.has(p.p)).length >= Math.min(a.players.length, b.players.length) * .5; };
// a raid of ten has half the damage dealers, so it needs twice the kills
const times = b => b && b.size && b.size <= 10 ? 2 : 1;
export const full = (B, boss, src, goal = GOAL) => { const b = B[boss]; return !!b && (b.n >= goal.total * times(b) || (src === 'random' && b.random >= goal.random * times(b))); };
// specs that are thin after the random kills: top = too few strong logs, else too few logs
export const thin = (B, bosses, specs, goal = GOAL) => { const L = []; for (const boss of bosses.keys()) { const b = B[boss]; if (!b || b.random < goal.random * times(b) || b.n >= goal.total * times(b)) continue; for (const s of specs) { const have = b.spec[s] || { n: 0, top: 0 }; if (have.n < goal.enough || have.top < goal.top) L.push({ boss, spec: s, want: have.top < goal.top ? 'top' : 'any', n: have.n }); } } return L.sort((a, b) => b.n - a.n); };
const H = 36e5; export const SLICE = 6 * H, DAYS = 28, SLICES = 10, PER = 50;
export const slices = (now, rnd, n = SLICES) => { const all = Array.from({ length: DAYS * 24 / 6 }, (_, i) => now - 24 * H - (i + 1) * SLICE), out = []; while (out.length < n && all.length) out.push([Math.round(all.splice(Math.floor(rnd() * all.length), 1)[0]), null]); return out; };
// how many full or part pages a slice has: halving, about four questions
export async function pages(has) { let lo = 0, hi = 21, p = 2; while (hi - lo > 1) { if (await has(p)) lo = p; else hi = p; p = hi === 21 ? Math.min(20, lo * 2 || 1) : (lo + hi) >> 1; if (p <= lo) p = lo + 1; } return lo; }
export const draw = (S, rnd) => { const sum = S.reduce((s, x) => s + x[1], 0); if (!sum) return null; let r = rnd() * sum; for (const [from, n] of S) { if (r < n) return { from, page: Math.min(n, 1 + Math.floor(r)) }; r -= n; } return null; };
