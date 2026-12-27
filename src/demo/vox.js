// DEMO TEST (27 Dec 2026): voxel props for the Demo Test map. Separate from the game: delete src/demo/ and the DEMO lines in game.js to remove it.
// Voxel "sprite-stack" renderer: pixel-art objects (art res) over a smooth ground (2x res).
const hx=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
const RAMP={
 oak:['#121f1c','#18332c','#1f4a33','#286237','#367c3a','#52983f','#7db24a','#a9c95e'].map(hx),
 oak2:['#131f1b','#1a3529','#234c2c','#30652e','#467f31','#669a39','#90b44c'].map(hx),
 olive:['#1a2422','#263630','#374a3c','#4b604a','#627a56','#7f9265','#a3ac7c'].map(hx),
 cypress:['#0f1b1b','#142a26','#1a3a30','#224a37','#2f5f3f','#43784a','#62935a'].map(hx),
 umbrella:['#131f1e','#1a3029','#22432f','#2e5934','#40733a','#5c8f43'].map(hx),
 trunk:['#1f1517','#3a2522','#573a2c','#77553b','#987452'].map(hx),
 wall:['#5c4a4c','#87716a','#b49d87','#d8c6a7','#eee2c6','#fbf4e2'].map(hx),
 wall2:['#5a4848','#866a62','#b18f78','#d3b496','#ead3b2','#f7e9d0'].map(hx),
 roof:['#3a1a1f','#62262a','#8c3a31','#b05238','#cc6c45','#e48e5c','#f3b07c'].map(hx),
 stone:['#2b2a35','#45444f','#625f69','#827d84','#a49ea0','#c8c2bc','#e6e0d6'].map(hx),
 wood:['#24170f','#3d2818','#5a3c22','#7b552f','#9c703f','#bf8f55'].map(hx),
 snow:['#4b5675','#6c7a9a','#909fbf','#b6c4dc','#d8e3f0','#f2f7fc','#ffffff'].map(hx),
 spine:['#0b161d','#10232a','#163331','#1e453b','#295745','#386b50','#4c8160'].map(hx),
 rockc:['#1a1726','#2a2540','#3c3557','#51486c','#685d82','#8277a0'].map(hx),
 cyan:['#0b1e3c','#103f6e','#1574a6','#25aed5','#5fdcf0','#b5f6ff','#ffffff'].map(hx),
 pink:['#240b33','#4a1660','#7a2a92','#ad48c2','#d97de6','#f5b8fb','#ffffff'].map(hx),
 teal:['#062626','#0b4744','#11716a','#1fa596','#4fd7c0','#a6f7e6','#ffffff'].map(hx),
 amber:['#3a1606','#6e2c0a','#a54b12','#d9761e','#f7a43e','#ffd27a','#fff3c8'].map(hx),
 stem:['#3d3550','#6a6084','#9d93b5','#cfc6e0','#efe9f7'].map(hx),
 coal:['#08070b','#121018','#1d1a26','#2c2838','#403a50'].map(hx),
 iron:['#15151c','#2b2b36','#454655','#676a7a','#9396a6'].map(hx),
 flowerR:['#5a1020','#9a1f33','#d33b4c','#f06e72','#ffb0a8'].map(hx),
 flowerY:['#5b3b08','#a26b10','#dba322','#f5d34a','#fff09a'].map(hx),
 flowerW:['#6a6a86','#a3a3bd','#d2d2e2','#f2f2fa','#ffffff'].map(hx),
 flowerP:['#2c1450','#4f2a8a','#7b4cc0','#a682e6','#d6c2ff'].map(hx),
 reed:['#2a3618','#435522','#62782f','#86993f','#b2bd60'].map(hx),
 lily:['#173a22','#225a2c','#327a35','#4c9a3f','#79bb52'].map(hx),
 shutter:['#152a24','#1f4235','#2c5d45','#3e7b57','#5a9a6c'].map(hx),
 lantern:['#3a1606','#a54b12','#f7a43e','#ffe9a8','#ffffff'].map(hx),
};
const B4=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
function H3(x,y,z,s=0){let h=(Math.floor(x)*374761393+Math.floor(y)*668265263+Math.floor(z)*1442695041+s*982451653)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;}
function vnoise(x,y,s=0){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);const a=H3(xi,yi,0,s),b=H3(xi+1,yi,0,s),c=H3(xi,yi+1,0,s),d=H3(xi+1,yi+1,0,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,y,s=0){return vnoise(x,y,s)*.5+vnoise(x*2.1,y*2.1,s+1)*.3+vnoise(x*4.3,y*4.3,s+2)*.2;}
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];};
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

// ---------- object library ----------
function canopy(a,cx,cy,clumps,ramp,{bump=0.22,cl=3,flowers=null,fr=0.06,glossy=0}={}){
 for(const [ox,oy,oz,r] of clumps){const X=cx+ox,Y=cy+oy;
  for(let x=-r;x<=r;x+=0.7)for(let y=-r;y<=r;y+=0.7){const d2=x*x+y*y;if(d2>r*r*1.1)continue;
   for(let z=-r;z<=r;z+=0.7){const wx=X+x,wy=Y+y,wz=oz+z;const re=r*(1-bump/2+bump*H3(wx/cl,wy/cl,wz/cl,7));if(d2+z*z>re*re)continue;
    // only near-surface voxels
    if(d2+z*z<(re-2.2)*(re-2.2))continue;
    let n=norm([x/r+(H3(wx/cl,wy/cl,wz/cl,3)-.5)*.7,y/r+(H3(wx/cl,wy/cl,wz/cl,4)-.5)*.7,z/r+(H3(wx/cl,wy/cl,wz/cl,5)-.5)*.6+0.15]);
    let v=a.lit(n)+(H3(wx/2,wy/2,wz/2,9)-.5)*0.12+(oz+z)/400;
    if(flowers&&n[2]>0.2&&H3(wx,wy,wz,11)<fr){a.emit(wx,wy,wz,flowers,0.55+v*0.45);continue;}
    a.emit(wx,wy,wz,ramp,v);}}}}
function trunk(a,x,y,h,r,ramp=RAMP.trunk,lean=[0,0]){for(let z=0;z<h;z+=0.7){const t=z/h,rr=r*(1-t*0.35)+(z<4?1.2:0);const X=x+lean[0]*t*t*h,Y=y+lean[1]*t*t*h;for(let ang=0;ang<6.28;ang+=0.35/rr){const nx=Math.cos(ang),ny=Math.sin(ang);a.emit(X+nx*rr,Y+ny*rr,z,ramp,a.lit([nx,ny,0])+(H3(ang*3,z/3,0,2)-.5)*.15);}}}
function oak(a,x,y,s,size=1){const h=(26+H3(s,1,0)*12)*size,R=(20+H3(s,2,0)*7)*size;trunk(a,x,y,h+R*0.4,3.2*size);const cl=[];const n=Math.round(9+size*6);
 for(let i=0;i<n;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*R*0.8;cl.push([Math.cos(ang)*rr,Math.sin(ang)*rr*0.85,h+R*0.55+(H3(s,i,3)-.3)*R*0.7-rr*0.35,(8+H3(s,i,4)*6)*size]);}
 cl.push([0,0,h+R*0.75,R*0.62]);canopy(a,x,y,cl,size>1.05?RAMP.oak2:RAMP.oak);}
function olive(a,x,y,s){const h=14+H3(s,1,0)*6;trunk(a,x,y,h+6,2.4,RAMP.trunk,[H3(s,5,0)-.5,0]);const cl=[];for(let i=0;i<9;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*13;cl.push([Math.cos(ang)*rr,Math.sin(ang)*rr*.8,h+8+(H3(s,i,3)-.5)*8,5+H3(s,i,4)*4]);}canopy(a,x,y,cl,RAMP.olive,{bump:.35,cl:2});}
function cypress(a,x,y,s,hh=1){const H=(84+H3(s,1,0)*34)*hh,R=8+H3(s,2,0)*2.5;trunk(a,x,y,10,2.2);const cl=[];for(let z=10;z<H;z+=5){const t=(z-10)/(H-10);const r=R*Math.pow(Math.sin(Math.PI*Math.min(1,t*0.95+0.08)),0.75)*(t<0.2?0.85+t*.75:1)+1.2;cl.push([(H3(s,z,1)-.5)*2,(H3(s,z,2)-.5)*2,z,r]);}
 canopy(a,x,y,cl,RAMP.cypress,{bump:.3,cl:2.5});}
