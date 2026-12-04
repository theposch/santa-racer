"""Original tileable materials for Battersea and the stone towers beside the Thames."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

dest=Path(__file__).resolve().parents[2]/"public/textures"
rng=np.random.default_rng(1941)

def masonry(name,stone):
    size=512
    base=np.empty((size,size,3),np.uint8)
    base[:]=[141,131,116] if stone else [84,72,68]
    image=Image.fromarray(base)
    draw=ImageDraw.Draw(image)
    rows=8 if stone else 20
    for row in range(rows):
        y=round(row*size/rows)
        height=round((row+1)*size/rows)-y
        width=128 if stone else 64
        for x in range(-width,size,width):
            left=x+((row%2)*width//2)
            variation=rng.normal(0,9)
            color=np.array([186,174,155]) if stone else np.array([130,75,52])
            color+=np.array([variation+rng.normal(0,4),variation,variation-rng.normal(0,4)]).astype(int)
            color=np.clip(color,0,255)
            draw.rectangle([left+1,y+1,left+width-1,y+height-2],fill=tuple(color))
            draw.line([(left+2,y+2),(left+width-2,y+2)],fill=tuple(np.minimum(255,color+12)))
            draw.line([(left+1,y+height-2),(left+width-2,y+height-2)],fill=tuple(color-17))
    pixels=np.array(image,dtype=float)
    for scale,amp in [(16,9),(64,5),(256,3),(512,3)]:
        layer=Image.fromarray(np.uint8(np.clip(rng.normal(128,35,(scale,scale)),0,255))).resize((size,size),Image.Resampling.BICUBIC)
        pixels+=(np.array(layer)[:,:,None]-128)*amp/35
    Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(dest/name,quality=84)

masonry("power-station-brick.webp",False)
masonry("bridge-portland-stone.webp",True)

# Polygonal panes reflect cool sky, glazed by cast-iron mullions, with glimpses of amber interiors.
w,h=256,512
image=Image.new("RGB",(w,h),(33,39,43))
draw=ImageDraw.Draw(image)
for row in range(12):
    for column in range(6):
        x=column*w//6;y=row*h//12
        b=rng.uniform(.67,1.17)
        c=np.array([67,83,92])*(b+.24*row/12)
        if row>5 and rng.random()>.55:c=np.array([201,147,89])*b
        draw.rectangle([x+3,y+3,(column+1)*w//6-2,(row+1)*h//12-3],fill=tuple(np.uint8(c)))
        draw.line([(x+4,y+4),(x+4,(row+1)*h//12-4)],fill=tuple(np.uint8(np.minimum(255,c+23))))
        if row%3==0:draw.rectangle([x,y-1,x+w//6,y+3],fill=(24,26,29))
pixels=np.array(image,dtype=float)+rng.normal(0,2.5,(h,w,1))
Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(dest/"turbine-hall-glass.webp",quality=85)
