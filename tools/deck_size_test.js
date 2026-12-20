const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(process.env.HTML||require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
(async()=>{const fac=process.argv[2],N=+process.argv[3]||20;
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
 const G=dom.window.GAME;G.noEst=true;G.act('new');G.act('pickFac',{i:fac});G.act('startGame');
 for(let k=0;k<5;k++){const m=dom.window.document.querySelector('.modal [data-a=closeModal]');if(m)m.click()}
 const S=G.state();const {CARDS,FACTIONS,CHAPTERS}=G;const F=FACTIONS[fac];
 const mids=Object.keys(CARDS).filter(c=>CARDS[c].f===fac&&!CARDS[c].legend&&CARDS[c].t==='unit'&&CARDS[c].cost===3);
 const base=[...F.start,...mids,'arrow','arrow','heal','bless','warhound','shieldb','drummer','frost'];
 const C=CHAPTERS[1];S.ch=1;S.objs=C.objs();S.hero.hp=S.hero.maxHp=85;S.hero.energy=6;S.relics=[];
 const targets=S.objs.filter(o=>o.type==='monster').slice(-4);
 for(const [lab,deck] of [['x1',base],['x2',[...base,...base]],['x3',[...base,...base,...base]]]){S.deck=deck;let line=`${fac} ${lab} deck${deck.length}`;let w=0,l=0;
  for(const o of targets){for(const k in G.EST)delete G.EST[k];const e=await G.estimate(o,N);w+=e.wr;l+=e.avg;line+=` ${Math.round(e.wr*100)}%/${e.avg}`}
  console.log(line,' | avg win',Math.round(w/targets.length*100)+'%','avgLoss',Math.round(l/targets.length))}
 process.exit(0)})();
