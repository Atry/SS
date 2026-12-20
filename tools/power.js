// Card power model. Run: node tools/power.js [src/game.js]
// Every card is priced in "damage-equivalent points" (DP) and compared with the cost curve.
// Curve: a card costing c energy should be worth CURVE(c) = 2.5*c + 3.5 DP.
//   - 2.5 DP per energy: one energy buys about one attack's worth of a common unit over its life.
//   - 3.5 DP card overhead: playing a card uses a draw, so cheap cards must be dense.
// Unit value = attacks over its life + HP it soaks + on-hit statuses + other effects (EF).
//   Attacks = 0.5 + HP/4, between 1 and 2.5 (an enemy hit is ~4; units live 2-3 turns), +0.5 with charge.
//   HP is worth 0.5 DP per point (enemy damage it absorbs). On-hit statuses count at 70%.
//   Energy (⚡ in MANA): each point per turn is worth 2.5 DP × 60% for every later turn the unit is alive.
// Damage to enemies is worth 0.9 DP per point (enemy value per HP, from the enemy roster),
// spells add 20% for being instant and targeted, so 1 spell damage = 1.08 DP.
// Area effects hit AOE_N = 2.5 enemies (or allies) on average.
// Conditional payoffs (need statuses already on the board) assume a typical setup and are
// discounted by COMBO = 0.75 for the setup risk.
// Rarity premium: C 1.0, R 1.1, E 1.2, L 1.3 of the curve. Flag cards outside 0.85..1.15 of target.
const fs=require('fs');
const src=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'../src/game.js'),'utf8');
const ATTACKS=2.5,HPV=0.5,DMG=0.9,SPELL=1.2,AOE_N=2.5,COMBO=0.75;
const CURVE=c=>2.5*c+3.5;
const EN_DP=2.5; // one energy is worth what it buys on the curve
const MANA=(()=>{const m=src.match(/const MANA=\{([^}]*)\}/);const o={};if(m)for(const x of m[1].matchAll(/(\w+):(\d+)/g))o[x[1]]=+x[2];return o})();
const RAR={C:1,R:1.1,E:1.2,L:1.3};
// DP per stack of a status. Enemy debuffs: extra damage or damage prevented over its duration.
const ST={mark:2,burn:1.5,poison:1.5,curse:1,sunder:1.5,weak:1.5/*per turn*/,frozen:1.5,fear:2.5,
  shield:1,guard:1.2,regen:1,str:2,insp:2.5/*combo key for many payoffs*/,holy:1.5};
