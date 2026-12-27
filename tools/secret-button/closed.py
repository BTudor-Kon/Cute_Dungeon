# Closed-eye variants for the secret button (cream ink, button rest state). Usage: python3 closed.py <out folder>; copy the chosen one to assets/ui/secret/t-closed.png
import sys, math, random
src=open(__file__.replace('closed.py','draw_v5.py')).read().split('# 1 closed')[0]
src=src.replace("CX,CY=48,38","CX,CY=49,39")
exec(src)
OUTD=sys.argv[1].rstrip('/')+'/'
def save2(im,name):
    im=im.resize((CW*OUT,CH*OUT),Image.LANCZOS); grain(im).save(OUTD+name+'.png')
# A: the one from before (lid, crease, 5 lashes)
im=new(); d=ImageDraw.Draw(im); eye_closed(d,CREAM); save2(im,'closed-a')
# B: lid + long curled lashes + 3 small spikes above (angel sun)
im=new(); d=ImageDraw.Draw(im)
brush(d,bez((CX-13,CY-1),(CX,CY+8),(CX+13,CY-1),40),2.1,CREAM,'taper')
for a in (-0.8,-0.45,-0.15,0.15,0.45,0.8):
    x=CX+a*11.5; y=CY+3.6*(1-a*a)
    brush(d,bez((x,y),(x+a*2.5,y+3.5),(x+a*5.5,y+4.6),12),1.2,CREAM,'start')
for ang,L in ((-90,9),(-60,5.5),(-120,5.5)):
    r=math.radians(ang); x0=CX+math.cos(r)*5; y0=CY-2+math.sin(r)*5
    brush(d,[(x0,y0),(x0+math.cos(r)*L,y0+math.sin(r)*L)],1.5,CREAM,'start')
save2(im,'closed-b')
# C: lid with double line, tear drop under, thin halo arc above
im=new(); d=ImageDraw.Draw(im)
brush(d,bez((CX-12,CY),(CX,CY+8),(CX+12,CY),40),2.0,CREAM,'taper')
brush(d,bez((CX-10,CY+2.5),(CX,CY+10),(CX+10,CY+2.5),40),0.8,CREAM,'taper')
for a in (-0.6,0,0.6):
    x=CX+a*9; y=CY+6.2*(1-a*a)+0.6
    brush(d,[(x,y),(x+a*1.5,y+3)],1.0,CREAM,'start')
tx,ty=CX+4.5,CY+9.5
d.ellipse([P(tx-1.3,ty+1),P(tx+1.3,ty+3.6)],fill=CREAM); d.polygon([P(tx-1.2,ty+2),P(tx,ty-0.6),P(tx+1.2,ty+2)],fill=CREAM)
d.arc([P(CX-9,CY-14),P(CX+9,CY-4)],200,340,fill=CREAM,width=int(.9*K))
save2(im,'closed-c')
# D: scratchy sketch lid (like the white sketch picture), crossing marks
rnd=random.Random(7); im=new(); d=ImageDraw.Draw(im)
for k in range(4):
    j=lambda: rnd.uniform(-0.9,0.9)
    brush(d,bez((CX-13+j(),CY+j()),(CX+j(),CY+7+j()),(CX+13+j(),CY+j()),30),0.8,CREAM,'taper',0.1,rnd)
for (x0,y0,x1,y1) in [(CX,CY+5,CX,CY+10),(CX-7,CY+3,CX-9,CY+7),(CX+7,CY+3,CX+9,CY+7),(CX,CY-6,CX,CY-1)]:
    brush(d,[(x0,y0),(x1,y1)],0.9,CREAM,'flat',0.1,rnd)
save2(im,'closed-d')
# E (chosen 27 Dec): C without the tear and without the halo, with the 3-spike crown of B, centred in the square
im=new(); d=ImageDraw.Draw(im)
brush(d,bez((CX-12,CY),(CX,CY+8),(CX+12,CY),40),2.0,CREAM,'taper')
brush(d,bez((CX-10,CY+2.5),(CX,CY+10),(CX+10,CY+2.5),40),0.8,CREAM,'taper')
for a in (-0.6,0,0.6):
    x=CX+a*9; y=CY+6.2*(1-a*a)+0.6
    brush(d,[(x,y),(x+a*1.5,y+3)],1.0,CREAM,'start')
for ang,L in ((-90,9),(-60,5.5),(-120,5.5)):
    r=math.radians(ang); x0=CX+math.cos(r)*5; y0=CY+0.5+math.sin(r)*4
    brush(d,[(x0,y0),(x0+math.cos(r)*L,y0+math.sin(r)*L)],1.5,CREAM,'start')
a=np.array(im); ys,xs=np.nonzero(a[...,3]>20)
dx=round(CX*K-(xs.min()+xs.max())/2); dy=round(CY*K-(ys.min()+ys.max())/2)
im=Image.fromarray(np.roll(np.roll(a,dy,0),dx,1)); save2(im,'closed-e')
