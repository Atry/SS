const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||'/home/user/game/index.html','utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});const G=dom.window.GAME;
const C=G.CARDS,ST=G.ST,R=(G.REACT||[]).map(r=>[r[0],r[1]]).concat([['oil','burn'],['swamp','burn'],['swamp','poison'],['water','frozen'],['water','elec'],['ice','frozen'],['water','ice']]);
const react=(a,b)=>R.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
const ids=Object.keys(C).filter(k=>!k.endsWith('+')&&!k.startsWith('sk:')&&!C[k].bossOnly);
const DEB=['burn','poison','curse','fear','weak','frozen','sunder','mark'];const ex=s=>s==='debuff'?DEB:[s];
const gv=k=>(C[k].give||[]).flatMap(ex),py=k=>(C[k].pay||[]).flatMap(ex);
// A->B: A gives s that B pays, or A gives s that reacts with t that B gives (A sets up B's reaction)
const edge=(a,b)=>gv(a).some(s=>py(b).includes(s)||gv(b).some(t=>t!==s&&react(s,t)));
const fo={},fi={};ids.forEach(k=>{fo[k]=0;fi[k]=0});
ids.forEach(a=>ids.forEach(b=>{if(a!==b&&edge(a,b)){fo[a]++;fi[b]++}}));
const nm=s=>ST[s]?ST[s].n:s;
const rows=ids.map(k=>[k,C[k].n,C[k].f||'中立',gv(k).length?[...new Set(C[k].give)].map(nm).join('/'):'',(C[k].pay||[]).map(nm).join('/'),fi[k],fo[k]]);
if(process.argv[3]==='all'){rows.sort((a,b)=>Math.min(a[5],a[6])-Math.min(b[5],b[6]));rows.forEach(r=>console.log(r.join(' ')))}
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
console.log('cards',ids.length,'edges',ids.reduce((a,k)=>a+fo[k],0),'| no give',rows.filter(r=>!r[3]).length,'no pay',rows.filter(r=>!r[4]).length);
console.log('fanin median',med(rows.map(r=>r[5])),'fanout median',med(rows.map(r=>r[6])),'| min(fi,fo)<10:',rows.filter(r=>Math.min(r[5],r[6])<10).length,'<20:',rows.filter(r=>Math.min(r[5],r[6])<20).length);
process.exit(0)