function umbrella(a,x,y,s){const h=62+H3(s,1,0)*16,lean=[(H3(s,3,0)-.5)*0.35,(H3(s,4,0)-.5)*0.2];trunk(a,x,y,h,3,RAMP.trunk,lean);const tx=x+lean[0]*h,ty=y+lean[1]*h;const cl=[];for(let i=0;i<16;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*26;cl.push([Math.cos(ang)*rr,Math.sin(ang)*rr*0.85,h+4+(H3(s,i,3))*6-rr*0.12,7+H3(s,i,4)*4]);}canopy(a,tx,ty,cl,RAMP.umbrella,{bump:.28});}
function bush(a,x,y,s,size=1,flowers=null,ramp=RAMP.oak){const cl=[];const n=3+Math.round(H3(s,0,1)*3);for(let i=0;i<n;i++){const ang=H3(s,i,1)*6.28,rr=H3(s,i,2)*7*size;cl.push([Math.cos(ang)*rr,Math.sin(ang)*rr*.8,5*size+H3(s,i,3)*3,(5+H3(s,i,4)*3)*size]);}canopy(a,x,y,cl,ramp,{flowers,fr:0.1});}
function flowersPatch(a,x,y,s,r,ramps){for(let i=0;i<r*r*0.12;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*r;const X=x+Math.cos(ang)*rr,Y=y+Math.sin(ang)*rr*0.8,h=2+H3(s,i,3)*2.5;const fr=ramps[Math.floor(H3(s,i,4)*ramps.length)];
 for(let z=0;z<h;z+=0.7)a.emit(X,Y,z,RAMP.reed,0.35+z/h*0.3);a.emit(X,Y,h,fr,0.8);a.emit(X+0.7,Y,h,fr,0.6);a.emit(X,Y,h+0.7,fr,0.95);}}
function grassTufts(a,x,y,s,r,n,ramp=RAMP.reed,maxH=8){for(let i=0;i<n;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*r;const X=x+Math.cos(ang)*rr,Y=y+Math.sin(ang)*rr;const h=Math.min(maxH,3+H3(s,i,3)*5);for(const [dx,dy] of [[-1,0],[0,0],[1,0],[0,.7]]){for(let z=0;z<h;z+=.7)a.emit(X+dx*(1+z/h),Y+dy,z,ramp,0.3+z/h*0.6);}}}
// house: centered at x,y; w along x, d along y, wall height h, gable along x
function house(a,x,y,{w=60,d=40,h=34,roof=24,s=0,wallR=RAMP.wall,roofR=RAMP.roof,ov=3,win=true,door=true,shutters=true,snowRoof=false,logs=false,woodR=RAMP.wood}={}){
 const hw=w/2,hd=d/2;
 const wallCol=(fx,fz,face)=>{ // returns [ramp,vMod]
  if(fz<4)return[RAMP.stone,-0.05+(H3(fx/3,fz/2,face,1)-.5)*.2];
  if(logs)return[woodR,((fz%6)<1?-0.25:0)+(H3(fx/6,fz/6|0,face)-.5)*.1];
  let r=wallR,m=(H3(fx/4|0,fz/3|0,face,s)-.5)*0.08;
  if(win){const per=face<2?Math.max(16,w/Math.max(1,Math.round(w/22))):Math.max(16,d/Math.max(1,Math.round(d/22)));const lx=((fx%per)+per)%per;const ww=7,wz0=Math.max(13,h*0.42),wz1=wz0+10;
   if(Math.abs(lx-per/2)<ww/2&&fz>wz0&&fz<wz1){const fr=Math.abs(lx-per/2)>ww/2-1.2||fz<wz0+1.2||fz>wz1-1.2;return fr?[RAMP.wall,0.95]:[RAMP.coal,0.2+(fz>wz1-3?0.35:0)];}
   if(shutters&&Math.abs(Math.abs(lx-per/2)-ww/2-2)<1.6&&fz>wz0&&fz<wz1)return[RAMP.shutter,0.4+((fz|0)%2)*0.1];}
  if(door&&face===0&&Math.abs(fx-(-hw+w*0.33))<5&&fz<20){return Math.abs(fx-(-hw+w*0.33))>3.8||fz>18.8?[RAMP.stone,0.6]:[RAMP.wood,0.35+((fx|0)%3===0?-0.15:0)];}
  if(fz>h-3)m-=0.18; return[r,m];};
 // walls
 for(let z=0;z<h;z+=0.7){for(let u=-hw;u<=hw;u+=0.7){let [r,m]=wallCol(u+hw,z,0);a.emit(x+u,y+hd,z,r,a.lit([0,1,0])+m+(r===wallR?0.24:0.08));[r,m]=wallCol(u+hw,z,1);a.emit(x+u,y-hd,z,r,a.lit([0,-1,0])+m+0.1);}
  for(let u=-hd;u<=hd;u+=0.7){let [r,m]=wallCol(u+hd,z,2);a.emit(x-hw,y+u,z,r,a.lit([-1,0,0])+m+0.12);[r,m]=wallCol(u+hd,z,3);a.emit(x+hw,y+u,z,r,a.lit([1,0,0])+m+0.12);}}
 // gable triangles
 for(let u=-hd;u<=hd;u+=0.7){const top=roof*(1-Math.abs(u)/(hd+ov));for(let z=h;z<h+top;z+=0.7){for(const sx of [-1,1]){const m=(H3(u/4|0,z/3|0,sx)-.5)*.08;a.emit(x+sx*hw,y+u,z,logs?woodR:wallR,a.lit([sx,0,0])+m+0.08);}}}
 // roof
 const slope=roof/(hd+ov);const nn=norm([0,slope,1]);
 for(let u=-hw-ov;u<=hw+ov;u+=0.7)for(let v=-hd-ov;v<=hd+ov;v+=0.6){const z=h+roof*(1-Math.abs(v)/(hd+ov));const n=[0,Math.sign(v)*nn[1],nn[2]];
  const along=(hd+ov-Math.abs(v));let m=((along%5)<1.1?-0.22:0)+((((u+(Math.floor(along/5)%2)*3)%6)+6)%6<0.8?-0.12:0)+(H3(u/3|0,along/5|0,s,2)-.5)*0.16;
  if(Math.abs(v)<1)m+=0.12;let r=roofR;if(snowRoof){r=RAMP.snow;m=0.02+(along<2?-0.3:0)+((along%5)<0.8?-0.08:0);}
  if(Math.abs(u)>hw+ov-1||Math.abs(v)>hd+ov-1)m-=0.25;
  a.emit(x+u,y+v,z,r,a.lit(n)+m+0.1);a.emit(x+u,y+v,z-1,r,a.lit(n)+m-0.2);}
 // chimney
 const cx=x+hw*0.45,cy=y-hd*0.25,ch=h+roof*0.75+10;for(let z=h+roof*0.3;z<ch;z+=0.7)for(let u=-3;u<=3;u+=0.7){a.emit(cx+u,cy+3,z,RAMP.stone,a.lit([0,1,0])-0.05);a.emit(cx+3,cy+u,z,RAMP.stone,a.lit([1,0,0]));a.emit(cx-3,cy+u,z,RAMP.stone,a.lit([-1,0,0]));}
 for(let u=-3;u<=3;u+=0.7)for(let v=-3;v<=3;v+=0.7)a.emit(cx+u,cy+v,ch,Math.abs(u)<2&&Math.abs(v)<2?RAMP.coal:RAMP.stone,0.5);}
function tower(a,x,y,{w=22,h=96,s=0}={}){house(a,x,y,{w,d:w,h,roof:10,s,win:true,door:false,shutters:false,ov:2});}
function rock(a,x,y,s,R,ramp=RAMP.stone,snow=false,flat=0.8){const facets=[];for(let i=0;i<14;i++){const t=H3(s,i,1)*6.28,p=Math.acos(H3(s,i,2)*1.6-0.6);facets.push(norm([Math.cos(t)*Math.sin(p),Math.sin(t)*Math.sin(p)*1.2,Math.cos(p)]));}
 for(let X=-R*1.2;X<=R*1.2;X+=0.7)for(let Y=-R;Y<=R;Y+=0.7)for(let Z=0;Z<=R*flat*1.2;Z+=0.7){let mx=-1e9,fi=0;for(let i=0;i<facets.length;i++){const f=facets[i];const d=X*f[0]+Y*f[1]*1.2+Z*f[2]/flat;if(d>mx){mx=d;fi=i;}}
  if(mx>R)continue;if(mx<R-2.4)continue;const n=facets[fi];let r=ramp,m=(H3(fi,s,0)-.5)*0.1;if(snow&&n[2]>0.45&&H3(X/2,Y/2,Z/2,s)>0.1){r=RAMP.snow;m=0.05;}a.emit(x+X,y+Y,Z,r,a.lit(n)+m);}}
