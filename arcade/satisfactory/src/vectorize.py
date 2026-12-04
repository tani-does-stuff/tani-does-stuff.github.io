"""Trace the in-game map (not shipped) into simple vector outlines for the node map.
Usage: python vectorize.py in-game-map.png out.json
Water, out-of-bounds and three height levels become smooth closed outlines in world coordinates (cm),
simplified and with tiny specks dropped. The map draws them as vector paths, so they stay sharp when zoomed."""
import sys, json, numpy as np
from PIL import Image
from skimage import measure, filters
src,out=sys.argv[1],sys.argv[2]
X0,X1,Y0,Y1=-324700,425300,-375000,375000
A=np.array(Image.open(src).convert('RGB')).astype(np.int16); N=A.shape[0]
R,G,B=A[...,0],A[...,1],A[...,2]
water=((B-R>22)&(B>90)).astype(float)
void=((A.max(-1)<48)&~((B-R>22)&(B>90))).astype(float)
lum=(.3*R+.59*G+.11*B).astype(float)
for m in (water,void):   # the image has a thin frame
    m[:3,:]=m[3:4,:];m[-3:,:]=m[-4:-3,:];m[:,:3]=m[:,3:4];m[:,-3:]=m[:,-4:-3]
px=(X1-X0)/N
def rings(mask,sigma,minarea,tol):
    sm=filters.gaussian(np.pad(np.pad(mask,2,mode='edge'),1,mode='constant'),sigma)
    out=[]
    for c in measure.find_contours(sm,.5):
        c=np.clip(c-3,0,N-1)
        a=abs(np.sum(c[:-1,1]*c[1:,0]-c[1:,1]*c[:-1,0]))/2
        if a<minarea: continue
        c=measure.approximate_polygon(c,tol)
        if len(c)<4: continue
        # long straight runs (the map's edge) get extra points, so smoothing only rounds small bends
        d=[c[0]]
        for p,q in zip(c[:-1],c[1:]):
            k=int(np.hypot(*(q-p))//12)
            for t in range(1,k+1): d.append(p+(q-p)*t/(k+1))
            d.append(q)
        c=np.array(d)
        out.append([int(round(v)) for p in c for v in (X0+p[1]*px, Y0+p[0]*px)])
    return out
W=rings(water,1.6,60,.7)
V=rings(void,2.5,400,1.0)
# height: land brightness, heavily smoothed, three levels
land=(water<.5)&(void<.5)
num=filters.gaussian(np.where(land,lum,0),14); den=filters.gaussian(land.astype(float),14)
H=num/np.maximum(den,1e-3)
lv=[]
for t in (152,172,190):
    lv.append(rings((H>t).astype(float)*land,3,900,1.2))
data={"src":"Traced from Satisfactory's in-game map (not included). Coordinates in cm.","water":W,"void":V,"h":lv}
json.dump(data,open(out,'w'),separators=(',',':'))
import os
print('bytes',os.path.getsize(out),'water rings',len(W),'void',len(V),'height',[len(l) for l in lv],'points',sum(len(r) for r in W+V+sum(lv,[]))//2)
