"""Trace Production Line's node-map terrain (terrain.json) from a top-down Satisfactory map image.
usage: python3 maptrace.py map.png out.json [levels]
The image must cover the playable square x -324700..425300, y -375000..375000 (cm), north up.
Colours it expects (the common community map render): grey-blue sea, cyan rivers/lakes, black out of bounds,
land shaded from brown (low) to white (high). Writes water, void and height-level rings in world cm."""
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure
src,out=sys.argv[1],sys.argv[2]
a=np.asarray(Image.open(src).convert("RGB")).astype(float);S=a.shape[0]
r,g,b=a[...,0],a[...,1],a[...,2];L=(r+g+b)/3
X0,Y0,SPAN=-324700,-375000,750000;px=SPAN/S
def clean(m,minpx,holepx):
    m=ndi.binary_opening(m,iterations=1)
    lab,n=ndi.label(m);sz=ndi.sum(m,lab,range(1,n+1));keep=np.zeros(n+1,bool);keep[1:]=sz>=minpx;m=keep[lab]
    lab,n=ndi.label(~m);sz=ndi.sum(~m,lab,range(1,n+1));fill=np.zeros(n+1,bool);fill[1:]=sz<holepx;m=m|fill[lab]
    return m
void=clean(L<60,400,200)
water=clean((b>r+12)&(b>g-5)&~void,12,12)
land=~water&~void
Ls=ndi.gaussian_filter(np.where(land,L,np.median(L[land])),2.2)
levels=[float(x) for x in (sys.argv[3].split(",") if len(sys.argv)>3 else "146,158,171,186".split(","))]
def rings(m,tol,minarea):
    m=ndi.gaussian_filter(np.pad(m.astype(float),2),0.9)
    res=[]
    for c in measure.find_contours(m,0.5):
        c=measure.approximate_polygon(c,tol)
        if len(c)<4:continue
        # long straight runs (the map's edges) get extra points, so the page's curve smoothing keeps their corners
        d=[c[0:1]]
        for p0,p1 in zip(c[:-1],c[1:]):
            k=int(np.hypot(*(p1-p0))//8)
            if k:d.append(p0+(p1-p0)*np.arange(1,k+1)[:,None]/(k+1))
            d.append(p1[None])
        c=np.concatenate(d)
        y,x=c[:,0]-2,c[:,1]-2
        area=abs(np.dot(x,np.roll(y,1))-np.dot(y,np.roll(x,1)))/2
        if area<minarea:continue
        pts=np.stack([X0+(x+.5)*px,Y0+(y+.5)*px],1)[:-1]
        res.append([int(round(v/25)*25) for v in pts.reshape(-1)])
    return res
T={"src":"Traced from a community render of Satisfactory's map (image not included). Coordinates in cm.",
   "water":rings(water,.55,10),"void":rings(void,.7,60),
   "h":[rings(land&(Ls>=t),.7,25) for t in levels]}
json.dump(T,open(out,"w"),separators=(",",":"))
print({k:(len(v) if k!="h" else [len(x) for x in v]) for k,v in T.items() if k!="src"},"points",sum(len(r) for k in("water","void") for r in T[k])//2+sum(len(r) for l in T["h"] for r in l)//2)
