"""Original sculpt description. +Y is forward, +Z up; values in meters."""
import math
import random
from mathutils import Vector
from geometry import clamp, mix, coat
from math import pi,cos,sin

brown=(.17,.083,.037)
ivory=(.51,.41,.27)
dark=(.037,.025,.02)
brass=(.63,.34,.097)
leather=(.117,.027,.014)
eye=(.009,.005,.004)
tan=(.24,.15,.076)
F=0
A=1
H=2
E=3
L=4
M=5

def transition(v,axis,a,b,start,end):
    t=clamp((v[axis]-a)/(b-a))
    return {start:1-t,end:t}

def legs():
    for side,sign in [('L',1),('R',-1)]:
        for part,isfront in [('fore',True),('hind',False)]:
            x=sign*(.194 if isfront else .177)
            if isfront:
                points=[(x*.88,.295,1.16),(x,.198,.735),(x,.292,.452),(x,.252,.144),(x,.33,.055)]
            else:
                points=[(x*.87,-.55,1.146),(x,-.358,.788),(x,-.676,.438),(x,-.592,.143),(x,-.529,.052)]
            yield f'{side}.{part}',points

def body(s):
    def wm(v):return transition(v,1,-.38,.27,"Pelvis","Withers")
    s.tube([(0,-.86,1.015,.028,.06),(0,-.796,1.012,.177,.213),(0,-.642,1.035,.274,.296),
            (0,-.37,1.033,.285,.29),(0,-.12,1.026,.294,.30),(0,.11,1.054,.301,.328),
            (0,.31,1.081,.27,.31),(0,.442,1.13,.211,.246),(0,.495,1.22,.127,.13)],F,coat,wm,36,5)
    neck=[(0,.265,1.09,.193,.238),(0,.416,1.193,.232,.235),(0,.518,1.326,.201,.2),
          (0,.616,1.444,.15,.172),(0,.738,1.551,.129,.15),(0,.779,1.605,.1,.086)]
    s.tube(neck,F,coat,lambda v:transition(v,2,1.15,1.41,"Withers","Neck"),28,4)
    s.tube([(0,.636,1.585,.06,.087),(0,.72,1.616,.127,.159),(0,.83,1.611,.133,.15),
            (0,.92,1.573,.119,.115),(0,1.013,1.54,.097,.09),(0,1.115,1.514,.084,.078),
            (0,1.183,1.516,.067,.059)],F,coat,"Poll",30,4)
    # Dark muzzle above the cream lower lip, visible mouth line and nostrils.
    s.ellipse((0,1.179,1.531),(.076,.046,.047),H,dark,"Poll",20)
    s.tube([(0,.832,1.505,.072,.049),(0,.97,1.463,.086,.069),(0,1.114,1.454,.073,.045),
            (0,1.171,1.472,.047,.022)],F,(.40,.303,.22),"Poll",18,3)
    s.tube([(0,-.767,1.19,.069,.065),(0,-.863,1.15,.087,.055),(0,-.898,1.035,.049,.052),
            (0,-.879,.981,.009,.009)],F,(.38,.29,.185),"Tail",16,4)
    for side,sg in [('L',1),('R',-1)]:
        def tube(points,mat,col,b,cs=12,steps=3):
            s.tube([(sg*x,y,z,w,d) for x,y,z,w,d in points],mat,col,b,cs,steps)
        s.ellipse((sg*.115,.865,1.635),(.026,.048,.032),F,(.219,.149,.096),"Poll")
        s.ellipse((sg*.136,.868,1.637),(.016,.027,.018),E,(.035,.017,.008),"Poll")
        s.ellipse((sg*.151,.87,1.638),(.003,.014,.009),E,eye,"Poll")
        s.ellipse((sg*.061,1.203,1.542),(.017,.013,.011),H,(.008,.005,.005),"Poll")
        tube([(.088,1.024,1.476,.003,.003),(.074,1.105,1.469,.004,.003),(.055,1.174,1.486,.002,.002)],H,dark,"Poll")
        ear=f"Ear.{side}"
        tube([(.081,.729,1.67,.038,.05),(.146,.690,1.701,.066,.048),
              (.24,.623,1.728,.061,.049),(.321,.565,1.733,.004,.008)],F,coat,ear,18,4)
        tube([(.125,.696,1.711,.016,.017),(.19,.665,1.751,.041,.013),(.291,.588,1.754,.003,.003)],F,(.159,.101,.077),ear)
        # Sockets for cheek strap, browpiece and halter.
        tube([(.088,.727,1.697,.01,.01),(.141,.804,1.652,.01,.009),(.134,.871,1.553,.011,.008),(.1,1.042,1.506,.013,.01)],L,leather,"Poll")
        s.ellipse((sg*.137,.866,1.556),(.014,.016,.015),M,brass,"Poll",12)
        s.ellipse((sg*.104,1.04,1.517),(.006,.011,.011),M,brass,"Poll",10)
        antlers(tube,sg)

    rng=random.Random(840)
    for i in range(155):
        # Sparse overlapping tufts along the lower neck give a broken, shaggy outline.
        y=rng.uniform(.34,.669)
        u=(y-.34)/.329
        ang=rng.uniform(-pi*.92,-pi*.08)
        radius=.207-.071*u
        x=cos(ang)*radius
        z=1.118+u*.399+sin(ang)*(.153-.051*u)
        length=rng.uniform(.035,.1)
        width=rng.uniform(.006,.019)
        col=mix((.251,.183,.115),ivory,rng.uniform(.3,1))
        s.tube([(x,y,z,width*.4,width*.5),(x*1.06,y+.007,z-.015,width,width*.55),
                (x*1.04,y-.022,z-length,.0007,.0009)],F,col,lambda v:transition(v,2,1.16,1.41,"Withers","Neck"),5,1)
    for name,p in legs(): leg(s,name,p)
    harness(s)

