const {Desk:D,WL}=require('./node-desk.js'),fs=require('fs');
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const N=WL.TALENTS.slice().sort((a,b)=>a.wid-b.wid);
exports.enc=T=>{const b=[],w=(v,n)=>{for(let i=0;i<n;i++)b.push(v>>i&1)};w(2,8);w(265,16);for(let i=0;i<128;i++)b.push(i%3?0:1);for(const n of N){const v=T[n.key]||0;w(v?1:0,1);if(v){w(1,1);const p=v<n.ranks;w(p?1:0,1);if(p)w(v,6);w(0,1)}}while(b.length%6)b.push(0);let s='';for(let i=0;i<b.length;i+=6)s+=A[b.slice(i,i+6).reduce((a,x,k)=>a+x*2**k,0)];return s};
const wr=WL.BUILDS.find(b=>b.key==='wrack_ds').talents;
exports.sample=(T)=>`# Test Warlock - 2026-12-26 17:07 - EU
# SimC Addon 12.1.7-01

warlock="Test Warlock"
level=60
race=troll
region=eu
spec=unknown

talents=${exports.enc(T||wr)}

# Primary Talents
# talents=${exports.enc(T||wr)}

# Crown of the Hollow Queen (68)
head=,id=278615
# Nacreous Shell Necklace (62)
neck=,id=22403,enchant_id=8218
# Felcloth Shoulders (62)
shoulder=,id=14112
back=,id=272411,enchant_id=1888
# Robe of the Void (62)
chest=,id=14153,enchant_id=8492
wrist=,id=278210,enchant_id=7665
hands=,id=13253,enchant_id=931
# Master's Belt of Shadow Wrath (63)
waist=,id=10255,bonus_id=12761
legs=,id=22342,enchant_id=8492
feet=,id=280889
finger1=,id=22433
finger2=,id=12545
trinket1=,id=18467
trinket2=,id=272438
# Nanaya's Control Spire (63)
main_hand=,id=280023,enchant_id=7662
ranged=,id=13938

bag1=,id=10051

### Gear from Bags
#
# Demonheart Skullcap (70)
# head=,id=280887
#
# Witchblade (62)
# main_hand=,id=13964,enchant_id=8217
#
# Tome of the Lost (63)
# off_hand=,id=22253
#
# Mining Pick (4)
# main_hand=,id=2901

### Additional Character Info
#
# Checksum: d38e6d83
`;
if(require.main===module){
 const r=D.importSimc(exports.sample());console.log(JSON.stringify(r));
 for(const b of WL.BUILDS){const d=D.importSimc(exports.sample(b.talents));if(d.talents||!d.build)throw new Error('build '+b.key+' '+JSON.stringify(d.notes))}
 const t={...wr,improvedShadowBolt:4,bane:1};const x=D.importSimc(exports.sample(t));console.log('changed',x.build,!!x.talents,JSON.stringify(x.talents)===JSON.stringify(x.talents)&&x.talents.improvedShadowBolt);
 for(const bad of ['hello',fs.existsSync('/tmp/druid.txt')?fs.readFileSync('/tmp/druid.txt','utf8'):'druid="Arlo Mooney"\nlevel=36\nhead=,id=7441','warlock="X"\nlevel=60'])try{D.importSimc(bad);console.log('NO ERROR')}catch(e){console.log(e.message)}
 console.log(D.importSimc(exports.sample().replace(/talents=\S+/g,'talents=CwcBpUhv2/yOLN4UI7kXaviD2CAAAAMDzMzwMzY4BM')).notes);
}
