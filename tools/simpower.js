// Card strength model, measured by simulation.
// Run: node tools/simpower.js [chapter 0|1|2] [card ids, comma separated] [overrides]
//   e.g. node tools/simpower.js 1 knight,archer
//        node tools/simpower.js 1 "" "knight:atk=9,hp=24;knight:cost=6"   (try stat or cost changes without rebuilding)
// Needs jsdom (npm i jsdom) and a built dist/index.html (python3 tools/build_site.py).
//
// Why a simulation and not a points formula: a points formula prices a card by adding up its numbers,
// so it overrates expensive cards. Several cheap cards give several bodies that each absorb an attack and
// hold a lane, they trigger more combos (each card play, each status application), and they can be played
// in the early turns, while one expensive card waits for enough energy and dies to one focused attack.
// The simulation captures all of that because it plays the actual game.
//
// Method (equal energy): for each card, add about E (=12) energy worth of copies of it to a starting deck
// (the card's faction start deck plus a few neutral basics) and let the auto-battle bot fight the first
// F (=10) monster fights of the chapter N (=200) times each. The score is how much average hero HP loss
// drops compared with the deck without the card (a lost fight counts as losing the full HP).
// Fractional copies are interpolated between floor and ceil.
//
// Reading the score: a card is balanced when its score is near the median of all cards (about +0.6 when this
// was written); cards outside roughly -1.5..+3 are adjusted, preferably in their own numbers or cost and
// never by special-case exceptions. Scores of the three chapters agree well (r = 0.6..0.9), so differences
// of about 1.5 or more are real. The bot does not plan combos, so pure combo payoffs read somewhat low.
const fs=require('fs'),path=require('path');
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(e){({JSDOM}=require('/tmp/deps/node_modules/jsdom'))}
const html=fs.readFileSync(process.env.HTML||path.join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
(async()=>{const ch=+(process.argv[2]||1),N=+(process.env.N||200),E=+(process.env.E||12),F=+(process.env.F||10);
 const HP=+(process.env.HP||[60,85,150][ch]);const NEUTRAL=(process.env.BASE||'arrow,heal,shieldb,bless').split(',');
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
 const G=dom.window.GAME;G.noEst=true;G.act('new');
 for(const a of ['newGo','pickHero','startGame']){try{G.act(a,{i:0})}catch(e){}}
 for(let k=0;k<5;k++){const m=dom.window.document.querySelector('.modal [data-a=closeModal]');if(m)m.click()}
 const S=G.state();S.ch=ch;S.objs=G.CHAPTERS[ch].objs();
 const fights=S.objs.filter(o=>o.type==='monster').slice(0,F);
 const run=async deck=>{S.deck=deck;let lost=0;for(const o of fights){S.hero.hp=S.hero.maxHp=HP;S.hero.energy=[5,6,7][ch];S.relics=[];for(const q in G.EST)delete G.EST[q];const e=await G.estimate(o,N);lost+=e.avg*e.wr+HP*(1-e.wr)}return lost/fights.length};
 const bases={};const baseOf=async id=>{const f=G.CARDS[id].f&&G.FACTIONS[G.CARDS[id].f]?G.CARDS[id].f:'castle';if(!bases[f]){const d=G.FACTIONS[f].start.concat(NEUTRAL);bases[f]=[d,await run(d)]}return bases[f]};
 let specs=(process.argv[3]||'').split(',').filter(Boolean);if(process.argv[4])specs=process.argv[4].split(';').filter(Boolean);
 if(!specs.length)specs=Object.keys(G.CARDS).filter(c=>{const d=G.CARDS[c];return (d.t==='unit'||d.t==='spell')&&!d.bossOnly&&!c.endsWith('+')});
 const rows=[];
 for(const sp of specs){const [id,ov]=sp.split(':');const d=G.CARDS[id];const old={...d};if(ov)for(const kv of ov.split(',')){const [k,v]=kv.split('=');d[k]=+v}
  const [bd,b0]=await baseOf(id);const c=Math.max(1,d.cost),x=E/c,n1=Math.floor(x),n2=Math.ceil(x);
  const l1=n1?await run(bd.concat(Array(n1).fill(id))):b0;const l2=n2===n1?l1:await run(bd.concat(Array(n2).fill(id)));
  const score=b0-(l1+(l2-l1)*(x-n1));rows.push([sp,d.t,c,score]);Object.assign(d,old);
  console.log(`${sp.padEnd(28)} ${d.t.padEnd(5)} cost ${String(c).padStart(2)}  score ${score.toFixed(2).padStart(6)}`)}
 if(rows.length>4){const v=rows.map(r=>r[3]).sort((a,b)=>a-b);console.log('median',v[Math.floor(v.length/2)].toFixed(2))}
 process.exit(0)})();