function pine(a,x,y,s,size=1,snow=true){const H=(96+H3(s,1,0)*40)*size,R=(20+H3(s,2,0)*5)*size;trunk(a,x,y,H*0.3,2.6*size);const tiers=5+Math.round(size*2);
 for(let ti=0;ti<tiers;ti++){const t0=ti/tiers;const z0=H*(0.18+t0*0.74),hgt=H*0.26,rb=R*(1-t0*0.78);
  for(let z=0;z<hgt;z+=0.7){const t=z/hgt,r=rb*(1-t)*0.95+0.6;const zz=z0+z;for(let ang=0;ang<6.28;ang+=0.5/Math.max(1,r)){const jag=r*(0.82+0.3*H3(Math.floor(ang*5),ti,s));for(let rr=Math.max(0,jag-2.2);rr<=jag;rr+=0.7){
   const X=Math.cos(ang)*rr,Y=Math.sin(ang)*rr;const droop=(rr/Math.max(1,rb))*2.5;const n=norm([Math.cos(ang),Math.sin(ang),0.9]);let ramp=RAMP.spine,m=(H3(ang*6|0,zz/3|0,s,4)-.5)*.14;
   if(snow&&rr>jag-1.4&&((t<0.22&&H3(ang*7|0,zz|0,s,6)<0.6)||H3(ang*9|0,zz/2|0,s,7)<0.06)){ramp=RAMP.snow;m=0.05;}
   a.emit(x+X,y+Y,zz-droop,ramp,a.lit(n)+m);}}}}
 if(snow)for(let z=H*0.92;z<H;z+=0.7)a.emit(x,y,z,RAMP.snow,0.9);}
function crystal(a,x,y,s,h,ramp,glowCol){const tx=(H3(s,1,0)-.5)*0.6,ty=(H3(s,2,0)-.5)*0.6,r0=3+h*0.08;const n6=[];for(let i=0;i<6;i++){const t=i/6*6.28+H3(s,3,0);n6.push([Math.cos(t),Math.sin(t)]);}
 for(let z=0;z<h;z+=0.6){const t=z/h,r=t<0.72?r0:r0*(1-(t-0.72)/0.28);const X=x+tx*z,Y=y+ty*z;for(let i=0;i<6;i++){const [c1,s1]=n6[i],[c2,s2]=n6[(i+1)%6];for(let u=0;u<=1;u+=0.15){const px=c1*(1-u)+c2*u,py=s1*(1-u)+s2*u;const fn=norm([(c1+c2),(s1+s2),t>0.72?1.6:0.15]);
  a.emit(X+px*r,Y+py*r,z,ramp,a.lit(fn)*0.6+0.2+t*0.22+(u<0.12||u>0.88?0.14:0));}}}
 a.glow(x+tx*h*0.5,y+ty*h*0.5,h*0.45,h*0.55+8,glowCol,0.8);} // 27 Dec: smaller light around the crystal, brighter at its foot
function crystalCluster(a,x,y,s,size,ramp,gc){const n=3+Math.round(H3(s,0,9)*3);for(let i=0;i<n;i++){const ang=H3(s,i,1)*6.28,rr=H3(s,i,2)*8*size;crystal(a,x+Math.cos(ang)*rr,y+Math.sin(ang)*rr*0.8,s*7+i,(14+H3(s,i,3)*26)*size*(i===0?1.4:1),ramp,gc);}}
function mushroom(a,x,y,s,h,ramp,gc){const r=3+h*0.35;for(let z=0;z<h;z+=0.6)for(let ang=0;ang<6.28;ang+=0.5){a.emit(x+Math.cos(ang)*1.6,y+Math.sin(ang)*1.6,z,RAMP.stem,a.lit([Math.cos(ang),Math.sin(ang),0])+0.2);}
 for(let u=-r;u<=r;u+=0.6)for(let v=-r;v<=r;v+=0.6){const d=Math.hypot(u,v)/r;if(d>1)continue;const z=h+Math.sqrt(1-d*d)*r*0.55;const n=norm([u/r,v/r,1]);const spot=H3(u/2|0,v/2|0,s,5)>0.82;a.emit(x+u,y+v,z,ramp,spot?0.95:a.lit(n)*0.55+0.25);a.emit(x+u,y+v,z-0.7,ramp,0.3);}
 a.glow(x,y,h,h*1.8+10,gc,0.55);}
// a fence running up/down the map is seen from its narrow side, so it is built twice as thick (27 Dec)
function fenceLine(a,x0,y0,x1,y1){const len=Math.hypot(x1-x0,y1-y0);const nx=(x1-x0)/len,ny=(y1-y0)/len;const th=Math.abs(ny)>0.7?3:0;for(let u=0;u<=len;u+=0.6){const X=x0+nx*u,Y=y0+ny*u;const post=(u%22)<2.2;
 if(post)for(let z=0;z<17;z+=0.7){for(let w=0;w<=th;w+=1.5)a.emit(X+ny*w,Y-nx*w,z,RAMP.wood,a.lit([-ny,nx,0])+0.1+(z>15.5?0.25:0));a.emit(X+ny*(1.2+th),Y-nx*(1.2+th),z,RAMP.wood,a.lit([ny,-nx,0]));}
 for(const z of [8,13])for(let t=0;t<1.4;t+=0.7)for(let w=0;w<=th;w+=1.5)a.emit(X+ny*w,Y-nx*w,z+t,RAMP.wood,a.lit([0,0,1])*0.7+0.15-t*0.2);}}
function stoneWall(a,x0,y0,x1,y1,h=9){const len=Math.hypot(x1-x0,y1-y0);const nx=(x1-x0)/len,ny=(y1-y0)/len;for(let u=0;u<=len;u+=0.6)for(let z=0;z<h;z+=0.7)for(const side of [-1,1]){const X=x0+nx*u+ny*side*2.2,Y=y0+ny*u-nx*side*2.2;const m=((u+((z/3|0)%2)*3)%6<0.8||(z%3)<0.7)?-0.25:(H3(u/6|0,z/3|0,side)-.5)*.2;a.emit(X,Y,z,RAMP.stone,a.lit([ny*side,-nx*side,0])+m);}
 for(let u=0;u<=len;u+=0.6)for(let w=-2.2;w<=2.2;w+=0.7)a.emit(x0+nx*u+ny*w,y0+ny*u-nx*w,h,RAMP.stone,0.75+(H3(u/4|0,0,1)-.5)*.2);}
function cart(a,x,y,s){for(let X=-12;X<=12;X+=0.6)for(let Y=-8;Y<=8;Y+=0.6)for(let Z=4;Z<=18;Z+=0.7){const edge=Math.abs(X)>11.3||Math.abs(Y)>7.3;if(!edge&&Z>4.7)continue;const band=(Z>15.5||Z<6);
 a.emit(x+X,y+Y,Z,band?RAMP.iron:RAMP.wood,band?0.6:a.lit(Math.abs(X)>11.3?[Math.sign(X),0,0]:[0,Math.sign(Y),0])+((X+12)%6<0.7?-0.2:0));}
 for(let X=-10.5;X<=10.5;X+=0.7)for(let Y=-6.5;Y<=6.5;Y+=0.7){const hh=17+H3(X/3|0,Y/3|0,s)*5;a.emit(x+X,y+Y,hh,RAMP.coal,0.35+H3(X/2|0,Y/2|0,s,2)*0.5);}
 for(const wx of [-8,8])for(const wy of [-8.6,8.6])for(let ang=0;ang<6.28;ang+=0.2)for(let r=1;r<4.2;r+=0.7)a.emit(x+wx+Math.cos(ang)*r,y+wy,4.2+Math.sin(ang)*r,RAMP.iron,r>3.4?0.55:0.25);}
function rails(a,pts){a.noShadow(()=>{for(let i=0;i<pts.length-1;i++){const [x0,y0]=pts[i],[x1,y1]=pts[i+1];const len=Math.hypot(x1-x0,y1-y0);const nx=(x1-x0)/len,ny=(y1-y0)/len;for(let u=0;u<len;u+=0.6){const X=x0+nx*u,Y=y0+ny*u;
 if(u%7<2.4)for(let w=-8;w<=8;w+=0.6)a.emit(X+ny*w,Y-nx*w,0.6,RAMP.wood,0.45);for(const w of [-5,5]){a.emit(X+ny*w,Y-nx*w,2,RAMP.iron,0.85);a.emit(X+ny*w,Y-nx*w,1.3,RAMP.iron,0.4);}}}});}
