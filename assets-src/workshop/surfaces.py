"""Create original concrete, slate-tile, worn timber and brushed steel texture maps."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
rng=np.random.default_rng(84)
dest=Path(__file__).resolve().parents[2]/'public/textures/workshop'
N=512
def field(w,h):
    pixels=rng.integers(0,256,(h,w),dtype='uint8')
    return (np.asarray(Image.fromarray(pixels).resize((N,N), Image.Resampling.BICUBIC)).astype(float)-128)/70
def image(color,mottle):
    return Image.fromarray(np.uint8(np.clip(np.asarray(color)+mottle[:,:,None],0,255)))
concrete=field(512,512)*4.3+field(40,40)*4+field(8,8)*7
floor=image((98,99,98),concrete)
draw=ImageDraw.Draw(floor)
for i in range(0,N,128):
    draw.line((i,0,i,N),fill=(52,53,54),width=2);draw.line((0,i,N,i),fill=(49,50,51),width=2)
    draw.line((i+2,0,i+2,N),fill=(100,100,100))
for i in range(220):
    x,y=rng.integers(0,N,2);l=int(rng.uniform(1,22))
    draw.line((x,y,x+l,y-int(l*.18)),fill=(109,107,103),width=1)
floor.save(dest/'shop-floor.webp',quality=87)
image((145,145,145),field(9,12)*34+field(120,140)*11).save(dest/'shop-roughness.webp',quality=80)
grain=field(8,512)*6+field(4,80)*11+field(23,390)*5+field(3,24)*8+field(512,512)*2
wood=image((128,99,77),grain)
draw=ImageDraw.Draw(wood)
for y in range(0,N,64):
    draw.line((0,y,N,y),fill=(52,44,37),width=2)
    draw.line((0,y+2,N,y+2),fill=(110,82,61))
for i in range(100):
    x,y=rng.integers(0,N,2);d=int(rng.uniform(4,50))
    draw.line((x,y,x+d,y+1),fill=(100,73,55),width=1)
wood.save(dest/'shop-timber.webp',quality=87)
image((143,147,149),field(4,320)*5+field(64,64)*3+field(512,512)*3).save(dest/'shop-steel.webp',quality=83)

# Bluish-black brushed turntable plate, fine radial wear, shallow pits and abrasive marks.
yy,xx=np.mgrid[0:N,0:N]
plate=field(6,225)*2.8+field(8,8)*5.3+field(512,512)*2.4+np.sin(np.hypot(xx-N*.5,yy-N*.5)*1.65)*1.5
deck=image((97,98,95),plate)
draw=ImageDraw.Draw(deck)
for i in range(440):
    x,y=rng.integers(0,N,2);length=rng.uniform(1,19)
    value=int(rng.uniform(80,121));draw.line((x,y,x+length,y+length*.12),fill=(value,value,max(0,value-3)))
deck.save(dest/'shop-deck.webp',quality=86)
