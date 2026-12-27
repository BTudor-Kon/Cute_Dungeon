# Desene originale în stil tatuaj (tuș cu pensulă), straturi pentru butonul secret.
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, math, random
K=8; OUT=3; CW,CH=96,72; CX,CY=48,38   # display px; square 38x38 centered at (48,38)
def P(x,y): return (x*K,y*K)
def new(): return Image.new('RGBA',(CW*K,CH*K),(0,0,0,0))
def bez(p0,p1,p2,n=40,p3=None):
    pts=[]
    for i in range(n+1):
        t=i/n;u=1-t
        if p3 is None: x=u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0]; y=u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]
        else: x=u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0]; y=u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]
        pts.append((x,y))
    return pts
def brush(d,pts,w,col,prof='taper',jit=0.0,rnd=None):
    rnd=rnd or random.Random(1); n=len(pts); L=[];R=[]
    for i,(x,y) in enumerate(pts):
        a=pts[max(0,i-1)];b=pts[min(n-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy) or 1; nx,ny=-dy/l,dx/l
        t=i/(n-1)
        if prof=='taper': ww=w*math.sin(math.pi*t)**0.6
        elif prof=='start': ww=w*(1-t)**0.8
        elif prof=='end': ww=w*t**0.8
        else: ww=w
        ww=max(ww,0.05)+rnd.uniform(-jit,jit)*w
        L.append(P(x+nx*ww/2,y+ny*ww/2)); R.append(P(x-nx*ww/2,y-ny*ww/2))
    d.polygon(L+R[::-1],fill=col)
def almond(cx,cy,w,h,n=60):
    top=bez((cx-w/2,cy),(cx,cy-h*1.0),(cx+w/2,cy),n); bot=bez((cx+w/2,cy),(cx,cy+h*1.0),(cx-w/2,cy),n); return top,bot
def grain(im,amt=0.18,seed=2):
    a=np.array(im).astype(float); rng=np.random.default_rng(seed); n=rng.random(a.shape[:2])
    a[...,3]*= (1-amt*(n>0.72))   # speckle holes like printed ink
    return Image.fromarray(a.clip(0,255).astype(np.uint8))
def save(im,name):
    im=im.resize((CW*OUT,CH*OUT),Image.LANCZOS); grain(im).save(f'out/{name}.png')
INK=(16,12,14,255); CREAM=(236,226,200,255); RED=(232,22,18,255); WHITE=(245,242,236,255)
# ---- wings: 2 upper + 2 lower, scalloped trailing edge (feathers), like a tattoo flash ----
def wing_shape(root, tip, ctrl, scallops, side, up, width):
    lead=bez(root,ctrl,tip,36)
    # trailing edge: a second curve away from the leading edge, with feather scallops
    mx,my=(root[0]+tip[0])/2,(root[1]+tip[1])/2; dx,dy=tip[0]-root[0],tip[1]-root[1]; l=math.hypot(dx,dy); nx,ny=-dy/l,dx/l
    # pick the normal that points away from ctrl
    cxv=ctrl[0]-mx; cyv=ctrl[1]-my
    if nx*cxv+ny*cyv>0: nx,ny=-nx,-ny
    c2=(mx+nx*width,my+ny*width)
    base=bez(tip,c2,(root[0]+nx*1.5,root[1]+ny*1.5),60)
    trail=[]
    for i,(x,y) in enumerate(base):
        t=i/(len(base)-1)
        bump=abs(math.sin(math.pi*t*scallops))*2.4*(1-0.6*t)
        trail.append((x+nx*bump,y+ny*bump))
    return lead, trail
def wings(d, fill, line, lw=2.2, rnd=None, feathers=True):
    rnd=rnd or random.Random(4)
    specs=[]  # (root, ctrl, tip, scallops, up)
    for side in (-1,1):
        specs.append(((CX+side*6,CY-5),(CX+side*10,CY-24),(CX+side*24,CY-31),4,True,8))
        specs.append(((CX+side*9,CY-1),(CX+side*24,CY-10),(CX+side*41,CY-6),4,True,7))
        specs.append(((CX+side*7,CY+5),(CX+side*14,CY+18),(CX+side*27,CY+30),3,False,7))
    for root,ctrl,tip,sc,up,wd in specs:
        side=1 if tip[0]>CX else -1
        lead,trail=wing_shape(root,tip,ctrl,sc,side,up,wd)
        poly=[P(*p) for p in lead+trail]
        d.polygon(poly,fill=fill)
        brush(d,lead,lw*1.25,line,'start',0.04,rnd)
        brush(d,trail,lw,line,'flat',0.05,rnd)
        if feathers:
            for k in (1,2,3):
                t=k/4; a=lead[int(t*(len(lead)-1))]; b=trail[int((1-t)*(len(trail)-1))]
                m=((a[0]*.45+b[0]*.55),(a[1]*.45+b[1]*.55))
                brush(d,bez(a,m,b,12),lw*0.55,line,'taper',0.05,rnd)
def rays(d,col,long=1.0,w=2.4):
    for (dx,dy,L) in [(0,-1,13*long),(0,1,17*long),(-1,0,14*long),(1,0,14*long)]:
        brush(d,bez((CX+dx*5,CY+dy*5),(CX+dx*(5+L/2),CY+dy*(5+L/2)),(CX+dx*(5+L),CY+dy*(5+L)),20),w if abs(dx)+abs(dy)<1.2 else w*0.7,col,'start')
def eye_open(d,line,iris_fill,pupil,lw=1.8,white=None):
    top,bot=almond(CX,CY,24,8.5)
    if white: d.polygon([P(*p) for p in top+bot],fill=white)
    d.ellipse([P(CX-5.4,CY-5.4),P(CX+5.4,CY+5.4)],fill=iris_fill)
    d.ellipse([P(CX-5.4,CY-5.4),P(CX+5.4,CY+5.4)],outline=line,width=int(1.3*K))
    d.ellipse([P(CX-2.6,CY-2.6),P(CX+2.6,CY+2.6)],fill=pupil)
    brush(d,top,lw*1.2,line,'taper'); brush(d,bot,lw,line,'taper')
    brush(d,bez((CX-11,CY-6.5),(CX,CY-13),(CX+11,CY-6.5),20),lw*0.7,line,'taper')   # upper lid crease
def eye_closed(d,col,lw=1.9):
    lid=bez((CX-12,CY),(CX,CY+8.5),(CX+12,CY),40); brush(d,lid,lw,col,'taper')
    brush(d,bez((CX-11,CY-1.5),(CX,CY-7),(CX+11,CY-1.5),30),lw*0.6,col,'taper')
    for a in (-0.75,-0.35,0,0.35,0.75):
        x=CX+a*10.5; y=CY+4.2*(1-a*a)+0.3
        brush(d,[(x,y),(x+a*2.2,y+2.2),(x+a*3.2,y+4.2)],1.1,col,'start')
# 1 closed (cream ink, for rest on dark)
im=new(); d=ImageDraw.Draw(im); eye_closed(d,CREAM); save(im,'t-closed')
# 2 angel: wings layer split l/r for opening, eye+rays layer (black ink, used on paper-white square)
for side,name in ((-1,'t-wing-l'),(1,'t-wing-r')):
    im=new(); d=ImageDraw.Draw(im); wings(d,WHITE,INK)
    a=np.array(im)
    if side<0: a[:, CX*K:]=0
    else: a[:, :CX*K]=0
    save(Image.fromarray(a),name)
im=new(); d=ImageDraw.Draw(im); rays(d,INK); eye_open(d,INK,WHITE,INK,white=WHITE)
# halo ring behind eye (thin ink circle like the flash)
d.arc([P(CX-11,CY-11),P(CX+11,CY+11)],200,340,fill=INK,width=int(.8*K))
save(im,'t-angel-eye')
# 3 sketch frames (white scratchy outlines on black), 2 variants for flicker
for v in (0,1):
    rnd=random.Random(10+v); im=new(); d=ImageDraw.Draw(im)
    for k in range(4):
        j=lambda: rnd.uniform(-1.3,1.3)
        top=bez((CX-13+j(),CY+j()),(CX+j(),CY-10+j()),(CX+13+j(),CY+j()),30); bot=bez((CX+13+j(),CY+j()),(CX+j(),CY+10+j()),(CX-13+j(),CY+j()),30)
        brush(d,top,0.9,WHITE,'taper',0.1,rnd); brush(d,bot,0.9,WHITE,'taper',0.1,rnd)
    for (x0,y0,x1,y1) in [(CX,CY-12,CX,CY-7),(CX,CY+7,CX,CY+12),(CX-6,CY-8,CX-9,CY-11),(CX+6,CY+8,CX+9,CY+11),(CX+7,CY-8,CX+10,CY-10)]:
        brush(d,[(x0+rnd.uniform(-.5,.5),y0),(x1+rnd.uniform(-.5,.5),y1)],0.9,WHITE,'flat',0.1,rnd)
    for k in range(5):
        x=CX+rnd.uniform(-1.6,1.6); brush(d,[(x,CY-5+rnd.uniform(0,1.5)),(x+rnd.uniform(-.4,.4),CY+5-rnd.uniform(0,1.5))],0.7,WHITE,'taper',0.1,rnd)
    save(im,f't-sketch{v}')
# 4 red rings frame (scratchy concentric rings, thorns, slit diamond eye)
rnd=random.Random(30); im=new(); d=ImageDraw.Draw(im)
for R0,nk in ((15,5),(20,6)):
    for k in range(nk):
        a0=rnd.uniform(0,2*math.pi); span=rnd.uniform(1.6,4.6); rr=R0+rnd.uniform(-1.2,1.2)
        pts=[(CX+math.cos(a0+span*t/40)*rr,CY+math.sin(a0+span*t/40)*rr) for t in range(41)]
        brush(d,pts,rnd.uniform(.7,1.5),RED,'taper',0.15,rnd)
for k in range(7):
    a=rnd.uniform(0,2*math.pi); r=rnd.choice([17.5,22.5]); x,y=CX+math.cos(a)*r,CY+math.sin(a)*r
    nx,ny=math.cos(a),math.sin(a); tx,ty=-ny,nx
    d.polygon([P(x-tx*1.6,y-ty*1.6),P(x+nx*3.2,y+ny*3.2),P(x+tx*1.6,y+ty*1.6)],outline=RED,width=int(.6*K))
top,bot=almond(CX,CY,22,8); brush(d,top,0.9,RED,'taper'); brush(d,bot,0.9,RED,'taper')
dm=[(CX,CY-6.5),(CX+2,CY),(CX,CY+6.5),(CX-2,CY)]; d.polygon([P(*p) for p in dm],outline=RED,width=int(.8*K))
for k in range(6): y=CY-4+k*1.6; brush(d,[(CX-1.2,y),(CX+1.2,y+0.8)],0.4,RED,'flat')
for k in range(10):
    a=rnd.uniform(0,2*math.pi); r=rnd.uniform(9,26); x,y=CX+math.cos(a)*r,CY+math.sin(a)*r; s=rnd.uniform(.3,.8); d.ellipse([P(x-s,y-s),P(x+s,y+s)],fill=RED)
save(im,'t-rings')
# 5 evil still: wings filled black with red ink, red eye with round pupil, drips
for side,name in ((-1,'t-ewing-l'),(1,'t-ewing-r')):
    im=new(); d=ImageDraw.Draw(im); wings(d,(12,6,8,255),RED,2.0,random.Random(8))
    a=np.array(im)
    if side<0: a[:, CX*K:]=0
    else: a[:, :CX*K]=0
    save(Image.fromarray(a),name)
im=new(); d=ImageDraw.Draw(im)
# top center wing (like the 4th image), black with red outline
lead=bez((CX-4,CY-7),(CX-6,CY-20),(CX,CY-27),20); lead2=bez((CX,CY-27),(CX+6,CY-20),(CX+4,CY-7),20)
d.polygon([P(*p) for p in lead+lead2],fill=(12,6,8,255)); brush(d,lead,1.3,RED,'start'); brush(d,lead2,1.3,RED,'end')
brush(d,bez((CX-2,CY-10),(CX,CY-17),(CX+2,CY-10),10),.6,RED,'taper')
top,bot=almond(CX,CY,24,9); d.polygon([P(*p) for p in top+bot],fill=(10,4,6,255))
brush(d,top,2.2,RED,'taper'); brush(d,bot,2.0,RED,'taper')
d.ellipse([P(CX-5.2,CY-5.2),P(CX+5.2,CY+5.2)],outline=RED,width=int(1.4*K)); d.ellipse([P(CX-1.8,CY-1.8),P(CX+1.8,CY+1.8)],fill=RED)
for x,L in ((CX-6,9),(CX+7,6),(CX-1,4)):
    brush(d,[(x,CY+8),(x,CY+8+L*0.6),(x,CY+8+L)],1.0,RED,'start')
    d.ellipse([P(x-.6,CY+8+L+1),P(x+.6,CY+8+L+2.2)],fill=RED)
save(im,'t-evil-eye')
# preview sheet
names=['t-closed','t-wing-l','t-sketch0','t-rings','t-ewing-l']
