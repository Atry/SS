const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
(async()=>{const fac=process.argv[2],ch=+process.argv[3]||0,BUD=+process.argv[4]||2300,N=+process.argv[5]||30;
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
 const G=dom.window.GAME;G.noEst=true;G.act('new');G.act('pickFac',{i:fac});G.act('startGame');
 for(let k=0;k<5;k++){const m=dom.window.document.querySelector('.modal [data-a=closeModal]');if(m)m.click()}
 const S=G.state();const {CARDS,FACTIONS,CHAPTERS}=G;const F=FACTIONS[fac];
 const base=[...F.start,'arrow','arrow','heal','bless','warhound','shieldb','drummer','frost'];
 const B=Object.fromEntries(F.builds.map(b=>[b.k,b]));
 const units=k=>Object.keys(CARDS).filter(c=>CARDS[c].f===fac&&CARDS[c].b===k&&!CARDS[c].legend);
 const upP=c=>({C:80,R:140,E:220,L:300}[{C:'C',R:'R',E:'E',L:'L'}[G.CARDS[c]&&'C']]||80);
 function plan(kind){let g=BUD;const deck=[...base];const built=new Set(F.builds.filter(b=>!b.cost).map(b=>b.k));
  const build=k=>{if(built.has(k))return true;const b=B[k];if(b.req&&!build(b.req))return false;if(g<b.cost)return false;g-=b.cost;built.add(k);return true};
  const buy=c=>{const d=CARDS[c];let n=0;while(n<(d.st||1)&&g>=d.price){g-=d.price;deck.push(c);n++}};
  if(kind==='top'){const top=F.builds.reduce((a,b)=>b.cost>a.cost?b:a);build(top.k);units(top.k).forEach(buy);}
  else {const mids=F.builds.filter(b=>b.cost&&b.cost<=500).sort((a,b)=>a.cost-b.cost);for(const b of mids){if(g-b.cost>BUD*0.45)build(b.k)}
   F.builds.forEach(b=>{if(built.has(b.k))units(b.k).sort((x,y)=>CARDS[y].price-CARDS[x].price).forEach(buy)});
   for(let i=0;i<deck.length&&g>=110;i++){const c=deck[i];if(c.endsWith('+'))continue;deck[i]=c+'+';g-=110}}
  [...built].forEach(k=>{if(units(k))units(k).forEach(c=>{})});
  return {deck,left:g,built:[...built].join(',')}}
 const C=CHAPTERS[ch];const objs=C.objs();S.ch=ch;S.objs=objs;S.day=8;
 const hp=[50,85,110][ch];S.hero.hp=S.hero.maxHp=hp;S.hero.energy=[5,6,7][ch];S.relics=[];
 const targets=[...objs.filter(o=>o.type==='monster').slice(-3),objs.find(o=>o.type==='castle')];
 for(const kind of ['top','wide']){const p=plan(kind);S.deck=p.deck;let line=`${fac} ch${ch+1} ${kind.padEnd(4)} deck${p.deck.length} left${p.left} `;
  for(const o of targets){for(const k in G.EST)delete G.EST[k];const e=await G.estimate(o,N);line+=` ${o.name}:${Math.round(e.wr*100)}%/${e.avg}`}
  console.log(line)}
 process.exit(0)})();
