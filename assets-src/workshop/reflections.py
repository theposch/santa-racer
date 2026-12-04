"""Bake a lighting panorama for the 7 m inspection bay. Wall UVs follow its local frames."""
from pathlib import Path
import numpy as np
from PIL import Image
dest=Path(__file__).resolve().parents[2]/'public/textures/workshop'
W,H=768,384
v,u=np.mgrid[0:H,0:W].astype(float)
phi=(u+.5)/W*2*np.pi-np.pi; theta=(v+.5)/H*np.pi
X=np.cos(phi)*np.sin(theta);Y=np.cos(theta);Z=np.sin(phi)*np.sin(theta)
def image(name):
    return np.asarray(Image.open(dest/(name+'.webp')).convert('RGB'))
surfaces={name:image(name) for name in ['shop-brick','shop-tools','shop-shelving','arctic-night','shop-floor','shop-timber']}
eps=.00001
t=np.minimum.reduce([7/np.maximum(eps,abs(X)),7/np.maximum(eps,abs(Z)),np.where(Y>0,4.72,-1.05)/np.where(abs(Y)<eps,eps,Y)])
x,z,y=X*t,Z*t,1.05+Y*t
pan=np.zeros((H,W,3))
def sample(name,u,v):
    tex=surfaces[name];h,w=tex.shape[:2]
    return tex[np.int32(np.mod(v,1)*h),np.int32(np.mod(u,1)*w)]
def lay(name,mask,u,v,light):
    pan[mask]=sample(name,u,v)[mask]*light
def fill(mask,col):pan[mask]=col
bottom=y<.001;ceiling=y>5.74
lay('shop-floor',bottom,x*.26,z*.26,.64)
lay('shop-timber',ceiling,x*.5,z*.5,.50)
for wall,face,coord in [('W',x< -6.99,-z),('N',z< -6.99,x),('E',x>6.99,z),('S',z>6.99,-x)]:
    lay('shop-brick',face,coord*.68,-y*.68,.62)
    panel = {
        'W':[('arctic-night',0,1.04,6.0,3.65),('arctic-night',-4.95,1.49,2.65,2.7),('shop-shelving',4.99,.27,2.72,2.42)],
        'N':[('shop-tools',-3.44,1.255,3.6,1.83),('arctic-night',1.38,1.37,4.31,2.94),('shop-shelving',5.13,.27,2.4,2.42)],
        'E':[('shop-tools',.43,1.28,3.21,1.98),('shop-shelving',-4.27,.27,3.6,2.42)],
        'S':[('shop-timber',0,.05,6,4.2),('shop-shelving',-5.06,.27,2.76,2.42),('arctic-night',0,2.60,5.5,1.45)]}[wall]
    for kind,c,base,w,h in panel:
        wu=(coord-c)/w+.5;wv=(y-base)/h
        mask=face&(abs(wu-.5)<.5)&(wv>0)&(wv<1)
        lay(kind,mask,wu,1-wv,.63 if kind=='arctic-night' else .78)
        if kind=='arctic-night':
            fill(mask&((np.mod(wu,max(.14,1/w))<.009)|(np.mod(wv,.33)<.014)),(40,39,37))
        else: fill(face&(abs(wu-.5)<.52)&(wv>1)&(wv<1.023),(255,206,137))
for sx in [-3.25,3.25]:
    for zz in [-3.7,1.1,4.1]:
        vec=np.array([sx,3.82-1.05,zz]);vec=vec/np.linalg.norm(vec)
        dot=X*vec[0]+Y*vec[1]+Z*vec[2]
        pan+=np.exp(-(1-np.clip(dot,-1,1))*175)[:,:,None]*np.array([48,28,12])
        pan[dot>.997]=[255,244,207]
Image.fromarray(np.uint8(np.clip(pan,0,255))).save(dest/'room-radiance.webp',quality=86)
