"""Bake a tileable lacquer grain and leather surface map for the Alpine sleigh."""
import numpy as np
from PIL import Image
from pathlib import Path
root = Path(__file__).resolve().parents[2] / 'public' / 'textures'
rng = np.random.default_rng(42)
size = 512
y, x = np.mgrid[0:size,0:size] * (2*np.pi/size)
gr = y*12 + .55*np.sin(2*x+y) + .29*np.cos(x-4*y)
band = np.sin(gr*3 + .65*np.sin(gr))**5
fiber = np.sin(gr*9 + .8*np.sin(8*x+6*y))**9
grain=np.clip(218 + 11*band + 9*fiber+8*np.sin(gr)+rng.normal(0,1.5,(size,size)),0,255)
Image.fromarray(grain.astype('uint8'),'L').convert('RGB').save(root/'sleigh-lacquer.webp',quality=90)
pore=np.clip(197+12*np.sin(39*x+35*y + 1.4*np.sin(16*y))+9*np.cos(60*y-11*x)+rng.normal(0,9,(size,size)),0,255)
Image.fromarray(pore.astype('uint8'),'L').convert('RGB').save(root/'sleigh-leather.webp',quality=83)
