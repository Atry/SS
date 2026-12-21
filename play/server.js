// Text interface for playtesting 王座与卡牌. Usage: node server.js PORT SEED
const {JSDOM}=require('jsdom');
const fs=require('fs');const http=require('http');
const PORT=+process.argv[2]||8301;let seed=+process.argv[3]||12345;
const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8').replace(/<link[^>]*fonts[^>]*>/g,'');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://play.test/'});
const W=dom.window,d=W.document,G=W.GAME;G.fast=true;
G.rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
if(process.argv[4]){const st=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));st.relics=(st.relics||[]).filter(k=>k!=='phoenix');if(!st.relics.includes('seer'))st.relics.push('seer');st.lives=0;st.chStart=JSON.stringify(st);G.load(st)}
// BOSSHP=0.55 starts a boss battle at that share of its health, to test the second half of a fight.
if(process.env.BOSSHP)setInterval(()=>{const S=G.state();const B=S&&S.battle;if(B&&B.boss&&!B._testHp){B._testHp=1;B.cmd.hp=Math.round(B.cmd.max*+process.env.BOSSHP)}},20);
const errors=[];W.addEventListener('error',e=>errors.push(String(e.message)));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function idle(){for(let i=0;i<400&&G.isBusy();i++)await wait(2);await wait(5)}
const txt=el=>(el.textContent||'').replace(/\s+/g,' ').trim();
let lastToast='';
new W.MutationObserver(()=>{const t=d.querySelector('.toast');if(t)lastToast=txt(t)}).observe(d.body,{childList:true,subtree:true,characterData:true});
function clickables(){
  const root=d.querySelector('.modal')||d.getElementById('app');
  return [...root.querySelectorAll('[data-a]')].filter(el=>el.dataset.a!=='tile'&&el.dataset.a!=='closeBg'&&el.dataset.a!=='mute'&&el.dataset.a!=='music'&&!el.disabled);
}
function label(el){let t=txt(el);const tips=[...el.querySelectorAll('[title]')].map(x=>x.getAttribute('title')).filter(Boolean);
 if(el.getAttribute('title'))tips.unshift(el.getAttribute('title'));
 if(tips.length)t+=' ['+tips.join('；')+']';return t.slice(0,260)}
const TER={'.':'.','f':'林','w':'水','m':'山'};
function mapView(S){
  const C=G.CHAPTERS[S.ch];let out='';
  out+='    '+[...Array(16)].map((_,x)=>String(x).padStart(2,' ')).join('')+'\n';
  for(let y=0;y<12;y++){let row=String(y).padStart(3,' ')+' ';
    for(let x=0;x<16;x++){const k=x+','+y;let c;
      if(!S.seen[k])c='▒';else if(S.hero.x===x&&S.hero.y===y)c='英';
      else{const o=S.objs.find(o=>o.x===x&&o.y===y&&!o.gone);
        if(o){const t=d.querySelector(`[data-a=tile][data-x="${x}"][data-y="${y}"] .tok`);c=t?txt(t).slice(0,1):'?'}
        else{const t=C.terrain[y][x];c=t==='.'?'．':TER[t]}}
      row+=c.length===1&&c.charCodeAt(0)<256?' '+c:c}
    out+=row+'\n'}
  out+='图例：英=你的英雄 ▒=未探索 ．=草地 林=森林(行动力2) 水/山=不可通行；其他字为地图物件，用 info x y 查看\n';
  return out}
function view(){
  const S=G.state();let out='';
  if(lastToast){out+='【提示】'+lastToast+'\n';lastToast=''}
  const m=d.querySelector('.modal');
  if(S&&S.screen==='map'&&!m){out+=txt(d.querySelector('.top'))+'\n'+[...d.querySelectorAll('.side .box')].map(txt).join('\n')+'\n'+mapView(S)}
  else if(S&&S.screen==='battle'&&!m){
    const B=S.battle;const app=d.getElementById('app');
    const tp=app.querySelector('.tacpick');if(tp)out+='[选择战术] '+txt(tp)+'\n';
    const cmd=app.querySelectorAll('.cmd');out+='敌方首领：'+label(cmd[0])+'\n';
    const lanes=app.querySelectorAll('.lanes');
    const rows=[...app.querySelectorAll('.lanes')];
    rows.forEach((rw,ri)=>{const lbl=txt(rw.querySelector('.rowlbl'));out+=lbl+'：\n'+[...rw.querySelectorAll('.slot')].map(sl=>'  '+label(sl)).join('\n')+'\n';if(ri===1)out+='提示：'+txt(app.querySelector('.mid'))+'\n'});
    out+='英雄：'+label(cmd[1])+'\n';const ib=app.querySelector('.inspbox');if(ib)out+='查看详情：'+txt(ib)+'\n';
    out+='侧栏：'+txt(app.querySelector('.side .box'))+'\n';
    out+='最近战报（新的在上）：\n'+B.log.slice(0,40).map(l=>'  · '+l).join('\n')+'\n';
  } else out+=txt(m?m.querySelector('.box'):d.getElementById('app')).slice(0,3000)+'\n';
  const cl=clickables();
  out+='\n可点击（用 click 编号）：\n'+cl.map((el,i)=>`  [${i}] ${label(el)}`).join('\n')+'\n';
  if(S&&S.screen==='map'&&!m)out+='地图操作：go x y（走过去，需要时会自动规划路线）、info x y（查看格子）、endday（结束这一天）\n';
  if(errors.length)out+='!! 脚本错误：'+errors.join(' | ')+'\n';
  return out}
async function run(cmd){
  const p=cmd.trim().split(/\s+/);const S=G.state();
  try{
  if(p[0]==='look'||!p[0]){}
  else if(p[0]==='click'){const el=clickables()[+p[1]];if(!el)return '没有这个编号。\n'+view();el.click();await idle();
    // tactic/burn etc may need more settle
    await idle()}
  else if(p[0]==='go'){if(!S||S.screen!=='map')return '现在不在地图上。\n'+view();const ok=await G.travelTo(+p[1],+p[2]);await idle();if(!ok)lastToast=lastToast||'无法到达那里（可能未探索、不可通行或就在脚下）。'}
  else if(p[0]==='info'){const o=G.objAt(+p[1],+p[2]);if(o&&(o.type==='monster'||o.type==='castle')){G.fast=true;await G.estimate(o,16)}G.select(+p[1],+p[2]);await idle()}
  else if(p[0]==='endday'){const el=d.querySelector('[data-a=endDay]');if(el)el.click();await idle()}
  else return '未知命令。可用：look, click N, go x y, info x y, endday\n'+view();
  }catch(e){errors.push(String(e&&e.stack||e))}
  return view()}
http.createServer(async(req,res)=>{const u=new URL(req.url,'http://x');const out=await run(u.searchParams.get('c')||'look');res.writeHead(200,{'content-type':'text/plain; charset=utf-8'});res.end(out)}).listen(PORT,'127.0.0.1',()=>console.log('listening',PORT));