function lantern(a,x,y,h=34){for(let z=0;z<h;z+=0.7)a.emit(x,y,z,RAMP.wood,0.4);for(let z=h;z<h+6;z+=0.7)for(let u=-2;u<=2;u+=0.7){a.emit(x+u,y+2,z,RAMP.lantern,0.85);a.emit(x+2,y+u,z,RAMP.lantern,0.7);}a.glow(x,y,h+3,46,[255,180,80],1);}
function bridge(a,x0,y0,x1,y1,w=16,stone=false){const len=Math.hypot(x1-x0,y1-y0);const nx=(x1-x0)/len,ny=(y1-y0)/len;for(let u=0;u<=len;u+=0.6){const t=u/len,arch=Math.sin(t*Math.PI)*7;for(let v=-w/2;v<=w/2;v+=0.6){const X=x0+nx*u+ny*v,Y=y0+ny*u-nx*v;
 a.emit(X,Y,3+arch,stone?RAMP.stone:RAMP.wood,0.55+((u%5)<0.7?-0.25:0)+(H3(u/5|0,0,2)-.5)*0.1);if(Math.abs(Math.abs(v)-w/2)<0.6)for(let z=3+arch;z<9+arch;z+=0.7)a.emit(X,Y,z,stone?RAMP.stone:RAMP.wood,a.lit([0,1,0])+(z>8+arch?0.2:-0.05));}
 if(stone)for(let z=0;z<3+arch;z+=0.7)for(const v of [-w/2,w/2])a.emit(x0+nx*u+ny*v,y0+ny*u-nx*v,z,RAMP.stone,a.lit([0,1,0])-0.1);}}
function reeds(a,x,y,s,n){for(let i=0;i<n;i++){const X=x+(H3(s,i,1)-.5)*14,Y=y+(H3(s,i,2)-.5)*8,h=8+H3(s,i,3)*9;for(let z=0;z<h;z+=0.7)a.emit(X+z*0.05,Y,z,RAMP.reed,0.3+z/h*0.5);if(H3(s,i,4)>0.6)for(let z=h;z<h+3;z+=0.7)a.emit(X+h*0.05,Y,z,RAMP.wood,0.5);}}
function lily(a,x,y,s){a.noShadow(()=>{for(let u=-4;u<=4;u+=0.6)for(let v=-3;v<=3;v+=0.6){if(u*u/16+v*v/9>1)continue;if(u>0&&Math.abs(v)<0.8)continue;a.emit(x+u,y+v,0.5,RAMP.lily,0.5+u*0.03);}if(H3(s,0,1)>0.5){a.emit(x-1,y,1.4,RAMP.flowerW,0.9);a.emit(x-1.6,y,1.4,RAMP.flowerP,0.8);}});}
function boat(a,x,y){for(let u=-12;u<=12;u+=0.6)for(let v=-5;v<=5;v+=0.6){const t=Math.abs(u)/12,w=5*(1-t*t);if(Math.abs(v)>w)continue;const rim=Math.abs(v)>w-1.2;a.emit(x+u,y+v,rim?3:1,RAMP.wood,rim?0.6:0.3);}}
// hero sprite 16x32 (billboard, no squash)
const HERO=['.....aaaaaa.....','....abbbbbba....','...abbccccbba...','...abccccccba...','...abcddddcba...','...abdeedeedba..','...abddddddba...','....addddda.....','.....affffa.....','...aagggggggaa..','..aghhgggghhgga.','..aghhgiigghhga.','..agggiiiiiggga.','.adgg.giig.ggda.','.add..gggg..dda.','.ad...gggg...da.','......gjjg......','.....gkkkkg.....','.....gkkkkg.....','.....gk..kg.....','.....gk..kg.....','.....gk..kg.....','.....gl..lg.....','....all..lla....'];
const HC={a:'#1a1420',b:'#9aa3b5',c:'#c7cfdc',d:'#f0c8a0',e:'#2a1e1e',f:'#d9a441',g:'#3b5ea8',h:'#c7cfdc',i:'#d9a441',j:'#5a3a22',k:'#2f3a55',l:'#4a2f20'};
function hero(a,x,y){const rows=HERO.length;HERO.forEach((row,r)=>[...row].forEach((ch,cIdx)=>{if(ch==='.')return;const C=hx(HC[ch]);const z=(rows-1-r)*(32/rows)*1.0;for(let dz=0;dz<32/rows;dz+=0.6)a.emit(x+cIdx-8,y,z+dz,[C,C,C],0.5);}));}
function cuteTree(a,x,y,s,size=1,ramp=RAMP.oak){const h=22*size;trunk(a,x,y,h+8,3*size);const cl=[[0,0,h+18*size,15*size],[-9*size,3,h+10*size,10*size],[9*size,2,h+11*size,10*size],[0,-6,h+26*size,10*size]];canopy(a,x,y,cl,ramp,{bump:0.04,cl:6});}
function cloudTree(a,x,y,s,size=1,ramp=RAMP.oak){const h=20*size;trunk(a,x,y,h+6,2.8*size);const cl=[];for(let t=0;t<3;t++){const r=(15-t*4)*size,z=h+8+t*12*size;for(let i=0;i<5;i++){const ang=i/5*6.28+t;cl.push([Math.cos(ang)*r*0.55,Math.sin(ang)*r*0.45,z,r*0.6]);}}canopy(a,x,y,cl,ramp,{bump:0.06,cl:5});}
function cuteBush(a,x,y,s,size=1,flowers=null,ramp=RAMP.oak){const cl=[[0,0,6*size,7*size],[-6*size,1,4*size,5*size],[6*size,1,4*size,5*size]];canopy(a,x,y,cl,ramp,{bump:0.05,cl:5,flowers,fr:0.18});}
function cuteRock(a,x,y,s,R,ramp=RAMP.stone){for(let X=-R;X<=R;X+=0.7)for(let Y=-R;Y<=R;Y+=0.7){const d=Math.hypot(X,Y*1.2)/R;if(d>1)continue;const z=Math.sqrt(1-d*d)*R*0.7;for(let zz=Math.max(0,z-2);zz<=z;zz+=0.7)a.emit(x+X,y+Y,zz,ramp,a.lit(E_norm([X/R,Y/R,0.9]))+0.1);}}
function shroom(a,x,y,s,h=8){for(let z=0;z<h;z+=0.6)for(let ang=0;ang<6.28;ang+=0.6)a.emit(x+Math.cos(ang)*1.8,y+Math.sin(ang)*1.8,z,RAMP.flowerW,0.7);const r=6;for(let u=-r;u<=r;u+=0.6)for(let v=-r;v<=r;v+=0.6){const d=Math.hypot(u,v)/r;if(d>1)continue;const z=h+Math.sqrt(1-d*d)*r*0.6;const spot=H3(u/2.5|0,v/2.5|0,s)>0.75;a.emit(x+u,y+v,z,spot?RAMP.flowerW:RAMP.flowerR,spot?0.9:a.lit(E_norm([u/r,v/r,1]))+0.1);}}
const E_norm=norm;
// ---------- Demo Test: extra props (medieval / farm / mine) ----------
RAMP.wheat=['#5a3d10','#8a6418','#b98f2a','#dcb848','#f2d870'].map(hx);
RAMP.thatch=['#3a2a12','#5e4420','#86652e','#ad8a40','#d0ae5a'].map(hx);
RAMP.moss=['#2a3420','#3f4e2c','#56683a','#72844a','#93a35e'].map(hx);
RAMP.oldroof=['#2a1c1e','#45292a','#613a33','#7c4f40','#966852'].map(hx);
RAMP.hay=['#5e4614','#8f6c1e','#bf9630','#e0bd50','#f4dc86'].map(hx);
RAMP.cloth=['#3a1e1a','#6a3226','#984a32','#c26a44','#e0956a'].map(hx);
function box(a,x,y,z0,w,d,h,ramp,{edge=-0.2,top=0.12}={}){const hw=w/2,hd=d/2;for(let u=-hw;u<=hw;u+=0.7)for(let v=-hd;v<=hd;v+=0.7){const e=(Math.abs(u)>hw-1||Math.abs(v)>hd-1)?edge:0;a.emit(x+u,y+v,z0+h,ramp,a.lit([0,0,1])+top+e);}
 for(let z=z0;z<z0+h;z+=0.7){const ez=(z<z0+1||z>z0+h-1)?edge:0;for(let u=-hw;u<=hw;u+=0.7){const e=(Math.abs(u)>hw-1?edge:0)+ez;a.emit(x+u,y+hd,z,ramp,a.lit([0,1,0])+e+0.05);a.emit(x+u,y-hd,z,ramp,a.lit([0,-1,0])+e);}
  for(let v=-hd;v<=hd;v+=0.7){const e=(Math.abs(v)>hd-1?edge:0)+ez;a.emit(x-hw,y+v,z,ramp,a.lit([-1,0,0])+e);a.emit(x+hw,y+v,z,ramp,a.lit([1,0,0])+e);}}}
