import re,random
p='/home/user/game/src/game.js';s=open(p).read()
R={'burn':'fire','fireEl':'fire','poison':'poison','frozen':'ice','elec':'storm','curse':'hex','fear':'hex','weak':'hex','mark':'hunt','sunder':'hunt','shield':'ward','guard':'ward','holy':'ward','regen':'life','insp':'might','str':'might','rage':'might'}
cards={}
for m in re.finditer(r"defC\('([a-z0-9]+)','(.)',\{([^}]*)\}",s):
  k,r,body=m.groups()
  give=re.findall(r"'([a-z]+)'",(re.search(r"give:\[([^\]]*)\]",body) or [None,''])[1]) if 'give:' in body else []
  pay=re.findall(r"'([a-z]+)'",(re.search(r"pay:\[([^\]]*)\]",body) or [None,''])[1]) if 'pay:' in body else []
  legend='legend:1' in body
  cards[k]=dict(r=r,give={R[x] for x in give if x in R},pay={R[x] for x in pay if x in R},legend=legend)
# surfaces: oilpot = fire half (oil), rain = storm half (water), spark = storm source
cards['oilpot']['give'].add('fire');cards['rain']['give'].add('storm')
routes=['fire','poison','ice','storm','hex','hunt','ward','life','might']
ch1=['哥布林营地','狼群','荒坟','山口守军','兽人斥候','女妖巢穴','亡者军团','巨魔桥头','兽人哨所','食人魔部落','巫妖墓穴','黑龙','黑暗领主的要塞']
skip={'redeploy','regroup','ambush','haste','muster','rain','spark','oilpot','plague','flare','volleyp','miasma','doom','icebreak','shieldbash','bloom','sweep','chain','blizzard','thunder'}
def pool(route,side,maxr):
  ok={'C':0,'R':1,'E':2,'L':3}
  return sorted(k for k,c in cards.items() if k not in skip and not c['legend'] and ok[c['r']]<=maxr and route in c[side] and not (route in c['give'] and route in c['pay']))
def fix(m):
  name,ally,lst=m.group(1),m.group(2),m.group(3)
  if name=='黑暗领主的先锋':return m.group(0)
  cs=[c.strip().strip("'") for c in lst.split(',') if c.strip()]
  rnd=random.Random(name)
  ch=1 if name in ch1 else 2
  maxr=1 if ch==1 else 2
  # base: original signature cards (first distinct few, 2 copies each max)
  seen=[];[seen.append(c) for c in cs if c not in seen]
  base=[c for c in seen if c not in ('oilpot','rain','plague','flare','volleyp','miasma','doom','icebreak','shieldbash','bloom','sweep','spark')][:3]
  out=[]
  for c in base: out+= [c] if cards.get(c.rstrip('+'),{}).get('legend') else [c,c]
  aoe=[c for c in seen if c in ('oilpot','rain','plague','flare','volleyp','miasma','doom','icebreak','shieldbash','bloom','sweep','spark')]
  out+=aoe  # one copy each
  covered=set().union(*[cards[c.rstrip('+')]['give']|cards[c.rstrip('+')]['pay'] for c in out if c.rstrip('+') in cards])
  rs=[r for r in routes]; rnd.shuffle(rs)
  rs=sorted(rs,key=lambda r:r in covered)  # prefer new routes
  added=0
  for i,r in enumerate(rs):
    if added>=4:break
    side='give' if i%2==0 else 'pay'
    pl=[k for k in pool(r,side,maxr) if k not in out]
    if len(pl)<2: side='pay' if side=='give' else 'give';pl=[k for k in pool(r,side,maxr) if k not in out]
    if len(pl)<2:continue
    out+=rnd.sample(pl,2);added+=1
  return f"'{name}':{{ally:'{ally}',cards:[{','.join(repr(c) for c in out)}]"
s2,n=re.subn(r"'([^']+)':\{ally:'([^']+)',cards:\[([^\]]*)\]",fix,s);print(n)
open(p,'w').write(s2)
