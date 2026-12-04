"""Trace a wireframe map for the node map from the in-game map image (not shipped).
Usage: python3 trace.py in-game-map.png out.webp [size]
Water (ocean and the cyan shallows, lakes and rivers) and land are separated by colour; the land's brightness is
used as a height proxy and cut into bands whose edges become contour lines. Only the traced lines and flat fills
are written, in the site's own colours."""
import sys, numpy as np
from PIL import Image, ImageFilter
src,out=sys.argv[1],sys.argv[2]; N=int(sys.argv[3]) if len(sys.argv)>3 else 3072
im=Image.open(src).convert('RGB')
def up(a,mode=Image.BICUBIC):
    return np.array(Image.fromarray(a).resize((N,N),mode))
A=np.array(im).astype(np.int16); R,G,B=A[...,0],A[...,1],A[...,2]
water=(B-R>22)&(B>90)
shallow=water&(G>130)                       # the bright cyan: lakes, rivers, shallow coast
void=(A.max(-1)<48)&~water
lum=(.3*R+.59*G+.11*B).astype(np.float32)
def clean(m,k=3):
    i=Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(k))
    return np.array(i)>127
# rivers are only a few pixels wide: keep the bright cyan as it is, clean up only the ocean and the void
water=clean(water&~shallow,3)|shallow; void=clean(void,5)&~water
# the image has a thin frame: ignore its outer pixels
for m in (water,shallow,void):
    m[:3,:]=m[3:4,:];m[-3:,:]=m[-4:-3,:];m[:,:3]=m[:,3:4];m[:,-3:]=m[:,-4:-3]
land=~water&~void
# height proxy: land brightness, with water and void filled in from their surroundings so edges don't dip
h=lum.copy(); h[~land]=np.nan
hl=np.where(land,lum,0).astype(np.float32); w=land.astype(np.float32)
def blur(a,r):
    a=a.astype(np.float64)
    for ax in (0,1):
        for _ in range(2):
            c=np.cumsum(np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(2)],mode='edge'),axis=ax)
            a=(np.take(c,range(2*r+1,c.shape[ax]),axis=ax)-np.take(c,range(0,c.shape[ax]-2*r-1),axis=ax))/(2*r+1)
    return a.astype(np.float32)
H=blur(hl,7)/np.maximum(blur(w,7),1e-3)
# upscale everything to the output size, smooth edges by thresholding the upscaled masks
f=lambda m:up((m*255).astype(np.uint8))>127
W_,S_,V_=f(water),f(shallow),f(void); L_=~W_&~V_
Hn=np.clip((H-120)/(215-120),0,1); Hu=np.array(Image.fromarray((Hn*255).astype(np.uint8)).resize((N,N),Image.BICUBIC).filter(ImageFilter.GaussianBlur(N/900)),dtype=np.float32)/255
LEV=9; band=np.floor(Hu*LEV).astype(np.int16)
def edge(m):
    e=np.zeros(m.shape,bool)
    e[1:,:]|=m[1:,:]!=m[:-1,:]; e[:,1:]|=m[:,1:]!=m[:,:-1]
    return e
def thick(e,k=3):
    if k<3: return e
    return np.array(Image.fromarray((e*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k)))>127
# colours (site palette: dark board, phosphor-green lines, cyan water)
img=np.zeros((N,N,3),np.float32)
img[...]= (6,11,9)                                              # outside the world
img[W_]=(9,24,32); img[S_]=(12,42,54)                            # ocean, shallows/lakes/rivers
low=np.array((12,24,16),np.float32); high=np.array((30,40,32),np.float32)
img[L_]=low+(high-low)*Hu[L_][:,None]
cont=edge(band)&L_
major=edge((band//3))&L_
img[thick(cont,2)&L_]=img[thick(cont,2)&L_]*.35+np.array((96,150,110))*.65
img[thick(major,3)&L_]=img[thick(major,3)&L_]*.2+np.array((140,200,150))*.8
coast=edge(W_|V_)&~V_ ; coast_v=edge(V_)
shore=edge(S_)
img[thick(coast,3)]=(70,170,190)
img[thick(shore,2)&~thick(coast,3)]=(90,210,232)
img[thick(coast_v,2)]=(40,60,50)
Image.fromarray(np.clip(img,0,255).astype(np.uint8)).save(out,quality=80,method=6)
import os;print('bytes',os.path.getsize(out),'water %.1f%% shallow %.1f%% void %.1f%%'%(W_.mean()*100,S_.mean()*100,V_.mean()*100))
