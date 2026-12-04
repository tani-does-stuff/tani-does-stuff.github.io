"""Usage: python3 terrain.py 2048 path/to/satisfactory-logistics/src/recipes/WorldCollectibles.json
Bake an approximate relief image for the node map from known ground heights.
Heights: resource nodes (nodes.json) and collectibles (satisfactory-logistics WorldCollectibles.json, MIT).
Coast: the traced outline in geo.json. Everything here is an interpolation: it shows the broad shape of the land,
not cliffs, caves or lakes."""
import json, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
import os
SITE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')+'/'
X0,X1,Y0,Y1=-324700,425300,-375000,375000
N=int(sys.argv[1]) if len(sys.argv)>1 else 1024
nodes=json.load(open(SITE+'nodes.json'))['nodes']
coll=json.load(open(sys.argv[2] if len(sys.argv)>2 else 'WorldCollectibles.json'))
geo=json.load(open(SITE+'geo.json'))
pts=[(n[3],n[4],n[5]) for n in nodes]+[(c['x'],c['y'],c['z']) for c in coll if 'z' in c]
P=np.array(pts,dtype=np.float64)
SEA=-1500.0
# anchor the coast at sea level
for ring in geo['outline']:
    r=np.array(ring,dtype=np.float64).reshape(-1,2)
    for k in range(len(r)):
        a,b=r[k],r[(k+1)%len(r)]
        for t in np.linspace(0,1,6,endpoint=False): P=np.vstack([P,[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,SEA]])
# drop outliers: points far below their neighbours are in caves, far above are on rocks or trees
def knn_median(P,k=7):
    out=np.empty(len(P))
    for i in range(0,len(P),400):
        d=((P[i:i+400,None,:2]-P[None,:,:2])**2).sum(-1)
        idx=np.argsort(d,axis=1)[:,1:k+1]
        out[i:i+400]=np.median(P[idx,2],axis=1)
    return out
med=knn_median(P)
keep=np.abs(P[:,2]-med)<6000
P=P[keep]
print('samples',len(P))
# coarse IDW grid, then smooth upscale
G=256
gx=np.linspace(X0,X1,G);gy=np.linspace(Y0,Y1,G)
XX,YY=np.meshgrid(gx,gy)
Q=np.stack([XX.ravel(),YY.ravel()],1)
Z=np.empty(len(Q))
for i in range(0,len(Q),2048):
    d=((Q[i:i+2048,None,:]-P[None,:,:2])**2).sum(-1)
    idx=np.argpartition(d,10,axis=1)[:,:10]
    dd=np.take_along_axis(d,idx,1)+1e6
    w=1/dd**1.2
    Z[i:i+2048]=(w*P[idx,2]).sum(1)/w.sum(1)
Z=Z.reshape(G,G)
def blur(a,r):
    r=max(1,int(r))
    for ax in (0,1):
        for _ in range(3):
            c=np.cumsum(np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(2)],mode='edge'),axis=ax)
            a=(np.take(c,range(2*r+1,c.shape[ax]),axis=ax)-np.take(c,range(0,c.shape[ax]-2*r-1),axis=ax))/(2*r+1)
    return a
H=blur(np.array(Image.fromarray(Z.astype(np.float32),mode='F').resize((N,N),Image.BICUBIC),dtype=np.float64),N/256)
# land mask from the coastline
mask=Image.new('L',(N,N),0);dr=ImageDraw.Draw(mask)
sx=lambda x:(x-X0)/(X1-X0)*N; sy=lambda y:(y-Y0)/(Y1-Y0)*N
for ring in geo['outline']:
    r=list(zip(ring[0::2],ring[1::2]))
    dr.polygon([(sx(x),sy(y)) for x,y in r],fill=255)
# the traced outline is stepped (4 km cells): round it off, then sharpen the edge again
M=blur(np.array(mask,dtype=np.float64)/255,N/160)
M=np.clip((M-.5)*6+.5,0,1)
# hillshade (sun from the north-west), from the smooth surface plus a faint texture so slopes read
cell=(X1-X0)/N
rng=np.random.default_rng(7)
tex=np.zeros((N,N))
for s,a in [(N//64,1),(N//24,.5),(N//8,.25)]:
    n=rng.standard_normal((s,s));tex+=a*np.array(Image.fromarray(n.astype(np.float32),mode='F').resize((N,N),Image.BICUBIC))
Hs=H+tex*110
dzdx=np.gradient(Hs,axis=1)/cell; dzdy=np.gradient(Hs,axis=0)/cell
slope=np.arctan(2.2*np.hypot(dzdx,dzdy)); aspect=np.arctan2(-dzdx,dzdy)
az=np.radians(315); alt=np.radians(40)
shade=np.sin(alt)*np.cos(slope)+np.cos(alt)*np.sin(slope)*np.cos(az-aspect)
shade=np.clip(.55+.75*(shade-.6),.45,1.35)
# height colours: dark and muted so the nodes stay readable
stops=[(-2000,(38,58,40)),(1000,(30,60,38)),(6000,(40,68,40)),(12000,(66,72,50)),(20000,(92,88,70)),(30000,(122,118,104))]
hz=np.clip(H,stops[0][0],stops[-1][0])
col=np.zeros((N,N,3))
for (a,ca),(b,cb) in zip(stops,stops[1:]):
    m=(hz>=a)&(hz<=b);t=((hz-a)/(b-a))[m][:,None]
    col[m]=np.array(ca)*(1-t)+np.array(cb)*t
land=col*shade[...,None]
# ocean: darker the further from the coast, a lighter rim along the shore
dist=np.array(Image.fromarray((M*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(N/40)),dtype=np.float64)/255
sea=np.array([9,22,30])[None,None,:]*(1-dist[...,None])+np.array([20,52,64])[None,None,:]*dist[...,None]
rim=np.clip(1-np.abs(M-.5)*2,0,1)[...,None]
img=land*M[...,None]+sea*(1-M[...,None])
img=img*(1-rim*.35)+np.array([120,150,140])[None,None,:]*rim*.35
Image.fromarray(np.clip(img,0,255).astype(np.uint8)).save(SITE+'terrain.webp',quality=82,method=6)
import os;print('bytes',os.path.getsize(SITE+'terrain.webp'))