function cyl(a,x,y,z0,r,h,ramp,band=null){for(let z=z0;z<z0+h;z+=0.7){const t=(z-z0)/h;const rr=r*(1+Math.sin(t*Math.PI)*0.12);const bd=band&&(Math.abs(t-0.2)<0.07||Math.abs(t-0.8)<0.07);for(let ang=0;ang<6.28;ang+=0.5/rr){const nx=Math.cos(ang),ny=Math.sin(ang);a.emit(x+nx*rr,y+ny*rr,z,bd?band:ramp,a.lit([nx,ny,0])+(bd?0.1:0));}}
 for(let u=-r;u<=r;u+=0.7)for(let v=-r;v<=r;v+=0.7)if(u*u+v*v<=r*r)a.emit(x+u,y+v,z0+h,ramp,a.lit([0,0,1])+((u*u+v*v)>(r-1.2)*(r-1.2)?-0.1:0.05));}
function barrel(a,x,y){cyl(a,x,y,0,4.2,10,RAMP.wood,RAMP.iron);}
function crate(a,x,y,s=0,sz=8){box(a,x,y,0,sz,sz,sz,RAMP.wood,{edge:-0.28});}
function haystack(a,x,y,s){const r=9+H3(s,1,0)*3;for(let u=-r;u<=r;u+=0.7)for(let v=-r;v<=r;v+=0.7){const d=Math.hypot(u,v)/r;if(d>1)continue;const zt=Math.sqrt(1-d*d)*r*0.95;for(let z=Math.max(0,zt-2.2);z<=zt;z+=0.7){const n=norm([u/r,v/r,zt/r+0.2]);a.emit(x+u,y+v,z,RAMP.hay,a.lit(n)+(H3(u|0,v|0,z|0,s)-.5)*0.14);}}}
function wheatField(a,x0,y0,w,h,s){for(let u=0;u<=w;u+=1.6)for(let v=0;v<=h;v+=2.4){if(H3(u*3|0,v*3|0,s)<0.12)continue;const X=x0+u+(H3(u|0,v|0,s,1)-.5),Y=y0+v,hh=9+H3(u|0,v|0,s,2)*4;for(let z=0;z<hh;z+=0.7)a.emit(X,Y,z,RAMP.wheat,0.28+z/hh*0.55+(H3(u|0,v|0,s,3)-.5)*0.1);}}
function wheel(a,x,y,z,r,ax){for(let ang=0;ang<6.28;ang+=0.16){for(let rr=r-1.4;rr<=r;rr+=0.7){const c=Math.cos(ang)*rr,sn=Math.sin(ang)*rr;ax?a.emit(x,y+c,z+sn,RAMP.wood,0.5+Math.sin(ang)*0.2):a.emit(x+c,y,z+sn,RAMP.wood,0.5+Math.sin(ang)*0.2);}
 if(((ang*10)|0)%8===0)for(let rr=0;rr<r;rr+=0.7){const c=Math.cos(ang)*rr,sn=Math.sin(ang)*rr;ax?a.emit(x,y+c,z+sn,RAMP.wood,0.35):a.emit(x+c,y,z+sn,RAMP.wood,0.35);}}}
function wagon(a,x,y,s){// abandoned wagon: bed tilted, one wheel lying on the ground
 for(let u=-14;u<=14;u+=0.7)for(let v=-7;v<=7;v+=0.7){const tilt=(u+14)*0.12;const z=6+tilt;const rim=Math.abs(v)>6.3||Math.abs(u)>13.3;a.emit(x+u,y+v,z,RAMP.wood,0.45+((u+14)%5<0.8?-0.18:0));if(rim&&!(u>4&&u<9&&v<0))for(let zz=z;zz<z+6;zz+=0.7)a.emit(x+u,y+v,zz,RAMP.wood,a.lit(Math.abs(v)>6.3?[0,Math.sign(v),0]:[Math.sign(u),0,0])+(zz>z+5?0.15:0));}
 wheel(a,x-9,y+8,5,5,false);wheel(a,x+9,y+8,8,5,false);wheel(a,x-9,y-8,5,5,false);
 for(let ang=0;ang<6.28;ang+=0.16)for(let rr=3.6;rr<=5;rr+=0.7)a.emit(x+18+Math.cos(ang)*rr,y-10+Math.sin(ang)*rr,0.7,RAMP.wood,0.45);
 for(let u=0;u<16;u+=0.7)a.emit(x-14-u,y+2+u*0.15,4.5-u*0.25,RAMP.wood,0.4);}
function well(a,x,y){for(let z=0;z<7;z+=0.7)for(let ang=0;ang<6.28;ang+=0.12){const nx=Math.cos(ang),ny=Math.sin(ang);a.emit(x+nx*7,y+ny*7,z,RAMP.stone,a.lit([nx,ny,0])+(((z/2.1|0)+(ang*3|0))%2?-0.12:0));}
 for(let u=-5.5;u<=5.5;u+=0.7)for(let v=-5.5;v<=5.5;v+=0.7)if(u*u+v*v<30)a.emit(x+u,y+v,5,RAMP.coal,0.4);
 for(const px of [-7,7])for(let z=0;z<20;z+=0.7){a.emit(x+px,y,z,RAMP.wood,0.45);a.emit(x+px,y+1,z,RAMP.wood,0.35);}
 for(let u=-9;u<=9;u+=0.7)for(let v=-6;v<=6;v+=0.7){const z=20+6*(1-Math.abs(v)/6);a.emit(x+u,y+v,z,RAMP.roof,a.lit([0,Math.sign(v)*0.6,1])+((Math.abs(v)%2)<0.7?-0.15:0));}}
function hut(a,x,y,s,snow=false){house(a,x,y,{w:30,d:24,h:15,roof:15,s,wallR:RAMP.wall2,roofR:snow?RAMP.oldroof:RAMP.thatch,win:false,shutters:false,ov:3,snowRoof:snow,logs:snow});}
function oldHouse(a,x,y,s,snow=false){house(a,x,y,{w:42,d:32,h:22,roof:20,s,wallR:RAMP.wall2,roofR:RAMP.oldroof,shutters:true,ov:3,snowRoof:snow,logs:snow});
 if(!snow)for(let i=0;i<40;i++){const u=(H3(s,i,1)-.5)*40,v=(H3(s,i,2)-.5)*30;const z=22+20*(1-Math.abs(v)/19)+0.5;a.emit(x+u,y+v,z,RAMP.moss,0.4+H3(s,i,3)*0.3);}}
function fruitTree(a,x,y,s,fruit=RAMP.flowerR){const h=14,R=13;trunk(a,x,y,h+5,2.4);const cl=[];for(let i=0;i<8;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*R*0.7;cl.push([Math.cos(ang)*rr,Math.sin(ang)*rr*0.85,h+R*0.5+(H3(s,i,3)-.3)*R*0.5-rr*0.3,6+H3(s,i,4)*4]);}cl.push([0,0,h+R*0.7,R*0.55]);canopy(a,x,y,cl,RAMP.oak,{flowers:fruit,fr:0.07});}
function stump(a,x,y,s){cyl(a,x,y,0,3.6,4,RAMP.trunk);for(let u=-3;u<=3;u+=0.7)for(let v=-3;v<=3;v+=0.7)if(u*u+v*v<9)a.emit(x+u,y+v,4.2,RAMP.wood,0.75-Math.hypot(u,v)*0.05);}
function logPile(a,x,y,s,snow=false){for(let row=0;row<3;row++)for(let i=0;i<3-row;i++){const yy=y-4+i*4+row*2,zz=2+row*3.4;for(let u=-9;u<=9;u+=0.7)for(let ang=0;ang<6.28;ang+=0.6){const c=Math.cos(ang)*1.9,sn=Math.sin(ang)*1.9;a.emit(x+u,yy+c,zz+sn,Math.abs(u)>8.4?RAMP.wood:RAMP.trunk,a.lit([0,Math.cos(ang),Math.sin(ang)])+(Math.abs(u)>8.4?0.25:0));}
 if(snow&&row===2-i*0)for(let u=-8;u<=8;u+=0.7)a.emit(x+u,yy,zz+2.2,RAMP.snow,0.85);}}
