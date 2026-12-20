const {JSDOM}=require('/tmp/deps/node_modules/jsdom');const fs=require('fs');
const html=fs.readFileSync(process.env.HTML||require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
(async()=>{const fac=process.argv[2],ch=+process.argv[3]||0,BUD=+process.argv[4]||2300,N=+process.argv[5]||30;
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
 const G=dom.window.GAME;G.noEst=true;G.act('new');G.act('pickFac',{i:fac});G.act('startGame');
 for(let k=0;k<5;k++){const m=dom.window.document.querySelector('.modal [data-a=closeModal]');if(m)m.click()}
 const S=G.state();const {CARDS,FACTIONS,CHAPTERS}=G;const F=FACTIONS[fac];
 const base=[...F.start,'arrow','arrow','heal','bless','warhound','shieldb','drummer','frost'];
 const B=Object.fromEntries(F.builds.map(b=>[b.k,b]));
 const units=k=>Object.keys(CARDS).filter(c=>CARDS[c].f===fac&&CARDS[c].b===k&&!CARDS[c].legend);
 const upP=c=>{const p=CARDS[c].price||60;return (p<100?80:p<200?140:p<400?220:300)+30*ch};
 function plan(kind){let g=BUD;const deck=[...base];const built=new Set(F.builds.filter(b=>!b.cost).map(b=>b.k));const bought=[];
  const build=k=>{if(built.has(k))return true;const b=B[k];if(b.req&&!build(b.req))return false;if(g<b.cost)return false;g-=b.cost;built.add(k);return true};
  const buy=c=>{const d=CARDS[c];let n=0;while(n<(d.st||1)&&g>=d.price){g-=d.price;deck.push(c);bought.push(c);n++}};
  const tiers=F.builds.slice().sort((a,b)=>a.cost-b.cost);
  if(kind==='low'){ // only buildings without req (tiers 1-4), buy every copy
   for(const b of tiers){if(b.req)continue;if(build(b.k))units(b.k).forEach(buy)}
  } else { // high: top two tiers first, then fill with their prerequisite tiers
   const hi=tiers.filter(b=>b.req).sort((a,b)=>b.cost-a.cost);
   for(const b of hi){if(build(b.k))units(b.k).forEach(buy)}
   for(const b of hi){if(built.has(b.req))units(b.req).forEach(buy)}
  }
  // leftover: upgrades, bought cards first (expensive first), then base
  const order=[...new Set([...bought.slice().sort((a,b)=>CARDS[b].price-CARDS[a].price),...deck])];
  if(!process.env.NOUP)for(const c of order){for(let i=0;i<deck.length;i++){if(deck[i]===c&&g>=upP(c)){deck[i]=c+'+';g-=upP(c)}}}
  return {deck,left:g,built:[...built].filter(k=>B[k].cost).join(',')}}
 const C=CHAPTERS[ch];const objs=C.objs();S.ch=ch;S.objs=objs;
 const hp=[50,85,110][ch];S.hero.hp=S.hero.maxHp=hp;S.hero.energy=[5,6,7][ch];S.relics=[];
 const targets=objs.filter(o=>o.type==='monster').slice(-4);
 for(const kind of ['low','high']){const p=plan(kind);S.deck=p.deck;const ups=p.deck.filter(c=>c.endsWith('+')).length;
  let line=`${fac} ch${ch+1} ${kind.padEnd(4)} deck${p.deck.length} up${ups} left${p.left} [${p.built}]`;let ws=0,ls=0;
  for(const o of targets){for(const k in G.EST)delete G.EST[k];const e=await G.estimate(o,N);ws+=e.wr;ls+=e.avg;line+=` ${o.name}:${Math.round(e.wr*100)}%/${e.avg}`}
  console.log(line+` | avg ${Math.round(ws/targets.length*100)}%/${Math.round(ls/targets.length)}`)}
 process.exit(0)})();
