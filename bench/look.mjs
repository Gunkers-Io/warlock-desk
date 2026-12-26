import { client } from './wcl.mjs';
const w = client({ id: process.env.WCL_ID, secret: process.env.WCL_SECRET, reserve: 20 });
const d = await w.ask('s', 'x:__type(name:"RateLimitData"){fields{name description type{name kind ofType{name}}}}'); for (const f of d.x.fields.slice(3)) console.log(f.name, JSON.stringify(f.type), '\n' + f.description);
const u = await w.ask('r', 'y:rateLimitData{currentRequest}').catch(e => ({ y: e.message })); console.log(JSON.stringify(u.y)); console.log(w.rate());