function signpost(a,x,y){for(let z=0;z<18;z+=0.7)a.emit(x,y,z,RAMP.wood,0.4);for(let u=-1;u<=9;u+=0.7)for(let z=12;z<16.5;z+=0.7)a.emit(x+u,y+0.7,z,RAMP.wood,0.6+(u>7.5?-0.1:0));}
function brokenFence(a,x0,y0,x1,y1,s){const len=Math.hypot(x1-x0,y1-y0),nx=(x1-x0)/len,ny=(y1-y0)/len;for(let u=0;u<=len;u+=0.6){const X=x0+nx*u,Y=y0+ny*u;const seg=(u/11)|0;if(H3(seg,s,1)<0.35)continue;const post=(u%22)<2.2;if(post)for(let z=0;z<(H3(seg,s,2)<0.5?10:16);z+=0.7)a.emit(X,Y,z,RAMP.wood,a.lit([-ny,nx,0])+0.05);
 if(H3(seg,s,3)<0.6)for(let t=0;t<1.4;t+=0.7)a.emit(X,Y,8+t,RAMP.wood,0.5-t*0.2);}}
function bigCrystal(a,x,y,s,ramp,gc,size=1){crystal(a,x,y,s,(46+H3(s,1,0)*20)*size,ramp,gc);for(let i=0;i<4;i++){const ang=H3(s,i,5)*6.28;crystal(a,x+Math.cos(ang)*8*size,y+Math.sin(ang)*6*size,s*3+i,(14+H3(s,i,6)*16)*size,ramp,gc);}}
function minePost(a,x,y,ax){for(const o of [-9,9])for(let z=0;z<26;z+=0.7){const X=ax?x:x+o,Y=ax?y+o:y;a.emit(X,Y,z,RAMP.wood,0.42);a.emit(X+0.7,Y+0.7,z,RAMP.wood,0.32);}for(let o=-11;o<=11;o+=0.7)for(let z=24;z<27;z+=0.7)a.emit(ax?x:x+o,ax?y+o:y,z,RAMP.wood,0.55+(z>26?0.15:0));}
function tent(a,x,y,s){for(let u=-10;u<=10;u+=0.7)for(let v=-8;v<=8;v+=0.7){const z=14*(1-Math.abs(v)/8);a.emit(x+u,y+v,z,RAMP.cloth,a.lit([0,Math.sign(v)*0.8,0.6])+((u+10)%6<0.8?-0.12:0));}}
function bones(a,x,y,s){for(let i=0;i<5;i++){const ang=H3(s,i,1)*3.14,X=x+(H3(s,i,2)-.5)*14,Y=y+(H3(s,i,3)-.5)*10;for(let u=-4;u<=4;u+=0.7)a.emit(X+Math.cos(ang)*u,Y+Math.sin(ang)*u,1,RAMP.flowerW,0.6);}}

// ---------- more props (27 Dec, v2: more variety) ----------
RAMP.birch=['#c9c4b8','#e0dbd0','#f0ece4','#faf8f2'].map(hx);
RAMP.leafB=['#2a4a1e','#3f6e28','#5c9534','#82b84a','#b0d870'].map(hx);
RAMP.water=['#1d3f6a','#2a5c8c','#3a7cae','#5aa2cc','#8cc8e6'].map(hx);
RAMP.ice=['#7a98b8','#9cb8d4','#bcd4ea','#dcebf8','#f4fbff'].map(hx);
RAMP.gpool=['#0b3a3a','#11605a','#1f9086','#4fc8b4','#a6f0e0'].map(hx);
RAMP.roofB=['#1e2a3a','#2c3e56','#3e5674','#567296','#7894b6'].map(hx);
RAMP.roofG=['#1e2e1e','#2c4430','#3e5e40','#567a52','#7a9a68'].map(hx);
RAMP.stripe=['#5a1414','#8a2020','#c03a30','#e8e0d0','#fffaf0'].map(hx);
RAMP.gold=['#4a3008','#8a5c10','#c8901c','#f0c040','#fff0a0'].map(hx);
RAMP.carrot=['#6a2a08','#a8460c','#e07018','#ff9a40'].map(hx);
function birch(a,x,y,s,size=1){const h=(30+H3(s,1,0)*10)*size;for(let z=0;z<h+8;z+=0.7)for(let ang=0;ang<6.28;ang+=0.45){const nx=Math.cos(ang),ny=Math.sin(ang);const mark=H3(ang*2|0,z/2|0,s,3)<0.18;a.emit(x+nx*1.8,y+ny*1.8,z,mark?RAMP.coal:RAMP.birch,a.lit([nx,ny,0])+(mark?0.3:0));}
 const cl=[];for(let i=0;i<7;i++){const ang=H3(s,i,1)*6.28,rr=Math.sqrt(H3(s,i,2))*8*size;cl.push([Math.cos(ang)*rr,Math.sin(ang)*rr*0.85,h+(H3(s,i,3)-.2)*14*size,(5+H3(s,i,4)*3)*size]);}canopy(a,x,y,cl,RAMP.leafB,{bump:0.3,cl:2});}
function deadTree(a,x,y,s,snow=false){trunk(a,x,y,26,2.2);for(let i=0;i<5;i++){const ang=H3(s,i,1)*6.28,z0=12+H3(s,i,2)*12,L=8+H3(s,i,3)*8;for(let u=0;u<L;u+=0.7){const X=x+Math.cos(ang)*u,Y=y+Math.sin(ang)*u*0.8,Z=z0+u*0.7;a.emit(X,Y,Z,RAMP.trunk,0.45);if(snow&&H3(i,u|0,s)<0.4)a.emit(X,Y,Z+0.8,RAMP.snow,0.85);}}}
function windmill(a,x,y,s){cyl(a,x,y,0,9,30,RAMP.wall2);for(let z=0;z<12;z+=0.7){const r=10*(1-z/12);for(let ang=0;ang<6.28;ang+=0.4/Math.max(1,r))a.emit(x+Math.cos(ang)*r,y+Math.sin(ang)*r,30+z,RAMP.roof,a.lit([Math.cos(ang),Math.sin(ang),0.7]));}
 const hx0=x,hy=y+10,hz=34;for(let b=0;b<4;b++){const ang=b*Math.PI/2+H3(s,0,1)*0.6;for(let u=2;u<26;u+=0.7){const X=hx0+Math.cos(ang)*u,Z=hz+Math.sin(ang)*u;a.emit(X,hy,Z,RAMP.wood,0.5);if(u>6)for(let w=1;w<5;w+=0.7)a.emit(X-Math.sin(ang)*w,hy,Z+Math.cos(ang)*w,RAMP.wall,0.55+((u|0)%4===0?-0.15:0));}}
 for(let z=0;z<10;z+=0.7)for(let u=-2.5;u<=2.5;u+=0.7)a.emit(x+u,y+9,z,RAMP.wood,0.35);}
function scarecrow(a,x,y){for(let z=0;z<22;z+=0.7)a.emit(x,y,z,RAMP.wood,0.4);for(let u=-8;u<=8;u+=0.7){a.emit(x+u,y,16,RAMP.wood,0.45);a.emit(x+u,y+0.7,15,RAMP.cloth,0.5);}for(let z=8;z<16;z+=0.7)for(let u=-3;u<=3;u+=0.7)a.emit(x+u,y+0.7,z,RAMP.cloth,0.45+u*0.03);
 for(let u=-2.5;u<=2.5;u+=0.7)for(let v=-2.5;v<=2.5;v+=0.7)if(u*u+v*v<7)for(let z=18;z<22;z+=0.7)a.emit(x+u,y+v,z,RAMP.hay,0.6);for(let u=-5;u<=5;u+=0.7)for(let v=-5;v<=5;v+=0.7)if(u*u+v*v<25)a.emit(x+u,y+v,22,RAMP.thatch,0.45);for(let z=22;z<26;z+=0.7)for(let ang=0;ang<6.28;ang+=0.5)a.emit(x+Math.cos(ang)*2.5,y+Math.sin(ang)*2.5,z,RAMP.thatch,0.4);}
