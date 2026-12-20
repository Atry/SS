const {JSDOM}=require('jsdom');
const fs=require('fs');
const html=fs.readFileSync(process.env.HTML||require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
const errors=[];
function make(){const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
 dom.window.addEventListener('error',e=>errors.push(e.message+' '+(e.error&&e.error.stack||'')));dom.window.console.error=(...a)=>errors.push(a.join(' '));return dom}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function idle(G){for(let i=0;i<300&&G.isBusy();i++)await wait(1)}
async function playBattle(G){await G.autoBattle();await wait(2);await idle(G);return G.state()}
async function modals(G,dom){for(let k=0;k<30;k++){const m=dom.window.document.querySelector('.modal');if(!m)return;
  const b=m.querySelector('[data-a=lvPick],[data-a=rwPick],[data-a=lvCard],[data-a=lvRemove]');if(b){b.click();await wait(1);continue}
  const c=m.querySelector('[data-a=closeModal]');if(c){c.click();await wait(1);await idle(G);continue}return}}
async function town(G){const S=G.state();G.act('heal',{i:'full'});G.act('heal',{i:'10'});
 const order=['mage1',...G.state().faction&&Object.values(require('vm')?{}:{}),'c2','c4','c3','c5','c6','n2','n3','n4','n5','s2','s3','s4','s5','d2','d3','d4','d5','r2','r3','r4','r5','w2','w3','w4','w5','mage2'];
 for(const k of order)G.act('build',{i:k});
 const want=['knight','griffin','sword','monk','judge','angel','dknight','bdragon','vamp','nlich','harvest','behemoth','cyclops','detonate','roc','nogre','pike','archer','zombie','ghost','wolfr','orcth','golddr','greendr','frostw','bronzed','breath','firedrake','rgolem','irong','smith','runep','forge','axeman','xbow','ancientt','treant','druid','unicorn','thorns','dryad','fwolf'];
 for(const c of want)if(G.CARDS[c])for(let n=0;n<2;n++)G.act('buy',{i:c});
 if(!process.env.NOUP){for(let k=0;k<6;k++){const S2=G.state();const c=S2.deck.find(c=>!c.endsWith('+')&&G.CARDS[c].f);if(!c||S2.gold<300)break;G.act('upgrade',{i:c})}}
 G.act('closeModal')}
async function game(seed,facs){
 const dom=make();const G=dom.window.GAME;G.fast=true;let s=seed;G.rand=()=>{s=(s*16807)%2147483647;return s/2147483647};
 G.act('new');G.act('pickFac',{i:facs[0]});G.act('startGame');if(process.env.LIVES)G.state().lives=+process.env.LIVES;
 const st={battles:0,w:0,l:0,log:[],chDays:[]};let lastCh=0;
 for(let step=0;step<1500;step++){
  await modals(G,dom);let S=G.state();
  if(S.screen==='end'){st.result=S.result;break}
  if(S.screen==='chapter'){st.chDays.push(S.day+'d/lv'+S.hero.lv);const us=S.deck.map((c,i)=>[c,i]).filter(([c])=>G.CARDS[c].t==='unit').sort((a,b)=>G.CARDS[b[0]].cost-G.CARDS[a[0]].cost).slice(0,4);
    G.act('chFac',{i:facs[S.ch+1]});us.forEach(([c,i])=>G.act('vet',{i}));G.act('nextCh');if(process.env.DUMP){const S2=G.state();const lv=S2.lives;S2.lives=0;fs.writeFileSync(`/tmp/gt/save_ch${S2.ch+1}_${S2.faction}_${seed}.json`,JSON.stringify(S2));S2.lives=lv}continue}
  if(S.screen==='battle'){st.battles++;const name=S.battle.name;const fin=S.final;const isBoss=S.battle.boss;const hp0=S.hero.hp,mx=S.hero.maxHp,deckN=S.deck.length;const Bref=S.battle;S=await playBattle(G);await idle(G);S=G.state();
    const won=S.screen==='chapter'||(S.screen==='end'&&S.result==='win')||(S.objs&&!S.objs.find(o=>o.name===name&&!o.gone));
    won?st.w++:st.l++;if(isBoss&&!won&&process.env.LOGBOSS&&!st.lb){st.lb=1;console.log(Bref.log.slice(0,60).reverse().join("\n"))}if(isBoss)st.boss=(st.boss||[]).concat(`ch${(G.state().ch)+1} ${won?'W':'L'} hp ${hp0}/${mx}->${G.state().hero.hp} turns ${Bref.turn} deck ${deckN} lv ${G.state().hero.lv}`);st.log.push(`ch${S.ch+1} ${won?'W':'L'} ${name}${fin?'(final)':''} d${S.day} lv${S.hero.lv}`);continue}
  if(S.screen!=='map')break;
  {const key=S.ch+':'+S.day;if(!st.seen)st.seen={};if(!st.seen[key]){st.seen[key]=1;st.curve=(st.curve||[]).concat([[S.ch,S.day,S.hero.lv,S.gold,S.deck.length,S.hero.maxHp,S.hero.energy,(st.earned||0)]])}}
  const h=S.hero;
  const bossReady=S.objs.some(o=>o.type==='castle'&&!G.sealed()&&(h.lv>=5+S.ch*2||!S.objs.some(o=>o.type==='monster'&&!o.gone)));const goTown=(bossReady&&h.hp<h.maxHp*0.9)||h.hp<h.maxHp*0.5||(S.gold>=500&&step%5===0);
  let cand=S.objs.filter(o=>!o.gone&&((o.type==='monster')||o.type==='chest'||(o.type==='mine'&&!o.own)||(o.type==='shrine'&&!o.used)||(o.type==='altar'&&!o.used)||o.type==='item'||(o.type==='obelisk'&&!o.visited)||(o.type==='chest')||(o.type==='npc'&&G.questNpc(o))||(o.type==='castle'&&!G.sealed()&&(h.lv>=5+S.ch*2||!S.objs.some(o=>o.type==='monster'&&!o.gone)))));
  if(goTown)cand=S.objs.filter(o=>o.type==='town');
  let best=null,bd=1e9;for(const o of cand){const p=G.findPath(o.x,o.y);if(!p)continue;const d=p.reduce((a,b)=>a+b.c,0)+(o.type==='monster'?3:0);if(d<bd){bd=d;best=o}}
  if(!best||h.mp<=0){G.endDay();continue}
  if(process.env.TR&&S.ch===+process.env.TR&&S.day>24&&S.day<27)console.log("d"+S.day,"mp"+h.mp,"->",best.type,best.name||best.key||"",best.x,best.y,"main",G.curStep()&&G.curStep().t,"modal",!!G.modal(),dom.window.document.querySelector(".modal")?.textContent.slice(0,80));
  const before=h.mp+','+h.x+','+h.y;
  await G.travelTo(best.x,best.y);await idle(G);S=G.state();
  if(best.type==='town'&&dom.window.document.querySelector('.modal [data-a=build]'))await town(G);
  if(S.screen==='map'&&before===S.hero.mp+','+S.hero.x+','+S.hero.y&&!G.modal())G.endDay();
 }
 st.final=G.state().screen+' ch'+(G.state().ch+1)+' day'+G.state().day;
 return st;
}
(async()=>{
 const dom=make();const G=dom.window.GAME;
 G.act('new');G.act('startGame');
 for(let c=0;c<3;c++){const C=G.CHAPTERS[c];const objs=C.objs();const S=G.state();
  C.terrain.forEach((r,i)=>r.length!==16&&console.log('ch',c,'row len',i));if(C.terrain.length!==12)console.log('rows',c);
  const pos={};objs.forEach(o=>{const k=o.x+','+o.y;if(pos[k])console.log('DUP',c,k);pos[k]=1;const t=C.terrain[o.y][o.x];if(t!=='.'&&t!=='f')console.log('BADTILE',c,o.type,o.x,o.y,t)});
  if(pos[C.start.join(',')])console.log('start on obj',c);
  S.ch=c;S.objs=objs;S.hero.x=C.start[0];S.hero.y=C.start[1];
  for(const o of objs){const p=G.findPath(o.x,o.y);if(!p)console.log('UNREACH',c,o.type,o.name||'',o.x,o.y)}}
 const N=+(process.argv[2]||3);const F=process.env.FACS?process.env.FACS.split(';').map(x=>x.split(',')):[['castle','necro','strong'],['necro','strong','castle'],['strong','castle','necro']];
 for(let i=1;i<=N;i++){const st=await game(i*7919+(+process.env.SEEDOFF||0),F[(i-1)%F.length]);if(process.env.CURVE)fs.writeFileSync('/tmp/gt/curve'+i+'.json',JSON.stringify(st.curve));console.log((st.boss||[]).join('\n'));console.log(i,F[(i-1)%F.length].join('>'),st.result,st.final,'W',st.w,'L',st.l,'chapters',st.chDays.join(' '));if(process.argv[3])console.log(st.log.join('\n'))}
 console.log('errors',errors.slice(0,5));process.exit(0)})();
