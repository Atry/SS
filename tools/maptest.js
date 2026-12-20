const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://x.test/'});const G=dom.window.GAME;G.fast=true;
const errs=[];dom.window.addEventListener('error',e=>errs.push(e.message));
G.act('new');G.act('startGame');G.act('closeModal');
for(let c=0;c<3;c++){const C=G.CHAPTERS[c];const S=G.state();S.ch=c;
 C.terrain.forEach((r,i)=>r.length!==16&&console.log('ch',c,'row len',i,r.length));
 const objs=C.objs();const pos={};objs.forEach(o=>{const k=o.x+','+o.y;if(pos[k])console.log('DUP',c,k,o.type);pos[k]=1;const t=C.terrain[o.y][o.x];if(t!=='.'&&t!=='f')console.log('BADTILE',c,o.type,o.name||o.key||'',o.x,o.y,t)});
 if(pos[C.start.join(',')])console.log('start on obj',c);
 // full connectivity: remove gates & guardians
 S.objs=objs.filter(o=>o.type!=='gate'&&!['pass1','worms','scout'].includes(o.key));S.hero.x=C.start[0];S.hero.y=C.start[1];
 for(const o of objs){if(o.type==='gate'||['pass1','worms','scout'].includes(o.key))continue;if(!G.findPath(o.x,o.y))console.log('UNREACH(full)',c,o.type,o.name||o.key||'',o.x,o.y)}
 // gated: region A reachable list
 S.objs=objs;const reach=objs.filter(o=>G.findPath(o.x,o.y)).map(o=>(o.name||o.key||o.type)+'@'+o.x+','+o.y);
 console.log('ch',c+1,'region A reachable:',reach.join(' '));
}
console.log('errs',errs);process.exit(0);