function beehive(a,x,y){for(let z=0;z<5;z+=0.7)a.emit(x,y,z,RAMP.wood,0.4);for(let z=0;z<9;z+=0.7){const r=4.5*Math.sqrt(1-((z-1)/9)**2)+0.5;for(let ang=0;ang<6.28;ang+=0.5/r)a.emit(x+Math.cos(ang)*r,y+Math.sin(ang)*r,5+z,RAMP.hay,a.lit([Math.cos(ang),Math.sin(ang),0.4])+((z|0)%2?-0.1:0));}}
function campfire(a,x,y,s){for(let ang=0;ang<6.28;ang+=0.55)rock(a,x+Math.cos(ang)*6,y+Math.sin(ang)*5,s*9+ang*3|0,1.8,RAMP.stone);for(let i=0;i<4;i++){const ang=i*0.8+H3(s,i,1);for(let u=-5;u<=5;u+=0.7)a.emit(x+Math.cos(ang)*u,y+Math.sin(ang)*u,1.5+Math.abs(u)*-0.1+1,RAMP.trunk,0.4);}
 for(let z=2;z<9;z+=0.7){const r=3*(1-z/9);for(let ang=0;ang<6.28;ang+=0.7)a.emit(x+Math.cos(ang)*r,y+Math.sin(ang)*r,z,RAMP.amber,0.7+z/18);}a.glow(x,y,4,34,[255,150,60],1);}
function pond(a,x,y,s,R=14,ice=false){a.noShadow(()=>{for(let u=-R*1.3;u<=R*1.3;u+=0.7)for(let v=-R;v<=R;v+=0.7){const d=Math.hypot(u/1.3,v)/R+(H3(u/3|0,v/3|0,s)-.5)*0.12;if(d>1)continue;a.emit(x+u,y+v,0.4,ice?RAMP.ice:RAMP.water,(ice?0.55:0.35)+(d>0.85?0.25:0)+(H3(u|0,v|0,s,2)<0.03?0.35:0));}});
 if(!ice){reeds(a,x+R*1.1,y-R*0.4,s,4);lily(a,x-R*0.4,y+R*0.2,s);lily(a,x+R*0.3,y-R*0.3,s+1);}}
function stall(a,x,y,s){for(const [px,py] of [[-10,-6],[10,-6],[-10,6],[10,6]])for(let z=0;z<18;z+=0.7)a.emit(x+px,y+py,z,RAMP.wood,0.4);for(let u=-12;u<=12;u+=0.7)for(let v=-8;v<=8;v+=0.7){const z=18+(8-Math.abs(v))*0.4;a.emit(x+u,y+v,z,RAMP.stripe,(((u+12)/4|0)%2?0.85:0.35)+(v>0?0.05:0));}
 box(a,x,y+3,0,18,6,7,RAMP.wood);for(let i=0;i<6;i++)a.emit(x-7+i*2.6,y+3,8,i%2?RAMP.flowerR:RAMP.amber,0.7);}
function ruinTower(a,x,y,s){for(let z=0;z<36;z+=0.7)for(let ang=0;ang<6.28;ang+=0.09){const top=22+H3(ang*4|0,0,s)*16;if(z>top)continue;const nx=Math.cos(ang),ny=Math.sin(ang);const m=(((z/3|0)+(ang*5|0))%2?-0.1:0.04);a.emit(x+nx*10,y+ny*10,z,H3(ang*6|0,z/4|0,s)<0.1?RAMP.moss:RAMP.stone,a.lit([nx,ny,0])+m);}
 for(let i=0;i<6;i++)rock(a,x+14+(H3(s,i,1)-.5)*10,y+8+(H3(s,i,2)-.5)*8,s+i,2+H3(s,i,3)*2.5,RAMP.stone);}
function snowman(a,x,y){const ball=(z,r)=>{for(let u=-r;u<=r;u+=0.7)for(let v=-r;v<=r;v+=0.7)for(let w=-r;w<=r;w+=0.7){const d=u*u+v*v+w*w;if(d>r*r||d<(r-1.6)*(r-1.6))continue;a.emit(x+u,y+v,z+w,RAMP.snow,a.lit(norm([u,v,w]))+0.1);}};ball(5,5);ball(13,3.8);ball(19.5,2.8);
 for(let u=0;u<4;u+=0.7)a.emit(x,y+2.8+u,19.5,RAMP.carrot,0.7);a.emit(x-1,y+2.6,20.6,RAMP.coal,0.3);a.emit(x+1,y+2.6,20.6,RAMP.coal,0.3);for(let u=-3;u<=3;u+=0.7)for(let v=-3;v<=3;v+=0.7)if(u*u+v*v<9){a.emit(x+u,y+v,22.2,RAMP.coal,0.3);}for(let z=22;z<26;z+=0.7)for(let ang=0;ang<6.28;ang+=0.6)a.emit(x+Math.cos(ang)*2,y+Math.sin(ang)*2,z,RAMP.coal,0.35);}
function sled(a,x,y){for(const v of [-4,4]){for(let u=-9;u<=9;u+=0.7)a.emit(x+u,y+v,1,RAMP.iron,0.5);for(let z=1;z<4;z+=0.7)a.emit(x+9+z*0.6,y+v,z,RAMP.iron,0.5);}box(a,x,y,3,16,9,2,RAMP.wood);}
function watchtower(a,x,y,s,snow=false){for(const [px,py] of [[-6,-6],[6,-6],[-6,6],[6,6]])for(let z=0;z<34;z+=0.7){const t=z/34;a.emit(x+px*(1-t*0.25),y+py*(1-t*0.25),z,RAMP.wood,0.42);}
 box(a,x,y,30,16,16,2,RAMP.wood);for(let u=-8;u<=8;u+=0.7){for(let z=32;z<37;z+=0.7){a.emit(x+u,y+8,z,RAMP.wood,0.5);a.emit(x+8,y+u,z,RAMP.wood,0.4);a.emit(x-8,y+u,z,RAMP.wood,0.45);}}
 for(let z=0;z<9;z+=0.7){const r=11*(1-z/9);for(let u=-r;u<=r;u+=0.7)for(const v of [-r,r]){a.emit(x+u,y+v,42+z,snow?RAMP.snow:RAMP.thatch,0.5+(v>0?0.1:-0.05));a.emit(x+v,y+u,42+z,snow?RAMP.snow:RAMP.thatch,0.45);}}for(let z=37;z<42;z+=0.7)for(const [px,py] of [[-7,-7],[7,-7],[-7,7],[7,7]])a.emit(x+px,y+py,z,RAMP.wood,0.4);}
