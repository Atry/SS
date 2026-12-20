const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
(async()=>{const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});const errs=[];dom.window.addEventListener('error',e=>errs.push(e.message));dom.window.console.error=(...a)=>errs.push(a.join(' '));
const G=dom.window.GAME;G.noEst=true;G.act('new');G.act('pickFac',{i:process.argv[2]||'castle'});G.act('startGame');
for(let k=0;k<5;k++){const m=dom.window.document.querySelector('.modal [data-a=closeModal]');if(m)m.click()}
const S=G.state();console.log('deck',S.deck.length,S.deck.join(','));
const mons=S.objs.filter(o=>o.type==='monster'||o.type==='castle');
for(const o of mons){const t=Date.now();const e=await G.estimate(o,16);console.log(o.name||o.type,JSON.stringify(e))}
console.log('errs',errs.slice(0,5));process.exit(0)})();