def antlers(tube,sg):
    # Palmated front brow spade, upward swept rear beam with branched crown.
    scale=1 if sg==1 else .949
    def antler_color(v):
        growth=clamp((v.z-1.77)/.65)
        grain=.12*sin(v.z*105+v.y*22)**2
        return mix((.119,.064,.031),(.51,.383,.225),growth*.82+grain)
    def branch(shape):
        tube([(x*(1 if sg==1 else 1.044), y,1.67+(z-1.67)*scale,w,d) for x,y,z,w,d in shape],A,antler_color,"Poll",12,4)
    branch([(.078,.791,1.726,.027,.030),(.138,.739,1.854,.028,.03),(.216,.624,1.966,.027,.024),
            (.327,.458,2.046,.025,.021),(.418,.351,2.14,.025,.019),(.473,.362,2.25,.035,.018),
            (.536,.412,2.351,.027,.014),(.559,.488,2.462,.003,.003)])
    branch([(.121,.751,1.825,.023,.024),(.155,.837,1.889,.020,.019),(.166,.968,1.916,.027,.014),(.158,1.082,1.922,.039,.014),(.13,1.168,1.978,.004,.004)])
    branch([(.16,.999,1.92,.015,.012),(.178,1.089,1.956,.018,.01),(.189,1.146,2.012,.003,.003)])
    branch([(.168,1.047,1.927,.013,.012),(.198,1.095,1.979,.014,.009),(.217,1.099,2.035,.002,.002)])
    branch([(.19,.659,1.931,.018,.018),(.206,.684,2.021,.024,.015),(.221,.769,2.092,.012,.012),(.206,.816,2.139,.002,.002)])
    branch([(.213,.719,2.053,.012,.012),(.262,.752,2.111,.011,.008),(.276,.755,2.168,.002,.002)])
    branch([(.443,.346,2.191,.019,.013),(.438,.271,2.256,.023,.014),(.431,.227,2.359,.003,.004)])
    branch([(.475,.359,2.251,.021,.016),(.489,.314,2.344,.016,.009),(.474,.310,2.422,.003,.003)])
    branch([(.513,.397,2.312,.016,.012),(.565,.368,2.401,.015,.01),(.593,.399,2.47,.002,.003)])
    branch([(.535,.421,2.343,.015,.01),(.532,.484,2.389,.013,.01),(.507,.555,2.413,.002,.002)])

def leg(s,name,p):
    isfront="fore" in name
    sizes=[(.117,.157),(.077,.089),(.039,.049),(.029,.035),(.035,.039)] if isfront else [(.15,.169),(.093,.114),(.045,.07),(.031,.039),(.036,.045)]
    def weights(v):
        z=v.z
        if z>p[1][2]+.05:return {name+".arm":1}
        if z>p[1][2]-.05:return transition(v,2,p[1][2]-.05,p[1][2]+.05,name+".shin",name+".arm")
        if z>p[2][2]+.05:return {name+".shin":1}
        if z>p[2][2]-.05:return transition(v,2,p[2][2]-.05,p[2][2]+.05,name+".cannon",name+".shin")
        return {name+".cannon":1}
    def color(v):
        pigment=mix((.058,.037,.025),coat(v),clamp((v.z-.28)*1.75))
        sock=clamp(1-abs(v.z-.154)*16)*.89
        return mix(pigment,(.392,.307,.219),sock)
    s.tube([(*v,*sz) for v,sz in zip(p,sizes)],F,color,weights,18,5)
    x,y,z=p[-1]
    for side in [-1,1]:
        toe="{}.hoof".format(name)
        s.tube([(x+side*.022,y-.045,.073,.028,.045),(x+side*.028,y-.003,.049,.035,.045),
                (x+side*.030,y+.045,.033,.033,.031),(x+side*.034,y+.077,.02,.018,.013)],H,(.058,.044,.036),toe,14,3)
    s.ellipse((x,y-.078,.101),(.033,.023,.038),H,dark,name+".cannon",12)

def harness(s):
    # Rollover girth wraps the actual elliptical rib cage with finer brass piping.
    for y,width,x_radius,height,z_center in [(.226,.040,.291,.320,1.067),(-.175,.014,.292,.299,1.028)]:
        points=[]
        for i in range(29):
            a=2*pi*i/28
            points.append((x_radius*cos(a),y+.022*sin(a),z_center+height*sin(a),width*.65,width))
        s.tube(points,L,leather,"Withers",9,2)
    for sg in [-1,1]:
        curve=[(.27,-.19,1.072,.014,.013),(.296,.056,1.093,.022,.016),(.275,.299,1.103,.034,.019),(.221,.468,1.13,.034,.019),(.118,.591,1.168,.039,.021),(0,.628,1.19,.037,.018)]
        s.tube([(sg*x,y,z,r,d) for x,y,z,r,d in curve],L,(.156,.031,.015),"Withers",12,4)
        for x,y,z in [(.3,.053,1.107),(.278,.287,1.114),(.246,.393,1.132),(.2,.495,1.16)]:
            s.ellipse((sg*x,y,z),(.018,.015,.014),M,brass,"Withers",10)
        s.ellipse((sg*.288,.225,1.041),(.039,.038,.046),M,brass,"Withers",14)
