const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
const rep=(arr)=>arr.flatMap(([c,n])=>Array(n).fill(c));
const DECKS={
 castle:{deck:rep([['militia',3],['pike',2],['archer',2],['sword',2],['monk',1],['griffin',2],['knight',1],['judge',2],['drummer',2],['shieldb',2],['bless',1],['warhound',2],['arrow',2],['flare',1],['frost',2],['sprite',1],['fgiant',1],['chaplain',1],['acolyte',1],['warlord',1],['stone',1],['sanct',1],['rally',1],['blizzard',1]]),
  plans:{shield:{tactic:'wall',focus:['shield','guard','holy']},insp:{tactic:'drums',focus:['insp','str']},mark:{tactic:'hunt',focus:['mark','sunder']},frost:{tactic:'frostp',focus:['frozen','guard']}}},
 necro:{deck:rep([['nskel',3],['zombie',2],['ghost',2],['vamp',2],['nlich',2],['harvest',2],['dknight',1],['bdragon',1],['viper',2],['hexer',2],['assassin',2],['witch',2],['plague',2],['hex',2],['dread',2],['toxfire',1],['alchem',1],['brazier',1],['nightm',1],['heal',1],['muster',1]]),
  plans:{poison:{tactic:'plagueo',focus:['poison','burn']},terror:{tactic:'terror',focus:['fear','curse','weak']},spell:{tactic:'arcane',focus:['curse','poison']}}},
 strong:{deck:rep([['ngob',3],['wolfr',2],['orcth',2],['nogre',2],['roc',2],['cyclops',1],['detonate',2],['behemoth',1],['brazier',2],['merc',2],['sprite',2],['frost',2],['fire',1],['toxfire',1],['shatter',2],['warhound',2],['berserk',2],['scout',1],['elemental',1],['blizzard',1],['chain',1],['arrow',1]]),
  plans:{burn:{tactic:'scorch',focus:['burn']},steam:{tactic:'frostp',focus:['frozen','burn']},sunder:{tactic:'hunt',focus:['sunder','mark']},rage:{tactic:'blood',focus:['rage','str','sunder']}}},
};
const ARMY=['mummy','worm','nomad','wraith','orc','troll','mummy'];
const ET=['none','shieldwall','frenzy','regen','flank','ward','holyward','reinforce','fortify','cleanse','siege'];
(async()=>{const fac=process.argv[2];const N=+process.argv[3]||40;
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});const errs=[];dom.window.console.error=(...a)=>errs.push(a.join(' '));
 const G=dom.window.GAME;G.noEst=true;G.act('new');G.act('pickFac',{i:fac});G.act('startGame');
 for(let k=0;k<5;k++){const m=dom.window.document.querySelector('.modal [data-a=closeModal]');if(m)m.click()}
 const S=G.state();S.deck=DECKS[fac].deck;S.ch=1;S.hero.hp=S.hero.maxHp=60;S.hero.energy=5;S.relics=[];
 const o={id:900,x:0,y:0,type:'monster',name:'test',army:ARMY};S.objs.push(o);
 const plans=DECKS[fac].plans;const res={};
 console.log(fac,'deck',S.deck.length,'| rows=enemy tactic, cols=plans: win%/avgHPloss');
 console.log('etac'.padEnd(11)+Object.keys(plans).map(p=>p.padEnd(12)).join(''));
 for(const et of ET){o.etac=et==='none'?null:et;let line=et.padEnd(11);
  for(const [pn,pl] of Object.entries(plans)){G.simPlan=pl;for(const k in G.EST)delete G.EST[k];const e=await G.estimate(o,N);res[et+'/'+pn]=e;line+=(Math.round(e.wr*100)+'%/'+e.avg).padEnd(12)}
  console.log(line)}
 console.log('errs',errs.slice(0,3));process.exit(0)})();
