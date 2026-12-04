"""Draw original enamel instrument faces for the S-01. No third-party artwork."""
from pathlib import Path
from math import cos, sin, pi, hypot
from random import Random

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SIZE = 512
CENTER = SIZE / 2
FONTS = Path('/usr/share/fonts/truetype/dejavu')


def font(size, name='DejaVuSansCondensed.ttf'):
    return ImageFont.truetype(str(FONTS/name), size)


def polar(degrees, radius):
    a = (degrees - 90) * pi / 180
    return (CENTER + radius*sin(a+pi/2), CENTER + radius*sin(a))


def face(label, units, maximum, divisions, accent):
    image = Image.new('RGB', (SIZE,SIZE))
    texture = image.load()
    rng = Random(701 + maximum)
    for y in range(SIZE):
        for x in range(SIZE):
            r = hypot(x-CENTER,y-CENTER)
            sheen = (1-r/256)*9 + (1 - y/SIZE)*4
            grain = rng.gauss(0,1.9) + cos(r*2.5) * 1.4
            texture[x,y] = tuple(round(v+sheen+grain) for v in [13,22,24])
    d=ImageDraw.Draw(image)
    for r,c in [(245,'#886e4d'),(242,'#282727'),(238,'#c4ab7b'),(128,'#363c3b'),(125,'#2d3433')]:
        d.ellipse((CENTER-r,CENTER-r,CENTER+r,CENTER+r),outline=c,width=2)
    for i in range(divisions*5+1):
        a=-135 + (270*i)/(divisions*5)
        major=(i%5==0)
        red=i>divisions*5*.84
        col=('#e48361' if red else '#ffe3ab') if major else ('#b6644e' if red else '#aa9470')
        d.line([polar(a,230),polar(a,206 if major else 219)],fill=col,width=5 if major else 2)
        if major:
            d.text(polar(a,177),str(round(maximum*i/(divisions*5))),font=font(30,'DejaVuSansCondensed-Bold.ttf'),fill='#f1dab4',anchor='mm')
    d.arc((39,39,473,473),135,360+45,fill='#8f7960',width=2)
    # An engraved maker's compass and maker's mark.
    x,y=CENTER,CENTER-69
    for i in range(8):
        a=i*pi/4
        tip=24 if i%2==0 else 14
        d.polygon([(x+cos(a)*tip,y+sin(a)*tip),(x+cos(a+1.57)*3,y+sin(a+1.57)*3),(x,y)],fill=accent)
    d.text((CENTER,CENTER-28),'POLAR WORKS',font=font(15,'DejaVuSerif.ttf'),fill='#d7bd83',anchor='mm')
    d.text((CENTER,CENTER+67),label,font=font(25,'DejaVuSansCondensed-Bold.ttf'),fill='#f6e7d3',anchor='mm')
    d.text((CENTER,CENTER+96),units,font=font(17),fill=accent,anchor='mm')
    d.rounded_rectangle((204,389,308,418),radius=2,fill='#161b1c',outline='#71664e',width=2)
    d.text((256,404),'S – 0 1',font=font(17,'DejaVuSansMono.ttf'),fill='#e0cbad',anchor='mm')
    return image


atlas=Image.new('RGB',(1024,1024))
for where,args in [((0,0),('AIRSPEED','KM/H',400,8,'#d9ae7b')),
                   ((512,0),('RESERVE','BOOST %',100,5,'#9fdac4')),
                   ((0,512),('HEIGHT','METRES',100,5,'#d4bd86'))]:
    atlas.paste(face(*args),where)
atlas.save(ROOT/'public/textures/sleigh-instruments.webp',quality=94,method=6)
