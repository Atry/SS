const chromium=require('@sparticuz/chromium');
const {chromium:pw}=require('playwright-core');
const fs=require('fs');const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8');
const audit=`(()=>{const P=s=>{const m=s.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const v=m[1].split(',').map(Number);return {r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1}};
const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
const blend=(top,bot)=>({r:top.r*top.a+bot.r*(1-top.a),g:top.g*top.a+bot.g*(1-top.a),b:top.b*top.a+bot.b*(1-top.a),a:1});
function bgOf(el){const stack=[];let e=el;while(e&&e.nodeType===1){const cs=getComputedStyle(e);const c=P(cs.backgroundColor);if(c&&c.a>0)stack.push(c);if(cs.backgroundImage&&cs.backgroundImage.includes('gradient')){const ms=[...cs.backgroundImage.matchAll(/rgba?\\([^)]+\\)/g)].map(m=>P(m[0])).filter(Boolean);if(ms.length){const av=ms.reduce((a,c)=>({r:a.r+c.r/ms.length,g:a.g+c.g/ms.length,b:a.b+c.b/ms.length,a:Math.max(a.a,c.a)}),{r:0,g:0,b:0,a:0});stack.push(av)}}else if(cs.backgroundImage&&cs.backgroundImage.includes('url')){stack.push({r:60,g:50,b:40,a:1})} e=e.parentElement}
 let col={r:232,g:221,b:200,a:1};for(let k=stack.length-1;k>=0;k--)col=blend(stack[k],col);return col}
const out=[];const seen=new Set();
document.querySelectorAll('body *').forEach(el=>{if(!el.childNodes)return;const txt=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join('');if(!txt)return;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0)return;const r=el.getBoundingClientRect();if(!r.width)return;
 const fg=P(cs.color);const bg=bgOf(el);const f=blend(fg,bg);const L1=lum(f),L2=lum(bg);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
 if(cr<4.5){const key=el.className+'|'+txt.slice(0,12);if(seen.has(key))return;seen.add(key);out.push(cr.toFixed(2)+' '+el.tagName+'.'+(el.className||'')+' «'+txt.slice(0,24)+'» fg '+cs.color+' bg rgb('+[bg.r,bg.g,bg.b].map(Math.round)+')')}});return out})()`;
(async()=>{const ep=await chromium.executablePath();const b=await pw.launch({executablePath:ep,args:chromium.args});
const p=await b.newPage({viewport:{width:1280,height:860}});await p.route('**/*',r=>r.request().url().startsWith('https://fonts')?r.abort():r.continue());
await p.setContent(html);await p.waitForTimeout(300);
const shots=async name=>{const r=await p.evaluate(audit);console.log('== '+name+' ('+r.length+')\n'+r.join('\n'))};
await shots('title');await p.click('[data-a=new]');await shots('faction');await p.click('[data-a=startGame]');await p.waitForTimeout(200);await shots('intro dialog');
for(let k=0;k<4;k++){const c=await p.$('.modal [data-a=closeModal]');if(c){await c.click();await p.waitForTimeout(100)}}
await p.evaluate(()=>{const S=GAME.state();S.objs.forEach(o=>S.seen[o.x+','+o.y]=1);const m=S.objs.find(o=>o.name==='山口守军');GAME.select(m.x,m.y)});await p.waitForTimeout(1500);await shots('map+info');
await p.evaluate(()=>GAME.act('deck'));await shots('deck');await p.evaluate(()=>GAME.act('closeModal'));
await p.evaluate(()=>GAME.act('openTown'));await shots('town');await p.evaluate(()=>GAME.act('closeModal'));
await p.evaluate(()=>GAME.act('help'));await shots('help');await p.evaluate(()=>GAME.act('closeModal'));
await p.evaluate(()=>{const S=GAME.state();const m=S.objs.find(o=>o.name==='山口守军');GAME.startBattleAt(m.x,m.y)});await p.waitForTimeout(200);await shots('battle tactic');
await p.click('[data-a=tactic] >> nth=0');await p.click('.hand [data-a=card] >> nth=0');await shots('battle sel');
await p.click('.slot[data-a=insp] >> nth=0').catch(()=>{});await shots('battle insp');
await p.screenshot({path:'out/c-battle.png',fullPage:true});
await b.close()})().catch(e=>console.log('ERR',e.message));