function cairn(a,x,y,s,snow=false){let z=0;for(let i=0;i<5;i++){const r=6-i*1.0;for(let u=-r;u<=r;u+=0.7)for(let v=-r;v<=r;v+=0.7){if(u*u+v*v>r*r)continue;for(let w=0;w<2.8;w+=0.7)a.emit(x+u+(H3(s,i,1)-.5)*2,y+v,z+w,snow&&i===4?RAMP.snow:RAMP.stone,a.lit([u/r,v/r,w/2.8])+0.05+(i%2?-0.08:0.06));}z+=2.8;}}
function stalagmite(a,x,y,s,h){const r0=3+h*0.16;for(let z=0;z<h;z+=0.7){const r=r0*(1-z/h)+0.4;for(let ang=0;ang<6.28;ang+=0.5/Math.max(1,r)){const nx=Math.cos(ang),ny=Math.sin(ang);a.emit(x+nx*r,y+ny*r,z,RAMP.rockc,a.lit([nx,ny,0.3])+((z/2|0)%3===0?-0.08:0));}}}
function glowPool(a,x,y,s){a.noShadow(()=>{for(let u=-14;u<=14;u+=0.7)for(let v=-10;v<=10;v+=0.7){const d=Math.hypot(u/14,v/10)+(H3(u/3|0,v/3|0,s)-.5)*0.12;if(d>1)continue;a.emit(x+u,y+v,0.4,RAMP.gpool,0.45+(1-d)*0.4+(H3(u|0,v|0,s)<0.03?0.3:0));}});a.glow(x,y,2,40,[60,230,200],0.9);}
function skulls(a,x,y,s){bones(a,x,y,s);for(let i=0;i<3;i++){const X=x+(H3(s,i,7)-.5)*10,Y=y+(H3(s,i,8)-.5)*8;for(let u=-2.2;u<=2.2;u+=0.7)for(let v=-2.2;v<=2.2;v+=0.7)for(let w=0;w<=4;w+=0.7){if(u*u+v*v+(w-2)*(w-2)>5)continue;const eye=v>1.5&&w>2&&w<3.2&&Math.abs(Math.abs(u)-0.9)<0.5;a.emit(X+u,Y+v,w,eye?RAMP.coal:RAMP.flowerW,0.6+w*0.05);}}}
function oreRock(a,x,y,s,R,ore=RAMP.gold){rock(a,x,y,s,R,RAMP.rockc,false,1);for(let i=0;i<5;i++){const ang=-0.6+H3(s,i,1)*2.6,z=1+H3(s,i,2)*R*0.6;const rr=R*1.05+2;const X=x+Math.cos(ang)*rr,Y=y+Math.sin(ang)*rr*0.9;for(let u=-1.4;u<=1.4;u+=0.7)for(let w=-1.4;w<=1.4;w+=0.7)a.emit(X+u,Y,z+w,ore,0.8+w*0.05);}}
function goldPile(a,x,y,s){for(let u=-7;u<=7;u+=0.7)for(let v=-5;v<=5;v+=0.7){const d=Math.hypot(u/7,v/5);if(d>1)continue;const zt=(1-d)*5;for(let z=Math.max(0,zt-1.4);z<=zt;z+=0.7)a.emit(x+u,y+v,z,RAMP.gold,0.55+(H3(u|0,v|0,s)<0.2?0.35:0));}a.glow(x,y,3,22,[255,200,80],0.5);}
export {birch,deadTree,windmill,scarecrow,beehive,campfire,pond,stall,ruinTower,snowman,sled,watchtower,cairn,stalagmite,glowPool,skulls,oreRock,goldPile};
// ---------- sprite baking (one prop alone, transparent) ----------
const RECOLOR=new Map([[RAMP.oak,['#20402c','#2f6a38','#3f8f40','#5bb04a','#86cc5c'].map(hx)],[RAMP.oak2,['#1d3a28','#2a6034','#3a823c','#52a346','#7cc056'].map(hx)],[RAMP.trunk,['#3a2218','#6a4028','#8f5c34','#b07a46'].map(hx)]]);
const LIGHT=norm([-0.6,0.4,0.7]);
export function bakeSprite(fn,{P=0.7071,amb=0.32,q=3,edge=1,fk=1}={}){
 const L=LIGHT,lzx=L[0]/L[2],lzy=L[1]/L[2];const cells=new Map(),glows=[];let shOn=1;
 const emit=(x,y,z,ramp,v)=>{if(RECOLOR.has(ramp))ramp=RECOLOR.get(ramp);const cx=Math.round(x/q),cy=Math.round(y/q),cz=Math.round(z/q);const k=cx+','+cy+','+cz;const c=cells.get(k);if(c){c.v+=v;c.n++;}else cells.set(k,{cx,cy,cz,ramp,v,n:1,sh:shOn,flat:!shOn&&cz===0});};
 const lit=(n,extra=0)=>{const d=n[0]*L[0]+n[1]*L[1]+n[2]*L[2];return amb*0.8+(0.86-amb*0.8)*Math.max(0,d)+n[2]*0.05+extra;};
 fn({emit,lit,glow:(x,y,z,r,color,str=1)=>glows.push([x,y,z,r,color,str]),noShadow:(f)=>{shOn=0;f();shOn=1;}});
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,maxZ=0,gx0=1e9,gx1=-1e9,gy0=1e9,gy1=-1e9;const h=q/2;
 for(const c of cells.values()){const X=c.cx*q,Y=c.cy*q,Z=c.cz*q;x0=Math.min(x0,X-h);x1=Math.max(x1,X+h);const sy0=(Y-h)*P-(Z+h),sy1=(Y+h)*P-(Z-h);y0=Math.min(y0,sy0);y1=Math.max(y1,sy1);if(Z>maxZ)maxZ=Z;
  if(c.sh&&Z>0.5){const gx=X-Z*lzx,gy=Y-Z*lzy;gx0=Math.min(gx0,gx-h);gx1=Math.max(gx1,gx+h);gy0=Math.min(gy0,gy-h);gy1=Math.max(gy1,gy+h);}}
 if(!cells.size)return null;
 x0=Math.floor(x0)-2;y0=Math.floor(y0)-2;const AW=Math.ceil(x1-x0)+3,AH=Math.ceil(y1-y0)+3;
 const col=new Uint8ClampedArray(AW*AH*4),dep=new Float32Array(AW*AH).fill(-1e9);
 const put=(x,y,z,ramp,v)=>{const sx=Math.round(x-x0),sy=Math.round(y*P-z-y0);if(sx<0||sy<0||sx>=AW||sy>=AH)return;const d=y+z*0.7,i=sy*AW+sx;if(d<=dep[i])return;dep[i]=d;const n=ramp.length;const C=ramp[Math.max(0,Math.min(n-1,Math.round(Math.max(0,Math.min(1,v))*(n-1))))];col[i*4]=C[0];col[i*4+1]=C[1];col[i*4+2]=C[2];col[i*4+3]=255;};
 const st=0.6;
 for(const c of cells.values()){const v=c.v/c.n,X=c.cx*q,Y=c.cy*q,Z=c.cz*q;for(let a1=-h;a1<=h;a1+=st)for(let b1=-h;b1<=h;b1+=st){const ed=(Math.abs(a1)>h-0.7||Math.abs(b1)>h-0.7)?-0.06*edge:0;
  if(c.flat){put(X+a1,Y+b1,0.2,c.ramp,v+ed*0.3);continue;}
  put(X+a1,Y+b1,Z+h,c.ramp,v+0.14*fk+ed);put(X+a1,Y+h,Z+b1,c.ramp,v-0.02*fk+ed);put(X-h,Y+a1,Z+b1,c.ramp,v+0.04*fk+ed);put(X+h,Y+a1,Z+b1,c.ramp,v-0.14*fk+ed);}}
 const out=new Uint8ClampedArray(col);
 for(let y=0;y<AH;y++)for(let x=0;x<AW;x++){const i=y*AW+x;if(!col[i*4+3])continue;let edge=0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=AW||Y>=AH||!col[(Y*AW+X)*4+3]){edge=1;break;}if(dep[i]-dep[Y*AW+X]>10)edge=1;}
  if(edge){const k=0.5;out[i*4]=col[i*4]*k+4;out[i*4+1]=col[i*4+1]*k+2;out[i*4+2]=col[i*4+2]*k+8;}}
 const cv=document.createElement('canvas');cv.width=AW;cv.height=AH;const g=cv.getContext('2d');const id=g.createImageData(AW,AH);id.data.set(out);g.putImageData(id,0,0);
 // ground shadow mask (only objects taller than ~30 cm cast one)
 let shadow=null;if(maxZ>4.8&&gx1>gx0){const SX=Math.floor(gx0)-3,SY=Math.floor(gy0)-3,SW=Math.ceil(gx1-gx0)+7,SH=Math.ceil(gy1-gy0)+7;const m=new Uint8Array(SW*SH);
  for(const c of cells.values()){if(!c.sh)continue;const X=c.cx*q,Y=c.cy*q,Z=c.cz*q;if(Z<=0.5)continue;const gx=X-Z*lzx-SX,gy=Y-Z*lzy-SY;for(let u=-h;u<=h;u++)for(let w=-h;w<=h;w++){const px=Math.round(gx+u),py=Math.round(gy+w);if(px>=0&&py>=0&&px<SW&&py<SH)m[py*SW+px]=1;}}
  const sc=document.createElement('canvas');sc.width=SW;sc.height=SH;const sg=sc.getContext('2d');const sd=sg.createImageData(SW,SH);
  for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){let a=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<SW&&Y<SH){a+=m[Y*SW+X];n++;}}const i=(y*SW+x)*4;sd.data[i+3]=Math.round(255*Math.min(1,a/n*1.25));}
  sg.putImageData(sd,0,0);shadow={cv:sc,x:SX,y:SY};}
 return {cv,ox:-x0,oy:-y0,shadow,glows};}
export {RAMP,H3,fbm,vnoise,hx,mix,norm,oak,bush,rock,pine,crystal,crystalCluster,mushroom,fenceLine,stoneWall,cart,rails,lantern,house,tower,barrel,crate,haystack,wheatField,wagon,well,hut,oldHouse,fruitTree,stump,logPile,signpost,brokenFence,bigCrystal,minePost,tent,bones,flowersPatch};
