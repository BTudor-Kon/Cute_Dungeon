# Red rings (click state) of the secret button, 2 layers: t-rings (rings, thorns, dots) and t-reye0 (small slit eye, diagonal at the start; the big eye t-reye comes from cut.py).
# Usage: python3 rings.py <out folder>
import sys, math, random
src=open(__file__.replace('rings.py','draw_v5.py')).read().split('# 1 closed')[0].replace("CX,CY=48,38","CX,CY=48,38")
exec(src)
OUTD=sys.argv[1].rstrip('/')+'/'
def save2(im,name): grain(im.resize((CW*OUT,CH*OUT),Image.LANCZOS)).save(OUTD+name+'.png')
rnd=random.Random(30); im=new(); d=ImageDraw.Draw(im); ie=new(); de=ImageDraw.Draw(ie)
for R0,nk in ((15,5),(20,6)):
    for k in range(nk):
        a0=rnd.uniform(0,2*math.pi); span=rnd.uniform(1.6,4.6); rr=R0+rnd.uniform(-1.2,1.2)
        pts=[(CX+math.cos(a0+span*t/40)*rr,CY+math.sin(a0+span*t/40)*rr) for t in range(41)]
        brush(d,pts,rnd.uniform(.7,1.5),RED,'taper',0.15,rnd)
for k in range(7):
    a=rnd.uniform(0,2*math.pi); r=rnd.choice([17.5,22.5]); x,y=CX+math.cos(a)*r,CY+math.sin(a)*r
    nx,ny=math.cos(a),math.sin(a); tx,ty=-ny,nx
    d.polygon([P(x-tx*1.6,y-ty*1.6),P(x+nx*3.2,y+ny*3.2),P(x+tx*1.6,y+ty*1.6)],outline=RED,width=int(.6*K))
top,bot=almond(CX,CY,22,8); brush(de,top,0.9,RED,'taper'); brush(de,bot,0.9,RED,'taper')
dm=[(CX,CY-6.5),(CX+2,CY),(CX,CY+6.5),(CX-2,CY)]; de.polygon([P(*p) for p in dm],outline=RED,width=int(.8*K))
for k in range(6): y=CY-4+k*1.6; brush(de,[(CX-1.2,y),(CX+1.2,y+0.8)],0.4,RED,'flat')
for k in range(10):
    a=rnd.uniform(0,2*math.pi); r=rnd.uniform(9,26); x,y=CX+math.cos(a)*r,CY+math.sin(a)*r; s=rnd.uniform(.3,.8); d.ellipse([P(x-s,y-s),P(x+s,y+s)],fill=RED)
save2(im,'t-rings'); save2(ie,'t-reye0')   # t-reye0: the small eye, shown diagonal at the start