const sd=(o)=>Object.entries(o).reduce((a,[k,n])=>a+ST[k]*n,0);
const D=n=>n*DMG*SPELL;
// Spell values in DP, hand-specified from the card text.
const SP={
 arrow:()=>D(7)+sd({mark:1}),
 frost:()=>D(7)+sd({frozen:1}),
 fire:()=>D(7)+sd({burn:2})+2,             // +2: your units add burn on hit this turn
 breath:()=>D(4)*2+sd({burn:2})+COMBO*D(3),
 shatter:()=>sd({sunder:4}),
 hex:()=>sd({curse:2,sunder:3}),
 dread:()=>sd({fear:1,weak:2,curse:1}),
 toxfire:()=>sd({poison:4})+COMBO*sd({burn:4}),
 thorns:()=>sd({poison:1})+COMBO*sd({poison:6})+sd({mark:1}),
 harvest:()=>COMBO*D(8*2),                 // typical 8 poison+curse
 detonate:()=>COMBO*(D(7*4)-sd({burn:2,poison:2,curse:1,sunder:2})), // 7 stacks, loses the debuffs
 judge:()=>COMBO*D(8+15)-5,                // typical 15 buff stacks; -5 for halving them
 heal:()=>8,
 stone:()=>sd({guard:3,shield:3}),
 bless:()=>AOE_N*sd({insp:1,shield:1}),
 flare:()=>AOE_N*sd({mark:1,sunder:1}),
 plague:()=>(AOE_N+1)*sd({poison:2}),
 dragonroar:()=>AOE_N*sd({weak:2}),
 wingbuffet:()=>6,                          // delays one attacker a turn
 sanct:()=>AOE_N*sd({shield:1,holy:1})+3,
 fqueen:()=>AOE_N*sd({regen:2,insp:1}),
 dragonrage:()=>AOE_N*sd({str:2})+COMBO*AOE_N*sd({shield:2}),
 warbanner:()=>AOE_N*(0.5*sd({str:3})+0.5*sd({insp:1})),
 forge:()=>COMBO*sd({str:3,guard:1})+2,
 runestorm:()=>(AOE_N+1)*COMBO*sd({sunder:3}),
 dreadking:()=>(AOE_N+1)*sd({fear:1,curse:2}),
 apoc:()=>(AOE_N+1)*sd({fear:1,curse:2}),
 chain:()=>AOE_N*(D(3)+sd({sunder:1})),
 blizzard:()=>AOE_N*(D(2)+sd({frozen:2})),
 thunder:()=>4*D(6)-1.5*6*HPV,              // a board wipe: ~4 enemies; also hits ~1.5 of your own units
 icebreak:()=>COMBO*AOE_N*0.5*D(4*2.5),     // half the enemies frozen, 2 stacks, some numb (x2)
 volleyp:()=>COMBO*AOE_N*D(4),
 miasma:()=>COMBO*AOE_N*(D(3*2)-sd({poison:1.5})),
 doom:()=>COMBO*AOE_N*D(2*2),
 shieldbash:()=>COMBO*AOE_N*(D(3*2)-sd({shield:1.5})),
 bloom:()=>COMBO*AOE_N*D(2*2),
 sweep:()=>COMBO*AOE_N*D(4),
 rally:()=>AOE_N*(2*DMG+sd({insp:1})),        // units attack a turn early
 muster:()=>CURVE(3)-3.5,
 regroup:()=>4,haste:()=>7,ambush:()=>4,
// Terrain spells are combo enablers whose value depends on surface chains; this model under-prices them.
 rain:()=>4,oilpot:()=>4,mire:()=>5,flood:()=>4,ember:()=>6,firewall:()=>6,spark:()=>COMBO*6,
 iceplain:()=>AOE_N*0.6*sd({frozen:1})+3,
};
// Unit effect values in DP (hand estimates of the ef text at a typical board).
// Only the 1-cost units are hand-priced so far; higher units' non-attack effects are not priced yet.
const EF={militia:1,nskel:1,ngob:1.5,dwarfw:2,elfarch:1.5,drummer:2*ST.insp,acolyte:2+ST.holy};
const out=[];
for(const l of src.split('\n')){
 const m=l.match(/defC\('([a-z0-9]+)','([A-Z])',\{(.*)$/);if(!m)continue;const [,id,r,body]=m;
 const g=k=>{const x=body.match(new RegExp('\\b'+k+':(\\d+)'));return x?+x[1]:0};
 const t=(body.match(/t:'(\w+)'/)||[])[1];if(t!=='unit'&&t!=='spell')continue;
 const isSpell=t==='spell',base=g('cost');
 const cost=isSpell&&base>=1?base:base+1;   // mirrors defC
 let v;
 if(isSpell){if(!SP[id])continue;v=SP[id]()}
 else{const atk=g('atk'),hp=g('hp')*2,ef=(body.match(/ef:'([^']*)'/)||[,''])[1];
  // fragile units get fewer attacks: one enemy hit is about 4 damage
  const att=Math.max(1,Math.min(ATTACKS,0.5+hp/4))+(g('charge')?0.5:0);
  // on-hit statuses parsed from the effect text; other effects come from EF
  let hit=0;const re=/攻击(?:还)?施加([^；。]*)/g;let mm;const NM={标记:'mark',燃烧:'burn',中毒:'poison',诅咒:'curse',破甲:'sunder',虚弱:'weak',冰冻:'frozen',恐惧:'fear'};
  while(mm=re.exec(ef))for(const [zh,k] of Object.entries(NM)){const x=mm[1].match(new RegExp('(?:(\\d+) 层)?'+zh));if(x)hit+=ST[k]*(x[1]?+x[1]:1)}
  // ⚡: +n energy each turn it is alive at turn start (about att-0.5 turns); energy unused for lack of cards: counts 60%
  const en=MANA[id]||0;
  v=atk*att+hp*HPV+(g('ranged')?1+atk*0.5:0)+hit*att*0.7+en*EN_DP*0.6*Math.max(0,att-0.5)+(EF[id]||0)}
 const tgt=CURVE(cost)*RAR[r];out.push({id,r,t,cost,v:+v.toFixed(1),tgt:+tgt.toFixed(1),ratio:+(v/tgt).toFixed(2)});
}
const only=process.argv[3];
for(const o of out.filter(o=>!only||o.t===only).sort((a,b)=>a.ratio-b.ratio))
 console.log(`${o.ratio<0.85?'LOW ':o.ratio>1.15?'HIGH':'    '} ${o.id.padEnd(11)}${o.r} ${o.t.padEnd(5)} c${o.cost} value ${String(o.v).padStart(5)} target ${String(o.tgt).padStart(5)} ratio ${o.ratio}`);
