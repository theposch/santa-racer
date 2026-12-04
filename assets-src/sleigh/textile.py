"""Bake tiling gift wrap, twill blanket and driver's felt in the workshop color palette."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,math
out=Path(__file__).resolve().parents[2]/'public'/'textures'
n=512;y,x=np.mgrid[0:n,0:n]
rng=np.random.default_rng(331)
grain=rng.normal(0,4,(n,n))+(np.sin((x+y)*2*np.pi/4))*3
def save(name,rgb):
    Image.fromarray(np.clip(rgb+grain[:,:,None],0,255).astype('uint8')).save(out/('sleigh-'+name+'.webp'),quality=91)
t=np.zeros((n,n,3))+[52,25,22]
for k in [x,y]:
    p=k%128
    for lo,hi,cc in [(0,18,[4,25,20]),(33,37,[113,63,32]),(55,85,[48,-13,-9]),(90,93,[147,125,64]),(108,114,[5,21,15])]:
        t[(p>=lo)&(p<hi)]+=cc
save('tartan',t)
felt=np.zeros((n,n,3))+[202,192,178]
wrinkle=8*np.cos(x*.08+np.sin(y*.04))+4*np.sin(y*.04)
save('wool',felt+wrinkle[:,:,None])
for tag,base,ink in [('holly',(76,24,32),(186,149,89)),('spruce',(26,56,49),(172,152,104))]:
    im=Image.new('RGB',(n,n),base);d=ImageDraw.Draw(im)
    for i in range(-1,11):
        for j in range(-1,10):
            xx=i*60+30*(j%2);yy=j*60
            for k in range(6):
                a=math.pi/3*k;ux,uy=math.cos(a),math.sin(a)
                d.line((xx,yy,xx+12*ux,yy+12*uy),fill=ink,width=2)
                for sign in [-1,1]:
                    d.line((xx+6*ux,yy+6*uy,xx+10*ux-sign*4*uy,yy+10*uy+sign*4*ux),fill=ink,width=1)
            d.ellipse((xx+28,yy+29,xx+31,yy+32),fill=ink)
    save(tag,np.array(im).astype(float))
