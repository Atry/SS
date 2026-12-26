{
/* ================= BASICS ================= */
const VERSION='v5.41.3';
const G={fast:false,rand:null,mute:false};
window.GAME=G;
const rnd=()=>G.rand?G.rand():Math.random();
const pick=a=>a[Math.floor(rnd()*a.length)];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// Speech gate: while a skill or combo name is being spoken, animations wait (sleep waits for it first)
// and player input is held, so the next action plays only after the voice has finished.
let SPQ=0,SPRES=[],SPBUSY=false,SPGEN=0;
function speechIdle(){return SPQ?new Promise(r=>SPRES.push(r)):Promise.resolve()}
let SPSTART=0;
function spBegin(){if(!SPQ)SPSTART=Date.now();SPQ++;if(typeof busy!=='undefined'&&!busy){busy=true;SPBUSY=true}}
// A tap while speech holds the input stops the speech, so the tap goes through.
function spSkip(){if(!SPBUSY||!SPQ)return;SPGEN++;try{window.speechSynthesis&&speechSynthesis.cancel()}catch(e){}try{clearTimeout(comboTimer);comboHold=false}catch(e){}
 SPQ=0;SPRES.splice(0).forEach(r=>r());try{fxRelease()}catch(e){}SPBUSY=false;busy=false;
 // Re-render after the tap's click has landed, so the element under the finger is not replaced mid-tap.
 setTimeout(()=>{try{if(!busy)render()}catch(e){}},400)}
try{document.addEventListener('pointerdown',spSkip,true)}catch(e){}
function spEnd(){if(SPQ<=0)return;SPQ--;if(!SPQ){SPRES.splice(0).forEach(r=>r());try{fxRelease()}catch(e){}if(SPBUSY){SPBUSY=false;busy=false}try{render()}catch(e){}setTimeout(()=>{try{if(!SPQ&&S&&S.screen==='battle')render()}catch(e){}},650)}}
// While speech plays, the cast banner, combo banner and damage pops stay on screen (class hold);
// when it ends they get a short fade-out.
const HOLD=()=>SPQ>0;
function fxRelease(){const B=S&&S.battle;if(!B)return;const now=Date.now();if(B.castFx)B.castFx.at=Math.min(B.castFx.at,now-1300);if(B.combo)B.combo.at=Math.min(B.combo.at,now-1700);
 [...B.e,...B.p,B.cmd].forEach(u=>{if(u&&u.pops)u.pops.forEach(p=>{p.at=Math.min(p.at,now-(p.dur||1300)+500)})})}
const sleep=ms=>(G.fast||G.sim)?Promise.resolve():speechIdle().then(()=>new Promise(r=>setTimeout(r,ms)));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ================= SOUND ================= */
let AC=null;
try{G.mute=localStorage.getItem('tc-mute')==='1'}catch(e){}
function ac(){if(G.fast||G.sim)return null;if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{AC=new C()}catch(e){return null}}if(AC.state!=='running'&&AC.state!=='closed')AC.resume().catch(()=>{});return AC}
// iOS Safari leaves the audio context 'interrupted' (or silently dead) after switching apps:
// resume it when the page comes back and on the next touch, and rebuild it if it will not run.
function wakeAudio(){if(!AC||G.fast||G.sim)return;if(AC.state==='running')return;AC.resume().catch(()=>{});
 setTimeout(()=>{if(AC&&AC.state!=='running'){try{AC.close()}catch(e){}AC=null;M.gain=null;ac();if(AC&&M.track)M.next=AC.currentTime+.1}},400)}
['visibilitychange','pageshow','focus'].forEach(ev=>window.addEventListener(ev,()=>{if(!document.hidden)wakeAudio()}));
// iOS only lets speech start from a user gesture; one silent utterance inside the first tap unlocks it,
// so later lines spoken from timers (auto battle, combos) are heard too.
let SAY_OK=false;function unlockSay(){if(SAY_OK||G.fast||G.sim)return;try{const ss=window.speechSynthesis;if(!ss||!window.SpeechSynthesisUtterance)return;const u=new SpeechSynthesisUtterance(' ');u.volume=0;ss.speak(u);SAY_OK=true}catch(e){}}
['pointerdown','touchend','keydown'].forEach(ev=>window.addEventListener(ev,()=>{wakeAudio();unlockSay()},true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)SAY_OK=false});
function tone(f,d,{type='sine',vol=.15,at=0,slide=0}={}){const a=ac();if(!a||G.mute)return;const t=a.currentTime+at;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.02)}
function noise(d,{vol=.2,at=0,freq=1200}={}){const a=ac();if(!a||G.mute)return;const t=a.currentTime+at;const n=a.createBuffer(1,Math.max(1,Math.floor(a.sampleRate*d)),a.sampleRate);const ch=n.getChannelData(0);for(let i=0;i<ch.length;i++)ch[i]=(Math.random()*2-1)*(1-i/ch.length);const s=a.createBufferSource();s.buffer=n;const f=a.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;const g=a.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(a.destination);s.start(t)}
// Hero skills are announced by name with the browser's speech synthesis (zh-CN voice when available),
// low pitch and a bit slow, like a battle cry. Silent when sound effects are off or speech is unavailable.
let ZHV=null;
function zhVoice(){const ss=window.speechSynthesis;if(!ss)return null;if(ZHV)return ZHV;const vs=ss.getVoices();const zh=vs.filter(v=>/^zh/i.test(v.lang)),cn=zh.filter(v=>/zh[-_]CN/i.test(v.lang));
 // Voices don't report gender; prefer known male Chinese voices by name (Edge/Windows: Yunjian, Yunxi, Yunyang, Kangkang; Apple: Li-mu).
 const male=v=>/Yunjian|Yunxi|Yunyang|Yunfeng|Yunhao|Yunze|Kangkang|Li-?mu|male|男/i.test(v.name)&&!/female|女/i.test(v.name);
 ZHV=cn.find(male)||zh.find(male)||cn[0]||zh[0]||null;return ZHV}
try{window.speechSynthesis&&speechSynthesis.addEventListener&&speechSynthesis.addEventListener('voiceschanged',()=>{ZHV=null;zhVoice()})}catch(e){}
function canSay(){return !(G.fast||G.sim||G.mute)&&!!window.speechSynthesis&&!!window.SpeechSynthesisUtterance}
function say(t,queue){if(!canSay())return;try{const ss=window.speechSynthesis;if(!queue)ss.cancel();const u=new SpeechSynthesisUtterance(String(t).replace(/之计/g,''));
 // End the gate when speech ends; a timeout covers engines that never fire the end event.
 let done=false;const g=SPGEN;const fin=()=>{if(done)return;done=true;if(g===SPGEN)spEnd()};spBegin();u.onend=fin;u.onerror=fin;setTimeout(fin,1500+t.length*600);const v=zhVoice();if(v)u.voice=v;u.lang='zh-CN';const m=v&&/Yunjian|Yunxi|Yunyang|Yunfeng|Yunhao|Yunze|Kangkang|Li-?mu|male|男/i.test(v.name);u.rate=.7;u.pitch=m?.8:.5;u.volume=1;ss.speak(u)}catch(e){spEnd()}}
G.say=say;
const SFX={
 click:()=>tone(660,.05,{type:'triangle',vol:.05}),
 step:()=>noise(.05,{vol:.08,freq:500}),
 card:()=>{noise(.1,{vol:.12,freq:2500});tone(520,.08,{type:'triangle',vol:.05,at:.03})},
 summon:()=>{tone(330,.12,{type:'square',vol:.05});tone(495,.16,{type:'square',vol:.05,at:.08})},
 hit:()=>{noise(.12,{vol:.25,freq:900});tone(140,.12,{type:'sawtooth',vol:.07,slide:-60})},
 spell:()=>{tone(880,.25,{vol:.1,slide:600});tone(1320,.2,{vol:.05,at:.05})},
 fire:()=>{noise(.35,{vol:.3,freq:400});tone(200,.3,{type:'sawtooth',vol:.07,slide:-120})},
 heal:()=>[523,659,784].forEach((f,i)=>tone(f,.18,{vol:.07,at:i*.06})),
 die:()=>tone(300,.35,{type:'sawtooth',vol:.07,slide:-220}),
 coin:()=>{tone(988,.08,{type:'square',vol:.04});tone(1319,.18,{type:'square',vol:.04,at:.07})},
 win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.3,{type:'triangle',vol:.1,at:i*.12})),
 lose:()=>[392,330,262,196].forEach((f,i)=>tone(f,.35,{type:'triangle',vol:.1,at:i*.18})),
 level:()=>[392,523,659,784,1047].forEach((f,i)=>tone(f,.15,{type:'square',vol:.04,at:i*.07})),
 quest:()=>[659,784,988].forEach((f,i)=>tone(f,.25,{type:'triangle',vol:.08,at:i*.1})),
 build:()=>{noise(.08,{vol:.2,freq:300});noise(.08,{vol:.2,freq:300,at:.15})},
 combo:()=>{[784,988,1175,1568].forEach((f,i)=>tone(f,.14,{type:'triangle',vol:.07,at:i*.045}));noise(.1,{vol:.12,freq:3000,at:.12})},
 crit:()=>{noise(.18,{vol:.35,freq:1400});tone(220,.18,{type:'square',vol:.09,slide:-90});tone(660,.12,{type:'triangle',vol:.07,at:.04})},
 huge:()=>{noise(.5,{vol:.45,freq:300});tone(90,.6,{type:'sawtooth',vol:.12,slide:-50});tone(440,.2,{type:'square',vol:.07,at:.05});tone(880,.25,{type:'triangle',vol:.06,at:.12})},
 boss:()=>{tone(110,.8,{type:'sawtooth',vol:.09,slide:-40});noise(.6,{vol:.15,freq:200})},
 battle:()=>{tone(196,.18,{type:'square',vol:.05});tone(262,.18,{type:'square',vol:.05,at:.15});tone(392,.3,{type:'square',vol:.05,at:.3})},
};
const sfx=k=>{try{SFX[k]&&SFX[k]()}catch(e){}};
G.sfx=sfx;

/* ================= MUSIC ================= */
const M={on:true,track:null,step:0,next:0,timer:null,gain:null,mel:null};
try{M.on=localStorage.getItem('tc-music')!=='0'}catch(e){}
const mf=n=>440*Math.pow(2,(n-69)/12);
const Am=[57,60,64],F=[53,57,60],C=[60,64,67],Gc=[55,59,62],Dm=[62,65,69],Eb=[63,67,70],Cm=[60,63,67],Ab=[56,60,63],Fm=[53,56,60],Bb=[58,62,65],Gm=[55,58,62],A=[57,61,64],Em=[52,55,59];
const TRACKS={
 title:{bpm:72,prog:[Am,F,C,Gc],style:'calm',lead:'sine'},
 map1:{bpm:92,prog:[C,Gc,Am,F,C,Em,F,Gc],style:'calm',lead:'triangle'},
 map2:{bpm:78,prog:[Dm,Eb,Dm,C],style:'calm',lead:'sine',scale:[0,1,4,5,7,8,10]},
 map3:{bpm:70,prog:[Cm,Ab,Fm,Gc],style:'dark',lead:'sine'},
 battle:{bpm:138,prog:[Am,Am,F,Gc],style:'fight',lead:'square'},
 boss:{bpm:118,prog:[Dm,Bb,Gm,A],style:'fight',lead:'sawtooth',heavy:1},
};
function musicGain(){if(!AC)return null;if(!M.gain){M.gain=AC.createGain();M.gain.gain.value=M.on?.5:0;M.gain.connect(AC.destination)}return M.gain}
function mnote(f,t,d,{type='triangle',vol=.05,slide=0}={}){const g0=musicGain();if(!g0)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(g0);o.start(t);o.stop(t+d+.05)}
function mnoise(t,d,freq,vol){const g0=musicGain();if(!g0)return;const n=AC.createBuffer(1,Math.max(1,Math.floor(AC.sampleRate*d)),AC.sampleRate);const c=n.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=(Math.random()*2-1)*(1-i/c.length);const s=AC.createBufferSource();s.buffer=n;const f=AC.createBiquadFilter();f.type=freq>3000?'highpass':'bandpass';f.frequency.value=freq;const g=AC.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(g0);s.start(t)}
function genMel(name,T){let h=7;for(const ch of name)h=(h*31+ch.charCodeAt(0))%100003;const r=()=>(h=(h*16807)%2147483647)/2147483647;
 const out=[];const bars=T.prog.length;
 for(let b=0;b<bars;b++){const ch=T.prog[b];for(let p=0;p<8;p++){
  const play=T.style==='fight'?(p%2===0||r()<.3):(p===0||p===3||p===6||(p===4&&r()<.4));
  if(!play){out.push(null);continue}
  let n;if(T.scale&&r()<.4){n=ch[0]+12+T.scale[Math.floor(r()*T.scale.length)]}else n=ch[Math.floor(r()*3)]+12;
  if(p===0)n=ch[Math.floor(r()*3)]+12;
  out.push({n,len:T.style==='fight'?1:(p===6?2:p===3?3:2)})}}
 return out}
function playStep(T,s,t,dt){
 const bars=T.prog.length,b=Math.floor(s/8)%bars,p=s%8,ch=T.prog[b];
 const fight=T.style==='fight',dark=T.style==='dark';
 if(p===0)ch.forEach(n=>mnote(mf(n-(dark?12:0)),t,dt*8.2,{type:'sine',vol:fight?.018:.028}));
 if(fight?p%2===0:(p===0||p===4))mnote(mf(ch[0]-24),t,dt*(fight?1.6:3.8),{type:T.heavy?'sawtooth':'triangle',vol:T.heavy?.035:.06});
 if(!dark||p%2===0){const arp=[0,1,2,1,2,1,0,1][p];mnote(mf(ch[arp]+(fight?12:12)),t,dt*.9,{type:'triangle',vol:fight?.022:.026})}
 const m=M.mel[s%M.mel.length];if(m)mnote(mf(m.n+(fight?0:0)),t,dt*m.len*.95,{type:T.lead,vol:T.lead==='sine'?.05:T.lead==='triangle'?.045:.018});
 if(fight){if(p===0||p===4)mnote(130,t,.18,{type:'sine',vol:.12,slide:-90});if(p===2||p===6)mnoise(t,.12,1800,.06);mnoise(t,.04,7000,.025)}
 else if(dark&&p===0&&b%2===0)mnote(65,t,dt*6,{type:'sine',vol:.05,slide:-20});
}
function tick(){if(!AC||!M.on||!M.track||AC.state!=='running'){if(AC)M.next=AC.currentTime+.1;return}
 const T=TRACKS[M.track];const dt=60/T.bpm/2;if(M.next<AC.currentTime)M.next=AC.currentTime+.05;
 while(M.next<AC.currentTime+.25){try{playStep(T,M.step,M.next,dt)}catch(e){}M.step++;M.next+=dt}}
function setMusic(name){if(G.fast||!TRACKS[name])return;if(M.track===name)return;M.track=name;M.step=0;M.mel=genMel(name,TRACKS[name]);if(AC)M.next=AC.currentTime+.15;if(!M.timer)M.timer=setInterval(tick,60)}
function syncMusic(){if(G.fast)return;let n='title';if(S&&S.screen==='map')n='map'+(S.ch+1);else if(S&&S.screen==='battle')n=S.battle&&S.battle.boss?'boss':'battle';setMusic(n)}
function toggleMusic(){M.on=!M.on;try{localStorage.setItem('tc-music',M.on?'1':'0')}catch(e){}ac();if(M.gain&&AC){M.gain.gain.cancelScheduledValues(AC.currentTime);M.gain.gain.setValueAtTime(M.on?.5:0,AC.currentTime)}if(AC)M.next=AC.currentTime+.1}
G.music=M;G.playStep=playStep;G.TRACKS=TRACKS;

/* ================= DATA ================= */
const FACTIONS={
 castle:{n:'天兵',lord:'曹操',d:'青州兵、射声弓手与方士，受九天玄女护佑，靠护盾、鼓舞和辟邪稳住阵线。',trait:'寒甲枪兵和辎重营上场时获得辟邪。',
  start:['militia','militia','militia','militia','pike','pike','archer','archer'],
  builds:[{k:'c0',n:'青州兵营',cost:0},{k:'c1',n:'射声营',cost:0},{k:'c2',n:'剑客营',cost:250},{k:'c3',n:'祭酒堂',cost:300},{k:'c4',n:'天马厩',cost:360},{k:'c5',n:'虎豹骑营',cost:450,req:'c2'},{k:'c6',n:'玄女宫',cost:800,req:'c3'}]},
 necro:{n:'冥府',lord:'袁绍',d:'阴兵鬼卒与蛊毒，让敌人在中毒、诅咒和恐惧中慢慢倒下。',trait:'毒尸和冤魂阵亡时，在原地变成一具白骨兵。',
  start:['nskel','nskel','nskel','nskel','zombie','zombie','ghost','ghost'],
  builds:[{k:'n0',n:'乱葬岗',cost:0},{k:'n1',n:'招魂台',cost:0},{k:'n2',n:'血僵古宅',cost:300},{k:'n3',n:'蛊洞',cost:330},{k:'n4',n:'鬼将营',cost:450,req:'n2'},{k:'n5',n:'相柳泽',cost:800,req:'n3'}]},
 dragon:{n:'真龙',lord:'刘备',d:'汉室真龙血脉，号令四海神龙。兵种少而贵，全都会飞，越过敌方前排直扑后排和首领。',trait:'虬龙和应龙在场时，敌方单位上场陷入虚弱。',
  start:['whelp','whelp','whelp','whelp','jiaoren','jiaoren','firedrake','dragonroar'],
  builds:[{k:'d0',n:'虬龙潭',cost:0},{k:'d1',n:'赤龙岩',cost:0},{k:'d2',n:'冰蛟寒潭',cost:250},{k:'d3',n:'应龙台',cost:300},{k:'d4',n:'毒蛟泽',cost:420,req:'d2'},{k:'d5',n:'黄龙殿',cost:800,req:'d3'}]},
 dwarf:{n:'百工',lord:'孙坚',d:'江东的矿兵与能工巧匠，层层格挡，用破甲和寒冰撬开敌人的防线。',trait:'阵营兵种擅长护盾和锻造。',
  start:['dwarfw','dwarfw','dwarfw','dwarfw','axeman','axeman','xbow','xbow'],
  builds:[{k:'r0',n:'矿兵营',cost:0},{k:'r1',n:'元戎寒弩工坊',cost:0},{k:'r2',n:'锻造坊',cost:250},{k:'r3',n:'雷符坛',cost:300},{k:'r4',n:'玄甲营',cost:420,req:'r2'},{k:'r5',n:'偃师工坊',cost:800,req:'r3'}]},
 sylvan:{n:'精怪',lord:'公孙瓒',d:'山林猎户、草木精怪与灵兽。每个兵种都能在战斗中觉醒，变得更强。',trait:'精怪兵种上场时获得 1 层再生；满足各自条件后觉醒，攻击 +2、生命 +3，能力变强。',
  start:['elfarch','elfarch','elfarch','elfarch','dryad','dryad','fwolf','fwolf'],
  builds:[{k:'w0',n:'猎户村',cost:0},{k:'w1',n:'狼穴',cost:0},{k:'w2',n:'雨师坛',cost:250},{k:'w3',n:'麒麟林',cost:300},{k:'w4',n:'树妖谷',cost:420,req:'w2'},{k:'w5',n:'建木神坛',cost:800,req:'w3'}]},
 strong:{n:'凶兽',lord:'马腾',d:'西凉羌兵与上古凶兽，烧穿防线，越打越狂。',trait:'羌兵上场时获得 1 层狂怒。',
  start:['ngob','ngob','ngob','ngob','wolfr','wolfr','orcth','orcth'],
  builds:[{k:'s0',n:'羌兵营',cost:0},{k:'s1',n:'投石场',cost:0},{k:'s2',n:'山魈洞',cost:300},{k:'s3',n:'雷鹏巢',cost:400},{k:'s4',n:'夸父岭',cost:420,req:'s2'},{k:'s5',n:'饕餮窟',cost:800,req:'s3'}]},
};

// Each race has three heroes; one is chosen per chapter. A hero's skill does not come from the hand: it lays a status so that
// a hand without a combo can still finish one. Limits are set per hero (uses per battle and/or a cooldown), never uniformly,
// so it is an occasional fallback the player cannot lean on every turn.
const laneFoe=u=>{const B=S.battle;const l=B.p.indexOf(u)%5;return occ(B.e,l,0)||occ(B.e,l,1)||B.cmd};
const skHit=(T,n)=>{if(!T){log('没有可攻击的目标。');return 0}if(n<=0){log(`伤害为 0，${T.n} 未受伤。`);return 0}const d=hurt(T,n,{kind:'spell'});log(`${T.n} 受到 ${d} 点伤害${hdNote(d)}${T.hp<=0&&!T.isCmd?'，被击杀':''}。`);return d};
// Each skill has a small effect that always helps and a big payoff when the board is already set up for it.
const BUFFS=['shield','guard','str','regen','insp','rage','holy','splash'];
const dKinds=T=>T&&T.st?DEBUFFS.filter(k=>T.st[k]).length:0;
const dLayers=T=>T&&T.st?debuffCount(T):0;
const bKinds=T=>T&&T.st?BUFFS.filter(k=>T.st[k]).length:0;
const bLayers=T=>T&&T.st?BUFFS.reduce((a,k)=>a+(k==='insp'||ST[k].one?(T.st[k]?1:0):(T.st[k]||0)),0):0;
// Most skills pay off on two or three statuses: a hero narrows the routes a chapter leans on, but never to one.
// A few heroes (曹操 draws, 袁绍 gives energy) are general and fit any route.
const sN=(T,ks)=>ks.reduce((a,k)=>a+(T&&T.st&&T.st[k]?(ST[k].mode==='turns'||ST[k].mode==='flag'||k==='insp'||ST[k].one?1:T.st[k]):0),0);
const HEROES={
 castle:[{id:'caocao',n:'曹操',sk:{n:'唯才是举',tgt:'none',uses:2,cd:0,d:'抽 3 张牌，本回合粮草 +2',fx:()=>{drawCards(3);S.battle.en+=2}}},
  {id:'xiahoudun',n:'夏侯惇',sk:{n:'拔矢啖睛',tgt:'allyUnit',uses:0,cd:2,d:'一个友军获得 3 层护盾，然后对同一战线的敌人造成等于它护盾和格挡层数之和的伤害',fx:T=>{addSt(T,'shield',3);skHit(laneFoe(T),(sN(T,['shield','guard'])))}}},
  {id:'dianwei',n:'典韦',sk:{n:'古之恶来',tgt:'allyUnit',uses:3,cd:0,d:'一个友军获得 2 层格挡和辟邪；如果它带力量或狂怒，再对同一战线的敌人造成（力量 + 狂怒）×3 的伤害',fx:T=>{addSt(T,'guard',2);addSt(T,'holy',1);const n=sN(T,['str','rage']);if(n)skHit(laneFoe(T),(n*3))}}}],
 necro:[{id:'yuanshao',n:'袁绍',sk:{n:'四世三公',tgt:'none',uses:2,cd:0,d:'本回合获得 2 点粮草',fx:()=>{S.battle.en+=2}}},
  {id:'yanliang',n:'颜良',sk:{n:'河北名将',tgt:'enemy',uses:0,cd:3,d:'对一个敌人造成 5 点伤害；目标恐惧或虚弱时伤害 ×3',fx:T=>skHit(T,sN(T,['fear','weak'])?15:5)}},
  {id:'wenchou',n:'文丑',sk:{n:'延津之毒',tgt:'enemy',uses:0,cd:1,d:'一个敌人获得 3 层中毒；原本就中毒或燃烧的，改为下回合开始时让它的中毒和燃烧各自翻倍',fx:T=>{if(sN(T,['poison','burn'])){['poison','burn'].forEach(k=>dblNext(T,k,'延津之毒'))}else addSt(T,'poison',3,true)}}}],
 dragon:[{id:'liubei',n:'刘备',sk:{n:'仁德服众',tgt:'allyUnit',uses:3,cd:0,d:'一个友军获得鼓舞和 2 层再生；如果它原本就带鼓舞或再生，所有友军都获得鼓舞',fx:T=>{const had=sN(T,['insp','regen']);addSt(T,'insp',1);addSt(T,'regen',2);if(had)S.battle.p.forEach(u=>u&&addSt(u,'insp',1))}}},
  {id:'guanyu',n:'关羽',sk:{n:'青龙偃月',tgt:'enemy',uses:2,cd:0,d:'对一个敌人造成 6 点伤害并施加 1 层破甲；目标每有 1 层破甲或标记，伤害 +3',fx:T=>{skHit(T,6+(sN(T,['sunder','mark'])*3));if(T.hp>0)addSt(T,'sunder',1,true)}}},
  {id:'zhangfei',n:'张飞',sk:{n:'据水断桥',tgt:'none',uses:2,cd:0,d:'敌方前排单位全部获得 1 回合虚弱；原本就在燃烧或虚弱的改为恐惧',fx:()=>{S.battle.e.slice(0,5).forEach(u=>{if(!u)return;if(sN(u,['burn','weak']))addSt(u,'fear',1,true);else addSt(u,'weak',1,true)})}}}],
 dwarf:[{id:'sunjian',n:'孙坚',sk:{n:'江东猛虎',tgt:'allyUnit',uses:0,cd:1,d:'一个友军获得 3 层格挡；如果它原本就带格挡或护盾，再获得等于两者层数之和的力量',fx:T=>{const had=sN(T,['guard','shield']);addSt(T,'guard',3);if(had)addSt(T,'str',(sN(T,['guard','shield'])))}}},
  {id:'chengpu',n:'程普',sk:{n:'铁脊蛇矛',tgt:'enemy',uses:2,cd:0,d:'一个敌人获得 2 层冰冻；原本就冰冻或破甲的，再受到（冰冻 + 破甲）×4 的伤害',fx:T=>{const had=sN(T,['frozen','sunder']);addSt(T,'frozen',2,true);if(had)skHit(T,(sN(T,['frozen','sunder'])*4))}}},
  {id:'huanggai',n:'黄盖',sk:{n:'苦肉火攻',tgt:'ecell',uses:2,cd:0,d:'选一个敌方格子（可以是空格）：已经有地形就在那里放火，否则把它和相邻的敌方格子变成油',fx:(T,t)=>{if(typeof t!=='number')return;if(sfAny('e',t)){applyElem('e',t,'fire','黄盖');S.battle._zap=null}else{lay('e',t,'oil','黄盖');cellNb('e',t).filter(([sd])=>sd==='e').forEach(([sd,ix])=>lay(sd,ix,'oil','黄盖'))}}}}],
 sylvan:[{id:'gongsunzan',n:'公孙瓒',sk:{n:'白马义从',tgt:'none',uses:3,cd:0,d:'所有友军获得 1 层再生；原本就带再生或鼓舞的，对同一战线的敌人造成（再生 + 鼓舞）×3 的伤害',fx:()=>{S.battle.p.forEach(u=>{if(!u)return;const had=sN(u,['regen','insp']);addSt(u,'regen',1);if(had){const f=laneFoe(u);skHit(f,(sN(u,['regen','insp'])*3));if(u.ab==='fwolf'&&f&&f.hp<=0&&!f.isCmd)awaken(u,'击杀敌人')}})}}},
  {id:'zhaoyun',n:'赵云',sk:{n:'七进七出',tgt:'enemy',uses:0,cd:1,d:'一个敌人获得 2 层标记；原本就带标记或破甲的，改为受到（标记 + 破甲）×4 的伤害',fx:T=>{const n=sN(T,['mark','sunder']);if(n)skHit(T,(n*4));else addSt(T,'mark',2,true)}}},
  {id:'yangang',n:'严纲',sk:{n:'界桥毒箭',tgt:'enemy',uses:2,cd:0,d:'一个敌人获得 3 层中毒；原本就中毒或带诅咒的，立刻受到中毒与诅咒层数之和的伤害（无视坚韧）',fx:T=>{const had=sN(T,['poison','curse']);addSt(T,'poison',3,true);if(had){const d=hurt(T,(sN(T,['poison','curse'])),{kind:'dot'});log(`${T.n} 毒发，受到 ${d} 点伤害${hdNote(d)}。`)}}}}],
 strong:[{id:'mateng',n:'马腾',sk:{n:'西凉战鼓',tgt:'allyUnit',uses:0,cd:1,d:'一个友军获得 2 层狂怒；原本就带狂怒或力量的，再获得等于两者层数之和的狂怒',fx:T=>{const n=sN(T,['rage','str']);addSt(T,'rage',2+(n))}}},
  {id:'machao',n:'马超',sk:{n:'锦马破阵',tgt:'enemy',uses:3,cd:0,d:'一个敌人获得 2 层破甲；原本就带破甲或标记的，再受到 6 点伤害（破甲和标记照常加伤）',fx:T=>{const had=sN(T,['sunder','mark']);addSt(T,'sunder',2,true);if(had)skHit(T,6)}}},
  {id:'pangde',n:'庞德',sk:{n:'抬榇决战',tgt:'enemy',uses:2,cd:0,d:'一个敌人获得 3 层燃烧；原本就在燃烧或中毒的，改为引爆：受到（燃烧 + 中毒）×3 的伤害（无视坚韧），然后清除这两种状态',fx:T=>{const n=sN(T,['burn','poison']);if(n){delete T.st.burn;delete T.st.poison;const d=hurt(T,n*3,{pierce:true,kind:'spell'});log(`${T.n} 身上的毒火之计被引爆，受到 ${d} 点伤害${hdNote(d)}。`)}else addSt(T,'burn',3,true)}}}],
};
// In-game text names the chosen hero (e.g. 马超) instead of saying “你的英雄”.
const heroName=()=>{try{const h=S&&S.faction&&curHero();return h?h.n:''}catch(e){return ''}};
// Glyphs built from two or more emoji (🚫🧱 无视格挡, 💥⇅ …) are drawn squeezed together so they read as one symbol.
const EMO_SQ=/(?<=\p{Extended_Pictographic}\uFE0F?)(\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)/gu;
// Every mention of a stratagem by name gets its icon (its two status emoji) in front, unless the icon is already there.
let RXRE=null;const rxIcon=n=>{const r=typeof REACT!=='undefined'&&REACT.find(x=>x[2]===n);return r?(SYMG[r[0]]||'')+(SYMG[r[1]]||''):''};
function rxIconize(parts){if(typeof REACT==='undefined')return parts;if(!RXRE)RXRE=new RegExp('('+REACT.map(r=>r[2]).join('|')+')','g');let prev='';
 return parts.map((x,i)=>{if(i%2)return x;const out=x.replace(RXRE,(m,n,off)=>{const ic=rxIcon(n);const before=(prev+x.slice(0,off)).replace(/[\s「]+$/,'');return ic&&!before.endsWith(ic)?ic+m:m});prev=(prev+x).slice(-40);return out})}
function squashEmoji(h){if(typeof h!=='string')return h;return rxIconize(h.split(/(<[^>]*>)/)).map((x,i)=>i%2?x:x.replace(EMO_SQ,'<span class="sq">$1</span>')).join('')}
function heroize(t,ui){const n=heroName();if(!n||typeof t!=='string')return t;t=t.replace(/你的英雄/g,n);if(!ui)t=t.replace(/(^|[，。；：、（ ])英雄(?=受到|回复|恢复|升到|复活|反击|在城堡)/g,'$1'+n);return t}
const heroOf=(f,id)=>(HEROES[f]||[]).find(h=>h.id===id)||(HEROES[f]||[])[0];
const curHero=()=>S&&heroOf(S.faction,S.heroId);
const skLimit=k=>`${k.uses?`每场 ${k.uses} 次`:'不限次数'}${k.cd?`，用后要隔 ${k.cd} 回合才能再用`:'，每回合最多 1 次'}`;
const skCard=h=>{CARDS['sk:'+h.id]={n:h.sk.n,ch:'★',t:'spell',cost:0,tgt:h.sk.tgt,txt:'英雄技能：'+h.sk.d+'（'+skLimit(h.sk)+'）',skill:1};RARITY['sk:'+h.id]='L'};const skUncard=()=>{Object.keys(CARDS).forEach(k=>{if(k.startsWith('sk:')){delete CARDS[k];delete RARITY[k]}})};
const isSkill=c=>typeof c==='string'&&c.startsWith('sk:');
function skillReady(B){const h=curHero();if(!h||!B||!B.tactic||B.over)return false;const st=B.sk||(B.sk={used:0,cd:0,turn:-1});const k=h.sk;
 if(k.uses&&st.used>=k.uses)return false;if(st.cd>0)return false;if(st.turn===B.turn)return false;return true}
// The hero skill shows as a card that always stays at the front of the hand.
function skillFull(h){const k=h.sk;const sc=SKABIL[h.id];return (sc!==undefined?schemaZh(sc,{t:'spell'},true):esc(k.d))+`<br><span class="small">${skLimit(k)}。</span>`}
function skillCardHTML(B,full){const h=curHero();if(!h||!B.tactic)return '';const st=B.sk||{used:0,cd:0,turn:-1},k=h.sk;const ready=skillReady(B)&&!busy;
 const sel=B.selCard!==null&&isSkill(B.hand[B.selCard]);
 const why=k.uses&&st.used>=k.uses?'本场已用完':st.cd>0?`冷却中，${st.cd} 回合后可用`:st.turn===B.turn?'本回合已用':k.uses?`本场还剩 ${k.uses-st.used} 次`:'可以使用';
 const stat=k.uses&&st.used>=k.uses?'🚫':st.cd>0?`⏳<b>${st.cd}</b>`:st.turn===B.turn?'✔️':k.uses?`×<b>${k.uses-st.used}</b>`:'';
 return `<button class="card spell skillcard ${full?'tipcard':''} ${sel?'sel':''} ${ready||sel||full?'':'cant'}" ${full?'':'data-a="skillCard"'}><span class="cost">★</span><span class="nm"><i class="tico">⭐</i>${k.n}</span><span class="art">${ico('⭐')}</span><span class="abt sp">${skillFull(h)}</span><span class="price">${why}</span><span class="sym">${SKABIL[h.id]!==undefined?schemaSym(SKABIL[h.id]):''}${stat?`<span class="sr"><i class="st">${stat}</i></span>`:''}</span><span class="tagl"><b>武将技</b></span></button>`}
function skillLabel(B){const h=curHero();if(!h)return '';const st=B.sk||{used:0,cd:0,turn:-1},k=h.sk;
 const left=k.uses?`剩 ${k.uses-st.used} 次`:'';const why=k.uses&&st.used>=k.uses?'本场已用完':st.cd>0?`冷却中，${st.cd} 回合后可用`:st.turn===B.turn?'本回合已用':'';
 return `<button class="mini skillbtn" data-a="useSkill" ${skillReady(B)&&!busy?'':'disabled'} style="width:100%;margin-top:6px">★ ${h.n}·${k.n}${why?`（${why}）`:left?`（${left}）`:''}</button><span class="small mute">${k.d}。${skLimit(k)}。</span>`}
function dropSkillCards(B){if(!B)return;const had=B.hand.some(isSkill);if(had){if(B.selCard!==null&&isSkill(B.hand[B.selCard]))B.selCard=null;B.hand=B.hand.filter(c=>!isSkill(c))}skUncard()}
function useSkillOn(i,t){const B=S.battle;const cid=B.hand[i];const h=curHero();const k=h.sk;
 const T=t==='cmd'?B.cmd:(t===null||t===undefined)?null:(k.tgt==='enemy'?B.e[t]:k.tgt==='ecell'?null:B.p[t]);
 B.hand.splice(i,1);B.selCard=null;skUncard();sfx('spell');say(k.n);const ally=['allyUnit','ally','allyAny'].includes(k.tgt)||(T&&B.p.includes(T));log(`武将技「${k.n}」：${h.n}${T&&T.n?`${ally?'为':'对'} ${T.n} 出手`:'出手'}，${k.d}。`);k.fx(T,t);
 const st=B.sk;st.used++;st.turn=B.turn;st.cd=k.cd?k.cd+1:0;
 castFxSkill(h,k);cleanup();render()}
function castFxSkill(h,k){try{castBanner(S.battle,'★',`${h.n}发动「${k.n}」`)}catch(e){}}

const MAGE=[];
const RAR={C:'普通',R:'稀有',E:'史诗',L:'传说'};
// Ally cards in a battle's piles carry the prefix 'ally:' so the player can tell them from their own copies; they resolve to the same card.
const ALLY='ally:',isAlly=c=>typeof c==='string'&&c.startsWith(ALLY),plainId=c=>isAlly(c)?c.slice(ALLY.length):c;
const RARITY=new Proxy({},{get(t,k){if(isAlly(k))k=plainId(k);return typeof k==='string'&&k.endsWith('+')?t[k.slice(0,-1)]:t[k]}});
const UPC={};
function mkUp(b,d){const u=Object.assign({},d,{up:1,base:b,n:d.n+'+'});if(d.simple){u.simple=0;u.rx=[...d.rx0];u.give=[...d.give0];u.pay=[...d.pay0];u.ef=d.ef0;if(d.el0)u.el=d.el0;const g=typeof UPG!=='undefined'&&UPG[b];u.atk=(d.atk||0)+((g&&g.atk)||0);u.hp=(d.hp||0)+((g&&g.hp)||0);if(d.t==='unit')u.maxHp=u.hp;return u}const g=typeof UPG!=='undefined'&&UPG[b];if(g){u.atk=(d.atk||0)+(g.atk||0);u.hp=(d.hp||0)+(g.hp||0);if(d.t==='unit')u.maxHp=u.hp;u.rx=[...(d.rx||[]),...(g.rx||[])];return u}
 // Legacy rule, kept only for upgraded neutral cards in old saves; new upgrades come from UPG.
 if(d.t==='unit'){u.hp=d.hp+(d.wide?3:2)}else if(d.cost>2)u.cost=d.cost-1;else u.txt=abilZh(b,true,false);return u}
const CARDS=new Proxy({},{get(t,k){if(isAlly(k))return CARDS[plainId(k)];if(typeof k==='string'&&k.endsWith('+')){const b=k.slice(0,-1);if(t[b])return UPC[k]||(UPC[k]=mkUp(b,t[b]));return undefined}return t[k]}});
const baseOf=c=>{c=plainId(c);return c&&c.endsWith('+')?c.slice(0,-1):c};
// tags: status keywords a card produces (neutral) or pays off (core); shown on the card
function defC(k,r,o){o.cost=(o.cost||0)+(o.t==='spell'&&o.cost>=1?0:1);if(o.t==='unit')o.hp*=2;CARDS[k]=o;RARITY[k]=r} // every card costs one more than its listed base: two or three plays a turn
// ---------- faction cores (town recruits) ----------
defC('militia','C',{n:'青州兵',ch:'兵',t:'unit',f:'castle',cost:0,atk:3,hp:1,price:30,b:'c0',st:3,ef:'上场时，场上每有一个带鼓舞的友军，获得 1 层力量',pay:['insp']});
defC('pike','C',{n:'寒甲枪兵',ch:'枪',t:'unit',f:'castle',cost:2,atk:2,hp:6,armor:1,price:60,b:'c0',st:2,ef:'反击伤害 + 自身护盾层数；带护盾反击时冰冻攻击者',pay:['shield'],give:['frozen']});
defC('archer','C',{n:'射声弓手',ch:'弓',t:'unit',f:'castle',cost:2,atk:2,hp:2,ranged:1,price:55,b:'c1',st:2,ef:'攻击施加标记',pay:['mark'],give:['mark']});
defC('sword','R',{n:'寒锋剑客',ch:'剑',t:'unit',f:'castle',cost:3,atk:4,hp:6,armor:1,price:110,b:'c2',st:2,ef:'攻击冰冻的目标伤害翻倍；攻击 + 自身格挡层数',pay:['frozen','guard']});
defC('monk','R',{n:'五斗米祭酒',ch:'僧',t:'unit',f:'castle',cost:3,atk:2,hp:4,ranged:1,price:110,b:'c3',st:2,ef:'回合开始：同排相邻的友军获得 1 层护盾；带辟邪的友军获得 2 层再生和 1 层护盾',give:['shield','regen'],pay:['holy','regen']});
defC('judge','E',{n:'天罚',ch:'判',t:'spell',f:'castle',cost:2,tgt:'enemy',price:180,b:'c3',txt:'造成 8 点伤害；你场上友军身上的护盾、格挡、力量每有 1 层，鼓舞每有 1 个，再 +1（无视格挡；目标的破甲、标记另外加伤）。代价：之后所有友军的护盾、格挡、力量减半（向下取整），鼓舞消失',pay:['shield','guard','str','insp']});
defC('griffin','R',{n:'天马',ch:'鹫',t:'unit',f:'castle',cost:3,atk:3,hp:5,flying:1,price:130,b:'c4',st:2,ef:'带鼓舞时攻击两次；攻击站在水上的目标时带电',pay:['insp','water']});
defC('knight','E',{n:'虎豹骑',ch:'骑',t:'unit',f:'castle',cost:5,atk:5,hp:8,charge:1,price:240,b:'c5',st:1,ef:'目标身上每有一种减益，伤害 +2',pay:['debuff']});
defC('angel','E',{n:'九天玄女',ch:'圣',t:'unit',f:'castle',cost:7,atk:5,hp:12,flying:1,wide:1,price:520,b:'c6',st:1,ef:'上场：所有友军回满生命并获得辟邪；下回合开始时，它们的护盾层数翻倍',pay:['shield','holy']});
defC('nskel','C',{n:'白骨兵',ch:'骷',t:'unit',f:'necro',cost:0,atk:3,hp:1,price:30,b:'n0',st:3,ef:'攻击带诅咒的目标时，诅咒 +1 层',pay:['curse']});
defC('zombie','C',{n:'毒尸',ch:'尸',t:'unit',f:'necro',cost:3,atk:2,hp:7,price:55,b:'n0',st:2,ef:'攻击施加 1 层中毒；目标已中毒时改为 +2 层。攻击让目标所在格变成毒沼',give:['poison'],pay:['burn','poison'],lay:'swamp'});
defC('ghost','C',{n:'冤魂',ch:'灵',t:'unit',f:'necro',cost:1,atk:2,hp:3,flying:1,price:60,b:'n1',st:2,ef:'在场时，恐惧与诅咒在同一目标相遇会引发惊魂（诅咒层数×2 伤害）',pay:['fear','curse']});
defC('vamp','R',{n:'血僵',ch:'血',t:'unit',f:'necro',cost:3,atk:3,hp:6,drain:1,price:120,b:'n2',st:2,ef:'目标每有一种减益，伤害 +1；攻击中毒的目标后，自身获得 2 层再生',pay:['debuff','poison'],give:['regen']});
defC('nlich','R',{n:'蛊师',ch:'巫',t:'unit',f:'necro',cost:3,atk:3,hp:4,ranged:1,price:120,b:'n3',st:2,ef:'攻击使目标的中毒扩散到两侧敌人；在场时，中毒的敌人身上燃烧不会减弱（毒焰）',pay:['poison','burn']});
defC('harvest','R',{n:'勾魂',ch:'割',t:'spell',f:'necro',cost:3,tgt:'enemy',price:140,b:'n3',txt:'造成目标中毒与诅咒层数之和 ×2 的伤害（无视格挡），不清除',pay:['poison','curse']});
defC('dknight','E',{n:'鬼将',ch:'死',t:'unit',f:'necro',cost:5,atk:5,hp:8,charge:1,price:250,b:'n4',st:1,ef:'攻击虚弱或恐惧的目标伤害 +4',pay:['weak','fear']});
defC('bdragon','E',{n:'相柳',ch:'骨',t:'unit',f:'necro',cost:6,atk:5,hp:13,flying:1,wide:1,price:520,b:'n5',st:1,ef:'上场：下回合开始时，所有敌人和首领身上的诅咒与中毒层数翻倍',pay:['curse','poison']});
defC('ngob','C',{n:'羌兵',ch:'哥',t:'unit',f:'strong',cost:0,atk:2,hp:1,charge:1,price:30,b:'s0',st:3,ef:'攻击燃烧的目标时，燃烧 +1 层。攻击让目标所在格变成油',pay:['burn'],lay:'oil'});
defC('wolfr','C',{n:'狼骑兵',ch:'狼',t:'unit',f:'strong',cost:3,atk:3,hp:4,charge:1,price:65,b:'s0',st:2,ef:'攻击带标记、破甲或中毒的目标伤害 +2',pay:['mark','sunder','poison']});
defC('orcth','C',{n:'碎石蛮兵',ch:'投',t:'unit',f:'strong',cost:2,atk:3,hp:2,ranged:1,price:60,b:'s1',st:2,ef:'攻击施加 1 层破甲',give:['sunder'],pay:['sunder']});
defC('nogre','R',{n:'山魈',ch:'食',t:'unit',f:'strong',cost:3,atk:5,hp:7,price:120,b:'s2',st:2,ef:'会狂怒；上场使同排相邻友军获得 2 层狂怒',give:['rage'],pay:['guard','rage']});
defC('roc','R',{n:'雷鹏',ch:'雷',t:'unit',f:'strong',cost:3,atk:3,hp:6,flying:1,price:140,b:'s3',st:2,ef:'在场时，冰与火在同一目标相遇会引发蒸汽爆裂（5 + 燃烧层数伤害）。攻击带电元素：沿相连的水传遍整片',pay:['frozen','burn'],el:'elec'});
defC('cyclops','E',{n:'夸父',ch:'眼',t:'unit',f:'strong',cost:5,atk:5,hp:5,ranged:1,price:250,b:'s4',st:1,ef:'攻击伤害再 + 目标破甲层数（破甲对它生效两次）；攻击施加恐惧',pay:['sunder'],give:['fear']});
defC('detonate','E',{n:'引爆',ch:'爆',t:'spell',f:'strong',cost:3,tgt:'enemy',price:200,b:'s4',txt:'目标受到其身上减益总层数×4 的伤害（无视格挡），然后清除这些减益',pay:['debuff']});
defC('behemoth','E',{n:'饕餮',ch:'蒙',t:'unit',f:'strong',cost:6,atk:6,hp:13,armor:1,wide:1,price:520,b:'s5',st:1,ef:'会狂怒；攻击无视格挡；攻击燃烧的目标时引爆燃烧（层数×3 伤害）',pay:['burn','rage']});
// faction legends (elite drops)
defC('paladin','L',{n:'虎卫军',ch:'骑',t:'unit',f:'castle',cost:5,atk:4,hp:9,armor:1,ef:'上场获得 3 层护盾；护盾每吸收一次伤害，对攻击者造成等量伤害；在场时，友军阵亡时，它身上每种增益的一半（向上取整）传给同排相邻的友军',legend:1,pay:['shield']});
defC('warbanner','L',{n:'不落战旗',ch:'旗',t:'spell',f:'castle',cost:2,tgt:'none',txt:'带鼓舞的友军获得 3 层力量，其余友军获得鼓舞',legend:1,pay:['insp'],give:['str','insp']});
defC('plaguelord','L',{n:'瘟神',ch:'疫',t:'unit',f:'necro',cost:5,atk:3,hp:6,ranged:1,ef:'回合开始：每有一个中毒的敌方单位，敌方首领受到 3 点伤害（无视格挡）；在场时，敌方单位阵亡时，它身上每种减益的一半（向上取整）传给同排相邻的敌人',legend:1,pay:['poison']});
defC('dreadking','L',{n:'百鬼夜行',ch:'王',t:'spell',f:'necro',cost:4,tgt:'none',txt:'所有敌人和首领获得恐惧和 2 层诅咒',legend:1,give:['fear','curse']});
defC('magma','L',{n:'祸斗',ch:'熔',t:'unit',f:'strong',cost:7,atk:5,hp:13,wide:1,ef:'攻击施加 3 层燃烧；它在场时，敌人身上的燃烧不会减弱',legend:1,pay:['burn']});
defC('hunterk','L',{n:'射雕手',ch:'猎',t:'unit',f:'strong',cost:5,atk:4,hp:5,ranged:1,ef:'攻击带标记的目标后，再对敌方首领造成等于攻击力 + 首领破甲层数的伤害',legend:1,pay:['mark','sunder']});
// ---------- dragon ----------
defC('whelp','C',{n:'虬龙',ch:'幼',t:'unit',f:'dragon',cost:3,atk:2,hp:6,flying:1,price:70,b:'d0',st:2,ef:'带鼓舞攻击时，攻击后获得 2 层力量',pay:['insp']});
defC('firedrake','C',{n:'赤龙',ch:'火',t:'unit',f:'dragon',cost:3,atk:3,hp:7,flying:1,price:110,b:'d1',st:1,ef:'攻击施加 1 层燃烧；目标已在燃烧时再 +1 层。攻击带火元素：点燃油和毒沼、融化冰面（不会施加燃烧）',give:['burn'],pay:['burn','poison'],el:'fire'});
defC('frostw','R',{n:'冰蛟',ch:'霜',t:'unit',f:'dragon',cost:5,atk:4,hp:9,flying:1,price:180,b:'d2',st:1,ef:'攻击冰冻的目标伤害 +4，并施加 2 层破甲。攻击带冰元素：把水冻成冰面、把火海浇成水（不会施加冰冻）',pay:['frozen'],el:'ice',give:['sunder']});
defC('bronzed','R',{n:'应龙',ch:'铜',t:'unit',f:'dragon',cost:5,atk:4,hp:10,armor:1,flying:1,price:180,b:'d3',st:1,ef:'带护盾时，攻击还会波及目标同排两侧的敌人（一半伤害）',pay:['shield']});
defC('breath','R',{n:'龙炎',ch:'息',t:'spell',f:'dragon',cost:2,tgt:'enemy',price:140,b:'d3',txt:'对目标和它同一战线的另一个敌人各造成 4 点伤害并施加 1 层燃烧；目标原有的燃烧每层再 +1 伤害',pay:['burn']});
defC('greendr','E',{n:'毒蛟',ch:'绿',t:'unit',f:'dragon',cost:7,atk:5,hp:13,flying:1,price:260,b:'d4',st:1,ef:'攻击施加 2 层中毒，下回合开始时目标的中毒翻倍。攻击让目标所在格变成毒沼',pay:['poison'],give:['poison'],lay:'swamp'});
defC('golddr','E',{n:'黄龙',ch:'金',t:'unit',f:'dragon',cost:7,atk:7,hp:18,flying:1,wide:1,price:560,b:'d5',st:1,ef:'上场：所有友军获得 2 层力量，所有敌人恐惧；它带力量时攻击无视格挡',pay:['str'],give:['str','fear']});
defC('ancientred','L',{n:'烛龙',ch:'红',t:'unit',f:'dragon',cost:7,atk:7,hp:18,flying:1,wide:1,ef:'攻击后，目标身上每有 1 层燃烧，敌方首领受到 2 点伤害（无视格挡）',legend:1,pay:['burn']});
// Dragon spells for the early game: the brood fields few, expensive dragons and holds the line with magic until they arrive.
defC('wingbuffet','C',{n:'神龙摆尾',ch:'扇',t:'spell',f:'dragon',cost:0,tgt:'enemy',price:50,b:'d0',st:3,txt:'把一个敌方前排单位扇回同一战线的后排，它要再花一回合才能走上前排（后排有人时改为让它获得 2 回合虚弱）'});
defC('dragonroar','C',{n:'龙吟',ch:'吼',t:'spell',f:'dragon',cost:2,tgt:'none',price:60,b:'d1',st:3,txt:'所有敌方单位获得 2 回合虚弱（攻击 -2）',give:['weak']});
defC('dragonrage','L',{n:'龙战于野',ch:'怒',t:'spell',f:'dragon',cost:3,tgt:'none',txt:'所有友军获得 2 层力量；带鼓舞的友军再获得 2 层护盾',legend:1,pay:['insp']});
// ---------- dwarf ----------
defC('dwarfw','C',{n:'矿兵',ch:'矮',t:'unit',f:'dwarf',cost:0,atk:2,hp:2,price:30,b:'r0',st:3,ef:'上场获得 1 层格挡；场上有其他带格挡的友军时再获得 2 层',give:['guard'],pay:['guard','rage']});
defC('axeman','C',{n:'斧手',ch:'斧',t:'unit',f:'dwarf',cost:2,atk:3,hp:5,price:60,b:'r0',st:2,ef:'攻击带破甲的目标后，自身获得 1 层格挡',pay:['sunder']});
defC('xbow','C',{n:'元戎寒弩',ch:'弩',t:'unit',f:'dwarf',cost:2,atk:2,hp:3,ranged:1,price:60,b:'r1',st:2,ef:'攻击冰冻的目标伤害 +3。攻击带冰元素：把水冻成冰面、把火海浇成水（不会施加冰冻）',pay:['frozen'],el:'ice'});
defC('smith','R',{n:'盾匠',ch:'匠',t:'unit',f:'dwarf',cost:3,atk:2,hp:7,price:120,b:'r2',st:2,ef:'回合开始：每个带格挡或再生的友军获得 1 层护盾',give:['shield'],pay:['guard','regen']});
defC('runep','R',{n:'雷符师',ch:'符',t:'unit',f:'dwarf',cost:3,atk:2,hp:4,ranged:1,price:120,b:'r3',st:2,ef:'回合开始：每个带破甲的敌人（含首领）破甲 +1。攻击带电元素：沿相连的水传遍整片',pay:['sunder'],el:'elec'});
defC('forge','R',{n:'淬刃',ch:'锻',t:'spell',f:'dwarf',cost:1,tgt:'allyUnit',price:140,b:'r3',txt:'一个友军获得等于其格挡层数的力量，然后获得 1 层格挡；本场战斗它的攻击带火元素（点燃油和毒沼、融化冰面）',pay:['guard'],give:['str','burn']});
defC('irong','E',{n:'玄甲卫',ch:'炉',t:'unit',f:'dwarf',cost:5,atk:3,hp:10,armor:2,price:250,b:'r4',st:1,ef:'反击伤害 + 自身格挡与护盾层数',pay:['guard','shield']});
defC('rgolem','E',{n:'偃师傀儡',ch:'像',t:'unit',f:'dwarf',cost:6,atk:5,hp:15,armor:1,wide:1,price:540,b:'r5',st:1,ef:'上场：所有友军获得 2 层格挡；攻击伤害 + 自身格挡层数',pay:['guard']});
defC('mking','L',{n:'冰夷',ch:'山',t:'unit',f:'dwarf',cost:5,atk:4,hp:10,ef:'攻击冰冻的目标伤害翻倍，并让它再次冰冻。攻击带冰元素：把水冻成冰面、把火海浇成水（不会施加冰冻）',legend:1,pay:['frozen'],el:'ice'});
defC('runestorm','L',{n:'千机阵',ch:'暴',t:'spell',f:'dwarf',cost:2,tgt:'none',txt:'所有敌人和首领获得破甲，层数等于你场上友军格挡总层数的一半',legend:1,pay:['guard']});
// ---------- sylvan ----------
defC('elfarch','C',{n:'猎户',ch:'精',t:'unit',f:'sylvan',cost:0,atk:2,hp:1,ranged:1,price:30,b:'w0',st:3,ef:'攻击带标记的目标伤害 +2。觉醒（射中带标记的目标）：攻击都会施加标记',give:['mark'],pay:['mark']});
defC('dryad','C',{n:'藤妖',ch:'藤',t:'unit',f:'sylvan',cost:2,atk:1,hp:5,price:55,b:'w0',st:2,ef:'回合开始：同排相邻友军获得 1 层再生。攻击 + 自身再生层数。觉醒（自身再生达到 4 层）：改为给 2 层。攻击让目标所在格变成水',give:['regen'],pay:['regen','shield'],lay:'water'});
defC('fwolf','C',{n:'林狼',ch:'狼',t:'unit',f:'sylvan',cost:3,atk:3,hp:3,charge:1,price:60,b:'w1',st:2,ef:'攻击中毒的目标伤害 +2。觉醒（击杀一个敌人）：攻击施加 1 层中毒',pay:['poison'],give:['poison']});
defC('druid','R',{n:'雨师',ch:'德',t:'unit',f:'sylvan',cost:3,atk:2,hp:4,ranged:1,price:120,b:'w2',st:2,ef:'回合开始：同排相邻、带再生的友军获得 1 层力量（已有 2 层力量的不再增加）；站在水上的友军再获得 1 层再生。觉醒（另有 4 个带再生的友军）：力量上限改为 3 层。攻击让目标所在格变成水',pay:['regen','water'],lay:'water'});
defC('unicorn','R',{n:'麒麟',ch:'角',t:'unit',f:'sylvan',cost:3,atk:3,hp:7,charge:1,price:130,b:'w3',st:2,ef:'攻击带标记的目标后，所有友军获得 1 层再生。觉醒（带鼓舞时攻击）：同时给 1 层护盾',pay:['mark','insp']});
defC('thorns','R',{n:'荆棘缠绕',ch:'荆',t:'spell',f:'sylvan',cost:2,tgt:'enemy',price:140,b:'w3',txt:'目标获得 1 层中毒并被标记；下回合开始时它的中毒翻倍',pay:['poison']});
defC('treant','E',{n:'树妖',ch:'树',t:'unit',f:'sylvan',cost:5,atk:4,hp:12,price:250,b:'w4',st:1,ef:'回合开始：若带再生，获得 1 层格挡。觉醒（格挡达到 4 层）：反击伤害 + 格挡层数',pay:['regen','guard'],give:['guard']});
defC('ancientt','E',{n:'建木',ch:'古',t:'unit',f:'sylvan',cost:6,atk:5,hp:16,wide:1,price:540,b:'w5',st:1,ef:'攻击伤害 + 所有友军再生层数之和。觉醒（生命降到一半以下）：上限改为 +16',pay:['regen']});
defC('fqueen','L',{n:'山鬼吟',ch:'后',t:'spell',f:'sylvan',cost:2,tgt:'none',txt:'所有友军获得 2 层再生和鼓舞',legend:1,pay:['regen']});
defC('elfking','L',{n:'后羿',ch:'王',t:'unit',f:'sylvan',cost:5,atk:4,hp:5,ranged:1,ef:'攻击带标记的目标时，标记不会被消耗。射中带标记的目标后觉醒：攻击 +2、生命 +3',legend:1,pay:['mark']});
// ---------- neutral cards (drafts, chests, starting fillers) ----------
defC('warhound','C',{n:'猎犬',ch:'犬',t:'unit',cost:0,atk:2,hp:1,charge:1,ef:'攻击施加标记',give:['mark']});
defC('merc','C',{n:'破甲死士',ch:'佣',t:'unit',cost:0,atk:3,hp:1,ef:'攻击施加 1 层破甲',give:['sunder']});
defC('viper','C',{n:'毒蛇',ch:'蛇',t:'unit',cost:0,atk:1,hp:1,ef:'攻击施加 3 层中毒',give:['poison']});
defC('drummer','C',{n:'鼓手',ch:'鼓',t:'unit',cost:0,atk:1,hp:1,ef:'上场：同排相邻友军获得鼓舞',give:['insp']});
defC('acolyte','C',{n:'道童',ch:'侍',t:'unit',cost:0,atk:1,hp:1,ranged:1,ef:'上场：英雄回复 2 点，一个随机友军获得辟邪',give:['holy']});
defC('shieldb','C',{n:'盾卫',ch:'盾',t:'unit',cost:1,atk:1,hp:6,armor:1,ef:'上场：同排相邻友军获得 1 层护盾',give:['shield']});
defC('sprite','C',{n:'冰魄',ch:'精',t:'unit',cost:1,atk:1,hp:3,flying:1,ef:'攻击施加冰冻',give:['frozen']});
defC('brazier','C',{n:'火盆手',ch:'盆',t:'unit',cost:1,atk:2,hp:2,ranged:1,ef:'攻击施加 1 层燃烧；在场时，敌人身上的燃烧不会减弱',give:['burn']});
defC('hexer','C',{n:'咒师',ch:'咒',t:'unit',cost:1,atk:2,hp:2,ranged:1,ef:'攻击施加 1 层诅咒',give:['curse']});
defC('assassin','R',{n:'刺客',ch:'刺',t:'unit',cost:2,atk:3,hp:2,charge:1,ef:'攻击施加恐惧和 1 层诅咒',give:['fear','curse']});
defC('alchem','R',{n:'炼丹方士',ch:'炼',t:'unit',cost:3,atk:2,hp:3,ranged:1,ef:'攻击施加 1 层中毒和 1 层燃烧；在场时，中毒的敌人身上燃烧不会减弱（毒焰）',give:['poison','burn']});
defC('fgiant','R',{n:'冰甲力士',ch:'霜',t:'unit',cost:3,atk:3,hp:7,ef:'上场获得 2 层格挡；攻击施加冰冻',give:['frozen','guard']});
defC('chaplain','R',{n:'随军方士',ch:'牧',t:'unit',cost:3,atk:2,hp:4,ranged:1,ef:'回合开始：同排相邻友军获得 1 层护盾，生命最低的友军获得辟邪',give:['shield','holy']});
defC('berserk','R',{n:'狂刀客',ch:'狂',t:'unit',cost:3,atk:4,hp:5,ef:'会狂怒；攻击施加 1 层破甲',give:['rage','sunder']});
defC('witch','R',{n:'巫医',ch:'医',t:'unit',cost:2,atk:2,hp:3,ranged:1,ef:'攻击施加虚弱和 1 层中毒；在场时，你施加的叠层减益每次额外 +1 层',give:['weak','poison']});
defC('scout','R',{n:'斥候',ch:'游',t:'unit',cost:3,atk:3,hp:3,ranged:1,ef:'攻击施加标记和 1 层破甲',give:['mark','sunder']});
defC('elemental','E',{n:'奇门术士',ch:'元',t:'unit',cost:5,atk:4,hp:6,ef:'上场：一个随机敌人被冰冻并获得 2 层燃烧；回合开始：所有敌人和首领轮流获得 1 层燃烧、中毒或破甲（场上有多张也只生效一次）',give:['frozen','burn']});
defC('warlord','E',{n:'督军',ch:'领',t:'unit',cost:5,atk:4,hp:7,ef:'上场：所有友军获得鼓舞和 1 层格挡',give:['insp','guard']});
defC('nightm','E',{n:'梦魇',ch:'魇',t:'unit',cost:5,atk:4,hp:6,flying:1,ef:'攻击施加恐惧、虚弱和 1 层诅咒；在场时，恐惧与诅咒在同一目标相遇会引发惊魂（诅咒层数×2 伤害）',give:['fear','weak','curse']});
defC('chaosd','L',{n:'混沌',ch:'混',t:'unit',cost:5,atk:5,hp:11,flying:1,wide:1,ef:'回合开始：所有敌人和首领轮流获得 1 层燃烧、中毒或破甲（按这个顺序每回合换一种，不受法印等加成，场上有多条也只生效一次）',give:['burn','poison','sunder'],legend:1});
defC('archmage','L',{n:'仙师',ch:'贤',t:'unit',cost:3,atk:2,hp:5,ranged:1,ef:'在场时，你施加的叠层减益每次额外 +1 层；攻击施加标记',give:['mark'],legend:1});
defC('regroup','C',{n:'重整',ch:'整',t:'spell',cost:-1,tgt:'none',txt:'把其余手牌洗回牌库，然后抽同样数量的牌',give:[]});
defC('ambush','C',{n:'伏兵计',ch:'伏',t:'spell',cost:-1,tgt:'none',txt:'本回合结束时，手牌中费用最高的 2 张保留到下回合',give:[]});
defC('redeploy','C',{n:'调度',ch:'调',t:'spell',cost:-1,tgt:'allyUnit',txt:'目标友军与同一战线另一排互换位置（另一排可以是空的），然后在新位置再触发一次它的上场效果（九天玄女除外）'});
defC('arrow','C',{n:'符箭',ch:'箭',t:'spell',cost:2,tgt:'enemy',txt:'造成 7 点伤害并施加标记',give:['mark']});
defC('heal','C',{n:'回春术',ch:'愈',t:'spell',cost:2,tgt:'ally',txt:'英雄回复 6 点；或友军回复 12 点并获得 3 层再生（中毒时无法治疗）',give:['regen']});
defC('herbal','C',{n:'采药郎中',ch:'药',t:'unit',cost:1,atk:1,hp:3,ranged:1,ef:'回合开始：生命最低的友军获得 2 层再生',give:['regen']});
defC('pestsp','R',{n:'疫鬼',ch:'疫',t:'unit',cost:2,atk:1,hp:4,ranged:1,ef:'在场时，敌方单位阵亡时，它身上每种减益的一半（向上取整）传给同排相邻的敌人',pay:['debuff']});
defC('herosoul','R',{n:'英灵',ch:'英',t:'unit',cost:2,atk:1,hp:4,ef:'在场时，友军阵亡时，它身上每种增益的一半（向上取整）传给同排相邻的友军',give:[],pay:['buff']});
// Logistics units (v5.41, his words: 以后勤RP的角度设计一些新牌，包括阵营牌和中立牌，来提供粮草): cheap bodies that feed 粮草
// and each hooks into a status, so they work with many cards rather than only adding grain.
defC('yunliang','C',{n:'运粮队',ch:'粮',t:'unit',cost:1,atk:1,hp:3,ef:'回合开始：同排相邻的友军获得 1 层再生',give:['regen'],pay:['regen']});
defC('tuntian','C',{n:'屯田兵',ch:'屯',t:'unit',cost:2,atk:2,hp:4,ef:'回合开始：自身获得 1 层格挡；攻击 + 自身格挡层数',give:['guard'],pay:['guard']});
defC('junxu','R',{n:'军需官',ch:'需',t:'unit',cost:3,atk:2,hp:5,ranged:1,ef:'回合开始：带鼓舞的友军获得 1 层力量',give:['str'],pay:['insp']});
defC('zizhong','C',{n:'辎重营',ch:'辎',t:'unit',f:'castle',cost:2,atk:1,hp:5,price:60,b:'c1',st:2,ef:'回合开始：同排相邻的友军获得 1 层格挡',give:['guard'],pay:['guard']});
defC('yinliang','C',{n:'阴兵粮队',ch:'阴',t:'unit',f:'necro',cost:2,atk:2,hp:4,price:60,b:'n1',st:2,ef:'攻击施加 1 层诅咒',give:['curse'],pay:['curse']});
defC('jiaoren','C',{n:'鲛人',ch:'鲛',t:'unit',f:'dragon',cost:2,atk:2,hp:4,price:60,b:'d1',st:2,ef:'攻击施加 1 层冰冻',give:['frozen'],pay:['frozen']});
defC('minfu','C',{n:'输粮民夫',ch:'夫',t:'unit',f:'dwarf',cost:2,atk:1,hp:5,price:60,b:'r1',st:2,ef:'回合开始：同排相邻的友军获得 1 层护盾',give:['shield'],pay:['shield']});
defC('caiji','C',{n:'采药人',ch:'采',t:'unit',f:'sylvan',cost:2,atk:2,hp:4,price:60,b:'w1',st:2,ef:'攻击带标记的目标后，自身获得 2 层再生',give:['regen'],pay:['mark']});
defC('mumin','C',{n:'牧民',ch:'牧',t:'unit',f:'strong',cost:2,atk:2,hp:4,price:60,b:'s1',st:2,ef:'上场使同排相邻友军获得 1 层狂怒',give:['rage'],pay:['rage']});
// Faction spells for each level of the 符箓馆 (v5.41): every faction now has spells at more than one level.
defC('rally2','C',{n:'号令',ch:'令',t:'spell',f:'castle',cost:1,tgt:'none',price:60,b:'c0',txt:'所有带护盾的友军获得鼓舞',pay:['shield'],give:['insp']});
defC('goldarr','R',{n:'金甲阵',ch:'甲',t:'spell',f:'castle',cost:2,tgt:'none',price:180,b:'c5',txt:'所有带护盾的友军获得 2 层格挡',pay:['shield'],give:['guard']});
defC('soulbite','C',{n:'噬魂',ch:'噬',t:'spell',f:'necro',cost:2,tgt:'enemy',price:70,b:'n0',txt:'目标身上每有 1 层诅咒，受到 3 点伤害（无视格挡）',pay:['curse']});
defC('corpsetide','R',{n:'尸潮',ch:'潮',t:'spell',f:'necro',cost:3,tgt:'none',price:180,b:'n4',txt:'所有敌人中毒 +1；带诅咒的敌人再 +1',pay:['curse'],give:['poison']});
defC('howl2','C',{n:'狼嚎',ch:'嚎',t:'spell',f:'strong',cost:1,tgt:'allyUnit',price:60,b:'s0',txt:'一个友军获得 2 层狂怒；它身上每有 1 层力量，再获得 1 层狂怒',pay:['str'],give:['rage']});
defC('crush','R',{n:'碎甲',ch:'碎',t:'spell',f:'strong',cost:2,tgt:'enemy',price:140,b:'s2',txt:'目标破甲 +2，然后身上每有 1 层破甲受到 2 点伤害',pay:['sunder'],give:['sunder']});
defC('fortify2','C',{n:'筑垒',ch:'垒',t:'spell',f:'dwarf',cost:1,tgt:'none',price:60,b:'r0',txt:'所有带格挡的友军获得 2 层护盾',pay:['guard'],give:['shield']});
defC('coldiron','R',{n:'寒铁符',ch:'铁',t:'spell',f:'dwarf',cost:2,tgt:'none',price:180,b:'r4',txt:'所有冰冻的敌人（含首领）破甲 +2',pay:['frozen'],give:['sunder']});
defC('springrain','C',{n:'春雨',ch:'雨',t:'spell',f:'sylvan',cost:1,tgt:'none',price:60,b:'w0',txt:'所有带标记的敌人（含首领）中毒 +2',pay:['mark'],give:['poison']});
defC('renew','R',{n:'万木回春',ch:'春',t:'spell',f:'sylvan',cost:2,tgt:'none',price:180,b:'w4',txt:'所有带再生的友军获得 1 层力量',pay:['regen'],give:['str']});
defC('firekid','C',{n:'火童',ch:'童',t:'unit',cost:1,atk:1,hp:4,bossOnly:1,allyOnly:1});
defC('haste','C',{n:'急行军',ch:'迅',t:'spell',cost:0,tgt:'none',txt:'抽 2 张牌；下回合多获得 1 点粮草',give:[]});
defC('bless','C',{n:'祈福',ch:'福',t:'spell',cost:2,tgt:'none',txt:'所有友军获得鼓舞和 1 层护盾',give:['insp','shield']});
defC('frost','C',{n:'冰锥',ch:'冰',t:'spell',cost:2,tgt:'enemy',txt:'造成 7 点伤害并冰冻目标',give:['frozen']});
defC('stone','C',{n:'金钟罩',ch:'石',t:'spell',cost:2,tgt:'allyUnit',txt:'一个友军获得 3 层格挡和 3 层护盾',give:['guard','shield']});
defC('shatter','C',{n:'碎甲术',ch:'碎',t:'spell',cost:1,tgt:'enemy',txt:'目标获得 4 层破甲',give:['sunder']});
defC('flare','C',{n:'照妖符',ch:'照',t:'spell',cost:2,tgt:'none',txt:'所有敌方单位（不含首领）获得标记和 1 层破甲',give:['mark']});
defC('dread','C',{n:'衰弱术',ch:'衰',t:'spell',cost:1,tgt:'enemy',txt:'目标获得恐惧、2 回合虚弱和 1 层诅咒',give:['fear','weak']});
defC('fire','R',{n:'三昧真火',ch:'火',t:'spell',cost:3,tgt:'enemy',txt:'造成 7 点伤害和 2 层燃烧；本回合你的所有兵种（不论先后上场）攻击附带 1 层燃烧',give:['burn']});
defC('plague','R',{n:'毒雾',ch:'毒',t:'spell',cost:2,tgt:'none',txt:'所有敌人和首领获得 2 层中毒',give:['poison']});
defC('hex','R',{n:'衰败诅咒',ch:'衰',t:'spell',cost:1,tgt:'enemy',txt:'目标获得 2 层诅咒和 3 层破甲',give:['curse','sunder']});
defC('rain','R',{n:'暴雨',ch:'雨',t:'spell',cost:2,tgt:'none',txt:'敌方所有格子变成水，所有敌人（含首领）获得 1 层冰冻'});
defC('oilpot','C',{n:'油罐',ch:'油',t:'spell',cost:-1,tgt:'ecell',txt:'选一个敌方格子（可以是空格），它和相邻的敌方格子变成油'});
defC('firewall','R',{n:'火墙',ch:'墙',t:'spell',cost:1,tgt:'none',txt:'敌方前排所有格子变成火海（2 轮）'});
defC('toxfire','R',{n:'毒火瓶',ch:'瓶',t:'spell',cost:2,tgt:'enemy',txt:'目标获得 4 层中毒；如果目标已在燃烧，再获得 4 层燃烧',give:['poison'],pay:['burn']});
defC('rally','R',{n:'战吼',ch:'吼',t:'spell',cost:2,tgt:'none',txt:'所有友军本回合即可攻击，并获得鼓舞'});
defC('muster','R',{n:'援军',ch:'援',t:'spell',cost:2,tgt:'none',txt:'从牌库随机召唤一个兵种上场',give:[]});
defC('sanct','R',{n:'金光咒',ch:'盾',t:'spell',cost:2,tgt:'none',txt:'所有友军获得 1 层护盾和辟邪，英雄回复 3 点生命',give:['shield','holy']});
defC('chain','E',{n:'五雷正法',ch:'电',t:'spell',cost:3,tgt:'none',txt:'对所有敌方单位（不含首领）造成 3 点伤害（坚韧照常减免），并使它们获得 1 层破甲',give:['sunder']});
// Conditional area cards: every route has a way to hit many enemies once the battlefield is set up for it.
defC('icebreak','C',{n:'碎冰',ch:'碎',t:'spell',cost:2,tgt:'none',txt:'所有冰冻或冻僵的敌方单位和首领解冻：每层冰冻造成 4 点伤害，冻僵的目标伤害翻倍',pay:['frozen']});
defC('volleyp','C',{n:'齐射',ch:'齐',t:'spell',cost:2,tgt:'none',txt:'所有带标记的敌方单位受到 4 点伤害',pay:['mark']});
defC('shieldbash','C',{n:'盾击',ch:'击',t:'spell',cost:1,tgt:'none',txt:'每个带护盾的友军让同一战线的敌人（战线空着就打敌方首领）受到它护盾层数 ×2 的伤害，然后这些友军的护盾减半（向下取整）',pay:['shield']});
defC('spark','C',{n:'掌心雷',ch:'闪',t:'spell',cost:-1,tgt:'ecell',txt:'对一个敌方格子施加雷元素：那里有水时，电流沿相连的水传遍整片，站在里面的单位各受到 3 点伤害；连到敌方后排时，敌方首领受到等于水格数的伤害',give:['elec']});
defC('miasma','R',{n:'瘴气',ch:'瘴',t:'spell',cost:1,tgt:'none',txt:'所有中毒的敌方单位立刻受到中毒层数 ×2 的伤害，然后中毒减半（向下取整）',pay:['poison']});
defC('doom','R',{n:'厄运',ch:'厄',t:'spell',cost:2,tgt:'none',txt:'所有带诅咒的敌方单位受到诅咒层数 ×2 的伤害，无视坚韧',pay:['curse']});
defC('bloom','R',{n:'荆棘绽放',ch:'荆',t:'spell',cost:2,tgt:'none',txt:'每个带再生的友军让同一战线的敌人（战线空着就打敌方首领）受到它再生层数 ×2 的伤害',pay:['regen']});
defC('whirl','R',{n:'旋风斩',ch:'旋',t:'spell',cost:1,tgt:'allyUnit',txt:'一个友军获得溅射和 1 层力量',give:['splash','str']});
defC('sweep','R',{n:'横扫',ch:'扫',t:'spell',cost:2,tgt:'none',txt:'每个带力量或鼓舞的友军对同一战线的敌人（战线空着就打敌方首领）造成等于它攻击力的伤害',pay:['str','insp']});
// Reward for beating the chapter-1 boss: a neutral unit that carries into the next chapters. Never offered in shops or loot.
defC('djinn','L',{n:'黄风大王',ch:'灵',t:'unit',cost:6,atk:15,hp:22.5,legend:1,bossOnly:1,ef:'溅射还会波及目标同一战线另一排的敌人（前后左右都会被溅射）。曾被张让封在宫中，击败张让后加入你的队伍'});
defC('titan','L',{n:'石敢当',ch:'巨',t:'unit',cost:5,atk:10,hp:25,legend:1,bossOnly:1,ef:'曾被张角用符咒锁在山中，击败张角后加入你的队伍'});
// Ground that spreads by itself: each of these covers several enemy cells at once, so a ground combo does not depend on one exact cell.
defC('mire','C',{n:'沼泽术',ch:'沼',t:'spell',cost:1,tgt:'ecell',txt:'选一个敌方格子（可以是空格），它和相邻的敌方格子变成毒沼',give:['poison']});
defC('flood','C',{n:'洪流',ch:'洪',t:'spell',cost:-1,tgt:'ecell',txt:'选一个敌方格子（可以是空格），它和相邻的敌方格子变成水'});
defC('iceplain','C',{n:'冰封大地',ch:'冰',t:'spell',cost:2,tgt:'none',txt:'敌方前排全部变成冰面，站在上面的敌人获得 1 层冰冻；前排原本是水的，会连同相连的水（包括后排）一起冻住，站在那些水里的敌人再获得 1 层冰冻。站在冰面上的敌人（飞行除外）每次攻击都会打滑，自己再获得 1 层冰冻。',give:['frozen']});
defC('ember','R',{n:'焚原',ch:'烬',t:'spell',cost:2,tgt:'ecell',txt:'选一个敌方格子（可以是空格），它和相邻的敌方格子变成火海（2 轮）。每有一格火海落在敌方后排，敌方首领获得 1 层燃烧',give:['burn']});
defC('blizzard','E',{n:'暴风雪',ch:'雪',t:'spell',cost:3,tgt:'none',txt:'所有敌方单位获得 2 层冰冻并受到 2 点伤害',give:['frozen']});
defC('thunder','E',{n:'雷暴',ch:'雷',t:'spell',cost:4,tgt:'none',txt:'战场上所有单位（敌我双方，不含首领和英雄）受到 6 点伤害，无视坚韧和格挡；雷鹏不受影响',give:[]});
defC('apoc','L',{n:'天灾',ch:'灾',t:'spell',cost:4,tgt:'none',txt:'所有敌人和首领获得 2 层诅咒和恐惧',give:['curse','fear'],legend:1});
const isNeutral=c=>!CARDS[c].f;
const TAGN={mark:'标记',sunder:'破甲',poison:'中毒',insp:'鼓舞',holy:'辟邪',shield:'护盾',frozen:'冰冻',burn:'燃烧',curse:'诅咒',fear:'恐惧',weak:'虚弱',guard:'格挡',rage:'狂怒',regen:'再生',str:'力量',debuff:'任意减益'};
function ico(x){x=String(x||'');if(!x.includes('|'))return x;const [m,b]=x.split('|');return `<span class="ico">${m}<i class="sub">${b}</i></span>`}
// The tag line tells where a card comes from: a faction, neutral, or unique (at most one copy in a deck; elite drops and boss gifts).
// The tag line tells how a card is obtained: its faction (recruited in the castle or dropped by elites),
// 中立 (offered in the random pick-one-of-three), or 任务 (a quest reward, never in the random picks).
const isQuest=c=>!!(CARDS[c]&&CARDS[c].bossOnly&&!CARDS[c].allyOnly);
function tagLine(c){const d=CARDS[c];const b=baseOf?baseOf(c):c;return d.allyOnly?'':d.f?`<b>${FACTIONS[d.f].n}</b>`:isQuest(b)?'<b>任务</b>':'<b>中立</b>'}
function deckPays(){const p=new Set();S.deck.forEach(c=>{const d=CARDS[c];if(d.f&&d.pay)d.pay.forEach(t=>p.add(t))});if(!p.size)Object.values(CARDS).forEach(d=>{if(d.f===S.faction&&d.pay&&!d.legend)d.pay.forEach(t=>p.add(t))});return p}
const DEBUFFS=['burn','poison','frozen','numb','sunder','weak','curse','mark','fear'];
function feeds(give,pay){return (give||[]).some(g=>pay.includes(g)||(pay.includes('debuff')&&DEBUFFS.includes(g)))}
function synergyNote(cid){return '';const d=CARDS[cid];
 const rx=(a,b)=>(a||[]).some(x=>(b||[]).some(y=>x!==y&&reacts(x,y)));const me=baseOf(cid);
 const ps=[...new Set(S.deck.filter(c=>{const e=CARDS[c];return baseOf(c)!==me&&(feeds(d.give,e.pay||[])||feeds(e.give,d.pay||[])||rx(d.give,e.give))}).map(c=>CARDS[baseOf(c)].n))];
 if(!(d.give||[]).length&&!(d.pay||[]).length)return '<span class="syn">通用</span>';
 return ps.length?`<span class="syn">可配合：${ps.slice(0,4).join('、')}${ps.length>4?` 等 ${ps.length} 种`:''}</span>`:'<span class="syn none">牌组里暂时没有能和它配合的牌</span>'}
function draftCards(n,src){
 const W=src==='elite'?{C:10,R:45,E:35,L:10}:src==='chest'?{C:30,R:45,E:20,L:5}:{C:55,R:33,E:10,L:2};
 const out=[];let guard=0;
 while(out.length<n&&guard++<300){
  let r=rnd()*100,tier='C';for(const t of ['C','R','E','L']){r-=W[t];if(r<=0){tier=t;break}}
  let pool=Object.keys(CARDS).filter(c=>isNeutral(c)&&!CARDS[c].bossOnly&&RARITY[c]===tier&&!(tier==='L'&&S.deck.some(d=>baseOf(d)===c)));
  if(out.length===0||rnd()<0.35){const want=[...deckPays()];const sp=pool.filter(c=>feeds(CARDS[c].give,want));if(sp.length)pool=sp}
  if(!pool.length)continue;const c=pick(pool);if(!out.includes(c))out.push(c)}
 return out}
function neutralStarters(n){const pool=Object.keys(CARDS).filter(c=>isNeutral(c)&&RARITY[c]==='C'&&!['arrow','heal'].includes(c));const out=[];for(let k=0;k<n;k++)out.push(pick(pool));return out}
const ST={
 str:{n:'力量',s:'力',g:1,mode:'stack',d:'每层使攻击 +1（本场）'},
 guard:{n:'格挡',s:'挡',g:1,mode:'stack',d:'每层使受到的每次伤害 -1（本场）；同时狂怒时，攻击再 + 格挡层数（铁血之计）'},
 shield:{n:'护盾',s:'盾',g:1,mode:'consume',d:'每层使抵挡 1 点伤害，抵挡后消耗 1 层；单位身上最多 8 层；同时有再生时，溢出的再生回复化为护盾（生机之计）'},
 insp:{n:'鼓舞',s:'鼓',g:1,mode:'turns',d:'本回合攻击 +2'},
 regen:{n:'再生',s:'生',g:1,mode:'stack',d:'每层使回合开始回复 1 点生命；带护盾时溢出的回复化为护盾（生机之计）'},
 holy:{n:'辟邪',s:'辟',g:1,mode:'consume',one:1,el:'祥',d:'抵挡下一次减益，然后消失'},
 rage:{n:'狂怒',s:'怒',g:1,mode:'stack',d:'会狂怒的单位每次受伤 +1 层；每层使攻击伤害 +1，攻击后清空；同时有格挡时，攻击再 + 格挡层数（铁血之计）；你的单位阵亡时，狂怒全部传给场上攻击最高的友军（遗志）'},
 swift:{n:'疾风',s:'疾',g:1,mode:'turns',d:'本回合攻击两次'},
 burn:{n:'燃烧',s:'燃',g:0,mode:'decay',el:'火',d:'每层使回合开始受到 1 点伤害（无视格挡）；之后减少 1 层；同时中毒时引发毒火之计'},
 poison:{n:'中毒',s:'毒',g:0,mode:'stack',el:'毒',d:'每层使回合开始受到 1 点伤害（无视格挡）；无法被治疗；同时燃烧时引发毒火之计'},
 frozen:{n:'冰冻',s:'冰',g:0,mode:'stack',el:'冰',d:'每层使单位离冻僵更近一步，达到 3 层时冻僵；不会随回合消失，本身不影响行动'},
 numb:{n:'冻僵',s:'僵',g:0,mode:'flag',el:'冰',d:'冰冻达到 3 层时触发：跳过下一次行动（单位跳过攻击，敌方首领跳过施法），也不能反击。跳过后解除冻僵，并消耗 3 层冰冻'},
 sunder:{n:'破甲',s:'破',g:0,mode:'stack',d:'每层使受到的每次伤害 +1（首领最多 6 层）'},
 weak:{n:'虚弱',s:'虚',g:0,mode:'turns',d:'攻击 -2（最低 1）。持续的回合数由施加它的牌决定（比如“2 回合虚弱”），每个回合结束减 1，减到 0 时消失'},
 curse:{n:'诅咒',s:'咒',g:0,mode:'stack',el:'暗',d:'每层使己方（同一阵营）每阵亡 1 个单位，自身受到 1 点伤害（无视格挡），在你的下回合开始时结算'},
 mark:{n:'标记',s:'标',g:0,mode:'consume',d:'每层使一次受到的伤害 +3；每次受伤消耗 1 层。带标记的敌方单位阵亡时，剩下的标记全部转到敌方首领身上（牵连）'},
 awake:{n:'觉醒',s:'醒',g:1,mode:'flag',d:'精怪兵种满足条件后觉醒：攻击 +2，生命上限和生命 +3，能力变强（本场）'},
 splash:{n:'溅射',s:'溅',g:1,mode:'stack',one:1,d:'攻击时，目标同排左右两侧的敌方单位也受到一半攻击力的伤害（向上取整）；攻击附带的状态也会施加到被溅射的单位上'},
 fear:{n:'恐惧',s:'惧',g:0,mode:'turns',el:'暗',d:'不能反击；普通首领被恐惧时本回合不能施放技能（关底首领照放）'},
};
// Status reactions: every status reacts with at least two others, so cards that give
// different statuses still feed each other. Attack reactions apply to your units.
const REACT=[
 ['burn','poison','毒火之计','同时燃烧和中毒的单位，回合开始额外受到较少一方层数 ×3 的伤害'],
 ['frozen','sunder','冰裂之计','单位冻僵时获得 2 层破甲'],
 ['fear','curse','惊惧之计','给恐惧的单位施加诅咒时，多 1 层'],
 ['shield','regen','生机之计','带护盾的单位再生时，超出生命上限的回复化为护盾'],
 ['guard','rage','铁血之计','带格挡的单位狂怒攻击时，伤害再 + 格挡层数'],
 ['insp','str','激昂之计','带鼓舞的单位，力量按两倍计算'],
 ['holy','shield','反噬之计','带护盾的友军用辟邪挡下减益时，把这个减益反弹给敌方首领'],
 ['str','sunder','破城之计','带力量的友军攻击破甲的目标，破甲再算一次'],
 ['rage','burn','怒火之计','带狂怒的友军攻击燃烧的目标，目标燃烧 + 狂怒层数'],
 ['insp','fear','乘胜之计','带鼓舞的友军攻击恐惧的目标，伤害 +3'],
 ['guard','frozen','寒铁之计','带格挡的友军攻击冰冻的目标，目标冰冻 +1'],
 ['regen','poison','汲毒之计','带再生的友军攻击中毒的目标，回复等于中毒层数的生命'],
 ['holy','curse','天诛之计','带辟邪的友军攻击被诅咒的目标，伤害 + 诅咒层数 ×2'],
 ['shield','mark','借势之计','带护盾的友军攻击带标记的目标后，获得 1 层护盾'],
 ['guard','weak','待劳之计','虚弱的敌人攻击带格挡的友军时，格挡按两倍计算'],
 ['rage','mark','血债之计','带狂怒的友军攻击带标记的目标，狂怒不清空'],
 ['splash','rage','横扫之计','带狂怒的友军，溅射造成全额伤害'],
 ['splash','burn','燎原之计','溅射击中燃烧的单位时，它的燃烧 +1'],
 ['str','weak','恃强之计','带力量的友军攻击虚弱的目标，伤害 + 力量层数'],
];
const B_e=()=>S.battle.e.filter(y=>y&&y.hp>0);
// Combos are hero abilities: each level-up teaches one, picked from the ones the fights ahead can use (see rxPool).
// Experience is flat (one level every two fights, the first right after the first fight), so a player who fights
// everything has learned every combo of the chapter by its end. The first combo is 借势, which the second fight's
// ally deck (shields and marks) uses. Balance is judged with every combo learned; par is worked out that way too.
const RX_OLD={'以逸待劳':'待劳之计','横扫千军':'横扫之计','圣罚':'天诛之计','圣罚之计':'天诛之计','圣盾':'反噬之计','圣盾之计':'反噬之计'};const rxNew=x=>RX_OLD[x]||(x.endsWith('之计')?x:x+'之计');
const rxOn=n=>!S||S.parFull||!S.hero||!S.hero.rx||S.hero.rx.some(x=>rxNew(x)===n)||!!(S.battle&&S.battle.allyRx&&S.battle.allyRx.includes(n));
// A battle's ally also teaches, for that battle only, the status pairs their own cards are built around (up to two:
// pairs whose two statuses both come from the ally's cards, ranked by how many of those cards feed them).
// STORY rx overrides the choice. So a fight never depends on the player having learned the right pair already.
function allyRx(st){if(!st||!st.ally)return [];if(st.rx)return st.rx;const cs=(st.cards||[]).map(c=>CARDS[c]||CARDS[String(c).replace(/\+$/,'')]).filter(Boolean);
 const n=k=>cs.filter(d=>(d.give||[]).includes(k)).length;
 return REACT.filter(r=>n(r[0])&&n(r[1])).map(r=>[r[2],n(r[0])+n(r[1])]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0])}
const reacts=(a,b)=>REACT.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
// Each tactic links several routes, so picking one is a trade-off between plans rather than a flat bonus to one.
// Tactics never hand out passives: each one names a family of combos and only pays off when you trigger them,
// either right away (amplify) or as a head start next turn (keep the combo going). Old ids map to the new ones.
const TACTICS={
 // Used when none of the tactics' stratagems can be used in this battle: there is no tactic to pick.
 none:{n:'',fam:[],d:'',fav:[],hide:1},
 t_fire:{n:'焦土',fam:['毒火之计','怒火之计','燎原之计'],d:'你每触发一次毒火之计、怒火之计或燎原之计，敌方首领获得 1 层燃烧。',fav:['burn','poison','rage']},
 t_plague:{n:'瘟疫誓约',fam:['毒火之计','汲毒之计'],d:'你每触发一次毒火之计或汲毒之计，所有中毒的敌方单位中毒 +1。',fav:['poison','burn','regen']},
 t_frost:{n:'寒霜誓约',fam:['冰裂之计','寒铁之计'],d:'你每触发一次冰裂之计或寒铁之计，所有冰冻的敌人（含首领）受到 3 点伤害。',fav:['frozen','sunder','guard']},
 t_hunt:{n:'猎杀',fam:['破城之计','借势之计','血债之计'],d:'本回合每触发一次破城之计、借势之计或血债之计，下回合开始时多 1 个敌人获得 1 层标记（从攻击力最高的开始）。',fav:['mark','sunder','str']},
 t_terror:{n:'恐怖统治',fam:['乘胜之计','天诛之计'],d:'你每触发一次乘胜之计或天诛之计，敌方首领获得 1 层诅咒。',fav:['fear','curse','insp']},
 t_wall:{n:'铁壁阵',fam:['铁血之计','寒铁之计'],d:'本回合每触发一次铁血之计或寒铁之计，下回合开始时多 1 个友军获得 1 层格挡（从生命最低的开始）。',fav:['guard','rage','frozen']},
 t_holy:{n:'辟邪令',fam:['反噬之计','天诛之计','生机之计'],d:'本回合每触发一次反噬之计、天诛之计或生机之计，下回合开始时多 1 个友军获得辟邪（从生命比例最低的开始）。',fav:['shield','holy','curse']},
 t_drums:{n:'战鼓',fam:['激昂之计','乘胜之计'],d:'本回合每触发一次激昂之计或乘胜之计，下回合开始时多 1 个友军获得鼓舞（从攻击力最高的开始）。',fav:['insp','str','fear']},
 t_blood:{n:'血誓',fam:['铁血之计','怒火之计','血债之计','横扫之计'],d:'本回合每触发一次铁血之计、怒火之计、血债之计或横扫之计，下回合开始时多 1 个友军获得 1 层狂怒（从攻击力最高的开始）。',fav:['rage','guard','burn']},
 t_horde:{n:'人海战术',fam:['激昂之计','破城之计','恃强之计'],d:'本回合触发过激昂之计、破城之计或恃强之计，下回合多抽 1 张。',fav:['str','insp','sunder']},
 t_pyre:{n:'祭火',fam:['怒火之计','燎原之计','毒火之计'],d:'你每触发一次怒火之计、燎原之计或毒火之计，本场多 1 次献祭机会。',fav:['burn','rage','poison']},
 t_arcane:{n:'法术专精',fam:['冰裂之计','毒火之计','天诛之计'],d:'本回合触发过冰裂之计、毒火之计或天诛之计，下回合多 1 点粮草。',fav:['frozen','poison','curse']},
};
const TAC_OLD={scorch:'t_fire',plagueo:'t_plague',frostp:'t_frost',hunt:'t_hunt',terror:'t_terror',wall:'t_wall',holy:'t_holy',drums:'t_drums',blood:'t_blood',horde:'t_horde',pyre:'t_pyre',arcane:'t_arcane'};
function tacFix(B){if(B&&B.tactic&&!TACTICS[B.tactic])B.tactic=TAC_OLD[B.tactic]||null;if(B&&B.tacOpts)B.tacOpts=B.tacOpts.map(t=>TACTICS[t]?t:TAC_OLD[t]).filter(Boolean)}
// Called for every combo the log reports. Immediate payoffs are capped at 4 a round so they cannot loop.
function tacCombo(name){const B=S&&S.battle;if(!B||B.over)return;tacFix(B);const T=B.tactic,t=TACTICS[T];if(!t||!t.fam.includes(name))return;
 B.tacN=(B.tacN||0)+1;B.tacNext=(B.tacNext||0)+1;const L=x=>log(`${t.n}：${x}`);
 if(T==='t_fire'){addSt(B.cmd,'burn',1,true);L(`${B.cmd.n}获得 1 层燃烧。`)}
 else if(T==='t_plague'){let n=0;B.e.forEach(u=>{if(u&&u.hp>0&&stN(u,'poison')){addSt(u,'poison',1,true);n++}});if(n)L(`${n} 个中毒的敌人中毒 +1。`)}
 else if(T==='t_frost'){let n=0;[...new Set(B.e.filter(u=>u&&u.hp>0)),B.cmd].forEach(u=>{if(stN(u,'frozen')){hurt(u,3,{kind:'spell'});n++}});if(n)L(`${n} 个冰冻的敌人各受到 3 点伤害。`)}
 else if(T==='t_terror'){addSt(B.cmd,'curse',1,true);L(`${B.cmd.n}获得 1 层诅咒。`)}
 else if(T==='t_pyre'){B.pyreX=(B.pyreX||0)+1;L('本场多 1 次献祭机会。')}}
// Next-turn payoffs, applied at the start of your turn from the combos of the round before.
// Stack bonuses that grant a status land at the start of your next turn, so two spells can't feed each other in one turn.
// Curse: at the start of your turn, every cursed unit or commander takes 1 damage per stack for each unit of its own
// side that died since the last such check (2 with 白骨念珠 on your enemies). Deaths of this turn only pay off next turn.
function curseTick(B){const d=B.deaths||{e:0,p:0};B.deaths={e:0,p:0};
 [['e',[...B.e,B.cmd]],['p',B.p]].forEach(([side,us])=>{const n=d[side]||0;if(!n)return;[...new Set(us)].forEach(u=>{if(!u||(u.hp<=0&&!u.isCmd))return;const c=stN(u,'curse');if(!c)return;const per=side==='e'&&hasR('bonecrown')?2:1;const dm=hurt(u,c*n*per,{kind:'dot',pierce:true});dotPop(u,'curse',dm);log(`诅咒：${side==='e'?'敌方阵亡了':'你阵亡了'} ${n} 个单位，${u.n} 受到 ${dm} 点伤害（${c} 层 × ${n}${per>1?' × 2':''}）。`)})})}
function rbNextTurn(B){const q=B.rbNext||[];B.rbNext=[];q.forEach(({k,what,per,fp,src,dbl})=>{const u=k==='cmd'?B.cmd:[...B.e,...B.p].find(x=>x&&x.uid===k&&x.hp>0);if(!u)return;if(dbl){const n=stN(u,what);if(!n)return;u.st[what]+=n;log(`${src}：${u.n} 的${ST[what].n}翻倍（现在 ${u.st[what]} 层）。`);return}addSt(u,what,per,fp);log(`${src}：${u.n} 获得 ${per} 层${ST[what].n}。`)})}
// Doubling a status waits for the start of your next turn, so doublings can't chain inside one turn.
function dblNext(u,what,src){const B=S.battle;if(!B||!u)return;const k=u.isCmd?'cmd':(u.uid=u.uid||(B.uidN=(B.uidN||0)+1));(B.rbNext=B.rbNext||[]).push({k,what,src,dbl:1})}
function tacNextTurn(B){tacFix(B);const n=B.tacNext||0;B.tacNext=0;B.tacN=0;const T=B.tactic,t=TACTICS[T];if(!t||!n)return;const L=x=>log(`${t.n}：${x}`);
 const mine=()=>B.p.filter(u=>u&&u.hp>0);
 if(T==='t_hunt'){const es=B.e.filter(u=>u&&u.hp>0).sort((a,b)=>effAtk(b)-effAtk(a)).slice(0,n);es.forEach(u=>addSt(u,'mark',1,true));if(es.length)L(`${es.length} 个敌人各获得 1 层标记。`)}
 else if(T==='t_wall'){const ws=mine().sort((a,b)=>a.hp-b.hp).slice(0,n);ws.forEach(w=>addSt(w,'guard',1));if(ws.length)L(`${ws.length} 个友军各获得 1 层格挡。`)}
 else if(T==='t_holy'){const ws=mine().sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp).slice(0,n);ws.forEach(w=>addSt(w,'holy',1));if(ws.length)L(`${ws.length} 个友军各获得辟邪。`)}
 else if(T==='t_drums'){const us=mine().sort((a,b)=>effAtk(b)-effAtk(a)).slice(0,n);us.forEach(u=>addSt(u,'insp',1));if(us.length)L(`${us.length} 个友军获得鼓舞。`)}
 else if(T==='t_blood'){const us=mine().sort((a,b)=>effAtk(b)-effAtk(a)).slice(0,n);us.forEach(u=>addSt(u,'rage',1));if(us.length)L(`${us.length} 个友军各获得 1 层狂怒。`)}
 else if(T==='t_horde'){B.tacDraw=1;L('这回合多抽 1 张。')}
 else if(T==='t_arcane'){B.en+=1;L('这回合多 1 点粮草。')}}

const ETAC={
// ETAC.hint holds designer notes on intended counters; never shown to players.
 shieldwall:{n:'盾墙',d:'敌方单位上场获得 2 层护盾，之后每回合再获得 2 层。',weak:'冰冻会让护盾碎裂：被冰冻的敌人失去全部护盾。',hint:'一次性的大伤害会被护盾吃掉；燃烧、中毒不被护盾吸收，多段攻击和群体伤害能逐层削掉护盾。'},
 frenzy:{n:'狂暴',d:'敌方单位攻击 +1，攻击无视护盾和格挡。',weak:'只攻不守：狂暴的敌人受到的每次伤害 +1。',hint:'护盾和格挡挡不住；用虚弱、冰冻、恐惧让它们打不出伤害，或者抢先把它们杀掉。'},
 regen:{n:'再生',d:'敌方单位上场获得 5 层再生，每回合回血。',weak:'正在燃烧的敌人不会回血。',hint:'中毒让敌人无法回血；引爆、天罚、勾魂这类爆发一次打穿；被诅咒的敌人会被阵亡的同伴连累。'},
 flank:{n:'包抄',d:'敌人越过空战线攻击你的英雄时，伤害 ×1.5。',weak:'越线攻击你英雄的敌人会露出破绽，获得标记。',hint:'用便宜兵种或援军把战线填满；冰冻和暴风雪能拖住它们。'},
 ward:{n:'法术屏障',d:'你的法术费用 +1。',weak:'敌人只防法术：你的兵种攻击伤害 +1。',hint:'法术打法会很吃力；改由兵种攻击来上状态和打伤害，或者献祭法术牌提升法印。'},
 holyward:{n:'辟邪',d:'敌方单位上场获得辟邪，抵挡第一次减益。',weak:'辟邪每被打掉一次，敌方首领受到 3 点反噬伤害（破甲等加成照常生效）。',hint:'先用照妖符、毒雾这类群体减益消掉辟邪；或者走力量、鼓舞、护盾的直接伤害路线。'},
 reinforce:{n:'增援',d:'敌军多带 3 个后备，每回合粮草 +2。',weak:'援军阵型混乱：新上场的敌人带 1 层破甲。',hint:'五雷正法、暴风雪、诅咒让敌兵一死就连累同伴；或用飞行、远程和勾魂直取首领。'},
 fortify:{n:'坚守',d:'敌方单位坚韧 +1，首领格挡 +2。',weak:'敌方单位只顾防守，不会反击（首领照常反击）。',hint:'很多次小伤害会被坚韧吃掉；破甲和标记加伤，燃烧、中毒、引爆、天罚无视格挡。'},
 siege:{n:'围城',d:'敌方首领每回合向你的英雄放箭，伤害等于当前回合数。',weak:'首领每次放箭后露出破绽，获得标记。',hint:'拖得越久掉血越多；用冲锋、鼓舞、标记、爆发法术速战速决，或者用恐惧让首领停手。'},
 cleanse:{n:'净化',d:'敌人每回合结束时，身上每种叠层减益（燃烧、中毒、诅咒、破甲）减半。',weak:'净化耗神：一次被净化掉 3 层以上减益的敌方单位会虚弱并恐惧 1 回合；敌方首领会恐惧 1 回合（停手一次）。',hint:'慢慢叠层的打法会被拖垮；改用爆发、控制或增益打法，或者一回合内叠满立刻引爆。'},
};
// hand-designed enemy tactics per encounter: chapter 1 teaches one at a time
const ETAC_AT={
 '颍川古冢':'fortify','宛城斥候':'flank','卧牛山':'holyward','下曲阳':'reinforce','曲阳桥头':'regen','汝南营':'siege','西华寨':'shieldwall','地公坛':'ward','黑山':'cleanse',
 '西园':'frenzy','北邙山陵':'regen','永乐宫':'holyward','上林苑':'siege','白马寺':'ward','平乐观':'flank','北宫':'cleanse','黄门北寺':'fortify','小平津':'shieldwall',
 '酸枣':'frenzy','陈留':'flank','荥阳':'fortify','洛阳宗庙':'regen','洛阳火海':'ward','渑池':'siege','华阴':'reinforce','长安城门':'holyward','飞熊军大营':'cleanse','成皋':'frenzy'};
const BOSS_ETAC=[null,null,'fortify'];
function eSpawn(B,u){if(!u||u._sp)return;u._sp=1;const T=B.etac;if(B.tactic==='hunt'&&!B.reserve.includes(u)&&!u._hb){u._hb=1}
 if(auraOn('aura dread')){addSt(u,'weak',1);log(`龙威：${u.n} 陷入虚弱。`)}
 if(T==='shieldwall')u.st.shield=(u.st.shield||0)+2;
 if(T==='frenzy')u.atk+=1;
 if(T==='regen')u.st.regen=(u.st.regen||0)+5;
 if(T==='holyward')u.st.holy=(u.st.holy||0)+1;
 if(T==='fortify')u.armor+=1;
 if(T==='reinforce')u.st.sunder=(u.st.sunder||0)+1}
const BASE_DRAW=3;const deckBonus=n=>Math.max(0,Math.floor(n/8)-1); // extra draw from cards left in the draw pile: 16→+1, 24→+2, 32→+3
const pileN=()=>{const B=S.battle;return B.draw.length||B.disc.length};
// ---- v3: rarity, legendary cards, relics ----
const RELICS={
 crown:{n:'冰火之冠',r:'R',d:'蒸汽爆裂的伤害翻倍'},
 ember:{n:'永燃之心',r:'L',d:'敌方单位身上的燃烧不再减弱（首领不受影响）'},
 vial:{n:'瘴毒葫芦',r:'R',d:'你施加的中毒额外 +1 层'},
 horn:{n:'牛角号',r:'C',d:'每回合第一个上场的兵种获得鼓舞'},
 sigil:{n:'护身符',r:'R',d:'友军的护盾每吸收一次伤害，英雄回复 1 点生命'},
 bonecrown:{n:'白骨念珠',r:'R',d:'敌人身上的诅咒结算时伤害翻倍'},
 eye:{n:'鹰眼',r:'C',d:'标记的额外伤害从 3 点提高到 4 点'},
 hammer:{n:'碎甲锤',r:'R',d:'每场战斗开始，敌方首领获得 2 层破甲'},
 soul:{n:'摄魂铃',r:'C',d:'每消灭一个敌方单位，英雄回复 1 点生命'},
 hourglass:{n:'铜壶滴漏',r:'R',d:'每场战斗第一回合粮草 +1'},
 ring:{n:'聚宝盆',r:'C',d:'战斗获得的金币 +50%'},
 mirror:{n:'阴阳镜',r:'L',d:'每场战斗可以多献祭 1 次，每回合也可以多献祭 1 张'},
 banner:{n:'帅旗',r:'L',d:'鼓舞改为攻击 +3，结束时留下 1 层力量'},
 fang:{n:'蛇牙坠',r:'R',d:'中毒的敌人攻击 -1'},
 seer:{n:'天眼符',r:'L',d:'战斗中显示每个敌人下回合会造成的实际伤害',quest:1},
 jiding:{n:'祭鼎',r:'E',d:'每场战斗可以多献祭 1 次；多个祭鼎效果叠加'},
 phoenix:{n:'凤凰翎',r:'E',d:'每根提供 1 次复活机会：战败后回城、生命回满，用掉一次'},
};
const hasR=k=>S&&S.relics&&S.relics.includes(k);
const RTAG={crown:['frozen','burn'],ember:['burn'],vial:['poison'],horn:['insp'],sigil:['shield'],bonecrown:['curse'],eye:['mark'],banner:['insp','str'],fang:['poison']};
function relicFits(k){const t=RTAG[k];if(!t)return true;const p=[...deckPays()];return t.some(x=>p.includes(x)||(p.includes('debuff')&&DEBUFFS.includes(x)))}
function gainRelic(pref){const own=S.relics||(S.relics=[]);const pool=Object.keys(RELICS).filter(k=>!own.includes(k)&&!RELICS[k].quest&&(relicFits(k)||rnd()<0.15));if(!pool.length){S.gold+=150;return '150 金币（宝物已收集齐）'}
 const w=k=>({C:5,R:3,E:2,L:pref==='elite'?2:1})[RELICS[k].r];let tot=pool.reduce((s,k)=>s+w(k),0),r=rnd()*tot,pickK=pool[0];for(const k of pool){r-=w(k);if(r<=0){pickK=k;break}}
 own.push(pickK);if(pickK==='phoenix')S.lives=(S.lives||0)+1;return `宝物「${RELICS[pickK].n}」：${RELICS[pickK].d}`}
const MON={
 goblin:{n:'黄巾贼',ch:'贼',atk:2,hp:3},
 wolf:{n:'恶狼',ch:'狼',atk:3,hp:3,charge:1},
 skel:{n:'骸骨兵',ch:'骸',atk:2,hp:5,armor:1},
 harpy:{n:'姑获鸟',ch:'妖',atk:2,hp:4,flying:1},
 darch:{n:'暗箭手',ch:'影',atk:3,hp:3,ranged:1,hit:['mark',1],ht:'攻击施加标记'},
 orc:{n:'黄巾悍卒',ch:'兽',atk:4,hp:6},
 troll:{n:'黑熊精',ch:'魔',atk:4,hp:8,st:{regen:4},ht:'自带 4 层再生'},
 ogre:{n:'夜叉',ch:'叉',atk:6,hp:10,armor:1},
 lich:{n:'妖道',ch:'妖',atk:4,hp:8,ranged:1,hit:['weak',2],ht:'攻击施加虚弱'},
 dragon:{n:'黑龙',ch:'龙',wide:1,atk:6,hp:15,flying:1,armor:2},
 scorp:{n:'毒蝎',ch:'蝎',atk:3,hp:4,hit:['poison',1],ht:'攻击施加中毒'},
 mummy:{n:'玉衣尸',ch:'木',atk:3,hp:7,armor:1,hit:['weak',1],ht:'攻击施加虚弱'},
 worm:{n:'地龙',ch:'虫',atk:6,hp:9,front:1,ht:'从地下钻出，直接出现在前排'},
 nomad:{n:'游骑兵',ch:'游',atk:3,hp:4,ranged:1,hit:['mark',1],ht:'攻击施加标记'},
 wraith:{n:'怨灵',ch:'怨',atk:3,hp:5,flying:1,drain:1,hit:['curse',1],ht:'攻击施加诅咒'},
 imp:{n:'小鬼',ch:'鬼',atk:2,hp:3,flying:1,hit:['burn',1],ht:'攻击施加燃烧'},
 hound:{n:'火獒',ch:'犬',atk:5,hp:5,charge:1},
 firelem:{n:'毕方',ch:'焰',atk:4,hp:6,ranged:1,hit:['burn',2],ht:'攻击施加 2 层燃烧'},
 demon:{n:'罗刹',ch:'恶',atk:6,hp:10,armor:1},
 golem:{n:'黄巾力士',ch:'石',wide:1,atk:1,hp:40,armor:2,ht:'血极厚，会堵住战线'},
 colossus:{n:'洛阳铜人',ch:'像',wide:1,atk:3,hp:60,armor:1,ht:'血极厚，会堵住战线'},
 gatekeeper:{n:'飞熊军',ch:'门',wide:1,atk:4,hp:70,armor:2,ht:'血极厚，会堵住战线'},
 ytdao:{n:'黄巾道士',ch:'道',atk:3,hp:4,ranged:1,hit:['curse',1],ht:'攻击施加 1 层诅咒'},
 zhoucang:{n:'周仓',ch:'仓',atk:5,hp:8,charge:1},
 xiyuan:{n:'西园禁军',ch:'禁',atk:3,hp:7,armor:1,hit:['sunder',1],ht:'攻击施加破甲'},
 xianzhen:{n:'陷阵营',ch:'陷',atk:6,hp:10,armor:1,hit:['sunder',1],ht:'攻击施加破甲'},
 rabble:{n:'乱民',ch:'民',atk:2,hp:3,ht:'一次来一大群，不占敌方的单位上限'},
 pitlord:{n:'西凉铁骑',ch:'渊',atk:8,hp:15,armor:2,hit:['sunder',1],ht:'攻击施加破甲'},
};

// ---- energy output: a basic unit attribute like attack and health ----
// About half of all units produce energy at the start of your turn while on the battlefield (shown as 🌾 on the card).
// One recruit building per unit (his words: 应该让每个建筑一个单位): a building that recruited a second unit gets a sibling
// building for it, unlocked at the same point.
Object.entries(FACTIONS).forEach(([f,F])=>{const out=[];F.builds.forEach(b=>{out.push(b);const us=Object.keys(CARDS).filter(c=>!c.endsWith('+')&&CARDS[c].f===f&&CARDS[c].t==='unit'&&CARDS[c].b===b.k&&!CARDS[c].allyOnly);
 us.slice(1).forEach((u,i)=>{const nk=b.k+String.fromCharCode(98+i);out.push(Object.assign({k:nk,n:CARDS[u].n.endsWith('营')?CARDS[u].n:CARDS[u].n+'营',cost:b.cost,sib:b.k},b.req?{req:b.req}:{}));CARDS[u].b=nk})});F.builds=out});
const MANA={firekid:2,militia:1,archer:1,monk:1,angel:2,nskel:1,ghost:1,vamp:1,nlich:1,whelp:1,frostw:1,bronzed:1,golddr:2,dwarfw:1,xbow:1,smith:1,runep:1,
 dryad:1,druid:1,unicorn:1,ngob:1,orcth:1,nogre:1,roc:1,sprite:1,hexer:1,chaplain:1,herbal:1,archmage:1,
 // v5.41: more units feed 粮草 (his words: 加粮草的牌的比例太少了); about half of the neutral units now do.
 elfarch:1,drummer:1,witch:1,pestsp:1,herosoul:1,warlord:1,nightm:1,alchem:1,scout:1,
 sword:1,zombie:1,wolfr:1,firedrake:1,axeman:1,fwolf:1,
 yunliang:2,tuntian:1,junxu:2,zizhong:2,yinliang:2,jiaoren:2,minfu:2,caiji:2,mumin:2};
Object.entries(MANA).forEach(([k,n])=>{if(CARDS[k])CARDS[k].mana=n});
// Units that produce no energy pay for it in body: +1 attack and +1 health.
Object.entries(CARDS).forEach(([k,c])=>{if(c.t==='unit'&&!c.mana&&!c.bossOnly&&!k.startsWith('sk:')){c.atk+=1;c.hp+=1}});
// Strong combo units get plain charge so their status combo pays off the turn they arrive.
const CHARGE_UNITS=Object.keys({'sword':'frozen','griffin':'water','paladin':'shield','vamp':'poison','bdragon':'curse','nogre':'rage','roc':'burn','behemoth':'burn','hunterk':'mark','cyclops':'sunder','frostw':'frozen','greendr':'poison','ancientred':'burn','golddr':'str','runep':'sunder','irong':'guard','mking':'frozen','rgolem':'guard','treant':'regen','ancientt':'regen','elfking':'mark'});
CHARGE_UNITS.forEach(k=>{if(CARDS[k])CARDS[k].charge=1});
// Per-card upgrades (faction cards only), each measured with tools/simpower.js to be worth about one energy.
// atk/hp are added to the card; rx riders are added to its abilities.
// Some cards with many abilities moved one ability from the base card to the upgrade, and their base cost dropped by 1
// (cyclops, behemoth, hunterk, ancientred). Upgrades never lower the cost.
const UPG={zizhong:{atk:1,hp:3},yinliang:{atk:1,hp:2},jiaoren:{atk:1,hp:2},minfu:{atk:1,hp:3},caiji:{atk:1,hp:2},mumin:{atk:1,hp:2},militia:{atk:1,hp:2,rx:['pv:fear:2']},archer:{hp:1,rx:['pv:mark:2']},pike:{atk:1,hp:3,rx:['gs:shield:2']},sword:{atk:1,hp:3},monk:{hp:1,rx:['gn:shield:1']},paladin:{atk:1,hp:4,rx:['gs:holy:1']},angel:{atk:1,hp:5,rx:['gn:str:2']},judge:{rx:['sg:allies:shield:1']},warbanner:{rx:['sg:allies:guard:1']},nskel:{hp:2,rx:['ga:curse:1']},ghost:{atk:1,hp:2},zombie:{atk:1,hp:3,rx:['pv:poison:2']},vamp:{hp:1,rx:['gs:regen:2']},nlich:{atk:1,hp:1},dknight:{rx:['ga:fear:1']},bdragon:{atk:1,hp:6,rx:['ga:curse:2']},plaguelord:{hp:2,rx:['ga:poison:1']},harvest:{rx:['sg:cmd:curse:2']},dreadking:{rx:['sg:allies:insp:1']},ngob:{rx:['ga:burn:1']},orcth:{hp:1,rx:['gs:rage:2']},wolfr:{atk:1,hp:4,rx:['pv:mark:2']},nogre:{hp:1,rx:['gs:str:1']},roc:{hp:1,rx:['pv:frozen:2']},magma:{atk:1,hp:6,rx:['gs:splash:1']},detonate:{rx:['sg:cmd:sunder:2']},cyclops:{rx:['gs:splash:1']},behemoth:{atk:1,hp:4,rx:['gs:splash:1']},hunterk:{atk:2,hp:3,rx:['gc:mark:1']},whelp:{hp:2,rx:['gs:insp:1']},firedrake:{atk:1,hp:3,rx:['gs:splash:1']},frostw:{atk:1,hp:4},bronzed:{atk:1,hp:6,rx:['gs:shield:2']},greendr:{atk:1,hp:6,rx:['gs:splash:1']},golddr:{hp:4,rx:['gn:insp:1']},ancientred:{atk:1,hp:6,rx:['ga:poison:1']},breath:{rx:['sg:cmd:burn:2']},dragonroar:{rx:['sg:enemies:mark:1']},dragonrage:{rx:['sg:allies:guard:1']},wingbuffet:{rx:['sg:T:mark:2']},dwarfw:{hp:1,rx:['gs:shield:1']},axeman:{atk:1,hp:4,rx:['ga:sunder:1']},xbow:{hp:2},smith:{hp:2,rx:['gn:guard:1']},runep:{hp:2},irong:{atk:2,hp:8,rx:['gs:shield:2']},mking:{hp:3,rx:['ga:frozen:1']},rgolem:{atk:2,hp:9},forge:{rx:['sg:T:shield:4']},runestorm:{rx:['sg:allies:guard:1']},elfarch:{rx:['ga:mark:1']},dryad:{hp:4},fwolf:{hp:1,rx:['ga:poison:1']},druid:{hp:1,rx:['gn:regen:1']},unicorn:{atk:1,hp:3},treant:{atk:1,hp:6,rx:['gs:regen:2']},ancientt:{atk:1,hp:7,rx:['gn:regen:2']},elfking:{atk:1,hp:3,rx:['ga:mark:1']},fqueen:{rx:['sg:allies:guard:1']},thorns:{rx:['sg:enemies:poison:1']},griffin:{atk:1,hp:3},knight:{atk:4,hp:12}};
// Final stats measured with tools/simpower.js: each card is compared by adding the same total energy of it to a starting deck
// and simulating fights, so a high-cost card must beat several cheap cards that give more bodies and more combo triggers.
const STATFIX={angel:{cost:8},bdragon:{cost:7},magma:{cost:7,hp:25},greendr:{cost:8},golddr:{cost:8,hp:32},ancientt:{cost:7,hp:29},cyclops:{cost:6},behemoth:{cost:7},hunterk:{cost:6},ancientred:{cost:8},xbow:{cost:5},axeman:{atk:4,hp:12},knight:{atk:10,hp:27},archmage:{cost:7},mking:{atk:6,hp:23},nogre:{atk:3,hp:9},elemental:{atk:8,hp:19},hexer:{cost:4},dwarfw:{cost:3},militia:{atk:2,hp:2},herbal:{cost:5},irong:{atk:5,hp:24},runep:{atk:1,hp:6},nlich:{atk:2,hp:5},ngob:{atk:3,hp:2},chaosd:{atk:5,hp:19},fgiant:{atk:3,hp:13},whelp:{atk:3,hp:16},roc:{atk:2,hp:10},vamp:{atk:2,hp:10},monk:{atk:2,hp:6},chaplain:{atk:2,hp:6}};

/* ================= SYNERGY WEB =================
 Every card should both feed and use statuses, so cards link into one web.
 TAGFIX records statuses a card's own effect already gives or uses; RX adds small riders
 (k: ga = attack applies, gs = arrives with, gn = arrival gives neighbours, pv = bonus vs target status,
 pb = bonus while carrying status, sg = spell also gives, rf = spell refunds 1 energy if status present). */
const TAGFIX={angel:{g:['holy','shield']},dragonrage:{g:['str','shield']},fqueen:{g:['regen','insp']},rgolem:{g:['guard']},paladin:{g:['shield']},magma:{g:['burn']},mking:{g:['frozen']},thorns:{g:['poison','mark']},breath:{g:['burn']},nskel:{g:['curse']},ngob:{g:['burn','oil']},whelp:{g:['str']},axeman:{g:['guard']},runep:{g:['sunder']},runestorm:{g:['sunder']},unicorn:{g:['regen','shield']},druid:{g:['str','regen','water']},bdragon:{g:['curse','poison']},nlich:{g:['poison']},dread:{g:['curse']},rally:{g:['insp']},iceplain:{g:['ice']},oilpot:{g:['oil']},flood:{g:['water']},rain:{g:['water']},mire:{g:['swamp']},firewall:{g:['burn']},fire:{p:['oil']},spark:{p:['water']},behemoth:{g:['rage']},wingbuffet:{g:['weak']},frost:{p:['water']}};
const RX={
 militia:['ga:fear:1'],sword:['ga:sunder:1'],judge:['sg:T:sunder:2'],griffin:['ga:fear:1'],knight:['gs:str:2'],ghost:['ga:curse:1'],harvest:['sg:T:fear:1'],dknight:['ga:curse:1'],
 wolfr:['ga:mark:1'],roc:['ga:frozen:1'],detonate:['sg:lowest:str:2'],plaguelord:['ga:burn:1'],hunterk:['ga:sunder:1'],bronzed:['gn:regen:1'],ancientred:['gs:splash:1'],
 wingbuffet:['rb:sunder:T:weak:1'],dragonroar:['rb:mark:cmd:sunder:1'],xbow:['ga:sunder:1'],irong:['gs:guard:2'],ancientt:['ga:poison:1'],djinn:['gs:splash:1'],cyclops:[],chaosd:['pv:frozen:3','gs:splash:1'],dragonrage:['sg:allies:splash:1'],forge:['sg:T:splash:1'],behemoth:['gc:burn:2'],whelp:['gca:insp:1'],rgolem:['gca:guard:1','gs:splash:1'],elfking:['gs:shield:2'],
 icebreak:['sg:allies:guard:1'],volleyp:['sg:lowest:rage:2'],shieldbash:['sg:cmd:mark:1'],miasma:['sg:lowest:regen:2'],doom:['sg:cmd:fear:1'],bloom:['sg:lowest:shield:2'],sweep:['sg:enemies:weak:1'],
 warhound:['pb:shield:2'],merc:['pv:frozen:2','gs:poison:4'],viper:['pv:burn:2'],drummer:['pv:fear:2'],acolyte:['pv:curse:2','gs:poison:2'],shieldb:['pv:mark:2'],sprite:['pv:sunder:2'],brazier:['pv:poison:2'],hexer:['pv:fear:2'],
 assassin:['pb:insp:2'],alchem:['pb:regen:2'],fgiant:['pv:sunder:2'],chaplain:['pv:curse:2'],berserk:['pv:burn:2'],witch:['pv:burn:2'],scout:['pv:frozen:2'],elemental:['pv:poison:2'],warlord:['pv:fear:2','gn:splash:1'],
 nightm:['pb:str:2'],archmage:['pb:shield:2'],herbal:['pv:poison:2'],
 dreadking:['rb:insp:enemiesc:curse:1'],arrow:['rb:shield:T:dmg:2'],heal:['rb:poison:T:heal:2'],bless:['rb:fear:allies:shield:1'],frost:['rb:sunder:T:frozen:1'],stone:['rb:frozen:T:guard:1'],shatter:['rb:frozen:T:sunder:1'],flare:['rb:shield:cmd:sunder:1'],dread:['rb:insp:T:curse:1'],fire:['rb:poison:T:burn:1'],plague:['rb:burn:cmd:poison:1'],hex:['rb:fear:T:curse:1'],sanct:['rb:curse:hero:heal:1'],chain:['rb:frozen:enemies:dmg:1'],mire:['rb:burn:cmd:poison:1'],iceplain:['rb:sunder:cmd:frozen:1'],ember:['rb:poison:cmd:burn:1'],blizzard:['rb:sunder:enemies:dmg:1'],apoc:['rb:insp:cmd:curse:1'],rally:['rb:fear:lowest:str:1'],whirl:['rb:rage:T:str:1'],
 thunder:['sg:enemies:sunder:1','rb:frozen:cmd:sunder:1'],haste:['sg:lowest:str:1','rb:frozen:lowest:guard:1'],regroup:['sg:lowest:guard:1'],ambush:['sg:cmd:mark:1','rb:fear:cmd:mark:1'],redeploy:['sg:T:shield:1','rb:holy:T:shield:1'],rain:['rb:frozen:cmd:sunder:1'],oilpot:['rb:burn:cmd:burn:1'],flood:['rb:frozen:cmd:sunder:1'],firewall:['rb:guard:lowest:shield:1'],muster:['sg:lowest:insp:1','rb:str:lowest:guard:1']};
const SURFN={water:'水',oil:'油',swamp:'毒沼',ice:'冰面',elec:'电'};
const stPh=(s,n)=>ST[s].mode==='turns'||ST[s].mode==='flag'||ST[s].one?(s==='weak'?`${n} 回合${ST[s].n}`:ST[s].n):`${n} 层${ST[s].n}`;
const RXW={T:'目标再获得',cmd:'敌方首领获得',lowest:'生命最低的友军获得',allies:'所有友军获得',enemies:'所有敌方单位获得'};
function rxText(r,d){const [k,a,b,c]=r.split(':');const sp=x=>/^\d/.test(x)?' '+x:x;
 if(k==='ga')return `攻击施加${sp(stPh(a,+b))}`;if(k==='gs')return `上场获得${sp(stPh(a,+b))}`;if(k==='gn')return `上场：同排相邻友军获得${sp(stPh(a,+b))}`;
 if(k==='pv')return `攻击带${ST[a].n}的目标伤害 +${b}`;if(k==='gc')return `场上每有一个带${ST[a].n}的敌人（含首领），攻击 +${b}`;if(k==='gca')return `场上每有一个带${ST[a].n}的其他友军，攻击 +${b}`;if(k==='pb')return `自身带${ST[a].n}时攻击 +${b}`;
 if(k==='sg')return `${RXW[a]}${sp(stPh(b,+c))}`;
 if(k==='rb')return rbText(a,b,c,+r.split(':')[4],d);if(k==='rf')return ST[a].g?`有友军带${ST[a].n}时费用 -1`:(d&&d.tgt==='enemy'?`目标带${ST[a].n}时费用 -1`:`有敌人（含首领）带${ST[a].n}时费用 -1`);return ''}
// Stack bonus (rider 'rb'): the spell does more for every stack of a status, so stacks keep mattering.
const RBMAX=4,RBW={T:'目标',cmd:'敌方首领',allies:'所有友军',lowest:'生命最低的友军',enemies:'所有敌方单位',enemiesc:'所有敌人（含首领）',hero:'你的英雄'};
function rbSrc(x,d){return ST[x].g?'你的友军身上':(d&&d.tgt==='enemy'?'目标身上':'敌人（含首领）身上')}
function rbText(x,w,what,n,d){const um=ST[x].mode==='turns'||ST[x].mode==='flag'||ST[x].one;const tgtE=!ST[x].g&&d&&d.tgt==='enemy';const head=um?(ST[x].g?`每有 1 个带${ST[x].n}的友军`:tgtE?`目标带${ST[x].n}时`:`每有 1 个带${ST[x].n}的敌人（含首领）`):`${rbSrc(x,d)}每有 1 层${ST[x].n}`;const eff=what==='dmg'?`受到 ${n} 点额外伤害`:what==='heal'?`额外回复 ${n} 点`:`额外获得${/^\d/.test(stPh(what,n))?' ':''}${stPh(what,n)}`;return `${head}，${what==='dmg'||what==='heal'?'':'下回合开始时'}${RBW[w]}${eff}`}
function rbCount(x,d,T){const B=S.battle;const cnt=u=>u&&u.hp>0?(ST[x].mode==='turns'||ST[x].one||ST[x].mode==='flag'?(stN(u,x)?1:0):stN(u,x)):0;
 if(ST[x].g)return B.p.reduce((a,u)=>a+cnt(u),0);if(d.tgt==='enemy'&&T&&T!=='hero')return cnt(T);return [...B.e,B.cmd].reduce((a,u)=>a+cnt(u),0)}
const rxOf=id=>{const d=(id&&CARDS[id])||CARDS[baseOf(id||'')];return d&&d.rx||[]};
Object.entries(CARDS).forEach(([k,d])=>{const f=TAGFIX[k];d.give=[...new Set([...(d.give||[]),...(f&&f.g||[])])];d.pay=[...new Set([...(d.pay||[]),...(f&&f.p||[])])];
 const rx=RX[k];if(!rx)return;d.rx=rx;rx.forEach(r=>{const [kk,a,b,c4]=r.split(':');const st=kk==='sg'?b:a;if(['ga','gs','gn','sg'].includes(kk))d.give.push(st);else d.pay.push(st);if(kk==='rb'&&ST[c4])d.give.push(c4)});d.give=[...new Set(d.give)];d.pay=[...new Set(d.pay)];
 const t=rx.map(r=>rxText(r,d)).join('；');if(d.t==='unit')d.ef=(d.ef?d.ef+'；':'')+t;else d.txt=(d.txt?d.txt+'；':'')+t});
['elemental','firedrake','sprite','xbow'].forEach(k=>{const d=CARDS[k];if(d){d.ef=(d.ef?d.ef+'；':'')+'在场时，冰与火在同一目标相遇会引发蒸汽爆裂（5 + 燃烧层数伤害）';d.pay=[...new Set([...(d.pay||[]),'frozen','burn'])]}});
// Economy v5.9: base income 5 and every card costs 1 more than its listed design cost, so no card is free
// and one energy point weighs less. 1-cost units are line fillers and must be very weak: they arrive with
// 2 turns of weakness on themselves.
Object.keys(CARDS).forEach(k=>{const c=CARDS[k];if((c.t==='unit'||c.t==='spell')&&!c.skill&&!c.bossOnly)c.cost+=1});
// Measured final stats (see STATFIX) are applied last, after every general cost and body rule.
Object.entries(STATFIX).forEach(([k,f])=>{if(CARDS[k])Object.assign(CARDS[k],f)});
// Cost spread (v5.36): big units 7->6 and some 5->6, cheap units 4->3 (3-cost units fill 5 = 2+3 and 6 = 3+3), two 1-cost units that poison themselves when played (a bare 1-cost body is too strong). Base stats before the no-morale bonus, scaled by cost.
const COSTFIX={yunliang:{cost:2,atk:1,hp:6},tuntian:{cost:3,atk:2,hp:8},junxu:{cost:5,atk:2,hp:12,ranged:1},zizhong:{cost:3,atk:1,hp:10},yinliang:{cost:3,atk:2,hp:8},jiaoren:{cost:3,atk:2,hp:8},minfu:{cost:3,atk:1,hp:10},caiji:{cost:3,atk:2,hp:8},mumin:{cost:3,atk:2,hp:8},pestsp:{cost:3,atk:2,hp:9},herosoul:{cost:3,atk:2,hp:9},firekid:{cost:0,atk:0,hp:1,ranged:1},whelp:{cost:3,atk:2,hp:10},dknight:{cost:6,atk:5,hp:15},plaguelord:{cost:6,atk:3,hp:11},frostw:{cost:6,atk:3,hp:15},bronzed:{cost:6,atk:3,hp:17},elfking:{cost:6,atk:4,hp:9},nightm:{cost:6,atk:4,hp:11},warlord:{cost:6,atk:4,hp:13},griffin:{cost:6,atk:5,hp:13},firedrake:{cost:6,atk:5,hp:18},unicorn:{cost:6,atk:4,hp:17},berserk:{cost:6,atk:6,hp:13},archer:{cost:3,atk:1,hp:3},orcth:{cost:3,atk:2,hp:2},hexer:{cost:3,atk:2,hp:3},witch:{cost:3,atk:2,hp:6},assassin:{cost:3,atk:3,hp:4},acolyte:{cost:1,atk:1,hp:2},merc:{cost:1,atk:2,hp:2}};
Object.entries(COSTFIX).forEach(([k,f])=>{if(CARDS[k])Object.assign(CARDS[k],f)});
// Starter faction units are plain bodies until upgraded (his words: low-level cards as blank as possible;
// their abilities move to the upgrade, and the unupgraded card may be below the usual value).
const SIMPLE=['militia','pike','archer','nskel','zombie','ghost','whelp','firedrake','dwarfw','axeman','xbow','elfarch','dryad','fwolf','ngob','wolfr','orcth'];
SIMPLE.forEach(k=>{const d=CARDS[k];if(!d)return;d.rx0=d.rx||[];d.give0=d.give||[];d.pay0=d.pay||[];d.ef0=d.ef;d.el0=d.el;d.rx=[];d.give=[];d.pay=[];d.ef='';delete d.el;d.simple=1});
// Units that make no morale fight harder: +1 attack and +cost health (the sim with expensive cards to spend on showed morale was undervalued; 2x cost also eases board holding).
Object.entries(CARDS).forEach(([k,c])=>{if(c.t==='unit'&&!c.mana&&!c.bossOnly&&!k.startsWith('sk:')){c.atk+=1;c.hp+=2*c.cost}});
const FILLERS=['warhound','viper','drummer','acolyte','merc'];
// No 1-cost line fillers: these cheap units cost as much as any other common unit (the economy's +1),
// so they need no self-debuff. Should a 1-cost unit ever return, it must carry a debuff on itself and produce no energy.
for(const k in UPC)delete UPC[k];

// Carrying energy over is an ability, not a default: only while one of these units is on your battlefield does half your unspent energy (at most 3) carry to the next turn.
const STORE_TXT='屯粮：在场时，回合结束没用完的粮草留一半到下回合';
['monk','nlich','bronzed','smith','druid','drummer','archmage'].forEach(k=>{const c=CARDS[k];if(c){c.store=1;c.ef=(c.ef?c.ef+'；':'')+STORE_TXT}});
function canStore(B){return B.p.some(u=>u&&u.hp>0&&CARDS[u.id]&&CARDS[u.id].store)}
function manaOf(u){const d=CARDS[u.id];return d&&d.mana&&u.hp>0?d.mana:0}
function fieldMana(B){let t=0;B.p.forEach((u,i)=>{if(u&&B.p.indexOf(u)===i)t+=manaOf(u)});return t}
// Enemy units are built to last: each one is a problem to solve, not a speed bump.
const MCOST={ytdao:3,zhoucang:4,xiyuan:3,xianzhen:5,rabble:1,goblin:2,wolf:2,skel:2,harpy:2,darch:2,orc:3,troll:4,ogre:5,lich:4,dragon:7,scorp:2,mummy:3,worm:5,nomad:2,wraith:3,imp:2,hound:3,firelem:4,demon:5,golem:5,colossus:6,gatekeeper:7,pitlord:6};
const MMANA={goblin:1,skel:1,darch:1,nomad:1,imp:1,mummy:1,wraith:1,lich:2};
Object.entries(MON).forEach(([k,m])=>{if(MCOST[k]>=3)m.atk+=1;if(k!=='rabble')m.hp=Math.round(m.hp*(m.wide?1.5:2));if(!m.wide&&m.cost>=3)m.armor=(m.armor||0)+1;m.cost=(MCOST[k]||3)+1;m.mana=MMANA[k]||0});
// ---- emoji icons (replace single-character glyphs) ----
const EMO_C={"rally2":"🚩","goldarr":"🛡️","soulbite":"👻","corpsetide":"🧟","howl2":"🐺","crush":"🔨","fortify2":"🏰","coldiron":"🧊","springrain":"🌧️","renew":"🌳","yunliang":"🛒","tuntian":"🌾","junxu":"📦","zizhong":"🛞","yinliang":"⚱️","jiaoren":"🧜","minfu":"🎒","caiji":"🌿","mumin":"🐑","firewall": "🔥|🧱", "rain": "🌧️", "militia": "🪖", "pike": "🔱", "archer": "🏹", "sword": "⚔️", "monk": "🧘", "judge": "⚖️", "griffin":"🐎|☁️", "knight": "🏇", "angel": "👸|☁️", "nskel": "💀", "zombie": "🧟", "ghost": "👻", "vamp": "🧟|🩸", "nlich": "🏺|🐛", "harvest": "⛓️", "dknight": "💀|⚔️", "bdragon":"🐍|☠️", "ngob": "🐎|🔥", "wolfr":"🐺|🏇", "orcth": "🪨", "nogre": "👹", "roc":"🦅|⚡", "cyclops": "🏃|☀️", "detonate": "💥", "behemoth": "🐗", "paladin": "🛡️", "warbanner": "🚩", "plaguelord": "🦠", "dreadking": "👻|🏮", "magma": "🌋|🐕", "hunterk": "🦅|🏹", "whelp":"🐲|🥚", "firedrake":"🐉|🔥", "frostw":"🐉|❄️", "bronzed":"🐉|🛡️", "breath": "🌬️", "greendr":"🐉|🧪", "golddr":"🐲|👑", "ancientred":"🐉|🕯️", "dragonrage": "💢", "dwarfw": "⛏️", "axeman": "🪓", "xbow": "🎯", "smith": "🔨", "runep": "📜|⚡", "forge": "⚒️", "irong": "🛡️|⚔️", "rgolem": "🎎|⚙️", "mking": "🌊|❄️", "runestorm": "⚙️|💥", "elfarch": "🏹|🌿", "dryad": "🌿", "fwolf":"🐺|🌿", "druid": "🌧️", "unicorn": "🦌|✨", "thorns": "🌵", "treant": "🌳", "ancientt": "🌲", "fqueen": "🌺", "elfking": "🏹|☀️", "warhound": "🐕", "merc": "🔪", "viper": "🐍", "drummer": "🥁", "acolyte": "🕯️", "shieldb": "🛡️", "sprite": "🧊", "brazier": "🔥", "hexer": "🔮", "assassin": "🗡️", "alchem": "⚗️", "fgiant": "❄️|💪", "chaplain": "📿", "berserk": "💢", "witch": "🧪", "scout": "🧭", "elemental": "🌪️", "warlord": "🎖️", "nightm": "🌫️|👁️", "chaosd":"🌫️|🌀", "archmage": "🧓|☯️", "regroup": "🔄", "ambush": "🌾", "redeploy": "↕️", "arrow": "✨", "heal": "💚", "herbal": "🌱", "haste": "💨", "bless": "🙏", "frost": "🧊", "stone": "🔔", "shatter": "🔨", "flare": "🏮", "dread": "😱", "fire": "🔥|✨", "plague": "☠️|💨", "hex": "🕸️", "toxfire": "🧨", "rally": "📯", "muster": "🎺", "sanct": "✨|🛡️", "chain": "⚡", "blizzard": "🌨️", "thunder": "🌩️", "apoc": "☄️"};const EMO_M={"goblin": "🔪", "wolf": "🐺", "skel": "💀", "harpy": "🦉", "darch": "🏹", "orc": "👹", "troll": "🐻", "ogre": "👹", "lich": "🧓|💀", "dragon":"🐉|🌑", "scorp": "🦂", "mummy": "⚰️", "worm": "🪱", "nomad": "🐎", "wraith": "👻", "imp": "😈", "hound": "🐕|🔥", "firelem": "🐦|🔥", "demon": "👺", "golem": "💪", "colossus": "🗿", "gatekeeper": "🚪", "pitlord": "🐎|⚔️"};
Object.assign(EMO_C,{whirl:'🪓',oilpot:'🛢️',wingbuffet:'🪽',dragonroar:'🗯️',mire:'🫧',flood:'🌊',iceplain:'❄️',ember:'🔥',djinn:'🌪️',titan:'🪨',icebreak:'🧊',volleyp:'🎯',shieldbash:'🛡️',spark:'🌩️',miasma:'🌫️',doom:'☠️',bloom:'🌹',sweep:'🌀'});EMO_M.rabble='👥';Object.assign(EMO_M,{ytdao:'☯️',zhoucang:'🧔',xiyuan:'💂',xianzhen:'🛡️'});
Object.keys(EMO_C).forEach(k=>{if(CARDS[k])CARDS[k].ch=EMO_C[k]});Object.keys(EMO_M).forEach(k=>{if(MON[k])MON[k].ch=EMO_M[k]});
const KW=d=>[d.wide?'大型':'',d.armor?'坚韧'+d.armor:'',d.ranged?'远程':'',d.flying?'飞行':'',d.charge?'冲锋':'',d.pray?'祈祷':'',d.drain?'吸血':''].filter(Boolean).join(' · ');
const KWHELP={'大型':'占据相邻两条战线的前排；同时攻击两条战线，两条战线的敌人也都能打它','坚韧':'单位天生的属性，受到的每次伤害减少该数值，不会消失','远程':'攻击对面单位时不受反击','飞行':'越过前排，直接攻击对面后排；后排空了就打首领或英雄','冲锋':'上场当回合即可攻击','再生':'回合开始回复等于层数的生命','祈祷':'每回合开始时英雄回复 1 点生命','吸血':'造成伤害时为自己回复等量生命'};
// Experience restarts each chapter: the k-th level-up of a chapter needs 10+20k XP in that chapter, and fights pay more
// XP in later chapters so the combos still to learn fit in the chapter's fights (all of them before the last battle).
const lvNeed=k=>10+20*k;const FIGHT_XP=[10,17,20];
// Going to the next chapter keeps the first 60% of the combos learned (the hero's level follows); the rest are learned again.
const RX_KEEP=0.6;

/* ================= CHAPTERS ================= */
const mk=list=>{let id=0;return list.map(([x,y,type,extra])=>({id:id++,x,y,type,...(extra||{})}))};
const CHAPTERS=[
{name:'第一章 · 黄巾之乱',short:'第一章',theme:'th1',limit:60,cmdBase:16,cmdPer:4,growth:w=>Math.min(2,Math.floor((w-1)/2)),start:[1,2],gold:350,
 terrain:[
 "..f...m....w....",
 "......m.f..w..f.",
 "..f...m....w....",
 "mmm.mmm..f.w....",
 ".f....m....w.f..",
 "......m....w....",
 "mm.mmmm....w....",
 "......m.f..w....",
 "..f...m.........",
 "m.mmmmm..f.w..f.",
 ".f.........w....",
 "......m....w...."],
 boss:{n:'天公将军张角',power:'bolt',dmg:2,armor:1,immune:[],brk:{n:'黄天当立',ic:'⛈️',dmg:4},desc:'弱点：诅咒削弱天雷。格挡 1。每回合降下天雷，你的英雄和场上每个单位都受到伤害，从 2 点起每四回合 +1；近战攻击他会受到反击，被恐惧时不反击（同一次攻击带来的恐惧挡不住这次反击），但天雷照降；冻僵时整个回合什么都不做。'},
 objs:()=>mk([
  [1,1,'town'],
  [14,10,'castle',{key:'boss',name:'广宗城',army:['golem','orc','darch','troll','harpy','ogre','orc'],cmd:165,boss:1}],
  [4,1,'mine'],[1,8,'mine'],[8,3,'mine'],[10,9,'mine'],[13,11,'mine'],
  [0,5,'chest'],[3,10,'chest'],[10,0,'chest'],[7,11,'chest'],[12,0,'chest'],[15,11,'chest'],
  [2,11,'shrine'],[9,7,'shrine'],[12,4,'shrine'],[3,5,'well'],[7,8,'well'],
  [0,11,'altar',{kind:'energy'}],[15,6,'altar',{kind:'hp'}],
  [7,6,'portal',{key:'pt1',req:'pass1'}],[12,10,'portal',{key:'pt2',req:'bridge'}],
  [11,8,'gate',{key:'bridge',name:'漳水桥',needStep:4,lock:'桥被张角的符水结界封住了。完成主线、取回照妖宝镜后，结界才会消散。'}],
  [0,2,'npc',{key:'elder',name:'张世平',ch:'👴',line:'将军，我们的马匹和钱粮都愿意献给义军。'}],
  [9,1,'npc',{key:'hermit',name:'卢植',ch:'🧓',line:'张角的妖术只有宝镜能破。'}],
  [3,8,'npc',{key:'miner',name:'苏双',ch:'👷',line:'金子不会自己跑进你的口袋。'}],
  [10,11,'item',{key:'relic',name:'照妖宝镜',ch:'🏆'}],
  [3,3,'monster',{key:'goblins',name:'涿县外营',army:['goblin','goblin','goblin']}],
  [1,9,'monster',{key:'vanguard',name:'大兴山',army:['dragon','ytdao','troll','ogre'],elite:1}],
  [2,6,'monster',{key:'wolves',name:'青州城下',army:['wolf','goblin','goblin']}],
  [5,10,'monster',{name:'颍川古冢',army:['skel','skel','goblin']}],
  [6,10,'monster',{key:'pass1',name:'长社关',army:['golem','orc','darch','goblin']}],
  [8,5,'monster',{name:'宛城斥候',army:['orc','wolf','darch']}],
  [7,2,'monster',{name:'卧牛山',army:['zhoucang','harpy','goblin','goblin'],elite:1}],
  [9,11,'monster',{name:'下曲阳',army:['skel','skel','skel','darch']}],
  [10,10,'monster',{name:'曲阳桥头',army:['troll','wolf','goblin']}],
  [13,2,'monster',{name:'汝南营',army:['orc','orc','darch']}],
  [14,5,'monster',{name:'西华寨',army:['ogre','orc','darch']}],
  [14,8,'monster',{name:'地公坛',army:['lich','skel','skel']}],
  [15,0,'monster',{key:'bdragon1',name:'黑山',army:['dragon','harpy'],elite:1}],
  [10,2,'npc',{key:'veteran',name:'皇甫嵩',ch:'💂',line:'黑山上盘踞着一条黑龙，张燕那伙贼就靠它称霸太行。'}],
 ]),
 intro:[['旁白', '中平元年，张角以《太平要术》聚众三十六方，头裹黄巾，号称“苍天已死，黄天当立”。各路主公纷纷起兵讨贼。'], ['你', '我军初到涿县。马商张世平就在城南，先去问问。东边的长社关和漳水上的桥，迟早要拿下来。']],
 outro:[['旁白', '张角病死在广宗城中，黄巾大势已去。临终前他望着洛阳的方向冷笑：“宫中那些阉人……比我更可怕。”'], ['你', '洛阳？看来乱世才刚刚开始。']],
 main:[
  {k:'talk',npc:'elder',t:'拜访张世平',d:'到城堡南边，与马商张世平交谈。',reward:{relicKey:'phoenix'},done:[['张世平', '这根凤凰翎是我家祖传的宝物，请将军收下。战败时它能让您复活一次，但用过就会化为灰烬。'], ['张世平', '涿县外营和青州城下的黄巾天天来抢粮，求将军先赶走他们！']]},
  {k:'defeat',targets:['goblins','wolves'],t:'保卫涿县',d:'消灭城堡附近的涿县外营和青州城下的黄巾。',reward:{gold:150},done:[['张世平', '太好了！再往南，黄巾先锋程远志堵住了大兴山的山口。幸好祝融夫人昨晚到了，她愿意助将军一战。'], ['张世平', '过了山口是颍川古冢，再往东就是长社关。听说关后驻着中郎将卢植，他知道张角妖术的秘密。']]},
  {k:'talk',npc:'hermit',t:'寻找卢植',d:'向南击败大兴山的程远志，经颍川古冢、长社关进入中部，找到北边的卢植。',reward:{relicKey:'jiding'},done:[['卢植', '张角用符水结界封住了漳水上的桥。中部东南角的古墓里有一面照妖宝镜，能破他的妖术。']]},
  {k:'fetch',items:['relic'],giver:'hermit',t:'取回照妖宝镜',d:'到中部东南角取回照妖宝镜，交给卢植。',reward:{maxHp:5,xp:20,relicKey:'seer'},done:[['卢植', '宝镜照处，结界消散，漳水桥已经可以通行。'], ['卢植', '再带上这道天眼符吧。有了它，你能看清每个敌人下回合会造成多少伤害，以及敌方援军会从哪里进场。'], ['旁白', '你感到一股暖流，生命上限 +5。']]},
  {k:'boss',t:'击败张角',d:'过桥进入东部，攻入东南角的广宗城，击败天公将军张角。'},
 ],
 side:[{id:'mines',giver:'miner',k:'mines',t:'金矿争夺',d:'占领地图上全部 5 座金矿。',reward:{gold:250,xp:15,relic:1},offer:[['苏双', '这一带有五座金矿，黄巾作乱后全荒废了。将军要是能都拿下，我们有一件祖传的宝物相赠。']],done:[['苏双', '五座矿都开工了！这件宝物请收下。']]},
  {id:'blackdragon',giver:'veteran',k:'defeat',targets:['bdragon1'],t:'黑山屠龙',d:'过河后到地图东北角，击败黑山的张燕和他的黑龙。',reward:{gold:300,xp:25,relic:1},offer:[['皇甫嵩', '黑山贼帅张燕驯服了一条黑龙，盘踞在东北角的山顶。'], ['皇甫嵩', '它浑身鳞甲，还能飞越前排。将军若能除掉它，我把先帝赐的宝物送给您。']],done:[['皇甫嵩', '张燕败走，黑龙也没了靠山！太行一带可以安宁了。这件宝物请收下。']]}],
},
{name:'第二章 · 十常侍之乱',short:'第二章',theme:'th2',limit:60,cmdBase:24,cmdPer:5,growth:w=>Math.min(3,Math.floor((w-1)/2)),start:[2,10],gold:500,
 terrain:[
 "....f.....w.....",
 ".f........w..f..",
 "...f......w.....",
 "......f...w.....",
 "............f...",
 ".f..f.....w.....",
 "..........w..f..",
 "mmmm.mmmmmw.....",
 "..f.......w.....",
 "......f...w.f...",
 "..........w.....",
 "....f.....w....."],
 boss:{n:'中常侍张让',power:'raise',dmg:2,armor:2,immune:['poison'],brk:{n:'矫诏夺权',ic:'📜',dmg:5},seq:['skel','nomad','skel','xiyuan','mummy','skel','nomad','skel','colossus','wraith','mummy'],loop:5,desc:'弱点：冻僵时整个回合什么都不做，不施法也不唤起骸骨兵；诅咒削弱死亡之触。格挡 2，免疫中毒。每回合施放死亡之触，你的英雄和场上每个单位都受到伤害，从 2 点起每四回合 +1，并在空战线唤起骸骨兵。近战攻击他会受到反击，被恐惧时不反击（同一次攻击带来的恐惧挡不住这次反击），但技能照放。'},
 objs:()=>mk([
  [1,10,'town'],
  [14,1,'castle',{key:'boss',name:'嘉德殿',army:['colossus','xiyuan','mummy','nomad','wraith','lich','xiyuan','lich'],cmd:200,boss:1}],
  [5,9,'mine'],[8,11,'mine'],[2,4,'mine'],[8,5,'mine'],[12,10,'mine'],
  [0,11,'chest'],[9,8,'chest'],[5,1,'chest'],[7,3,'chest'],[14,11,'chest'],[15,3,'chest'],
  [3,2,'shrine'],[13,10,'shrine'],[3,9,'well'],[1,2,'well'],
  [0,5,'altar',{kind:'energy'}],[15,5,'altar',{kind:'hp'}],
  [5,5,'portal',{key:'pt1',req:'worms'}],[12,5,'portal',{key:'pt2',req:'seal'}],
  [10,4,'gate',{key:'seal',name:'青琐门',needStep:3,lock:'青琐门被十常侍的禁咒封住。点亮三处镇物后，禁咒才会解除。'}],
  [0,8,'npc',{key:'caravan',name:'王允',ch:'🧕',line:'宫中的事，隔墙有耳。'}],
  [8,9,'npc',{key:'astro',name:'管辂',ch:'🔭',line:'星辰从不说谎。'}],
  [7,10,'obelisk',{key:'ob1',name:'南宫铜驼'}],[0,0,'obelisk',{key:'ob2',name:'北邙石碑'}],[9,0,'obelisk',{key:'ob3',name:'太学石经'}],
  [9,6,'item',{key:'starmap',name:'河图残卷',ch:'🗺️'}],
  [6,8,'monster',{name:'西园',army:['scorp','scorp','goblin']}],
  [2,8,'monster',{name:'北邙山陵',army:['mummy','scorp','scorp']}],
  [4,7,'monster',{key:'worms',name:'孟津渡',army:['colossus','xiyuan','nomad']}],
  [6,4,'monster',{name:'永乐宫',army:['wraith','wraith','scorp']}],
  [2,6,'monster',{name:'上林苑',army:['nomad','nomad','mummy']}],
  [8,1,'monster',{name:'白马寺',army:['xiyuan','mummy','wraith','nomad'],elite:1,immune:['burn']}],
  [9,3,'monster',{name:'平乐观',army:['scorp','nomad','wraith']}],
  [13,2,'monster',{name:'北宫',army:['lich','mummy','mummy'],immune:['poison']}],
  [12,7,'monster',{name:'黄门北寺',army:['worm','wraith','lich']}],
  [15,9,'monster',{name:'小平津',army:['worm','xiyuan','nomad'],elite:1}],
 ]),
 intro:[['旁白', '大将军何进被十常侍诱入宫中杀害。洛阳城内阴风四起，宦官们用禁术驱使亡灵，夜里有冤魂在宫墙下游荡。'], ['你', '北边的邙山只有一个缺口，东边的洛水上也只有一处能过。先去找司徒王允问问。']],
 outro:[['中常侍张让', '你们杀了我们……可西凉的董卓已经进京，他会把你们全部碾成齑粉！'], ['旁白', '张让投河而死，天子流落北邙。远处，西凉铁骑的烟尘遮住了天空。']],
 main:[
  {k:'talk',npc:'caravan',t:'拜访王允',d:'与西边的司徒王允交谈。',done:[['王允', '邙山唯一的缺口被孟津渡的贼兵堵死了！清掉它，北边的路才能通。']]},
  {k:'defeat',targets:['worms'],t:'夺取孟津渡',d:'消灭堵在邙山缺口的孟津渡守军。',reward:{gold:200,relicKey:'jiding'},done:[['王允', '路通了！十常侍在青琐门下了禁咒，要点亮南宫铜驼、北邙石碑和太学石经三处镇物才能打开。']]},
  {k:'visit',targets:['ob1','ob2','ob3'],t:'点亮镇物',d:'点亮南宫铜驼、北邙石碑、太学石经三处镇物，打开洛水上的青琐门。',reward:{xp:30,reveal:1},done:[['旁白', '三处镇物同时亮起，青琐门轰然打开。整个洛阳在你眼前展开。']]},
  {k:'boss',t:'击败张让',d:'穿过青琐门，攻入东北角的嘉德殿，击败十常侍之首张让。'},
 ],
 side:[{id:'starmap',giver:'astro',k:'fetch',items:['starmap'],t:'河图残卷',d:'在邙山北边找到河图残卷，交给管辂。',reward:{energy:1,xp:15,relicKey:'phoenix'},offer:[['管辂', '我丢失了一卷河图，它落在邙山北边的乱坟里。找回它，我会教你驾驭星辰之力。']],done:[['管辂', '就是它！星辰的力量与你同在。']]}],
},
{name:'第三章 · 讨伐董卓',short:'第三章',bossGuard:'成皋',bossGuardLine:'胡轸的西凉铁骑守着成皋，挡住了通往虎牢关的路。先在成皋击败胡轸，才能攻打虎牢关。',theme:'th3',limit:60,cmdBase:32,cmdPer:6,growth:w=>Math.min(3,Math.floor((w-1)/2)),start:[14,2],gold:500,
 terrain:[
 "..f.....w.....f.",
 "........w.......",
 "....f...........",
 ".f......w....f..",
 "........w.......",
 "www.wwwwwwwwwwww",
 "......f.........",
 "..f.....m....f..",
 ".........m......",
 "....f...........",
 "...........f....",
 "..f............."],
 boss:{n:'温侯吕布',power:'inferno',dmg:2,armor:1,immune:['burn'],brk:{n:'天下无双',ic:'🐎',dmg:6},seq:['imp','wolf','imp','xianzhen','hound','firelem','imp','wolf','imp','gatekeeper','demon','pitlord'],loop:6,wave2:{get cards(){return HULAO[hulaoPair()[1]].cards},seq:['imp','pitlord','wolf','!dispel','imp','!breakw','imp','wolf','gatekeeper','!dispel','demon'],loop:0},desc:'弱点：普通攻击被坚韧挡掉大半，但按层数结算的连携（惊魂、勾魂、引爆、毒火之计、燃烧和中毒）不吃坚韧；诅咒削弱方天画戟。坚韧 3（含坚守战术），免疫燃烧。近战攻击他会受到反击，被恐惧时不反击（同一次攻击带来的恐惧挡不住这次反击），但技能照放。每回合挥动方天画戟，你的英雄和场上每个单位都受到伤害，从 2 点起每四回合 +1。生命降到一半时会有援军赶到，他也会换一套打法。冻僵时整个回合什么都不做。'},
 objs:()=>mk([
  [14,1,'town'],
  [1,10,'castle',{key:'boss',name:'虎牢关',army:['gatekeeper','xianzhen','hound','firelem','demon','pitlord','demon','firelem','xianzhen'],cmd:360,boss:1}],
  [11,2,'mine'],[15,4,'mine'],[5,4,'mine'],[1,3,'mine'],[8,10,'mine'],
  [9,4,'chest'],[15,0,'chest'],[6,0,'chest'],[0,4,'chest'],[15,11,'chest'],[12,6,'chest'],
  [4,0,'shrine'],[13,9,'shrine'],[12,0,'well'],[7,6,'well'],
  [4,3,'altar',{kind:'energy'}],[0,7,'altar',{kind:'hp'}],
  [7,1,'portal',{key:'pt1',req:'scout'}],[5,6,'portal',{key:'pt2',req:'rift'}],
  [3,5,'gate',{key:'rift',name:'函谷关',needStep:4,lock:'函谷关被董卓的魔火封住。把传国玉玺的两半交给蔡邕后才能通过。'}],
  [12,2,'npc',{key:'deserter',name:'陈宫',ch:'🏃',line:'别回去……董卓的军营是人间地狱。'}],
  [10,0,'npc',{key:'priest',name:'蔡邕',ch:'⛪',line:'玉玺离位，天下大乱。'}],
  [9,0,'npc',{key:'hunter',name:'典韦',ch:'🏹',line:'西凉兵的马很值钱。'}],
  [0,0,'item',{key:'shard1',name:'传国玉玺·印身',ch:'💎'}],[7,4,'item',{key:'shard2',name:'传国玉玺·印钮',ch:'💎'}],
  [10,3,'monster',{key:'hounds1',name:'酸枣',army:['imp','imp','hound']}],
  [13,4,'monster',{key:'hounds2',name:'陈留',army:['hound','hound','imp']}],
  [8,2,'monster',{key:'scout',name:'汜水关',army:['gatekeeper','hound','imp']}],
  [2,2,'monster',{key:'prison',name:'荥阳',army:['pitlord','demon','firelem']}],
  [5,1,'monster',{name:'洛阳宗庙',army:['firelem','firelem','hound']}],
  [6,3,'monster',{name:'洛阳火海',army:['firelem','pitlord','imp','firelem'],elite:1}],
  [6,8,'monster',{name:'渑池',army:['demon','firelem','imp']}],
  [10,7,'monster',{name:'华阴',army:['pitlord','imp','imp']}],
  [3,9,'monster',{name:'长安城门',army:['demon','firelem','firelem','imp']}],
  [2,10,'monster',{name:'飞熊军大营',army:['pitlord','hound','firelem']}],
  [14,10,'monster',{name:'成皋',army:['xianzhen','pitlord','firelem'],elite:1}],
 ]),
 intro:[['旁白', '董卓废帝专权，焚毁洛阳，挟天子西迁长安。各族主公会盟酸枣，共讨国贼。'], ['你', '这是讨伐国贼的最后一战了。附近有个从董卓营中逃出来的人，先问问他。']],
 outro:[['旁白', '吕布在虎牢关兵败，退回长安。不久，他在王允的劝说下倒戈，一戟刺死了董卓，国贼已除。'], ['旁白', '可各路主公看向彼此的眼神，已经变了。'], ['旁白', '逐鹿天下的乱世，才刚刚开始。']],
 main:[
  {k:'talk',npc:'deserter',t:'询问陈宫',d:'与城堡南边的陈宫交谈。',done:[['陈宫', '义军将领鲍信被困在西边的荥阳！去西边的路被汜水关的华雄守着。']]},
  {k:'defeat',targets:['prison'],t:'解围荥阳',d:'击败汜水关的华雄进入西部，攻破荥阳的徐荣，救出鲍信。',reward:{gold:200,card:'knight',relicKey:'jiding'},done:[['鲍信', '多谢相救！我愿为你而战。（获得一张虎豹骑）城堡北边的蔡邕知道怎么削弱董卓。']]},
  {k:'talk',npc:'priest',t:'拜访蔡邕',d:'回到城堡附近，与北边的蔡邕交谈。',done:[['蔡邕', '董卓的魔力来自他夺走的传国玉玺。玉玺被摔成了两半，都在西部。带回来，我能用它削弱董卓，并打开函谷关。']]},
  {k:'fetch',items:['shard1','shard2'],giver:'priest',t:'寻回传国玉玺',d:'找到西部的传国玉玺两半，交给蔡邕。',reward:{bossHp:150,xp:30},done:[['蔡邕', '玉玺合一，董卓再也不能用它给吕布输送魔力，吕布生命 -150。函谷关已经打开。']]},
  {k:'boss',t:'击败吕布',d:'穿过函谷关进入南方，先在东南的成皋击败胡轸，再攻入西南角的虎牢关，击败吕布。'},
 ],
 side:[{id:'hounds',giver:'hunter',k:'defeat',targets:['hounds1','hounds2'],t:'扫荡酸枣陈留',d:'消灭城堡附近酸枣和陈留的西凉兵。',reward:{gold:250,xp:20,relic:1,relicKey:'phoenix'},offer:[['典韦', '两股西凉兵在城堡附近劫掠。帮我除掉他们，我把珍藏的宝物给你。']],done:[['典韦', '干得漂亮！这件宝物归你了。']]}],
},
];
const MAPINFO={
 town:['🏰','你的城堡','花金币建造建筑、招募本阵营的阵营卡，以及升级卡牌。城里不能治疗：英雄的生命只在新的一章开始或用凤凰翎复活时回满。'],
 monster:['👹','怪物','控制周围 8 格，打败之前这些格子不能通过。点它本身才会开战。赢了获得金币和经验，有时还有一次中立卡三选一。点一下可以查看兵力、敌方战术和预计难度。'],
 elite:['⭐','精英怪物','比普通怪物强。击败后必得一件宝物，战利品也更好，有机会掉落本阵营的精英卡。'],
 castle:['🏯','要塞','本章首恶所在。主线任务推进到最后一步之前被结界封住，无法进攻；击败他即完成本章。'],
 mine:['💰','金矿','走上去即可占领，一次性获得金币（第一章 100，之后每章 200）。'],
 chest:['🎁','宝箱','打开后随机得到一样：金币、经验、一次中立卡三选一，或一件宝物。'],
 shrine:['☯️','道观','参拜一次，免费获得一张随机中立法术，直接加入牌组。'],
 well:['💧','灵泉','只能喝一次，回复 40 点生命。生命满时不会喝掉。'],
 altar:['🏮','祭坛','只能用一次。祭坛让生命上限 +8。'],
 portal:['🌀','传送阵','击败或打开附近指定的地点后启用。启用后是双向的：走上去回到城堡，在城堡里也可以传送回来。'],
 gate:['🚧','关口','挡住道路，主线任务推进到一定阶段后自动打开。'],
 obelisk:['🪨','镇物','走上去激活。有的任务要求激活几座镇物。'],
 npc:['👴','人物','走过去交谈，可能会接到任务或推进剧情。'],
 item:['💎','任务物品','走上去拾取，用来完成某个任务。'],
};
const OBJNAME={gate:'关口',portal:'传送阵',town:'你的城堡',castle:'要塞',mine:'金矿',chest:'宝箱',shrine:'道观',well:'灵泉',altar:'祭坛',monster:'怪物',npc:'人物',item:'物品',obelisk:'镇物'};
const W=16,H=12;

/* ================= STATE ================= */
let S=null,sel=null,plan=null,busy=false,modal=null,toastT=null;
const app=document.getElementById('app');
const CH=()=>CHAPTERS[S.ch];
const FAC=()=>FACTIONS[S.faction];
// Castle buildings form one quasi-linear path: tier-1 buildings, base upgrade I (needs every tier-1 building, +1 morale),
// tier-2 buildings, base upgrade II (needs every tier-2 building, +1 morale), tier-3 buildings.
// Each recruit building has an advanced version one tier later; it unlocks upgrades for that building's cards.
const HQ_N=['扩建郡城','扩建州府'];
// Faction spells are not taught by the barracks: each tier with faction spells has its own spell building.
// One spell building with levels (his words: 符箓馆能不能有等级之分？升级后才出现新的牌): each level needs the one before it.
const SP_N=['符箓馆','符箓馆 · 二级','符箓馆 · 三级'];
const bTier=(f,k)=>{const b=FACTIONS[f]&&FACTIONS[f].builds.find(x=>x.k===k);return !b?1:!b.cost?1:b.req?3:2};
const cardB=c=>{const d=CARDS[c.replace(/\+$/,'')];return d.t==='spell'&&d.b?'sp'+bTier(d.f,d.b):d.b};
const upB=c=>{const d=CARDS[c];return d.t==='spell'?cardB(c):d.b+'u'};
function allBuilds(){const bs=FAC().builds;const tier=b=>!b.cost?1:b.req?3:2;const L=[];
 const adv=(b,t)=>({k:b.k+'u',n:'精锐'+b.n,cost:Math.round((b.cost*0.6+100*t)/10)*10,tier:Math.min(3,tier(b)+1),base:b.k});
 const spT=new Set(Object.keys(CARDS).filter(c=>CARDS[c].t==='spell'&&CARDS[c].f===S.faction&&CARDS[c].b&&!c.endsWith('+')).map(c=>bTier(S.faction,CARDS[c].b)));
 let spLv=0,spPrev=null;const sp=t=>{if(spT.has(t)){const k='sp'+t;L.push({k,n:SP_N[spLv],cost:[0,150,300,500][t],tier:t,spell:1,lv:spLv+1,up:spPrev});spLv++;spPrev=k}};
 bs.filter(b=>tier(b)===1).forEach(b=>L.push({k:b.k,n:b.n,cost:b.cost,tier:1}));sp(1);
 L.push({k:'hq1',n:HQ_N[0],cost:200,tier:1,hq:1});
 bs.filter(b=>tier(b)===2).forEach(b=>L.push({k:b.k,n:b.n,cost:b.cost,tier:2}));sp(2);
 bs.filter(b=>tier(b)===1).forEach(b=>L.push(adv(b,1)));
 L.push({k:'hq2',n:HQ_N[1],cost:300,tier:2,hq:1});
 bs.filter(b=>tier(b)===3).forEach(b=>L.push({k:b.k,n:b.n,cost:b.cost,tier:3}));sp(3);
 bs.filter(b=>tier(b)>=2).forEach(b=>L.push(adv(b,tier(b))));
 // Pacing: tier-2 prices are raised so that tiers 1 and 2 plus both base upgrades cost about TIER12_SHARE of the
 // whole chapter's spending; battle gold grows to match, and with gold paid per fight 5 morale lands mid-chapter.
 const fixed=L.filter(x=>x.tier===1).reduce((a,x)=>a+x.cost,0),t2=L.filter(x=>x.tier===2);
 const s2=t2.reduce((a,x)=>a+x.cost,0),s3=L.filter(x=>x.tier===3).reduce((a,x)=>a+x.cost,0);
 const want=(TIER12_SHARE*(fixed+s3+chOther())-fixed)/(1-TIER12_SHARE);const f2=Math.max(1,want/s2);
 t2.forEach(x=>x.cost=Math.round(x.cost*f2/10)*10);
 // Building everything costs the same as before buildings were added (his words: 新增建筑时需要调整所有建筑的价格，让造完和升级所有建筑时花费不变).
 const goal=(BUILD_TOTAL[S.faction]||[])[S.ch||0];const sum=L.reduce((a,x)=>a+x.cost,0);if(goal&&sum)L.forEach(x=>{if(x.cost)x.cost=Math.max(10,Math.round(x.cost*goal/sum/10)*10)});
 return L}
const BUILD_TOTAL={castle:[8000,8400,8850],necro:[7160,7550,7970],strong:[7990,8360,8750],dragon:[6780,7140,7450],dwarf:[7030,7430,7800],sylvan:[7030,7430,7800]};
const TIER12_SHARE=0.32;
// Why a building can't be built yet, or '' when it can.
function buildBlock(b){if(!S.built)return '';const L=allBuilds();
 if(b.hq){const need=L.filter(x=>x.tier===b.tier&&!x.hq&&!S.built[x.k]);return need.length?`需要先建成本级全部建筑（还差 ${need.map(x=>x.n).join('、')}）`:''}
 if(b.tier>=2&&!S.built['hq'+(b.tier-1)])return `需要先${HQ_N[b.tier-2]}`;
 if(b.base&&!S.built[b.base])return `需要先建${L.find(x=>x.k===b.base).n}`;if(b.up&&!S.built[b.up])return `需要先建${L.find(x=>x.k===b.up).n}`;return ''}
const hqBuilt=()=>S&&S.built?(S.built.hq1?1:0)+(S.built.hq2?1:0):0;
let delArm=null,renameId=null;
function newSlotHTML(){const n=slotList().length+1;return `<h3>新游戏</h3><p class="small">给这个存档起个名字。新游戏会存到新的存档里，不会覆盖已有的存档。</p><input id="slotName" class="slotin" maxlength="20" placeholder="存档 ${n}"><div class="row" style="margin-top:10px"><button class="pri" data-a="newGo">开始</button><button data-a="closeModal">取消</button></div>`}
function renameHTML(){return `<h3>存档改名</h3><input id="slotName" class="slotin" maxlength="20"><div class="row" style="margin-top:10px"><button class="pri" data-a="renameGo">保存</button><button data-a="closeModal">取消</button></div>`}
function newGame(){S={screen:'faction',pick:'castle'};modal=null;sel=null;plan=null}
// Cards granted by beating a chapter boss always carry over and take no pick slot.
const BOSS_GIFTS=['titan','djinn'];
function startChapter(ch,f,vets){
 const prev=S&&S.hero?S:null;const C=CHAPTERS[ch];
 const hero=prev?{...prev.hero}:{hp:80,maxHp:80,lv:1,xp:0,energy:5,mp:8,maxMp:8,rx:[],cl:0};
 if(prev&&hero.rx){hero.rx=hero.rx.slice(0,Math.round(hero.rx.length*RX_KEEP));hero.lv=1+hero.rx.length;hero.xp=0;hero.cl=0}
 hero.hp=hero.maxHp;hero.mp=hero.maxMp;hero.x=C.start[0];hero.y=C.start[1];
 let deck=[...FACTIONS[f].start,...FACTIONS[f].start.slice(4)];
 // Every chapter starts from the same neutral package; carried cards (neutral or faction) are only the ones the player picked.
 // The starting deck is the faction's own starter units only; neutral cards come from loot, chests and allies.
 if(prev)deck.push(...prev.deck.filter(c=>BOSS_GIFTS.includes(c)),...vets)
 const built={};FACTIONS[f].builds.forEach(b=>{if(!b.cost)built[b.k]=1});
 const stock={};Object.keys(CARDS).forEach(c=>{if(CARDS[c].f===f)stock[c]=CARDS[c].st});
 S={screen:'map',ch,faction:f,heroId:startChapter.hero||null,day:1,gold:C.gold,hero,deck,built,builtToday:false,stock,
  objs:C.objs(),seen:{},battle:null,pending:[],mainIdx:0,side:{},items:{},talked:{},bossMod:0,final:false,cleared:prev?prev.cleared:[],lives:prev?(prev.lives||0):0,relics:prev?[...(prev.relics||[])]:[],sacN:prev?(prev.sacN!=null?prev.sacN:prev.ch):0};
 reveal();sel=null;plan=null;modal=null;
 S.objs.forEach(o=>{if(o.boss)o.etac=BOSS_ETAC[ch];else if(o.type==='monster')o.etac=ETAC_AT[o.name]||null});
 S.chStart=JSON.stringify(S);
 S.pending.push({dialog:{t:C.name,lines:C.intro}});
 nextPending();
}
const tAt=(x,y)=>CH().terrain[y]?.[x];
const objAt=(x,y)=>S.objs.find(o=>o.x===x&&o.y===y&&!o.gone);
const byKey=k=>S.objs.find(o=>o.key===k);
const week=()=>2; // no calendar: monster strength is fixed per chapter
function reveal(all){const {x,y}=S.hero;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const dx=i-x,dy=j-y;if(all||dx*dx+dy*dy<=11)S.seen[i+','+j]=1}}
const passable=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&(tAt(x,y)==='.'||tAt(x,y)==='f');
const stepCost=(x,y)=>tAt(x,y)==='f'?2:1;
// A wild monster controls the 3x3 area around it: stepping into it starts the fight.
const guardsOf=(x,y)=>S.objs.filter(o=>o.type==='monster'&&!o.gone&&Math.abs(o.x-x)<=1&&Math.abs(o.y-y)<=1&&!(o.x===x&&o.y===y));
const guardOf=(x,y)=>guardsOf(x,y)[0]||null;
// Map events the hero can stand on can also be walked over on the way somewhere else; they trigger only at the destination.
const WALKOVER=['well','shrine','altar','portal','mine','chest','item','obelisk'];
function findPath(tx,ty){
 const {x:sx,y:sy}=S.hero;if(!passable(tx,ty))return null;const tgtO=objAt(tx,ty);const tgtMon=tgtO&&tgtO.type==='monster'?tgtO:null;
 const key=(x,y)=>x+','+y;const dist={},prev={};dist[key(sx,sy)]=0;
 const open=[[0,sx,sy]];
 while(open.length){open.sort((a,b)=>a[0]-b[0]);const [d,x,y]=open.shift();if(x===tx&&y===ty)break;if(d>dist[key(x,y)])continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const nx=x+dx,ny=y+dy;if(!passable(nx,ny))continue;
   if(dx&&dy&&(!passable(x+dx,y)||!passable(x,y+dy)))continue;
   const ob=objAt(nx,ny);if(ob&&!(nx===tx&&ny===ty)&&!WALKOVER.includes(ob.type))continue;
   if(!(tgtMon&&nx===tx&&ny===ty)){const gs=guardsOf(nx,ny);if(gs.length&&!(tgtMon&&gs.every(g=>g===tgtMon)))continue}
   const nd=d+stepCost(nx,ny);if(dist[key(nx,ny)]===undefined||nd<dist[key(nx,ny)]){dist[key(nx,ny)]=nd;prev[key(nx,ny)]=[x,y];open.push([nd,nx,ny])}}}
 if(dist[key(tx,ty)]===undefined||(tx===sx&&ty===sy))return null;
 const path=[];let c=[tx,ty];while(!(c[0]===sx&&c[1]===sy)){path.unshift({x:c[0],y:c[1],c:stepCost(c[0],c[1])});c=prev[key(c[0],c[1])]}
 return path;
}
G.findPath=findPath;

/* ================= QUESTS ================= */
const curStep=()=>CH().main[S.mainIdx];
const sealed=()=>!S.final&&curStep()&&curStep().k!=='boss';
const mineGold=()=>[100,200,200][S.ch]||200;
const minesAll=()=>S.objs.filter(o=>o.type==='mine').every(o=>o.own);
function condMet(q){
 if(q.k==='defeat')return q.targets.every(k=>byKey(k)?.gone);
 if(q.k==='visit')return q.targets.every(k=>byKey(k)?.visited);
 if(q.k==='mines')return minesAll();
 return false}
function applyReward(r){if(!r)return '';const out=[];const h=S.hero;
 if(r.gold){S.gold+=r.gold;out.push(`${r.gold} 金币`)}
 if(r.card){S.deck.push(r.card);out.push(`卡牌「${CARDS[r.card].n}」`)}
 if(r.relic){out.push(gainRelic('elite'))}
 if(r.relicKey==='jiding'){S.sacN=sacTokens()+1;S.relics=S.relics||[];if(!S.relics.includes('jiding'))S.relics.push('jiding');out.push(`宝物「祭鼎」：每场战斗可以多献祭 1 次（现在共 ${S.sacN} 次）。献祭：回合结束弃牌时，可以把一张要弃掉的牌献给祭鼎；献祭兵种牌，之后上场的兵种获得力量（军魂），献祭法术牌，之后的法术更强（法印）`)}
 else if(r.relicKey==='phoenix'){S.relics=S.relics||[];if(!S.relics.includes('phoenix'))S.relics.push('phoenix');S.lives=(S.lives||0)+1;out.push(`宝物「凤凰翎」：再多一次复活机会（现在共 ${S.lives} 次）`)}
 else if(r.relicKey&&!(S.relics||[]).includes(r.relicKey)){(S.relics=S.relics||[]).push(r.relicKey);out.push(`宝物「${RELICS[r.relicKey].n}」：${RELICS[r.relicKey].d}`)}
 if(r.maxHp){h.maxHp+=r.maxHp;h.hp+=r.maxHp;out.push(`生命上限 +${r.maxHp}`)}
 if(r.energy){h.maxHp+=8;h.hp+=8;out.push('生命上限 +8')}
 if(r.bossHp){S.bossMod+=r.bossHp;out.push(`最终首领生命 -${r.bossHp}`)}
 if(r.reveal){reveal(true);out.push('揭开整张地图')}
 if(r.xp)out.push(`${r.xp} 经验`);
 return out.join('、')}
function rewardAndXp(r,title,lines){const txt=applyReward(r);sfx('quest');S.pending.push({dialog:{t:title,lines,reward:txt}});if(r&&r.xp)gainXp(r.xp,true)}
function completeMain(){const st=curStep();S.mainIdx++;
 const lines=[...(st.done||[])];
 if(curStep()&&curStep().k==='boss')lines.push(['旁白',`主线目标更新：${curStep().d}`]);
 rewardAndXp(st.reward,'主线完成：'+st.t,lines);
 {const nx=curStep();if(nx&&nx.k==='fetch'&&st.k==='talk'&&nx.giver===st.npc&&nx.items.every(k=>S.items[k])){completeMain();return}}
 checkQuests(true)}
function completeSide(q){S.side[q.id]='done';rewardAndXp(q.reward,'支线完成：'+q.t,q.done)}
function checkQuests(inner){
 let st=curStep();
 if(st&&['defeat','visit','mines'].includes(st.k)&&condMet(st)){completeMain();st=curStep()}
 updateGates();
 if(st&&st.k==='fetch'&&st.items.every(k=>S.items[k])&&!S.hinted?.[S.mainIdx]){S.hinted={...S.hinted,[S.mainIdx]:1};const g=byKey(st.giver);S.pending.push({dialog:{t:'主线：'+st.t,lines:[['旁白',`东西都找齐了，回去交给${g?g.name:''}吧。`]]}})}
 for(const q of CH().side){if(S.side[q.id]==='active'&&condMet(q))completeSide(q)}
 if(!inner&&S.pending.length&&!modal)nextPending();
}
function updateGates(){S.objs.forEach(o=>{if(o.type==='gate'&&!o.gone&&S.mainIdx>=o.needStep){o.gone=1;S.pending.push({dialog:{t:o.name+'已开启',lines:[['旁白',`${o.name}已经可以通行。`]]}})}})}
function portalOn(o){const r=byKey(o.req);return !r||r.gone}
function talk(o){
 S.talked[o.key]=1;const st=curStep();
 if(st&&st.k==='talk'&&st.npc===o.key){completeMain();if(!modal)nextPending();return}
 if(st&&st.k==='fetch'&&st.giver===o.key){
  if(st.items.every(k=>S.items[k])){completeMain();if(!modal)nextPending();return}
  showDialog({t:o.name,lines:[[o.name,'东西找到了吗？'+st.d]]});return}
 const q=CH().side.find(q=>q.giver===o.key);
 if(q){const s=S.side[q.id];
  if(!s){S.side[q.id]='active';sfx('quest');showDialog({t:'支线任务：'+q.t,lines:q.offer,extra:q.d});checkQuests();return}
  if(s==='active'){if(q.k==='fetch'&&q.items.every(k=>S.items[k])){completeSide(q);nextPending();return}
   if(condMet(q)){completeSide(q);nextPending();return}
   showDialog({t:q.t,lines:[[o.name,'还没办完吗？'+q.d]]});return}
 }
 showDialog({t:o.name,lines:[[o.name,o.line||'……']]});
}

/* ================= RENDER ================= */
function mlog(t){if(G.sim||!S)return;t=heroize(t);const L=S.mlog=S.mlog||[];if(L[L.length-1]===t)return;L.push(t);if(L.length>80)L.shift()}
function toast(t,nolog){if(G.sim)return;t=heroize(t);if(S&&S.screen!=='battle'&&!nolog)mlog(t);clearTimeout(toastT);let el=document.querySelector('.toast');if(!el){el=document.createElement('div');el.className='toast';document.body.append(el)}el.textContent=t;toastT=setTimeout(()=>el.remove(),2600)}
function render(){if(G.sim)return;seeAll();
 let h='';
 if(!S)h=titleHTML();
 else if(S.screen==='faction')h=factionHTML();
 else if(S.screen==='map')h=mapHTML();
 else if(S.screen==='battle')h=battleHTML();
 else if(S.screen==='chapter')h=chapterHTML();
 else if(S.screen==='end')h=endHTML();
 const keep=app.querySelector('.mapscroll')?.scrollLeft,keepSlots=app.querySelector('.slots')?.scrollTop;
 // Keep scroll positions when the same screen redraws (e.g. ticking a card), so the view does not jump to the top.
 const SCR=['.page','.modal .box','.bmain>.hand','.side>.log','.log.mlog','.tacpick'],se=document.scrollingElement;
 const same=G._rs&&G._rs.screen===(S&&S.screen)&&G._rs.modal===modal;const pos=same?{w:se?se.scrollTop:0,e:SCR.map(q=>{const x=app.querySelector(q);return x?[x.scrollTop,x.scrollLeft]:null})}:null;
 if(modal){try{hideTip();hideTip2()}catch(e){}}app.innerHTML=squashEmoji(heroize(h+(modal?`<div class="modal" data-a="closeBg"><div class="box">${modal()}</div></div>`:''),true));
 save();
 {const sc=app.querySelector('.mapscroll');if(sc&&keep)sc.scrollLeft=keep}
 {const l=app.querySelector('.slots');if(l&&keepSlots)l.scrollTop=keepSlots}
 try{fitHand()}catch(e){}
 if(pos){if(se)se.scrollTop=pos.w;SCR.forEach((q,k)=>{const x=app.querySelector(q);if(x&&pos.e[k]){x.scrollTop=pos.e[k][0];x.scrollLeft=pos.e[k][1]}})}
 G._rs={screen:S&&S.screen,modal};
 syncMusic();fitField();try{syncTip()}catch(e){}try{fitSym()}catch(e){}
 if(S&&S.screen==='map')queueEstimates();
 if(S&&S.screen==='map'&&!modal){const hb=app.querySelector('.tok.hero');const sc=app.querySelector('.mapscroll');const hk=S.ch+':'+S.hero.x+','+S.hero.y;if(hb&&sc&&sc.scrollWidth>sc.clientWidth&&G.lastHk!==hk){G.lastHk=hk;sc.scrollLeft=Math.max(0,hb.parentElement.offsetLeft-sc.clientWidth/2)}}
}
G.render=render;
// Shrink the battlefield to fit its box so it never needs a scrollbar.
// Fit the battlefield to its box: shrink it on short screens and enlarge it on tall ones. When the width stops it
// from growing further, the box shrinks to its content so the hand sits right below and no empty green band is left.
function fitField(){const f=app.querySelector('.field'),z=f&&f.querySelector('.fz');if(!z)return;
 f.style.flex='';f.style.height='';f.style.overflowY='';z.style.zoom='';z.style.width='';z.style.transform='';z.style.transformOrigin='';delete z.dataset.k;
 const cs=getComputedStyle(f),pad=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom),ah=f.clientHeight-pad;
 // Height of the content itself (the box may be stretched taller than its rows).
 const natH=()=>{const zr=z.getBoundingClientRect();let b=zr.top;for(const c of z.children){const r=c.getBoundingClientRect();if(r.bottom>b)b=r.bottom}return b-zr.top};
 const nh0=natH();if(!(nh0>0&&ah>0))return;
 if(nh0>ah){// Zooming out also widens the layout, so text wraps less and the rows get shorter: refine a few times.
  let r=Math.max(0.3,ah/nh0);for(let it=0;it<5;it++){z.style.zoom=String(r);const u=natH();if(u>ah){r=Math.max(0.3,r*ah/u*0.995)}else if(ah-u>8&&r<1){const r2=Math.min(1,r*ah/u*0.995);if(Math.abs(r2-r)<0.005)break;r=r2}else break}
  z.style.zoom=String(Math.floor(r*1000)/1000);if(natH()>ah+2)f.style.overflowY='auto' /* only on very short screens, e.g. a phone held sideways */}
 else{let k=1;for(let it=0;it<4;it++){const g=Math.min(1.6,ah/natH());if(g<=1.02||Math.abs(g-k)<0.01)break;k=g;z.style.width=(100/k)+'%'}
  if(k>1.02){z.style.width=(100/k)+'%';z.style.transformOrigin='top left';z.style.transform=`scale(${k})`;z.dataset.k=k}else z.style.width=''}
 const used=natH();if(ah-used>24){f.style.flex='0 0 auto';f.style.height=(used+pad+2)+'px'}}
/* ================= CARD DRAG AND TOOLTIP =================
   Cards are played by dragging: units onto a free slot, targeted spells onto a target,
   other spells anywhere on the battlefield. While dragging, and while a mouse hovers a
   hand card, a tooltip shows the full card with its text. A tap still selects a card. */
let DRAG=null,TIP=null,HOVER=null,NOCLICK=false,SKH=false,LASTPT=null;
// While a card waits for its target (after 出牌 in the dialog), its full card follows the mouse or the finger.
function selFollow(x,y){const B=S&&S.screen==='battle'&&S.battle;if(!B||modal||B.selCard===null||B.selCard===undefined||B.burnOnly||!B.hand[B.selCard]||isSkill(B.hand[B.selCard]))return false;LASTPT={x,y};showTip(B.hand[B.selCard],B.selCard,x,y,false);markDrop(dropAt(x,y));const fk=fieldKeyAt(x,y);if(fk)showTip2(fk,x,y,'left');else hideTip2();return true}
function tipEl(){if(!TIP||!TIP.isConnected){TIP=document.createElement('div');TIP.className='cardtipfloat';TIP.style.display='none';document.body.appendChild(TIP)}return TIP}
function tipHTML(cid,i){const c=CARDS[cid];if(!c)return '';const B=S&&S.battle;
 return cardHTML(cid,{cls:'tipcard',cost:B&&i!=null&&i>=0?costOf(i):null})}
function showTip(cid,i,x,y,above){showTipRaw(tipHTML(cid,i),x,y,above)}
function showTipRaw(h,x,y,above){const t=tipEl();if(t._h!==h){t.innerHTML=squashEmoji(h);t._h=h}t.style.display='block';
 const r=t.getBoundingClientRect(),W=innerWidth,H=innerHeight;let L,T;
 if(above){L=x-r.width/2;T=y-r.height-14;if(T<6)T=6}else{L=x+48+r.width<W?x+48:x-48-r.width;T=y-r.height/2}
 L=Math.max(6,Math.min(W-r.width-6,L));T=Math.max(6,Math.min(H-r.height-6,T));t.style.left=L+'px';t.style.top=T+'px'}
function hideTip(){if(TIP)TIP.style.display='none'}
// Info chips (relics, stratagems, tactic) on the hero bar: hover shows the detail, a tap opens it in a dialog.
const RELIC_IC={crown:'👑',ember:'❤️‍🔥',vial:'🧪',horn:'📯',sigil:'🧿',bonecrown:'📿',eye:'🦅',hammer:'🔨',soul:'🔔',hourglass:'⏳',ring:'🏺',mirror:'☯️',banner:'🚩',fang:'🐍',seer:'👁️',jiding:'🏮',phoenix:'🪶'};
function infoOf(k){const [t,i]=String(k).split(':');
 if(t==='relic'&&RELICS[i])return {ic:RELIC_IC[i]||'💠',n:RELICS[i].n,d:RELICS[i].d,kind:'宝物'};
 if(t==='rx'||t==='arx'){const r=REACT.find(x=>x[2]===i);const al=t==='arx'?((storyOf(S.battle&&S.objs.find(o=>o.id===S.battle.obj))||{}).ally||'盟友'):'';if(r)return {ic:(SYMG[r[0]]||'')+(SYMG[r[1]]||''),n:i,d:`${ST[r[0]].n} + ${ST[r[1]].n}：${r[3]}`,kind:al?`计策 · ${al}本场带来`:'计策 · 英雄已学会',html:rxBody(i)}}
 if(t==='tac'&&TACTICS[i])return {ic:'🎌',n:TACTICS[i].n,d:TACTICS[i].d,kind:'战术'};return null}
function infoChip(k,named){const f=infoOf(k);return f?`<span class="ichip${named?' named':''}" data-a="info" data-i="${esc(k)}" data-info="${esc(k)}" role="button" tabindex="0" aria-label="${esc(f.kind+' '+f.n)}">${f.ic}${named?`<b>${esc(f.n)}</b>`:''}</span>`:''}
function infoChips(B){const h=S.hero;const out=[];
 (S.relics||[]).forEach(k=>out.push(['relic:'+k]));const own=[...new Set((h.rx||[]).map(rxNew))];own.forEach(n=>out.push(['rx:'+n]));const arx=((B&&B.allyRx)||[]).filter(n=>!own.includes(n));if(arx.length)out.push(['lbl:盟友']);arx.forEach(n=>out.push(['arx:'+n]));if(B&&B.tactic&&TACTICS[B.tactic]&&!TACTICS[B.tactic].hide){out.push(['lbl:战术']);out.push(['tac:'+B.tactic,true])}
 return out.map(([k,named])=>{if(k.startsWith('lbl:'))return `<span class="small ichiplbl">${k.slice(4)}</span>`;const f=infoOf(k);return f?`<span class="ichip${named?' named':''}${k.startsWith('arx:')?' allyrx':''}" data-a="info" data-i="${esc(k)}" data-info="${esc(k)}" role="button" tabindex="0" aria-label="${esc(f.kind+' '+f.n)}">${f.ic}${named?`<b>${esc(f.n)}</b>`:''}</span>`:''}).join('')}
function infoHTML(k){const f=infoOf(k);if(!f)return '';return `<div class="small mute">${f.kind}</div><h3>${f.ic} ${esc(f.n)}</h3><p>${f.html||esc(f.d)}</p>`}
document.addEventListener('pointerover',e=>{const el=e.target.closest&&e.target.closest('[data-info]');if(!el||e.pointerType==='touch'||modal)return;const r=el.getBoundingClientRect();showTipRaw(`<div class="box" style="max-width:300px">${infoHTML(el.dataset.info)}</div>`,r.left+r.width/2,r.top,true)});
document.addEventListener('pointerout',e=>{const el=e.target.closest&&e.target.closest('[data-info]');if(el)hideTip()});
// A second tooltip shows the full view of a unit, the enemy commander or a cell under the pointer.
let TIP2=null,HOVERK=null;
function tip2El(){if(!TIP2||!TIP2.isConnected){TIP2=document.createElement('div');TIP2.className='fieldtipfloat';TIP2.style.display='none';document.body.appendChild(TIP2)}return TIP2}
function fieldKeyAt(x,y){const els=document.elementsFromPoint(x,y);for(const el of els){if(el.closest&&el.closest('.cardtipfloat,.fieldtipfloat'))continue;const k=el.closest&&el.closest('.field [data-k]');return k&&app.contains(k)?k:null}return null}
function showTip2(el,px,py,side){const B=S&&S.battle;if(!B||!el){hideTip2();return}const h=inspHTML(el.dataset.k,true);if(!h){hideTip2();return}const t=tip2El();if(t._h!==h){t.innerHTML=squashEmoji(h);t._h=h}t.style.display='block';
 const r=t.getBoundingClientRect(),W=innerWidth,H=innerHeight,er=el.getBoundingClientRect();let L,T;
 if(side==='left'){L=px-48-r.width;if(L<6)L=px+48+(TIP&&TIP.offsetWidth||0)+8;T=py-r.height/2}else{L=er.right+8;if(L+r.width>W-6)L=er.left-8-r.width;T=er.top}
 t.style.left=Math.max(6,Math.min(W-r.width-6,L))+'px';t.style.top=Math.max(6,Math.min(H-r.height-6,T))+'px'}
function hideTip2(){if(TIP2)TIP2.style.display='none'}
// Measure each row against the card's inner width, so a long row shrinks instead of spilling out.
function fitSym(){app.querySelectorAll('.hand .sym .sr').forEach(r=>{r.style.zoom='';const card=r.closest('.card');if(!card)return;const cs=getComputedStyle(card);const w=card.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-2;const sw=r.offsetWidth;if(sw>w&&w>0)r.style.zoom=(w/sw).toFixed(3)})}
function syncTip(){if(DRAG)return;if(modal){hideTip();hideTip2();return}if(HOVERK){const fk=S&&S.screen==='battle'&&app.querySelector(`.field [data-k="${HOVERK}"]`);if(fk)showTip2(fk);else{HOVERK=null;hideTip2()}}const B=S&&S.screen==='battle'&&S.battle;
 if(HOVER&&B&&B.hand[HOVER.i]===HOVER.cid){const el=app.querySelector(`.hand .card[data-a=card][data-i="${HOVER.i}"]`);if(el){const r=el.getBoundingClientRect();showTip(HOVER.cid,HOVER.i,r.left+r.width/2,r.top,true);return}}
 if(B&&B.selCard!==null&&B.selCard!==undefined&&B.hand[B.selCard]&&!isSkill(B.hand[B.selCard])&&!B.burnOnly){if(LASTPT){showTip(B.hand[B.selCard],B.selCard,LASTPT.x,LASTPT.y,false);return}hideTip();return}
 hideTip()}
function dropAt(x,y,d){d=d||DRAG;const B=S.battle;const t=tipEl();t.style.visibility='hidden';const el=document.elementFromPoint(x,y);t.style.visibility='';if(!el)return null;
 const a=el.closest('[data-a]');if(a&&app.contains(a)&&/^tg(P|E|Cmd|Hero)$/.test(a.dataset.a))return a;
 if(d&&d.sk&&!d.cid&&el.closest('.field'))return 'cast';const c=CARDS[B.hand[B.selCard]];if(c&&c.t==='spell'&&c.tgt==='none'&&el.closest('.field'))return 'cast';return null}
function markDrop(a){app.querySelectorAll('.dropover').forEach(e=>e.classList.remove('dropover'));if(a&&a!=='cast')a.classList.add('dropover');const f=app.querySelector('.field');if(f)f.classList.toggle('dropover',a==='cast')}
function dragStart(){const B=S.battle;const d=DRAG;if(busy||B.over)return false;
 // Before a tactic is picked a card can still be dragged to read it; letting go only reminds to pick a tactic.
 if(!B.tactic){d.on=true;d.look=true;document.body.classList.add('dragging');HOVER=null;return true}
 // The hero skill drags like a card: targeted skills pick their target on release, the others cast when dropped on the battlefield.
 if(d.sk){if(!skillReady(B))return false;const h=curHero();if(h.sk.tgt!=='none'){if(h.sk.tgt==='allyUnit'&&!B.p.some(x=>x))return false;ACT.useSkill();if(B.selCard===null||!isSkill(B.hand[B.selCard]))return false;d.i=B.selCard;d.cid=B.hand[B.selCard]}d.on=true;document.body.classList.add('dragging');HOVER=null;SKH=false;return true}
 if(B.selCard!==d.i)selectCard(d.i);
 if(B.selCard!==d.i||B.burnOnly){return false}d.on=true;document.body.classList.add('dragging');HOVER=null;return true}
function dragEnd(x,y,cancel){const d=DRAG;DRAG=null;hideTip2();document.body.classList.remove('dragging');if(!d||!d.on)return;NOCLICK=true;setTimeout(()=>NOCLICK=false,0);
 const B=S.battle;if(d.look){hideTip();if(!cancel)toast('先选择本场战术，再出牌。');return}const a=cancel?null:dropAt(x,y,d);markDrop(null);hideTip();
 if(d.sk&&!a){dropSkillCards(B);render();return}
 if(a==='cast'&&d.sk)ACT.useSkill();else if(a==='cast')ACT.cast();else if(a)ACT[a.dataset.a](a);
 if(S.battle&&S.battle.selCard!==null&&!S.battle.burnOnly&&a===null){S.battle.selCard=null;render()}else syncTip()}
document.addEventListener('pointerdown',e=>{if(!S||S.screen!=='battle'||e.button>0)return;selFollow(e.clientX,e.clientY);const sk=e.target.closest&&e.target.closest('.hand .skillcard');if(sk&&app.contains(sk)&&!sk.classList.contains('tipcard')){DRAG={sk:true,i:-1,cid:null,x:e.clientX,y:e.clientY,id:e.pointerId,on:false};return}const el=e.target.closest&&e.target.closest('.hand .card[data-a=card]');if(!el||!app.contains(el))return;
 DRAG={i:+el.dataset.i,cid:S.battle.hand[+el.dataset.i],x:e.clientX,y:e.clientY,id:e.pointerId,on:false}});
document.addEventListener('pointermove',e=>{const d=DRAG;
 if(!d){if(selFollow(e.clientX,e.clientY))return;if(e.pointerType==='mouse'&&S&&S.screen==='battle'&&!modal){const fk=fieldKeyAt(e.clientX,e.clientY);HOVERK=fk?fk.dataset.k:null;if(fk)showTip2(fk);else hideTip2();const sk=e.target.closest&&e.target.closest('.hand .skillcard');if(sk){HOVER=null;SKH=true;const r=sk.getBoundingClientRect();showTipRaw(skillCardHTML(S.battle,true),r.left+r.width/2,r.top,true);return}if(SKH){SKH=false;syncTip()}const el=e.target.closest&&e.target.closest('.hand .card[data-a=card]');const h=el&&app.contains(el)?{i:+el.dataset.i,cid:S.battle.hand[+el.dataset.i]}:null;if((h&&h.i)!==(HOVER&&HOVER.i)||(h&&h.cid)!==(HOVER&&HOVER.cid)){HOVER=h;syncTip()}}return}
 if(e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.on){if(Math.hypot(dx,dy)<10)return;
  // On touch, a sideways swipe scrolls the hand only when the hand overflows; otherwise any direction starts a drag.
  if(e.pointerType!=='mouse'&&Math.abs(dx)>Math.abs(dy)&&handScrolls()){DRAG=null;return}
  if(!dragStart()){DRAG=null;return}try{tipEl().setPointerCapture(e.pointerId)}catch(_){}}
 e.preventDefault();if(d.sk)showTipRaw(skillCardHTML(S.battle,true),e.clientX,e.clientY,false);else showTip(d.cid,d.i,e.clientX,e.clientY,false);if(!d.look)markDrop(dropAt(e.clientX,e.clientY));{const fk=fieldKeyAt(e.clientX,e.clientY);if(fk)showTip2(fk,e.clientX,e.clientY,'left');else hideTip2()}},{passive:false});
document.addEventListener('pointerup',e=>{if(DRAG&&e.pointerId===DRAG.id){if(DRAG.on)dragEnd(e.clientX,e.clientY,false);else DRAG=null}});
const handScrolls=()=>{const h=app.querySelector('.bmain>.hand');return !!h&&h.scrollWidth>h.clientWidth+1};
document.addEventListener('selectstart',e=>{const t=e.target&&e.target.nodeType===3?e.target.parentElement:e.target;if(DRAG||(t&&t.closest&&t.closest('.bmain>.hand')))e.preventDefault()});
document.addEventListener('pointercancel',e=>{if(DRAG&&e.pointerId===DRAG.id){if(DRAG.on)dragEnd(0,0,true);else DRAG=null}});
document.addEventListener('pointerleave',()=>{if(HOVER){HOVER=null;syncTip()}HOVERK=null;hideTip2()});
// The hand fans out: cards overlap just enough to fit the row without a scrollbar; the card under the pointer comes to the front.
function fitHand(){const h=app.querySelector('.bmain>.hand');if(!h)return;requestAnimationFrame(()=>h.classList.toggle('scrolls',h.scrollWidth>h.clientWidth+1));const cs=[...h.children].filter(x=>x.classList.contains('card'));if(cs.length<2){h.style.removeProperty('--ov');return}
 const cw=cs[0].getBoundingClientRect().width;const cst=getComputedStyle(h);const W=h.clientWidth-parseFloat(cst.paddingLeft)-parseFloat(cst.paddingRight)-6;const ov=Math.min(4,(W-cs.length*cw)/(cs.length-1));h.style.setProperty('--ov',Math.max(-cw*0.72,ov)+'px');
 const hr=h.getBoundingClientRect(),last=cs[cs.length-1].getBoundingClientRect();if(last.right>hr.right+1){const ov2=Math.max(-cw*0.72,ov-(last.right-hr.right+2)/(cs.length-1));h.style.setProperty('--ov',ov2+'px')}}
addEventListener('resize',()=>{if(S&&S.screen==='battle'){fitField();fitHand();try{fitSym()}catch(e){}}});
function menuHTML(){const inB=S&&S.screen==='battle';const B=inB&&S.battle;return `<h3>菜单</h3><div class="blds">${B?`<button data-a="auto" ${B.over||busy?'disabled':''}>自动战斗</button>${S.final?'':`<button data-a="retreat" ${busy?'disabled':''}>撤退（失去 1/4 金币和 5 生命）</button>`}`:''}<button data-a="help">${inB?'规则':'玩法'}</button><button data-a="codex">百科</button><button data-a="music">${M.on?'音乐：开':'音乐：关'}</button><button data-a="mute">${G.mute?'音效：关':'音效：开'}</button><button data-a="toTitle" ${inB&&busy?'disabled':''}>主菜单</button></div><div class="row" style="margin-top:10px"><button data-a="closeModal">关闭</button></div>`}
const muteBtn=(pre='')=>`<span class="mutebtn row">${pre}<button data-a="music" aria-label="音乐">${M.on?'音乐：开':'音乐：关'}</button><button data-a="mute" aria-label="音效">${G.mute?'音效：关':'音效：开'}</button></span>`;
const CHANGELOG=[['v5.41.3','窗口矮、只有一两个存档时，主菜单的存档不再被压扁。隐私政策和服务条款的链接换成看得清的颜色。'],['v5.41.2','存档很多时，主菜单只有存档列表自己滚动，带滚动条；标题和下面的按钮留在原位。手机横过来时，存档列表排在标题和按钮的旁边。'],['v5.41.1','触屏上拖动手牌不再选中牌上的文字；横着拖也能出牌，只有手牌多到能左右滚动时，横向滑动才是滚动。'],['v5.41.0','阵营特性不再是看不见的全局效果，改写在牌上：寒甲枪兵和辎重营上场获得辟邪，毒尸和冤魂阵亡后变成白骨兵，虬龙和应龙在场时敌人上场陷入虚弱，精怪兵种上场获得再生，羌兵上场获得狂怒；百工打赢多拿金币的效果去掉。新增后勤兵：每个阵营一张，另有运粮队、屯田兵、军需官三张中立牌，更多兵种产粮草。士气改名为粮草，蓄势改名为屯粮，规则不变。城堡改为按建筑操作：点城池建造和扩建，点兵营招募和操练；精锐营建成后可以直接招募升级版。第一章前几场按地形排成先后顺序：涿县外营、青州城下、大兴山、颍川古冢、长社关。第二、三章的敌人减轻，首领生命降低，第一场主线战（孟津渡、汜水关）先来轻兵、后来重兵。开战时只列出和你会用的计策相关的战术。旧存档会按已打赢的战斗补学计策，并补发新增建筑的金币。'],['v5.40.0','每种全场效果都至少有两张牌具备：梦魇也能引发惊魂，炼丹方士也带毒焰，火盆手也让燃烧不减弱，巫医也让减益多 1 层，瘟神也带疫气，虎卫军也带英灵之力，奇门术士也带混沌吐息；新增两张中立牌：疫鬼（敌人阵亡时把一半减益传给相邻敌人）和英灵（友军阵亡时把一半增益传给相邻友军）；诅咒改为：己方每阵亡 1 个单位，每层诅咒使自身受到 1 点伤害，下回合开始时结算；首领也一样，不再减弱技能伤害，也不再在阵亡时扩散；单位、武将技和计策的“最多 +N”封顶全部去掉；状态“层数翻倍”一律改为下回合开始时才翻倍，并去掉翻倍的上限；节奏放慢：每回合少抽 1 张，敌方每回合粮草收入降低；法术“每有一层……额外获得某状态”改为下回合开始时才获得，避免同一回合里两张法术互相放大；法术的“每有一层……额外……”去掉“最多 4 次”的上限；「圣罚之计」改名「天诛之计」，「圣盾之计」改名「反噬之计」；祝融夫人这一仗专讲粮草：她带三张「火童」（0 费远程，在场时每回合多给 2 点粮草），护住它们，她的高费牌才打得出来；百科新增「计策」页，状态页只列出相关计策的名字；战术不再有“最多几次”的上限，改为每次触发作用到下一个单位上；规则、百科、主菜单和音乐音效开关收进右上角的「菜单」；宝物、计策和战术以图标放在英雄栏上，点开看详情；盟友称呼英雄时带上姓，比如「关将军」；战前由盟友讲清双方是谁、为什么打、怎么打；移除牌改为免费，随时在牌组里移除；升级时固定是随机三选一的计策；状态之间的配合改称「某某之计」，朗读时省略“之计”；每场战斗的盟友共同指挥，这一仗临时带来两计；第二批建筑和扩建州府调贵，大约到本章中段才到 5 点粮草；第一章前半段的敌将调弱。'],['v5.39.0','城池建筑改为先建第一批、扩建郡城、再建第二批、扩建州府、最后建第三批的顺序；每次扩建让基础粮草 +1（从 3 点到 5 点）；每座兵营都有精锐版本，建成后才能操练对应兵种；状态之间的配合改为英雄升级时学会，第一场打完就能学会第一种，之后大约每两场升一级；进入下一章时英雄只保留一部分等级，到最后决战前能全部学会。选牌时不再提示能和哪些牌搭配；本阵营法术改由单独的符箓馆、法坛、秘殿传授；英雄升级不再给三选一的牌，中立牌只从地图上的战斗、宝箱等处找到。'],['v5.38.0','盟友不再给粮草，祝融夫人和张世平带来的牌改为打出时费用更低；第一章开局重排，起始牌组不再有中立牌，只有本阵营的起始兵种；第一场（涿县外营）没有盟友，只用自己的起始牌；第二场（青州城下）黄忠带来哪路兵马都用得上的符箭、祝福、战吼、盾卫和猎犬；第三场（大兴山）才是祝融夫人。各阵营起始牌组里的兵种（青州兵、射声弓手、寒甲枪兵等 17 种）未升级时是白板，原来的能力移到升级版里。'],['v5.37.3','自动战斗也会使用武将技：挑身上减益最多的敌人，或者增益最多的友军；完整卡牌加宽，每行能放更多字。'],['v5.37.2','iPhone 上自动战斗也会念出连携和高额伤害的名字（第一次点屏幕时先解锁语音）。'],['v5.37.1','「标准杆」改叫「约定」，评分表不再写它是怎么得出的。'],['v5.37.0','地图侧栏显示英雄的名字和等级；1 费兵改为道童和破甲死士（死士服毒拼命，上场时自身 4 层中毒），鼓手回到 2 费；战术改为只奖励连携：每种战术对应几种连携，打出这些连携时才生效，要么当场加强（比如焦土让敌方首领燃烧），要么让下一回合接着连（比如猎杀给最强的敌人加标记）；战术不再有代价。战后评价从 10 档扩到 31 档，比标准杆快几回合都有不同的话，一回合取胜另有一句。'],['v5.36.0','费用分布调整：鬼将、瘟神、冰蛟、应龙、后羿、梦魇、督军降到 6 费，天马、赤龙、麒麟、狂刀客升到 6 费，射声弓手、碎石蛮兵、咒师、巫医、刺客降到 3 费，攻击和生命按费用比例调整；道童、破甲死士降到 1 费，但上场时自己中毒（道童误服未炼成的丹药，2 层；死士服毒拼命，4 层）。'],['v5.35.0','标准杆改用每章一副固定的测试牌组（全是中立牌，所有阵营相同）推算，不再看你自己的牌组，牌组越强越容易打出好成绩；盟友改用战前约定的口吻说出标准杆，战后按约定评价。'],['v5.34.7','百科和玩法说明写明火、冰、雷三种元素的作用，掌心雷的说明写出导电的伤害。白马义从里友军对同一战线敌人造成的伤害，击杀时算作这个友军的击杀，林狼可以借此觉醒。'],['v5.34.6','说话人的名字和冒号不再被拆到两行。'],['v5.34.5','盟友一律称呼玩家为将军，不再叫主公。'],['v5.34.4','预计回合、战后评价和地图上的提示，改由这一场（或最近一场）并肩作战的盟友来说，不再总是同一位本阵营武将。'],['v5.34.3','开战前，本场的盟友亲口说明带来的牌，并说出预计几回合能拿下。'],['v5.34.2','伤害算式不再出现括号套括号：「无视坚韧」「消耗标记」等直接写在算式里。'],['v5.34.1','手机横屏时，顶栏、侧栏和手牌缩小，战场更大；修正 iPhone Safari 横屏时自动放大字号导致放不下。'],['v5.34.0','英雄初始生命 40 → 80；灵泉回复 40 点生命；韩忠（曲阳桥头）坚韧 2 → 1；地图上的灵泉、道观、祭坛、宝箱、金矿、传送阵等可以直接穿过，只有停在上面才会触发；金矿、宝箱、灵泉、建造、升级、撤退、升级奖励和战败等提示改由盟友来说；盟友预计几回合拿下的那句话改到开战前的地图说明里；iPhone 上切到别的应用再回来时，音乐和音效会恢复。'],['v5.33.1','火上浇油：油和火只要在同一格或相邻格碰上，不论谁先谁后都会一起燃成火海，站在上面的单位着火。'],['v5.33.0','修正：同步冲突时，这台设备的进度被另存成名叫「（另一台设备）」的存档，说法反了；现在改叫「冲突副本」并带上时间；能量改名为粮草（🌾），储能改名为屯粮；不产粮草的兵种统一加强：攻击 +1，生命加上自身费用的两倍，站场更稳；开战时盟友先说出预计几回合能拿下，战后评价对照这个预计；不再提示「这场战斗没有卡牌奖励」。'],['v5.32.0','卡牌升级改为每张牌各有设计，价值大约 1 点粮草：有的加数值，有的多附带一种状态，有的放宽条件；功能太多的牌（独眼巨人、比蒙、猎王者、远古红龙）降 1 费、少一项效果，升级后加回来；城里只能升级本阵营的牌，中立牌不能升级。重整附带 1 层格挡；乱民来得更晚，开局先来单个较强的敌兵；中毒、燃烧扣血时会弹出伤害数字；大兵降费，打得出来：九天玄女、毒蛟、黄龙 8 费，相柳、祸斗、建木 7 费；盟友的战后评价按比标准杆快几回合各有一句，慢于标准杆时只说一句。'],['v5.31.3','评分表写出最大一击是怎么算出来的（攻击力、力量、破甲等各项加成）。'],['v5.31.2','修正：祭火战术献祭时，随机点燃的敌人现在也可能是敌方首领（之前只会选敌方单位）。'],['v5.31.1','屏幕很高时战场会放大，手牌紧贴在战场下方，不再留下大片空白绿色区域；手机上战场也更大，敌方首领的名字不再被挤成一列；打赢后的提示改由盟友来说。'],['v5.31.0','强度模型改为模拟实测（同样花费的牌放进起始牌组对比掉血），据此调整了 22 个兵种和 16 张法术，高费牌整体加强、偏强的低费牌削弱；雷暴只打敌方；评分表由同阵营的武将点评，并统计单回合最高伤害；祭鼎和凤凰翎的说明去掉了设计备注。'],['v5.30.3','战斗中也能回到主菜单，继续游戏时从当前战斗接着打（敌方行动时暂时不能退出）。'],['v5.30.2','修正：点击战场上的单位或首领时，会重复播放上一次受伤的抖动动画。'],['v5.30.1','火墙改为把敌方前排变成火海，站在上面的敌人回合开始燃烧；火海说明写清楚：近战攻击站在火海里的单位时，攻击者自己也会着火。'],['v5.30.0','新增自动战斗（比认真打要弱，不用武将技也不献祭）；每场胜利和每章结束时显示评分表，评级只看用了几个回合，以自动战斗的用时作为标准杆，其他数据只作统计。'],['v5.29.2','武将技可以像手牌一样拖动施放；单位说明里当前无法触发的连携显示为灰色；地图上的玩法、百科、主菜单按钮移到音乐、音效旁边。'],['v5.29.1','溅射、辟邪、觉醒不再叠层：溅射固定波及一半攻击力，横扫千军时全额；会叠层的状态说明统一写成“每层使……”。'],['v5.29.0','所有 emoji 加白色勾边；状态说明里列出它参与的连携（破城、毒火等），场上单位说明和百科都能看到；费用改得更分散：重整、伏兵计、油罐、洪流降到 1 费；盾卫、火盆手、采药郎中、冤魂、冰魄、咒师、千机阵降到 3 费；狼骑兵、林狼、虬龙、毒尸、龙炎升到 5 费；冰蛟、应龙、雷暴升到 7 费，混沌降到 7 费；九天玄女、祸斗、毒蛟升到 9 费。全部按强度模型核对。'],['v5.28.1','去掉战后回血提示里的括号说明。不再有 1 费填线兵：猎犬、破甲死士、毒蛇、鼓手、道童改为 2 费，不再上场自带虚弱；鼓手和道童不再产生粮草。道童削弱：上场不再为英雄回复生命。获得途径（阵营、中立、任务）和「盟友」一起放在卡牌右上角。在对话框里点「出牌」后，卡牌的完整说明跟着鼠标或手指走，经过目标时同时显示目标说明。符号去掉层层边框：对象和条件不再加框，时机只用浅色底色表示，和完整说明一致。完整说明里每条效果单独成块，底框不再互相覆盖。武将技也用符号和结构化说明，悬停有完整说明，点一下打开对话框。手牌上过长的符号行按卡牌宽度缩小，不再越界；去掉战场下方的提示句。所有时机（攻击时、攻击后、回合开始时、反击时、觉醒等）都改用不同颜色的底框表示，不再用图标。对话框显示在提示框之上，卡牌和单位对话框宽度贴合内容。完整卡牌的获得途径（阵营、中立、任务）移到卡牌底部，不再单独占一行。'],['v5.28.0','在场时和上场时的效果改用底框表示（金色为在场时，蓝色为上场时），不再用图标。点一下手牌或战场格子会打开对话框，显示完整卡牌或单位、地形说明，带关闭按钮；出牌和献祭也可以在对话框里选。'],['v5.27.0','场上单位、敌方首领和地形也分缩略和完整两种：场上只显示图标，鼠标悬停或拖着卡牌经过时显示完整说明；拖拽时卡牌和目标的完整说明同时显示。状态标签和地形标签改为图标。'],['v5.26.1','「唯一」改为「任务」，只标在任务奖励卡上；阵营卡只显示阵营，中立卡就是能在随机三选一里出现的卡。'],['v5.26.0','所有卡牌能力改由同一份结构化数据描述，手牌符号和完整中文说明都从它生成；完整说明里带同样的符号，关键字也带图标；在场时的全场效果用金框标出。'],['v5.25.5','主菜单的云端硬盘同步说明改成浅底深字，看得清。'],['v5.25.4','主菜单的同步按钮统一叫「同步到云端硬盘」；去掉「回到主菜单时会自动同步」的说法。'],['v5.25.3','emoji 一律放在浅色底上；手牌标题栏图标改为正体。'],['v5.25.2','手牌上每条效果固定一行，放不下时整行缩小，不再换行。'],['v5.25.1','选择战术时也能悬停或拖拽卡牌查看完整内容；松开时提示先选战术。提示框只显示完整卡牌。'],['v5.25.0','拖拽出牌：兵种拖到格子上，有目标的法术拖到目标上，其余法术拖到战场上。拖拽时和鼠标悬停时显示完整卡牌。'],['v5.24.0','法术的「带某状态时费用 -1」全部改成按层数加强：状态每有 1 层，法术额外多一份效果（最多 4 次）。'],['v5.23.1','语音播报时点击不再被挡住：点一下会停掉语音，点击照常生效。'],['v5.23.0','手牌改用符号语言：不显示文字，图标移到标题栏，卡牌中部用符号表示效果；百科卡牌页有符号说明。'],['v5.22.1','龙威改为：每场战斗中敌方前三个上场的单位陷入 2 回合虚弱。'],['v5.22.0','去掉稀有度：卡牌和宝物都不再显示稀有度；新关键字「唯一」：精英掉落的阵营唯一卡和石敢当、黄风大王等牌组里最多一张的卡，卡面写「唯一」（中立的唯一卡不再写「中立」）'],['v5.21.2','标题页加上隐私政策和服务条款的链接'],['v5.21.1','稀有度的字写在宝石上（普、稀、史、传），名字下面不再单独写；战斗手牌里的简版卡牌只显示宝石颜色，不写字'],['v5.21.0','卡牌右上角加了稀有度宝石：普通白、稀有蓝、史诗紫、传说橙；卡牌底色表示类型：兵种牌是米黄色，法术牌是紫色'],['v5.20.0','GitHub Pages 版可以连接 Google Drive 同步存档：标题页点「连接 Google Drive」授权后，每个存档存成 Drive 里只有本游戏能看到的应用数据文件夹中的一个文件；继续游玩时这台设备签出这个存档，同步时上传并结束签出；另一台设备正在玩的存档需要接管才能打开，两边都改过的存档不会互相覆盖，这台设备的进度会另存为「（另一台设备）」'],['v5.19.0','疲惫改为破甲：牌库抽空洗牌时英雄获得 2 层破甲，敌人每次对英雄造成的伤害按层数增加，可以累积；普通敌将每两个敌方回合对英雄放一次冷箭（第一章 2 点、之后 3 点起，每四回合 +1，恐惧或冻僵时不放，围城的敌将照旧放更重的箭）；关底首领的持续技能和解围合成一个：每回合同时伤害你的英雄和场上每个单位，牌序里不再有单独的解围；打赢一场战斗后，领取战利品时英雄恢复损失生命的一半；虎牢关的两波援军都来自刘关张（不含你扮演的武将；不是三人之一时为关羽、张飞），第一波开战就在，第二波在吕布生命降到一半时赶到，两人的盟友牌可以互相配合；吕布换打法后会用驱散清掉自己身上的减益，用破阵打碎护盾和格挡'],['v5.18.2','修正：冻僵的首领整个敌方回合既不放技能也不出法术，到回合结束才解冻（之前放技能那一步就解冻了，同一回合还能施放解围）'],['v5.18.1','第二波援军后吕布的破阵排得晚一些，让援军的牌有时间上场；首领恐惧或冻僵时，下回合施法的预告会写明到时施放不出来；弃牌界面的卡牌费用和手牌一致'],['v5.18.0','虎牢关决战加入第二波援军：吕布生命降到一半时，刘关张中的两人（不含你扮演的武将；不是三人之一时为关羽和张飞）赶到，战吼、横扫、祈福、督军等盟友牌洗进牌库，和蔡邕带来的护盾、天罚互相配合；吕布随即换一套牌序，先用破阵打碎护盾和格挡，再施放天下无双'],['v5.17.3','修正：旧存档里的关底首领生命不随版本更新；张让生命维持 200'],['v5.17.2','张让、吕布开场只派弱兵，牌序不再被开场延后的强兵打乱，预告和实际出牌一致；张让生命 180→160，吕布 360（找回玉玺后 210）；修正：诅咒抵消首领技能的战报数字'],['v5.17.1','修正：敌方首领的恐惧和冻僵会持续到敌方出牌之后，能挡住他牌序里的法术（包括解围）；张让、吕布的开局改成先派轻兵，解围排得更早，重兵排在解围后的弱兵之后；张让生命 200→180，吕布 400（找回玉玺后 250）；黄天当立伤害 3→4'],['v5.17.0','去掉力竭和「解围后只派弱兵、不攒粮草」：关底首领的解围改成他牌序里一张普通的 7 费敌方法术，和其他敌方法术一样提前亮出、被恐惧或冻僵时施放不出来；解围花光他攒的粮草，牌序里紧跟着几个弱兵；首领的牌出完后会循环，不再定期召来援军'],['v5.16.1','首领说明写明近战攻击会受到反击，以及同一次攻击带来的恐惧挡不住这次反击；坚守的弱点写明首领照常反击；首领破甲到 6 层封顶时战报会写出来'],['v5.16.0','第三章的关底首领改为吕布，决战地点改为虎牢关，胜利时交代吕布倒戈刺杀董卓；原来吕布镇守的虎牢关改为胡轸镇守的成皋，仍要先打下它才能攻打虎牢关；旧存档里的地名会自动更新'],['v5.15.1','关底首领的力竭改为覆盖你接下来的两个回合（之前实际只有一个回合），燃烧、中毒的伤害也吃加成；首领栏写明是本回合和下回合还是最后一回合；张角的天雷从 3 点起；董卓的「焚城迁都」伤害从 7 降到 6；场上没有单位时解围的战报措辞修正'],['v5.15.0','洛阳铜人和飞熊军恢复一次打两条战线（飞熊军生命调低）；关底首领施放解围后力竭两回合，受到的伤害 +50%，是打出爆发的窗口；首领的技能伤害改为每四回合 +1；张角生命提高；每个关底首领的说明写出弱点；修正：被击杀的单位不会再被吸血救回'],['v5.14.0','首领被恐惧时只是不反击，技能照常施放（去掉连续恐惧免疫）；解围倒计时修正，当回合会写「本回合敌方攻击后施放」；洛阳铜人和飞熊军仍占两条战线，但每回合只攻击一条；董卓坚韧从 5 降到 3'],['v5.13.2','选了瘟疫誓约时，手牌里的回血牌会标上「瘟疫誓约下只能回英雄的血」'],['v5.13.1','回春术没回血时，战报写明原因（中毒、瘟疫誓约或生命已满）'],['v5.13.0','关底首领的解围改到敌方攻击之后施放，恐惧和冻僵挡不住，首领栏会倒数提示；解围后的弱兵期敌人不再攒粮草、不出法术；首领存档改成可以命名的多个存档：新游戏会先起名字并存到新的存档里，不会覆盖正在进行的存档；标题页列出所有存档，可以继续、改名或删除（删除要点两次确认）；原来的存档自动变成「存档 1」'],['v5.12.0','献祭次数改由宝物「祭鼎」决定：开局不能献祭；每章主线各送一个祭鼎（第一章找到卢植、第二章夺取孟津渡、第三章解围荥阳），每个让每场战斗多献祭 1 次，可以攒；拿到第一个祭鼎前不会出现祭火战术'],['v5.11.0','城里不能再花金币治疗，打不过时可以用凤凰翎复活或重打本章；凤凰翎每章都有（第一章张世平、第二章管辂、第三章典韦的支线），可以攒，每根一次复活'],['v5.10.0','关底首领每 4 回合施放一次解围技（张角「黄天当立」、张让「矫诏夺权」、董卓「焚城迁都」）：提前一回合预告，命中你的每个单位并让增益减半，之后 2 回合首领只派弱兵；念名字的横幅永远在最上层、过长会换行；乡勇改名青州兵；刘备的武将技改名「仁德服众」；唯才是举改为抽 3 张并在本回合多 2 点粮草；火墙、暴雨改用 emoji 图标；没有专门牌序的营地（第二、三章大多数）敌人会循环派出自己的兵，不再两回合就出完；修正：侧栏粮草算式和玩法说明里的升级规则；首领冻僵后会消耗冰冻，张济的围城放箭也会被冻僵打断'],['v5.9.1','冰面改为对站在上面的单位不利：站在冰面上的单位（飞行除外）每次攻击都会打滑，自己获得 1 层冰冻；攻击冰面上的敌人不再让攻击者滑倒'],['v5.9.0','粮草改版：每回合基础收入 5，上限 12，所有牌费用 +1，敌人也一样；猎犬、毒蛇、鼓手、道童、破甲死士留在 1 费，但上场时自身虚弱 2 回合。开局：开场就在的强兵改为敌方第 1 回合结束时赶到，空位由弱兵顶上。董卓躲在吕布身后：先打下虎牢关才能攻打郿坞。远程攻击改为射出飞矢，不再整张卡冲过去。暴雨同时让所有敌人获得 1 层冰冻。升级后的 1、2 费法术改为使用后抽 2 张。修正：净化引起的恐惧会持续到你的回合、阻止首领反击；状态提示写出叠加后的层数；符箭打死目标时标记转给首领；张燕支线的台词'],['v5.8.1','修正：念名字时会把上一次的横幅和伤害数字也留在屏幕上；敌方从第三回合起每回合多 2 点粮草，开局缓冲之后的压力加回来'],['v5.8.0','开局缓冲：敌方开场和前两个回合只会派出费用 2 以内的兵和法术，更强的兵排在后面，等第三回合起才上场，让你有时间先铺下产粮草的兵'],['v5.7.11','念武将技和连携名字期间，技能横幅、连携横幅和伤害数字一直留在屏幕上，念完再淡出'],['v5.7.10','念武将技和连携名字时，动画和操作都会停下来，等念完再继续'],['v5.7.9','「条件满足返还 1 点粮草」全部改成「条件满足时费用 -1」：满足条件的法术在手牌上标出减费，选中后满足条件的目标会发光，打出时直接少花 1 点'],['v5.7.8','伤害数字和加伤来源的字号跟数值走：伤害越高字越大，每项加成按自己的数值显示大小；连携横幅随连携数和最高伤害变大'],['v5.7.7','连携和高额伤害都有名字并会念出来：高额伤害按大小叫势如破竹（10+）、万夫莫敌（20+）、摧枯拉朽（30+）、天崩地裂（50+）；同一次出手触发几种连携时加上双连、三连等'],['v5.7.6','武将技念得更慢，优先用中文男声；设备上没有男声时把音调压低'],['v5.7.5','使用武将技时会念出技能名（用浏览器自带的中文语音；关掉音效时不念）'],['v5.7.4','触发状态反应或地面连携（火海、导电、冰封、蒸汽爆裂、引爆等）时，战场上方弹出「连携」横幅并播放专门的音效'],['v5.7.3','高额伤害有专门的音效和特效：10 点以上弹出大号伤害数字并写出加伤来源，20 点以上再加重低音和震屏'],['v5.7.2','伤害日志写出算式（基础伤害加破甲、标记、法印，减格挡、坚韧、护盾）；天罚日志写出加伤和上限；淬刃对没有格挡的友军不再写「获得 0 层力量」；满级时经验条显示「已满级」；孟津渡王允的对白改对守军'],['v5.7.1','每场战斗的献祭次数随章节增加：第一章 1 次，第二章 2 次，第三章 3 次；祭火战术和阴阳镜的额外次数照旧另加'],['v5.7.0','背景改为东方神话：六个阵营改名为天兵、冥府、真龙、百工、精怪、凶兽，兵种、建筑、宝物、怪物和地图物件都换成东方神话的名字和图标'],['v5.6.8','不产粮草（没有 🌾）的单位攻击和生命各 +1'],['v5.6.7','石巨人和沙暴巨灵自动带入之后的每一章，不占中立卡的 4 个名额'],['v5.6.6','中立卡不再全部带入下一章：每章重新发起始中立卡，另外可以挑 4 张中立卡带走，和阵营卡一样手动选择'],['v5.6.5','武将技的日志先写技能说明，再逐条写实际效果和伤害数字；对友军使用时写「为某某出手」'],['v5.6.4','蒸汽爆裂不再只靠雷鸟：冰精、元戎寒弩、火龙、奇门术士在场时也能引发（冰与火在同一目标相遇，造成 5 + 燃烧层数的伤害）'],['v5.6.3','发布任务的人物都挪到野怪控制区之外：典韦（扫荡酸枣陈留）、陈宫、苏双，开局就能接任务'],['v5.6.2','调度可以用在大型单位上：它和另一排对应两格里的单位互换位置'],['v5.6.1','卡牌和战场单位的数值顺序改为 攻击、粮草、生命：粮草放在中间，生命总在最右边'],['v5.6.0','一批兵种改名，名字贴合能力并带三国背景：弩手→元戎寒弩、剑士→寒锋剑客、枪兵→寒甲枪兵（都和冰冻有关），民兵→乡勇、弓手→射声弓手、骑士→虎豹骑、圣骑士→虎卫军、天使→九天玄女、僧侣→五斗米祭酒、侍僧→道童、随军牧师→随军方士、佣兵→破甲死士、兽人投手→碎石蛮兵、游侠→斥候、炼金师→炼丹方士、草药师→采药郎中、战争领主→督军、元素使→奇门术士'],['v5.5.5','必须打死首领后，首领生命回到原来的数值（取消 v5.2.1 的 +25%）；牵连和遗志各只属于一种状态：牵连只转移标记（敌方单位阵亡时，剩下的标记全部转到首领），遗志只传递狂怒（你的单位阵亡时，狂怒全部传给攻击最高的友军）'],['v5.5.4','去掉“敌军全灭即获胜”：每场战斗都必须打死敌方首领才算赢'],['v5.5.3','敌方单位全灭且没有后续兵力时获胜，现在会写明敌方首领弃阵而逃，不再让人以为是 bug'],['v5.5.2','修正：一格上有多层地形（比如水和油）时，格子上只显示一种，现在每层都并排显示'],['v5.5.1','沙暴巨灵改用通用的溅射规则：自带 1 层溅射（攻击力的 1/4），而且溅射会波及前后左右四个方向'],['v5.5.0','新增增益“溅射”：攻击时同排左右的敌人也受到伤害（每层为攻击力的 1/4，4 层为全额），攻击附带的状态也会溅射出去；新中立卡“旋风斩”给友军溅射；比蒙、远古红龙、独眼巨人、符文巨像、混沌龙自带溅射，战争领主、龙怒、符文锻打可以给友军溅射；新状态组合“横扫千军”（溅射+狂怒）和“燎原”（溅射+燃烧）'],['v5.4.6','挑选带走的阵营卡等界面，点卡片后不再滚回顶部'],['v5.4.5','横屏时敌方首领和英雄的信息移到战场左侧，四排战场都能看到；手机横屏时战场上的卡更紧凑，手牌不再挡住己方后排'],['v5.4.4','领取战利品、升级奖励等弹窗打开时刷新页面，读档后会重新弹出，不会丢失（升级时的三张候选卡也保持不变）'],['v5.4.3','打赢后读档，仍然停在战场上并显示“领取战利品”'],['v5.4.2','“领取战利品”按钮移到手牌上方，和施放法术的按钮同一个位置'],['v5.4.1','修正：回合结束时打赢，“领取战利品”按钮没有出现'],['v5.4.0','打赢后先停在战场上，可以回顾战报，点“领取战利品”再回到地图；战场表面分成三层，互不覆盖：地面（水、冰面、毒沼三选一）、油、火海。比如油可以浮在水上，点燃后火海烧完水还在；冰会把水冻成冰面，但不影响上面的油'],['v5.3.2','去掉护卫规则：近战单位面对空战线时直接攻击敌方首领，不再转去打别的战线；乱民的图标改成一群人，油罐有了图标'],['v5.3.1','狗头人改为符合三国背景的乱民，敌方的“狗头人突袭”改为“裹挟乱民”'],['v5.3.0','全局联动：敌方单位阵亡时，身上的燃烧、中毒、诅咒、破甲、冰冻、标记各有 1 层转到敌方首领（牵连）；你的单位阵亡时，一半增益传给场上攻击最高的友军（遗志）；民兵、矮人战士改为看全场友军；猎王者、比蒙、幼龙、符文巨像按全场带某种状态的单位数加攻击'],['v5.2.1','后排单位被近战攻击时也会反击；冰封大地会把前排相连的水一起冻住；所有敌方首领生命 +25%；修正：激昂在战报里显示、盾击等牌也算后排友军、可配合提示按状态反应计算、天灾和恐惧之王会触发惊惧、返还条件写明包含首领'],['v5.2.0','后排单位被近战攻击时也会反击；战报会写明远程攻击不受反击；牌之间的协同改成一张网：状态反应从 3 种增加到 17 种，每种增益和减益都至少和两种状态反应（比如鼓舞+力量的激昂、力量+破甲的破城、狂怒+燃烧的怒火、辟邪+诅咒的圣罚）；每张牌都既能施加状态、又能从状态获益（比如攻击施加某种状态、攻击带某种状态的目标伤害更高、目标或友军带某种状态时返还 1 点粮草）；盟友牌组同时覆盖增益和减益的多条路线'],['v5.1.14','规则说明修正：只有冻僵的单位才跳过行动；“攻击带火/冰/电”写明是元素（作用于地面表面），不会施加燃烧或冰冻；净化的弱点对敌方首领也生效（恐惧 1 回合）；周仓的“冲锋”不再重复显示'],['v5.1.13','游戏改名为“三国与沙盘”（Sanguo & Shapan）'],['v5.1.12','游戏改名为“三国&沙盘”（Sanguo & Shapan）'],['v5.1.11','战场上的卡牌填满整个格子；选英雄后开始按钮显示所选英雄；余烬之地落在敌方后排时也会烧到敌方首领；张角的天雷在战报里写作天雷'],['v5.1.10','NPC 称呼玩家为将军'],['v5.1.9','挡路提示改成“黄巾渠帅邓茂守着涿县外营”这样的说法'],['v5.1.8','地图上挡路、控制区和击败提示改为显示敌将名字（后面括注地名）'],['v5.1.7','武将技卡只写技能名'],['v5.1.6','武将技改成手牌最前面的一张常驻卡'],['v5.1.5','不需要目标的法术，施放按钮移到手牌上方'],['v5.1.4','游戏里不再写“你的英雄”，改成直接写你选的英雄名字，比如马超；剧情对话里“你”也显示为英雄名字'],['v5.1.3','大型单位（远古红龙、天使等）也可以放在后排，占后排相邻两格'],['v5.1.2','游戏改名为“三国&沙场”（Sanguo & Shachang）'],['v5.1.1','去掉“本回合之后上场的兵种”这类逼你按顺序出牌的效果：火球术改为本回合所有兵种攻击附带燃烧；急行军改为下回合多 1 点粮草'],['v5.1.0','每族三位英雄，每章开始时选一位。英雄技能不占手牌：总有一个小效果，目标身上带有这位英雄擅长的两三种状态时打出大效果；也有通用型英雄，比如曹操抽牌、袁绍加粮草；每位英雄的使用限制不同，有的每场限次，有的要冷却。精灵族主公改为公孙瓒，部将赵云、严纲'],['v5.0.0','改为魔法三国背景：六族主公（刘备、曹操、袁绍、孙坚、公孙瓒、马腾）逐鹿魔法大陆；三章主线改为黄巾之乱、十常侍之乱、讨伐董卓；每场战斗用三国地名命名，敌方首领都是三国人物。旧版存档不通用'],['v4.46.3','第一章难度曲线调整：山口守军、兽人斥候、荒坟、亡者军团变容易一些；哥布林营地、女妖巢穴、巨魔桥头多一到两个敌人'],['v4.46.2','法印加强：除了让你施加的减益多层，你的法术每次伤害也多等于法印的点数（群体法术对每个目标都生效）'],['v4.46.1','献祭改到回合结束弃牌时：点“结束回合”会提示你从要弃掉的手牌里选一张献祭'],['v4.46.0','英雄和敌方首领都会反击：近战单位攻击英雄或首领后，受到 4 点反击伤害（第二章 5，第三章 6），远程不会被反击；我方远程兵生命降低约三分之一；献祭的军魂、法印从下回合开始生效'],['v4.45.0','每场战斗的敌方首领都有自己的名字'],['v4.44.0','按统一的强度模型重新平衡法术：群体法术至少 2 费；魔法箭 2 费 7 伤害、冰锥 2 费 7 伤害、火球 3 费 7 伤害 2 层燃烧、龙息 3 费；祝福改为 2 费并附带 1 层护盾；照明弹附带破甲；瘴气 ×2 后中毒减半；盾击打完护盾减半；战吼附带鼓舞；暴风雪 2 层冰冻 2 伤害；天灾 4 费；碎冰每层 4。民兵、骷髅兵攻击 3，精灵弓手攻击 2，毒蛇施加 3 层中毒'],['v4.43.1','碎冰加强：每层冰冻 5 点伤害；冻僵的目标伤害翻倍（冻僵且有 3 层冰冻的目标受 30 点）；也能打冰冻的敌方首领'],['v4.43.0','所有 2 费及以上的法术费用 -1；单体法术再加强：魔法箭 9、冰锥 8、火球 12、审判基础 8、灵魂收割 ×3、引爆 ×4，碎甲术、衰败诅咒、毒火瓶各多 1 层，荆棘缠绕上限 +15'],['v4.42.1','1 费兵生命再降：大多只有 2 点生命（矮人战士 4 点），挨一下就倒，不能靠它们站场；佣兵攻击回到 3'],['v4.42.0','最弱的一批兵种（各派系的基础兵、猎犬、佣兵、毒蛇、鼓手、侍僧）降到 1 费，属性相应下调。首回合 3 点粮草不再剩下 1 点用不掉'],['v4.41.2','审判的加成上限提高到 30，代价是之后所有友军的护盾、格挡、力量减半，鼓舞消失。'],['v4.41.1','献祭递减改为 +2、+1、+1；不死鸟之羽提前到第一个任务“拜访村长”就给。'],['v4.41.0','不再鼓励只堆兵、只叠护盾的打法：第一章多数敌方首领坚韧 +1（低攻击的兵很难直接打动，要靠燃烧、中毒、破甲等状态）；新增敌方法术“破阵”清掉你所有护盾和格挡；箭雨伤害 2 → 4。'],['v4.40.0','龙巢改为少而贵：龙更贵更强，起始牌组换成龙翼扇击和龙吼两种前期防守法术；同类献祭效果递减；单位护盾最多 8 层；费用 3 以上的敌方单位攻击 +1；魔王的战嚎推后，决战时村长每回合多给 2 点粮草；血誓不再给力量；冰封大地会冰冻前排敌人；修正“undefined点燃”记录。'],['v4.39.0','冰冻本身不再跳过行动，只是叠层；叠到 3 层时冻僵，跳过下一次攻击或施法并消耗 3 层冰冻。'],['v4.38.0','冰冻改为可叠加（最多 3 层）、不随回合消失：每次该攻击或施法时跳过并消耗 1 层，可以跨回合积累；碎冰按冰冻层数造成伤害。'],['v4.37.1','冰冻敌方首领有用了：首领被冰冻时跳过下一次施法。'],['v4.37.0','第一章的“保卫村庄”任务奖励不死鸟之羽：战败时复活一次，用过就化为灰烬。'],['v4.36.0','新增四张一次改变多格地形的法术：沼泽术、洪流、余烬之地（目标格和相邻格），冰封大地（敌方整排前排）。'],['v4.35.2','开战前点“先不打”，英雄会退回到最近的控制区以外。'],['v4.35.1','盾击、荆棘绽放、横扫在对面战线空着时改打敌方首领。'],['v4.35.0','敌方首领施法时战场上会弹出法术名并让首领发光；更新日志按钮；刚上场的敌人不再显示错误的攻击预告；法术专精的代价改为不能献祭兵种牌。'],['v4.34.0','多张高级组合兵种获得冲锋；献祭不再给粮草，每场最多 3 次，献祭兵种还是法术成为不可逆的取舍。'],['v4.32.1','击败第二章魔王获得沙暴巨灵（攻击 15、生命 45、溅射）；敌人优先站在中间的战线。'],['v4.31.1','后排近战：第一回合不动，第二回合走上前排，第三回合开始攻击（敌我双方都一样）。'],['v4.31.0','单体法术全面加强，跟上翻倍后的单位生命。'],['v4.30.0','击败第一章魔王获得觉醒的石巨人（攻击 10、生命 50），会带入下一章。'],['v4.29.1','这回合不能行动的单位标 💤。'],['v4.29.0','大部分强大的敌方近战单位先在后排登场，给你多一回合准备。'],['v4.28.3','手机横屏也能看到整个战场。'],['v4.28.2','野怪控制区只显示斜线，不再有外框。'],['v4.28.1','点战场上的格子可以查看地形效果。'],['v4.28.0','敌方单位上场后也要等一回合才攻击（冲锋除外）；修复狗头人和大型单位重叠。'],['v4.27.0','每场战斗前用卡牌界面展示盟友的牌和你的牌组。'],['v4.26.1','城里可以只治疗 1 点生命。'],['v4.26.0','盟友牌分布在多条路线上，很少重复。'],['v4.25.0','每种战术都同时配合两到三条路线。'],['v4.24.0','中高级建筑降价，顶级建筑 1300 → 800。'],['v4.23.3','炮灰改名为狗头人；新卡配图标。'],['v4.23.2','调度改为 0 费。'],['v4.23.1','调度会再触发一次被调度单位的上场效果。'],['v4.23.0','每条路线都有靠场上条件触发的范围伤害牌：碎冰、齐射、瘴气、厄运、盾击、荆棘绽放、横扫、电火花。'],['v4.22.0','盟友牌大幅增加；没用完的粮草默认作废，只有带"屯粮"的兵种在场时才留一半。'],['v4.21.0','每场战斗有一回合敌人会召来一大群狗头人。'],['v4.20.0','双方用同一套粮草规则：每回合 3 加上场上单位的 🌾；双方单位都更耐打；英雄粮草不再成长；战术代价不再扣英雄生命。'],['v4.19.0','粮草产出成为兵种的基本属性（🌾）。'],['v4.18.0','粮草在战斗中逐步增长。'],['v4.17.0','首战改为被地形围住、与黑暗领主先锋的决战，盟友是祝融夫人。'],['v4.16.0','各阵营之间通过状态和属性形成路线配合。'],['v4.15.0','盟友牌与战前对话、牌库查看、第一章敌人改为固定出牌顺序。']];
function changelogHTML(){return `<h3>更新日志</h3><div class="small" style="max-height:60vh;overflow-y:auto">${CHANGELOG.map(([v,t])=>`<p><b>${v}</b>　${esc(t)}</p>`).join('')}<p class="mute">更早的版本：地图、阵营、章节、建筑、状态组合等基础玩法。</p></div><div class="row" style="margin-top:10px"><button data-a="closeModal">关闭</button></div>`}
function titleHTML(){
 const slots=slotList();
 return `<section class="title"><div><div class="title-top"><h1 class="brush">三国与沙盘</h1><p class="ver">Sanguo &amp; Shapan</p><p class="ver">${VERSION} · 六路主公</p>
 <p>汉末，神州大乱，妖魔四起。黄巾作乱，十常侍弄权，董卓篡国。你是一方之主，要率领自己的阵营探索地图、经营城堡、完成主线与支线任务。每一名士兵、每一道法术都是牌组里的一张卡，遇敌时把它们打上五条战线，击溃敌方首领。</p>
 <div class="banners">${['🛡️','💀','🐉','⛏️','🦌','🐗','👺'].map((c,i)=>`<span class="tok ${i===6?'boss':'town'}" style="width:52px;font-size:28px">${c}</span>`).join('')}</div></div>
 ${slots.length?`<div class="slots">${slots.map(x=>`<div class="slot-row"><div class="slot-n"><b>${esc(x.name)}</b><span class="small mute">${esc(x.info||'')}${x.t?(x.info?' · ':'')+new Date(x.t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):''}${driveHost()&&x.synced!=null&&x.t>x.synced?' · 未同步':''}</span></div><button class="pri" data-a="continue" data-i="${x.id}">继续</button><button data-a="slotRename" data-i="${x.id}">改名</button><button data-a="slotDel" data-i="${x.id}">${delArm===x.id?'确认删除':'删除'}</button></div>`).join('')}</div>`:''}
 <div class="title-end">${driveHTML()}<div class="row" style="justify-content:center"><button class="${slots.length?'':'pri'}" data-a="new">新游戏</button><button data-a="help">玩法说明</button><button data-a="codex">百科</button><button data-a="changelog">更新日志</button>${muteBtn()}</div><p class="small mute" style="text-align:center;margin-top:8px"><a href="https://atry.github.io/SS/privacy.html" target="_blank" rel="noopener">隐私政策</a> · <a href="https://atry.github.io/SS/terms.html" target="_blank" rel="noopener">服务条款</a></p></div></div></section>`;
}
function heroBoxes(f,cur,act){const hs=HEROES[f]||[];const c=cur||hs[0]&&hs[0].id;return `<h3>选择本章的英雄</h3><p class="small mute">英雄的技能不占手牌，每位英雄的使用限制不同。</p><div class="fac">${hs.map(h=>`<button class="box ${c===h.id?'on':''}" data-a="${act}" data-i="${h.id}"><h3 class="brush" style="font-size:24px">${h.n}</h3><span class="small"><b>${h.sk.n}</b>：${h.sk.d}</span><span class="small mute">${skLimit(h.sk)}</span></button>`).join('')}</div>`}
function factionBoxes(cur,act){
 return `<div class="fac">${Object.entries(FACTIONS).map(([k,f])=>`<button class="box ${cur===k?'on':''}" data-a="${act}" data-i="${k}">
  <h3 class="brush" style="font-size:28px">${f.lord}</h3><span class="small"><b>${f.n}之主</b></span><span class="small">${f.d}</span><span class="small"><b>阵营牌</b>：${f.trait}</span>
  <span class="units">${Object.values(CARDS).filter(c=>c.f===k&&c.t==='unit'&&!c.legend).map(c=>c.n).join('、')}</span></button>`).join('')}</div>`}
function factionHTML(){
 return `<section class="page"><h1 class="brush">选择你的阵营</h1><p class="mute">阵营决定你能在城堡里建造的建筑和招募的兵种。每进入新的一章都可以更换阵营。</p>
 ${factionBoxes(S.pick,'pickFac')}${S.pick?heroBoxes(S.pick,S.pickHero,'pickHero'):''}<div class="row"><button class="pri" data-a="startGame">以「${heroOf(S.pick,S.pickHero).n}」开始第一章</button><button data-a="toTitle">返回</button></div></section>`}
function helpHTML(){return `<h3>玩法说明</h3>
<p><b>章节与任务</b>：游戏共三章。每章有一条主线任务链，左侧任务栏会显示当前目标。完成主线前几步后，最终首领的结界才会解除。任何一场战斗失败都会让本章失败（有凤凰翎的复活机会时除外），之后可以从本章开头重来。地图上带“!”的人物有任务可接。</p>
<p><b>阵营</b>：天兵（曹操）、冥府（袁绍）、真龙（刘备）、百工（孙坚）、精怪（公孙瓒）、凶兽（马腾）六个阵营兵种和特性各不相同，选阵营时可以看到每个阵营的特性。进入新章节时可以换阵营，并继承英雄的一部分等级（先学会的那些本领）、生命、全部宝物、打败章末首领得到的牌，以及你挑选的最多 4 张中立卡和最多 4 张阵营卡；每章另发一套新的起始阵营卡。金币不带入下一章，每章从固定的启动资金开始。</p>
<p><b>自动战斗与评分</b>：战斗中可以随时点「自动战斗」交给电脑打，再点一次停止。自动战斗也会使用武将技，但不会献祭，出牌也比较死板。开战前，本场的盟友会和你约定几回合拿下；每场胜利后有评分表，评级只看用了几个回合获胜，比约定少用一回合就高一档。英雄掉血、造成的伤害、触发的连携等只是统计。每章结束时会汇总本章所有战斗。</p>
<p><b>大地图</b>：点格子显示路线，再点一次出发，英雄会一路走过去。没有天数和行动力限制，怪物也不会随时间变强，按自己的顺序探索即可。金矿在占领时一次性给金币，金币只来自战斗、宝箱、任务和金矿。</p>
<p><b>城堡</b>：在城堡里可以花金币建造建筑、招募本阵营的阵营卡（城里不能治疗；每打赢一场战斗，英雄恢复损失生命的一半）。牌组越大越有优势：牌库里剩的牌越多，每回合抽得越多（剩 16 张以上抽 4，24 张以上抽 5，32 张以上抽 6，40 张以上抽 7，否则抽 3），而且洗牌晚。</p><p><b>控制区</b>：每只野怪控制它周围的 8 格（地图上画着红色斜线），打败它之前这些格子不能通过，守在里面的宝物也拿不到。要开战，直接点野怪本身。</p><p><b>战场表面</b>：战场上的每一格最多同时带三层表面：地面（水、冰面、毒沼三选一）、油、火海，不同层可以共存，比如水上浮着油。有些兵种和法术会铺表面或带元素（火、冰、电）。元素落到表面上会改变它，而且会传遍<b>相连的同种表面</b>（同排左右相邻、同一战线前后相邻，双方前排在同一战线面对面也算相连）。${Object.values(SURF).map(f=>`<b>${f.ch}${f.n}</b>：${f.d}`).join('')}电流或火海如果连到敌方后排，会波及敌方首领；如果连到你自己这边，也会伤到你的单位。${Object.entries(ELEMG).map(([k,[g,n]])=>`<b>${g}${n}</b>：${ELEMD[k]}`).join('')}</p><p><b>全局联动</b>：标记和狂怒能跨战线传递。敌方单位阵亡时，身上剩下的标记全部转到敌方首领身上（牵连）；你的单位阵亡时，身上的狂怒全部传给你场上攻击最高的友军（遗志）。</p><p><b>状态组合</b>：两种状态相遇会产生额外效果。${REACT.map(r=>`<b>${r[2]}</b>（${ST[r[0]].n}+${ST[r[1]].n}）：${r[3]}`).join('；')}。</p><p><b>阵营卡与中立卡</b>：在城堡里招募的是<b>阵营卡</b>，卡面写着所属阵营。战利品、宝箱和升级里的三选一都是<b>中立卡</b>。写着<b>任务</b>的卡只能通过完成任务得到，不会出现在随机三选一里。精英怪有机会掉落本阵营的精英卡（每种最多一张）。</p><p><b>升级卡牌</b>：在城堡里可以花金币把牌组里的一张本阵营卡换成升级版（名字带 +），中立卡不能升级。每张牌的升级各不相同：有的加攻击或生命，有的多附带一种状态，有的放宽效果的条件；查看卡牌时可以对比升级前后。</p>
<p><b>英雄反击</b>：英雄和敌方首领都不会主动攻击，但近战单位打到英雄或首领时，会受到反击（第一章 4 点，第二章 5 点，第三章 6 点）。远程攻击不会被反击。首领恐惧或冻僵时不反击。</p><p><b>战斗</b>：每回合抽牌（牌组越大抽得越多）并获得粮草。每回合的粮草收入是基础粮草加上你场上单位的 🌾。基础粮草每章从 3 点起，城堡每扩建一次 +1，最多 5 点。收入最多 12 点（屯粮留下的另算，所以总粮草可以超过 12）。🌾 是兵种的基本属性，和攻击、生命并列，大约一半兵种有。没用完的粮草默认作废；场上有带“屯粮”的兵种时，留一半到下回合（最多 3）。兵种卡放进己方空战线，法术卡直接生效或选择目标。点“结束回合”后，你的单位从左到右攻击对面同一战线的敌人，对面无人就直接攻击敌方首领；近战攻击单位后，幸存的目标会反击（飞行单位越过前排打后排也一样）；远程攻击不会被反击，恐惧或冻僵的单位也不反击。然后敌人以同样方式攻击，对面无人时伤害打到你的英雄。刚上场的单位下回合才能攻击（冲锋除外），这一回合不能行动的单位（刚上场或冻僵）旁边标着 💤；敌人也一样，新上场的敌方单位要等下一次敌方攻击过后才会出手，开战时就在场上的也算新上场。大部分强大的近战敌人（费用 5 及以上）会先在后排登场，走上前排要用掉一回合，所以比普通敌人再晚一回合出手。只有把敌方首领的生命打到 0 才算获胜，消灭所有敌方单位并不能结束战斗；敌方首领会不断召来援军。</p>
<p><b>开局缓冲</b>：开战时就在场的敌人里，费用 4 以上的强兵会在敌方第 1 回合结束时才赶到，空位先由后面最近的弱兵顶上。</p>
<p><b>敌方出牌</b>：每处敌人都有一副固定顺序的牌，敌人也有粮草，规则和你一样：每回合收入 4 加上它场上单位的 🌾（第 3 回合起再 +1），最多 12 点。敌方首领会攒粮草：没用完的全部留到下回合。敌人按顺序出牌，下一张付不起就停下攒粮草。下回合要出的牌会提前亮出来，单位会显示它要进入的格子，法术会显示效果和目标。同一场战斗每次打都一样。敌方场上最多同时有 4 个单位（乱民不算）；牌出完后如果标着“循环”，会从中间某张开始重复。首领有更多生命和坚韧，普通攻击很难打动它，要靠状态叠加打出爆发。</p><p><b>敌方战术</b>：第一章最初几处敌人不带敌方战术，之后每处敌人都有固定的战术，一次教一种；每章的首恶（张角、张让、吕布）有自己的技能，吕布另带“坚守”。点开地图上的敌人就能看到它的战术和弱点。</p><p><b>前排与后排</b>：每方 5 条战线，每条分前排和后排。攻击时先打对面同一战线的前排，前排空了打后排，两排都空才打到首领或英雄。近战单位只在前排出手，放在后排的近战会在前排空出来时自动顶上，走上前排要用掉这个单位的一回合：刚放到后排的近战，第一回合不动，第二回合走到前排，第三回合才开始攻击；远程单位前后排都能攻击，放后排更安全。飞行单位越过前排，直接攻击对面后排，后排空了就打首领或英雄。大型单位占据同一排相邻两条战线（前排后排都可以），同时攻击两条战线，需要同一排两个相邻的空格才能放下；放在后排的大型近战单位要等前排两格都空出来才能顶上。没有目标的法术选中后点“施放”。</p><p><b>相邻</b>：指同一排左右相邻的格子，前排和后排之间不算相邻。</p><p><b>空战线</b>：任何单位面对空着的战线，都直接攻击敌方首领（敌方单位则攻击你的英雄）。近战打首领会受到首领的反击，远程不会。</p><p><b>战术与献祭</b>：每场战斗看完起手牌后，从随机给出的 3 种战术（含代价明显的誓约）中选 1 种，整场生效。献祭要靠宝物「祭鼎」：每章主线各送一个，每个让每场战斗多献祭 1 次，可以攒（有些战术和宝物会再多给几次）；没有祭鼎时不能献祭；每回合最多 1 次：点“结束回合”时，会提示你从要弃掉的手牌里选一张献祭。献祭不给粮草，效果从下回合开始生效：献祭兵种卡提升军魂（之后上场的兵种获得等量力量），献祭法术卡提升法印（你的法术伤害多等量点数，你施加的减益多等量层数）。同一类献祭得越多，效果越少：军魂和法印都是第一次 +2，之后每次 +1。献祭的牌本场不再出现。次数有限，所以献祭兵种还是法术是不能反悔的取舍。</p><p><b>冷箭</b>：普通敌将每两个敌方回合在敌方攻击前对你的英雄放一次冷箭（第一章 2 点，之后 3 点起，每四回合 +1），被恐惧或冻僵时不放；关底首领则每回合用技能同时伤害你的英雄和场上每个单位。打赢一场战斗后，英雄恢复损失生命的一半。</p><p><b>首领</b>：首领有格挡、免疫和越来越痛的技能，不攒状态很难打穿。燃烧、中毒无视格挡；破甲抵消格挡；诅咒让敌兵阵亡时连累被诅咒的同伴和首领；恐惧让首领不反击（普通首领还会停手一回合，关底首领照放每回合的技能，但牌序里的法术会被挡住）；“引爆”把减益层数一次换成伤害。</p><p><b>状态</b>：${Object.values(ST).map(x=>`<b>${x.n}</b>（${x.g?'增益':'减益'}${x.el?'，'+x.el:''}）：${x.d}`).join('；')}。</p><p><b>状态反应</b>：冰与火、恐惧与诅咒、中毒与燃烧之间的反应需要特定阵营卡在场才会发生（雷鹏、冤魂、蛊师）。辟邪挡下减益时会化为护盾。</p><p><b>难度预估</b>：点开地图上的敌人，会看到按你当前牌组模拟出的难度和预计损失生命；敌人图标右上角的小圆点颜色也代表难度（绿、黄、橙、红）。</p><p><b>牌组大小</b>：牌库抽空洗牌时英雄获得 2 层破甲，敌人每次对英雄造成的伤害 +1（可以累积，越拖越危险），牌组越大越晚洗牌。每回合抽牌数看牌库里还剩多少张：剩 16 张以上抽 4，24 张以上抽 5，32 张以上抽 6，40 张以上抽 7，否则抽 3，所以刚洗完牌时抽得最多。</p>
<p><b>关键词</b>：${Object.entries(KWHELP).map(([k,v])=>`<b>${k}</b>：${v}`).join('；')}。</p>
<div class="row"><button data-a="closeModal">知道了</button></div>`}
function dialogHTML(d){
 return `<h3 class="brush" style="font-size:26px">${esc(d.t)}</h3><div class="story" style="margin:10px 0">${(d.lines||[]).map(([sp,tx])=>`<p><span class="speaker nb">${esc(sp==='你'&&heroName()?heroName():sp)}：</span>${esc(tx)}</p>`).join('')}</div>
 ${d.extra?`<p class="quest side"><b>任务目标</b>${esc(d.extra)}</p>`:''}${d.reward?`<p class="quest"><b>获得奖励</b>${esc(d.reward)}</p>`:''}
 <div class="row"><button class="pri" data-a="closeModal">${d.then?'迎战':'继续'}</button></div>`}
function showDialog(d){if(S&&S.screen!=='battle'){const l=d.lines||[];mlog(l.length===1&&l[0][0]==='旁白'?`${d.t}：${l[0][1]}`:d.t)}modal=()=>dialogHTML(d);modal.dlg=d;render()}

function armyOf(o){{const en=encOf(o);if(en)return en.seq.filter(x=>x[0]!=='!')}if(o.boss&&CH().boss&&CH().boss.seq)return CH().boss.seq.filter(x=>x[0]!=='!');const extra=o.boss?0:(G.xArmy!=null?G.xArmy:CH().growth(week()));const a=[...o.army];for(let i=0;i<extra;i++)a.push(o.army[i%o.army.length]);return a}
G.armyOf=armyOf;
// Commander HP multiplier (was 1.25 in v5.2; back to 1 once wins require killing the commander).
const CMDK=1;
function cmdHp(o){const en=encOf(o);if(o.boss){const d=CH().objs().find(x=>x.boss);return Math.max(50,Math.round((en?en.cmd:(d?d.cmd:o.cmd))*CMDK)-S.bossMod)}if(en)return Math.round(en.cmd*CMDK);return Math.round((CH().cmdBase+CH().cmdPer*armyOf(o).length+(o.elite?8:0))*(G.cmdK||0.9))}
function questNpc(o){const st=curStep();if(st&&((st.k==='talk'&&st.npc===o.key)||(st.k==='fetch'&&st.giver===o.key&&st.items.every(k=>S.items[k]))))return true;
 const q=CH().side.find(q=>q.giver===o.key);if(q&&(!S.side[q.id]||(S.side[q.id]==='active'&&(condMet(q)||(q.k==='fetch'&&q.items.every(k=>S.items[k]))))))return true;return false}
const OBJ_EMO={elder:'👴',hermit:'🧓',miner:'👷',veteran:'💂',caravan:'🧕',astro:'🔭',deserter:'🏃',priest:'⛪',hunter:'🏹',relic:'🏆',starmap:'🗺️',shard1:'💎',shard2:'💎'};
function tokHTML(o){
 if(o.type==='monster'){const n=armyOf(o).length;const e=EST[estKey(o)];return `<span class="tok mon ${o.elite?'elite':''}">${ico(MON[o.army[0]].ch)}<span class="n">${n}</span>${e?`<span class="edot" style="background:${ESTC[e.lv]}"></span>`:''}</span>`}
 if(o.type==='castle'){const e=!sealed()&&EST[estKey(o)];return `<span class="tok boss ${sealed()?'seal':''}">🏯${e?`<span class="edot" style="background:${ESTC[e.lv]}"></span>`:''}</span>`}
 if(o.type==='town')return `<span class="tok town">🏰</span>`;
 if(o.type==='mine')return `<span class="tok mine ${o.own?'own':''}">💰</span>`;
 if(o.type==='chest')return `<span class="tok chest">🎁</span>`;
 if(o.type==='shrine')return `<span class="tok shrine">📜</span>`;
 if(o.type==='well')return `<span class="tok well">💧</span>`;
 if(o.type==='altar')return `<span class="tok altar">🏮</span>`;
 if(o.type==='npc')return `<span class="tok npc ${questNpc(o)?'q':''}">${OBJ_EMO[o.key]||o.ch}</span>`;
 if(o.type==='item')return `<span class="tok item">${OBJ_EMO[o.key]||o.ch}</span>`;
 if(o.type==='portal')return `<span class="tok portal ${portalOn(o)?'two':'exit'}">🌀</span>`;
 if(o.type==='gate')return `<span class="tok gate">🚧</span>`;
 if(o.type==='obelisk')return `<span class="tok obel ${o.visited?'on':''}">🪨</span>`;
 return '';
}
function threat(o){const p=armyOf(o).reduce((s,u)=>s+MON[u].atk+MON[u].hp,0)+cmdHp(o)/2;return p<25?'弱':p<40?'中等':p<60?'强':'极强'}
function dirName(o){const v=o.y<4?'北':o.y>7?'南':'';const h=o.x<5?'西':o.x>10?'东':'';return (h&&v?h+v:v||h)||'中部'}
function objInfo(o){
 if(!o){const g=sel&&guardOf(sel.x,sel.y);return g?`<h3>控制区</h3><p>这一格在${esc(g.name)}周围，${esc(foeName(g))}守着这一带（敌营周围 8 格），打败他之前不能通过。直接点野怪本身才会开战。</p>`:'<p class="mute small">点地图上的格子查看信息并规划路线。</p>'}
 const name=o.name||OBJNAME[o.type];let d='';
 if(o.type==='monster'||o.type==='castle'){const a=armyOf(o);const cnt={};a.forEach(u=>cnt[u]=(cnt[u]||0)+1);
  d=`<p><b>守将</b>：${esc(foeName(o))}</p>`+estLine(o)+`${o.etac?`<p class="etac"><b>敌方战术：${ETAC[o.etac].n}</b>　${ETAC[o.etac].d}<br><b>弱点</b>：${ETAC[o.etac].weak}</p>`:''}${o.elite?'<p><b>精英</b>：更强，击败后必得一件宝物，战利品更好。</p>':''}${encOf(o)?`<p class="small"><b>敌方出牌顺序</b>：${encOf(o).seq.map((x,i)=>(i===(encOf(o).open||(o.boss||o.elite?3:1))?'｜':'')+(x[0]==='!'?`${ESP[x.slice(1)].n}（法术）`:MON[x].n)).join(' → ')}${encOf(o).loop!=null?`，之后从第 ${encOf(o).loop+1} 张开始循环`:''}。竖线前的牌开战时就已上场；其中费用 4 以上的强兵在敌方第 1 回合结束时才赶到，空位先由后面最近的弱兵顶上。</p>`:''}<p>敌方首领生命 ${cmdHp(o)}${encOf(o)&&encOf(o).armor?` · 坚韧 ${encOf(o).armor}`:''}${!o.boss&&o.immune&&o.immune.length?`，免疫${o.immune.map(k=>ST[k].n).join('、')}`:''}</p><p class="small">${Object.entries(cnt).map(([u,c])=>`${MON[u].n}×${c}（${monAtk(u)}/${MON[u].hp}${KW(MON[u])?'，'+KW(MON[u]):''}${MON[u].ht?'，'+MON[u].ht:''}）`).join('<br>')}</p>${o.boss?`<p class="small">${CH().boss.n}：${CH().boss.desc}</p>${sealed()?'<p class="small" style="color:var(--red)">被结界封锁，先推进主线任务。</p>':''}`:''}`}
 else if(o.type==='mine')d=o.own?'<p>已占领。</p>':`<p>走上去即可占领，一次性获得 ${mineGold()} 金币。</p>`;
 else if(o.type==='chest')d='<p>可能有金币、经验、一次选卡或一件宝物。</p>';
 else if(o.type==='shrine')d=o.used?'<p>已经参拜过。</p>':'<p>参拜后免费获得一张随机中立法术。</p>';
 else if(o.type==='well')d=o.used?'<p>泉水已经干涸。</p>':'<p>只能喝一次，回复 40 点生命。</p>';
 else if(o.type==='altar')d=o.used?'<p>祭坛的力量已经耗尽。</p>':'<p>使用后生命上限 +8。</p>';
 else if(o.type==='town')d='<p>建造建筑，招募本阵营的阵营卡，升级卡牌。</p>';
 else if(o.type==='npc')d=questNpc(o)?'<p>有话要对你说。</p>':'<p>走过去和他交谈。</p>';
 else if(o.type==='item')d='<p>一件任务物品，走上去拾取。</p>';
 else if(o.type==='portal'){const r=byKey(o.req);d=portalOn(o)?'<p>双向传送阵：走上去回到城堡；在城堡里也可以传送到这里。</p>':`<p>传送阵，尚未开启。击败或打开「${r.name}」后启用。</p>`}
 else if(o.type==='gate')d=`<p>${esc(o.lock)}</p>`;
 else if(o.type==='obelisk')d=o.visited?'<p>已经激活。</p>':'<p>走上去激活。</p>';
 return `<h3>${esc(name)}</h3>${d}`;
}
function questHTML(){
 const st=curStep();const C=CH();
 let h=`<h3>任务</h3>`;
 if(st)h+=`<div class="quest"><b>主线：${st.t}</b><span class="small">${st.d}</span></div>`;
 for(const q of C.side){const s=S.side[q.id];if(s==='active')h+=`<div class="quest side"><b>支线：${q.t}</b><span class="small">${q.d}</span></div>`}
 if(!st)h+='<p class="small">本章任务已完成。</p>';
 return h}
function mapHTML(){
 const h=S.hero;let cells='';
 const pathSet={};let destKey='';
 if(plan){plan.path.forEach(p=>{pathSet[p.x+','+p.y]='path'});const l=plan.path[plan.path.length-1];destKey=l.x+','+l.y}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=x+','+y,t=tAt(x,y);const seen=S.seen[k];const o=objAt(x,y);
  let cls='t '+(t==='.'?'':t)+(seen?'':' fog')+(pathSet[k]&&!o&&!(h.x===x&&h.y===y)?' '+pathSet[k]:'')+(k===destKey?' dest':'')+(seen&&passable(x,y)&&guardOf(x,y)?' zone':'');
  let inner='';if(h.x===x&&h.y===y)inner='<span class="tok hero">🤴</span>';else if(o)inner=tokHTML(o);
  cells+=`<button class="${cls}" data-a="tile" data-x="${x}" data-y="${y}" aria-label="${x},${y}">${inner}</button>`}
 const need=lvNeed(h.cl||0);
 const selObj=sel?objAt(sel.x,sel.y):null;
 const income=0;
 return `<div class="top"><h2 class="brush">${CH().name}</h2><span class="stat">${FAC().n}</span>
 <span class="stat">金币 <b>${S.gold}</b></span>
 <button data-a="menu" aria-label="菜单">☰ 菜单</button></div>
 <div class="mapwrap"><div class="mapscroll"><div class="map ${CH().theme}">${cells}</div></div>
 <div class="side">
  <div class="box">${questHTML()}</div>
  <div class="box"><h3>${esc(heroName()||'英雄')} · ${h.lv} 级</h3>
   <div class="small">生命 ${h.hp}/${h.maxHp}</div><div class="bar"><i style="width:${h.hp/h.maxHp*100}%"></i></div>
   <div class="small" style="margin-top:4px">${`经验 ${h.xp}/${need}`}</div><div class="bar g"><i style="width:${Math.min(100,h.xp/need*100)}%"></i></div>
   <div class="small" style="margin-top:4px">${S.lives>0?`复活机会 ${S.lives} 次 · `:''}牌组 ${S.deck.length} 张，战斗中刚洗完牌时每回合抽 ${BASE_DRAW+deckBonus(S.deck.length)} 张</div>${(()=>{const c=infoChips(null);return c?`<div class="ichips" style="margin-top:6px">${c}</div>`:''})()}
   <div class="row" style="margin-top:8px"><button data-a="deck">查看牌组</button>${(()=>{const t=S.objs.find(o=>o.type==='town');return t&&t.x===h.x&&t.y===h.y?'<button data-a="openTown">进入城堡</button>':''})()}</div></div>
  <div class="box">${objInfo(selObj)}${plan?`<p class="small mute">再点一次目标格子出发。</p>`:''}</div>
  <div class="box"><h3>日志</h3><div class="log mlog">${(S.mlog||[]).length?S.mlog.slice().reverse().map(t=>`<div>${t}</div>`).join(''):'<div class="mute">还没有发生什么。</div>'}</div></div>
 </div></div>`;
}
// Symbol language for compact cards: no words, only glyphs. Each card is a list of clauses
// separated by '|'; each clause is space-separated tokens (see SYMG and symTok). The full text
// always shows when a card is selected, and the codex explains every glyph.
const SYMG={
 // statuses
 str:'💪',guard:'🧱',shield:'🛡️',insp:'📯',regen:'🌿',holy:'😇',rage:'💢',swift:'💨',burn:'🔥',poison:'☠️',frozen:'❄️',numb:'🥶',sunder:'🪓',weak:'🥀',curse:'🕸️',mark:'🎯',awake:'⭐',splash:'💥',fear:'😱',dbf:'⛓️',
 // keywords
 wide:'🐘',armor:'🪨',ranged:'🏹',flying:'🕊️',charge:'🐎',pray:'🙏',drain:'🩸',
 // triggers
 in:'🆕',atk:'⚔️',turn:'🔄',ctr:'↩️',aura:'🌀',awk:'⭐',store:'📦',hit:'💘',
 // targets
 T:'👉',E:'👹',EC:'👹👑',C:'👑',A:'👥',A1:'👤',N:'↔️',L:'💔',R:'🎲',RE:'🎲',H:'🏯',S:'🔸',LN:'⇅',SD:'⇆',ALL:'🌐',
 // terrain and elements
 '~water':'💧','~oil':'🛢️','~swamp':'🟢','~fire':'🌋','~ice':'🧊','el:fire':'♨️','el:ice':'🌨️','el:thunder':'🌩️',
 // effects
 d:'🗡️',h:'✚',hfull:'✚✚',draw:'🃏',e:'🌾',ign:'🚫🧱',lock:'🔒',clear:'🧹',push:'↶',redraw:'🔁',keep:'📌',summon:'📜',swap:'⇵',
};
const SYMNAME={str:'力量',guard:'格挡',shield:'护盾',insp:'鼓舞',regen:'再生',holy:'辟邪',rage:'狂怒',swift:'疾风',burn:'燃烧',poison:'中毒',frozen:'冰冻',numb:'冻僵',sunder:'破甲',weak:'虚弱',curse:'诅咒',mark:'标记',awake:'觉醒',splash:'溅射',fear:'恐惧',dbf:'任意减益',
 wide:'大型',armor:'坚韧',ranged:'远程',flying:'飞行',charge:'冲锋 / 本回合即可攻击',pray:'祈祷',drain:'吸血',
 in:'上场时',atk:'攻击时',turn:'回合开始时',ctr:'反击时',aura:'在场时',awk:'觉醒后',store:'屯粮',hit:'受到伤害时',
 T:'目标',E:'所有敌方单位',EC:'所有敌方单位和首领',C:'敌方首领',A:'所有友军',A1:'一个友军',N:'同排相邻的友军',L:'生命最低的友军',R:'随机一个友军',RE:'随机一个敌人',H:'你的英雄',S:'自身',LN:'同一战线',SD:'目标两侧',ALL:'战场上所有单位',
 '~water':'变成水','~oil':'变成油','~swamp':'变成毒沼','~fire':'变成火海','~ice':'变成冰面','el:fire':'火元素','el:ice':'冰元素','el:thunder':'雷元素',
 d:'伤害',h:'回复生命',hfull:'回满生命',draw:'抽牌',e:'粮草',ign:'无视格挡',lock:'不会减弱 / 不被消耗',clear:'清除',push:'扇回后排',redraw:'手牌洗回再抽',keep:'保留手牌',summon:'召唤兵种',swap:'换排',cost:'费用',
};
/* ================= ABILITY SCHEMA =================
   One description per card drives both the compact symbol rows and the full Chinese text.
   A card is a list of clauses separated by '|'. A clause is space-separated tokens:
     trigger   in atk post turn ctr aura awk shieldhit (none = when played, for spells)
     wake:C    awakening condition (kill, mark, regen4, allyregen4, half, insp, guard4)
     condition ?X target has X (several = any of them), ?dbf target has a debuff, ?~water target on water,
               !X self has X, #X per other ally with X, #?X another ally has X, %X per enemy (with commander) with X
     '>'       then the target: T E EC C A A1 N L R RE H S TL LN SD ALL, optionally filtered as A?X E?X EC?X N?X
     effects   Xn (status, n stacks or turns), Xx2 (double), X½ (halve), d N, d:EXPR (damage formula), ign,
               a+N / a+:EXPR (attack bonus), x2 (attack damage doubled), h N, hfull, draw N, e+N, swift, charge,
               push, redraw, keep N, summon, swap, ~terrain (cell becomes), el:X (attack element),
               lock (does not wear off / is not used up), spread, steam, spook, poisonfire, rage, store, max N
   EXPR is terms joined by '+', each T.X S.X A.X T.dbf S.atk or a number, with an optional *K multiplier. */
// Hero skills use the same schema as cards.
const SKABIL={caocao:'draw3 | en+2',xiahoudun:'> A1 shield3 | > LN d:I.shield+I.guard',dianwei:'> A1 guard2 holy | ?str ?rage > LN d:I.str+I.rage*3',
 yuanshao:'en+2',yanliang:'> T d5 | ?fear ?weak > x3',wenchou:'> T poison3 | ?poison ?burn > T poisonx2 burnx2',
 liubei:'> A1 insp regen2 | ?insp ?regen > A insp',guanyu:'> T d6 sunder1 | > T d:T.sunder+T.mark*3',zhangfei:'> EF weak1 | ?burn ?weak > EF fear',
 sunjian:'> A1 guard3 | ?guard ?shield > A1 str:I.guard+I.shield',chengpu:'> T frozen2 | ?frozen ?sunder > T d:T.frozen+T.sunder*4',huanggai:'?ground > Tcell ~fire | or > Tcells ~oil',
 gongsunzan:'> A regen1 | > A?regen A?insp > LN d:S.regen+S.insp*3',zhaoyun:'> T mark2 | ?mark ?sunder > T d:T.mark+T.sunder*4',yangang:'> T poison3 | ?poison ?curse > T d:T.poison+T.curse ign',
 mateng:'> A1 rage2 | ?rage ?str > A1 rage:I.rage+I.str',machao:'> T sunder2 | ?sunder ?mark > T d6',pangde:'> T burn3 | ?burn ?poison > T d:T.burn+T.poison*3 ign clear'};
const ABIL={
 rally2:'> A?shield insp',goldarr:'> A?shield guard2',soulbite:'> T d:T.curse*3 ign',corpsetide:'> E poison1 | > E?curse poison1',howl2:'> A1 rage2 | > A1 rage:T.str',crush:'> T sunder2 | > T d:T.sunder*2',
 fortify2:'> A?guard shield2',coldiron:'> EC?frozen sunder2',springrain:'> EC?mark poison2',renew:'> A?regen str1',
 yunliang:'turn > N regen1',tuntian:'turn > S guard1 | atk a+:S.guard',junxu:'turn > A?insp str1',
 zizhong:'turn > N guard1',yinliang:'atk > T curse1',jiaoren:'atk > T frozen1 | atk > el:ice',minfu:'turn > N shield1',caiji:'post ?mark > S regen2',mumin:'in > N rage1',
 militia:'in #insp > S str1',
 pike:'ctr a+:S.shield | ctr !shield > T frozen1',
 archer:'atk > T mark1',
 sword:'atk ?frozen > x2 | atk a+:S.guard',
 monk:'turn > N shield1 | turn > A?holy regen2 shield1',
 judge:'> T d:8+A.shield+A.guard+A.str+A.insp ign | > A shield½ guard½ str½ noinsp',
 griffin:'!insp > swift | atk ?~water > el:thunder',
 knight:'atk a+:T.dbft*2',
 angel:'in > A hfull shieldx2 holy',
 nskel:'atk ?curse > T curse1',
 zombie:'atk > T poison1 | atk ?poison > T poison1 | atk > ~swamp',
 ghost:'aura spook',
 pestsp:'aura contag',
 herosoul:'aura legacy',
 vamp:'atk a+:T.dbft | post ?poison > S regen2',
 nlich:'atk > spread | aura poisonfire',
 harvest:'> T d:T.poison+T.curse*2 ign',
 dknight:'atk ?weak ?fear > a+4',
 bdragon:'in > EC cursex2 poisonx2',
 ngob:'atk ?burn > T burn1 | atk > ~oil',
 wolfr:'atk ?mark ?sunder ?poison > a+2',
 orcth:'atk > T sunder1',
 nogre:'rage | in > N rage2',
 roc:'atk > el:thunder',
 cyclops:'atk a+:T.sunder | atk > T fear',
 detonate:'> T d:T.dbf*4 ign clear',
 behemoth:'rage | atk ign | atk ?burn > T d:T.burn*3',
 paladin:'in > S shield3 | shieldhit > d:absorbed | aura legacy',
 warbanner:'> A?insp str3 | > Arest insp',
 plaguelord:'turn %poison > C d3 ign | aura contag',
 dreadking:'> EC fear curse2',
 magma:'atk > T burn3 | aura burn lock',
 hunterk:'post ?mark > C d:S.atk+C.sunder',
 whelp:'post !insp > S str2',
 firedrake:'atk > T burn1 | atk ?burn > T burn1 | atk > el:fire',
 frostw:'atk ?frozen > a+4 | atk ?frozen > T sunder2 | atk > el:ice',
 bronzed:'!shield > halfsplash',
 breath:'> TL d6 burn1 | > T d:T.burn',
 greendr:'atk > T poison2 poisonx2 | atk > ~swamp',
 golddr:'in > A str2 | in > E fear | !str > ign',
 ancientred:'post > C d:T.burn*2 ign',
 wingbuffet:'> T push',
 dragonroar:'> E weak2',
 dragonrage:'> A str2 | > A?insp shield2',
 dwarfw:'in > S guard1 | in #?guard > S guard2',
 axeman:'post ?sunder > S guard1',
 xbow:'atk ?frozen > a+3 | atk > el:ice',
 smith:'turn > A?guard A?regen shield1',
 runep:'turn > EC?sunder sunder1 | atk > el:thunder',
 forge:'> A1 str:I.guard | > A1 guard1 el:fire',
 irong:'ctr a+:S.guard+S.shield',
 rgolem:'in > A guard2 | atk a+:S.guard',
 mking:'atk ?frozen > x2 | atk ?frozen > T frozen1 | atk > el:ice',
 runestorm:'> EC sunder:A.guard',
 elfarch:'atk ?mark > a+2 | wake:mark | awk atk > T mark1',
 dryad:'turn > N regen1 | atk a+:S.regen | wake:regen4 | awk turn > N regen2 | atk > ~water',
 fwolf:'atk ?poison > a+2 | wake:kill | awk atk > T poison1',
 druid:'turn > N?regen str1 | turn > A?~water regen1 | wake:allyregen4 | awk turn > N?regen str1 | atk > ~water',
 unicorn:'post ?mark > A regen1 | wake:insp | awk post ?mark > A shield1',
 thorns:'> T poison1 poisonx2 | > T mark1',
 treant:'turn !regen > S guard1 | wake:guard4 | awk ctr a+:S.guard',
 ancientt:'atk a+:A.regen | wake:half | awk atk a+:A.regen',
 fqueen:'> A regen2 insp',
 elfking:'atk ?mark > mark lock | wake:mark | awk > S a+2 hp+3',
 warhound:'atk > T mark1',
 merc:'atk > T sunder1',
 viper:'atk > T poison3',
 drummer:'in > N insp',
 acolyte:'in > R holy',
 shieldb:'in > N shield1',
 sprite:'atk > T frozen1',
 brazier:'atk > T burn1 | aura burn lock',
 hexer:'atk > T curse1',
 assassin:'atk > T fear curse1',
 alchem:'atk > T poison1 burn1 | aura poisonfire',
 fgiant:'in > S guard2 | atk > T frozen1',
 chaplain:'turn > N shield1 | turn > L holy',
 berserk:'rage | atk > T sunder1',
 witch:'atk > T weak1 poison1 | aura dbf+1',
 scout:'atk > T mark1 sunder1',
 elemental:'in > RE frozen1 burn2 | turn > EC burn/poison/sunder',
 warlord:'in > A insp guard1',
 nightm:'atk > T fear weak1 curse1 | aura spook',
 chaosd:'turn > EC burn/poison/sunder',
 archmage:'aura dbf+1 | atk > T mark1',
 regroup:'redraw',
 ambush:'keep2',
 redeploy:'> A1 swap',
 arrow:'> T d7 mark1',
 heal:'> H h6 | or > A1 h12 regen3',
 herbal:'turn > L regen2',
 haste:'draw2 | e+1',
 bless:'> A insp shield1',
 frost:'> T d7 frozen1',
 stone:'> A1 guard2 shield2',
 shatter:'> T sunder4',
 flare:'> E mark1 sunder1',
 dread:'> T fear weak2 curse1',
 fire:'> T d7 burn2 | > A atkburn1',
 plague:'> E poison2',
 hex:'> T curse2 sunder3',
 rain:'> Ecells ~water | > E frozen1',
 oilpot:'> Tcells ~oil',
 firewall:'> Efront ~fire',
 toxfire:'> T poison4 | ?burn > T burn4',
 rally:'> A charge insp',
 muster:'summon',
 sanct:'> A shield1 holy | > H h3',
 chain:'> E d3 sunder1',
 icebreak:'> EC?frozen d:T.frozen*4 numbx2 thaw',
 volleyp:'> E?mark d6',
 shieldbash:'> A?shield > LN d:S.shield*2',
 spark:'> Tcell el:thunder',
 miasma:'> E?poison d:T.poison*2',
 doom:'> E?curse d:T.curse*2 ign',
 bloom:'> A?regen > LN d:S.regen*3',
 whirl:'> A1 splash str1',
 sweep:'> A?str A?insp > LN d:S.atk',
 djinn:'splashcross',
 titan:'',
 mire:'> Tcells ~swamp',
 flood:'> Tcells ~water',
 iceplain:'> Efront ~ice | > Eon frozen1',
 ember:'> Tcells ~fire',
 blizzard:'> E frozen2 d2',
 thunder:'> E d6 ign',
 apoc:'> EC curse2 fear',
};
// Card effects run through the rx codes (gs/gn on entry, ga on hit, ps per self stack, ts/tn/tq at turn start, po after a hit);
// these give the logistics cards and the former faction traits their effects.
const RXADD={pike:['gs:holy:1'],zizhong:['gs:holy:1','tn:guard:1'],ngob:['gs:rage:1'],yunliang:['tn:regen:1'],tuntian:['ts:guard:1','ps:guard:1'],junxu:['tq:insp:str:1'],
 yinliang:['ga:curse:1'],jiaoren:['ga:frozen:1'],minfu:['tn:shield:1'],caiji:['po:mark:regen:2'],mumin:['gn:rage:1']};
Object.keys(CARDS).filter(k=>!k.endsWith('+')&&CARDS[k].f==='sylvan'&&CARDS[k].t==='unit').forEach(k=>(RXADD[k]=RXADD[k]||[]).push('gs:regen:1'));
function applyRxAdd(){Object.entries(RXADD).forEach(([k,codes])=>[k,k+'+'].forEach(c=>{const d=CARDS[c];if(!d)return;d.rx=d.rx||[];codes.forEach(x=>{if(!d.rx.includes(x))d.rx.push(x)});if(d.rx0)codes.forEach(x=>{if(!d.rx0.includes(x))d.rx0.push(x)})}));if(CARDS.jiaoren){CARDS.jiaoren.el='ice';if(CARDS['jiaoren+'])CARDS['jiaoren+'].el='ice'}}
applyRxAdd();
// 羌胡 and 精怪 measured weakest in the progress simulation (v5.41): their cheap units get sturdier.
// 精怪 too, and the bonus reaches the upgraded versions as well.
{const add={ngob:2,wolfr:3,orcth:2,mumin:2,elfarch:2,dryad:2,fwolf:3,caiji:2};Object.entries(add).forEach(([k,n])=>{CARDS[k].hp+=n;if(CARDS[k+'+'])CARDS[k+'+'].hp+=n})}
// Former faction-wide battle traits now live on cards, so they travel with the cards (his words: 特性应该放在牌上，而不是作为全局buff).
const TRAITAB={};{const addAb=(k,c)=>{ABIL[k]=ABIL[k]?ABIL[k]+' | '+c:c;(TRAITAB[k]=TRAITAB[k]||[]).push(c)};
 Object.keys(CARDS).filter(k=>!k.endsWith('+')&&CARDS[k].f==='sylvan'&&CARDS[k].t==='unit').forEach(k=>addAb(k,'in > S regen1'));
 ['pike','zizhong'].forEach(k=>addAb(k,'in > S holy'));['zombie','ghost'].forEach(k=>addAb(k,'rise'));['whelp','bronzed'].forEach(k=>addAb(k,'aura dread'));addAb('ngob','in > S rage1')}
// Ability schema → AST → (Chinese text with inline glyphs | compact symbol rows).
const TRIG={in:['🆕','上场时'],atk:['⚔️','攻击时'],post:['⚔️','攻击后'],turn:['🔄','回合开始时'],ctr:['↩️','反击时'],aura:['🌀','在场时'],awk:['⭐','觉醒后'],shieldhit:['🛡️','护盾每吸收一次伤害时']};
const TGT={T:['👉','目标'],E:['👹','所有敌方单位'],EC:['👹👑','所有敌人（含首领）'],C:['👑','敌方首领'],A:['👥','所有友军'],A1:['👤','一个友军'],N:['↔️','同排相邻的友军'],L:['💔','生命最低的友军'],R:['🎲','一个随机友军'],RE:['🎲','一个随机敌人'],H:['🏯','你的英雄'],S:['🔸','自身'],TL:['👉⇅','目标和同一战线的另一个敌人'],LN:['⇅','同一战线的敌人（战线空着就打敌方首领）'],SD:['⇆','目标两侧的敌人'],ALL:['🌐','战场上所有单位（不含首领和英雄）'],Ecells:['👹🗺️','敌方所有格子'],Tcells:['👉🗺️','选中的敌方格子和相邻格子'],Tcell:['👉🗺️','选中的敌方格子'],Afront:['👥🗺️','你的前排格子'],Efront:['👹🗺️','敌方前排格子'],EF:['👹','敌方前排单位'],Arest:['👥','其余友军'],Eon:['👹🧊','站在上面的敌人']};
const ENEMYT=/^(T|E|EC|C|RE|TL|LN|SD|Ecells|Tcells|Tcell|Efront|Eon|EF)$/;
const WAKE={kill:['💀','击杀一个敌人'],mark:['🎯','射中带标记的目标'],regen4:['🌿4','自身再生达到 4 层'],allyregen4:['👥🌿4','另有 4 个带再生的友军'],half:['❤️½','生命降到一半以下'],insp:['📯⚔️','带鼓舞时攻击'],guard4:['🧱4','格挡达到 4 层']};
const TERR={'~water':['💧','水'],'~oil':['🛢️','油'],'~swamp':['🫧','毒沼'],'~fire':['🌋','火海'],'~ice':['🧊','冰面']};
const ELEMG={'el:fire':['♨️','火元素'],'el:ice':['🌨️','冰元素'],'el:thunder':['🌩️','雷元素']};
// What each element does when it lands on a surface; shown in the codex and the rules.
const ELEMD={'el:fire':'点燃相连的油和毒沼，化作火海；融化冰面。不会直接施加燃烧。','el:ice':'把相连的水冻成冰面，站在里面的单位冰冻；把火海浇成水。不会直接施加冰冻。','el:thunder':'落在水上时，电流沿相连的水传遍整片，站在这片水里的每个单位受到 3 点伤害；这片水连到敌方后排时，敌方首领再受到等于水格数的伤害，无视坚韧。没有水时什么也不会发生。'};
const KWG={wide:['🐘','大型'],armor:['🪨','坚韧'],ranged:['🏹','远程'],flying:['🕊️','飞行'],charge:['🐎','冲锋'],pray:['🙏','祈祷'],drain:['🩸','吸血'],rage:['💢','会狂怒'],store:['📦','屯粮']};
const SPEC={dread:['🐉','敌方单位上场时陷入 1 回合虚弱'],rise:['💀','阵亡时在原地变成一具白骨兵'],contag:['☣️','敌方单位阵亡时，它身上每种减益的一半（向上取整）传给同排相邻的敌人'],legacy:['🕯️','友军阵亡时，它身上每种增益的一半（向上取整）传给同排相邻的友军'],spook:['👻','恐惧与诅咒在同一目标相遇时引发惊魂（诅咒层数 ×2 伤害）'],steam:['🌫️','冰与火在同一目标相遇时引发蒸汽爆裂（5 + 燃烧层数伤害）'],poisonfire:['☠️🔥','中毒的敌人身上燃烧不会减弱'],spread:['☠️⇆','目标的中毒扩散到两侧敌人'],
 swift:['💨','攻击两次'],charge:['🐎','本回合即可攻击'],push:['↶','被扇回同一战线的后排（后排有人时改为获得 2 回合虚弱）'],redraw:['🔁','把其余手牌洗回牌库，然后抽同样数量的牌'],summon:['📜','从牌库随机召唤一个兵种上场'],swap:['⇵','与同一战线另一排互换位置，并再触发一次上场效果'],
 clear:['🧹','然后清除这些减益'],ign:['🚫🧱','无视格挡'],hfull:['✚✚','回满生命'],x2:['×2','伤害翻倍'],'dbf+1':['⛓️+1','你施加的叠层减益每次额外 +1 层'],atkburn1:['⚔️🔥','本回合攻击附带 1 层燃烧'],
 'burn/poison/sunder':['🔥/☠️/🪓','每回合轮流获得 1 层燃烧、中毒或破甲'],splashcross:['💥⇅','溅射还会波及目标同一战线另一排的敌人'],lock:['🔒',''],halfsplash:['💥½','攻击还会波及目标同排两侧的敌人（一半伤害）'],numbx2:['🥶×2','冻僵的目标伤害翻倍'],thaw:['🔥❄️','然后解冻'],noinsp:['📯🚫','鼓舞消失']};
const ZG=(g,html)=>html?`<i class="zg">${g}</i>`:'';
const stN_=k=>ST[k]?ST[k].n:k;
const stG=k=>SYMG[k]||'';
const orList=a=>a.length>1?a.slice(0,-1).join('、')+'或'+a[a.length-1]:a[0]||'';
function parseExpr(e){let mul=null;const m=e.match(/^(.*?)\*(\d+|½)$/);if(m){e=m[1];mul=m[2]}return {terms:e.split('+'),mul}}
const TERMZ={T:'目标',S:'自身',A:'友军',C:'首领',I:'它的'};
function exprZh(e,html){const {terms,mul}=parseExpr(e);const z=terms.map(t=>{if(/^\d+$/.test(t))return t;if(t==='absorbed')return '吸收的伤害';const [w,x]=t.split('.');
  if(w==='I')return `它的${ZG(stG(x),html)}${stN_(x)}层数`;
  if(x==='dbf')return `${TERMZ[w]}减益总层数`;if(x==='dbft')return `${TERMZ[w]}减益种数`;if(x==='atk')return `${TERMZ[w]}攻击力`;return `${TERMZ[w]}${ZG(stG(x),html)}${stN_(x)}${w==='A'?'总':''}层数`});
 const s=z.join(' + ');return mul?(mul==='½'?`${terms.length>1?`（${s}）`:s}的一半`:`${terms.length>1?`（${s}）`:s} ×${mul}`):s}
function exprSym(e){const {terms,mul}=parseExpr(e);
 // Terms from the same owner share one owner mark: 👥(🛡️+🧱+💪) instead of 👥🛡️+👥🧱+👥💪.
 const own=t=>/^\d+$/.test(t)?null:t.split('.')[0];const named=terms.filter(t=>own(t));const ow=named.length>1&&named.every(t=>own(t)===own(named[0]))?own(named[0]):null;
 if(ow){const OG={A:'👥',C:'👑',T:'👉',S:'',I:''}[ow]||'';const gl=t=>{const x=t.split('.')[1];return x==='dbf'||x==='dbft'?SYMG.dbf:x==='atk'?'⚔️':stG(x)};const nums=terms.filter(t=>/^\d+$/.test(t)).map(t=>`<b>${t}</b>+`).join('');return nums+OG+'('+named.map(gl).join('+')+')'+(mul?`×${mul}`:'')}
 return terms.map(t=>/^\d+$/.test(t)?`<b>${t}</b>`:t==='absorbed'?'↩️':(()=>{const [w,x]=t.split('.');return (w==='A'?'👥':w==='C'?'👑':w==='T'?'👉':'')+(x==='dbf'||x==='dbft'?SYMG.dbf:x==='atk'?'⚔️':stG(x))})()).join('+')+(mul?`×${mul}`:'')}
function parseClause(c){const toks=c.trim().split(/\s+/).filter(Boolean);const A={trig:[],wake:null,conds:[],segs:[],effs:[],max:null,or:false};let seg=null;if(toks[0]==='or'){A.or=true;toks.shift()}
 for(let i=0;i<toks.length;i++){const t=toks[i];
  if(TRIG[t]&&!seg&&!A.effs.length){A.trig.push(t);continue}
  if(t.startsWith('wake:')){A.wake=t.slice(5);continue}
  if(t==='>'){seg={tg:[],effs:[]};A.segs.push(seg);continue}
  if(/^[?!#%]/.test(t)&&!(seg&&seg.tg.length)){A.conds.push(t);continue}
  if(seg&&/^(T|E|EC|C|A|A1|N|L|R|RE|H|S|TL|LN|SD|ALL|Ecells|Tcells|Tcell|Afront|Efront|Arest|Eon|EF)(\?.+)?$/.test(t)&&!seg.effs.length){seg.tg.push(t);continue}
  if(t==='max'){A.max=toks[++i];continue}
  if(/^max\d+$/.test(t)){A.max=t.slice(3);continue}
  (seg?seg.effs:A.effs).push(t)}
 return A}
// ---------- Chinese ----------
function effZh(t,ctx,html){let m;
 if(t==='ign')return ctx.unit?ZG(SPEC.ign[0],html)+'攻击无视格挡':ZG(SPEC.ign[0],html)+'无视格挡';
 if(SPEC[t]&&t!=='lock')return ZG(SPEC[t][0],html)+SPEC[t][1];
 if(TERR[t])return `${ctx.atkcell?'目标所在格':''}变成${ZG(TERR[t][0],html)}${TERR[t][1]}`;
 if(ELEMG[t])return ctx.cell?`被施加${ZG(ELEMG[t][0],html)}${ELEMG[t][1]}：${ELEMD[t].replace(/。$/,'')}`:ctx.spellUnit?`本场攻击带${ZG(ELEMG[t][0],html)}${ELEMG[t][1]}`:`攻击带${ZG(ELEMG[t][0],html)}${ELEMG[t][1]}`;
 if(KWG[t])return ZG(KWG[t][0],html)+KWG[t][1];
 if(m=t.match(/^d(\d+)$/))return `受到 ${m[1]} 点伤害`;
 if(m=t.match(/^d:(.+)$/))return m[1]==='absorbed'?'对攻击者造成等量伤害':`受到等于 ${exprZh(m[1],html)} 的伤害`;
 if(m=t.match(/^a\+(\d+)$/))return `${ctx.ctr?'反击伤害':'攻击'} +${m[1]}`;
 if(m=t.match(/^a\+:(.+)$/))return `${ctx.ctr?'反击伤害':'攻击'} + ${exprZh(m[1],html)}`;
 if(m=t.match(/^hp\+(\d+)$/))return `生命 +${m[1]}`;
 if(m=t.match(/^h(\d+)$/))return `回复 ${m[1]} 点生命`;
 if(m=t.match(/^draw(\d+)$/))return `抽 ${m[1]} 张牌`;
 if(m=t.match(/^e\+(\d+)$/))return `下回合粮草 +${m[1]}`;
 if(m=t.match(/^en\+(\d+)$/))return `本回合粮草 +${m[1]}`;
 if(m=t.match(/^x(\d)$/))return m[1]==='2'?'伤害翻倍':`伤害 ×${m[1]}`;
 if(m=t.match(/^keep(\d+)$/))return `本回合结束时，手牌中费用最高的 ${m[1]} 张保留到下回合`;
 if(m=t.match(/^(\w+)x2$/))return ST[m[1]]?`下回合开始时${ZG(stG(m[1]),html)}${stN_(m[1])}层数翻倍`:'';
 if(m=t.match(/^(\w+)½$/))return `${ZG(stG(m[1]),html)}${stN_(m[1])}减半（向下取整）`;
 if(m=t.match(/^(\w+):(.+)$/))return ST[m[1]]?`获得等于 ${exprZh(m[2],html)} 的${ZG(stG(m[1]),html)}${stN_(m[1])}`:'';
 if(m=t.match(/^(\w+?)(\d+)?$/))if(ST[m[1]]){const n=+(m[2]||1);const s=ST[m[1]];const ph=s.mode==='turns'||s.mode==='flag'||s.one?(m[1]==='weak'?`${n} 回合`:''):`${n} 层`;return {st:`${ph}${ZG(stG(m[1]),html)}${s.n}`}}
 return ''}
function joinEffs(effs,ctx,html){const out=[];let sts=[];const flush=()=>{if(sts.length){out.push('获得 '+(sts.length>1?sts.slice(0,-1).join('、')+'和'+sts[sts.length-1]:sts[0]).replace(/(、|和)(\d)/g,'$1 $2'));sts=[]}};
 effs.forEach(t=>{if(t==='lock')return;const z=effZh(t,ctx,html);if(z&&z.st!==undefined)sts.push(z.st);else{flush();if(z)out.push(z)}});flush();
 return out.join('，').replace(/获得 (\d|[^\d])/,'获得 $1').replace(/获得 (?=[^\d])/g,'获得')}
function tgZh(tgs,html){const fil=tgs.map(t=>t.split('?'));const base=fil[0][0];const xs=fil.filter(f=>f[1]).map(f=>f[1]);
 const g=TGT[base];if(!xs.length)return ZG(g[0],html)+g[1];
 const xz=orList(xs.map(x=>TERR[x]?'站在'+ZG(TERR[x][0],html)+TERR[x][1]+'上':`带${ZG(stG(x),html)}${stN_(x)}`));
 const noun=base==='A'?'的友军':base==='E'?'的敌方单位':base==='EC'?'的敌人（含首领）':base==='N'?'的同排相邻友军':'的单位';
 return ZG(g[0],html)+xz+noun}
function condZh(A,html){const parts=[];const tg=A.conds.filter(c=>c[0]==='?');const tgz=tg.map(c=>c==='?ground'?'地形':c==='?dbf'?'减益':TERR[c.slice(1)]?null:`${ZG(stG(c.slice(1)),html)}${stN_(c.slice(1))}`).filter(Boolean);
 const water=tg.find(c=>TERR[c.slice(1)]);
 A.conds.forEach(c=>{const x=c.replace(/^[#%]\??|^!/,'');if(c[0]==='!')parts.push(`自身带${ZG(stG(x),html)}${stN_(x)}时`);else if(c.startsWith('#?'))parts.push(`场上有其他带${ZG(stG(x),html)}${stN_(x)}的友军时`);else if(c[0]==='#')parts.push(`场上每有一个带${ZG(stG(x),html)}${stN_(x)}的其他友军`);else if(c[0]==='%')parts.push(`场上每有一个带${ZG(stG(x),html)}${stN_(x)}的敌人（含首领）`)});
 return {tgz,water,parts}}
function clauseZh(A,html,d){let head='';const awk=A.trig.includes('awk');const tr=A.trig.filter(t=>t!=='awk')[0];const {tgz,water,parts}=condZh(A,html);
 if(A.wake)return `觉醒条件：${ZG(WAKE[A.wake][0],html)}${WAKE[A.wake][1]}`;
 const tgtDesc=(tgz.length?`带${orList(tgz)}的目标`:'')+(water?`站在${ZG('💧',html)}水上的目标`:'');
 if(tr==='atk'||tr==='post')head=tgtDesc?`攻击${tgtDesc}${tr==='post'?'后':'时'}`:TRIG[tr][1];
 else if(tr==='ctr')head=(parts.length&&A.conds[0][0]==='!'?parts.shift().replace(/时$/,''):'')+'反击时';
 else if(tr)head=TRIG[tr][1];
 else if(tgtDesc)head=`目标带${orList(tgz)}时`;
 const rest=[head,...parts].filter(Boolean).join('，');const pre=(A.or?'或者':'')+(awk?'觉醒后'+(rest?'，'+rest:''):rest);
 const unitCard=d&&d.t==='unit';const ctx={cell:false,ctr:tr==='ctr',unit:unitCard,atkcell:(tr==='atk'||tr==='post'),spellUnit:!unitCard};
 // An attack bonus or an attack element reads on its own, without a separate 'when attacking'.
 const simple=(tr==='atk'&&!tgz.length&&!water&&!parts.length&&!awk)&&[...A.effs,...(A.segs[0]?A.segs[0].effs:[])].every(t=>/^a\+/.test(t)||ELEMG[t]||t==='ign')&&!(A.segs[0]&&A.segs[0].tg.length);let body='';
 const selfE=joinEffs(A.effs,ctx,html);
 if(A.segs.length===2){const [s1,s2]=A.segs;body=`每个${tgZh(s1.tg,html)}让${tgZh(s2.tg,html)}${joinEffs(s2.effs,ctx,html)}`+(s1.effs.length?`，然后${joinEffs(s1.effs,ctx,html)}`:'')}
 else if(A.segs.length===1){const s=A.segs[0];ctx.cell=s.tg.some(t=>/cell|front/i.test(t))&&!unitCard;if(s.tg.length)ctx.atkcell=false;const t=s.tg.length?tgZh(s.tg,html):'';const e=joinEffs(s.effs,ctx,html);
  // a lone 'lock' on a status: that status does not wear off / is not used up
  const lock=s.effs.includes('lock')&&s.effs.find(x=>ST[x.replace(/\d+$/,'')]);
  if(lock){const x=lock.replace(/\d+$/,'');body=x==='mark'?`${ZG(stG(x),html)}标记不会被消耗`:`${ZG(stG(x),html)}${stN_(x)}不会减弱`}
  else body=(t&&!(t.endsWith('自身')&&!e.startsWith('获得'))?t:'')+e}
 const lock=A.effs.includes('lock')&&A.effs.find(x=>ST[x]);if(lock&&!A.segs.length)body=`敌人身上的${ZG(stG(lock),html)}${stN_(lock)}不会减弱`;
 if(!A.segs.length&&!lock)body=selfE;else if(selfE&&!lock)body=selfE+'，'+body;
 const max=A.max?`（最多 ${A.max}）`:'';
 if(simple)return body+max;
 if(pre==='或者')return pre+body+max;
 return (pre?pre+'：':'')+body+max}
// ---------- symbols ----------
const SPI=(cls,inner)=>`<i class="st ${cls||''}">${inner}</i>`;
function effSym(t){let m;
 if(SPEC[t])return SPI('',SPEC[t][0]);if(TERR[t])return SPI('',TERR[t][0]);if(ELEMG[t])return SPI('',ELEMG[t][0]);if(KWG[t])return SPI('kwg',KWG[t][0]);
 if(m=t.match(/^d(\d+)$/))return SPI('','🗡️<b>'+m[1]+'</b>');if(m=t.match(/^d:(.+)$/))return SPI('','🗡️'+exprSym(m[1]));
 if(m=t.match(/^a\+(\d+)$/))return SPI('','⚔️+'+m[1]);if(m=t.match(/^a\+:(.+)$/))return SPI('pl','⚔️+'+exprSym(m[1]));
 if(m=t.match(/^hp\+(\d+)$/))return SPI('','❤️+'+m[1]);if(m=t.match(/^h(\d+)$/))return SPI('','✚<b>'+m[1]+'</b>');
 if(m=t.match(/^draw(\d+)$/))return SPI('','🃏<b>'+m[1]+'</b>');if(m=t.match(/^e\+(\d+)$/))return SPI('','🌾+'+m[1]);if(m=t.match(/^en\+(\d+)$/))return SPI('','🌾+'+m[1]);if(m=t.match(/^x(\d)$/))return SPI('','×'+m[1]);if(m=t.match(/^keep(\d+)$/))return SPI('','📌<b>'+m[1]+'</b>');
 if(m=t.match(/^(\w+)x2$/))return SPI('',stG(m[1])+'<b>×2</b>');if(m=t.match(/^(\w+)½$/))return SPI('',stG(m[1])+'<b>½</b>');
 if(m=t.match(/^(\w+):(.+)$/))return SPI('',stG(m[1])+'='+exprSym(m[2]));
 if(m=t.match(/^(\w+?)(\d+)?$/))if(ST[m[1]])return SPI('',stG(m[1])+(m[2]&&m[2]!=='1'&&!ST[m[1]].one&&ST[m[1]].mode!=='flag'?'<b>'+m[2]+'</b>':''));
 return ''}
function tgSym(t){const [a,b]=t.split('?');const g=TGT[a];return `<i class="st">${g[0]}${b?(TERR[b]?TERR[b][0]:stG(b)):''}</i>`}
function clauseSym(A){const out=[];if(A.wake){out.push(SPI('',WAKE[A.wake][0]));return out.join('')}
 if(A.trig.includes('awk')&&A.trig.length>1)out.push(`<i class="st tr">⭐</i>`);
 // A condition reads like the words: whose status — 👉🎯 the target with a mark, 🔸📯 itself with inspire, ×👥📯 per ally with inspire.
 {const q=A.conds.filter(c=>c[0]==='?');if(q.length>1){const gs=q.map(c=>{const x=c.slice(1);return c==='?ground'?'🗺️':c==='?dbf'?SYMG.dbf:TERR[x]?TERR[x][0]:stG(x)});out.push(SPI('cd','👉'+gs.join('/')));A=Object.assign({},A,{conds:A.conds.filter(c=>c[0]!=='?')})}}
 A.conds.forEach(c=>{const x=c.replace(/^[?!#%]\??/,'');const g=c==='?ground'?'🗺️':c==='?dbf'?SYMG.dbf:TERR[x]?TERR[x][0]:stG(x);const who=c[0]==='?'?'👉':c[0]==='!'?'🔸':c[0]==='#'?'👥':'👹';out.push(SPI('cd',((c[0]==='#'||c[0]==='%')&&c[1]!=='?'?'×':'')+who+g))});
 A.effs.forEach(t=>out.push(effSym(t)));
 if(A.or)out.unshift('<i class="sa">／</i>');
 A.segs.forEach((s,i)=>{if(out.length&&!(A.or&&out.length===1))out.push('<i class="sa">→</i>');s.tg.forEach(t=>out.push(tgSym(t)));s.effs.forEach(t=>out.push(effSym(t)))});
 if(A.max)out.push(SPI('mx','≤'+A.max));return out.join('')}
// ---------- riders and fixed abilities become clauses ----------
const RW2={T:'T',cmd:'C',lowest:'L',allies:'A',enemies:'E',enemiesc:'EC',hero:'H'};
function riderClause(r){const [k,a,b,c,n]=r.split(':');
 if(k==='ga')return `atk > T ${a}${b}`;if(k==='gs')return `in > S ${a}${b}`;if(k==='gn')return `in > N ${a}${b}`;if(k==='pv')return `atk ?${a} > a+${b}`;if(k==='pb')return `!${a} > a+${b}`;
 if(k==='gc')return `%${a} > a+${b}`;if(k==='gca')return `#${a} > a+${b}`;if(k==='sg')return `> ${RW2[a]} ${b}${c}`;if(k==='rb')return null;return null}

const STEAMK=['roc','elemental','firedrake','sprite','xbow'];
// All clauses of a card: its own schema, then the generic riders and fixed traits it carries.
function abilList(b,up){if(!up&&CARDS[b]&&CARDS[b].simple)return (TRAITAB[b]||[]).slice();const d=up&&UPG[b]?CARDS[b+'+']:CARDS[b];if(!d)return [];const cl=(ABIL[b]||'').split('|').map(x=>x.trim()).filter(Boolean);
 (d.rx||[]).forEach(r=>{if(r.startsWith('rb:'))cl.push(r);else{const c=riderClause(r);if(c)cl.push(c)}});
 if(d.selfWeak)cl.push('in > S weak'+d.selfWeak);if(d.store)cl.push('store');if(STEAMK.includes(b))cl.push('aura steam');
 if(up&&d.t==='spell'&&d.cost<=2&&!UPG[b])cl.push('> draw2');return cl}
function rbParts(r){const [,x,w,what,n]=r.split(':');return {x,w,what,n:+n}}
function rbClauseZh(r,d,html){const {x,w,what,n}=rbParts(r);const t=rbText(x,w,what,n,d);return html?`${ZG('×'+stG(x),true)}${t.replace(ST[x].n,ZG(stG(x),true)+ST[x].n)}`:t}
function rbClauseSym(r){const {x,w,what,n}=rbParts(r);return SPI('cd','×'+(ST[x].g?'👥':'👹')+stG(x))+'<i class="sa">→</i>'+tgSym(RW2[w])+(what==='dmg'?SPI('','🗡️<b>'+n+'</b>'):what==='heal'?SPI('','✚<b>'+n+'</b>'):effSym(what+n))}
const isAura=c=>/^aura\b/.test(c);
// Every timing is shown by the frame around its row (and sentence), not by an icon.
const FRAME={in:'enter',aura:'aura',atk:'atk',post:'post',turn:'turn',ctr:'ctr',shieldhit:'hit',awk:'awk'};
function frameCls(c){if(c.startsWith('rb:')||c==='store')return '';const t=c.replace(/^or /,'').split(/\s+/);if(t[0].startsWith('wake:'))return ' awk';const tr=t.filter(x=>TRIG[x]);const main=tr.find(x=>x!=='awk')||tr[0];return main?' '+FRAME[main]:''}
function abilZh(b,up,html){const d=CARDS[b];return abilList(b,up).map(c=>{const z=c.startsWith('rb:')?rbClauseZh(c,d,html):c==='store'?(html?ZG('📦',true)+'屯粮：在场时，回合结束没用完的粮草留一半到下回合':STORE_TXT):clauseZh(parseClause(c),html,d);return html?`<span class="zl${frameCls(c)?' z'+frameCls(c).trim():''}">${z}</span>`:z}).join(html?'':'；')}
function schemaZh(str,d,html){return str.split('|').map(x=>x.trim()).filter(Boolean).map(c=>{const z=clauseZh(parseClause(c),html,d);return html?`<span class="zl${frameCls(c)?' z'+frameCls(c).trim():''}">${z}</span>`:z}).join(html?'':'；')}
function schemaSym(str){return str.split('|').map(x=>x.trim()).filter(Boolean).map(c=>`<span class="sr${frameCls(c)}">${clauseSym(parseClause(c))}</span>`).join('')}
function symHTML(cid){const b=baseOf(cid);const up=CARDS[cid].up;return abilList(b,up).map(c=>`<span class="sr${frameCls(c)}">${c.startsWith('rb:')?rbClauseSym(c):c==='store'?SPI('kwg','📦'):clauseSym(parseClause(c))}</span>`).join('')}
function kwHTML(d){return [d.wide?'wide':'',d.armor?'armor':'',d.ranged?'ranged':'',d.flying?'flying':'',d.charge?'charge':'',d.pray?'pray':'',d.drain?'drain':''].filter(Boolean).map(k=>`<i class="zg">${KWG[k][0]}</i>${KWG[k][1]}${k==='armor'?d.armor:''}`).join(' · ')}
// Full text comes from the schema too, so the words and the symbols never disagree.
Object.keys(ABIL).forEach(k=>{const d=CARDS[k];if(!d)return;const z=abilZh(k,false,false);if(d.t==='unit')d.ef=z;else d.txt=z});
function fullText(cid){const b=baseOf(cid);const c=CARDS[cid];return ABIL[b]!==undefined?abilZh(b,!!c.up,true):esc(c.t==='unit'?c.ef||'':c.txt||'')}
function symKw(d){return [d.wide?'wide':'',d.armor?'armor':'',d.ranged?'ranged':'',d.flying?'flying':'',d.charge?'charge':'',d.pray?'pray':'',d.drain?'drain':''].filter(Boolean).map(k=>`<i class="st kwg">${SYMG[k]}${k==='armor'?`<b>${d.armor}</b>`:''}</i>`).join('')}
function symLegend(){const row=(g,n)=>`<span><i class="sy">${g}</i>${n}</span>`;
 const grp=(t,items)=>`<div class="symgh">${t}</div><div class="symgrid">${items.join('')}</div>`;
 return `<details class="box symleg"><summary><b>卡牌上的符号</b></summary><div class="small">手牌上每行是一条效果，按「条件 → 对象 → 效果」读；完整卡牌的文字里也带着同样的符号。行的底色表示它什么时候生效，见下面的「时机」。条件写成「谁 + 状态」：👉🎯 是目标带标记，🔸📯 是自身带鼓舞，前面有 × 表示每有一个（或一层）就多一份效果。</div>`+
 grp('时机',[['aura','在场时'],['enter','上场时'],['atk','攻击时'],['post','攻击后'],['turn','回合开始时'],['ctr','反击时'],['hit','护盾吸收伤害时'],['awk','觉醒（条件和觉醒后）']].map(([k,n])=>`<span><i class="sy"><i class="z${k}">　　</i></i>${n}</span>`))+grp('对象',Object.values(TGT).map(([g,n])=>row(g,n)))+grp('状态',Object.keys(ST).filter(k=>SYMG[k]).map(k=>row(SYMG[k],ST[k].n)))+
 grp('关键字',Object.values(KWG).map(([g,n])=>row(g,n)))+grp('效果',[row('🗡️','伤害'),row('⚔️+','攻击加成'),row('✚','回复生命'),row('🃏','抽牌'),row('🌾','粮草'),...Object.values(SPEC).filter(x=>x[1]).map(([g,n])=>row(g,n.replace(/（.*$/,''))),row('⭐','觉醒')])+
 grp('地形与元素',[...Object.values(TERR).map(([g,n])=>row(g,n)),...Object.entries(ELEMG).map(([k,[g,n]])=>row(g,`${n}：${ELEMD[k]}`))])+`</details>`}
function cardHTML(cid,{cls='',a='',i='',extra='',dis=false,cost=null}={}){
 const c=CARDS[cid];const kw=c.t==='unit'?KW(c):'';
 return `<button class="card ${c.t==='spell'?'spell':'unit'} ${cls}" ${a?`data-a="${a}"`:''} ${i!==''?`data-i="${i}"`:''} ${dis?'disabled':''}>
 <span class="cost">${cost===null?c.cost:cost}</span><span class="origin"><span class="ogt">${tagLine(cid)}</span>${isAlly(cid)?'<span class="allytag">盟友</span>':''}</span><span class="nm"><i class="tico">${ico(c.ch)}</i>${c.n}</span><span class="art">${ico(c.ch)}</span><span class="sym">${c.t==='unit'?`<span class="sr">${symKw(c)}</span>`:''}${symHTML(cid)}</span>
 ${c.t==='unit'?`<span class="kw">${kwHTML(c)||'&nbsp;'}</span>${c.ef?`<span class="abt">${fullText(cid)}</span>`:''}<span class="ah"><span class="a">⚔${c.atk}</span>${c.mana?`<span class="m">🌾${c.mana}</span>`:''}<span class="h">♥${c.hp}</span></span>`:`<span class="abt sp">${fullText(cid)}</span>`}${extra}</button>`;
}
const countDeck=()=>{const cnt={};S.deck.forEach(c=>cnt[c]=(cnt[c]||0)+1);return cnt};
function ratioHTML(){const tags=['burn','poison','curse','fear','weak','frozen','sunder','mark','shield','guard','insp','str','holy','rage'];
 const rows=tags.map(t=>{const g=S.deck.filter(c=>(CARDS[c].give||[]).includes(t)).length;const p=S.deck.filter(c=>{const pay=CARDS[c].pay||[];return pay.includes(t)||(pay.includes('debuff')&&DEBUFFS.includes(t))}).length;return [t,g,p]}).filter(r=>r[1]||r[2]);
 if(!rows.length)return '';
 return `<div class="ratio"><b>牌组比例</b><span class="small mute">（施加 = 能挂上这个状态的牌；受益 = 这个状态出现时变强的牌）</span><table>${rows.map(([t,g,p])=>`<tr class="${g&&p&&g*2>=p&&p*3>=g?'ok':'bad'}"><td>${TAGN[t]}</td><td>施加 ${g}</td><td>受益 ${p}</td><td>${!g?'没有施加的牌':!p?'没有受益的牌':g*2<p?'施加的牌偏少':p*3<g?'受益的牌偏少':'比例合适'}</td></tr>`).join('')}</table></div>`}
function deckHTML(){const cnt=countDeck();
 return `<h3>牌组（${S.deck.length} 张）</h3><p class="small mute">战斗中每回合抽牌数看牌库里还剩多少张：剩 16 张以上抽 4，24 张以上抽 5，32 张以上抽 6，40 张以上抽 7，否则抽 3。刚洗完牌时抽得最多，之后逐渐减少。这副牌组刚洗完牌时每回合抽 ${BASE_DRAW+deckBonus(S.deck.length)} 张。</p>${(S.relics||[]).length?`<p class="small"><b>宝物</b>：${S.relics.map(k=>`${RELICS[k].n}（${RELICS[k].d}）`).join('；')}</p>`:''}<div class="cards">${Object.entries(cnt).map(([c,n])=>cardHTML(c,{extra:`<span class="price">×${n}</span>`})).join('')}</div><div class="row" style="margin-top:10px">${S.battle?'':`<button data-a="removeMode" ${S.deck.length<=6?'disabled':''}>移除牌</button>`}<button data-a="closeModal">关闭</button></div>`}

/* ================= TOWN ================= */
// The castle screen lists its buildings; each building is opened to do its own job.
// The base (县城 → 郡城 → 州府) opens the build screen; a recruit building recruits and drills its own units;
// a spell building sells and drills its spells. Once a building's elite version stands, its upgraded cards can be recruited directly.
let townSel=null;
const BASE_N=['县城','郡城','州府'];
const plusPrice=c=>CARDS[c].price+upPrice(c);
function bldCards(k,only){return Object.keys(CARDS).filter(c=>!c.endsWith('+')&&CARDS[c].f===S.faction&&CARDS[c].b&&(k.startsWith('sp')?CARDS[c].t==='spell'&&(only?cardB(c)===k:+cardB(c).slice(2)<=+k.slice(2)&&S.built[cardB(c)]):CARDS[c].t==='unit'&&CARDS[c].b===k))}
// The build screen is a directed acyclic graph: the city itself is the root, each building points to what it unlocks,
// and the base upgrades are nodes too (every building of the step before leads into them).
let bldPick=null;
function buildGraph(){const L=allBuilds();const N=[{k:'root',n:BASE_N[0],root:1}];L.forEach(b=>N.push(b));
 const req=k=>{const b=FAC().builds.find(x=>x.k===k);return b&&b.req};
 const E=[];L.forEach(b=>{const pre=[];
  if(b.hq)L.filter(x=>x.tier===b.tier&&!x.hq).forEach(x=>pre.push(x.k));
  else{if(b.tier>=2)pre.push('hq'+(b.tier-1));else pre.push('root');if(b.base)pre.push(b.base);if(b.up)pre.push(b.up);const r=req(b.k);if(r)pre.push(r)}
  [...new Set(pre)].forEach(a=>E.push([a,b.k]))});
 const lay={root:0};const byK=Object.fromEntries(N.map(n=>[n.k,n]));
 const depth=k=>{if(lay[k]!=null)return lay[k];const ps=E.filter(e=>e[1]===k).map(e=>e[0]);return lay[k]=1+Math.max(0,...ps.map(depth))};N.forEach(n=>depth(n.k));
 const cols=[];N.forEach(n=>{(cols[lay[n.k]]=cols[lay[n.k]]||[]).push(n.k)});
 const pos={};cols.forEach((c,ci)=>{if(ci>0)c.sort((a,b)=>{const m=k=>{const ps=E.filter(e=>e[1]===k).map(e=>pos[e[0]]).filter(Boolean);return ps.length?ps.reduce((s,p)=>s+p.r,0)/ps.length:0};return m(a)-m(b)});c.forEach((k,ri)=>pos[k]={c:ci,r:ri})});
 return {N,E,pos,cols,byK}}
function buildScreenHTML(){const g=buildGraph();const W=136,H=50,CX=176,RY=62;const rows=Math.max(...g.cols.map(c=>c.length));
 const off=k=>{const p=g.pos[k];const n=g.cols[p.c].length;return {x:p.c*CX,y:(p.r+(rows-n)/2)*RY}};
 const w=(g.cols.length-1)*CX+W,h=rows*RY;
 const lines=g.E.map(([a,b])=>{const A=off(a),B=off(b);const x1=A.x+W,y1=A.y+H/2,x2=B.x,y2=B.y+H/2,mx=(x1+x2)/2;const on=a==='root'||S.built[a];return `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" class="dagl${on?' on':''}"/>`}).join('');
 const nodes=g.N.map(n=>{const o=off(n.k);const done=n.root||S.built[n.k];const why=done?'':buildBlock(n);const can=!done&&!why;
  return `<button class="dagn${done?' done':can?' can':' lock'}${bldPick===n.k?' sel':''}" style="left:${o.x}px;top:${o.y}px;width:${W}px;height:${H}px" data-a="bldPick" data-i="${n.k}"><b>${esc(n.n)}</b><span>${done?'已建成':n.cost+' 金'}</span></button>`}).join('');
 const b=bldPick&&g.byK[bldPick];let det='<p class="small mute">点一个建筑查看详情。</p>';
 if(b){const done=b.root||S.built[b.k];const why=done?'':buildBlock(b);const units=b.hq||b.root?'':bldCards(b.spell?b.k:(b.base||b.k),true).map(c=>CARDS[c].n).join('、');
  const what=b.root?'你的城池。扩建后每场战斗的基础粮草增加。':b.hq?'每场战斗的基础粮草 +1':b.spell?`${b.up?'升级后新增':'出售'}法术：${units}`:b.base?`可以直接招募和操练升级版：${units}`:`招募：${units}`;
  det=`<div class="box"><b>${esc(b.n)}</b><p class="small">${what}${why?`<br><span class="mute">${why}</span>`:''}</p>${done?'<span class="small okt">已建成</span>':`<button data-a="build" data-i="${b.k}" ${(why||S.gold<b.cost)?'disabled':''}>建造 · ${b.cost} 金</button>`}</div>`}
 return `<h3>${BASE_N[hqBuilt()]} · 建造</h3><p class="small">战斗中每回合的基础粮草本章从 3 点起，每扩建一次城池 +1，最多 5 点（现在 ${pBase()} 点）。金币 ${S.gold}。</p>
 <div class="dagwrap"><div class="dag" style="width:${w}px;height:${h}px"><svg width="${w}" height="${h}">${lines}</svg>${nodes}</div></div>${det}
 <div class="row" style="margin-top:10px"><button data-a="townGo" data-i="">返回城堡</button></div>`}

function bldScreenHTML(k){const L=allBuilds();const b=L.find(x=>x.k===k);const cnt=countDeck();const elite=!k.startsWith('sp')&&S.built[k+'u'];
 const cs=bldCards(k);const plus=c=>S.built[upB(c)]&&UPG[c];
 const row=c=>{const d=CARDS[c];const unit=d.t==='unit';const left=unit?` · 剩 ${S.stock[c]||0}`:'';const no=unit&&!S.stock[c];
  return cardHTML(c,{a:'buy',i:c,dis:S.gold<d.price||no,extra:`<span class="price">${d.price} 金${left} · 已有 ${cnt[c]||0}</span>`})+(plus(c)?cardHTML(c+'+',{a:'buy',i:c+'+',dis:S.gold<plusPrice(c)||no,extra:`<span class="price">${plusPrice(c)} 金${left} · 已有 ${cnt[c+'+']||0}</span>`}):'')};
 const drill=Object.keys(cnt).filter(c=>cs.includes(c)&&canUp(c));
 return `<h3>${elite?'精锐'+b.n:b.n}</h3><p class="small mute">${k.startsWith('sp')?'在这里购买本阵营的法术，也可以把牌组里的这些法术操练成升级版。':elite?'精锐营可以直接招募升级版，也可以把牌组里的这些兵种操练成升级版。':'在这里招募兵种。建成精锐营后，可以直接招募升级版。'}金币 ${S.gold}。</p>
 <div class="cards">${cs.map(row).join('')}</div>
 <div class="row" style="margin-top:10px">${drill.length?`<button data-a="upMode" data-i="${k}">操练牌组里的牌（${drill.length} 种）</button>`:''}<button data-a="townGo" data-i="">返回城堡</button></div>`}
function townHTML(){
 if(townSel==='base')return buildScreenHTML();
 if(townSel&&S.built[townSel])return bldScreenHTML(townSel);
 const L=allBuilds();
 const tiles=[`<button class="box bld" data-a="townGo" data-i="base" style="text-align:left"><b>🏯 ${BASE_N[hqBuilt()]}</b><span class="small mute">建造和扩建城池</span></button>`,
  ...L.filter(b=>!b.hq&&!b.base&&S.built[b.k]&&!(b.spell&&L.some(x=>x.up===b.k&&S.built[x.k]))).map(b=>{const elite=S.built[b.k+'u'];const cs=bldCards(b.k);
   return `<button class="box bld" data-a="townGo" data-i="${b.k}" style="text-align:left"><b>${elite?'精锐'+b.n:b.n}</b><span class="small mute">${b.spell?'法术':'招募'}：${cs.map(c=>CARDS[c].n).join('、')}</span></button>`})].join('');
 return `<div class="row" style="justify-content:space-between"><h3 class="brush" style="font-size:30px">你的城堡 · ${FAC().n}</h3><span class="stat">金币 <b>${S.gold}</b></span></div>
 <div class="row" style="align-items:center;margin:4px 0"><span>生命 ${S.hero.hp}/${S.hero.maxHp}${S.lives?` · 凤凰翎 ${S.lives} 根`:''} · 基础粮草 ${pBase()} 点 · 牌组 ${S.deck.length} 张</span></div>
 ${(()=>{const ps=S.objs.filter(o=>o.type==='portal'&&portalOn(o));return ps.length?`<div class="row" style="margin:6px 0;align-items:center"><span>传送：</span>${ps.map(o=>{const g=guardOf(o.x,o.y);return g?`<button disabled>到 ${dirName(o)}的传送阵（${o.x},${o.y}）：被「${esc(g.name)}」控制</button>`:`<button data-a="warp" data-i="${o.id}">到 ${dirName(o)}的传送阵（${o.x},${o.y}）</button>`}).join('')}</div>`:''})()}
 <div class="blds">${tiles}</div>
 <div class="row" style="margin-top:12px"><button data-a="removeMode" ${S.deck.length<=6?'disabled':''}>移除牌</button><button data-a="deck">查看牌组</button><button class="pri" data-a="closeModal">离开城堡</button></div>`;
}
const upPrice=c=>Math.round((({C:80,R:140,E:220,L:300}[RARITY[c]]||80)+30*S.ch)*(CARDS[c].t==='spell'&&CARDS[c].cost<=1?1.5:1));
let upSel=null;
// Only your faction's cards can be upgraded; each has its own upgrade (UPG), worth about one energy.
const canUp=c=>!CARDS[c].up&&!!UPG[c]&&CARDS[c].f===S.faction&&(!CARDS[c].b||!!S.built[upB(c)]);
let upFrom=null;
function upgradeHTML(){const cnt=countDeck();const ks=Object.keys(cnt).filter(c=>canUp(c)&&(!upFrom||bldCards(upFrom).includes(c)));
 return `<h3>升级卡牌</h3><p class="small mute">每次把牌组里的一张本阵营卡换成升级版（名字带 +），每张牌的升级各不相同。中立卡和其他阵营的卡不能在这里升级。金币 ${S.gold}。</p>${upSel&&cnt[upSel]?`<div class="uppre box"><div class="row" style="align-items:center;justify-content:center;gap:10px">${cardHTML(upSel)}<span class="uparrow">➜</span>${cardHTML(upSel+'+',{cls:'upnew'})}</div><div class="row" style="justify-content:center;margin-top:8px"><button class="pri" data-a="upgrade" data-i="${upSel}" ${S.gold<upPrice(upSel)?'disabled':''}>确认升级（${upPrice(upSel)} 金）</button><button data-a="upPick" data-i="">取消</button></div>${S.gold<upPrice(upSel)?'<p class="small mute" style="text-align:center">金币不够。</p>':''}</div>`:'<p class="small">点一张牌，预览升级后的样子。</p>'}${ks.length?`<div class="cards">${ks.map(c=>cardHTML(c,{a:'upPick',i:c,cls:c===upSel?'sel':'',extra:`<span class="price">${upPrice(c)} 金 · 有 ${cnt[c]} 张</span>`})).join('')}</div>`:`<p class="mute">${Object.keys(cnt).some(c=>!CARDS[c].up&&UPG[c]&&CARDS[c].f===S.faction)?'牌组里还有能升级的牌，但要先建好对应的精锐兵营或法术建筑。':'牌组里的牌都已经升级了。'}</p>`}<div class="row" style="margin-top:10px"><button data-a="townGo" data-i="${upFrom||''}">返回</button></div>`}
let rmSel=null,rmFrom='openTown';
function removeHTML(){const cnt=countDeck();
 return `<h3>选择要移除的牌</h3><p class="small mute">随时可以免费移除，牌组最少留 6 张。</p>${rmSel&&cnt[rmSel]?`<div class="uppre box"><div class="row" style="justify-content:center">${cardHTML(rmSel)}</div><div class="row" style="justify-content:center;margin-top:8px"><button class="pri" data-a="remove" data-i="${rmSel}" ${S.deck.length<=6?'disabled':''}>确认移除一张</button><button data-a="rmPick" data-i="">取消</button></div></div>`:'<p class="small">点一张牌，再确认移除。</p>'}<div class="cards">${Object.keys(cnt).map(c=>cardHTML(c,{a:'rmPick',i:c,cls:c===rmSel?'sel':'',extra:`<span class="price">×${cnt[c]}</span>`})).join('')}</div><div class="row" style="margin-top:10px"><button data-a="${rmFrom}">返回</button></div>`}

/* ================= MAP ACTIONS ================= */
async function clickTile(x,y){
 if(busy)return;
 if(!S.seen[x+','+y])return;
 sel={x,y};
 if(plan&&plan.x===x&&plan.y===y){await travel();return}
 const p=findPath(x,y);plan=p?{x,y,path:p}:null;
 if(!p&&!(S.hero.x===x&&S.hero.y===y)&&passable(x,y)){const g=guardOf(x,y);toast(g&&!objAt(x,y)?`那里在${g.name}周围，${foeName(g)}守着这一带，打败他才能通过。`:g?`${foeName(g)}守着${g.name}，打败他才能过去。`:'那里走不过去。',true)}
 sfx('click');render();
}
async function travel(){
 const path=plan.path;busy=true;plan=null;
 for(let i=0;i<path.length;i++){const st=path[i];
  if(objAt(st.x,st.y)&&objAt(st.x,st.y).type==='gate'){const g=objAt(st.x,st.y);busy=false;sfx('boss');showDialog({t:g.name,lines:[['旁白',g.lock]]});return}
  const o=objAt(st.x,st.y);
  if(o&&o.type==='castle'&&sealed()){busy=false;sfx('boss');showDialog({t:o.name,lines:[['旁白',`一道漆黑的结界挡住了去路。先完成主线任务：${curStep().t}。`]]});return}
  if(o&&o.boss&&CH().bossGuard){const g=S.objs.find(x=>x.name===CH().bossGuard&&!x.gone);if(g){busy=false;sfx('boss');showDialog({t:o.name,lines:[['旁白',CH().bossGuardLine]]});return}}
  if(o&&(o.type==='monster'||o.type==='castle')){busy=false;preBattle(o);return}
  S.hero.x=st.x;S.hero.y=st.y;reveal();sfx('step');
  {const l=path[path.length-1];const tm=objAt(l.x,l.y);if(!o&&tm&&tm.type==='monster'&&guardsOf(st.x,st.y).includes(tm)){busy=false;render();await sleep(120);preBattle(tm);return}}
  if(o&&(i===path.length-1||!WALKOVER.includes(o.type))){busy=false;interact(o);return}
  render();await sleep(90);
 }
 busy=false;
 const l=path[path.length-1];
 if(!(S.hero.x===l.x&&S.hero.y===l.y)){const p=findPath(l.x,l.y);if(p)plan={x:l.x,y:l.y,path:p}}
 render();
}
G.travelTo=async(x,y)=>{if(modal)return false;sel={x,y};const p=findPath(x,y);if(!p)return false;plan={x,y,path:p};await travel();return true};
function interact(o){
 const h=S.hero;sel={x:o.x,y:o.y};
 if(o.type==='town'){openTown();return}
 if(o.type==='npc'){talk(o);return}
 if(o.type==='mine'){if(!o.own){o.own=1;const g=mineGold();S.gold+=g;sfx('coin');toast(ally(`金矿拿下了，{you}。账上多了 ${g} 金币。`))}}
 else if(o.type==='chest'){o.gone=1;sfx('coin');const r=rnd();
  if(r<0.45){const g=pick([100,120,150,200]);S.gold+=g;toast(ally(`{you}，箱里是 ${g} 金币，正好充作军饷。`))}
  else if(r<0.65){const xp=pick([5,10]);toast(ally(`箱里有本兵书，{you}读罢颇有心得（经验 +${xp}）。`));gainXp(xp)}
  else if(r<0.88){S.pending.push({reward:{gold:0,xp:0,cards:draftCards(3,'chest'),title:'宝箱里有几张卡牌',skipGold:60+20*S.ch}});if(!modal)nextPending()}
  else{const t=gainRelic('chest');S.pending.push({dialog:{t:'宝箱里有一件宝物！',lines:[['旁白',t]]}});if(!modal)nextPending()}}
 else if(o.type==='shrine'){if(!o.used){o.used=1;sfx('spell');const pool=Object.keys(CARDS).filter(c=>isNeutral(c)&&CARDS[c].t==='spell'&&!CARDS[c].legend);const c=pick(pool);S.deck.push(c);toast(ally(`观里的道长传了{you}一手「${CARDS[c].n}」，已收入牌组。`))}}
 else if(o.type==='well'){if(!o.used&&h.hp>=h.maxHp){toast(ally('{you}气色正好，这口灵泉先留着，日后再来。'))}else if(!o.used){o.used=1;const v=Math.min(40,h.maxHp-h.hp);h.hp+=v;sfx('heal');toast(ally(`{you}饮下灵泉，恢复了 ${v} 点生命。泉眼随即干了。`))}else toast(ally('这口泉已经干了，{you}。'))}
 else if(o.type==='altar'){if(!o.used){o.used=1;sfx('level');h.maxHp+=8;h.hp+=8;toast(ally('祭坛的灵光护住了{you}，生命上限 +8！'))}}
 else if(o.type==='item'){o.gone=1;S.items[o.key]=1;sfx('quest');toast(ally(`{you}，这就是要找的${o.name}，收好了。`))}
 else if(o.type==='portal'){if(portalOn(o)){const t=S.objs.find(x=>x.type==='town');h.x=t.x;h.y=t.y;reveal();sel=null;sfx('spell');G.lastHk=null;openTown();return}else toast(ally(`这座传送阵还没亮，{you}。得先拿下「${byKey(o.req).name}」。`))}
 else if(o.type==='obelisk'){if(!o.visited){o.visited=1;sfx('spell');toast(`${o.name}亮了起来。`)}}
 render();checkQuests();
}
function healPrice(){return 8+2*S.ch}
function openTown(){townSel=null;modal=townHTML;render()}
function endDay(){plan=null;render()}
G.endDay=endDay;
function gainXp(n,quiet){const h=S.hero;if(h.cl==null){h.cl=0;while(h.xp>=lvNeed(h.cl))h.cl++}h.xp+=n;while(h.xp>=lvNeed(h.cl)){h.cl++;h.lv++;S.pending.push({level:h.lv})}
 if(!quiet&&S.pending.length&&!modal)nextPending()}
function nextPending(){
 // The item being shown stays in S.curPending until the next one, so a reload shows it again.
 let p=S.pending.shift();if(!p){S.curPending=null;modal=null;render();return}
 if(p==='level')p={level:S.hero.lv};S.curPending=p;
 if(p.level){S.lvShow=p.level;if(!p.seen){p.seen=1;mlog(`英雄升到 ${S.lvShow} 级。`);sfx('level')}  if(!p.opts){p.opts=rxPool();if(p.opts.length&&!p.hp){p.hp=1;S.hero.maxHp+=4;S.hero.hp=Math.min(S.hero.maxHp,S.hero.hp+4)}}
  S.lvOpts=p.opts.length?p.opts:['hp'];S.lvCards=p.lvCards||(p.lvCards=draftCards(3));modal=levelHTML;render()}
 else if(p.reward){S.rw=p.reward;modal=rewardHTML;render()}
 else if(p.dialog){showDialog(p.dialog)}
}
// A level-up offers three unlearned stratagems at random; the fights ahead don't depend on it, since each battle's ally
// brings its own stratagems for that battle (allyRx).
function rxPool(){const h=S.hero;if(!h.rx)return [];const a=REACT.map(r=>r[2]).filter(n=>!h.rx.some(x=>rxNew(x)===n));const out=[];
 while(a.length&&out.length<3)out.push('rx:'+a.splice(Math.floor(rnd()*a.length),1)[0]);return out}
function rxBody(n){const r=REACT.find(x=>x[2]===n);return `<span class="small">${ZG(SYMG[r[0]]||'',true)}${ST[r[0]].n} + ${ZG(SYMG[r[1]]||'',true)}${ST[r[1]].n}：${r[3]}</span>`}
function rxLine(n){return `<b>「${n}」</b><br>${rxBody(n)}`}
function levelHTML(){
 const t={energy:'战斗粮草上限 +1（最高 9）',hp:'生命上限 +6，并回复 6 点',card:'从三张牌中挑一张加入牌组',remove:'从牌组中移除一张牌'};
 return `<h3>升到 ${S.lvShow||S.hero.lv} 级</h3><p>${esc(ally('{you}历经此战，更胜从前！接下来想在哪方面精进？'))}</p>${S.lvOpts[0]&&S.lvOpts[0].startsWith('rx:')?'<p class="small mute">生命上限 +4。从下面学会一种，之后的战斗里就会生效。</p>':''}<div class="blds" style="margin-top:10px">${S.lvOpts.map(o=>`<button class="box" data-a="lvPick" data-i="${o}" style="text-align:left;min-height:70px">${o.startsWith('rx:')?rxLine(o.slice(3)):`<b>${t[o]}</b>`}</button>`).join('')}</div>`}
function rewardHTML(){const r=S.rw;const cards=r.cards||[];
 return `<h3 class="brush" style="font-size:30px">${r.title||'胜利！'}</h3>${r.title?'':`<p>获得 ${r.gold} 金币、${r.xp} 经验。</p>`}${r.score?scoreHTML(r.score):''}${r.healTxt?`<p>${r.healTxt}</p>`:''}${r.relic?`<p class="quest"><b>获得宝物</b>${r.relic}</p>`:''}${cards.length?`<p>选一张牌加入牌组，或者跳过换 ${r.skipGold||0} 金币：</p>
 <div class="cards">${cards.map(c=>cardHTML(c,{a:'rwPick',i:c,extra:synergyNote(c)})).join('')}</div><div class="row" style="margin-top:10px"><button data-a="rwPick" data-i="">跳过，拿 ${r.skipGold||0} 金币</button></div>`:`<div class="row" style="margin-top:10px"><button class="pri" data-a="rwPick" data-i="">继续</button></div>`}`}
function pickCardHTML(){return `<h3>选一张牌加入牌组</h3><div class="cards">${S.lvCards.map(c=>cardHTML(c,{a:'lvCard',i:c,extra:synergyNote(c)})).join('')}</div><div class="row" style="margin-top:10px"><button data-a="lvCard" data-i="">跳过，拿 ${60+20*S.ch} 金币</button></div>`}
function lvRemoveHTML(){const cnt=countDeck();
 return `<h3>选一张牌移除</h3><div class="cards">${Object.keys(cnt).map(c=>cardHTML(c,{a:'lvRemove',i:c,extra:`<span class="price">×${cnt[c]}</span>`})).join('')}</div>`}

/* ================= BATTLE ================= */
const stN=(e,k)=>(e&&e.st&&e.st[k])||0;
const isDebuff=k=>!ST[k].g;
const hasDebuff=e=>Object.keys(e.st||{}).some(isDebuff);
function debuffCount(e){return Object.keys(e.st||{}).filter(isDebuff).reduce((s,k)=>s+(ST[k].mode==='turns'?1:e.st[k]),0)}
function monAtk(id){return MON[id].atk}
function mkUnit(id,mon){const d=mon?MON[id]:CARDS[id];const u={id,mon:!!mon,n:d.n,ch:d.ch,atk:d.atk,hp:d.hp,maxHp:d.hp,armor:d.armor||0,ranged:!!d.ranged,flying:!!d.flying,wide:!!d.wide,charge:!!d.charge,pray:!!d.pray,drain:!!d.drain,sick:!d.charge,fx:0,st:{},rager:['nogre','behemoth','berserk'].includes(baseOf(id)),ab:mon||(d.simple)?null:baseOf(id),fodder:mon&&id==='rabble'};if(mon&&d.st)Object.assign(u.st,d.st);return u}
let stQuiet=false;
// A burning unit standing on oil or swamp sets that ground alight.
function addSt(e,k,n,fromPlayer){const r=addSt0(e,k,n,fromPlayer);const B=S.battle;
 if(B&&e&&!e._tb&&k==='insp'&&B.tactic==='drums'&&B.p.includes(e)){e._tb=1;try{addSt(e,'guard',1);addSt(e,'regen',1)}finally{e._tb=0}}
 if(k==='burn'&&B&&e&&!e.isCmd&&e.hp>0&&stN(e,'burn')){const side=B.p.includes(e)?'p':B.e.includes(e)?'e':null;if(side){const i=(side==='p'?B.p:B.e).indexOf(e);if(sfHas(side,i,'oil')||sfHas(side,i,'swamp'))applyElem(side,i,'fire',`燃烧的${e.n}`)}}
 return r}
function addSt0(e,k,n,fromPlayer){if(!e||n<=0||(e.hp!==undefined&&e.hp<=0&&!e.isCmd))return;const B=S.battle;e.st=e.st||{};
 if(isDebuff(k)){
  if(e.immune&&e.immune.includes(k)){log(`${e.n} 免疫${ST[k].n}。`);return}
  if(e.st.holy){e.st.holy--;if(!e.st.holy)delete e.st.holy;const hadSh=(e.st.shield||0)>0;e.st.shield=(e.st.shield||0)+1;log(`辟邪为 ${e.n} 抵挡了${ST[k].n}，化作 1 层护盾。`);if(hadSh&&rxOn('反噬之计')&&B&&B.cmd&&!e.mon&&!e.isCmd&&B.p.includes(e)){addSt0(B.cmd,k,n,false);log(`反噬之计：${ST[k].n}被反弹给${B.cmd.n}。`)}if(B&&B.tactic==='holy'&&!e.mon&&!e.isCmd&&B.cmd){addSt0(B.cmd,'curse',1,false)}if(B&&B.etac==='holyward'&&e.mon&&!e.isCmd){const d=hurt(B.cmd,3,{pierce:true,kind:'spell'});log(`辟邪破碎的反噬：${d?`${B.cmd.n} 受到 ${d} 点伤害${hdNote(d)}`:`${B.cmd.n} 的护盾挡下了反噬`}（辟邪的弱点）。`)}return}
  if(k==='curse'&&e.st.fear&&rxOn('惊惧之计'))n++;
  if(fromPlayer&&B){if(ST[k].mode==='stack'||ST[k].mode==='decay'||(ST[k].mode==='consume'&&!ST[k].g)){n+=B.sig.spell;if(auraOn('aura dbf+1'))n++}const T=B.tactic;if((T==='plagueo'&&(k==='poison'||k==='curse'))||(T==='scorch'&&(k==='burn'||k==='sunder')))n++;if(k==='poison'&&hasR('vial'))n++;if(n<=0)return}
 }else if(k==='regen'&&B&&B.tactic==='plagueo'&&!e.mon&&!e.isCmd)return;
 if(ST[k].mode==='turns')e.st[k]=Math.max(e.st[k]||0,n);else if(ST[k].one||ST[k].mode==='flag')e.st[k]=1;else e.st[k]=(e.st[k]||0)+n;
 if(e.isCmd&&k==='sunder'&&e.st.sunder>6){e.st.sunder=6}
 if(k==='shield'&&!e.isCmd&&e.st.shield>8)e.st.shield=8; // shields on a unit stop stacking at 8, so a full board cannot simply turtle
 if(k==='frozen'&&e.st.frozen>=3&&!e.st.numb){e.st.numb=1;if(rxOn('冰裂之计')){e.st.sunder=Math.min(e.isCmd?6:99,(e.st.sunder||0)+2);if(B&&B.turn)log(`冰裂之计：${e.n} 获得 2 层破甲。`)}if(B&&B.turn)log(`${e.isCmd?'':(e.mon?'敌方 ':'')}${e.n} 冻僵了！`)}
 if(B&&B.etac==='shieldwall'&&k==='frozen'&&e.mon&&e.st.shield){delete e.st.shield;log(`冰冻让 ${e.n} 的护盾碎裂了（盾墙的弱点）。`)}
 if(B&&!G.sim){(e.pops=e.pops||[]).push({t:`${ST[k].mode==='turns'||ST[k].one||ST[k].mode==='flag'?ST[k].n:'+'+n+' '+ST[k].n}${e.st&&e.st[k]&&ST[k].mode!=='turns'&&ST[k].mode!=='flag'&&!ST[k].one?`→${e.st[k]}层`:''}`,k,at:Date.now()})}
 if(B&&B.turn&&!stQuiet)log(`${e.isCmd?'':(e.mon?'敌方 ':'')}${e.n} 获得${ST[k].mode==='turns'||ST[k].one||ST[k].mode==='flag'?ST[k].n+(n>1&&k==='weak'?`（${n} 回合）`:''):` ${n} 层${ST[k].n}（现在 ${e.st[k]} 层${e.isCmd&&k==='sunder'&&e.st[k]===6?'，首领最多 6 层':''}）`}。`);
 react(e,k);
 if(fromPlayer&&B&&!e._tx){const T=B.tactic;e._tx=1;try{
  if(T==='terror'&&k==='fear'){addSt(e,'curse',1,true);addSt(e,'weak',2,true)}
  if(T==='terror'&&k==='weak')addSt(e,'poison',1,true);
  if(T==='frostp'&&k==='frozen'){const ix=B.e.indexOf(e);hurt(e,ix>=0&&sfHas('e',ix,'water')?4:2,{kind:'spell'});addSt(e,'sunder',1,true);addSt(e,'mark',1,true)}
  if(T==='plagueo'&&k==='frozen')addSt(e,'poison',2,true);
  if(T==='scorch'&&k==='burn'&&stN(e,'poison'))addSt(e,'poison',1,true);
  if(T==='hunt'&&k==='mark'){addSt(e,'sunder',1,true);if(stN(e,'fear'))addSt(e,'curse',1,true);const ix=B.e.indexOf(e);if(ix>=0){const a=occ(B.p,ix%5,0)||occ(B.p,ix%5,1);if(a)addSt(a,'str',1)}}
  if(T==='terror'&&k==='curse'){const w=B.p.filter(x=>x&&x.hp>0).sort((a,b)=>a.hp-b.hp)[0];if(w)addSt(w,'shield',1)}
  if(T==='wall'&&k==='frozen'){const w=B.p.filter(x=>x&&x.hp>0).sort((a,b)=>a.hp-b.hp)[0];if(w)addSt(w,'guard',1)}
 }finally{e._tx=0}}
}
function awaken(u,why){if(!u||u.awoke||u.hp<=0)return;u.awoke=1;u.st.awake=1;u.atk+=2;u.maxHp+=3;u.hp+=3;sfx('heal');log(`${u.n} 觉醒了（${why}）：攻击 +2，生命 +3。`);if(!G.sim)(u.pops=u.pops||[]).push({t:'觉醒',k:'awake',at:Date.now()})}
// Units that enable the steam burst (ice meets fire on one target).
const STEAM=['roc','elemental','firedrake','sprite','xbow'];
const steamOn=()=>STEAM.some(onBoard);
// Field-wide effects are keyed by the ability text, so several cards can carry the same one.
function auraOn(tok){const B=S.battle;return !!(B&&B.p.some(x=>x&&x.hp>0&&!x.mon&&abilList(baseOf(x.id),!!(CARDS[x.id]&&CARDS[x.id].up)).some(c=>c.includes(tok))))}
function onBoard(ab){const B=S.battle;return !!(B&&B.p.some(x=>x&&x.hp>0&&x.ab===ab))}
function react(e,k){
 if((k==='frozen'||k==='burn')&&e.st.frozen&&e.st.burn&&steamOn()){const b=e.st.burn;delete e.st.frozen;delete e.st.numb;delete e.st.burn;const d=hurt(e,(5+b)*(hasR('crown')?2:1),{pierce:true,kind:'spell'});log(`蒸汽爆裂！冰与火在 ${e.n} 身上相撞，造成 ${d} 点伤害${hdNote(d)}。`);sfx('fire')}
 if((k==='fear'||k==='curse')&&e.st.fear&&e.st.curse&&auraOn('aura spook')&&!(e._fr===S.battle.turn&&k==='curse')){e._fr=S.battle.turn;const d=hurt(e,e.st.curse*2,{pierce:true,kind:'spell'});log(`惊魂！恐惧引动 ${e.n} 身上的诅咒，造成 ${d} 点伤害${hdNote(d)}。`)}
}
function atkParts(u){const p=[`攻击 ${u.atk}`];if(u.ab==='dryad'&&stN(u,'regen'))p.push(`+ 藤妖再生 ${(stN(u,'regen'))}`);const sr=stN(u,'str');if(sr)p.push(`+ 力量 ${sr}`);if(stN(u,'insp'))p.push(`+ 鼓舞 ${hasR('banner')&&!u.mon?3:2}`);if(stN(u,'insp')&&sr&&rxOn('激昂之计'))p.push(`+ 激昂之计 ${(sr)}`);const rg=stN(u,'rage');if(rg)p.push(`+ 狂怒 ${rg}`);if(rg&&stN(u,'guard')&&rxOn('铁血之计'))p.push(`+ 铁血之计 ${(stN(u,'guard'))}`);if(stN(u,'weak'))p.push('− 虚弱 2');return p}
function effAtk(u){let a=u.atk+(u.ab==='dryad'?(stN(u,'regen')):0)+stN(u,'str')+(stN(u,'insp')&&stN(u,'str')&&rxOn('激昂之计')?(stN(u,'str')):0)+(stN(u,'insp')?(hasR('banner')&&!u.mon?3:2):0)+stN(u,'rage')+(stN(u,'rage')&&rxOn('铁血之计')?(stN(u,'guard')):0);if(stN(u,'weak'))a=Math.max(1,a-2);if(u.mon&&stN(u,'poison')&&hasR('fang'))a=Math.max(1,a-1);return a}
// Why a heal restored nothing, for the log.
function healWhy(u){if(stN(u,'poison'))return '中毒的单位不能回复生命';if(S.battle.tactic==='plagueo'&&!u.mon)return '瘟疫誓约之下你的单位不能回复生命';if(u.hp>=u.maxHp)return '生命已满';return ''}
function healU(u,n){if(u.hp<=0||stN(u,'poison')||(S.battle.tactic==='plagueo'&&!u.mon))return 0;const v=Math.max(0,Math.min(n,u.maxHp-u.hp));u.hp+=v;return v}
let HD=[];
// hurt() records the base amount and result so logs can explain the final number.
let HDBASE=0,HDOUT=-1;
function hurt(t,amt,o={}){const r=hurt0(t,amt,o);{const B=S.battle;if(B&&r>0&&t){const sc=scOf(B);if(t.mon||t.isCmd){sc.dealt+=r;if(r>sc.maxHit){sc.maxHit=r;sc.maxWait=r;sc.maxLine=''}sc.td=sc.td||{};sc.td[B.turn]=(sc.td[B.turn]||0)+r;if(sc.td[B.turn]>(sc.maxTurn||0))sc.maxTurn=sc.td[B.turn];if(t.mon&&t.hp<=0)sc.kills++}else if(B.p.includes(t)&&t.hp<=0)sc.lost++}}HDBASE=amt;HDOUT=r;if(r>=BIG_HIT&&o.kind!=='dot')bigHit(t,r);return r}
// Big hits get their own sound, a large number over the target and (for huge ones) a screen shake,
// so players notice and learn which combos pay off. The second pop names what added to the damage.
const BIG_HIT=10,HUGE_HIT=20;
// Named like mahjong fan: every big hit gets a name by size, announced with the combos it came from.
const HIT_NAMES=[[50,'天崩地裂'],[30,'摧枯拉朽'],[20,'万夫莫敌'],[10,'势如破竹']];
const hitName=r=>(HIT_NAMES.find(([n])=>r>=n)||[0,''])[1];
function bigHit(t,r){const B=S.battle;if(!B||G.sim)return;const huge=r>=HUGE_HIT;const now=Date.now();
 // Text size follows the number: the damage pop grows with the damage, each bonus with its own size.
 const fs=n=>Math.round(Math.min(60,18+n*0.8));
 const why=HD.filter(x=>x.startsWith('+')).map(x=>{const m=x.match(/^\+ (\S+?) (\d+)/);return m?[m[1],+m[2]]:null}).filter(Boolean).sort((a,b)=>b[1]-a[1]).slice(0,3)
  .map(([n,v])=>`<b style="font-size:${Math.round(Math.min(30,11+v*1.2))}px">${n}+${v}</b>`).join(' ');
 (t.pops=t.pops||[]).push({t:`<b style="font-size:${fs(r)}px">−${r}${huge?'!!':'!'}</b>`,k:huge?'huge':'big',at:now,dur:2200});
 if(why)t.pops.push({t:why,k:'why',at:now,dur:2200});
 if(huge)B.shakeAt=now;sfx(huge?'huge':'crit');comboHit([hitName(r)],r)}
function hdNote(d){if(d!==HDOUT||(!HD.length&&d===HDBASE))return '';return `（基础 ${HDBASE}${HD.length?' '+HD.join(' '):''}）`.replace(/ ，/g,'，')}
function hurt0(t,amt,o={}){HD=[];if(amt<=0)return 0;let a=amt;const dot=o.kind==='dot';const Bh=S.battle;
 // After a boss's break-siege it is exhausted for 2 turns and takes 50% more damage: the window to cash in combos.
 
 if(!dot&&Bh&&Bh.etac==='frenzy'&&t.mon){a+=1;HD.push('+ 狂暴破绽 1')}
 if(!dot&&Bh&&Bh.etac==='ward'&&o.src&&!o.src.mon&&(t.mon||t.isCmd)&&!Bh.casting){a+=1;HD.push('+ 屏障破绽 1')}
 if(!dot){const sd=stN(t,'sunder');if(sd){a+=sd;HD.push(`+ 破甲 ${sd}`)}if(t.st&&t.st.mark){const mk=hasR('eye')?4:3;a+=mk;const keep=o.src&&o.src.ab==='elfking';if(!keep){t.st.mark--;if(t.st.mark<=0)delete t.st.mark}HD.push(keep?`+ 标记 ${mk}，斥候王不消耗标记`:`+ 消耗标记 ${mk}`)}}
 const fz=Bh&&Bh.etac==='frenzy'&&o.src&&o.src.mon;if(!dot&&!o.pierce){const ar=t.armor||0,gd=fz?0:stN(t,'guard')*(o.src&&o.src.mon&&stN(o.src,'weak')&&!t.mon&&!t.isCmd&&rxOn('待劳之计')?2:1);if(ar)HD.push(`− 坚韧 ${ar}`);if(gd)HD.push(`− 格挡 ${gd}`);if(fz&&stN(t,'guard'))HD.push('，狂暴无视格挡');a-=ar+gd}else if(!dot&&o.pierce&&((t.armor||0)+stN(t,'guard')))HD.push('，无视坚韧');
 if(Bh&&Bh.castingP&&o.kind==='spell'&&(t.mon||t.isCmd)&&Bh.sig&&Bh.sig.spell){a+=Bh.sig.spell;HD.push(`+ 法印 ${Bh.sig.spell}`)}
 a=Math.max(0,a);
 const sh=dot||fz?0:stN(t,'shield');if(fz&&stN(t,'shield'))HD.push('，狂暴无视护盾');if(sh&&a>0){const ab=Math.min(sh,a);a-=ab;HD.push(`，护盾吸收 ${ab}`);t.st.shield=sh-ab;if(!t.st.shield)delete t.st.shield;if(!t.mon&&!t.isCmd){if(hasR('sigil'))S.hero.hp=Math.min(S.hero.maxHp,S.hero.hp+1);if(t.ab==='paladin'&&o.src&&o.src.hp>0){o.src.hp-=ab;o.src.fx=(o.src.fx||0)+ab;log(`虎卫军的护盾反震，${o.src.n} 受到 ${ab} 点伤害。`)}}}
 t.hp-=a;t.fx=(t.fx||0)+a;t.fxAt=Date.now();
 if(a>0&&!t.isCmd&&t.hp>0&&(t.rager||stN(t,'rage')))t.st.rage=(t.st.rage||0)+1;
 return a}

/* ================= BATTLE STORY AND ALLIES =================
 Every fight opens with a few lines that give the reason to fight and introduce an ally.
 The ally's cards join this battle's draw pile only; each ally deck shows one way to combine existing cards. */
const STORY={
 '大兴山':{ally:'祝融夫人',cards:['firekid','firekid','firekid','oilpot+','oilpot+','ngob+','ngob+','fire+','fire+','firedrake+','firedrake+','breath+','magma+','ancientred+','berserk+','berserk+','stone+'],top:1,lines:[['祝融夫人','程远志的黄巾先锋里有黑龙、妖道、黑熊精和夜叉，全是张角用符水召来的。我追了它们三天三夜。'],['祝融夫人','跟着我打。先用油罐和羌兵把它们脚下泼满油，再来一道三昧真火，整片油都会烧成火海；祸斗在场时火不会熄，烛龙每咬一口燃烧的敌人，首领就跟着挨烧。狂刀客越挨打越凶，带着狂怒去砍燃烧的敌人，火会烧得更旺；给它罩上金钟罩，格挡还会让狂怒的一击更重。'],['祝融夫人','我这些火兽胃口大，一般的粮草喂不饱。先把几个火童摆上阵，只要他们站得住，每回合的粮草就会多起来，烛龙、熔岩巨兽这些大家伙才请得动。']]},
 '涿县外营':{cards:[],lines:[['张世平','黄巾贼就在涿县城外扎营，粮仓已经被抢了两回。'],['张世平','贼兵不多，将军带着自家人马就能对付。']]},
 '青州城下':{ally:'黄忠',cards:['arrow','arrow','bless','bless','rally','rally','shieldb','shieldb','warhound','warhound','heal','heal'],lines:[['乡民','管亥的狼骑昨晚又在青州城下抢走了三车粮。'],['黄忠','我带了些弓箭、护身符和猎犬来。不管将军带的是哪路兵马，这些都用得上：符箭先给狼做上记号，祝福给前排加上护盾，战吼让刚上阵的人马上出手。']]},
 '颍川古冢':{ally:'华佗',cards:['acolyte','acolyte','shieldb','shieldb','herbal','herbal','rain','shieldbash','berserk','forge','harvest','nskel','alchem','fire','wolfr','unicorn'],lines:[['华佗','波才在颍川古冢里念咒，骸骨每晚都爬出来。'],['华佗','我们能给大家加护盾、辟邪和再生，但这些只能挡刀。要把挡下来的东西变成杀伤，得靠你的人。']]},
 '长社关':{ally:'苏双',cards:['axeman','axeman','xbow','xbow','oilpot','icebreak','hex','dread','bronzed','pike','alchem','viper','berserk','bless','whirl'],lines:[['苏双','长社关被一尊黄巾力士堵住了，它皮糙肉厚。'],['苏双','斧手砍了破甲的敌人后会站得更稳，元戎寒弩射冻住的敌人伤害更高。可破甲和冰冻我们都弄不出来，得你来。']]},
 '宛城斥候':{ally:'左慈',cards:['viper','viper','hexer','hexer','plague','doom','fire','forge','roc','frostw','dryad','pike','berserk','bless'],lines:[['左慈','赵弘的黄巾斥候在找通往涿县的路。'],['左慈','我只会下毒和下咒。毒和咒要变成致命伤，得有懂得利用它们的人。']]},
 '卧牛山':{ally:'太史慈',cards:['dread','dread','hex','hex','flare','oilpot','volleyp','sword','frostw','drummer','berserk','bronzed','nogre','toxfire','viper','stone','herbal'],lines:[['太史慈','卧牛山的姑获鸟受了太平道符咒的庇护，各种咒术和减益都落不到她们身上。'],['太史慈','照妖符和衰弱术能一层层剥掉她们的辟邪，也会留下标记和减益。谁来收割，就看你了。']]},
 '下曲阳':{ally:'华佗',cards:['brazier','brazier','shieldb','shieldb','oilpot','rain','shieldbash','scout','merc','smith','druid','dread','witch','militia','whelp'],lines:[['华佗','张宝在下曲阳驱使亡者，守着漳水边的古墓。'],['华佗','油罐能把亡者脚下泼满油，火盆手能让被砍中的亡者着火。可要让整片油一起烧起来，得有三昧真火或者带火的攻击。']]},
 '曲阳桥头':{ally:'黄忠',cards:['ngob','ngob','toxfire','toxfire','viper','viper','plague','volleyp','hexer','dread','nogre','forge','berserk','drummer','druid','smith','whirl'],lines:[['黄忠','韩忠的黑熊精伤口长得比我们砍得还快。'],['黄忠','羌兵会把油泼到黑熊精脚下，毒蛇和毒火瓶能下毒。缺的是点火的人，和懂得利用毒的人。']]},
 '汝南营':{ally:'皇甫嵩',cards:['dwarfw','dwarfw','stone','stone','forge','forge','rain','sweep','alchem','viper','ghost','nskel','berserk','shatter','druid','smith','whirl'],lines:[['皇甫嵩','汝南的黄巾悍卒挡着去黑山的路。'],['皇甫嵩','矿兵挤在一起越站越稳，淬刃能把格挡变成力量，还让武器燃起火来。要是有人能让他们发狂，或者在敌人脚下泼上油，那就更好了。']]},
 '西华寨':{ally:'卢植',cards:['sword','sword','shieldb','shieldb','rain','flare','icebreak','berserk','bless','nskel','harvest','viper','witch','smith','druid'],lines:[['卢植','西华寨的盾墙一层比一层厚。'],['卢植','冰能让护盾碎裂，寒锋剑客劈冻住的敌人威力翻倍。暴雨会让他们的阵地积满水，可我们没有能让水结冰的东西。']]},
 '地公坛':{ally:'左慈',cards:['dryad','dryad','herbal','herbal','plague','doom','alchem','forge','wolfr','unicorn','whelp','griffin','frost','pike','warlord','berserk'],lines:[['左慈','张梁在地公坛布下了法术屏障，咒语在那里会变得很费力。'],['左慈','藤妖打到哪里，哪里就积水，采药郎中照看伤员。要让这些水和生机派上用场，还得看你带了什么。']]},
 '黑山':{ally:'皇甫嵩',cards:['shieldb','shieldb','monk','monk','sanct','sanct','rain','sweep','scout','arrow','nlich','vamp','frost','fgiant','toxfire','ngob'],lines:[['皇甫嵩','当年平定西羌时我没能杀死它，这次我跟你一起上。'],['皇甫嵩','那一仗我们就是靠盾牌活下来的。护盾能挡住龙焰，可要反咬回去，得靠你的人。']]},
 '广宗城':{ally:'张世平',cheap:1,cards:['drummer','drummer','bless','bless','rally','rally','oilpot','sweep','chaplain','shieldb','runep','wolfr','heal','herbal','nskel','harvest'],lines:[['张世平','涿县能拿起武器的青州兵都来了！'],['张世平','鼓手、祈福和战吼能让每个人斗志高涨，金光咒能护住大家。谁能把这股斗志变成杀伤，就看你的军队了。']]},
 '西园':{ally:'王允',cards:['fwolf','fwolf','brazier','brazier','oilpot','spark','sprite','fgiant','dryad','judge','golddr','dread','druid','ancientt'],lines:[['王允','蹇硕在西园养了一窝毒蝎，宫里已经毒死了好几个人。'],['王允','林狼专咬中了毒的猎物，火盆手能点燃它们。我带来的兵马里没有会下毒的，要靠将军自己的人马让它们中毒。又中毒又着火，就更好打了。']]},
 '北邙山陵':{ally:'管辂',cards:['knight','knight','rain','flare','doom','viper','alchem','nlich','zombie','warlord','bless','roc','frostw'],lines:[['管辂','北邙山的古陵里，赵忠用禁术唤醒了玉衣尸。'],['管辂','两场雨能把整片沙地泡成水，虎豹骑专打满身减益的敌人。要让水冻住或者通上电，还得看你。']]},
 '孟津渡':{ally:'王允',cards:['cyclops','cyclops','wolfr','wolfr','ghost','ghost','oilpot','spark','pike','fgiant','smith','ancientt','drummer','forge','judge','dryad'],lines:[['王允','段珪带着洛阳铜人和西园禁军堵住了孟津渡口。'],['王允','夸父和狼骑兵专打破了甲、带着标记的猎物，冤魂在场时恐惧和诅咒会引发惊魂。破甲、标记和诅咒，我带来的兵马里都没有，要靠将军自己的人马。']]},
 '永乐宫':{ally:'管辂',cards:['ghost','ghost','dknight','dknight','flare','doom','frost','sprite','smith','ancientt','zombie','ngob','sanct','chaplain','warlord','berserk'],lines:[['管辂','永乐宫里的怨灵在哭。'],['管辂','冤魂和鬼将专对付受了惊吓、被诅咒、变虚弱的敌人；照妖符能剥掉怨灵的辟邪。缺的是让它们恐惧和受诅咒的手段。']]},
 '上林苑':{ally:'南华老仙',cards:['dryad','dryad','pike','pike','rain','bloom','hexer','nightm','runep','cyclops','witch','alchem','judge','whelp'],lines:[['南华老仙','夏恽的游骑兵占了上林苑的水源。'],['南华老仙','藤妖让大家慢慢回血，也让敌人脚下积水；寒甲枪兵带着护盾反击会冻住对手。护盾和让水通电的东西，得你来出。']]},
 '白马寺':{ally:'南华老仙',cards:['thorns','thorns','fwolf','fwolf','rain','bloom','frost','elemental','judge','militia','sanct','shieldb','nskel','harvest','berserk','stone'],lines:[['南华老仙','白马寺的守卫不怕火。'],['南华老仙','荆棘缠绕能让毒翻倍，林狼专咬中毒的猎物。神庙的守卫不怕火，可我们手上偏偏没有毒。']]},
 '平乐观':{ally:'王允',cards:['ngob','ngob','shieldb','shieldb','oilpot','spark','heal','vamp','ghost','harvest','frostw','warhound','wolfr','nlich','berserk','warlord'],lines:[['王允','栗嵩的伏兵藏在平乐观后面，专抢过往的使者。'],['王允','羌兵和油罐会把沙丘泼满油，盾卫能护住你的人。要把油点着，还缺一把火。']]},
 '北宫':{ally:'管辂',cards:['breath','breath','forge','forge','dwarfw','dwarfw','flare','doom','herbal','heal','roc','frostw','thorns','firedrake','chaplain','warlord'],lines:[['管辂','高望在北宫的亲卫不怕毒。'],['管辂','龙炎打在已经燃烧的目标上更痛；百工的淬刃能让武器燃起火来。可要先让敌人烧起来，还得有别的办法。']]},
 '黄门北寺':{ally:'南华老仙',cards:['axeman','axeman','rain','bloom','drummer','bless','harvest','nskel','fire','elemental','forge','rgolem','herbal','scout'],lines:[['南华老仙','陵墓门前的守卫一个比一个硬。'],['南华老仙','两场雨把他们泡在水里，斧手砍了破甲的敌人后会站得更稳。缺的是电，和让他们破甲的手段。']]},
 '小平津':{ally:'马钧',cards:['dwarfw','dwarfw','smith','smith','berserk','berserk','oilpot','icebreak','alchem','viper','bdragon','dknight','sword','judge','frostw','shatter','drummer','assassin'],lines:[['马钧','孙璋放出的巨虫在小平津横冲直撞。'],['马钧','矿兵越站越稳，盾匠给带格挡的人加护盾，狂刀客发起狂来不要命。可要让站稳的矿兵也发狂，我们还缺一个能鼓动他们的人。']]},
 '嘉德殿':{ally:'管辂',cards:['monk','monk','shieldb','shieldb','sanct','sanct','flare','doom','berserk','forge','thorns','firedrake','alchem','brazier','xbow','roc'],lines:[['管辂','星象说，今夜张让最虚弱。'],['管辂','护盾、格挡和辟邪能让我们撑过最黑的夜。张让不怕毒，要打穿他，得有人把这些护持变成力量。']]},
 '酸枣':{ally:'典韦',cards:['hunterk','elfarch','elfarch','flare','doom','pike','elemental','fire','alchem','druid','smith','warlord','bless'],lines:[['典韦','胡轸在酸枣放出了火獒和小鬼。'],['典韦','射雕手和猎户专射带标记的目标，射中了还会顺手打一下首领。可第一枚标记得你来打。']]},
 '陈留':{ally:'陈宫',cards:['pike','pike','paladin','irong','irong','plague','shieldbash','hex','hexer','zombie','breath','forge','warlord','arrow','berserk'],lines:[['陈宫','李傕的火獒跑得比马还快，我们的人就是这么被追上的。'],['陈宫','寒甲枪兵、虎卫军和玄甲卫都是带着护盾越打越狠的人。护盾得你来给。']]},
 '汜水关':{ally:'典韦',cards:['xbow','xbow','mking','flare','doom','warlord','sanct','breath','roc','bless','berserk','wolfr','nlich'],lines:[['典韦','华雄守着汜水关，去西边只有这一条路。'],['典韦','元戎寒弩和冰夷专打冻住的目标，攻击还带着冰。要是敌人脚下有水，冰就能把它们一起冻住。']]},
 '荥阳':{ally:'陈宫',cards:['knight','knight','vamp','vamp','plague','shieldbash','sprite','frost','dknight','harvest','unicorn','whelp','berserk','frostw'],lines:[['陈宫','鲍信将军就困在里面！'],['陈宫','虎豹骑和血僵专打满身减益的敌人。减益得你来上。']]},
 '洛阳宗庙':{ally:'蔡邕',cards:['mking','sword','sword','rain','bloom','berserk','drummer','breath','behemoth','hex','cyclops','unicorn','axeman'],lines:[['蔡邕','李儒在洛阳宗庙里给董卓输送魔火。'],['蔡邕','一场雨能浇透祭坛，冰夷和寒锋剑客专打冻住的敌人。缺的是让雨水结冰的寒气。']]},
 '洛阳火海':{ally:'蔡邕',cards:['druid','druid','rain','bloom','witch','viper','xbow','sword','chaplain','warlord','cyclops','runep'],lines:[['蔡邕','董卓焚毁洛阳，火海里的毕方会烧干一切。'],['蔡邕','两场大雨把整片阵地连成水，雨师会让站在水里的同伴回复。缺的是一道闪电。']]},
 '渑池':{ally:'左慈',cards:['plaguelord','nlich','nlich','harvest','harvest','plague','doom','drummer','forge','sword','roc','smith','treant','warhound','frostw'],lines:[['左慈','张济在渑池驱使瘟疫，我带着老朋友来了。'],['左慈','瘟神、蛊师和勾魂都靠毒吃饭，可毒得你来下。']]},
 '华阴':{ally:'管辂',cards:['dreadking','dread','dread','hex','hex','flare','doom','brazier','forge','harvest','nlich','frost','sprite','unicorn','whelp'],lines:[['管辂','樊稠在华阴召出来的东西不该存在于世上。'],['管辂','百鬼夜行能让所有敌人同时恐惧又受诅咒。可要把恐惧和诅咒变成伤害，还得有冤魂或者鬼将。']]},
 '长安城门':{ally:'马钧',cards:['nogre','nogre','behemoth','behemoth','oilpot','icebreak','dread','assassin','smith','ancientt','viper','witch','shatter','berserk','witch','herbal'],lines:[['马钧','牛辅的兵守着长安城门。'],['马钧','山魈让身边的人发狂，饕餮攻击燃烧的目标会引爆燃烧。要是发狂的人还带着格挡、敌人身上还着着火，那就更可怕了。']]},
 '飞熊军大营':{ally:'马钧',cards:['runep','runep','cyclops','cyclops','oilpot','icebreak','berserk','drummer','sword','judge','nlich','firedrake','herbal','vamp'],lines:[['马钧','飞熊军的甲是用魔火淬过的。'],['马钧','雷符师让破甲越来越深，夸父收尾。第一层破甲得你来给。']]},
 '成皋':{ally:'典韦',cards:['magma','oilpot','flare','doom','viper','witch','berserk','forge','sword','xbow','vamp','heal'],lines:[['典韦','胡轸带着西凉铁骑守在成皋，挡在虎牢关前面。'],['典韦','油罐会把它脚下泼满油，祸斗在场时燃烧不会减弱。缺的是点火的那一下。']]},
 get '虎牢关'(){const [a]=hulaoPair();return {ally:a,cards:HULAO[a].cards,lines:HULAO[a].lines}},
};
// Hulao Pass: two of Liu Bei, Guan Yu and Zhang Fei fight beside you, one at the start and one as the second wave (never the hero you play).
const hulaoPair=()=>{const me=(curHero()||{}).n;const three=['刘备','关羽','张飞'];return three.includes(me)?three.filter(n=>n!==me):['关羽','张飞']};
const HULAO={
 '刘备':{cards:['bless','bless','rally','rally','warlord','paladin','judge','drummer'],lines:[['刘备','吕布勇冠三军，我们只有同心才能挡住他。'],['刘备','祈福和战吼让大家斗志高涨，天罚会把这股斗志化成雷霆。']]},
 '关羽':{cards:['whirl','whirl','shatter','shatter','berserk','berserk','sweep','sweep'],lines:[['关羽','吕布的甲再厚，也挡不住青龙刀。'],['关羽','先碎他的甲，再让刀上带着力气，一刀横扫过去。']]},
 '张飞':{cards:['dread','dread','apoc','berserk','berserk','warhound','warhound','sweep'],lines:[['张飞','三姓家奴！燕人张翼德在此！'],['张飞','吓破他的胆，他就还不了手。俺的弟兄越打越狂。']]}};
const storyOf=o=>o&&STORY[o.name]||null;
function deckGrid(a){const c={};a.forEach(x=>c[x]=(c[x]||0)+1);return `<div class="cards">${Object.entries(c).sort((x,y)=>CARDS[x[0]].cost-CARDS[y[0]].cost||CARDS[x[0]].n.localeCompare(CARDS[y[0]].n)).map(([k,n])=>cardHTML(k,{extra:`<span class="price">×${n}</span>`})).join('')}</div>`}
// Before every battle the player sees the ally's cards and their own deck as cards, not as a list of names.
// Declining a fight steps the hero back to the nearest tile outside every monster's control zone.
function retreatFromZone(){const h=S.hero;if(!guardOf(h.x,h.y))return;const seen=new Set([h.x+','+h.y]);const q=[[h.x,h.y]];
 while(q.length){const [x,y]=q.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;if(seen.has(k)||!passable(nx,ny))continue;seen.add(k);const o=objAt(nx,ny);if(o&&(o.type==='monster'||o.type==='castle'||o.type==='gate'))continue;
  if(!guardOf(nx,ny)){h.x=nx;h.y=ny;reveal();toast(ally('{you}，咱们先退出这片地界，从长计议。'));return}q.push([nx,ny])}}}
// The battle's ally offers their cards in their own voice and names the par once the estimate is in.
function allyOffer(st,o){const you=(critic(o.name)||{}).you||'将军';const e=EST[estKey(o)];
 return `这一仗我带了 ${st.cards.length} 张牌来助${you}，都洗进${you}的牌库，听凭调遣${st.en?`，每回合还给${you}添 ${st.en} 点粮草`:''}。仗打完，我再领他们回去。`+(parNow(o)!=null?`我们约好，${parNow(o)} 回合之内拿下此地。`:'')}
// Pre-battle briefing, in character: who is on each side, why we fight here, and how (the ally's stratagems and cards).
function battleBrief(o,st){const you=(critic(o.name)||{}).you||'将军';const sp=st.ally||(st.lines[0]&&st.lines[0][0]!=='你'?st.lines[0][0]:'斥候');
 const en=encOf(o);const ids=en?en.seq.filter(x=>typeof x==='string'&&x[0]!=='!'):armyOf(o);const foes=[...new Set(ids.map(x=>MON[x]&&MON[x].n).filter(Boolean))];
 const who=`${you}，对面是${foeName(o)}${foes.length?`，手下有${foes.join('、')}`:''}。`+(st.ally?`我带着 ${st.cards.length} 张牌来助阵，都洗进将军的牌库，听凭调遣。`:'');
 const rx=allyRx(st);let how='';
 if(rx.length){const sts=new Set(rx.flatMap(n=>{const r=REACT.find(x=>x[2]===n);return [r[0],r[1]]}));
  const key=[...new Set(st.cards.filter(c=>{const d=CARDS[c]||CARDS[String(c).replace(/\+$/,'')];return d&&(d.give||[]).some(x=>sts.has(x))}).map(c=>(CARDS[c]||CARDS[String(c).replace(/\+$/,'')]).n))].slice(0,4);
  how=`这一仗我有${rx.length>1?'两计':'一计'}：${rx.map(n=>'「'+n+'」').join('和')}。`+(key.length?`${key.join('、')}就是为此带来的。`:'')}
 else how=`先稳住阵线，等敌兵露出空档，就直取敌将。`;
 const par=parNow(o)!=null?`我们约好，${parNow(o)} 回合之内拿下此地。`:'';
 return {sp,who,how:how+par,rx}}
function preBattle(o){const st=storyOf(o);if(!st||G.sim){startBattle(o);return}
 modal=()=>{const b=battleBrief(o,st);const line=(t,x)=>`<p><span class="speaker nb">${esc(t)}：</span>${esc(x)}</p>`;
  return `<h3 class="brush" style="font-size:26px">${esc(o.name)} · ${esc(foeName(o))}</h3><div class="story" style="margin:10px 0">${line(b.sp,b.who)}${st.lines.map(([sp,tx])=>line(sp==='你'&&heroName()?heroName():sp,tx)).join('')}${line(b.sp,b.how)}</div>${b.rx.length?`<p class="small">${b.rx.map(rxLine).join('<br>')}</p>`:''}<div class="row"><button class="pri" data-a="beginFight" data-i="${o.id}">开战</button><button data-a="skipFight">先不打</button></div>${st.ally?`<h4 style="margin:10px 0 4px">盟友的牌（${st.cards.length} 张）</h4>${deckGrid(st.cards.map(c=>ALLY+c))}`:''}<h4 style="margin:10px 0 4px">你的牌组（${S.deck.length} 张）</h4>${deckGrid(S.deck)}<div class="row" style="margin-top:10px"><button class="pri" data-a="beginFight" data-i="${o.id}">开战</button><button data-a="skipFight">先不打</button></div>`};
 modal.dlg={t:o.name};render();
 if(!EST[estKey(o)]&&(!G.fast||G.parFast)){busy=true;estimate(o,16).then(()=>{busy=false;render()},()=>{busy=false})}}

function pileHTML(){const B=S.battle;if(!B)return '';const grp=a=>{const c={};a.forEach(x=>c[x]=(c[x]||0)+1);return Object.entries(c).sort((x,y)=>CARDS[x[0]].cost-CARDS[y[0]].cost||CARDS[x[0]].n.localeCompare(CARDS[y[0]].n)||isAlly(x[0])-isAlly(y[0]))};
 const al=B.allyCards||[];const sec=(t,a0,note)=>{const a=a0;const own=a.filter(c=>!isAlly(c)).length,ally=a.length-own;return `<h4 style="margin:10px 0 4px">${t}（${a.length} 张${ally?`：你的 ${own} 张，盟友 ${ally} 张`:''}）</h4>${note?`<p class="small mute">${note}</p>`:''}${a.length?`<div class="cards">${grp(a).map(([c,n])=>cardHTML(c,{extra:`<span class="price">×${n}</span>`})).join('')}</div>`:'<p class="small mute">空</p>'}`};const _old=(t,a,note)=>`<h4 style="margin:10px 0 4px">${t}（${a.length} 张）</h4>${note?`<p class="small mute">${note}</p>`:''}${a.length?`<div class="cards">${grp(a).map(([c,n])=>cardHTML(c,{extra:`<span class="price">×${n}</span>`})).join('')}</div>`:'<p class="small mute">空</p>'}`;
 return `<h3>牌库与弃牌堆</h3>${al.length?`<p class="small"><b>本场盟友卡</b>：${grp(al).map(([c,n])=>CARDS[c].n+(n>1?` ×${n}`:'')).join('、')}</p>`:''}${sec('牌库',B.draw,'按费用排列，不代表抽牌顺序。')}${sec('弃牌堆',B.disc)}${B.burnt&&B.burnt.length?sec('已献祭',B.burnt):''}<div class="row" style="margin-top:10px"><button data-a="closeModal">关闭</button></div>`}

/* ================= ENEMY SCRIPTS =================
 Every encounter is a hand-designed puzzle: the enemy plays one card a turn (a unit or a spell) in a fixed order,
 and the next play is always shown a turn ahead. `open` plays happen before your first turn; after the list runs out
 the enemy repeats from `loop` (no loop: it stops, and clearing the board wins). Commanders have more HP and armor,
 so plain attacks barely scratch them and status combos carry the damage. */
const ESP={
 bolt:{n:'阴风箭',ch:'🌑',d:'对你攻击最高的单位造成 5 点伤害',tg:'top'},
 volley:{n:'箭雨',ch:'🏹',d:'对你前排的每个单位造成 4 点伤害'},
 breakw:{n:'破阵',ch:'💥',d:'你所有单位身上的护盾和格挡全部清零'},
 howl:{n:'战嚎',ch:'📯',d:'所有敌方单位获得 2 层力量'},
 ward:{n:'护体',ch:'🛡️',d:'敌方首领获得 8 层护盾'},
 dispel:{n:'驱散',ch:'✨',d:'敌方首领清除身上所有减益'},
 hex:{n:'衰弱咒',ch:'🥀',d:'你攻击最高的单位获得 3 层虚弱',tg:'top'},
 chill:{n:'寒风',ch:'🌬️',d:'你生命最高的单位获得 3 层冰冻（冻僵）',tg:'tough'},
 smite:{n:'重击',ch:'🔨',d:'你的英雄受到 6 点伤害'},
 brk:{get n(){return (CH().boss||{brk:{}}).brk.n||'解围'},get ch(){return (CH().boss||{brk:{}}).brk.ic||'💥'},get d(){const b=(CH().boss||{}).brk||{};return `你的每个单位受到 ${b.dmg} 点伤害，身上的增益减半`}},
 horde:{n:'裹挟乱民',ch:'👥',d:'敌方空着的前排全部站上被裹挟的乱民（攻击 2，生命 3），不占单位上限'},
};
// The enemy commander's name for a map object (boss or named general), used wherever the player is told who blocks the way.
const foeName=o=>o?(o.boss?(CHAPTERS[S.ch].boss||{}).n:CMD_NAMES[o.name])||o.name:'';
const CMD_NAMES={'大兴山':'黄巾先锋程远志','涿县外营':'黄巾渠帅邓茂','青州城下':'黄巾渠帅管亥','颍川古冢':'黄巾渠帅波才','长社关':'黄巾渠帅彭脱','宛城斥候':'黄巾渠帅赵弘','卧牛山':'黄巾头目裴元绍','下曲阳':'地公将军张宝','曲阳桥头':'黄巾渠帅韩忠','汝南营':'黄巾渠帅何仪','西华寨':'黄巾渠帅黄邵','地公坛':'人公将军张梁','黑山':'黑山贼帅张燕','西园':'上军校尉蹇硕','北邙山陵':'中常侍赵忠','孟津渡':'中常侍段珪','永乐宫':'中常侍郭胜','上林苑':'中常侍夏恽','白马寺':'中常侍毕岚','平乐观':'中常侍栗嵩','北宫':'中常侍高望','黄门北寺':'中常侍韩悝','小平津':'中常侍孙璋','酸枣':'西凉校尉胡轸','陈留':'西凉将李傕','汜水关':'西凉骁将华雄','荥阳':'中郎将徐荣','洛阳宗庙':'谋士李儒','洛阳火海':'西凉将郭汜','渑池':'西凉将张济','华阴':'西凉将樊稠','长安城门':'中郎将牛辅','飞熊军大营':'飞熊军统领董旻','成皋':'西凉都督胡轸'};
const ENC={
 '大兴山':{cmd:40,armor:0,open:1,seq:['ytdao','troll','lich','!ward','dragon','!howl','ogre'],loop:2},
 '涿县外营':{cmd:24,armor:0,seq:['goblin','goblin','goblin','wolf','goblin','goblin']},
 '青州城下':{cmd:24,armor:0,seq:['goblin','wolf','goblin','goblin','wolf','goblin','wolf'],loop:2},
 '颍川古冢':{cmd:28,armor:0,seq:['skel','skel','!bolt','skel','!breakw','goblin','!ward'],loop:2},
 '长社关':{cmd:32,armor:0,seq:['orc','golem','goblin','!volley','goblin','!breakw','darch'],loop:2},
 '宛城斥候':{cmd:36,armor:0,seq:['orc','darch','wolf','!hex','orc','!breakw','wolf'],loop:2},
 '卧牛山':{cmd:44,armor:0,open:3,seq:['zhoucang','harpy','darch','!ward','harpy','!breakw','goblin','!hex','darch'],loop:3},
 '下曲阳':{cmd:44,armor:0,seq:['skel','skel','skel','darch','!breakw','!dispel','skel'],loop:2},
 '曲阳桥头':{cmd:55,armor:0,seq:['troll','wolf','darch','!ward','troll','!volley','wolf','darch','!horde'],loop:2},
 '汝南营':{cmd:75,armor:3,seq:['orc','orc','darch','!howl','orc','!breakw','!smite','!horde'],loop:2},
 '西华寨':{cmd:48,armor:1,seq:['orc','darch','orc','!volley','ogre','!breakw','orc'],loop:2},
 '地公坛':{cmd:75,armor:3,seq:['lich','skel','skel','!chill','!bolt','!breakw','skel','!horde'],loop:2},
 '黑山':{cmd:62,armor:3,open:2,seq:['harpy','dragon','!smite','harpy','!dispel','!volley','harpy','!horde'],loop:2},
 // Chapter 2 and 3: the first main-quest fight of each chapter opens with lighter units; its heavy unit comes later.
 '孟津渡':{cmd:26,armor:0,seq:['nomad','xiyuan','nomad','!ward','xiyuan','nomad','!breakw','colossus'],loop:2},
 '汜水关':{cmd:32,armor:0,seq:['imp','hound','imp','!volley','imp','hound','!breakw','gatekeeper'],loop:2},
 '飞熊军大营':{cmd:44,armor:0,seq:['hound','imp','firelem','!volley','imp','pitlord'],loop:2},
 '洛阳宗庙':{cmd:40,armor:0,seq:['imp','hound','firelem','!ward','imp','firelem'],loop:2},
 '陈留':{cmd:40,armor:0,seq:['imp','hound','imp','!volley','hound'],loop:2},
 '北宫':{cmd:34,armor:0,seq:['mummy','lich','!ward','mummy'],loop:2},
 '广宗城':{cmd:165,armor:1,open:3,seq:['ytdao','golem','darch','troll','goblin','harpy','ogre','!howl','ytdao','!horde'],loop:3},
};
const encOf=o=>o&&ENC[o.name]||null;
const isSpellItem=x=>x&&x.esp;
function seqItem(x){return typeof x==='string'&&x[0]==='!'?{esp:x.slice(1),n:ESP[x.slice(1)].n,ch:ESP[x.slice(1)].ch}:mkUnit(x,1)}
function espTarget(B,k){const us=B.p.filter(u=>u&&u.hp>0);if(!us.length)return null;const t=ESP[k].tg;
 if(t==='top')return us.slice().sort((a,b)=>effAtk(b)-effAtk(a)||B.p.indexOf(a)-B.p.indexOf(b))[0];
 if(t==='tough')return us.slice().sort((a,b)=>b.hp-a.hp||B.p.indexOf(a)-B.p.indexOf(b))[0];return null}
// A visible banner over the battlefield whenever the enemy commander casts, so its spells are not just a log line.
function castBanner(B,ic,n){B.castFx={ic,n,at:Date.now()}}
function castFxHTML(B){const f=B.castFx;if(!f)return '';const el=Date.now()-f.at;if(el>1800&&!(HOLD()&&f.at>=SPSTART-300))return '';return `<div class="castfx${HOLD()&&f.at>=SPSTART-300?' hold':''}" style="animation-delay:-${el}ms"><span class="ic">${f.ic}</span>${esc(f.n)}</div>`}
// Skipping an action because of numbness ends the numbness and uses up 3 frozen stacks.
function thaw(u){if(u.isCmd&&S.battle)S.battle._thawT=S.battle.turn;delete u.st.numb;u.st.frozen=Math.max(0,(u.st.frozen||0)-3);if(!u.st.frozen)delete u.st.frozen}
function castESP(B,it){const k=it.esp,cmd=B.cmd;sfx('spell');if(!stN(cmd,'fear')&&!stN(cmd,'numb'))castBanner(B,ESP[k].ch,`${cmd.n}施放「${ESP[k].n}」`);
 if(stN(cmd,'fear')){log(`${cmd.n}陷入恐惧，没能施放「${ESP[k].n}」。`);return}
 if(stN(cmd,'numb')){log(`${cmd.n}冻僵了，没能施放「${ESP[k].n}」。`);return}
 const t=it.tgt&&it.tgt.hp>0&&B.p.includes(it.tgt)?it.tgt:espTarget(B,k);
 if(k==='bolt'){if(t){const d=hurt(t,5,{kind:'power'});log(`敌方施放阴风箭，${t.n} 受到 ${d} 点伤害${hdNote(d)}。`)}}
 else if(k==='volley'){[...new Set(B.p.slice(0,5).filter(Boolean))].forEach(u=>hurt(u,4,{kind:'power'}));log('敌方施放箭雨，你前排的每个单位受到 4 点伤害。')}
 else if(k==='brk'){const b=CH().boss.brk;say(b.n);let n=0;[...new Set(B.p.filter(u=>u&&u.hp>0))].forEach(u=>{hurt(u,b.dmg,{kind:'power'});n++;for(const q of ['shield','guard','str','insp','regen','holy','rage','splash']){if(u.st[q]){u.st[q]=Math.floor(u.st[q]/2);if(!u.st[q])delete u.st[q]}}});log(`${cmd.n}施放「${b.n}」：${n?`你的 ${n} 个单位各受到 ${b.dmg} 点伤害，增益全部减半。`:'你场上没有单位，没有受到伤害。'}`);sfx('huge');B.shakeAt=Date.now()}
 else if(k==='breakw'){let n=0;B.p.forEach(u=>{if(u&&(u.st.shield||u.st.guard)){delete u.st.shield;delete u.st.guard;n++}});log(`敌方施放破阵，你 ${n} 个单位的护盾和格挡被打碎了。`)}
 else if(k==='howl'){B.e.forEach(u=>u&&addSt(u,'str',2));log('敌方施放战嚎，所有敌方单位获得 2 层力量。')}
 else if(k==='ward'){addSt(cmd,'shield',8);log(`${cmd.n}施放护体，获得 8 层护盾。`)}
 else if(k==='dispel'){const gone=DEBUFFS.filter(d=>cmd.st[d]);gone.forEach(d=>delete cmd.st[d]);log(`${cmd.n}施放驱散${gone.length?`，清除了${gone.map(d=>ST[d].n).join('、')}`:'，但身上没有减益'}。`)}
 else if(k==='hex'){if(t){addSt(t,'weak',3);log(`敌方施放衰弱咒，${t.n} 获得 3 层虚弱。`)}}
 else if(k==='chill'){if(t){addSt(t,'frozen',3);log(`敌方施放寒风，${t.n} 被冻僵。`)}}
 else if(k==='horde'){let c=0;for(let i=0;i<5;i++){if(canPlace(B.e,i,false)){const u=mkUnit('rabble',1);B.e[i]=u;eSpawn(B,u);c++}}log(c?`裹挟乱民：${c} 群被裹挟的乱民涌上敌方前排。`:'裹挟乱民：敌方前排已经站满，乱民挤不上来。')}
 else if(k==='smite'){const hd=hitHero(B,6);log(`敌方施放重击，你的英雄受到 ${hd} 点伤害${hsunNote(B)}。`)}
 cleanup(true)}
function startBattle(o){
 if(!G.sim){PRE={txt:JSON.stringify({...S,battle:null}),oid:o.id};}const est0=!G.sim&&EST[estKey(o)];
 plan=null;const army=armyOf(o);const hp=cmdHp(o);const bd=o.boss?CH().boss:null;
 const B={obj:o.id,name:o.name,boss:!!o.boss,cmd:{n:bd?bd.n:(CMD_NAMES[o.name]||'敌方首领'),hp,max:hp,armor:bd?bd.armor:0,immune:bd?bd.immune:(o.immune||[]),st:{},isCmd:true,fx:0},reserve:(encOf(o)?encOf(o).seq.map(seqItem):bd&&bd.seq?bd.seq.map(seqItem):army.map(u=>mkUnit(u,1))),
  e:Array(10).fill(null),p:Array(10).fill(null),draw:((st0=>{const ac=((st0||{}).cards||[]).map(c=>ALLY+c);return st0&&st0.top?[...shuffle([...S.deck]),...shuffle(ac)]:shuffle([...S.deck,...ac])})(storyOf(o))),allyCards:[...((storyOf(o)||{}).cards||[])],allyRx:(()=>{const r=allyRx(storyOf(o));if(!G.sim)r.forEach(n=>see('rx',n));return r})(),allyEn:0,allyCheap:((storyOf(o)||{}).cheap||0),hand:[],disc:[],en:0,turn:0,log:[],selCard:null,over:null,raised:false,
  tactic:null,tacOpts:((mo)=>{const o=[],seen=new Set();const want=[...deckPays()];const arx=allyRx(storyOf(mo));const own=(S.hero.rx||[]).map(rxNew);const hasRx=t=>TACTICS[t].fam.some(n=>S.parFull||own.includes(n)||arx.includes(n));const tacOK=t=>(sacTokens()||!['t_pyre'].includes(t))&&hasRx(t);const fit=shuffle(Object.keys(TACTICS).filter(t=>tacOK(t)&&TACTICS[t].fav.some(f=>want.includes(f)||(f==='debuff'&&want.some(w=>DEBUFFS.includes(w)))||(want.includes('debuff')&&DEBUFFS.includes(f)))));if(fit.length){o.push(fit[0]);seen.add(TACTICS[fit[0]].fav[0])}for(const t of shuffle(Object.keys(TACTICS))){if(o.includes(t)||!tacOK(t))continue;const f=TACTICS[t].fav[0];if(seen.has(f))continue;seen.add(f);o.push(t);if(o.length===3)break}return o})(o),fat:0,played:0,spells:0,units:0,burns:0,burnt:[],sig:{unit:0,spell:0},fireTurn:false};
 B.etac=o.etac||null;{const en=encOf(o);if(en){B.cmd.armor=Math.max(B.cmd.armor,en.armor||0);if(en.loop!=null)B.loopSeq=en.seq.slice(en.loop)}else if(bd&&bd.seq)B.loopSeq=bd.seq.slice(bd.loop);else if(!o.boss){B.cmd.armor+=1;B.loopSeq=army.slice()}}if(B.etac==='fortify')B.cmd.armor+=2;if(B.etac==='reinforce'&&!encOf(o)){for(let k=0;k<3;k++)B.reserve.push(mkUnit(army[k%army.length],1))}
 if(!B.tacOpts.length)B.tactic='none';B.hpStart=S.hero.hp;{const sa=storyOf(o);if(sa&&sa.ally)S.lastAlly=sa.ally}if(parNow(o)!=null)B.par=parNow(o);S.battle=B;S.screen='battle';sel=null;
 sfx(o.boss?'boss':'battle');

 deploy(B,(encOf(o)||{}).open||(B.boss||o.elite?3:encOf(o)?1:2),true);
 if(hasR('hammer')){addSt(B.cmd,'sunder',2);log('碎甲锤：敌方首领获得 2 层破甲。')}
 B.elite=!!o.elite;B.pool=army.filter(u=>!['golem','colossus','gatekeeper'].includes(u));
 if(o.boss)log(`${bd.n}：${bd.desc}`);
 startTurn();
 if(B.par==null&&!G.sim&&(!G.fast||G.parFast)){busy=true;setTimeout(async()=>{const v=await computePar(o);if(S.battle===B&&B.par==null&&v!=null)B.par=v;busy=false;render()},60)}
}
G.startBattleAt=(x,y)=>{const o=objAt(x,y);if(o)startBattle(o)};
// Combos are announced with a banner and a sound so players learn them: status reactions (by REACT name)
// and surface chains (fire sea, conduction, freezing, steam, detonations).
const COMBO_PAT=[[/化作火海/,'火海'],[/电流沿着|电流从敌方后排导入/,'导电'],[/冻成冰面/,'冰封'],[/蒸汽爆裂/,'蒸汽爆裂'],[/惊魂！/,'惊魂'],[/引爆/,'引爆']];
function comboOf(t){const out=[];REACT.forEach(r=>{if(t.includes(r[2]+'：')||t.includes('+ '+r[2])||t.includes('（'+r[2]+'）')||t.includes('（'+r[2]+'，'))out.push(r[2])});COMBO_PAT.forEach(([re,n])=>{if(re.test(t))out.push(n)});return out}
// Several combos in one action are announced together, with a count like mahjong fan (双连, 三连 ...).
const LIAN=['','','双连','三连','四连','五连','六连'];
let comboSpoken=0,comboTimer=null,comboHold=false;
function comboTitle(n){return (n.length>=2?(LIAN[n.length]||n.length+'连')+' · ':'')+n.join(' · ')}
function comboHit(names,dmg){const B=S.battle;names=names.filter(Boolean);if(!B||G.sim||!names.length)return;const now=Date.now();if(!B.combo||now-B.combo.at>1500){B.combo={n:[],at:now,max:0};comboSpoken=0}if(dmg)B.combo.max=Math.max(B.combo.max||0,dmg);names.forEach(n=>{if(!B.combo.n.includes(n))B.combo.n.push(n)});B.combo.at=now;if(!B.comboSfx||now-B.comboSfx>250){B.comboSfx=now;sfx('combo')}
 clearTimeout(comboTimer);if(canSay()&&!comboHold){comboHold=true;spBegin()}comboTimer=setTimeout(()=>{const rel=()=>{if(comboHold){comboHold=false;spEnd()}};const c=S.battle&&S.battle.combo;if(!c)return rel();const fresh=c.n.slice(comboSpoken);if(!fresh.length)return rel();comboSpoken=c.n.length;say((c.n.length>=2&&comboSpoken===c.n.length&&fresh.length===c.n.length?(LIAN[c.n.length]||'')+'，':'')+fresh.join('，'),true);rel()},150)}
function log(t){t=heroize(t);{const B=S&&S.battle;const sc=B&&B.sc;if(sc&&sc.maxWait&&(t.includes(`${sc.maxWait} 点伤害`)||t.includes(`${sc.maxWait} 点天罚`))){sc.maxLine=t;sc.maxWait=0}}if(S.battle&&!/^——/.test(t)){const cs=comboOf(t);if(cs.length){const sc=scOf(S.battle);sc.combos+=cs.length;if(!/^[^：]{2,4}：/.test(t)||!Object.values(TACTICS).some(x=>t.startsWith(x.n+'：')))cs.forEach(tacCombo)}comboHit(cs)}S.battle.log.unshift(t);if(S.battle.log.length>160)S.battle.log.pop()}
// ---- rows: index = row*5 + lane, row 0 = front, 1 = back; wide units sit in front lane l and cover l+1 ----
const LN=i=>i%5,RW=i=>i<5?0:1;
function occ(row,l,r){if(l<0||l>4)return null;const u=row[r*5+l];if(u)return u;if(l>0&&row[r*5+l-1]&&row[r*5+l-1].wide)return row[r*5+l-1];return null}
function slotFree(row,i){return !row[i]&&!(i%5>0&&row[i-1]&&row[i-1].wide)}
function canPlace(row,i,wide){if(!wide)return slotFree(row,i);return i%5<4&&slotFree(row,i)&&slotFree(row,i+1)}
function lanesOf(u,i){return u.wide&&!(u.mon&&(MON[u.id]||{}).oneLane)?[LN(i),LN(i)+1]:[LN(i)]}
function idxOf(row,u){return row.indexOf(u)}
// Strong enemy melee units (cost 4+) enter in the back row and need a turn to step up, which gives the player an extra turn to prepare an answer.
const bigMelee=u=>u&&u.mon&&!u.wide&&!u.ranged&&!u.flying&&!u.charge&&!(MON[u.id]||{}).front&&(MON[u.id]||{}).cost>=5;
function autoSlot(row,u,prefLanes){const want=u.wide||(!u.ranged&&!bigMelee(u))?0:1;const order=(prefLanes||[2,1,3,0,4]); // enemies favour the middle lanes
 for(const r of [want,1-want]){for(const l of order){const i=r*5+l;if(canPlace(row,i,u.wide))return i}}return -1}
// Stepping up from the back row uses that unit's turn. A unit that only just arrived does not step up yet: first it waits, next turn it steps up, the turn after it attacks.
function advance(row,side){for(let l=0;l<5;l++){if(occ(row,l,0))continue;const u=row[5+l];if(u&&u.wide&&(l>3||occ(row,l+1,0)))continue;if(u&&!u.ranged&&!u.flying&&u.hp>0&&!(side==='e'&&u.sick)){row[l]=u;row[5+l]=null;u.acted=1;log(`${side==='e'?'敌方 ':''}${u.n} 从后排顶到第 ${l+1} 战线前排。`)}}}
const ECAP=4; // the enemy never fields more than four units, so each one stays a problem you can read
const ESPC={brk:7,breakw:4,horde:5,bolt:4,volley:4,howl:4,ward:4,dispel:3,hex:3,chill:3,smite:4};
// The enemy grows inside a battle by the same rules as you: income 3 plus what its units on the battlefield produce, at most 10. Its commander saves up: unspent energy carries over in full (at most 10), so it can reach the expensive card it has shown.
function itemCost(u){return isSpellItem(u)?ESPC[u.esp]||3:(MON[u.id]||{}).cost||3}
function eMana(arr){let t=0;arr.forEach((u,i)=>{if(u&&u.hp>0&&arr.indexOf(u)===i)t+=(MON[u.id]||{}).mana||0});return t}
// After the opening grace the enemy pushes harder: extra income from its turn 3 on.
const LATE_EN=(typeof G!=='undefined'&&G.lateEn!=null)?G.lateEn:1;
// Slower enemy rhythm: the enemy's base income is below yours, so the board fills more slowly and you can plan over turns.
const E_BASE=4;
function eIncome(B,arr){return Math.min(EN_CAP,(G.eBase??E_BASE)+eMana(arr||B.e)+(B.etac==='reinforce'?2:0)+((B.turn||0)>=2?(G.lateEn??LATE_EN):0))}
// Opening grace: strong units (cost 3+) among the opening units arrive free at the end of enemy turn 1
// instead of at the start; their places are taken by the nearest weak units from the deck, so the field
// is never empty and the player can lay down energy units first. Normal deploys follow the deck order.
const GRACE_COST=3,GRACE_TURNS=1;
function openingDeploy(B,n,order){B.deferred=[];const open=[];while(open.length<n&&B.reserve.length&&!isSpellItem(B.reserve[0]))open.push(B.reserve.shift());
 const place=u=>{if(B.e.filter(x=>x&&!x.fodder).length>=ECAP)return false;const i=autoSlot(B.e,u,order);if(i<0)return false;B.e[i]=u;eSpawn(B,u);log(`敌方 ${u.n} 进入第 ${LN(i)+1}${u.wide?'、'+(LN(i)+2):''} 战线${RW(i)?'后排':'前排'}。`);return true};
 open.forEach(u=>{if(itemCost(u)>GRACE_COST)B.deferred.push(u);else if(!place(u))B.reserve.unshift(u)});
 for(let k=0;k<B.deferred.length;k++){const j=B.reserve.findIndex(u=>!isSpellItem(u)&&itemCost(u)<=GRACE_COST);if(j<0)break;const u=B.reserve[j];if(place(u))B.reserve.splice(j,1);else break}
 if(B.deferred.length)log(`敌方 ${B.deferred.map(u=>u.n).join('、')} 将在敌方第 1 回合结束时赶到战场。`)}
function deferredDeploy(B,order){if(!B.deferred||!B.deferred.length)return;const left=[];B.deferred.forEach(u=>{if(B.e.filter(x=>x&&!x.fodder).length>=ECAP){left.push(u);return}const i=autoSlot(B.e,u,order);if(i<0){left.push(u);return}B.e[i]=u;eSpawn(B,u);log(`敌方 ${u.n} 赶到战场，进入第 ${LN(i)+1}${u.wide?'、'+(LN(i)+2):''} 战线${RW(i)?'后排':'前排'}。`)});B.deferred=null;if(left.length)B.reserve.unshift(...left)}
function deploy(B,n,opening){
 if(!opening){B.een=eIncome(B)+(B.ecarry||0);B.ecarry=0;n=99}
 const order=[0,1,2,3,4].map(l=>{const u=occ(B.p,l,0)||occ(B.p,l,1);return [l,u?u.atk+u.hp:-1,l]}).sort((a,b)=>b[1]-a[1]||Math.abs(a[2]-2)-Math.abs(b[2]-2)||a[2]-b[2]).map(a=>a[0]);
 if(opening){openingDeploy(B,n,order);if(!B.reserve.length&&B.loopSeq)B.reserve=B.loopSeq.map(seqItem);B.nextPlan=planDeploy(B);return}
 if(B.turn>=GRACE_TURNS)deferredDeploy(B,order);
 const plan=B.nextPlan||{};let c=0;
 while(c<n){if(!B.reserve.length&&B.loopSeq)B.reserve=B.loopSeq.map(seqItem);if(!B.reserve.length)break;const u=B.reserve[0];
  if(!opening&&itemCost(u)>B.een)break;
  if(isSpellItem(u)){if(opening)break;B.een-=itemCost(u);B.reserve.shift();const pl=Object.values(plan).find(x=>x&&x.it===u);castESP(B,{...u,tgt:pl&&pl.tgt});c++;continue}
  if(B.e.filter(u=>u&&!u.fodder).length>=ECAP)break;let i=-1;for(const k in plan){if(plan[k]===u&&canPlace(B.e,+k,u.wide)){i=+k;break}}if(i<0)i=autoSlot(B.e,u,order);if(i<0)break;
  B.reserve.shift();if(!opening)B.een-=itemCost(u);B.e[i]=u;eSpawn(B,u);c++;log(`敌方 ${u.n} 进入第 ${LN(i)+1}${u.wide?'、'+(LN(i)+2):''} 战线${RW(i)?'后排':'前排'}。`)}
 if(!B.reserve.length&&B.loopSeq)B.reserve=B.loopSeq.map(seqItem);
 if(!opening){B.ecarry=Math.min(EN_CAP,B.een||0);B.een=0}
 B.nextPlan=planDeploy(B);
}
function drawCards(n){const B=S.battle;for(let k=0;k<n;k++){if(!B.draw.length){if(!B.disc.length)return;B.draw=shuffle(B.disc);B.disc=[];B.fat++;B.hsun=(B.hsun||0)+2;log(`牌库耗尽，重新洗牌。英雄获得 2 层破甲（现在 ${B.hsun} 层）：敌人每次对英雄造成的伤害 +${B.hsun}。`)}if(B.hand.length>=10){B.disc.push(B.draw.pop());continue}B.hand.push(B.draw.pop())}}
// Damage over time shows a number popping off the unit, like any other hit.
function dotPop(e,k,d){if(G.sim||!d)return;(e.pops=e.pops||[]).push({t:`${SYMG[k]||''}−${d}`,k,at:Date.now()})}
function dotTick(e){if(!e||e.hp<=0)return;const b=stN(e,'burn'),p=stN(e,'poison'),r=stN(e,'regen');
 if(b){const d=hurt(e,b,{kind:'dot'});dotPop(e,'burn',d);const keep=(e.mon&&hasR('ember'))||((e.mon||e.isCmd)&&auraOn('aura burn lock'));const pf=p&&(e.mon||e.isCmd)&&auraOn('aura poisonfire');if(!pf&&!keep){e.st.burn--;if(!e.st.burn)delete e.st.burn}log(`${e.n} 燃烧，受到 ${d} 点伤害${hdNote(d)}${pf?'（毒焰：蛊师让中毒者的燃烧不会减弱）':''}。`)}
 if(p){const d=hurt(e,p,{kind:'dot'});dotPop(e,'poison',d);log(`${e.n} 中毒，受到 ${d} 点伤害${hdNote(d)}。`)}
 if(b&&p&&e.hp>0&&rxOn('毒火之计')){const x=3*Math.min(b,p);const d=hurt(e,x,{kind:'dot'});dotPop(e,'burn',d);log(`毒火之计：燃烧和中毒在 ${e.n} 身上交织，额外受到 ${d} 点伤害${hdNote(d)}（较少一方的层数 ×3）。`)}
 if(r&&e.hp>0&&!e.isCmd&&S.battle.etac==='regen'&&e.mon&&stN(e,'burn')){log(`${e.n} 正在燃烧，无法再生（再生的弱点）。`)}else if(r&&e.hp>0&&!e.isCmd){const v=healU(e,r);if(v)log(`${e.n} 再生，回复 ${v} 点生命。`);const o=r-v;if(o>0&&stN(e,'shield')&&rxOn('生机之计')){e.st.shield+=o;log(`生机之计：${e.n} 带着护盾，溢出的 ${o} 点再生化为护盾（现在 ${e.st.shield} 层）。`)}}}
function tickTurns(list){list.forEach(e=>{if(!e||!e.st)return;for(const k in e.st){if(ST[k].mode==='turns'){e.st[k]--;if(e.st[k]<=0){delete e.st[k];if(k==='insp'&&!e.mon&&!e.isCmd&&hasR('banner'))e.st.str=(e.st.str||0)+1}}}})}

/* ================= SURFACES =================
 Each battlefield cell can hold a surface. Cells are (side,i): side 'e'|'p', i 0-4 front row, 5-9 back row, lane i%5.
 Neighbours: same row lane±1, same lane other row, and the two front rows facing each other in the same lane.
 A few general laws: an element hitting a cell transforms its surface; the change runs through the whole
 connected patch of that surface; units standing on a surface are affected at the start of their side's turn. */
const SURF={
 water:{n:'水',ch:'💧',d:'站在水里的单位身上的燃烧会被浇灭（同一格烧着火海时除外）。电会沿相连的水传遍整片，冰会把整片水冻成冰面。'},
 oil:{n:'油',ch:'🛢️',d:'浮在地面上，可以和水、冰面、毒沼共存。可燃：火会点燃相连的整片油和毒沼，化作火海；水上的油烧完后水还在。'},
 swamp:{n:'毒沼',ch:'🫧',d:'站在上面的单位回合开始获得 1 层中毒。可燃。'},
 ice:{n:'冰面',ch:'🧊',d:'站在冰面上的单位（飞行单位除外）每次攻击都会脚下打滑，自己获得 1 层冰冻。火会把冰面融成水。'},
 fire:{n:'火海',ch:'🌋',d:'站在上面的单位回合开始获得 1 层燃烧；近战攻击站在火海里的单位时，攻击者自己也会获得 1 层燃烧。持续 2 轮；冰会浇灭它（原来没有地面的格子变成水）。'}};
const ELEM={fire:'火',ice:'冰',elec:'电'};
// Surfaces live on three independent layers per cell: ground (water / ice / swamp, one at a time),
// oil (floats on any ground) and fire (burning, with a timer). Layers in different groups coexist.
const SF_GROUP={water:'ground',ice:'ground',swamp:'ground',oil:'oil',fire:'fire'};
const SF_TOP=['fire','oil','ice','swamp','water'];
function sfInit(){const B=S.battle;if(!B.sf)B.sf={e:Array(10).fill(null),p:Array(10).fill(null)};return B.sf}
function sfCell(side,i){const B=S.battle;if(!B||!B.sf)return [];let c=B.sf[side][i];if(!c)return [];if(!Array.isArray(c)){c=[c];B.sf[side][i]=c}return c}
const sfHas=(side,i,k)=>sfCell(side,i).find(f=>f.k===k)||null;
const sfAny=(side,i)=>sfCell(side,i).length>0;
const sfAt=(side,i)=>{const c=sfCell(side,i);for(const k of SF_TOP){const f=c.find(x=>x.k===k);if(f)return f}return null};
function sfDel(side,i,k){const c=sfCell(side,i).filter(f=>f.k!==k);sfInit()[side][i]=c.length?c:null}
function sfPut(side,i,k,t){const g=SF_GROUP[k];const c=sfCell(side,i).filter(f=>SF_GROUP[f.k]!==g);c.push({k,t:t||0});sfInit()[side][i]=c}
function sfSet(side,i,k,t){sfInit()[side][i]=k?[{k,t:t||0}]:null}
function cellNb(side,i){const out=[],l=i%5,r=i>=5;if(l>0)out.push([side,i-1]);if(l<4)out.push([side,i+1]);out.push([side,r?i-5:i+5]);if(!r)out.push([side==='e'?'p':'e',i]);return out}
function sfRegion(side,i,kinds){const seen=new Set(),out=[],st=[[side,i]];while(st.length){const [sd,ix]=st.pop();const key=sd+ix;if(seen.has(key))continue;seen.add(key);if(!sfCell(sd,ix).some(f=>kinds.includes(f.k)))continue;out.push([sd,ix]);cellNb(sd,ix).forEach(c=>st.push(c))}return out}
function cellUnit(side,i){const row=side==='e'?S.battle.e:S.battle.p;const u=row[i];if(u)return u;if(i%5>0&&row[i-1]&&row[i-1].wide)return row[i-1];return null}
function cellOf(u){const B=S.battle;for(const side of ['e','p']){const row=side==='e'?B.e:B.p;const i=row.indexOf(u);if(i>=0)return [side,i]}return null}
function regionUnits(reg){const us=[];reg.forEach(([sd,ix])=>{const u=cellUnit(sd,ix);if(u&&u.hp>0&&!us.includes(u))us.push(u)});return us}
const sideName=sd=>sd==='e'?'敌方':'我方';
function lay(side,i,k,why,quiet){if(sfHas(side,i,k))return;let note='';
 if(k==='fire'&&(sfHas(side,i,'oil')||sfHas(side,i,'swamp'))){applyElem(side,i,'fire',why||'火海');return}
 // Fire and oil that touch (same or neighbouring cell) always burn together, whichever came first.
 const nbHas=kk=>cellNb(side,i).filter(([sd,ix])=>kk.some(x=>sfHas(sd,ix,x)));
 if(k==='fire'){if(sfHas(side,i,'ice')){sfPut(side,i,'water');note='，冰面化成了水'}sfDel(side,i,'oil');sfPut(side,i,'fire',2);
  const oil=nbHas(['oil','swamp']);if(oil.length){if(!quiet)log(`${why?why+'：':''}${sideName(side)}第 ${LN(i)+1} 战线${RW(i)?'后排':'前排'}铺上了${SURF[k].n}${note}。`);oil.forEach(([sd,ix])=>{if(sfHas(sd,ix,'oil')||sfHas(sd,ix,'swamp'))applyElem(sd,ix,'fire','火势蔓延')});return}}
 else if(k==='oil'){sfPut(side,i,'oil');if(sfHas(side,i,'fire')||nbHas(['fire']).length){if(!quiet)log(`${why?why+'：':''}${sideName(side)}第 ${LN(i)+1} 战线${RW(i)?'后排':'前排'}铺上了${SURF[k].n}。`);applyElem(side,i,'fire','火上浇油');return}}
 else if(k==='water'||k==='ice'){if(sfHas(side,i,'fire')){sfDel(side,i,'fire');note='，火海被浇灭'}sfPut(side,i,k)}
 else sfPut(side,i,k);
 if(!quiet)log(`${why?why+'：':''}${sideName(side)}第 ${LN(i)+1} 战线${RW(i)?'后排':'前排'}铺上了${SURF[k].n}${note}。`)}
function applyElem(side,i,el,src){if(!sfAny(side,i))return;const B=S.battle;
 if(el==='fire'){
  if(sfHas(side,i,'ice')){const reg=sfRegion(side,i,['ice']);reg.forEach(([sd,ix])=>sfPut(sd,ix,'water'));log(`${src}融化了 ${reg.length} 格冰面，变成水。`)}
  if(sfHas(side,i,'oil')||sfHas(side,i,'swamp')){const reg=sfRegion(side,i,['oil','swamp']);reg.forEach(([sd,ix])=>{sfDel(sd,ix,'oil');if(sfHas(sd,ix,'swamp'))sfDel(sd,ix,'swamp');sfPut(sd,ix,'fire',2)});const us=regionUnits(reg);us.forEach(u=>addSt(u,'burn',2));log(`${src}点燃了相连的 ${reg.length} 格油和毒沼，化作火海，${us.length} 个单位着火。`);const back=reg.filter(([sd,ix])=>sd==='e'&&ix>=5).length;if(back){addSt(B.cmd,'burn',back);log(`火海烧到敌方后排，${B.cmd.n}获得 ${back} 层燃烧。`)}}
  return}
 if(el==='ice'){
  if(sfHas(side,i,'fire')){const reg=sfRegion(side,i,['fire']);reg.forEach(([sd,ix])=>{sfDel(sd,ix,'fire');if(!sfHas(sd,ix,'ice')&&!sfHas(sd,ix,'swamp'))sfPut(sd,ix,'water')});log(`${src}浇灭了 ${reg.length} 格火海。`);return}
  if(sfHas(side,i,'water')){const reg=sfRegion(side,i,['water']);reg.forEach(([sd,ix])=>sfPut(sd,ix,'ice'));const us=regionUnits(reg);us.forEach(u=>addSt(u,'frozen',1));log(`${src}让相连的 ${reg.length} 格水冻成冰面，${us.length} 个单位被冻住。`)}
  return}
 if(el==='elec'&&sfHas(side,i,'water')){if(B._zap&&B._zap.has(side+i))return;const reg=sfRegion(side,i,['water']);B._zap=B._zap||new Set();reg.forEach(([sd,ix])=>B._zap.add(sd+ix));const us=regionUnits(reg);let tot=0;us.forEach(u=>{if(u.ab==='roc')return;tot+=hurt(u,3,{kind:'spell'})});log(`${src}的电流沿着相连的 ${reg.length} 格水传开，${us.length} 个单位共受到 ${tot} 点伤害。`);const back=reg.filter(([sd,ix])=>sd==='e'&&ix>=5).length;if(back){const d=hurt(B.cmd,reg.length,{kind:'spell',pierce:true});log(`电流从敌方后排导入${B.cmd.n}：${reg.length} 格水，造成 ${d} 点伤害${hdNote(d)}。`)}return}}
function surfHit(a,t,side,cell){if(!a||!t)return;const c=cell||(t.isCmd?null:cellOf(t));if(!c)return;const d=a.ab&&!a.mon&&CARDS[a.cid||a.id]?CARDS[a.cid||a.id]:null;
 if(d&&d.lay)lay(c[0],c[1],d.lay,a.n);if(d&&d.el)applyElem(c[0],c[1],d.el,a.n);if(a.fireEl)applyElem(c[0],c[1],'fire',a.n);if(a.ab==='griffin'){if(sfHas(c[0],c[1],'water'))applyElem(c[0],c[1],'elec',a.n)}
 if(!t.isCmd&&!a.ranged&&a.hp>0&&t.hp>0){if(sfHas(c[0],c[1],'fire')){addSt(a,'burn',1);log(`${a.n} 冲进火海攻击，自己也着火了。`)}}}
// Ice is a debuff for whoever stands on it: a non-flying unit attacking from an ice cell slips and is frozen.
function slipOnIce(a){const ca=a.isCmd?null:cellOf(a);if(ca&&!a.flying&&a.hp>0&&sfHas(ca[0],ca[1],'ice')){addSt(a,'frozen',1,!!a.mon);log(`${a.n} 站在冰面上出手，脚下一滑，被冰冻了。`)}}
function surfStand(side){const row=side==='e'?S.battle.e:S.battle.p;for(let i=0;i<10;i++){const u=cellUnit(side,i);if(!sfAny(side,i)||!u||u.hp<=0||(u.wide&&row[i]!==u))continue;
 if(sfHas(side,i,'fire'))addSt(u,'burn',1);if(sfHas(side,i,'swamp'))addSt(u,'poison',1);if(!sfHas(side,i,'fire')&&sfHas(side,i,'water')&&stN(u,'burn')){delete u.st.burn;log(`${u.n} 站在水里，燃烧被浇灭了。`)}}}
function surfTick(){const B=S.battle;if(!B.sf)return;['e','p'].forEach(sd=>{for(let i=0;i<10;i++){const f=sfHas(sd,i,'fire');if(f){f.t--;if(f.t<=0)sfDel(sd,i,'fire')}}});B._zap=null}
const CARRY_MAX=3;
const EN_BASE=5,EN_CAP=12;
// Your base morale starts at 3 each chapter; each of the first two paid buildings in your castle adds 1 (up to 5).
// Par is worked out as if both were built, because the game is balanced around 5.
// Battle pay is set so that one chapter's fights, mines, chests and starting gold together cover building every
// building, buying every faction card and upgrading all of them, with about 15% left for relics.
function chNeeds(){if(!FACTIONS[S.faction])return 0;return Math.round((allBuilds().reduce((a,x)=>a+x.cost,0)+chOther())*1.15)}
// Gold for buying every faction card and upgrading all of them (the part of a chapter's spending that is not buildings).
function chOther(){const F=FACTIONS[S.faction];if(!F)return 0;let n=0;const deck=[...F.start,...F.start.slice(4)];
 Object.keys(CARDS).forEach(k=>{const c=CARDS[k];if(k.endsWith('+')||c.f!==S.faction||c.legend||c.bossOnly)return;const m=c.t==='unit'?(c.st||1):1;n+=c.price*m;for(let i=0;i<m;i++)deck.push(k)});
 deck.forEach(k=>{if(UPG[k])n+=upPrice(k)});return n}
function goldK(){const key=S.ch+':'+S.faction;if(S.goldK&&S.goldK.key===key)return S.goldK.k;const ms=S.objs.filter(o=>o.type==='monster'||o.type==='castle');
 const pw=ms.reduce((a,o)=>a+armyOf(o).reduce((s,u)=>s+(MON[u]?MON[u].atk+MON[u].hp:0),0),0)||1;
 const other=(CHAPTERS[S.ch].gold||0)+S.objs.filter(o=>o.type==='mine').length*mineGold()+S.objs.filter(o=>o.type==='chest').length*65;
 const k=Math.max(0.2,(chNeeds()-other)/pw);S.goldK={key,k};return k}
const paidBuilt=()=>{const f=S&&FACTIONS[S.faction];if(!f)return 0;return f.builds.filter(b=>b.cost&&S.built&&S.built[b.k]).length};
const MORALE_BUILD=true;
const pBase=()=>!MORALE_BUILD||(S&&S.parFull)?EN_BASE:Math.min(EN_BASE,3+hqBuilt());
function energyParts(B){return {base:pBase(),field:fieldMana(B),cap:EN_CAP}}
function energyIncome(B){const p=energyParts(B);return Math.min(p.cap,p.base+p.field)}
// Second wave: when a boss that has one drops to half health, the second of the two Hulao allies arrives
// with new ally cards shuffled into your draw pile, and the boss switches to a new card order.
function waveTwo(B){const w=B.boss&&(CH().boss||{}).wave2;if(!w||B.wave2||B.cmd.hp>B.cmd.max/2)return;B.wave2=1;
 const two=hulaoPair();
 const ids=w.cards.map(c=>ALLY+c);B.draw=shuffle([...B.draw,...ids]);B.allyCards=[...(B.allyCards||[]),...w.cards];
 B.reserve=w.seq.map(seqItem);B.loopSeq=w.seq.slice(w.loop);B.nextPlan=planDeploy(B);
 castBanner(B,'✊',`第二波援军：${two[1]}`);say('第二波援军');
 log(`第二波援军赶到：${two[1]}率兵来援，${w.cards.length} 张盟友牌洗进了你的牌库。`);
 HULAO[two[1]].lines.forEach(([n,t])=>log(`${n}：${t}`));log(`${two[0]}：${two[1]}来了！我们一起上。`);
 log(`${B.cmd.n}换了打法：他会用「驱散」清掉自己身上的减益，用「破阵」打碎你的护盾和格挡。`)}
function startTurn(){
 const B=S.battle;B.turn++;const T=B.tactic;
 waveTwo(B);
 // Energy grows inside a battle: income is 3 plus what units on the battlefield produce, at most 10; half the unspent energy carries over (at most 3). The enemy uses the same rules.
 {const inc=energyIncome(B);B.incNow=inc;const carry=B.carry||0;B.carry=0;
 B.en=Math.max(0,inc+carry+(B.enNext||0)+(B.allyEn||0)+(hasR('hourglass')&&B.turn===1?1:0)+(T==='frostp'&&B.turn===1?-1:0));
 if(B.turn>1)log(`粮草：收入 ${inc}${carry?`，上回合留存 ${carry}`:''}${B.enNext?`，急行军 ${B.enNext}`:''}${B.allyEn?`，盟友 ${B.allyEn}`:''}，共 ${B.en} 点。`)}
 B.enNext=0;B.selCard=null;B.played=0;B.spells=0;B.units=0;B.burns=0;B.fireTurn=false;if(B.turn>1)surfTick();surfStand('p');
 tacNextTurn(B);rbNextTurn(B);curseTick(B);
 if(T==='blood'&&B.p.some(Boolean)){B.p.forEach(u=>{if(u){u.hp=Math.max(1,u.hp-2);addSt(u,'rage',1);u.fireBurn=1}});log('血誓：场上友军失去 2 点生命，获得狂怒，攻击会附带燃烧。')}
 
 if(T==='hunt'){const es=B.e.filter(Boolean).sort((a,b)=>effAtk(b)-effAtk(a));if(es.length&&!stN(es[0],'mark')){addSt(es[0],'mark',1,true);log(`猎杀：${es[0].n} 被标记。`)}}
 if(T==='holy'){B.p.forEach(u=>u&&addSt(u,'shield',1));const w=B.p.filter(x=>x&&x.hp>0).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(w&&!stN(w,'holy'))addSt(w,'holy',1)}
 advance(B.p,'p');
 B.p.forEach(u=>{if(u)u.sick=false});
 B.p.forEach(dotTick);
 B.p.forEach(u=>{if(u&&u.hp>0&&u.pray)S.hero.hp=Math.min(S.hero.maxHp,S.hero.hp+1)});
 B.p.forEach((u,iu)=>{if(u&&u.hp>0&&u.ab==='monk'){const nb=adj(B.p,iu).filter(x=>x&&x.hp>0);nb.forEach(x=>addSt(x,'shield',1));if(nb.length)log(`五斗米祭酒为身边 ${nb.length} 个友军加上护盾。`);let n=0;B.p.forEach(x=>{if(x&&x.hp>0&&stN(x,'holy')){healU(x,2);addSt(x,'shield',1);n++}});if(n)log(`五斗米祭酒的祷告：${n} 个带辟邪的友军回复生命并获得护盾。`)}});
 {const seen=new Set();B.p.forEach((u,i)=>{if(!u||u.hp<=0||u.mon||seen.has(u))return;seen.add(u);rxOf(u.cid||u.id).forEach(r=>{const p=r.split(':');if(p[0]==='ts')addSt(u,p[1],+p[2]);else if(p[0]==='tn')adj(B.p,i).forEach(x=>{if(x&&x!==u&&x.hp>0)addSt(x,p[1],+p[2])});else if(p[0]==='tq')B.p.forEach(x=>{if(x&&x.hp>0&&stN(x,p[1]))addSt(x,p[2],+p[3])})})})}
 B.p.forEach((u,i)=>{if(u&&u.hp>0&&u.ab==='chaplain'){adj(B.p,i).forEach(x=>addSt(x,'shield',1));const w=B.p.filter(x=>x&&x.hp>0).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(w&&!stN(w,'holy'))addSt(w,'holy',1);log('随军方士为战友加护。')}});
 B.p.forEach((u,i)=>{if(!u||u.hp<=0)return;
  if(u.ab==='smith'){let n=0;B.p.forEach(x=>{if(x&&x.hp>0&&(stN(x,'guard')||stN(x,'regen'))){addSt(x,'shield',1);n++}});if(n)log(`盾匠为 ${n} 个带格挡或再生的友军加上护盾。`)}
  if(u.ab==='runep'){let n=0;[...B.e,B.cmd].forEach(x=>{if(x&&stN(x,'sunder')){addSt(x,'sunder',1,true);n++}});if(n)log(`雷符师加深了 ${n} 个敌人的破甲。`)}
  if(u.ab==='dryad'){adj(B.p,i).forEach(x=>addSt(x,'regen',u.awoke?2:1))}
  if(u.ab==='herbal'){const w=B.p.filter(x=>x&&x.hp>0).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(w){addSt(w,'regen',2);log(`采药郎中为 ${w.n} 敷药。`)}}
  if(u.ab==='druid'){B.p.forEach((x,ix)=>{if(x&&x.hp>0&&sfHas('p',ix,'water'))addSt(x,'regen',1)});let n=0;adj(B.p,i).forEach(x=>{if(x&&x!==u&&x.hp>0&&stN(x,'regen')){addSt(x,'str',1);n++}});if(n)log(`雨师降下甘霖：${n} 个带再生的友军获得力量。`)}
  if(u.ab==='treant'){if(stN(u,'regen'))addSt(u,'guard',1)}
 });

 B.p.forEach(u=>{if(u&&u.hp>0&&u.ab==='plaguelord'){const n=B.e.filter(x=>x&&stN(x,'poison')).length;if(n){const d=hurt(B.cmd,3*n,{pierce:true,kind:'spell'});log(`瘟神：${n} 个中毒的敌人让${B.cmd.n}受到 ${d} 点伤害${hdNote(d)}。`)}}});
 if(auraOn('burn/poison/sunder')){B.chaosN=(B.chaosN||0)+1;const k=['burn','poison','sunder'][(B.chaosN-1)%3];[...B.e,B.cmd].forEach(x=>{if(x)addSt(x,k,1)});log(`混沌的吐息笼罩了所有敌人：${ST[k].n}（多个混沌也只吐息一次）。`)}
 cleanup(true);
 log(`—— 第 ${B.turn} 回合 ——`);if(B.sk&&B.sk.cd>0&&B.sk.turn<B.turn)B.sk.cd--;if(B.sigNext&&(B.sigNext.unit||B.sigNext.spell)){B.sig.unit+=B.sigNext.unit;B.sig.spell+=B.sigNext.spell;log(`献祭生效：军魂 ${B.sig.unit}，法印 ${B.sig.spell}。`);B.sigNext={unit:0,spell:0}}if(B.kept&&B.kept.length){B.hand.push(...B.kept);B.kept=[]}drawCards(drawN());if(checkEnd()){render();return}render();
}
function drawN(){const B=S.battle,T=B.tactic;const x=B.tacDraw?1:0;B.tacDraw=0;return Math.max(3,BASE_DRAW+deckBonus(pileN())+x)}
// Conditional discount (rider 'rf'): the card costs 1 less when its status condition holds.
// With a target given, the condition is checked on that target; without one, on the best available target.
function discStatus(cid){const r=rxOf(cid).find(x=>x.startsWith('rf:'));return r?r.split(':')[1]:null}
function discOk(cid,T){const B=S.battle,x=discStatus(cid);if(!x)return false;const c=CARDS[cid];const liveE=[...B.e.filter(u=>u&&u.hp>0),B.cmd];
 if(ST[x].g)return B.p.some(u=>u&&u.hp>0&&stN(u,x));
 if(c.tgt==='enemy'){if(T&&T!=='hero'&&T!==undefined)return liveE.includes(T)&&stN(T,x)>0;return liveE.some(u=>stN(u,x)>0)}
 return liveE.some(u=>stN(u,x)>0)}
function costOf(i,T){const B=S.battle,c=CARDS[B.hand[i]];if(c.skill)return 0;let k=c.cost;if(B.allyCheap&&isAlly(B.hand[i]))k=Math.max(1,k-B.allyCheap);if(c.t==='spell'&&discOk(B.hand[i],T))k--;if(B.tactic==='arcane'&&c.t==='spell'&&B.spells===0)k--;if(B.tactic==='horde'&&c.cost>=5)k++;if(B.etac==='ward'&&c.t==='spell')k++;if(B.tactic==='terror'&&c.t==='spell'&&B.spells===0)k++;return Math.max(0,k)}
function targets(){const B=S.battle;if(B.selCard===null||B.burnOnly)return null;const c=CARDS[B.hand[B.selCard]];
 if(c.t==='unit')return {pSlots:B.p.map((x,i)=>canPlace(B.p,i,c.wide))};
 if(c.tgt==='enemy')return {eSlots:B.e.map(x=>!!x),cmd:true};
 if(c.tgt==='ecell')return {eSlots:B.e.map((x,k)=>!(k%5>0&&!x&&B.e[k-1]&&B.e[k-1].wide))};
 if(c.tgt==='ally')return {pSlots:B.p.map(x=>!!x),hero:true};
 if(c.tgt==='allyUnit')return {pSlots:B.p.map(x=>!!x)};
 return null}
function chips(e){return Object.keys(e.st||{}).map(k=>`<span class="chip ${ST[k].g?'g':'b'}"><i class="zg">${SYMG[k]||ST[k].s}</i>${ST[k].mode==='turns'||ST[k].mode==='flag'||ST[k].one?'':e.st[k]}</span>`).join('')}
function kwIcons(d){return [d.wide?'wide':'',d.armor?'armor':'',d.ranged?'ranged':'',d.flying?'flying':'',d.charge?'charge':'',d.pray?'pray':'',d.drain?'drain':''].filter(Boolean).map(k=>`<i class="zg">${KWG[k][0]}</i>`).join('')}
function planDeploy(B){const e=B.e.slice();const res=B.reserve.slice();const out={};B.nextSpells=[];let en=eIncome(B)+(B.ecarry||0);B.eNextEn=en;const n=99;
 const order=[0,1,2,3,4].map(l=>{const u=occ(B.p,l,0)||occ(B.p,l,1);return [l,u?u.atk+u.hp:-1,l]}).sort((a,b)=>b[1]-a[1]||Math.abs(a[2]-2)-Math.abs(b[2]-2)||a[2]-b[2]).map(a=>a[0]);
 if(B.deferred&&B.deferred.length&&(B.turn||0)+1>=GRACE_TURNS)B.deferred.forEach(u=>{const i=autoSlot(e,u,order);if(i>=0){e[i]=u;out[i]=u}});
 for(let c=0;c<n&&res.length;c++){const u=res[0];if(itemCost(u)>en)break;res.shift();en-=itemCost(u);if(isSpellItem(u)){const tgt=espTarget(B,u.esp);B.nextSpells.push({it:u,tgt});out['s'+c]={it:u,tgt};continue}
  if(e.filter(u=>u&&!u.fodder).length>=ECAP)break;const i=autoSlot(e,u,order);if(i<0)break;e[i]=u;out[i]=u}return out}
function predDmg(u,t){const B=S.battle;let a=effAtk(u);if(!t)return B.etac==='flank'?Math.ceil(a*1.5):a;const fz=B.etac==='frenzy';
 a+=stN(t,'sunder');if(stN(t,'mark'))a+=hasR('eye')?4:3;if(!fz)a-=(t.armor||0)+stN(t,'guard');a=Math.max(0,a);if(!fz)a=Math.max(0,a-stN(t,'shield'));return a}
function intentOf(u){const B=S.battle;if(!B||!u.mon||!hasR('seer'))return '';const i=B.e.indexOf(u);if(i<0)return '';
 if(i>=5&&!u.ranged&&!u.flying){if(u.sick)return '<span class="intent">💤 刚上场，下回合不动</span>';return occ(B.e,i-5,0)?'<span class="intent">待命（前排空出就顶上）</span>':'<span class="intent">下回合走上前排，不攻击</span>'}
 if(u.sick&&!u.charge)return '<span class="intent">💤 刚上场，下回合不攻击</span>';
 if(stN(u,'numb'))return '<span class="intent">冻僵，下回合不攻击</span>';
 let a=effAtk(u);if(a<=0)return '';const out=[];
 for(const l of lanesOf(u,i)){const t=u.flying?occ(B.p,l,1):(occ(B.p,l,0)||occ(B.p,l,1));
  out.push(`${t?t.n:'英雄'} ${predDmg(u,t)} 点`)}
 return `<span class="intent">下回合：${out.join('、')}</span>`}
function popsHTML(u){if(!u.pops||!u.pops.length)return '';const now=Date.now();u.pops=u.pops.filter(p=>now-p.at<(p.dur||1300)||(HOLD()&&p.at>=SPSTART-300));if(!u.pops.length)return '';const h=u.pops.slice(-3).map(p=>`<span class="pop pop-${p.k}${HOLD()&&p.at>=SPSTART-300?' hold':''}" style="animation-delay:-${now-p.at}ms">${p.t}</span>`).join('');return `<span class="pops">${h}</span>`}
function crHTML(u,e){if(!u)return '';
 const atk=effAtk(u);
 return `<div class="cr ${e?'e':''} ${u.sick||u.acted?'sick':''} ${fxOn(u.fx,u.fxAt)?'hit':''} ${u.lunge?'lunge-'+u.lunge:''} ${u.tgt?'tgtd':''} ${Object.keys(u.st||{}).map(k=>'st-'+k).join(' ')}"><span class="ch">${ico(u.ch)}</span><span class="nm">${u.n}</span>
 <span class="ah"><span class="a">⚔${atk}</span>${!e&&manaOf(u)?`<span class="m">🌾${manaOf(u)}</span>`:''}${u.armor?`<span class="ar">◆${u.armor}</span>`:''}<span class="h">♥${u.hp}</span></span><span class="kw">${kwIcons(u)}</span><span class="chips">${chips(u)}</span>${e?intentOf(u):''}</div>${u.fx?`<span class="dmg">-${u.fx}</span>`:''}${popsHTML(u)}`}
function rowHTML(row,r,e,slot){let h='';for(let l=0;l<5;l++){const i=r*5+l;if(l>0&&!row[i]&&row[i-1]&&row[i-1].wide)continue;h+=slot(row[i],i,e)}return `<div class="lanes ${r?'backrow':'frontrow'}"><span class="rowlbl">${e?'敌方':'我方'}${r?'后排':'前排'}</span>${h}</div>`}
function battleHTML(){
 const B=S.battle,h=S.hero,tg=targets()||{};
 const slot=(u,i,e)=>{const t=e?tg.eSlots?.[i]:tg.pSlots?.[i];const ik=(e?'e':'p')+i;const sf=sfAt(e?'e':'p',i),sf2=u&&u.wide?sfAt(e?'e':'p',i+1):null;const sfb=[...sfCell(e?'e':'p',i),...(u&&u.wide?sfCell(e?'e':'p',i+1):[])].map(f=>`<span class="sfb sfb-${f.k}">${SURF[f.k].ch}${f.k==='fire'?f.t:''}</span>`).join('');const sfbw=sfb?`<span class="sfbs">${sfb}</span>`:'';return `<div data-k="${ik}" class="slot ${RW(i)?'back':'front'} ${t?'tg':''} ${t&&e&&u&&B.selCard!==null&&B.hand[B.selCard]&&CARDS[B.hand[B.selCard]].tgt==='enemy'&&discStatus(B.hand[B.selCard])&&!ST[discStatus(B.hand[B.selCard])].g&&discOk(B.hand[B.selCard],u)?'rfok':''} ${B.insp===ik?'insp':''} ${sf?'sf-'+sf.k:''}" ${u&&u.wide?'style="grid-column:span 2"':''} ${t?`data-a="${e?'tgE':'tgP'}" data-i="${i}" role="button" tabindex="0"`:(u||sf)?`data-a="insp" data-i="${ik}" role="button" tabindex="0"`:''}>${crHTML(u,e)||`<span class="small" style="opacity:.6">${RW(i)?'后排':'前排'} ${LN(i)+1}</span>${e&&seerPlan&&seerPlan[i]&&!isSpellItem(seerPlan[i])?`<span class="intent sm">下回合上场：${seerPlan[i].n}</span>`:''}`}${sfbw}</div>`};
 const seerPlan=B.nextPlan||{};
 const hand=skillCardHTML(B)+B.hand.map((c,i)=>{if(isSkill(c))return '';const k=costOf(i);return cardHTML(c,{a:'card',i,cost:k,cls:(B.selCard===i?'sel ':'')+(k>B.en?'cant':'')+(CARDS[c].t==='spell'&&discOk(c)?' discnow':''),extra:B.tactic==='plagueo'&&/回复|再生/.test(CARDS[c].txt||CARDS[c].ef||'')?`<span class="price">🚫${SYMG.A}✚</span>`:CARDS[c].t==='spell'&&discOk(c)?`<span class="price disc">💎−1 ${SYMG[discStatus(c)]||''}</span>`:''})}).join('');
 const tac=B.tactic?'':`<div class="tacpick"><b>选择本场战术（选定后整场不能更改）</b><span class="small">先看看下面的起手牌再决定。</span><div class="blds">${B.tacOpts.map(t=>`<button class="box" data-a="tactic" data-i="${t}" style="text-align:left"><b>${TACTICS[t].n}</b><span class="small">${TACTICS[t].d}</span></button>`).join('')}</div></div>`;
 const burnLim=(B.tactic==='pyre'?2:1)+(hasR('mirror')?1:0);const canBurn=B.tactic!=='holy'&&B.burns<burnLim&&burnLeft(B)>0&&!(B.tactic==='arcane'&&B.selCard!==null&&B.hand[B.selCard]&&CARDS[B.hand[B.selCard]].t==='unit');
 const res=B.reserve.map(u=>`<span class="em" title="${u.n}">${ico(u.ch)}</span>`).join('');const nsp=(B.nextSpells||[]).map(x=>`<br><b>下回合施法：${ESP[x.it.esp].n}</b>${stN(B.cmd,'fear')||stN(B.cmd,'numb')?`（${B.cmd.n}${stN(B.cmd,'numb')?'冻僵':'恐惧'}着，到时施放不出来）`:''}（${ESP[x.it.esp].d}${x.tgt?`，目标是你的 ${esc(x.tgt.n)}`:''}）`).join('');
 let mid='先选择战术',castHTML='';
 if(B.tactic){if(B.selCard!==null){const c=CARDS[B.hand[B.selCard]];const g=B.tactic==='pyre'?2:1;
   const burnBtn=canBurn?`<button class="burnbtn" data-a="burn">${B.burnArm?'确认献祭（不可撤销）':`献祭：下回合起${c.t==='unit'?'军魂':'法印'} +${sacGain(c.t==='unit'?'unit':'spell',(B.sacN||{unit:0,spell:0})[c.t==='unit'?'unit':'spell'])}（本场还能献祭 ${burnLeft(B)} 次）`}</button>`:'';
   const cast='';if(!B.burnOnly&&c.t==='spell'&&c.tgt==='none')castHTML=`<div class="castbar"><span class="small">「${esc(c.n)}」不需要目标</span><button class="pri cast" data-a="cast">施放「${esc(c.n)}」</button></div>`;
   mid=B.burnOnly?`${costOf(B.selCard)>B.en?'你的粮草不够出这张牌':'这张牌现在放不下'}${sacTokens()?'。回合结束弃牌时可以献祭它':''}`:`${c.t==='spell'&&c.tgt==='none'?'拖到战场上施放，或点手牌上方的施放按钮':c.t==='unit'?'拖到发光的格子上，或点一下格子':'拖到发光的目标上，或点一下目标'}`}
  else mid=`你本回合已出 ${B.played} 张牌（兵种 ${B.units}、法术 ${B.spells}）`}
 const C=B.cmd;
 return `<div class="top"><h2 class="brush">${esc(B.name)}</h2><span class="stat">第 ${B.turn} 回合${B.par!=null?` · 约定 ${B.par} 回合`:''}</span>${S.final?'<span class="stat"><b>最终决战</b></span>':''}${B.auto?`<button data-a="auto" class="pri">停止自动战斗</button>`:''}<button data-a="menu" aria-label="菜单">☰ 菜单</button></div>
 ${B.etac?`<div class="etac etop"><b>敌方战术：${ETAC[B.etac].n}</b>　${ETAC[B.etac].d}<br><b>弱点</b>：${ETAC[B.etac].weak}</div>`:''}${tac}<div class="bwrap"><div class="bmain"><div class="field${S.battle&&S.battle.shakeAt?(Date.now()-S.battle.shakeAt<600?' shake':'')+(S.battle.shakeAt=0,''):''}">${(()=>{const c=S.battle&&S.battle.combo;if(!c||(Date.now()-c.at>2200&&!(HOLD()&&c.at>=SPSTART-300)))return '';return `<div class="combobanner${HOLD()&&c.at>=SPSTART-300?' hold':''}" style="animation-delay:-${Date.now()-c.at}ms;font-size:${Math.round(Math.min(46,16+5*c.n.length+(c.max||0)*0.4))}px">${comboTitle(c.n.slice(0,6))}</div>`})()}${castFxHTML(B)}<div class="fz">
  <div data-k="cmd" class="cmd ${tg.cmd?'tg':''} ${C.tgt?'tgtd':''} ${fxOn(C.fx,C.fxAt)?'hit':''} ${B.castFx&&Date.now()-B.castFx.at<1800?'casting':''} ${Object.keys(C.st||{}).map(k=>'st-'+k).join(' ')}" ${tg.cmd?'data-a="tgCmd" role="button" tabindex="0"':'data-a="insp" data-i="cmd" role="button" tabindex="0"'}><span class="tok boss" style="width:42px;font-size:22px">${B.boss?'👿':'🚩'}</span>
   <div style="flex:1"><div><b>${esc(C.n)}</b> 生命 ${Math.max(0,C.hp)}/${C.max}${C.armor?` · 坚韧 ${C.armor}`:''}${C.immune&&C.immune.length?` · 免疫${C.immune.map(k=>ST[k].n).join('、')}`:''}${C.fx?` <span style="color:#f88">-${C.fx}</span>`:''}</div><div class="bar"><i style="width:${Math.max(0,C.hp)/C.max*100}%"></i></div><span class="chips">${chips(C)}</span>${popsHTML(C)}</div>
   <div class="small">敌方牌序 ${B.reserve.length}${B.loopSeq?'（用完后循环）':''}：${res||'无'}${nsp}${B.boss?`<br>下次技能：对英雄 ${bossDmg(B)} 点`:''}${!B.boss&&B.etac!=='siege'?`<br>冷箭：${B.turn%2===0?'本回合':'下回合'}敌方攻击前对英雄 ${shotDmg(B)+(B.turn%2===0?0:0)} 点${B.hsun?` + 破甲 ${B.hsun}`:''}`:''}${B.etac==='siege'&&!B.boss?`<br>本回合结束时放箭：${stN(B.cmd,'fear')?'恐惧中，不放箭':`对英雄 ${B.turn} 点`}`:''}</div></div>
  ${rowHTML(B.e,1,1,slot)}${rowHTML(B.e,0,1,slot)}
  <div class="mid"><span>⚔ 敌方</span><span>${mid}</span><span>我方 ⚔</span></div>
  ${rowHTML(B.p,0,0,slot)}${rowHTML(B.p,1,0,slot)}
  <div class="cmd ${tg.hero?'tg':''} ${B.heroTgt?'tgtd':''} ${fxOn(B.heroFx,B.heroFxAt)?'hit':''}" ${tg.hero?'data-a="tgHero" role="button" tabindex="0"':''} style="background:#2d6aa8cc"><span class="tok hero" style="width:42px;font-size:22px">🤴</span>
   <div style="flex:1"><div><b>${esc(heroName()||'你的英雄')}</b> 生命 ${Math.max(0,h.hp)}/${h.maxHp}${B.heroFx?` <span style="color:#fcc">-${B.heroFx}</span>`:''}</div><div class="bar"><i style="width:${Math.max(0,h.hp)/h.maxHp*100}%"></i></div><div class="ichips">${infoChips(B)}</div></div>
   <div class="energy">${Array.from({length:Math.max(h.energy,B.en)},(_,i)=>`<i class="${i<B.en?'on':''}"></i>`).join('')}</div></div>
</div></div>
 ${inspHTML()}${B.over==='win'?`<div class="castbar"><span class="small">${winCall(B)}</span><button class="pri cast" data-a="claimWin">领取战利品</button></div>`:castHTML}<div class="hand">${hand||'<span class="mute">手牌已经打完</span>'}</div></div>
 <div class="side">${B.etac?`<div class="etac eside"><b>敌方战术：${ETAC[B.etac].n}</b><br>${ETAC[B.etac].d}<br><b>弱点</b>：${ETAC[B.etac].weak}</div>`:''}<div class="box"><div class="row" style="justify-content:space-between"><span>粮草 <b>${B.en}</b></span><span class="small mute"><button class="mini" data-a="pileView">牌库 ${B.draw.length} · 弃牌 ${B.disc.length}</button>${B.tactic!=='holy'&&sacTokens()?` · 献祭剩 ${burnLeft(B)} 次`:''}</span></div>
  <p class="small" style="margin:6px 0 0">${B.sigNext&&(B.sigNext.unit||B.sigNext.spell)?`下回合生效：${B.sigNext.unit?`军魂 +${B.sigNext.unit} `:''}${B.sigNext.spell?`法印 +${B.sigNext.spell}`:''}<br>`:''}${B.sig.unit||B.sig.spell?`<b>军魂 ${B.sig.unit}</b>（新上场兵种力量 +${B.sig.unit}）· <b>法印 ${B.sig.spell}</b>（法术伤害 +${B.sig.spell}，你施加的减益 +${B.sig.spell} 层）<br>`:''}${(()=>{const p=energyParts(B),inc=energyIncome(B);return `下回合粮草：${p.base} + 场上单位的 🌾 ${p.field}${inc<p.base+p.field?`（最多 ${p.cap}）`:''} = ${inc}${canStore(B)&&B.en>1?`，屯粮留存 ${Math.min(CARRY_MAX,Math.floor(B.en/2))}`:''}${B.allyEn?`，盟友 ${B.allyEn}`:''}。<br>敌方下回合粮草 ${B.eNextEn||0}（${EN_BASE}${(B.turn||0)>=2?` + 后续 ${G.lateEn??LATE_EN}`:''} + 敌方单位的 🌾${B.ecarry?` + 留存 ${B.ecarry}`:''}${B.etac==='reinforce'?' + 增援 2':''}）。<br>`})()}牌组 ${S.deck.length} 张${(B.allyCards||[]).length?`＋盟友 ${B.allyCards.length} 张`:''}，牌库剩 ${B.draw.length} 张，下回合抽 ${drawN()} 张。英雄破甲 ${B.hsun||0} 层，下次洗牌 +2。</p>
  
  <button style="width:100%;margin-top:8px" data-a="endTurn" ${busy||B.over||!B.tactic?'disabled':''}>结束回合</button></div>
  <div class="log">${B.log.map(l=>`<div>${esc(l)}</div>`).join('')}</div></div></div>`;
}
function selCardHTML(){const B=S.battle;const cid=B.hand[B.selCard];if(!cid)return '';const c=CARDS[cid];
 const kws=c.t==='unit'&&KW(c)?KW(c).split(' · ').map(x=>`<b>${x}</b>：${KWHELP[x.replace(/\d+$/,'')]||''}`).join('；'):'';
 return `<div class="inspbox cardtip"><b>${c.n}</b> <span class="small">${costOf(B.selCard)} 费 · ${tagLine(cid).replace(/<[^>]+>/g,' ').trim()}${c.t==='unit'?` · ⚔${c.atk} ♥${c.hp}${c.mana?` 🌾${c.mana}`:''}`:''}</span><br><span class="small">${c.t==='unit'?[c.ef||'',kws].filter(Boolean).join('。')||'没有特殊能力。':c.txt}</span></div>`}
// The combos a status takes part in, so every name the game shouts (破城, 毒火 …) is explained where the status is.
// Combos on the same unit need both statuses on it; attack combos need the first status on your attacker and the second on its enemy target.
const REACT_SELF=['毒火之计','冰裂之计','惊惧之计','生机之计','铁血之计','激昂之计','反噬之计','横扫之计'];
function reactLive(r,k,u){const B=S.battle;if(!u||!B)return true;const o=r[0]===k?r[1]:r[0];
 if(REACT_SELF.includes(r[2]))return stN(u,o)>0;
 const foes=[...B.e,B.cmd].filter(x=>x&&(x.hp>0||x.isCmd)),mine=B.p.filter(x=>x&&x.hp>0);
 if(!u.mon&&!u.isCmd&&r[0]===k)return foes.some(x=>stN(x,r[1])>0);
 if((u.mon||u.isCmd)&&r[1]===k)return mine.some(x=>stN(x,r[0])>0);
 return false}
function reactHelp(k,u){const rs=REACT.filter(r=>r[0]===k||r[1]===k);return rs.length?'<br><span class="small">'+rs.map(r=>`<span class="${rxOn(r[2])&&reactLive(r,k,u)?'rxon':'rxoff'}"><b>${r[2]}</b>${rxOn(r[2])?'':'（英雄尚未学会）'}（${ZG(SYMG[r[0]]||'',true)}${ST[r[0]].n} + ${ZG(SYMG[r[1]]||'',true)}${ST[r[1]].n}）：${r[3]}</span>`).join('<br>')+'</span>':''}
function inspHTML(kk,tip){const B=S.battle;const k=kk||B.insp;if(!k)return '';
 const u=k==='cmd'?B.cmd:(k[0]==='e'?B.e:B.p)[+k.slice(1)];
 // Tapping a cell shows its ground (oil, swamp, water, ice, fire), also when nobody stands on it.
 const cf=k!=='cmd'?sfAt(k[0],+k.slice(1)):null;const sfTxt=cf?sfCell(k[0],+k.slice(1)).map(f=>`<div class="small" style="margin-top:4px"><b>${SURF[f.k].ch}${SURF[f.k].n}${f.k==='fire'?`（还剩 ${f.t} 轮）`:''}</b>：${SURF[f.k].d}</div>`).join(''):'';
 if(!u){if(!cf){if(!tip)B.insp=null;return ''}return `<div class="inspbox" ${tip?'':'data-a="insp" data-i="" role="button" tabindex="0"'}><b>${k[0]==='e'?'敌方':'我方'}${RW(+k.slice(1))?'后排':'前排'} ${LN(+k.slice(1))+1}</b>${tip?'':'<span class="small mute">（再点一下收起）</span>'}${sfTxt}</div>`}
 let ab='';if(u.isCmd){const bd=B.boss?CH().boss:null;ab=bd?bd.desc:'敌方首领。生命归零即获胜。'}else if(u.mon){const m=MON[u.id];ab=[KW(m)?KW(m).split(' · ').map(x=>{const q=Object.keys(KWG).find(z=>KWG[z][1]===x.replace(/\d+$/,''));return `${q?ZG(KWG[q][0],true):''}${x}：${KWHELP[x.replace(/\d+$/,'')]||''}`}).join('<br>'):'',m.ht||''].filter(Boolean).join('<br>')}
 else{const c=CARDS[u.cid||u.id]||CARDS[baseOf(u.id)];const kwz=KW(c)?KW(c).split(' · ').map(x=>{const k=Object.keys(KWG).find(q=>KWG[q][1]===x.replace(/\d+$/,''));return `${k?ZG(KWG[k][0],true):''}${x}：${KWHELP[x.replace(/\d+$/,'')]||''}`}).join('<br>'):'';ab=[fullText(u.cid||u.id),kwz].filter(Boolean).join('<br>')}
 const sts=Object.keys(u.st||{}).map(s=>`<b>${SYMG[s]?ZG(SYMG[s],true):''}${ST[s].n}${ST[s].mode==='turns'||ST[s].mode==='flag'||ST[s].one?'':' '+u.st[s]}</b>：${ST[s].d}${reactHelp(s,u)}`).join('<br>');
 return `<div class="inspbox" ${tip?'':'data-a="insp" data-i="" role="button" tabindex="0"'}><b>${esc(u.n)}</b>${u.isCmd?` 生命 ${Math.max(0,u.hp)}/${u.max}`:` ⚔${effAtk(u)} ♥${u.hp}/${u.maxHp}`}${tip?'':'<span class="small mute">（再点一下收起）</span>'}<br><span class="small">${ab||'没有特殊能力。'}</span>${sts?`<div class="small" style="margin-top:4px">${sts}</div>`:''}${sfTxt}</div>`}
// A hit flash belongs to the moment of the damage; re-rendering later must not replay it.
const fxOn=(fx,at)=>fx&&Date.now()-(at||0)<350;
function clearFx(){const B=S.battle;[...B.e,...B.p].forEach(u=>u&&(u.fx=0));B.cmd.fx=0;B.heroFx=0}
// A tap on a hand card opens a dialog with the full card; play or sacrifice from there, or close it.
function clickCard(i){const B=S.battle;if(busy||B.over)return;if(B.selCard===i){selectCard(i);return}if(B.selCard!==null&&isSkill(B.hand[B.selCard]))dropSkillCards(B);B.selCard=null;B.burnOnly=false;sfx('card');modal=()=>cardModalHTML(i);render()}
function cardModalHTML(i){const B=S.battle;const cid=B.hand[i];if(!cid)return '';const c=CARDS[cid];const k=costOf(i);
 let why='';if(!B.tactic)why='先选择本场战术，再出牌。';else if(k>B.en)why='粮草不够，现在出不了这张牌。';else if(c.t==='unit'&&!B.p.some((x,q)=>canPlace(B.p,q,c.wide)))why=c.wide?'没有相邻两条空着的战线可以放这个大型单位。':'你的战线都满了。';else if(c.t==='spell'&&c.tgt==='allyUnit'&&!B.p.some(x=>x))why='场上没有友军单位。';
 const lim=(B.tactic==='pyre'?2:1)+(hasR('mirror')?1:0);const canB=B.tactic&&B.tactic!=='holy'&&B.burns<lim&&burnLeft(B)>0&&!(B.tactic==='arcane'&&c.t==='unit');const kind=c.t==='unit'?'unit':'spell';
 const play=why?'':`<button class="pri" data-a="cardPlay" data-i="${i}">${c.t==='spell'&&c.tgt==='none'?'施放':c.t==='unit'?'出牌：再点一个格子':'出牌：再点一个目标'}</button>`;
 const burnB=canB?`<button data-a="cardBurn" data-i="${i}">献祭：下回合起${kind==='unit'?'军魂':'法印'} +${sacGain(kind,(B.sacN||{unit:0,spell:0})[kind])}（不可撤销）</button>`:'';
 return `<div class="cardmodal">${cardHTML(cid,{cls:'tipcard',cost:k})}</div>${why?`<p class="small" style="text-align:center">${why}</p>`:''}<div class="row" style="justify-content:center;margin-top:8px">${play}${burnB}<button data-a="closeModal">关闭</button></div>`}
function selectCard(i){const B=S.battle;if(busy||B.over)return;clearFx();
 B.burnArm=false;
 if(B.selCard===i){B.selCard=null;B.burnOnly=false;dropSkillCards(B);render();return}
 if(B.selCard!==null&&!isSkill(B.hand[i]))dropSkillCards(B),i=Math.min(i,B.hand.length-1);
 if(!B.tactic){toast('先选择本场战术。');return}
 const cid=B.hand[i],c=CARDS[cid];sfx('card');
 if(costOf(i)>B.en){B.selCard=i;B.burnOnly=true;render();return}
 B.burnOnly=false;
 if(c.t==='unit'&&!B.p.some((x,k)=>canPlace(B.p,k,c.wide))){toast(c.wide?'没有相邻两条空着的战线可以放这个大型单位。':'你的战线都满了。');B.selCard=i;B.burnOnly=true;render();return}
 if(c.t==='spell'&&c.tgt==='allyUnit'&&!B.p.some(x=>x)){toast('场上没有友军单位。');B.selCard=i;B.burnOnly=true;render();return}
 B.selCard=i;render();
}
function spend(i,T){const B=S.battle;const k=costOf(i,T);const cid=B.hand.splice(i,1)[0];B.en-=k;if(CARDS[cid].t!=='unit')B.disc.push(cid);B.selCard=null;B.burnOnly=false;B.played++;B.total=(B.total||0)+1;if(CARDS[cid].t==='spell'){B.spells++;if(B.tactic==='arcane'&&B.spells===1)B.arcaneHit=1}else B.units++;return cid}
// Sacrifice gives no energy, and each battle allows only a few, so choosing to raise 军魂 (units) or 法印 (spells) is a one-way decision.
// Sacrifices per battle grow with the chapter: 1, 2, 3. Tactics and relics add on top.
// Sacrifices per battle come from 祭鼎 relics (one per chapter, stackable). With none, sacrifice is not offered at all.
const sacTokens=()=>S?(S.sacN!=null?S.sacN:(S.ch||0)):0;
const burnBase=()=>sacTokens();
// Sacrificing more cards of the same kind gives less each time: +2, then +1, then +1.
const SAC_GAIN={unit:[2,1,1],spell:[2,1,1]};const sacGain=(k,n)=>SAC_GAIN[k][Math.min(n,2)];
const heroCounter=()=>4+S.ch;const cmdCounter=()=>4+S.ch;
function sacOpen(B){const lim=(B.tactic==='pyre'?2:1)+(hasR('mirror')?1:0);return B.tactic!=='holy'&&B.burns<lim&&burnLeft(B)>0&&sacable(B).length>0}
function sacable(B){return B.hand.map((c,k)=>k).filter(k=>!(B.tactic==='arcane'&&CARDS[B.hand[k]].t==='unit'))}
function sacHTML(){const B=S.battle;const ks=sacable(B);const pk=B.sacPick;const c=pk!=null?CARDS[B.hand[pk]]:null;const sn=B.sacN||{unit:0,spell:0};
 return `<h3>回合结束：弃牌</h3><p class="small">这些手牌将被弃掉。你可以先献祭其中一张（本场还能献祭 ${burnLeft(B)} 次，不可撤销）：献祭兵种牌，下回合起军魂 +${sacGain('unit',sn.unit)}（之后上场的兵种获得等于军魂的力量）；献祭法术牌，下回合起法印 +${sacGain('spell',sn.spell)}（你的法术每次伤害多等于法印的点数，你施加的可叠加减益每次多等于法印的层数）。献祭的牌本场不再出现。</p><div class="cards">${ks.map(k=>cardHTML(B.hand[k],{a:'sacPick',i:k,cost:costOf(k),cls:k===pk?'sel':''})).join('')}</div><div class="row" style="margin-top:10px;justify-content:center">${c?`<button class="pri" data-a="sacDo">献祭「${c.n}」并结束回合</button>`:''}<button data-a="sacSkip">不献祭，结束回合</button></div>`}
function burnLeft(B){if(!sacTokens())return 0;return burnBase()+(B.pyreX||0)+(hasR('mirror')?1:0)-(B.burnt||[]).length}
function burn(){const B=S.battle;if(busy||B.over||B.selCard===null)return;if(B.tactic==='holy'){toast('辟邪令之下不能献祭。');return}
 if(burnLeft(B)<=0){toast('本场战斗的献祭次数已经用完。');return}
 if(B.tactic==='arcane'&&CARDS[B.hand[B.selCard]].t==='unit'){toast('法术专精之下不能献祭兵种牌。');return}
 const lim=(B.tactic==='pyre'?2:1)+(hasR('mirror')?1:0);if(B.burns>=lim){toast('本回合不能再献祭了。');return}
 if(!B.burnArm){B.burnArm=true;render();return}B.burnArm=false;
 const cid=B.hand.splice(B.selCard,1)[0];B.burnt.push(cid);B.burns++;B.selCard=null;B.burnOnly=false;sfx('fire');
 const kind=CARDS[cid].t==='unit'?'unit':'spell';B.sacN=B.sacN||{unit:0,spell:0};const gain=sacGain(kind,B.sacN[kind]);B.sacN[kind]++;
 B.sigNext=B.sigNext||{unit:0,spell:0};
 if(kind==='unit'){B.sigNext.unit+=gain;log(`你献祭了「${CARDS[cid].n}」：下回合起军魂 +${gain}（之后上场的兵种获得等于军魂的力量）。`)}
 else if(false){log(`你献祭了「${CARDS[cid].n}」：军魂升到 ${B.sig.unit}，之后上场的兵种获得 ${B.sig.unit} 层力量。`)}
 else{B.sigNext.spell+=gain;log(`你献祭了「${CARDS[cid].n}」：下回合起法印 +${gain}（你的法术每次伤害多等于法印的点数，你施加的可叠加减益每次多等于法印的层数）。`)}
 if(B.tactic==='pyre'){const es=[...new Set(B.e.filter(x=>x&&x.hp>0)),B.cmd];addSt(pick(es),'burn',1,true);if(CARDS[cid].t==='unit'){const fs=B.p.filter(x=>x&&x.hp>0);if(fs.length)addSt(pick(fs),'rage',1)}cleanup()}
 render()}
function applyEntry(u){const B=S.battle,T=B.tactic;
 rxOf(u.cid||u.id).forEach(r=>{const [k,x,n]=r.split(':');if(k==='gs')addSt(u,x,+n);if(k==='gn'){const sl=B.p.indexOf(u);if(sl>=0)adj(B.p,sl).forEach(y=>y&&addSt(y,x,+n))}});
 if(T==='scorch'){u.maxHp=Math.max(1,u.maxHp-1);u.hp=Math.min(u.hp,u.maxHp)}
 if(T==='wall'){addSt(u,'guard',1);addSt(u,'regen',1);u.atk=Math.max(1,u.atk-1)}
 if(T==='horde'&&CARDS[u.id]&&CARDS[u.id].cost<=3){addSt(u,'str',1);const sl=B.p.indexOf(u);if(sl>=0)adj(B.p,sl).forEach(x=>addSt(x,'shield',1))}
 if(B.sig.unit)addSt(u,'str',B.sig.unit);
 }
function adj(row,i){const u=row[i];const r=RW(i),l=LN(i);const ls=u&&u.wide?[l-1,l+2]:[l-1,l+1];const out=[];ls.forEach(x=>{const v=occ(row,x,r);if(v&&v!==u&&!out.includes(v))out.push(v)});return out}
function onSummon(u,slot){const B=S.battle;
 switch(u.ab){
  case 'militia':{const n=(B.p.filter(x=>x&&x!==u&&x.hp>0&&stN(x,'insp')).length);if(n){addSt(u,'str',n);log(`青州兵受到鼓舞，获得 ${n} 层力量。`)}break}
  case 'paladin':addSt(u,'shield',3);break;
  case 'angel':B.p.forEach(x=>{if(!x||x.hp<=0)return;healU(x,99);addSt(x,'holy',1);dblNext(x,'shield','神恩')});sfx('heal');log('神恩：所有友军回满生命并获得辟邪，下回合开始时护盾翻倍。');break;
  case 'bdragon':[...B.e.filter(x=>x&&x.hp>0),B.cmd].forEach(x=>{dblNext(x,'curse','相柳');dblNext(x,'poison','相柳')});log('相柳咆哮：下回合开始时，敌人身上的诅咒和中毒翻倍。');break;
  case 'nogre':adj(B.p,slot).forEach(x=>addSt(x,'rage',2));log('山魈一声怒吼，同排相邻友军获得 2 层狂怒。');break;
  case 'drummer':adj(B.p,slot).forEach(x=>addSt(x,'insp',1));log('鼓手敲响战鼓，同排相邻友军受到鼓舞。');break;
  case 'acolyte':{const xs=B.p.filter(Boolean);if(xs.length){const w=pick(xs);addSt(w,'holy',1);log(`道童为 ${w.n} 祈福。`)}break}
  case 'shieldb':adj(B.p,slot).forEach(x=>addSt(x,'shield',1));log('盾卫举起盾墙。');break;
  case 'fgiant':addSt(u,'guard',2);break;
  case 'golddr':B.p.forEach(x=>x&&addSt(x,'str',2));B.e.forEach(x=>x&&addSt(x,'fear',1,true));log('黄龙展开双翼，所有友军获得 2 层力量，敌人陷入恐惧。');break;
  case 'dwarfw':{const nb=B.p.some(x=>x&&x!==u&&x.hp>0&&stN(x,'guard'));addSt(u,'guard',nb?3:1);if(nb)log('矿兵与战友并肩，多获得 2 层格挡。');break}
  case 'rgolem':B.p.forEach(x=>x&&addSt(x,'guard',2));log('偃师傀儡落地，所有友军获得 2 层格挡。');break;
  case 'elemental':{const es=B.e.filter(Boolean);const t=es.length?pick(es):B.cmd;addSt(t,'burn',2,true);addSt(t,'frozen',1,true);log(`奇门术士让 ${t.n} 同时被冰与火包裹。`);break}
  case 'warlord':B.p.forEach(x=>{if(x){addSt(x,'insp',1);addSt(x,'guard',1)}});log('督军：所有友军受到鼓舞并获得格挡。');break;
 }
}
function placeUnit(i,slot){const B=S.battle;if(!canPlace(B.p,slot,CARDS[B.hand[i]].wide))return;const cid=spend(i);const u=mkUnit(cid);u.cid=cid;B.p[slot]=u;applyEntry(u);if(CARDS[cid].selfWeak)addSt(u,'weak',CARDS[cid].selfWeak);if(hasR('horn')&&B.units===1)addSt(u,'insp',1);if(B.tactic==='drums'&&B.units===1){[u,...adj(B.p,slot)].forEach(x=>addSt(x,'insp',1));log('战鼓：鼓舞了新上场的兵种和它的邻居。')}sfx('summon');log(`你派出 ${u.n} 到第 ${LN(slot)+1}${u.wide?'、'+(LN(slot)+2):''} 战线${RW(slot)?'后排':'前排'}${u.charge?'，冲锋！':'。'}`);onSummon(u,slot);cleanup();render()}
function playSpell(i,t){const B=S.battle;if(isSkill(B.hand[i]))return useSkillOn(i,t);B.castingP=true;try{return playSpell0(i,t)}finally{B.castingP=false}}
function playSpell0(i,t){
 const B=S.battle;const cid=B.hand[i],c=CARDS[cid];
 const T=t==='cmd'?B.cmd:t==='hero'?'hero':(t===null||t===undefined)?null:(c.tgt==='enemy'?B.e[t]:B.p[t]);
 const unitsPlayed=B.units>0;
 const rx=rxOf(cid),liveE=()=>[...B.e.filter(x=>x&&x.hp>0),B.cmd];
 const rbR=c.t==='spell'&&rxOf(cid).find(x=>x.startsWith('rb:'));const rbN=rbR?(rbCount(rbR.split(':')[1],CARDS[baseOf(cid)],T)):0;const rfOk=c.t==='spell'&&discOk(cid,T);const payK=costOf(i,T);
 if(payK>B.en){toast(`这个目标不满足减费条件，需要 ${payK} 点粮草。`);return false}
 spend(i,T);B.casting=true;
 switch(baseOf(cid)){
  case 'rally2':{sfx('spell');const us=[...new Set(B.p.filter(u=>u&&u.hp>0&&stN(u,'shield')))];us.forEach(u=>addSt(u,'insp',1));log(`号令：${us.length} 个带护盾的友军受到鼓舞。`);break}
  case 'goldarr':{sfx('spell');const us=[...new Set(B.p.filter(u=>u&&u.hp>0&&stN(u,'shield')))];us.forEach(u=>addSt(u,'guard',2));log(`金甲阵：${us.length} 个带护盾的友军获得 2 层格挡。`);break}
  case 'soulbite':{sfx('spell');const n=stN(T,'curse');const d=hurt(T,n*3,{pierce:true,kind:'spell'});log(`噬魂：${T.n} 身上 ${n} 层诅咒化为 ${d} 点伤害${hdNote(d)}。`);break}
  case 'corpsetide':{sfx('spell');[...new Set(B.e.filter(u=>u&&u.hp>0))].forEach(u=>{addSt(u,'poison',1,true);if(stN(u,'curse'))addSt(u,'poison',1,true)});log('尸潮：所有敌人中毒加深，带诅咒的更重。');break}
  case 'howl2':{sfx('battle');addSt(T,'rage',2+stN(T,'str'));log(`狼嚎：${T.n} 获得 ${2+stN(T,'str')} 层狂怒。`);break}
  case 'crush':{sfx('battle');addSt(T,'sunder',2,true);const n=stN(T,'sunder');const d=hurt(T,n*2,{kind:'spell'});log(`碎甲：${T.n} 破甲 ${n} 层，受到 ${d} 点伤害${hdNote(d)}。`);break}
  case 'fortify2':{sfx('spell');const us=[...new Set(B.p.filter(u=>u&&u.hp>0&&stN(u,'guard')))];us.forEach(u=>addSt(u,'shield',2));log(`筑垒：${us.length} 个带格挡的友军获得 2 层护盾。`);break}
  case 'coldiron':{sfx('spell');const es=liveE().filter(u=>stN(u,'frozen'));es.forEach(u=>addSt(u,'sunder',2,true));log(`寒铁符：${es.length} 个冰冻的敌人破甲 +2。`);break}
  case 'springrain':{sfx('heal');const es=liveE().filter(u=>stN(u,'mark'));es.forEach(u=>addSt(u,'poison',2,true));log(`春雨：${es.length} 个带标记的敌人中毒 +2。`);break}
  case 'renew':{sfx('heal');const us=[...new Set(B.p.filter(u=>u&&u.hp>0&&stN(u,'regen')))];us.forEach(u=>addSt(u,'str',1));log(`万木回春：${us.length} 个带再生的友军获得 1 层力量。`);break}
  case 'arrow':{sfx('spell');const d=hurt(T,7,{kind:'spell'});if(T.hp<=0&&!T.isCmd){addSt(B.cmd,'mark',1,true);log(`${T.n} 倒下，符箭的标记落到 ${B.cmd.n} 身上。`)}else addSt(T,'mark',1,true);log(`符箭击中 ${T.n}，造成 ${d} 点伤害${hdNote(d)}并施加标记。`);break}
  case 'fire':{sfx('fire');const d=hurt(T,7,{kind:'spell'});addSt(T,'burn',2,true);B.fireTurn=true;log(`三昧真火击中 ${T.n}，造成 ${d} 点伤害${hdNote(d)}和燃烧。本回合你的所有兵种攻击附带燃烧。`);if(!T.isCmd)applyElem('e',t,'fire','三昧真火');B._zap=null;break}
  case 'frost':{sfx('spell');log(`冰锥射向 ${T.n}。`);addSt(T,'frozen',1,true);const d=hurt(T,7,{kind:'spell'});log(`冰锥对 ${T.n} 造成 ${d} 点伤害${HD.length?'（'+HD.join(' ').replace(/^，/,'')+'）':''}。`);if(!T.isCmd)applyElem('e',t,'ice','冰锥');break}
  case 'hex':{sfx('spell');addSt(T,'curse',2,true);addSt(T,'sunder',3,true);log(`${T.n} 被衰败诅咒笼罩。`);break}
  case 'detonate':{sfx('fire');const n=debuffCount(T);const d=hurt(T,n*4,{pierce:true,kind:'spell'});for(const k in T.st)if(isDebuff(k))delete T.st[k];log(`引爆！${T.n} 身上 ${n} 层减益化为 ${d} 点伤害${hdNote(d)}。`);break}
  case 'heal':{sfx('heal');if(T==='hero'){const v=Math.min(6,S.hero.maxHp-S.hero.hp);S.hero.hp+=v;log(`回春术为英雄回复 ${v} 点生命${v?'':'（生命已满）'}。`)}else{const why=healWhy(T);const v=healU(T,12);addSt(T,'regen',3);log(`回春术为 ${T.n} 回复 ${v} 点生命并给予再生${v?'':`（${why}）`}。`)}break}
  case 'bless':{sfx('heal');B.p.forEach(u=>{if(u){addSt(u,'insp',1);addSt(u,'shield',1)}});log('祈福：所有友军受到鼓舞，并获得 1 层护盾。');break}
  case 'whirl':{sfx('battle');addSt(T,'splash',1);addSt(T,'str',1);log(`${T.n} 挥动兵刃，卷起旋风。`);break}
  case 'stone':{sfx('spell');addSt(T,'guard',2);addSt(T,'shield',2);log(`${T.n} 的皮肤化为岩石。`);break}
  case 'haste':{sfx('card');B.enNext=(B.enNext||0)+1;log('急行军：抽 2 张牌，下回合多 1 点粮草。');drawCards(2);break}
  case 'chain':{sfx('fire');B.e.forEach(u=>{if(u){hurt(u,3,{kind:'spell'});addSt(u,'sunder',1,true)}});log('五雷正法劈中所有敌人，并让它们破甲。');B._zap=null;for(let k=0;k<10;k++)if(cellUnit('e',k))applyElem('e',k,'elec','五雷正法');B._zap=null;break}
  case 'regroup':{sfx('card');const n=B.hand.length;B.draw.push(...B.hand);B.hand=[];B.draw=shuffle(B.draw);drawCards(n);log(`重整：${n} 张手牌洗回牌库，重新抽了 ${n} 张。`);break}
  case 'ambush':{sfx('card');B.keep=2;log('伏兵计：本回合结束时会保留最贵的 2 张手牌。');break}
  case 'redeploy':{const i=B.p.indexOf(T);if(i<0)break;
   if(T.wide){const j=i<5?i+5:i-5,R=B.p;if((j%5>0&&R[j-1]&&R[j-1].wide)||(R[j+1]&&R[j+1].wide)){log('目标位置被另一个大型单位挡住了，调度失败。');break}
    const a=R[j],b=a&&a.wide?null:R[j+1];R[i]=null;R[i+1]=null;R[j]=T;R[j+1]=null;if(a&&a.wide)R[i]=a;else{R[i]=a||null;R[i+1]=b||null}
    sfx('summon');const moved=[a,b].filter(Boolean);log(`调度：${T.n} 换到${RW(j)?'后排':'前排'}${moved.length?`，${moved.map(x=>x.n).join('、')} 换到${RW(i)?'后排':'前排'}`:''}。`);if(T.ab!=='angel')onSummon(T,j);break}const j=i<5?i+5:i-5;const o=B.p[j];if(j<5&&!slotFree(B.p,j)&&!o){log('那个位置被大型单位占着。');break}B.p[j]=T;B.p[i]=o||null;sfx('summon');log(`调度：${T.n} 换到第 ${LN(j)+1} 战线${RW(j)?'后排':'前排'}${o?`，${o.n} 换到${RW(i)?'后排':'前排'}`:''}。`);if(T.ab!=='angel')onSummon(T,j);break}
 case 'breath':{sfx('fire');const extra=(stN(T,'burn'));const d=hurt(T,6+extra,{kind:'spell'});addSt(T,'burn',1,true);log(`龙炎喷向 ${T.n}，造成 ${d} 点伤害${hdNote(d)}${extra?`（燃烧加成 ${extra}）`:''}。`);if(!T.isCmd){const ix=B.e.indexOf(T);const o2=B.e[ix<5?ix+5:ix-5];if(o2){const d2=hurt(o2,6,{kind:'spell'});addSt(o2,'burn',1,true);log(`火焰贯穿战线，${o2.n} 受到 ${d2} 点伤害。`)}}break}
  case 'dragonrage':{sfx('boss');B.p.forEach(u=>{if(!u)return;const ins=stN(u,'insp');addSt(u,'str',2);if(ins)addSt(u,'shield',2)});log('龙战于野：所有友军获得 2 层力量，受鼓舞的再获得护盾。');break}
  case 'forge':{sfx('spell');const g=(stN(T,'guard'));if(g)addSt(T,'str',g);addSt(T,'guard',1);T.fireEl=1;log(`淬刃：${T.n} ${g?`获得 ${g} 层力量和 1 层格挡`:'没有格挡，只获得 1 层格挡'}，刀刃燃起烈火。`);break}
  case 'runestorm':{sfx('spell');const g=(B.p.reduce((n,x)=>n+(x?stN(x,'guard'):0),0));if(g)[...B.e,B.cmd].forEach(x=>x&&addSt(x,'sunder',g,true));log(`千机阵：所有敌人获得 ${g} 层破甲。`);break}
  case 'thorns':{sfx('spell');addSt(T,'poison',1,true);dblNext(T,'poison','荆棘缠绕');addSt(T,'mark',1,true);log(`荆棘缠住 ${T.n} 并标记了它，下回合开始时它的中毒翻倍。`);break}
  case 'fqueen':{sfx('heal');B.p.forEach(u=>{if(u){addSt(u,'regen',2);addSt(u,'insp',1)}});log('山鬼吟唱：所有友军获得再生和鼓舞。');break}
  case 'thunder':{sfx('boss');let n=0;[...new Set(B.e)].forEach(u=>{if(!u||u.hp<=0)return;hurt(u,6,{pierce:true,kind:'spell'});n++});log(`雷暴劈向敌阵，${n} 个敌方单位各受到 6 点伤害。`);break}
  case 'shatter':{sfx('spell');addSt(T,'sunder',4,true);log(`碎甲术让 ${T.n} 获得破甲。`);break}
  case 'icebreak':case 'volleyp':case 'miasma':case 'doom':{sfx('spell');const id=baseOf(cid);const us=[...new Set(B.e.filter(Boolean))];if(id==='icebreak'&&B.cmd&&(stN(B.cmd,'frozen')||B.cmd.st.numb))us.push(B.cmd);let n=0;
   us.forEach(u=>{if(id==='icebreak'&&(stN(u,'frozen')||u.st.numb)){const z=stN(u,'frozen'),nb=!!u.st.numb;delete u.st.frozen;delete u.st.numb;hurt(u,z*4*(nb?2:1),{kind:'spell'});n++}else if(id==='volleyp'&&stN(u,'mark')){hurt(u,6,{kind:'spell'});n++}
    else if(id==='miasma'&&stN(u,'poison')){const pz=stN(u,'poison');hurt(u,pz*2,{kind:'dot'});n++}else if(id==='doom'&&stN(u,'curse')){hurt(u,stN(u,'curse')*2,{kind:'dot'});n++}});
   log(`${CARDS[id].n}：命中 ${n} 个敌方单位。`);break}
  case 'shieldbash':case 'bloom':case 'sweep':{sfx('battle');const id=baseOf(cid);let n=0;for(let l=0;l<5;l++)for(const a of [...new Set([occ(B.p,l,0),occ(B.p,l,1)])]){const t=occ(B.e,l,0)||occ(B.e,l,1)||B.cmd;if(!a||!t||a.hp<=0||(t.hp<=0&&!t.isCmd))continue;
    const d=id==='shieldbash'?(()=>{return stN(a,'shield')*2})():id==='bloom'?stN(a,'regen')*3:(stN(a,'str')||stN(a,'insp')?effAtk(a):0);if(d>0){const dd=hurt(t,d,{kind:'spell'});log(`${CARDS[id].n}：${a.n} 让 ${t.n} 受到 ${dd} 点伤害。`);n++}}
   if(!n)log(`${CARDS[id].n}：没有友军满足条件。`);break}
  case 'spark':{sfx('spell');if(typeof t==='number')applyElem('e',t,'elec','掌心雷');break}
  case 'flare':{sfx('spell');B.e.forEach(u=>{if(u){addSt(u,'mark',1,true);addSt(u,'sunder',1,true)}});log('照妖符：所有敌人被标记，并获得 1 层破甲。');break}
  case 'dread':{sfx('spell');addSt(T,'fear',1,true);addSt(T,'weak',2,true);addSt(T,'curse',1,true);log(`${T.n} 陷入恐惧、变得虚弱并被诅咒。`);break}
  case 'toxfire':{sfx('fire');const wasB=stN(T,'burn');addSt(T,'poison',4,true);if(wasB)addSt(T,'burn',4,true);log(`毒火瓶在 ${T.n} 身上炸开${wasB?'，火势更旺了':''}。`);break}
  case 'blizzard':{sfx('spell');B.e.forEach(u=>{if(u){hurt(u,2,{kind:'spell'});addSt(u,'frozen',2,true)}});log('暴风雪冻住了所有敌方单位。');for(let k=0;k<10;k++)applyElem('e',k,'ice','暴风雪');break}
  case 'rain':{sfx('spell');for(let k=0;k<10;k++)lay('e',k,'water','',true);log('暴雨倾盆，敌方阵地积满了水。');B.e.filter(x=>x&&x.hp>0).forEach(x=>addSt(x,'frozen',1,true));break}
  case 'mire':case 'flood':case 'ember':{sfx('spell');const k={mire:'swamp',flood:'water',ember:'fire'}[baseOf(cid)];if(typeof t==='number'){lay('e',t,k,CARDS[cid].n);cellNb('e',t).filter(([sd])=>sd==='e').forEach(([sd,ix])=>lay(sd,ix,k,CARDS[cid].n));if(k==='fire'){const back=[t,...cellNb('e',t).filter(([sd])=>sd==='e').map(([,ix])=>ix)].filter(ix=>ix>=5&&sfHas('e',ix,'fire')).length;if(back){addSt(B.cmd,'burn',back);log(`火海烧到敌方后排，${B.cmd.n}获得 ${back} 层燃烧。`)}}}break}
  case 'iceplain':{sfx('spell');for(let k=0;k<5;k++){if(sfHas('e',k,'water'))applyElem('e',k,'ice','冰封大地')}for(let k=0;k<5;k++)lay('e',k,'ice','',true);[...new Set(B.e.slice(0,5).filter(Boolean))].forEach(u=>addSt(u,'frozen',1,true));log('冰封大地：敌方前排全部结成冰面，站在上面的敌人获得冰冻。');break}
  case 'wingbuffet':{sfx('spell');const i=B.e.indexOf(T);if(i>=0&&i<5&&!T.wide&&!B.e[i+5]){B.e[i]=null;B.e[i+5]=T;T.acted=0;log(`神龙摆尾：${T.n} 被扇回第 ${LN(i)+1} 战线后排。`)}else{addSt(T,'weak',2,true);log(`神龙摆尾：${T.n} 没能被扇走，变得虚弱。`)}break}
  case 'dragonroar':{sfx('battle');[...new Set(B.e.filter(Boolean))].forEach(u=>addSt(u,'weak',2,true));log('龙吟震慑了所有敌人。');break}
  case 'oilpot':{sfx('spell');if(typeof t==='number'){lay('e',t,'oil','油罐');cellNb('e',t).filter(([sd])=>sd==='e').forEach(([sd,ix])=>lay(sd,ix,'oil','油罐'))}break}
  case 'firewall':{sfx('fire');for(let k=0;k<5;k++){lay('e',k,'fire','',true)}log('敌方前排燃起一道火墙。');break}
  case 'apoc':{sfx('boss');[...B.e,B.cmd].forEach(x=>{if(x){addSt(x,'fear',1,true);addSt(x,'curse',2,true)}});log('天灾降临！');break}
  case 'judge':{sfx('heal');let n=0;B.p.forEach(u=>{if(u)n+=stN(u,'shield')+stN(u,'guard')+stN(u,'str')+(stN(u,'insp')?1:0)});const bonus=n;const d=hurt(T,8+bonus,{pierce:true,kind:'spell'});B.p.forEach(u=>{if(!u)return;for(const k of ['shield','guard','str']){if(u.st[k]){u.st[k]=Math.floor(u.st[k]/2);if(!u.st[k])delete u.st[k]}}delete u.st.insp});log(`天罚：友军身上 ${n} 层增益（加伤 ${bonus}${n>30?'，上限 30':''}）化为 ${d} 点天罚伤害${hdNote(d)}，击中 ${T.n}。代价：友军的护盾、格挡、力量减半，鼓舞消失。`);break}
  case 'harvest':{sfx('spell');const n=stN(T,'poison')+stN(T,'curse');const d=hurt(T,n*2,{pierce:true,kind:'spell'});log(`勾魂：${T.n} 身上 ${n} 层中毒与诅咒造成 ${d} 点伤害${hdNote(d)}。`);break}
  case 'rally':{sfx('battle');B.p.forEach(u=>{if(u){u.sick=false;addSt(u,'insp',1)}});log('战吼！所有友军本回合即可攻击，并受到鼓舞。');break}
  case 'plague':{sfx('spell');const n=2;B.e.forEach(u=>u&&addSt(u,'poison',n,true));log(`毒雾弥漫，所有敌方单位中毒（基础 ${n} 层，另有法印等加成）。`);break}
  case 'warbanner':{sfx('battle');B.p.forEach(u=>{if(!u)return;if(stN(u,'insp'))addSt(u,'str',3);else addSt(u,'insp',1)});log('不落战旗升起：受鼓舞的友军获得 3 层力量，其余友军受到鼓舞。');break}
  case 'dreadking':{sfx('boss');[...B.e,B.cmd].forEach(x=>{if(x){addSt(x,'fear',1,true);addSt(x,'curse',2,true)}});log('百鬼夜行，所有敌人陷入恐惧并被诅咒。');break}
  case 'sanct':{sfx('heal');B.p.forEach(u=>{if(u){addSt(u,'shield',1);addSt(u,'holy',1)}});S.hero.hp=Math.min(S.hero.maxHp,S.hero.hp+3);log('金光咒：所有友军获得 1 层护盾和辟邪，英雄回复 3 点生命。');break}
  case 'muster':{const ui=B.draw.map((c,k)=>[c,k]).filter(([c])=>CARDS[c].t==='unit'&&autoSlot(B.p,CARDS[c])>=0);const slots=[1];
   if(slots.length&&ui.length){const [uc,k]=pick(ui);B.draw.splice(k,1);const u=mkUnit(uc);u.cid=uc;const sl=autoSlot(B.p,u);B.p[sl]=u;applyEntry(u);sfx('summon');log(`援军：${u.n} 从后方赶到第 ${LN(sl)+1} 战线${RW(sl)?'后排':'前排'}。`);onSummon(u,sl)}else log('援军：牌库里没有兵种可以召唤，或者战线已满。');break}
 }
 rx.forEach(r=>{const [k,w,x,n]=r.split(':');if(k!=='sg')return;const al=B.p.filter(u=>u&&u.hp>0);let tg=[];if(w==='T')tg=T&&T!=='hero'?[T]:[];else if(w==='cmd')tg=[B.cmd];else if(w==='allies')tg=al;else if(w==='enemies')tg=B.e.filter(u=>u&&u.hp>0);else if(w==='lowest')tg=al.sort((p,q)=>p.hp/p.maxHp-q.hp/q.maxHp).slice(0,1);tg.forEach(u=>addSt(u,x,+n,!ST[x].g))});
 if(rbN){const [,x,w,what,nn]=rbR.split(':');const per=+nn*rbN;const al=B.p.filter(u=>u&&u.hp>0);let tg=[];if(w==='T')tg=T&&T!=='hero'?[T]:(T==='hero'?['hero']:[]);else if(w==='cmd')tg=[B.cmd];else if(w==='allies')tg=al;else if(w==='enemies')tg=B.e.filter(u=>u&&u.hp>0);else if(w==='enemiesc')tg=[...B.e.filter(u=>u&&u.hp>0),B.cmd];else if(w==='lowest')tg=al.sort((p,q)=>p.hp/p.maxHp-q.hp/q.maxHp).slice(0,1);else if(w==='hero')tg=['hero'];
  tg.forEach(u=>{if(u==='hero'){if(what==='heal')S.hero.hp=Math.min(S.hero.maxHp,S.hero.hp+per);return}if(!u||u.hp<=0&&!u.isCmd)return;if(what==='dmg')hurt(u,per,{kind:'spell'});else if(what==='heal')healU(u,per);else{const k=u.isCmd?'cmd':(u.uid=u.uid||(B.uidN=(B.uidN||0)+1));(B.rbNext=B.rbNext||[]).push({k,what,per,fp:!ST[what].g,src:c.n})}});log(`${c.n}：${ST[x].n} ×${rbN}，${ST[what]?`下回合开始时额外效果 ×${rbN}`:`额外效果 ×${rbN}`}。`)}
 if(rfOk){log(`${c.n}：${ST[discStatus(cid)].n}条件满足，费用 -1（只花了 ${payK} 点）。`)}
 if(c.up&&c.t==='spell'&&CARDS[baseOf(cid)].cost<=2){drawCards(2);log(`${c.n}：抽 2 张牌。`)}
 if(B.arcaneHit){B.arcaneHit=0;const es=B.e.filter(x=>x&&x.hp>0);if(es.length){const x=pick(es);addSt(x,'sunder',1,true);addSt(x,'poison',1,true);log(`法术专精：${x.n} 获得破甲和中毒。`)}}
 B.casting=false;cleanup();render();
}
function checkAwake(){const B=S.battle;if(!B)return;B.p.forEach(u=>{if(!u||u.hp<=0||u.awoke)return;
 if(u.ab==='dryad'&&stN(u,'regen')>=4)awaken(u,'再生充盈');
 if(u.ab==='druid'&&B.p.filter(x=>x&&x!==u&&x.hp>0&&stN(x,'regen')).length>=4)awaken(u,'林中生机勃勃');
 if(u.ab==='treant'&&stN(u,'guard')>=4)awaken(u,'树皮坚如铁石');
 if(u.ab==='ancientt'&&u.hp<=u.maxHp/2)awaken(u,'伤痕累累')})}
function cleanup(noEnd){const B=S.battle;let died=false;checkAwake();
 for(let pass=0;pass<6;pass++){let any=false;
  for(const side of ['e','p']){const row=side==='e'?B.e:B.p;
   for(let i=0;i<10;i++){const u=row[i];if(!u||u.hp>0)continue;if(!sfHas(side,i,'water')&&!sfHas(side,i,'ice')&&!sfHas(side,i,'swamp')){if(stN(u,'frozen')){sfPut(side,i,'water');log(`${u.n} 碎成冰水，所在格变成水。`)}else if(stN(u,'poison')>=3){sfPut(side,i,'swamp');log(`${u.n} 倒下，毒液让所在格变成毒沼。`)}}row[i]=null;any=died=true;
    log(side==='e'?`敌方 ${u.n} 被消灭。`:`你的 ${u.n} 阵亡${u.cid?'，这张牌进入弃牌堆':''}。`);if(side==='p'&&u.cid)B.disc.push(u.cid);
    if(side==='e'&&hasR('soul'))S.hero.hp=Math.min(S.hero.maxHp,S.hero.hp+1);
    if(side==='e'&&B.cmd&&B.cmd.hp>0){const mk=stN(u,'mark');if(mk){addSt(B.cmd,'mark',mk,false);log(`牵连：${u.n} 身上剩下的 ${mk} 层标记转到${B.cmd.n}身上。`)}}
    if(side==='p'){const rg=stN(u,'rage');const heir=B.p.filter(x=>x&&x!==u&&x.hp>0).sort((a,b)=>effAtk(b)-effAtk(a))[0];if(rg&&heir){addSt(heir,'rage',rg);log(`遗志：${u.n} 的 ${rg} 层狂怒全部传给了 ${heir.n}。`)}}
    B.deaths=B.deaths||{e:0,p:0};B.deaths[side]++;
    // 疫鬼 / 英灵: a dying unit hands half of each debuff (enemy side) or buff (your side) to its row neighbours.
    {if(auraOn(side==='e'?'aura contag':'aura legacy')){const ks=Object.keys(u.st||{}).filter(k=>ST[k]&&k!=='numb'&&k!=='awake'&&(side==='e'?!ST[k].g:ST[k].g)&&stN(u,k)>0);const nb=adj(row,i).filter(x=>x&&x.hp>0);
     if(ks.length&&nb.length){nb.forEach(x=>ks.forEach(k=>addSt(x,k,Math.ceil(stN(u,k)/2),side==='e')));log(`${side==='e'?'疫气':'遗泽'}：${u.n} 身上的${ks.map(k=>ST[k].n).join('、')}有一半传给了 ${nb.map(x=>x.n).join('、')}。`)}}}
    if(side==='p'){
     if((ABIL[baseOf(u.id)]||'').split('|').some(c=>c.trim()==='rise')){const s=mkUnit('nskel');B.p[i]=s;applyEntry(s);log(`亡者复苏：${u.n}倒下，一具白骨兵从尸骸中站了起来。`)}}
   }}
  if(!any)break}
 if(died)sfx('die');
 if(!noEnd)checkEnd();
}
function checkEnd(){const B=S.battle;if(B.over)return true;
 if(G.sim){if(B.cmd.hp<=0)B.over='win';else if(S.hero.hp<=0)B.over='lose';return !!B.over}
 if(B.cmd.hp<=0){B.over='win';busy=false;B.log.unshift('—— 胜利 ——');setTimeout(()=>{if(S.battle===B&&B.over==='win'){busy=false;render()}},G.fast?0:600);return true}
 if(S.hero.hp<=0){B.over='lose';busy=true;setTimeout(loseBattle,G.fast?0:600);return true}
 return false}
function debuffKinds(t){return Object.keys(t.st||{}).filter(isDebuff).length}
let BX=[];
function bonusVs(a,t){let b=0;BX=[];const add=(n,l)=>{if(n>0){b+=n;BX.push(`+ ${l} ${n}`)}};
 if(a.ab==='sword'){if(stN(t,'frozen'))add(effAtk(a)+stN(a,'guard'),'寒锋剑客打冰冻翻倍');add(stN(a,'guard'),'寒锋剑客格挡')}
 if(a.ab==='knight')add(2*debuffKinds(t),`虎豹骑克制 ${debuffKinds(t)} 种减益`);
 if(a.ab==='vamp')add(debuffKinds(t),`血僵克制 ${debuffKinds(t)} 种减益`);
 if(a.ab==='dknight'&&(stN(t,'weak')||stN(t,'fear')))add(4,'鬼将克制虚弱/恐惧');
 if(a.ab==='wolfr'&&(stN(t,'mark')||stN(t,'sunder')||stN(t,'poison')))add(2,'狼骑兵克制标记/破甲/中毒');
 if(a.ab==='cyclops')add(stN(t,'sunder'),'夸父再算一次破甲');
 if(a.ab==='frostw'&&stN(t,'frozen'))add(4,'冰蛟打冰冻');
 if(a.ab==='xbow'&&stN(t,'frozen'))add(3,'元戎寒弩打冰冻');
 if(a.ab==='mking'&&stN(t,'frozen'))add(effAtk(a),'冰夷打冰冻翻倍');
 if(a.ab==='rgolem')add(stN(a,'guard'),'偃师傀儡格挡');
 if(a.ab==='elfarch'&&stN(t,'mark'))add(2,'猎户打标记');
 if(a.ab==='fwolf'&&stN(t,'poison'))add(2,'林狼打中毒');
 if(!a.mon)rxOf(a.cid||a.id).forEach(r=>{const [k,x,n]=r.split(':');if(k==='pv'&&stN(t,x))add(+n,`克制${ST[x].n}`);if(k==='pb'&&stN(a,x))add(+n,`自身${ST[x].n}`);if(k==='ps'&&stN(a,x))add(stN(a,x)*n,`自身${ST[x].n}`);if(k==='gc'){const c=[...B_e(),S.battle.cmd].filter(y=>y&&stN(y,x)).length;add(c*n,`全场${ST[x].n} ${c} 个`)}if(k==='gca'){const c=S.battle.p.filter(y=>y&&y!==a&&y.hp>0&&stN(y,x)).length;add(c*n,`全场${ST[x].n}友军 ${c} 个`)}});
 if(!a.mon){if(stN(a,'str')&&stN(t,'sunder')&&rxOn('破城之计'))add((stN(t,'sunder')),'破城之计');if(stN(a,'insp')&&stN(t,'fear')&&rxOn('乘胜之计'))add(3,'乘胜之计');if(stN(a,'holy')&&stN(t,'curse')&&rxOn('天诛之计'))add((2*stN(t,'curse')),'天诛之计');if(stN(a,'str')&&stN(t,'weak')&&rxOn('恃强之计'))add((stN(a,'str')),'恃强之计')}
 if(a.ab==='ancientt'){const r=S.battle.p.reduce((n,x)=>n+(x&&x.hp>0?stN(x,'regen'):0),0);add(r,'建木汲取再生')}
 return b}
function onHit(a,t,side,i){const B=S.battle;
 if(side==='p'&&t&&!a.mon){
  if(a._rg&&stN(t,'burn')&&rxOn('怒火之计')){const n=(a._rg);addSt(t,'burn',n,true);log(`怒火之计：${a.n} 的狂怒让 ${t.n} 的燃烧 +${n}。`)}
  if(stN(a,'guard')&&a._fz&&t.hp>0&&rxOn('寒铁之计')){addSt(t,'frozen',1,true);log(`寒铁之计：${a.n} 让 ${t.n} 冰冻 +1。`)}
  if(stN(a,'regen')&&stN(t,'poison')&&a.hp>0&&rxOn('汲毒之计')){const v=healU(a,(stN(t,'poison')));if(v)log(`汲毒之计：${a.n} 回复 ${v} 点生命。`)}
  if(stN(a,'shield')&&a._mk&&a.hp>0&&rxOn('借势之计')){addSt(a,'shield',1);log(`借势之计：${a.n} 获得 1 层护盾。`)}
  if(t.hp>0||t.isCmd)rxOf(a.cid||a.id).forEach(r=>{const [k,x,n]=r.split(':');if(k==='ga')addSt(t,x,+n,true)});
  rxOf(a.cid||a.id).forEach(r=>{const [k,x,y,n]=r.split(':');if(k==='po'&&stN(t,x)&&a.hp>0)addSt(a,y,+n)});
  const sp=stN(a,'splash')?1:0;if(sp&&!t.isCmd&&a.hp>0){const ix=B.e.indexOf(t);if(ix>=0){const full=a._rg>0&&rxOn('横扫之计');const atk=effAtk(a);const dmg=full?atk:Math.ceil(atk/2);
   adj(B.e,ix).filter(x=>x&&x!==t&&x.hp>0).forEach(x=>{const burning=stN(x,'burn')>0;const d=hurt(x,dmg,{src:a});log(`溅射：${a.n} 波及 ${x.n}，造成 ${d} 点伤害${hdNote(d)}${full?'（横扫之计，全额）':''}。`);
    if(x.hp>0){rxOf(a.cid||a.id).forEach(r=>{const [k,y,n]=r.split(':');if(k==='ga')addSt(x,y,+n,true)});if(B.fireTurn)addSt(x,'burn',1,true);if(burning&&rxOn('燎原之计')){addSt(x,'burn',1,true);log(`燎原之计：${x.n} 的燃烧 +1。`)}}})}}
 }
 if(side==='p'&&t){switch(a.ab){
  case 'elfarch':if(!a.awoke&&a._mk)awaken(a,'射中带标记的目标');break;
  case 'elfking':if(a._mk)awaken(a,'射中带标记的目标');break;
  case 'whelp':if(stN(a,'insp')){addSt(a,'str',2);log('虬龙在鼓舞中成长，获得 2 层力量。')}break;
  case 'axeman':if(a._sd){addSt(a,'guard',1);log('斧手砍进破甲处，自身获得 1 层格挡。')}break;
  case 'unicorn':if(stN(a,'insp'))awaken(a,'在鼓舞中冲锋');if(a._mk){B.p.forEach(x=>{if(x){addSt(x,'regen',1);if(a.awoke)addSt(x,'shield',1)}});log(`麒麟的光辉让所有友军获得 1 层再生${a.awoke?'和护盾':''}。`)}break;
  case 'ancientred':if(a._bn&&!t.isCmd){const d=hurt(B.cmd,2*a._bn,{pierce:true,kind:'spell'});log(`烛龙的烈焰顺势烧向${B.cmd.n}，造成 ${d} 点伤害${hdNote(d)}。`)}break;
 }}if(side==='p'&&a.ab==='hunterk'&&a._mk&&t&&!t.isCmd){a._mk=false;const d=hurt(B.cmd,effAtk(a)+stN(B.cmd,'sunder'),{kind:'spell'});log(`射雕手顺势射向${B.cmd.n}，造成 ${d} 点伤害${hdNote(d)}。`)}if(!t||(t.hp<=0&&!t.isCmd))return;
 if(side==='e'){const h=MON[a.id]&&MON[a.id].hit;if(h&&!t.isCmd)addSt(t,h[0],h[1],false);return}
 const foes=B.e;
 switch(a.ab){
  case 'archer':addSt(t,'mark',1,true);break;
  case 'nskel':if(stN(t,'curse')){log('白骨兵攻击被诅咒的目标，诅咒 +1。');addSt(t,'curse',1,true)}break;
  case 'zombie':if(stN(t,'poison')){log('毒尸攻击中毒的目标，中毒 +2。');addSt(t,'poison',2,true)}else addSt(t,'poison',1,true);break;
  case 'nlich':{const p=stN(t,'poison');if(p&&!t.isCmd){adj(foes,foes.indexOf(t)).forEach(x=>addSt(x,'poison',p,true));log(`蛊师让 ${t.n} 的中毒扩散到两侧。`)}break}
  case 'ngob':if(stN(t,'burn')){log('羌兵攻击燃烧的目标，燃烧 +1。');addSt(t,'burn',1,true)}break;
  case 'orcth':addSt(t,'sunder',1,true);break;
  case 'magma':addSt(t,'burn',3,true);break;
  case 'firedrake':addSt(t,'burn',a._bn?2:1,true);break;
  case 'frostw':if(stN(t,'frozen'))addSt(t,'sunder',2,true);break;
  case 'djinn':if(!t.isCmd){const ix=foes.indexOf(t);const l=ix%5;const near=[occ(foes,l,ix<5?1:0)].filter(x=>x&&x!==t&&x.hp>0);const dmg=a._rg>0?effAtk(a):Math.ceil(effAtk(a)/2);near.forEach(x=>{const d=hurt(x,dmg,{src:a});log(`沙暴卷向 ${x.n}，造成 ${d} 点伤害${hdNote(d)}。`)})}break;
  case 'bronzed':if(stN(a,'shield')&&!t.isCmd){const ix=foes.indexOf(t);const half=Math.ceil(effAtk(a)/2);adj(foes,ix).forEach(x=>{const d=hurt(x,half,{src:a});log(`应龙的余波扫到 ${x.n}，造成 ${d} 点伤害${hdNote(d)}。`)})}break;
  case 'greendr':{addSt(t,'poison',2,true);dblNext(t,'poison','毒蛟');break}
  case 'mking':if(a._fz)addSt(t,'frozen',1,true);break;
  case 'fwolf':if(a.awoke)addSt(t,'poison',1,true);break;
  case 'elfarch':if(a.awoke)addSt(t,'mark',1,true);break;
  case 'behemoth':{const b=stN(t,'burn');if(b){delete t.st.burn;const d=hurt(t,b*3,{pierce:true,kind:'spell'});log(`饕餮引爆燃烧，额外造成 ${d} 点伤害${hdNote(d)}。`)}break}
  case 'warhound':case 'archmage':addSt(t,'mark',1,true);break;
  case 'merc':addSt(t,'sunder',1,true);break;
  case 'viper':addSt(t,'poison',3,true);break;
  case 'sprite':case 'fgiant':addSt(t,'frozen',1,true);break;
  case 'brazier':case 'elemental':addSt(t,'burn',1,true);break;
  case 'hexer':addSt(t,'curse',1,true);break;
  case 'assassin':addSt(t,'fear',1,true);addSt(t,'curse',1,true);break;
  case 'alchem':addSt(t,'poison',1,true);addSt(t,'burn',1,true);break;
  case 'berserk':addSt(t,'sunder',1,true);break;
  case 'witch':addSt(t,'weak',2,true);addSt(t,'poison',1,true);break;
  case 'scout':addSt(t,'mark',1,true);addSt(t,'sunder',1,true);break;
  case 'nightm':addSt(t,'fear',1,true);addSt(t,'weak',2,true);addSt(t,'curse',1,true);break;
 }
 if(a.fireBurn||(side==='p'&&S.battle.fireTurn))addSt(t,'burn',1,true);
}
async function attackWith(a,side,i){const B=S.battle;
 if(stN(a,'numb')){thaw(a);log(`${a.n} 冻僵了，这回合无法攻击。`);render();await sleep(200);return}
 const n=stN(a,'swift')||(a.ab==='griffin'&&stN(a,'insp'))?2:1;
 for(const l of lanesOf(a,i))for(let k=0;k<n;k++){const row=side==='p'?B.p:B.e;if(row[i]!==a||a.hp<=0||B.over)break;await strike(a,side,i,l)}
}
async function strike(a,side,i,lane){
 const B=S.battle;const foes=side==='p'?B.e:B.p;if(lane===undefined)lane=LN(i);
 let t=a.flying?occ(foes,lane,1):(occ(foes,lane,0)||occ(foes,lane,1));
 if(a.flying&&t&&occ(foes,lane,0))log(`${a.n} 飞越前排，直扑后排的 ${t.n}。`);

 let rageUsed=stN(a,'rage');a._rg=rageUsed;let atk=effAtk(a);a.lunge=a.ranged?'shoot':(side==='p'?'up':'down');B.lungeAt=Date.now();if(t)t.tgt=1;else if(side==='e')B.heroTgt=1;else B.cmd.tgt=1;render();await sleep(220);
 if(!t){
  if(side==='p'){const ap=atkParts(a);a._mk=!!stN(B.cmd,'mark');a._fz=!!stN(B.cmd,'frozen');a._sd=!!stN(B.cmd,'sunder');a._bn=stN(B.cmd,'burn');atk+=bonusVs(a,B.cmd);const bx=BX;const d=hurt(B.cmd,atk,{pierce:a.ab==='behemoth',src:a});log(`${a.n} 攻击${B.cmd.n}：${[...ap,...bx,...HD].join(' ').replace(/ ，/g,'，')}，造成 ${d} 点伤害。`);if(!a.ranged&&B.cmd.hp>0&&a.hp>0){if(stN(B.cmd,'fear')||stN(B.cmd,'numb'))log(`${B.cmd.n}因${stN(B.cmd,'fear')?'恐惧':'冻僵'}没有反击。`);else{const rd=hurt(a,cmdCounter(),{});log(`${B.cmd.n}反击 ${a.n}，造成 ${rd} 点伤害${a.hp<=0?'，击杀':''}。`)}}surfHit(a,B.cmd,side,['e',lane+5]);onHit(a,B.cmd,side,i);if(a.drain&&d>0){const v=healU(a,d);if(v)log(`${a.n} 吸血回复 ${v} 点。`)}}
  else{const ap=atkParts(a);if(B.etac==='flank'){atk=Math.ceil(atk*1.5);ap.push('× 1.5 包抄')}const hd=hitHero(B,atk);log(`敌方 ${a.n} ${a.flying?'飞越战线':'面前的战线是空的'}，直接攻击你的英雄：${ap.join(' ')}${B.hsun?` + 英雄破甲 ${B.hsun}`:''}，造成 ${hd} 点伤害。`);if(!a.ranged&&S.hero.hp>0&&a.hp>0){const rd=hurt(a,heroCounter(),{});log(`你的英雄反击 ${a.n}，造成 ${rd} 点伤害${a.hp<=0?'，击杀':''}。`)}if(B.etac==='flank'){addSt(a,'mark',1,false);log(`${a.n} 包抄时露出破绽（包抄的弱点）。`)}if(a.drain)healU(a,atk)}
 }else{
  const ap=atkParts(a);let bx=[];if(side==='p'){atk+=bonusVs(a,t);bx=BX;a._mk=!!stN(t,'mark');a._fz=!!stN(t,'frozen');a._sd=!!stN(t,'sunder');a._bn=stN(t,'burn')}
  const d=hurt(t,atk,{pierce:a.ab==='behemoth'||(a.ab==='golddr'&&stN(a,'str')>0),src:a});
  log(`${side==='p'?'':'敌方 '}${a.n} 攻击 ${t.n}：${[...ap,...bx,...HD].join(' ').replace(/ ，/g,'，')}，造成 ${d} 点伤害${t.hp<=0?'，击杀':''}。`);
  if(a.drain&&d>0){const v=healU(a,d);if(v)log(`${a.n} 吸血回复 ${v} 点。`)}
  if(side==='p'&&a.ab==='fwolf'&&t.hp<=0&&!t.isCmd)awaken(a,'击杀敌人');
  surfHit(a,t,side);
  onHit(a,t,side,i);
  const tFront=foes.indexOf(t)>-1&&foes.indexOf(t)<5;if(t.hp>0&&!t.isCmd&&a.hp>0&&a.ranged)log(`${t.n} 没有反击：远程攻击不受反击。`);if(!a.ranged&&t.hp>0&&foes.indexOf(t)>-1){const why=stN(t,'fear')?'恐惧':stN(t,'numb')?'冻僵':(side==='e'&&B.tactic==='wall')?'铁壁阵':(side==='p'&&B.etac==='fortify')?'坚守（只顾防守）':'';
   if(why)log(`${t.n} 因${why}没有反击。`);
   else{const ra=effAtk(t)+(t.ab==='pike'?stN(t,'shield'):0)+(t.ab==='irong'?stN(t,'shield')+stN(t,'guard'):0)+(t.ab==='treant'&&t.awoke?stN(t,'guard'):0);if(ra>0){const rp=atkParts(t);if(t.ab==='pike'&&stN(t,'shield'))rp.push(`+ 寒甲枪兵护盾 ${stN(t,'shield')}`);if(t.ab==='irong'&&(stN(t,'shield')+stN(t,'guard')))rp.push(`+ 玄甲卫甲盾 ${stN(t,'shield')+stN(t,'guard')}`);const rd=hurt(a,ra,{src:t});if(t.ab==='pike'&&stN(t,'shield')&&a.hp>0){addSt(a,'frozen',1,true);log(`寒甲枪兵的盾面结霜，${a.n} 被冻住。`)}log(`${t.n} 反击 ${a.n}：${[...rp,...HD].join(' ').replace(/ ，/g,'，')}，造成 ${rd} 点伤害${a.hp<=0?'，击杀':''}。`);if(t.drain&&rd>0)healU(t,rd)}}}
 }
 if(rageUsed&&!a.mon&&a._mk&&rxOn('血债之计')){rageUsed=0;log(`血债之计：${a.n} 的狂怒没有清空。`)}
 if(rageUsed&&a.st.rage){a.st.rage-=rageUsed;if(a.st.rage<=0)delete a.st.rage}
 sfx('hit');render();await sleep(480);
 if(a&&a.hp>0)slipOnIce(a);
 [...B.e,...B.p].forEach(u=>u&&(u.fx=0,u.lunge=null,u.tgt=0));B.cmd.fx=0;B.cmd.tgt=0;B.heroTgt=0;B.heroFx=0;
 cleanup();
}
// Every hit an enemy lands on your hero is raised by the hero's sunder, which grows each time your draw pile is reshuffled.
function hitHero(B,d){const x=B.hsun||0;d+=x;S.hero.hp-=d;B.heroFx=(B.heroFx||0)+d;B.heroFxAt=Date.now();return d}
const hsunNote=B=>B.hsun?`（含破甲 ${B.hsun}）`:'';
// Ordinary commanders shoot your hero every second enemy turn (fear or freezing stops one volley); the damage grows every four turns.
const shotDmg=B=>(S.ch>0?3:2)+Math.floor(B.turn/4);
function bossDmg(B){const bp=CH().boss;return bp.dmg+Math.floor(B.turn/4)}
async function bossPower(B){
 const bp=CH().boss;const c=B.cmd;
 if(stN(c,'numb')){log(`${bp.n}冻僵了，这回合没有施放技能。`);return}

 castBanner(B,{bolt:'🌾',raise:'💀',inferno:'🔱'}[bp.power]||'✨',`${bp.n}施放「${{bolt:'天雷',raise:'死亡之触',inferno:'方天画戟'}[bp.power]||'技能'}」`);render();await sleep(900);
 const dmg=bossDmg(B);const cr=0;
 const allU=()=>[...new Set(B.p.filter(u=>u&&u.hp>0))].forEach(u=>hurt(u,dmg,{kind:'power'}));
 if(bp.power==='bolt'){const hd=hitHero(B,dmg);allU();log(`${bp.n}降下天雷，你的英雄受到 ${hd} 点伤害${hsunNote(B)}，场上每个单位受到 ${dmg} 点${cr?`（诅咒抵消了 ${cr} 点）`:''}。`)}
 else if(bp.power==='raise'){const hd=hitHero(B,dmg);allU();log(`${bp.n}的死亡之触让你的英雄受到 ${hd} 点伤害${hsunNote(B)}，场上每个单位受到 ${dmg} 点${cr?`（诅咒抵消了 ${cr} 点）`:''}。`);if(B.turn%2)return;const sk=mkUnit('skel',1);const i=autoSlot(B.e,sk);if(i>=0){B.e[i]=sk;eSpawn(B,sk);log(`${bp.n}在第 ${LN(i)+1} 战线${RW(i)?'后排':'前排'}唤起了一具骸骨兵。`)}}
 else if(bp.power==='inferno'){const hd=hitHero(B,dmg);allU();log(`${bp.n}挥动方天画戟，你的英雄受到 ${hd} 点伤害${hsunNote(B)}，场上每个单位受到 ${dmg} 点${cr?`（诅咒抵消了 ${cr} 点）`:''}。`)}
 sfx('fire');render();await sleep(400);B.p.forEach(u=>u&&(u.fx=0));cleanup();
}
async function endTurn(){
 const B=S.battle;if(busy||B.over||!B.tactic)return;dropSkillCards(B);busy=true;B.carry=canStore(B)?Math.min(CARRY_MAX,Math.floor(B.en/2)):0;if(B.carry)log(`留下 ${B.carry} 点粮草到下回合。`);B.selCard=null;B.burnOnly=false;clearFx();
 {const keep=[];if(B.keep){const idx=B.hand.map((c,k)=>k).sort((a,b)=>CARDS[B.hand[b]].cost-CARDS[B.hand[a]].cost).slice(0,B.keep);idx.forEach(k=>keep.push(B.hand[k]));B.disc.push(...B.hand.filter((c,k)=>!idx.includes(k)));B.keep=0;if(keep.length)log(`伏兵计：保留了 ${keep.map(c=>CARDS[c].n).join('、')}。`)}else B.disc.push(...B.hand);B.hand=[];B.kept=keep}render();await sleep(150);
 for(let i=0;i<10;i++){const u=B.p[i];if(u&&!u.sick&&!u.acted&&effAtk(u)>0&&(i<5||u.ranged||u.flying)){await attackWith(u,'p',i);if(B.over)return}}
 B.p.forEach(u=>{if(u)u.acted=0});
 tickTurns(B.p);
 surfStand('e');{const hp0=[...B.e,B.cmd].map(x=>x?x.hp:0);[...B.e,B.cmd].forEach(dotTick);if(!G.sim&&[...B.e,B.cmd].some((x,i)=>x&&x.hp<hp0[i])){render();await sleep(650)}}if(B.etac==='shieldwall')B.e.forEach(u=>u&&addSt(u,'shield',2));if(B.etac==='siege'&&!B.boss){if(stN(B.cmd,'numb')){thaw(B.cmd);log(`${B.cmd.n}冻僵了，没有放箭。`)}else if(stN(B.cmd,'fear'))log(`${B.cmd.n}陷入恐惧，没有放箭。`);else{const hd=hitHero(B,B.turn);log(`围城：${B.cmd.n}放箭，你的英雄受到 ${hd} 点伤害${hsunNote(B)}。`);addSt(B.cmd,'mark',1,false);log(`${B.cmd.n}放箭后露出破绽（围城的弱点）。`)}}if(B.etac==='cleanse')[...B.e,B.cmd].forEach(u=>{if(!u||!u.st)return;let cut=0;for(const k of ['burn','poison','curse','sunder'])if(u.st[k]){const n=u.st[k];u.st[k]=Math.floor(n/2);cut+=n-u.st[k];if(!u.st[k])delete u.st[k]}if(cut){log(`${u.n} 净化了 ${cut} 层减益。`);if(cut>=3){if(!u.isCmd)addSt(u,'weak',2,false);addSt(u,'fear',2,false);log(`${u.n} 净化耗神，${u.isCmd?'陷入恐惧':'虚弱又恐惧'}（净化的弱点）。`)}}});cleanup();if(B.over)return;
 if(B.boss){await bossPower(B);if(B.over)return}
 else if(B.etac!=='siege'&&B.turn%2===0){if(stN(B.cmd,'numb'))log(`${B.cmd.n}冻僵了，没有放冷箭。`);else if(stN(B.cmd,'fear'))log(`${B.cmd.n}陷入恐惧，没有放冷箭。`);else{const hd=hitHero(B,shotDmg(B));log(`${B.cmd.n}放冷箭，你的英雄受到 ${hd} 点伤害${hsunNote(B)}。`);if(checkEnd())return}}
 advance(B.e,'e');
 for(let i=0;i<10;i++){const u=B.e[i];if(u&&!u.sick&&!u.acted&&effAtk(u)>0&&(i<5||u.ranged||u.flying)){await attackWith(u,'e',i);if(B.over)return}}
 // Enemy units also wait: one that arrives (or starts the battle) on the field sits out the next enemy attack, unless it has charge.
 B.e.forEach(u=>{if(u){u.sick=false;u.acted=0}});
 // A frozen-stiff commander loses its turn once and then thaws (3 frozen are used up), like any unit.
 deploy(B,0);if(B.castFx&&Date.now()-B.castFx.at<500){render();await sleep(1100)}
 if(stN(B.cmd,'numb')&&B._thawT!==B.turn){thaw(B.cmd);log(`${B.cmd.n}冻僵了一回合，消耗 3 层冰冻。`)}
 tickTurns([...B.e,B.cmd]);
 if(B.boss&&!B.loopSeq&&!B.reserve.length&&B.turn%3===0&&B.pool.length){const nu=mkUnit(B.pool[(B.turn/3)%B.pool.length],1);const i=autoSlot(B.e,nu);if(i>=0){B.e[i]=nu;eSpawn(B,nu);log(`${B.cmd.n}召来援军：${nu.n} 进入第 ${LN(i)+1} 战线${RW(i)?'后排':'前排'}。`)}}
 if(checkEnd())return;
 busy=false;startTurn();
}
// After a won battle the hero recovers half of the health it is missing, so a light loss heals almost fully and a heavy one does not.
function winBattle(){
 const B=S.battle;const o=S.objs.find(x=>x.id===B.obj);
 const lost=Math.max(0,(B.hpStart??S.hero.hp)-S.hero.hp);const sc=scOf(B);const rec={n:o.name,turns:B.turn,par:B.par??null,hp:lost,dealt:sc.dealt,maxHit:sc.maxHit,maxLine:sc.maxLine||'',maxTurn:sc.maxTurn||0,kills:sc.kills,lostU:sc.lost,combos:sc.combos,cards:B.total||0,auto:!!B.autoUsed};
 S.scores=S.scores||{};(S.scores[S.ch]=S.scores[S.ch]||[]).push(rec);S.hero.hp=Math.max(1,S.hero.hp);const heal=Math.ceil((S.hero.maxHp-S.hero.hp)/2);S.hero.hp+=heal;const healTxt=`战后恢复 ${heal} 点生命，现在 ${S.hero.hp}/${S.hero.maxHp}。`;mlog(healTxt);busy=false;
 const pow=armyOf(o).reduce((s,u)=>s+MON[u].atk+MON[u].hp,0);
 o.gone=1;S.hero.x=o.x;S.hero.y=o.y;reveal();
 S.battle=null;sfx('win');
 if(o.boss){S.cleared=[...(S.cleared||[]),S.ch];S.pending=[];modal=null;
  if(S.ch===1&&!S.deck.includes('djinn')){S.deck.push('djinn');toast('张让倒下，被他封在宫中的黄风大王重获自由，加入你的队伍！（中立卡，会带入之后的每一章）')}
  if(S.ch===0&&!S.deck.includes('titan')){S.deck.push('titan');toast('张角倒下，被他锁在山中的石敢当挣脱了锁链，加入你的队伍！（中立卡，会带入之后的每一章）')}
  if(S.ch<CHAPTERS.length-1){S.screen='chapter';S.chSel={f:S.faction,vets:[],nvets:[]};save();render();return}
  S.screen='end';S.result='win';save();render();return}
 S.screen='map';
 let gold=Math.round(goldK()*pow/10)*10;if(hasR('ring'))gold=Math.round(gold*1.5);const xp=FIGHT_XP[S.ch]+(o.elite?5:0);S.gold+=gold;
 let relicTxt=o.elite?gainRelic('elite'):'';
 if(o.elite){const lg=Object.keys(CARDS).filter(c=>CARDS[c].legend&&CARDS[c].f===S.faction&&!S.deck.includes(c));if(lg.length&&rnd()<0.6){const c=pick(lg);S.deck.push(c);relicTxt+=`<br><b>新卡</b>「${CARDS[c].n}」加入牌组：${CARDS[c].ef||CARDS[c].txt}`}}
 mlog(`在${o.name}击败了${foeName(o)}，获得 ${gold} 金币和 ${xp} 经验。`);
 const giveCards=o.elite||rnd()<0.4;S.pending.push({reward:{healTxt,score:rec,gold,xp,cards:giveCards?draftCards(3,o.elite?'elite':'battle'):[],relic:relicTxt,skipGold:40+20*S.ch}});
 checkQuests(true);
 gainXp(xp,true);
 save();modal=null;nextPending();
}
function loseBattle(){
 busy=false;sfx('lose');
 if(S.final||!(S.lives>0)){S.battle=null;S.screen='end';S.result='lose';modal=null;render();return}
 S.lives--;if(S.lives<=0){const pi=(S.relics||[]).indexOf('phoenix');if(pi>=0)S.relics.splice(pi,1)}S.battle=null;S.screen='map';
 const t=S.objs.find(o=>o.type==='town');S.hero.x=t.x;S.hero.y=t.y;S.hero.hp=S.hero.maxHp;S.hero.mp=0;reveal();
 showDialog({t:'复活',lines:[['旁白',`你的军队溃散了，凤凰翎燃起火焰，英雄在城堡中复活，生命回满，羽毛化为了灰烬。${S.lives>0?`剩余复活机会：${S.lives} 次。`:'复活机会已经用完了。'}`]]});
}
function retreat(){if(busy||S.final)return;modal=null;S.battle=null;S.screen='map';const lost=Math.floor(S.gold/4);S.gold-=lost;S.hero.hp=Math.max(1,S.hero.hp-5);toast(ally(`{you}暂且撤兵，乱军中丢了 ${lost} 金币。`));render()}

/* ================= CHAPTER / END ================= */
// Golf-style grading: only the number of turns against par counts; the rest is statistics.
const GRADES=[[-30,'天下无双'],[-29,'千古一帅'],[-28,'惊天动地'],[-27,'震古烁今'],[-26,'旷世奇功'],[-25,'前无古人'],[-24,'冠绝古今'],[-23,'用兵如神'],[-22,'盖世无双'],[-21,'一骑当千'],[-20,'决胜千里'],[-19,'运筹帷幄'],[-18,'神机妙算'],[-17,'攻无不克'],[-16,'战无不胜'],[-15,'威震华夏'],[-14,'威震四方'],[-13,'叱咤风云'],[-12,'气吞山河'],[-11,'锐不可当'],[-10,'势不可当'],[-9,'所向披靡'],[-8,'不世之功'],[-7,'雷霆万钧'],[-6,'风卷残云'],[-5,'摧枯拉朽'],[-4,'势如破竹'],[-3,'神速'],[-2,'迅捷'],[-1,'领先'],[0,'标准'],[99,'稍慢']];
const gradeOf=d=>GRADES.find(([x])=>d<=x)[1];
const diffTxt=d=>d===0?'±0':(d>0?'+':'')+d;
// After a fight another hero of your faction comments on the result: allies always address the player as 将军,
// never as 主公; 将军. The grade itself still comes only from turns against par.
// The ally who speaks is the one fighting beside you in that battle (or the most recent one);
// only before any battle ally has appeared does a general of your own faction speak.
// Allies address the hero by surname, e.g. 关将军 (compound surnames such as 夏侯 and 诸葛 kept whole).
const FU2=['夏侯','诸葛','司马','公孙','皇甫','太史','欧阳','上官','东方','南宫','令狐','慕容','尉迟','长孙','宇文','司徒','淳于','钟离'];
function youName(){const n=heroName&&heroName();if(!n)return '将军';const f=FU2.find(x=>n.startsWith(x))||n[0];return f+'将军'}
function critic(name){const hs=HEROES[S.faction]||[];const me=curHero();const you=youName();
 const st=name?STORY[name]:null;const a=(st&&st.ally)||S.lastAlly;if(a&&(!me||a!==me.n))return {n:a,you};
 if(!me||hs.length<2)return null;const lord=hs[0];return me.id===lord.id?{n:hs[1].n,you}:{n:lord.n,you}}
// One line per grade; every step under par has its own grade and line, and over par shares one gentle line.
const CRIT={'天下无双':'约好 {p} 回合，{you}只用 {t} 回合便定了乾坤！快了整整 {a} 回合，天下再无人能出其右。',
 '千古一帅':'{p} 回合的约定，{you} {t} 回合就收了兵。快了 {a} 回合，千古以来，未见如此主帅。',
 '惊天动地':'约好 {p} 回合，{you}只用 {t} 回合！提前 {a} 回合，这一仗惊天动地，敌军至今回不过神。',
 '震古烁今':'说好 {p} 回合，{you} {t} 回合就打完了。快出 {a} 回合，此战震古烁今。',
 '旷世奇功':'{p} 回合的仗，{you}只打了 {t} 回合，快了 {a} 回合。这是旷世奇功，末将要记进军史。',
 '前无古人':'约好 {p} 回合，{you}只用 {t} 回合！提前 {a} 回合，前无古人。',
 '冠绝古今':'{p} 回合的约定，{you}快了 {a} 回合，{t} 回合便收兵。冠绝古今，末将心服口服。',
 '用兵如神':'约好 {p} 回合，{you} {t} 回合就破了敌阵！快了 {a} 回合，用兵如神。',
 '盖世无双':'{you}只用 {t} 回合，比约定的 {p} 回合快了 {a} 回合，盖世无双！',
 '一骑当千':'约好 {p} 回合，{you} {t} 回合便杀穿敌阵，快了 {a} 回合。一骑当千，不过如此。',
 '决胜千里':'快了 {a} 回合！约定 {p} 回合的仗，{you} {t} 回合就决出了胜负。',
 '运筹帷幄':'约好 {p} 回合，{you}只用 {t} 回合。快了 {a} 回合，运筹帷幄，滴水不漏。',
 '神机妙算':'{p} 回合的仗，{you} {t} 回合拿下，快了 {a} 回合。每一步都在{you}算中。',
 '攻无不克':'约好 {p} 回合，{you}只用 {t} 回合，快了 {a} 回合。攻无不克！',
 '战无不胜':'{you} {t} 回合收兵，比约定的 {p} 回合快了 {a} 回合。跟着{you}，弟兄们只知道赢。',
 '威震华夏':'约好 {p} 回合，{you}只用 {t} 回合！快了 {a} 回合，这一仗的名声要传遍天下了。',
 '威震四方':'快了 {a} 回合！约定 {p} 回合，{you} {t} 回合便收兵，威震四方。',
 '叱咤风云':'约好 {p} 回合，{you} {t} 回合就拿下了，快了 {a} 回合。{you}叱咤风云，敌将望风而逃。',
 '气吞山河':'{p} 回合的约定，{you}提前 {a} 回合完成。{t} 回合气吞山河！',
 '锐不可当':'约好 {p} 回合，{you}只用 {t} 回合，快了 {a} 回合。锋芒所向，锐不可当。',
 '势不可当':'说好 {p} 回合，{you} {t} 回合便破敌，整整快了 {a} 回合，势不可当！',
 '所向披靡':'约好 {p} 回合，{you}快了 {a} 回合，{t} 回合就收兵。所向披靡！',
 '不世之功':'约好 {p} 回合，{you}只用了 {t} 回合！此战必载入史册。',
 '雷霆万钧':'约定 {p} 回合，{you}竟提前整整 {a} 回合！一出手便如雷霆，敌军连阵脚都没站稳。',
 '风卷残云':'约好 {p} 回合，{you} {t} 回合便横扫敌阵，真如风卷残云。',
 '摧枯拉朽':'约定 {p} 回合，{you}只用了 {t} 回合。敌军在{you}面前如枯木朽株，一推即倒。',
 '势如破竹':'约好 {p} 回合，{you}只用了 {t} 回合！一路势如破竹，将士们士气大振。',
 '神速':'约定 {p} 回合，{you} {t} 回合就收兵了。兵贵神速，莫过于此！',
 '迅捷':'比约定的 {p} 回合早了两回合，{you}调度得当，将士们都看在眼里。',
 '领先':'比约定的 {p} 回合还早一回合，{you}稳中求快。',
 '标准':'{p} 回合，正合约定，{you}守信如山。',
 '稍慢':'此战已胜，{you}辛苦了。下一战再从容些便好。'};
// Before the fight the same ally names the par, so the rating afterwards has something to refer back to.
// A short line in the voice of the ally who comments on fights; {you} is how they address the player.
function ally(t){const c=S&&critic();return c?`${c.n}：${t.replace(/\{you\}/g,c.you)}`:t.replace(/\{you\}/g,'将军')}
function parCall(B){const c=critic(B.name);if(B.par==null)return '';const ls=['我们约好，{p} 回合之内拿下此地。','说定了，{you}：{p} 回合之内破敌。','军中已立下约定，{p} 回合拿下这一仗。'];
 const tx=ls[B.obj%ls.length].replace(/\{p\}/g,B.par).replace(/\{you\}/g,c?c.you:'将军');return c?`<span class="speaker nb">${esc(c.n)}：</span>${esc(tx)}`:esc(tx)}
// The line under the battlefield after a win, spoken by the same ally who grades the fight.
function winCall(B){const c=critic(B.name);const ls=['敌军溃散了！{you}可以先看看战报，再去清点战利品。','此战已定。{you}不妨回顾一下战局，再收拾战利品。','赢了！弟兄们正在打扫战场，{you}可以先看看战报。'];
 if(!c)return '胜利！可以先看看战报和战场';return `<span class="speaker nb">${esc(c.n)}：</span>${esc(ls[B.turn%ls.length].replace(/\{you\}/g,c.you))}`}
function critLine(g,t,a,p,name){const c=critic(name);if(!c)return '';const tx=(t===1&&a>0?'约好 {p} 回合，{you}一个回合便定了胜负！古往今来，闻所未闻。':CRIT[g]).replace(/\{p\}/g,p).replace(/\{you\}/g,c.you).replace(/\{t\}/g,t).replace(/\{a\}/g,a);
 return `<div class="story" style="margin:6px 0"><p><span class="speaker nb">${esc(c.n)}：</span>${esc(tx)}</p></div>`}
function scoreHTML(r){const has=r.par!=null;const d=has?r.turns-r.par:0;
 return `<div class="box scorecard"><h3>战斗评分</h3>${has?critLine(gradeOf(d),r.turns,Math.abs(d),r.par,r.n):''}<table class="sctab"><tr><th>用时</th><td><b>${r.turns}</b> 回合</td></tr><tr><th>约定</th><td>${has?`${r.par} 回合`:'暂无'}</td></tr>${has?`<tr class="grade"><th>评级</th><td><b>${gradeOf(d)}</b>（${diffTxt(d)}）</td></tr>`:''}</table>
 ${r.maxLine?`<div class="small scbest"><b>最大一击 ${r.maxHit}</b>：${esc(r.maxLine)}</div>`:''}<div class="small scstats">单回合最高伤害 ${r.maxTurn||0}${r.maxLine?'':` · 最大一击 ${r.maxHit}`} · 造成伤害 ${r.dealt} · 英雄掉血 ${r.hp} · 击败敌兵 ${r.kills} · 我方阵亡 ${r.lostU} · 出牌 ${r.cards} 张 · 用计 ${r.combos} 次${r.auto?' · 使用了自动战斗':''}</div></div>`}
function chapterCardHTML(ch){const rs=(S.scores||{})[ch]||[];if(!rs.length)return '';const ps=rs.filter(r=>r.par!=null);const T=ps.reduce((a,r)=>a+r.turns,0),P=ps.reduce((a,r)=>a+r.par,0);
 const cg=ps.length?gradeOf(Math.round((T-P)/ps.length)):null;const best=Math.max(0,...rs.map(r=>r.maxTurn||0));const top=rs.reduce((a,r)=>(r.maxHit||0)>((a&&a.maxHit)||0)?r:a,null);
 return `<div class="box scorecard"><h3>本章评分</h3>${cg?critLine(cg,T,Math.abs(T-P),P):''}${top&&top.maxLine?`<div class="small scbest"><b>本章最大一击 ${top.maxHit}</b>（${esc(top.n)}）：${esc(top.maxLine)}</div>`:''}<table class="sctab"><tr><th>战斗</th><th>用时</th><th>约定</th><th>差</th></tr>${rs.map(r=>`<tr><td>${esc(r.n)}</td><td>${r.turns}</td><td>${r.par??'—'}</td><td>${r.par!=null?diffTxt(r.turns-r.par):'—'}</td></tr>`).join('')}
 ${ps.length?`<tr class="grade"><th>合计</th><td><b>${T}</b></td><td>${P}</td><td><b>${diffTxt(T-P)}</b></td></tr>`:''}</table>
 ${ps.length?`<p>本章评级：<b>${gradeOf(Math.round((T-P)/ps.length))}</b>（合计 ${diffTxt(T-P)}，平均每场 ${diffTxt(Math.round((T-P)/ps.length*10)/10)}）</p>`:''}
 <div class="small scstats">单回合最高伤害 ${best} · 英雄共掉血 ${rs.reduce((a,r)=>a+r.hp,0)} · 共造成伤害 ${rs.reduce((a,r)=>a+r.dealt,0)} · 共用计 ${rs.reduce((a,r)=>a+r.combos,0)} 次 · ${rs.length} 场胜利</div></div>`}
function chapterHTML(){
 const C=CH(),N=CHAPTERS[S.ch+1],sel2=S.chSel;
 const units=S.deck.map((c,i)=>[c,i]).filter(([c])=>!isNeutral(c));const neus=S.deck.map((c,i)=>[c,i]).filter(([c])=>isNeutral(c)&&!BOSS_GIFTS.includes(c));const gifts=S.deck.filter(c=>BOSS_GIFTS.includes(c)).map(c=>CARDS[c].n);sel2.nvets=sel2.nvets||[];
 const spells=S.deck.filter(c=>CARDS[c].t==='spell');
 return `<section class="page"><h1 class="brush">${C.short}完成</h1>
 <div class="story">${C.outro.map(([sp,tx])=>`<p><span class="speaker nb">${esc(sp==='你'&&heroName()?heroName():sp)}：</span>${esc(tx)}</p>`).join('')}</div>${chapterCardHTML(S.ch)}
 <div class="box"><h3>带入${N.short}的成果</h3><p class="small">英雄 ${S.hero.rx?1+Math.round(S.hero.rx.length*RX_KEEP):S.hero.lv} 级${S.hero.rx&&S.hero.rx.length?`（保留先学会的 ${Math.round(S.hero.rx.length*RX_KEEP)} 种：${S.hero.rx.slice(0,Math.round(S.hero.rx.length*RX_KEEP)).join('、')||'无'}）`:''} · 生命上限 ${S.hero.maxHp} · 全部宝物 · 启动资金 ${N.gold}（本章剩下的金币不会带走）· 新的起始阵营卡${gifts.length?` · ${gifts.join('、')}`:''} · 你挑选的最多 4 张中立卡和最多 4 张阵营卡。没挑的牌不会带走。新阵营的阵营卡从起始牌组和城堡重新招募，城堡建筑会重新开始。</p></div>
 <h3>为${N.name}选择阵营</h3>${factionBoxes(sel2.f,'chFac')}${heroBoxes(sel2.f,sel2.h,'chHero')}
 <h3>挑选要带走的中立卡（${sel2.nvets.length}/4）</h3><p class="small mute">下一章会重新发一套起始中立卡，这里挑的牌加在它们之上。</p>
 <div class="cards">${neus.map(([c,i])=>cardHTML(c,{a:'nvet',i,cls:sel2.nvets.includes(i)?'sel':''})).join('')}</div>
 <h3>挑选要带走的阵营卡（${sel2.vets.length}/4）</h3><p class="small mute">阵营卡只能挑 4 张，即使换了阵营也一样能用。当前选择的阵营：<b>${FACTIONS[sel2.f].n}</b>。</p>
 <div class="cards">${units.map(([c,i])=>cardHTML(c,{a:'vet',i,cls:sel2.vets.includes(i)?'sel':''})).join('')}</div>
 <div class="row"><button class="pri" data-a="nextCh">进入${N.short}</button></div></section>`}
function endHTML(){
 const win=S.result==='win';
 return `<section class="title"><div><h1 class="brush">${win?'王国光复':'防线失守'}</h1>
 <p>${win?`你在虎牢关击败了吕布。吕布退回长安后倒戈，亲手刺杀了董卓，国贼已除。英雄 ${S.hero.lv} 级，牌组 ${S.deck.length} 张。`:`${esc(ally('{you}，这一仗咱们败了。胜败乃兵家常事，重整旗鼓再来！'))}</p><p class="small">${S.lives>0?'':'没有剩余的复活机会，'}本章从${CH().short}开头重新挑战。`}</p>
 ${win?chapterCardHTML(S.ch):''}<div class="row" style="justify-content:center">${win?'':'<button class="pri" data-a="retryCh">重新挑战本章</button>'}<button class="${win?'pri':''}" data-a="new">新游戏</button></div></div></section>`}


/* ================= CODEX ================= */
const CKEY='sanguo-cards-codex';let CODEX=null;
function codex(){if(!CODEX){try{CODEX=JSON.parse(localStorage.getItem(CKEY))||{}}catch(e){CODEX={}}}['card','mon','st','rx','etac','relic','bld','map'].forEach(k=>CODEX[k]=CODEX[k]||{});return CODEX}
let codexDirty=false;
function see(kind,id){if(G.sim||!id)return;if(kind==='card')id=baseOf(id);const c=codex();if(!c[kind][id]){c[kind][id]=1;codexDirty=true}}
function seeAll(){if(G.sim||!S)return;(S.deck||[]).forEach(c=>see('card',c));(S.relics||[]).forEach(r=>see('relic',r));((S.hero&&S.hero.rx)||[]).forEach(n=>see('rx',rxNew(n)));
 if(S.screen==='map'){see('map','town');S.objs.forEach(o=>{if(S.seen[o.x+','+o.y]&&!o.gone&&MAPINFO[o.type]){see('map',o.type);if(o.elite)see('map','elite')}if(S.seen[o.x+','+o.y]&&(o.type==='monster'||o.type==='castle')){armyOf(o).forEach(u=>see('mon',u));if(o.etac)see('etac',o.etac)}});allBuilds().forEach(b=>see('bld',S.faction+':'+b.k))}
 const B=S.battle;if(B){[...B.e,...B.p,B.cmd].forEach(u=>{if(u&&u.st)Object.keys(u.st).forEach(k=>see('st',k));if(u&&u.mon)see('mon',u.id)});B.hand.forEach(c=>see('card',c));if(B.etac)see('etac',B.etac)}
 if(S.rw&&S.rw.cards)S.rw.cards.forEach(c=>see('card',c));if(S.lvCards)S.lvCards.forEach(c=>see('card',c));
 if(codexDirty){codexDirty=false;try{localStorage.setItem(CKEY,JSON.stringify(CODEX))}catch(e){}}}
let codexTab='card',codexFac=null;
function codexHTML(){const c=codex();const tabs={card:'卡牌',mon:'敌人',st:'状态',rx:'计策',etac:'敌方战术',relic:'宝物',bld:'建筑',map:'地图'};
 const all={card:Object.keys(CARDS),mon:Object.keys(MON),st:Object.keys(ST),rx:REACT.map(r=>r[2]),etac:Object.keys(ETAC),relic:Object.keys(RELICS),bld:Object.keys(FACTIONS).flatMap(f=>FACTIONS[f].builds.map(b=>f+':'+b.k)),map:Object.keys(MAPINFO)};
 const facOf=i=>codexTab==='card'?(CARDS[i].f||'neutral'):i.split(':')[0];const facTabs=codexTab==='card'?['neutral',...Object.keys(FACTIONS)]:codexTab==='bld'?Object.keys(FACTIONS):null;
 if(facTabs&&!facTabs.includes(codexFac))codexFac=(S&&S.faction&&facTabs.includes(S.faction))?S.faction:facTabs[0];
 const facName=f=>f==='neutral'?'中立':FACTIONS[f].n;
 const subRow=facTabs?`<div class="row codextabs">${facTabs.map(f=>{const ii=all[codexTab].filter(i=>facOf(i)===f);return `<button data-a="codexFac" data-i="${f}" class="${f===codexFac?'pri':''}">${facName(f)} ${ii.filter(i=>c[codexTab][i]).length}/${ii.length}</button>`}).join('')}</div>`:'';
 const ids=all[codexTab];const seen=ids.filter(i=>c[codexTab][i]&&(!facTabs||facOf(i)===codexFac));
 let body='';
 if(codexTab==='card')body=`<div class="cards codexcards">${seen.map(i=>cardHTML(i,{cls:'tipcard'})).join('')}</div>`;
 else body=`<div class="codexlist">${seen.map(i=>{
  if(codexTab==='mon'){const m=MON[i];return `<div class="box"><b>${m.n}</b> ⚔${m.atk} ♥${m.hp}${KW(m)?' · '+KW(m):''}<br><span class="small">${m.ht||'没有特殊能力。'}</span></div>`}
  if(codexTab==='st'){const t=ST[i];return `<div class="box"><b>${SYMG[i]?ZG(SYMG[i],true):''}${t.n}</b>（${t.g?'增益':'减益'}）<br><span class="small">${t.d}</span>${(()=>{const rs=REACT.filter(r=>r[0]===i||r[1]===i).map(r=>r[2]);return rs.length?`<br><span class="small">相关计策：${rs.join('、')}</span>`:''})()}</div>`}
  if(codexTab==='rx')return `<div class="box">${rxLine(i)}</div>`;
  if(codexTab==='etac'){const t=ETAC[i];return `<div class="box"><b>${t.n}</b><br><span class="small">${t.d}<br><b>弱点</b>：${t.weak}</span></div>`}
  if(codexTab==='map'){const [e,n,d]=MAPINFO[i];return `<div class="box"><span class="em">${e}</span> <b>${n}</b><br><span class="small">${d}</span></div>`}
  if(codexTab==='relic'){const t=RELICS[i];return `<div class="box"><b>${t.n}</b><br><span class="small">${t.d}</span></div>`}
  const [f,k]=i.split(':');const b=FACTIONS[f].builds.find(x=>x.k===k);const us=Object.values(CARDS).filter(x=>x.b===k&&x.f===f&&x.t==='unit').map(x=>x.n).join('、');return `<div class="box"><b>${b.n}</b>（${FACTIONS[f].n}）<br><span class="small">造价 ${b.cost} 金，属于${['一本','二本','三本'][!b.cost?0:b.req?2:1]}建筑。招募：${us||'无'}</span></div>`}).join('')}</div>`;
 return `<h3>百科</h3><p class="small mute">只收录你在任何一局游戏里见过的内容，新游戏也会保留。</p><div class="row codextabs">${Object.entries(tabs).map(([k,n])=>`<button data-a="codexTab" data-i="${k}" class="${k===codexTab?'pri':''}">${n} ${all[k].filter(i=>c[k][i]).length}/${all[k].length}</button>`).join('')}</div>${subRow}${codexTab==='card'?symLegend():''}${seen.length?body:'<p class="mute">还没有见过这一类内容。</p>'}<div class="row" style="margin-top:10px"><button data-a="closeModal">关闭</button></div>`}
/* ================= DIFFICULTY ESTIMATE ================= */
const EST={};
function estKey(o){return [S.ch,week(),o.id,S.faction,S.deck.slice().sort().join(','),S.hero.hp,S.hero.maxHp,S.hero.energy,(S.relics||[]).join(','),S.bossMod,o.elite?1:0].join('|')}
// The auto battle uses the hero skill with a plain rule: the enemy carrying the most debuff stacks,
// or the ally carrying the most buff stacks; limited-use skills wait until a target has something to pay off.
function autoSkill(B){try{if(!skillReady(B))return;const h=curHero();if(!h)return;const k=h.sk;let t=null,score=1;
 const stk=(u,ks)=>ks.reduce((n,x)=>n+stN(u,x),0);
 if(k.tgt==='enemy'){const es=B.e.map((u,i)=>[u,i]).filter(([u])=>u&&u.hp>0).map(([u,i])=>[i,stk(u,DEBUFFS),u.hp]).sort((a,b)=>b[1]-a[1]||a[2]-b[2]);if(es.length){t=es[0][0];score=es[0][1]}else{t='cmd';score=stk(B.cmd,DEBUFFS)}}
 else if(k.tgt==='allyUnit'){const ps=B.p.map((u,i)=>[u,i]).filter(([u])=>u&&u.hp>0).map(([u,i])=>[i,stk(u,BUFFS),effAtk(u)]).sort((a,b)=>b[1]-a[1]||b[2]-a[2]);if(!ps.length)return;t=ps[0][0];score=ps[0][1]}
 else if(k.tgt==='ecell'){const i=B.e.findIndex(u=>u&&u.hp>0);t=i<0?0:i}
 if(k.uses&&score<1&&B.turn<4)return;
 dropSkillCards(B);skCard(h);B.hand.push('sk:'+h.id);useSkillOn(B.hand.length-1,t)}catch(e){}}
function simTurn(one){const B=S.battle;autoSkill(B);
 for(let guard=0;guard<20&&!B.over;guard++){
  const P=G.simPlan;const fo=c=>{if(!P)return 0;const d=CARDS[c];return (d.give||[]).concat(d.pay||[]).some(t=>P.focus.includes(t)||(t==='debuff'&&P.focus.some(f=>DEBUFFS.includes(f))))?1:0};
  const mn=c=>(B.turn<=4&&CARDS[c].mana?3*CARDS[c].mana:0);const idx=B.hand.map((c,i)=>i).filter(i=>costOf(i)<=B.en).sort((a,b)=>(costOf(b)+2*fo(B.hand[b])+mn(B.hand[b]))-(costOf(a)+2*fo(B.hand[a])+mn(B.hand[a])));let done=false;
  for(const i of idx){const c=CARDS[B.hand[i]];
   if(c.t==='unit'){const pref=[0,1,2,3,4].map(l=>[l,(occ(B.e,l,0)?2:0)+(occ(B.e,l,1)?1:0)-(occ(B.p,l,0)?3:0)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);const k=autoSlot(B.p,c,pref);if(k<0)continue;placeUnit(i,k);done=true;break}
   if(c.tgt==='enemy'&&['detonate','harvest'].includes(baseOf(B.hand[i]))){const cs=[...[0,1,2,3,4,5,6,7,8,9].filter(k=>B.e[k]),'cmd'];cs.sort((x,y)=>debuffCount(y==='cmd'?B.cmd:B.e[y])-debuffCount(x==='cmd'?B.cmd:B.e[x]));const tt=cs[0];if(debuffCount(tt==='cmd'?B.cmd:B.e[tt])<3)continue;playSpell(i,tt);done=true;break}
   if(c.tgt==='ecell'){const es=[0,1,2,3,4,5,6,7,8,9].filter(k=>B.e[k]);playSpell(i,es.length?es[0]:5);done=true;break}
   else if(c.tgt==='enemy'){const es=[0,1,2,3,4,5,6,7,8,9].filter(k=>B.e[k]).sort((a,b)=>effAtk(B.e[b])-effAtk(B.e[a]));playSpell(i,B.boss||!es.length?(es.length&&rnd()<.5?es[0]:'cmd'):es[0]);done=true;break}
   if(c.tgt==='ally'){if(S.hero.maxHp-S.hero.hp>=6){playSpell(i,'hero');done=true;break}continue}
   if(c.tgt==='allyUnit'){const ps=[0,1,2,3,4,5,6,7,8,9].filter(k=>B.p[k]);if(!ps.length)continue;playSpell(i,ps[0]);done=true;break}
   if(['bless','rally','sanct','warbanner','dragonrage','fqueen','runestorm'].includes(baseOf(B.hand[i]))&&!B.p.some(Boolean))continue;
   playSpell(i,null);done=true;break}
  if(!done)break;if(one)return true}
 return false}
// Auto battle plays like the simple simulation bot (it never uses the hero skill or sacrifices),
// so it is weaker than a thoughtful player; its result is the par on the scorecard.
const waitMs=ms=>new Promise(r=>setTimeout(r,ms));
async function autoRun(){const B=S.battle;if(!B||B.autoRunning)return;B.autoRunning=true;
 try{while(S&&S.battle===B&&B.auto&&!B.over){if(busy||modal){await waitMs(150);continue}
  if(!B.tactic){const pref=B.tacOpts.filter(t=>!['blood','patient','plagueo','holy'].includes(t));ACT.tactic({dataset:{i:(pref[0]||B.tacOpts[0])}});await sleep(G.fast?0:300);continue}
  dropSkillCards(B);B.selCard=null;B.burnOnly=false;const played=simTurn(true);render();if(B.over)break;
  if(played){await sleep(G.fast?0:500);continue}
  await endTurn();await sleep(G.fast?0:300)}}
 finally{B.autoRunning=false;if(S&&S.battle===B){B.auto=false;render()}}}
async function simBattle(o){const B0=S.battle;startBattle(o);const B=S.battle;
 if(G.simPlan&&G.simPlan.tactic){B.tacOpts[0]=G.simPlan.tactic;ACT.tactic({dataset:{i:G.simPlan.tactic}})}else{const pref=B.tacOpts.filter(t=>!['blood','patient','plagueo','holy'].includes(t));ACT.tactic({dataset:{i:(pref[0]||B.tacOpts[0])}})}
 while(!B.over&&B.turn<60){simTurn();if(B.over)break;busy=false;await endTurn();busy=false}
 return B}
// Battle statistics shown on the scorecard. Only the number of turns decides the grade.
function scOf(B){return B.sc||(B.sc={dealt:0,maxHit:0,kills:0,lost:0,combos:0,maxTurn:0,td:{}})}
const median=a=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor((b.length-1)/2)]};
// Par is the number of turns the auto battle needs to win this fight from the same starting state.
async function simRuns(txt,oid,n,seed){const saved=S,sr=G.rand,b0=busy,m0=modal,s0=sel,p0=plan;
 G.sim=true;G.rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};let w=0,loss=0;const turns=[];
 try{for(let r=0;r<n;r++){S=JSON.parse(txt);const hp0=S.hero.hp;const oo=S.objs.find(x=>x.id===oid);const B=await simBattle(oo);if(B.over==='win'&&S.hero.hp>0){w++;loss+=hp0-S.hero.hp;turns.push(B.turn)}else loss+=hp0}}
 catch(e){console.error(e)}
 finally{S=saved;G.rand=sr;G.sim=false;busy=b0;modal=m0;sel=s0;plan=p0}
 return {w,loss,turns}}
let PRE=null;
// Par comes from one fixed neutral test deck per chapter, the same for every faction and hero,
// never from the player's own deck, so a strong deck is not punished with a stricter par.
// The fixture hero has plenty of health, so par measures turns only. Cached per chapter and fight.
const parKey=o=>[S.ch,'n',o.id].join(':');
function fixtureDeck(){let sd=7+S.ch*31;const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
 const pool=Object.keys(CARDS).filter(c=>isNeutral(c)&&RARITY[c]==='C'&&!['arrow','heal'].includes(c)).sort();
 return ['arrow','arrow','heal',...Array.from({length:13},()=>pool[Math.floor(r()*pool.length)])]}
const parNow=o=>S&&S.parc?S.parc[parKey(o)]:undefined;
async function computePar(o){const k=parKey(o);S.parc=S.parc||{};if(S.parc[k]!==undefined)return S.parc[k];
 const T=JSON.parse(JSON.stringify({...S,battle:null}));T.deck=fixtureDeck();T.relics=[];T.parFull=1;T.faction='castle';T.heroId=HEROES.castle[1].id;T.hero={...T.hero,hp:999,maxHp:999,energy:5};
 const {turns}=await simRuns(JSON.stringify(T),o.id,12,97+o.id*131);const v=turns.length?median(turns):null;if(S)S.parc=S.parc||{},S.parc[k]=v;return v}
G.computePar=computePar;G._t={ev:x=>eval(x),allBuilds:()=>allBuilds(),strike:(...a)=>strike(...a),mkUnit:(...a)=>mkUnit(...a),FACTIONS:()=>FACTIONS,UPG:()=>UPG,upPrice:c=>upPrice(c),CHAPTERS:()=>CHAPTERS};
async function estimate(o,n){const k=estKey(o);if(EST[k])return EST[k];
 const {w,loss,turns}=await simRuns(JSON.stringify(S),o.id,n,97+o.id*131);
 const wr=w/n,avg=Math.max(0,Math.round(loss/n));const hp=S.hero.hp;
 const lv=wr>=.95&&avg<=hp*.2?0:wr>=.75&&avg<=hp*.5?1:wr>=.35?2:3;
 EST[k]={wr,avg,lv};await computePar(o);return EST[k]}
const ESTN=['轻松','稳妥','有风险','很危险'],ESTC=['#5fbf5f','#c9b84a','#e08a3a','#d84a3a'],ESTT=['light-dark(#2a6a2a,#8fe08f)','light-dark(#6a5a10,#e8d470)','light-dark(#8a4a10,#f0a860)','light-dark(#9a1f14,#ff8f80)'];
function estLine(o){const e=EST[estKey(o)];if(!e)return '<p class="small mute">正在估算难度……</p>';
 const tip=['几乎不会受伤','会受一些伤','可能会输','很可能会输'][e.lv];return `<p class="est"><b style="color:${ESTT[e.lv]}">预估难度：${ESTN[e.lv]}</b>　<span class="small">${tip}</span></p>${parNow(o)!=null?`<p>${parCall({par:parNow(o),obj:o.id,name:o.name})}</p>`:''}`}
let estTimer=null;
function queueEstimates(){if(G.fast||G.noEst||estTimer)return;estTimer=setTimeout(async()=>{estTimer=null;if(!S||S.screen!=='map'||busy)return;
 const todo=S.objs.filter(o=>!o.gone&&(o.type==='monster'||(o.type==='castle'&&!sealed()))&&S.seen[o.x+','+o.y]&&!EST[estKey(o)]);
 if(!todo.length)return;const sl=sel&&objAt(sel.x,sel.y);const o=(sl&&todo.includes(sl))?sl:todo[0];
 await estimate(o,o.type==='castle'?10:16);render()},30)}

/* ================= SAVE ================= */
const KEY='throne-cards-save-v7';
// Named save slots. Each slot is stored under its own key; the list keeps names and a short summary.
// A new game always gets a new slot, so it never overwrites a run in progress. The old single save becomes slot 1.
const SLOTS_KEY=KEY+'-slots';let SLOT=null;
function slotList(){try{let l=JSON.parse(localStorage.getItem(SLOTS_KEY)||'null');if(!l){l=[];const old=localStorage.getItem(KEY);if(old){localStorage.setItem(KEY+'-slot-s1',old);l.push({id:'s1',name:'存档 1',t:Date.now()})}localStorage.setItem(SLOTS_KEY,JSON.stringify(l))}return l}catch(e){return []}}
const uid=()=>(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
// ===== Google Drive sync (GitHub Pages build only) =====
// Each save slot is one file in the player's Drive app-data folder (only this game can see it).
// A slot being played is checked out: a new session id is written to its file's appProperties.sid and kept on the
// local slot entry in localStorage, so each device knows which cloud save it holds and whether it has synced since.
// A sync uploads the slot and clears sid in one request, which ends the session; the next save checks it out again.
// A device that finds the slot checked out by another session does not overwrite it: its own changes become a new slot.
const DRIVE_CLIENT='710642956891-ua7ur0rflhtv4omdkg82hau170ij3ilr.apps.googleusercontent.com',OLD_FILE='sanguo-saves.json',TOMB_KEY=KEY+'-tombs';
const driveHost=()=>typeof location!=='undefined'&&/(^|\.)atry\.github\.io$/.test(location.hostname);
const DRV={tok:null,exp:0,state:'off',msg:'',at:0,timer:null,client:null,busy:false,pend:null};
const driveLive=()=>!!(DRV.tok&&Date.now()<DRV.exp);
function driveLoadLib(){if(!driveHost()||document.getElementById('gsi'))return;const sc=document.createElement('script');sc.id='gsi';sc.src='https://accounts.google.com/gsi/client';sc.async=true;document.head.appendChild(sc)}
function driveTomb(id){try{const t=JSON.parse(localStorage.getItem(TOMB_KEY)||'{}');t[id]=Date.now();localStorage.setItem(TOMB_KEY,JSON.stringify(t))}catch(e){}if(driveLive())driveSync()}
// Called after every local save: make sure this session holds the slot being played.
const slotE=id=>slotList().find(x=>x.id===id);
function setSid(id,sid){const l=slotList();const e=l.find(x=>x.id===id);if(e){if(sid)e.sid=sid;else delete e.sid;slotSave(l)}}
function driveSoon(){if(!driveLive()||!SLOT||DRV.co===SLOT)return;const e=slotE(SLOT);if(!e||e.sid)return;DRV.co=SLOT;driveCheckout(SLOT,true).finally(()=>{DRV.co=null})}
function driveConnect(then){if(!driveHost())return;const g=window.google&&google.accounts&&google.accounts.oauth2;if(!g){DRV.state='err';DRV.msg='Google 登录组件还没加载好，稍等几秒再点。';driveLoadLib();render();return}
 DRV.after=then||null;
 if(!DRV.client)DRV.client=g.initTokenClient({client_id:DRIVE_CLIENT,scope:'https://www.googleapis.com/auth/drive.appdata',callback:async r=>{if(r.error){DRV.state='err';DRV.msg='没有授权：'+r.error;render();return}DRV.tok=r.access_token;DRV.exp=Date.now()+(+r.expires_in||3600)*1000-60000;try{localStorage.setItem(KEY+'-drive','1')}catch(e){}await driveSync();if(DRV.after){const f=DRV.after;DRV.after=null;f()}}});
 DRV.client.requestAccessToken({prompt:localStorage.getItem(KEY+'-drive')?'':'consent'})}
async function gapi(url,opt={}){const r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+DRV.tok}});if(r.status===401){DRV.tok=null;throw new Error('Google 授权已过期，请重新连接')}if(!r.ok)throw new Error('Google 云端硬盘返回 '+r.status);return r}
const DAPI='https://www.googleapis.com/drive/v3/files',DUP='https://www.googleapis.com/upload/drive/v3/files';
async function cloudList(){const out={};let tok='';do{const q=encodeURIComponent("trashed=false");const r=await (await gapi(`${DAPI}?spaces=appDataFolder&q=${q}&pageSize=100&fields=nextPageToken,files(id,name,appProperties)${tok?'&pageToken='+tok:''}`)).json();(r.files||[]).forEach(f=>{const a=f.appProperties||{};if(a.slot)out[a.slot]={fid:f.id,sid:a.sid||'',t:+a.t||0,name:a.name||'',info:a.info||''};else if(f.name===OLD_FILE)out.__old=f.id});tok=r.nextPageToken||''}while(tok);return out}
const cloudGet=async fid=>await (await gapi(`${DAPI}/${fid}?alt=media`)).text();
async function cloudPut(fid,e,data,sid){const meta={name:'slot-'+e.id+'.json',appProperties:{slot:e.id,sid:sid||'',t:String(e.t),name:e.name,info:e.info||''}};if(!fid)meta.parents=['appDataFolder'];
 const fd=new FormData();fd.append('metadata',new Blob([JSON.stringify(meta)],{type:'application/json'}));fd.append('file',new Blob([data],{type:'application/json'}));
 const r=await (await gapi(fid?`${DUP}/${fid}?uploadType=multipart&fields=id`:`${DUP}?uploadType=multipart&fields=id`,{method:fid?'PATCH':'POST',body:fd})).json();return r.id}
const cloudSid=(fid,sid)=>gapi(`${DAPI}/${fid}?fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({appProperties:{sid}})});
// Old slot ids (s1, s2…) repeat across devices, so they get unique ids before the first sync.
function uniqueIds(){const l=slotList();let ch=false;l.forEach(x=>{if(/^s\d+$/.test(x.id)){const n=uid();const v=localStorage.getItem(KEY+'-slot-'+x.id);if(v!=null){localStorage.setItem(KEY+'-slot-'+n,v);localStorage.removeItem(KEY+'-slot-'+x.id)}if(SLOT===x.id)SLOT=n;x.id=n;ch=true}});if(ch)slotSave(l)}
function pullLocal(l,c,data){let e=l.find(x=>x.id===c.id);if(!e){e={id:c.id};l.push(e)}Object.assign(e,{name:c.name,t:c.t,info:c.info,synced:c.t});delete e.sid;localStorage.setItem(KEY+'-slot-'+c.id,data)}
// Keep a copy of this device's progress as a new slot, so a conflict never loses it.
async function forkLocal(l,e){const n=uid();const data=localStorage.getItem(KEY+'-slot-'+e.id);const ne={id:n,name:(e.name.replace(/（(另一台设备|冲突副本[^）]*)）$/,'').slice(0,14)+'（冲突副本 '+new Date().toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+'）'),t:e.t,info:e.info,synced:e.t};localStorage.setItem(KEY+'-slot-'+n,data);l.push(ne);await cloudPut(null,ne,data,'');if(SLOT===e.id)SLOT=null;return ne}
async function driveSync(){if(!driveLive()||DRV.busy)return;DRV.busy=true;DRV.state='sync';render();let forks=0;
 try{uniqueIds();const cl=await cloudList();const l=slotList();let tombs={};try{tombs=JSON.parse(localStorage.getItem(TOMB_KEY)||'{}')}catch(e){}
  if(cl.__old){try{const old=JSON.parse(await cloudGet(cl.__old));for(const x of (old.slots||[])){if(!cl[x.id]&&!l.some(y=>y.id===x.id)&&old.data&&old.data[x.id])pullLocal(l,{...x,id:x.id},old.data[x.id])}}catch(e){}await gapi(`${DAPI}/${cl.__old}`,{method:'DELETE'});delete cl.__old}
  for(const e of [...l]){const data=localStorage.getItem(KEY+'-slot-'+e.id);if(data==null)continue;const c=cl[e.id];const changed=e.t>(e.synced||0);
   if(!c){if(e.synced){// it was in the cloud before and someone deleted it there
     if(changed){await cloudPut(null,e,data,'');e.synced=e.t}else{localStorage.removeItem(KEY+'-slot-'+e.id);l.splice(l.indexOf(e),1);if(SLOT===e.id)SLOT=null}}
    else{await cloudPut(null,e,data,'');e.synced=e.t}continue}
   const other=c.sid&&c.sid!==e.sid;const cloudNew=c.t>(e.synced||0);
   if(other||cloudNew){if(changed){await forkLocal(l,e);forks++}if(cloudNew||changed)pullLocal(l,{...c,id:e.id},await cloudGet(c.fid));continue}
   if(changed){await cloudPut(c.fid,e,data,'');e.synced=e.t}else if(c.sid&&c.sid===e.sid)await cloudSid(c.fid,'');delete e.sid}
  for(const id in cl){if(l.some(x=>x.id===id))continue;const c=cl[id];if(tombs[id]&&tombs[id]>=c.t&&!c.sid){await gapi(`${DAPI}/${c.fid}`,{method:'DELETE'});continue}if(tombs[id]&&tombs[id]>=c.t)continue;pullLocal(l,{...c,id},await cloudGet(c.fid))}
  l.sort((a,b)=>b.t-a.t);slotSave(l);
  DRV.state='ok';DRV.at=Date.now();DRV.msg=forks?`有 ${forks} 个存档在别的设备上也改过。原存档载入了云端的进度，这台设备上的进度另存为名字带「冲突副本」的新存档。`:''}
 catch(e){DRV.state='err';DRV.msg=e.message||String(e)}
 DRV.busy=false;render()}
// Check a slot out before playing it. If another session holds it, ask before taking it over.
async function driveCheckout(id,quiet){try{const cl=await cloudList();const c=cl[id];if(!c)return true;const l=slotList();const e=l.find(x=>x.id===id);
  if(c.sid&&c.sid!==(e&&e.sid)){if(quiet)return false;DRV.pend={id,c};modal=takeoverHTML;render();return false}
  if(e&&c.t>(e.synced||0)&&e.t<=(e.synced||0)){pullLocal(l,{...c,id},await cloudGet(c.fid));slotSave(l)}
  const sid=uid();await cloudSid(c.fid,sid);const again=(await cloudList())[id];if(again&&again.sid!==sid){if(!quiet){DRV.pend={id,c:again};modal=takeoverHTML;render()}return false}setSid(id,sid);return true}
 catch(e){DRV.state='err';DRV.msg=e.message||String(e);render();return !quiet}}
function takeoverHTML(){const p=DRV.pend;return `<h3>这个存档正在别处游玩</h3><p class="small">「${esc(p.c.name)}」在另一台设备（或另一个页面）上打开着，还没有同步回云端。接管会载入云端最后同步的进度；那边之后再同步时，它的进度会另存为名字带「冲突副本」的新存档，不会丢。</p><div class="row" style="justify-content:center"><button class="pri" data-a="driveTake">接管并继续</button><button data-a="closeModal">取消</button></div>`}
function driveHTML(){if(!driveHost())return '';const t=DRV.at?new Date(DRV.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
 const live=driveLive();
 const txt=DRV.state==='sync'?'正在与 Google 云端硬盘同步…':DRV.state==='err'?esc(DRV.msg):DRV.state==='ok'&&live?(DRV.msg?esc(DRV.msg)+' ':'')+`上次与 Google 云端硬盘同步：${t}。`:live?'':'存档只在这台设备上。同步到 Google 云端硬盘后，各设备共用同一份存档。';
 return `<div class="row small" style="justify-content:center;align-items:center;gap:8px;margin:6px 0">${txt?`<span class="drvtxt">${txt}</span>`:''}${DRV.state==='sync'?'':`<button data-a="driveGo">同步到云端硬盘</button>`}</div>`}
function slotSave(l){try{localStorage.setItem(SLOTS_KEY,JSON.stringify(l))}catch(e){}}
function slotInfo(s){if(!s||!s.screen)return '';if(s.screen==='faction')return '选择阵营中';const C=CHAPTERS[s.ch||0];const f=FACTIONS[s.faction];return `${C?C.short:''} · ${f?f.n:''}${s.hero?` · ${s.hero.lv} 级`:''}`}
function newSlot(name){const l=slotList();let n=1;while(l.some(x=>x.name==='存档 '+n))n++;const id=uid();l.unshift({id,name:name||('存档 '+n),t:Date.now()});slotSave(l);SLOT=id;return id}
function save(){if(!S||G.sim)return;try{if(!SLOT)newSlot();localStorage.setItem(KEY+'-slot-'+SLOT,JSON.stringify(S));const l=slotList();const e=l.find(x=>x.id===SLOT);if(e){e.t=Date.now();e.info=slotInfo(S);l.sort((a,b)=>b.t-a.t);slotSave(l)}}catch(e){}driveSoon()}
function load(peek,id){try{id=id||SLOT;if(!id)return null;const s=JSON.parse(localStorage.getItem(KEY+'-slot-'+id));if(s&&s.screen){if(!peek){migrate(s);S=s;SLOT=id;migrateV540();fixBuilt()}return s}}catch(e){}return null}
// v4.17: chapter 1's starting valley is walled by mountains on row 3; older saves keep their own objects, so move anything standing on the new wall.
// Saves from before v5.39 have no stratagem list and paid for none of the new castle buildings.
// Give them the stratagems their won fights would have taught, and the gold for the new buildings in tiers they reached.
function migrateV540(){const h=S.hero;if(!h||h.rx||S.screen==='faction')return;
 const names=REACT.map(r=>r[2]);let n=S.ch>0?Math.round(names.length*RX_KEEP):0;
 const won=(S.objs||[]).filter(o=>o&&o.type==='monster'&&o.gone);let xp=won.reduce((a,o)=>a+FIGHT_XP[S.ch]+(o.elite?5:0),0),cl=0;
 while(xp>=lvNeed(cl)){cl++}
 h.rx=names.slice(0,Math.min(names.length,n+cl));h.lv=1+h.rx.length;h.xp=xp;h.cl=cl;
 if(S.built&&FACTIONS[S.faction]){const L=allBuilds();const top=Math.max(1,...L.filter(b=>!b.hq&&!b.base&&!b.spell&&S.built[b.k]).map(b=>b.tier));
  const g=L.filter(b=>(b.hq||b.base||b.spell)&&b.tier<=top&&!S.built[b.k]).reduce((a,b)=>a+b.cost,0);
  if(g)S.gold=(S.gold||0)+g;var gTxt=g?`城堡新增了扩建、精锐和法术建筑，按你已建到的级别补发 ${g} 金币。`:''}
 S.pending=S.pending||[];S.pending.push({dialog:{t:'旧存档补偿',lines:[['旁白',`${gTxt||''}英雄按已打赢的战斗学会了 ${h.rx.length} 种计策${h.rx.length?'：'+h.rx.join('、'):''}。`]]}});
 save()}
// A save made before a building was split in two keeps what it paid for: the new sibling counts as built with its original.
function fixBuilt(){if(!S||!S.built||!FACTIONS[S.faction])return;const bs=FAC().builds;bs.forEach(b=>{if(!b.cost)S.built[b.k]=1;if(b.sib){if(S.built[b.sib])S.built[b.k]=1;if(S.built[b.sib+'u'])S.built[b.k+'u']=1}})}
function migrate(s){if(s.objs)s.objs.forEach(o=>{if(!o)return;if(o.name==='虎牢关'&&!o.boss)o.name='成皋';else if(o.name==='郿坞')o.name='虎牢关'});if(s.ch!==0||!s.objs)return;const T=CHAPTERS[0].terrain;[...s.objs,s.hero].forEach(o=>{if(o&&T[o.y]&&T[o.y][o.x]==='m'&&o.y===3){o.y=2}})}

/* ================= EVENTS ================= */
const ACT={driveGo(){if(driveLive())driveSync();else driveConnect()},driveTake(){const p=DRV.pend;if(!p)return;modal=null;(async()=>{try{const l=slotList();pullLocal(l,{...p.c,id:p.id},await cloudGet(p.c.fid));slotSave(l);const sid=uid();await cloudSid(p.c.fid,sid);setSid(p.id,sid);DRV.pend=null;ACT.continue({dataset:{i:p.id},_ok:1})}catch(e){DRV.state='err';DRV.msg=e.message;render()}})()},
 new(){delArm=null;if(G.fast||G.sim){newSlot();modal=null;newGame();render();return}modal=newSlotHTML;render();setTimeout(()=>{const i=document.getElementById('slotName');if(i)i.focus()},50)},
 newGo(){const i=document.getElementById('slotName');const nm=(i&&i.value||'').trim().slice(0,20);newSlot(nm);modal=null;newGame();save();render()},
 slotRename(el){const id=el.dataset.i;const l=slotList();const e=l.find(x=>x.id===id);if(!e)return;renameId=id;modal=renameHTML;render();setTimeout(()=>{const i=document.getElementById('slotName');if(i){i.value=e.name;i.focus()}},50)},
 renameGo(){const i=document.getElementById('slotName');const nm=(i&&i.value||'').trim().slice(0,20);const l=slotList();const e=l.find(x=>x.id===renameId);if(e&&nm){e.name=nm;e.t=Date.now();slotSave(l);driveSoon()}modal=null;render()},
 slotDel(el){const id=el.dataset.i;if(delArm!==id){delArm=id;render();return}const l=slotList().filter(x=>x.id!==id);slotSave(l);try{localStorage.removeItem(KEY+'-slot-'+id)}catch(e){}driveTomb(id);if(SLOT===id)SLOT=null;delArm=null;render()},
 continue(el){const cid=el&&el.dataset&&el.dataset.i;if(driveLive()&&cid&&!(el&&el._ok)&&!(slotE(cid)||{}).sid){driveCheckout(cid).then(ok=>{if(ok)ACT.continue({dataset:{i:cid},_ok:1})});return}if(!load(false,cid))return;busy=false;modal=null;delArm=null;
  if(S.screen==='battle'){if(!S.battle)S.screen='map';else{if(S.battle.over!=='win')S.battle.over=null;S.battle.selCard=null;if(S.battle.hand.length===0&&S.battle.turn)drawCards(5)}}
  if(S.curPending){S.pending=[S.curPending,...(S.pending||[])];S.curPending=null}
  if(S.screen==='map'&&S.pending&&S.pending.length){nextPending();return}
  render()},
 help(){const back=modal;modal=helpHTML;modal.back=back===menuHTML?back:null;render()},
 codex(){const back=modal;modal=codexHTML;modal.back=back&&back!==codexHTML?back:null;render()},
 codexTab(el){codexTab=el.dataset.i;render()},codexFac(el){codexFac=el.dataset.i;render()},
 music(){toggleMusic();syncMusic();render()},
 mute(){G.mute=!G.mute;try{localStorage.setItem('tc-mute',G.mute?'1':'0')}catch(e){}if(!G.mute)sfx('coin');render()},
 toTitle(){if(busy)return;if(S&&S.battle){S.battle.auto=false;S.battle.autoRunning=false;S.battle.selCard=null}save();S=null;modal=null;render();if(driveLive())driveSync()},
 pickFac(el){S.pick=el.dataset.i;S.pickHero=null;sfx('click');render()},
 pickHero(el){S.pickHero=el.dataset.i;sfx('click');render()},
 chHero(el){S.chSel.h=el.dataset.i;sfx('click');render()},
 startGame(){const f=S.pick,h=S.pickHero;S=null;startChapter.hero=heroOf(f,h).id;startChapter(0,f,[]);save()},
 chFac(el){S.chSel.f=el.dataset.i;S.chSel.h=null;sfx('click');render()},
 nvet(el){const i=+el.dataset.i,v=(S.chSel.nvets=S.chSel.nvets||[]);const k=v.indexOf(i);if(k>=0)v.splice(k,1);else if(v.length<4)v.push(i);else toast('最多挑选 4 张中立卡。');sfx('click');render()},
 vet(el){const i=+el.dataset.i,v=S.chSel.vets;const k=v.indexOf(i);if(k>=0)v.splice(k,1);else if(v.length<4)v.push(i);else toast('最多挑选 4 张阵营卡。');sfx('click');render()},
 nextCh(){const vets=[...(S.chSel.nvets||[]),...S.chSel.vets].map(i=>S.deck[i]);const f=S.chSel.f,h=S.chSel.h;startChapter.hero=heroOf(f,h).id;startChapter(S.ch+1,f,vets);save()},
 retryCh(){const s=JSON.parse(S.chStart);s.chStart=S.chStart;delete s.bossStart;S=s;busy=false;modal=null;S.pending.push({dialog:{t:CH().name,lines:CH().intro}});nextPending()},
 tile(el){clickTile(+el.dataset.x,+el.dataset.y)},
 endDay,
 deck(){const back=modal;modal=()=>deckHTML();modal.back=back;render()},
 skipFight(){modal=null;retreatFromZone();render()},
 beginFight(el){const o=S.objs.find(x=>String(x.id)===el.dataset.i);modal=null;if(o){o.storySeen=1;startBattle(o)}else render()},
 pileView(){modal=pileHTML;render()},
 closeModal(){if(modal&&modal.back){modal=modal.back;render();return}
  const d=modal&&modal.dlg;modal=null;
  if(d&&d.then==='final'){const c=S.objs.find(o=>o.type==='castle');preBattle(c);return}
  if(S&&S.pending&&S.pending.length){nextPending();return}if(S)S.curPending=null;render()},
 closeBg(el,e){if(e.target===el&&modal&&![levelHTML,rewardHTML,pickCardHTML,lvRemoveHTML].includes(modal)&&!modal.dlg)ACT.closeModal()},
 menu(){modal=menuHTML;render()},
 info(el){hideTip();const back=modal;modal=()=>infoHTML(el.dataset.i)+'<div class="row" style="margin-top:10px"><button data-a="closeModal">关闭</button></div>';modal.back=back;render()},
 build(el){const k=el.dataset.i,b=allBuilds().find(x=>x.k===k);if(!b||S.gold<b.cost||S.built[k]||buildBlock(b))return;S.gold-=b.cost;S.built[k]=1;S.builtToday=true;sfx('build');toast(ally(`{you}，${b.n}已经建好了！`));render()},
 buy(el){const c=el.dataset.i,b0=c.replace(/\+$/,''),pl=c!==b0,d=CARDS[b0];if(!d||!d.f||d.f!==S.faction||!S.built[cardB(b0)])return;if(pl&&!(UPG[b0]&&S.built[upB(b0)]))return;const pr=pl?plusPrice(b0):d.price;if(S.gold<pr)return;if(d.t==='unit'){if(!S.stock[b0])return;S.stock[b0]--}S.gold-=pr;S.deck.push(c);sfx('coin');toast(ally(`「${CARDS[c].n}」已经归入{you}麾下。`));render()},
 warp(el){const o=S.objs.find(x=>x.id===+el.dataset.i);if(!o||!portalOn(o))return;{const g=guardOf(o.x,o.y);if(g){toast(`这座传送阵在${g.name}周围，${foeName(g)}守着这一带，打败他之后才能传送过去。`,true);return}}S.hero.x=o.x;S.hero.y=o.y;S.warpedTo=o.id;reveal();sel=null;plan=null;G.lastHk=null;sfx('spell');modal=null;toast(ally('传送阵光芒一闪，{you}已经到了。'));render()},
 heal(el){return;const need=S.hero.maxHp-S.hero.hp;const k=el.dataset.i==='full'?need:Math.min(+el.dataset.i,need);const c=k*healPrice();if(!k||S.gold<c)return;S.gold-=c;S.hero.hp+=k;sfx('heal');toast(`英雄恢复了 ${k} 点生命，花费 ${c} 金。`);render()},
 removeMode(){rmSel=null;rmFrom=modal===townHTML?'openTown':'deck';modal=removeHTML;render()},rmPick(el){const c=el.dataset.i||null;rmSel=rmSel===c?null:c;render()},upMode(el){upSel=null;upFrom=(el&&el.dataset&&el.dataset.i)||null;modal=upgradeHTML;render()},townGo(el){townSel=el.dataset.i||null;bldPick=null;modal=townHTML;render()},bldPick(el){bldPick=el.dataset.i;render()},upPick(el){const c=el.dataset.i||null;upSel=upSel===c?null:c;sfx('card');render()},upgrade(el){const c=el.dataset.i,pr=upPrice(c);const i=S.deck.indexOf(c);if(i<0||S.gold<pr||!canUp(c))return;S.deck[i]=c+'+';S.gold-=pr;sfx('coin');upSel=null;toast(ally(`「${CARDS[c].n}」操练完毕，如今是「${CARDS[c+'+'].n}」了。`));render()},
 openTown(){modal=townHTML;render()},
 remove(el){if(S.deck.length<=6||S.battle)return;const i=S.deck.indexOf(el.dataset.i);if(i<0)return;S.deck.splice(i,1);sfx('click');rmSel=null;toast(ally(`「${CARDS[el.dataset.i].n}」已经遣散了，{you}。`));modal=removeHTML;render()},
 lvPick(el){const o=el.dataset.i,h=S.hero;
  if(o.startsWith('rx:')){if(h.rx&&!h.rx.includes(o.slice(3)))h.rx.push(o.slice(3));see('rx',o.slice(3));sfx('level');modal=null;nextPending();return}
  if(o==='energy'){h.energy=Math.min(9,h.energy+1);modal=null;nextPending()}
  else if(o==='hp'){h.maxHp+=6;h.hp=Math.min(h.maxHp,h.hp+6);modal=null;nextPending()}
  else if(o==='card'){modal=pickCardHTML;render()}
  else if(o==='remove'){modal=lvRemoveHTML;render()}},
 lvCard(el){if(el.dataset.i){S.deck.push(el.dataset.i);sfx('card')}else{S.gold+=60+20*S.ch;sfx('coin')}modal=null;nextPending()},
 lvRemove(el){const i=S.deck.indexOf(el.dataset.i);if(i>=0&&S.deck.length>1)S.deck.splice(i,1);modal=null;nextPending()},
 rwPick(el){if(el.dataset.i){S.deck.push(el.dataset.i);sfx('card');mlog(`「${CARDS[el.dataset.i].n}」加入了牌组。`)}else if(S.rw&&S.rw.cards&&S.rw.cards.length&&S.rw.skipGold){S.gold+=S.rw.skipGold;sfx('coin');mlog(`跳过选卡，拿了 ${S.rw.skipGold} 金币。`)}modal=null;nextPending()},
 card(el){clickCard(+el.dataset.i)},
 tgP(el){const B=S.battle,i=+el.dataset.i;if(B.selCard===null||B.burnOnly||busy)return;const c=CARDS[B.hand[B.selCard]];if(c.t==='unit')placeUnit(B.selCard,i);else playSpell(B.selCard,i)},
 tgE(el){const B=S.battle;if(B.selCard===null||B.burnOnly||busy)return;playSpell(B.selCard,+el.dataset.i)},
 tgCmd(){const B=S.battle;if(B.selCard===null||B.burnOnly||busy)return;playSpell(B.selCard,'cmd')},
 tgHero(){const B=S.battle;if(B.selCard===null||B.burnOnly||busy)return;playSpell(B.selCard,'hero')},
 insp(el){const B=S.battle;if(!B)return;const k=el.dataset.i;B.insp=null;if(!k){render();return}modal=()=>`<div class="fieldmodal">${inspHTML(k,true)}</div><div class="row" style="justify-content:center;margin-top:8px"><button data-a="closeModal">关闭</button></div>`;render()},
 cardPlay(el){const B=S.battle;const i=+el.dataset.i;modal=null;selectCard(i);const c=CARDS[B.hand[i]];if(B.selCard===i&&!B.burnOnly&&c&&c.t==='spell'&&c.tgt==='none')ACT.cast()},
 cardBurn(el){const B=S.battle;const i=+el.dataset.i;modal=null;B.selCard=i;B.burnOnly=true;B.burnArm=true;burn();render()},
 auto(){const B=S.battle;if(!B||B.over)return;if(B.auto){B.auto=false;render();return}if(busy)return;B.auto=true;B.autoUsed=true;modal=null;render();autoRun()},
 async claimWin(){const B=S.battle;if(!B||B.over!=='win'||busy)return;busy=true;B.auto=false;
  if(B.par==null&&!G.sim&&(!G.fast||G.parFast)){await waitMs(30);const o2=S.objs.find(x=>x.id===B.obj);const v=o2?await computePar(o2):null;if(S.battle!==B){busy=false;return}B.par=v;busy=true}
  winBattle()},
 endTurn(){const B=S.battle;if(!B||busy||B.over||!B.tactic)return;dropSkillCards(B);if(sacOpen(B)){B.sacPick=null;modal=sacHTML;render();return}endTurn()},retreat,
 burn(){burn()},
 skillCard(){const B=S.battle;if(!B||busy)return;if(B.selCard!==null&&isSkill(B.hand[B.selCard])){dropSkillCards(B);render();return}modal=()=>`<div class="cardmodal">${skillCardHTML(B,true)}</div><div class="row" style="justify-content:center;margin-top:8px">${skillReady(B)&&!busy?'<button class="pri" data-a="skillUse">使用</button>':''}<button data-a="closeModal">关闭</button></div>`;render()},
 skillUse(){const B=S.battle;modal=null;if(!B||busy)return;if(B.selCard!==null&&isSkill(B.hand[B.selCard])){dropSkillCards(B);render();return}if(!skillReady(B)){const st=B.sk||{};toast(st.cd>0?'武将技还在冷却。':'武将技现在不能用。');return}if(B.selCard!==null){B.selCard=null;B.burnOnly=false}ACT.useSkill()},
 useSkill(){const B=S.battle;if(!B||busy||!skillReady(B))return;dropSkillCards(B);const h=curHero();skCard(h);B.hand.push('sk:'+h.id);const i=B.hand.length-1;if(h.sk.tgt==='none'){useSkillOn(i,null);return}if(h.sk.tgt==='allyUnit'&&!B.p.some(x=>x)){B.hand.pop();toast('场上没有友军单位。');render();return}B.selCard=i;B.burnOnly=false;render()},
 sacPick(el){const B=S.battle;B.sacPick=+el.dataset.i;render()},
 sacDo(){const B=S.battle;if(B.sacPick==null)return;B.selCard=B.sacPick;B.burnArm=true;B.sacPick=null;burn();if(sacOpen(B)){render();return}modal=null;endTurn()},
 sacSkip(){modal=null;const B=S.battle;B.sacPick=null;endTurn()},
 changelog(){modal=changelogHTML;render()},
 cast(){const B=S.battle;if(!B||B.selCard===null||B.burnOnly)return;playSpell(B.selCard,null)},
 tactic(el){const B=S.battle;if(!B||B.tactic)return;B.tactic=el.dataset.i;const T=B.tactic;sfx('battle');log(`你选择了战术：${TACTICS[T].n}。`);
  if(T==='frostp')B.en=Math.max(0,B.en-1);
  if(T==='horde')drawCards(1);
  if(T==='hunt'){[...B.e,...B.reserve].forEach(u=>u&&!isSpellItem(u)&&u.atk++);B.huntAtk=1;const es=B.e.filter(Boolean).sort((a,b)=>effAtk(b)-effAtk(a));if(es.length)addSt(es[0],'mark',1,true)}

  render()},
};
G.act=(name,data={})=>{const el={dataset:data};return ACT[name](el,{target:null})};
G.estimate=(o,n)=>estimate(o,n);G.select=(x,y)=>{sel={x,y};plan=null;render()};G.autoBattle=async()=>{const B=S.battle;if(!B.tactic){const pref=B.tacOpts.filter(t=>!['blood','plagueo','holy'].includes(t));ACT.tactic({dataset:{i:(pref[0]||B.tacOpts[0])}})}while(S.battle===B&&!B.over&&B.turn<80){simTurn();if(B.over)break;await endTurn()}if(!B.over){S.hero.hp=0;checkEnd()}if(B.over==='win'&&S.battle===B)ACT.claimWin()};G.EST=EST;G.objAt=objAt;G.guardOf=(x,y)=>guardOf(x,y);G.findPathPublic=(x,y)=>findPath(x,y);G.state=()=>S;G.startChapterDev=(c,f)=>startChapter(c,f,[]);G.load=s=>{S=s;busy=false;modal=null;render()};G.getModal=()=>modal;G.ACT=ACT;G.CARDS=CARDS;G.STORY=STORY;G.ST=ST;G.REACT=REACT;G.MON=MON;G.CHAPTERS=CHAPTERS;G.armyOf=o=>armyOf(o);G.FACTIONS=FACTIONS;G.isBusy=()=>busy;G.modal=()=>modal;G.curStep=()=>S&&S.screen==='map'?curStep():null;G.sealed=()=>sealed();G.questNpc=o=>questNpc(o);
['pointerdown','keydown','touchend'].forEach(t=>document.addEventListener(t,()=>{if(G.fast)return;const sim=G.sim;G.sim=false;ac();G.sim=sim},{capture:true,passive:true}));
app.addEventListener('click',e=>{if(NOCLICK){NOCLICK=false;return}if(G.sim&&!G.fast)return;if(!G.fast){const sim=G.sim;G.sim=false;ac();G.sim=sim;syncMusic()}const el=e.target.closest('[data-a]');if(!el||!app.contains(el))return;const f=ACT[el.dataset.a];if(f)f(el,e)});
app.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='slotName'){const b=document.querySelector('.modal .pri');if(b)b.click();return}if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-a]')){e.preventDefault();e.target.click()}});
function aimLunge(){if(G.sim||typeof document==='undefined'||!S||!S.battle)return;const B=S.battle;
 const a=document.querySelector('.cr.lunge-up,.cr.lunge-down,.cr.lunge-shoot');if(!a)return;const t=document.querySelector('.cr.tgtd,.cmd.tgtd');
 // Ranged attackers stay put and fire a projectile streak at the target instead of flying over.
 if(a.classList.contains('lunge-shoot')){if(!t||B.projAt===B.lungeAt)return;B.projAt=B.lungeAt;const ra=a.getBoundingClientRect(),rt=t.getBoundingClientRect();
  const x0=ra.left+ra.width/2,y0=ra.top+ra.height/2,dx=rt.left+rt.width/2-x0,dy=rt.top+rt.height/2-y0,ang=Math.atan2(dy,dx)*180/Math.PI;
  const u=[...B.p,...B.e].find(x=>x&&x.lunge==='shoot');const el=u&&(CARDS[u.id]||{}).el||(u&&MON[u.id]||{}).el||'';
  const p=document.createElement('div');p.className='proj proj-'+(el||'arrow');p.style.left=x0+'px';p.style.top=y0+'px';p.style.transform=`translate(-50%,-50%) rotate(${ang}deg)`;document.body.appendChild(p);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{p.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(${ang}deg)`;p.style.opacity='1'}));setTimeout(()=>p.remove(),420);return}
 const el=Date.now()-(B.lungeAt||0);a.style.animationDelay=`-${Math.min(el,450)}ms`;if(!t)return;
 const ra=a.getBoundingClientRect(),rt=t.getBoundingClientRect();let dx=(rt.left+rt.width/2)-(ra.left+ra.width/2),dy=(rt.top+rt.height/2)-(ra.top+ra.height/2);
 const L=Math.hypot(dx,dy)||1,m=Math.min(L-Math.min(ra.height,rt.height)*0.5,L*0.75);const k=Math.max(20,m)/L;const fzEl=document.querySelector('.fz');const zf=(+(fzEl?.style.zoom)||1)*(+(fzEl?.dataset.k)||1);dx/=zf;dy/=zf;
 a.style.setProperty('--lx',`${Math.round(dx*k)}px`);a.style.setProperty('--ly',`${Math.round(dy*k)}px`)}
{const r0=render;render=function(){r0();aimLunge()}}
render();driveLoadLib();
}

