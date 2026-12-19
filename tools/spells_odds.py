import random, itertools, sys
E1=['fire','grass','water']; E2=E1+['air','rock']; E3=E2+['light','dark']
# multiplicator atacator->apărător
def mult(a,d):
    strong={('fire','grass'),('grass','water'),('water','fire'),('fire','air'),('water','rock'),('rock','fire'),('air','grass'),('light','dark'),('dark','light')}
    weak={('fire','water'),('grass','fire'),('water','grass'),('grass','air'),('fire','rock')}
    if (a,d) in strong: return 2
    if (a,d) in weak: return .5
    if d=='dark': return 1 if a in ('dark','fire','air') else .5
    if d=='light': return 1 if a in ('rock','light','water') else .5
    return 1
# (cost,dmg,copies per element)
DECK={1:[(0,1,4),(1,2,3),(2,3,2),(3,4,1)],
      2:[(0,1,2),(1,2,3),(2,3,2),(3,5,2),(4,6,1)],
      3:[(0,1,1),(1,3,2),(2,4,2),(3,5,2),(4,6,1),(5,8,1)]}
ELS={1:E1,2:E2,3:E3}
def deck(z): return [(e,c,d) for e in ELS[z] for c,d,n in DECK[z] for _ in range(n)]
DK={z:deck(z) for z in (1,2,3)}
def best(hand,el,mana,maxc=6):
    b=0
    for r in range(1,min(len(hand),maxc)+1):
        for s in itertools.combinations(hand,r):
            if sum(c for _,c,_ in s)<=mana:
                b=max(b,sum(d*mult(e,el) for e,_,d in s))
    return b
def hand(zone):
    if zone==1: return random.sample(DK[1],3)
    if zone==2: return random.sample(DK[1],2)+random.sample(DK[2],3)
    if zone==3: return random.sample(DK[1],1)+random.sample(DK[2],2)+random.sample(DK[3],2)
def rate(zone,power,mana,n=3000,hz=None):
    w=0
    for _ in range(n):
        el=random.choice(ELS[zone]); h=hand(hz or zone)
        w+= best(h,el,mana)>=power
    return w/n
if __name__=='__main__':
    for z,rng,ms in [(1,range(1,7),(1,2,3)),(2,range(3,11),(2,3,4)),(3,range(5,15),(3,4,5))]:
        for m in ms:
            print(z,'mana',m,' '.join(f'P{p}:{rate(z,p,m,1500):.0%}' for p in rng))
