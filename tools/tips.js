// Turns the sim's Wowhead tooltips into plain lines: { id: ["q|text", ...] }. node tools/tips.js <path to item-tips.js>
const fs=require('fs'),vm=require('vm'),{Desk:D}=require('./node-desk.js');const c={};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[2],'utf8'),c);
const T=c.WL.ITEM_TIPS,ok=new Set(D.index().items.map(x=>String(x.id))),dec=s=>s.replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&#x27;/g,"'").replace(/&amp;/g,'&'),out={};
for(const id in T)if(ok.has(id)){let h=T[id].replace(/<table class="w">([\s\S]*?)<\/table>/g,(m,x)=>'\n'+x.replace(/<\/t[dh]>\s*<t[dh][^>]*>/g,'   ').replace(/<\/?t[rdh][^>]*>/g,'')+'\n').replace(/<br\s*\/?>|<\/?(table|tr|td|th|div)[^>]*>/g,'\n');
 out[id]=h.split('\n').map(l=>{const q=(l.match(/class="(q\d?)/)||[])[1]||'';return [q,dec(l.replace(/<[^>]+>/g,'')).replace(/ {4,}/g,'   ').trim()]}).filter(x=>x[1]).map(x=>x[0]+'|'+x[1]);}
fs.writeFileSync('tips.json',JSON.stringify(out));console.log(Object.keys(out).length,fs.statSync('tips.json').size,out[278671],out[280889]);
