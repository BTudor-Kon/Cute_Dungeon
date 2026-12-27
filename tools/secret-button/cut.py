# Cuts the owner's 4 secret-button pictures into the button layers (288x216, eye centre at 144,114).
# Usage: python3 cut.py <folder with the pictures> <output folder, e.g. assets/ui/secret/>
# Pictures: angel.png (black winged eye on paper), evil.png (red winged eye on black),
#           sketch.png (white sketchy eye on black), rings.png (red scratchy rings on black).
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
import sys
U=sys.argv[1].rstrip('/')+'/'
W,H=288,216
# the 38x38 button sits at canvas x 90..204, y 60..174 (3x). The angel art is centred in it, which puts the eye at EX,EY;
# every layer puts its eye there (CSS transform-origin = EX/3, EY/3 = 50px 37px).
EX,EY=150,111
CX,CY=EX,EY
OUT=sys.argv[2].rstrip('/')+'/'
import os; os.makedirs(OUT,exist_ok=True)

def place(rgba, cx, cy, s):
    """scale rgba (H,W,4 uint8, straight alpha) by s and put point (cx,cy) at canvas centre"""
    im=Image.fromarray(rgba,'RGBA')
    # premultiply for clean resize
    a=rgba[...,3:4].astype(np.float32)/255
    pm=np.concatenate([(rgba[...,:3]*a).astype(np.uint8),rgba[...,3:4]],2)
    im=Image.fromarray(pm,'RGBA')
    w,h=im.size; nw,nh=round(w*s),round(h*s)
    im=im.resize((nw,nh),Image.LANCZOS)
    can=Image.new('RGBA',(W,H),(0,0,0,0))
    can.paste(im,(round(CX-cx*s),round(CY-cy*s)))
    p=np.asarray(can).astype(np.float32); al=p[...,3:4]/255
    rgb=np.where(al>0,p[...,:3]/np.maximum(al,1e-6),0)
    return Image.fromarray(np.concatenate([np.clip(rgb,0,255),p[...,3:4]],2).astype(np.uint8),'RGBA')

def save(im,name): im.save(OUT+name+'.png')

# ---------- ref 1: black ink on paper (angel) ----------
g=np.asarray(Image.open(U+'angel.png').convert('L')).astype(np.float32)
g=nd.median_filter(g,3)
alpha=np.clip((215-g)/(215-70),0,1)          # paper ~235 -> 0, ink ~30 -> 1
alpha[alpha<0.12]=0
h,w=g.shape; yy,xx=np.mgrid[0:h,0:w]
ex,ey=367,318
core=((xx-ex)**2+(yy-ey)**2<78**2)|((abs(yy-ey)<13)&(abs(xx-ex)<300))|((abs(xx-ex)<13)&(yy>150)&(yy<590))
ink=lambda m: np.dstack([np.full_like(g,16),np.full_like(g,12),np.full_like(g,14),alpha*m*255]).astype(np.uint8)
S1=0.18
save(place(ink(core),ex,ey,S1),'t-angel-eye')
save(place(ink(~core&(xx<ex)),ex,ey,S1),'t-wing-l')
save(place(ink(~core&(xx>=ex)),ex,ey,S1),'t-wing-r')
# closed eye: the eye almond of ref 1 squashed to a lid line
eye=((xx-ex)**2/75**2+(yy-ey)**2/40**2<1)
cl=ink(eye); ci=Image.fromarray(cl,'RGBA')
bb=(ex-80,ey-45,ex+80,ey+45); ci=ci.crop(bb)
ci=ci.resize((160,int(90*0.26)),Image.LANCZOS)
c2=np.zeros((h,w,4),np.uint8); c2[ey-11:ey-11+ci.size[1],ex-80:ex+80]=np.asarray(ci)
# a few lashes under the lid, same ink
from PIL import ImageDraw
li=Image.fromarray(c2,'RGBA'); d=ImageDraw.Draw(li)
for k in range(-3,4):
    x0=ex+k*19; y0=ey+8-abs(k)*1.5
    d.line([(x0,y0),(x0+k*4,y0+16-abs(k)*2)],fill=(16,12,14,255),width=7)
cz=np.asarray(li).copy(); cz[...,0]=236; cz[...,1]=226; cz[...,2]=200   # cream: at rest the button is dark
save(place(cz,ex,ey,S1),'t-closed')

# ---------- ref 4: red lines on black (evil), wings filled black ----------
b=np.asarray(Image.open(U+'evil.png').convert('RGB')).astype(np.float32)
r=b[...,0]-0.5*(b[...,1]+b[...,2])
r=nd.median_filter(r,3)
ra=np.clip((r-45)/(150-45),0,1)
h4,w4=r.shape; y4,x4=np.mgrid[0:h4,0:w4]
lines=ra>0.25
sil=nd.binary_fill_holes(nd.binary_closing(lines,iterations=4))
sil=nd.binary_opening(sil,iterations=2)
fa=np.maximum(ra,sil*0.97)                          # opaque black fill under the red
col=np.dstack([232*ra+12*(1-ra),22*ra+8*(1-ra),18*ra+8*(1-ra)])
ev=np.dstack([col,fa*255]).astype(np.uint8)
e4x,e4y=368,373
ecore=((x4-e4x)**2/128**2+(y4-e4y)**2/82**2<1)
S4=0.165
def m4(m): e=ev.copy(); e[...,3]=(e[...,3]*m).astype(np.uint8); return e
save(place(m4(ecore),e4x,e4y,S4),'t-evil-eye')
save(place(m4(~ecore&(x4<e4x)),e4x,e4y,S4),'t-ewing-l')
save(place(m4(~ecore&(x4>=e4x)),e4x,e4y,S4),'t-ewing-r')

# ---------- ref 2: white sketch eye on black -> 2 flicker frames ----------
w2=np.asarray(Image.open(U+'sketch.png').convert('L')).astype(np.float32)
a2=np.clip((w2-60)/(200-60),0,1)
sk=np.dstack([np.full_like(w2,245),np.full_like(w2,242),np.full_like(w2,236),a2*255]).astype(np.uint8)
S2=0.19
save(place(sk,357,563,S2),'t-sketch0')
im=Image.fromarray(sk,'RGBA').transpose(Image.FLIP_LEFT_RIGHT).rotate(3,center=(736-357,563))
save(place(np.asarray(im),736-357,563,S2*1.04),'t-sketch1')

# ---------- ref 3: red scratchy rings (signature at the bottom left out) ----------
c3=np.asarray(Image.open(U+'rings.png').convert('RGB')).astype(np.float32)
r3=c3[...,0]-0.5*(c3[...,1]+c3[...,2]); a3=np.clip((r3-45)/(150-45),0,1); a3[1450:]=0
cx3,cy3,rad=447,812,447
y3,x3=np.mgrid[0:a3.shape[0],0:a3.shape[1]]; a3[(x3-cx3)**2/300**2+(y3-cy3)**2/178**2<1]=0   # the eye inside the rings is left out, the evil eye sits there
sq=a3[cy3-447:cy3+447,0:894]; sq=np.maximum(sq,sq[::-1,::-1]); a3=np.zeros_like(a3); a3[cy3-447:cy3+447,0:894]=sq; a3*=np.clip((440-np.hypot(x3-cx3,y3-cy3))/20,0,1)   # right edge of the ring runs off the picture: fill it from the opposite side
rg=np.dstack([np.full_like(r3,232),np.full_like(r3,22),np.full_like(r3,18),a3*255]).astype(np.uint8)
save(place(rg,cx3,cy3,58/rad),'t-rings')
