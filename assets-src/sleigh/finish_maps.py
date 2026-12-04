"""Fine pore, coarse surface roughness, and leather grain tiles baked at real craft scale."""
from PIL import Image,ImageFilter
import numpy as np
from pathlib import Path
rng=np.random.default_rng(766)
out=Path(__file__).resolve().parents[2]/'public'/'textures'
n=512
def noise(res):
 a=Image.fromarray(rng.integers(0,255,(res,res),dtype='uint8'))
 return np.array(a.resize((n,n),Image.Resampling.BICUBIC),dtype=float)/255-.5
y,x=np.mgrid[:n,:n]
leather=(2.7*noise(128)+.65*noise(480)+.7*noise(52))
brushed=np.repeat(noise(450)[:,0:1],n,axis=1)*.7+noise(64)*.38
for name,height,roughness in [('hide',leather,.67),('brass',brushed,.32)]:
 dy,dx=np.gradient(height)
 normal=np.stack((-dx*.54,-dy*.54,np.ones_like(dy)),axis=2)
 normal/=np.linalg.norm(normal,axis=2,keepdims=True)
 Image.fromarray(np.uint8(np.clip((normal*.5+.5)*255,0,255))).save(out/('sleigh-'+name+'-normal.webp'),quality=91)
 ao=np.clip(.89+noise(32)*.06+height*.016,.68,1)
 rough=np.clip(.77+noise(16)*.12+height*.055,.60,.94)
 metallic=np.ones_like(rough)
 Image.fromarray(np.uint8(np.dstack((ao,rough,metallic))*255)).save(out/('sleigh-'+name+'-orm.webp'),quality=86)
