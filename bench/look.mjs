import { client } from './wcl.mjs';
const w = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET, reserve: 20 }); await w.ask('s', ''); console.log(w.rate());
const code = 'yRvrJMjfWHkPYqVN', f = 3; for (const [n, q] of [['fights', `fights(fightIDs:[${f}]){id}`], ['master', 'masterData{actors{id}}'], ['guild', 'guild{id}'], ['gear', `events(dataType:CombatantInfo,fightIDs:[${f}],limit:200){data}`], ['deaths', `events(dataType:Deaths,fightIDs:[${f}],limit:200){data}`], ['parses', `rankings(compare:Parses,fightIDs:[${f}])`]]) { try { await w.ask(n, `reportData{report(code:"${code}",allowUnlisted:true){${q}}}`); console.log(n, w.rate().currentRequest); } catch (e) { console.log(n, 'ERR', e.message); } }
console.log(w.rate());
