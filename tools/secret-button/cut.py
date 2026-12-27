# Cuts the eye out of the owner's red rings picture (the wide open eye with the slit pupil) for the secret button.
# Old note: cuts the owner's red rings picture into layers of the secret button (288x216, 3x of the 96x72 layer box).
# Usage: python3 cut.py <rings.png> <output folder, e.g. assets/ui/secret/>
# rings.png: red scratchy rings around a slit eye, on black. Layers: t-rings (rings only), t-reye (the eye inside).
import sys, numpy as np
from PIL import Image
W,H=288,216
EX,EY=144,114            # centre of the 38x38 button inside the layer box (CSS transform-origin 48px 38px)
c=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
r=c[...,0]-0.5*(c[...,1]+c[...,2]); a=np.clip((r-45)/(150-45),0,1)
a[1450:]=0               # signature at the bottom left out
cx,cy,R=447,812,520      # eye centre in the picture, half size of the square we keep
h,w=a.shape
sq=np.zeros((2*R,2*R),np.float32); ok=np.zeros_like(sq,bool)
y0,x0=cy-R,cx-R
ys,xs=slice(max(0,y0),min(h,y0+2*R)),slice(max(0,x0),min(w,x0+2*R))
sq[ys.start-y0:ys.stop-y0, xs.start-x0:xs.stop-x0]=a[ys,xs]; ok[ys.start-y0:ys.stop-y0, xs.start-x0:xs.stop-x0]=True
ok[:, :8]=False; ok[:, -(2*R-(w-x0))-8:]=False   # the rings run off the left and right edges of the picture
rot=np.rot90(sq)                                  # fill those edges from the top/bottom of the rings
sq=np.where(ok,sq,rot)
yy,xx=np.mgrid[0:2*R,0:2*R]-R
sq*=np.clip((505-np.hypot(xx,yy))/15,0,1)
eye=(xx**2/300**2+yy**2/178**2)<1
def layer(m,name,s=0.139):
    rgba=np.dstack([np.full_like(sq,232),np.full_like(sq,22),np.full_like(sq,18),sq*m*255]).astype(np.uint8)
    im=Image.fromarray(rgba,'RGBA'); n=round(2*R*s); im=im.resize((n,n),Image.LANCZOS)
    can=Image.new('RGBA',(W,H),(0,0,0,0)); can.alpha_composite(im,(round(EX-n/2),round(EY-n/2))); can.save(sys.argv[2].rstrip('/')+'/'+name+'.png')
layer(eye,'t-reye',0.17)   # the rings themselves come from rings.py
