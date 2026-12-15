"""Rebuild Xueji in Blender's Python runtime. Design coordinates in mm, Y up, Z forward."""
import base64
import gzip
import random
from collections import defaultdict
from math import asin, cos, sin, sqrt, exp, pi, tau
from pathlib import Path
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "dist"
OUT.mkdir(exist_ok=True)
random.seed(37)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 60
scene.unit_settings.system = 'METRIC'
V = Vector
head = 'Head'
root = 'Root'
body = 'Spine'
silk, veil, ink, skin, metal, iris = 'Satin', 'Gossamer', 'Hair', 'Skin', 'Jewels', 'Porcelain'
ivory, blue, silver, gold, jade, white = 'fffaff','addbfc','e2f6ff','ffda91','53dce4','ffffff'
peach = 'f2c9bc'


def clamp(v):
    return min(max(0.,v),1.)


def ramp(a,b,v):
    t=clamp((v-a)/(b-a))
    return t*t*(3-2*t)


def bell(t):
    return exp(-t*t)


def lerp(points,t):
    f=clamp(t)*(len(points)-1)
    i=min(len(points)-2,int(f))
    a,b,c,d=[points[k] for k in (max(0,i-1),i,i+1,min(len(points)-1,i+2))]
    v=f-i
    return b+.5*v*((c-a)+v*((2*a-5*b+4*c-d)+v*(-a+3*b-3*c+d)))


def curve(keys,y):
    for i in range(1,len(keys)):
        if y<=keys[i][0]:
            return lerp([p[1] for p in keys],(i-1+clamp((y-keys[i-1][0])/(keys[i][0]-keys[i-1][0])))/(len(keys)-1))
    return keys[-1][1]


def color(c,k=1):
    if isinstance(c,str):
        return tuple((int(c[j:j+2],16)/255)**2.2*k for j in (0,2,4))
    return tuple(a*k for a in c)


def blend(c,d,t):
    return tuple((1-t)*a+t*b for a,b in zip(color(c),color(d)))


def xyz(p):
    return (p[0]/1000,-p[2]/1000,p[1]/1000)


# All roots use the same neutral basis. Rest rotations are preserved in the glTF skin.
bones = {root:((0,0,0),None),body:((0,923,0),root),'Throat':((0,1194,2),body),head:((0,1300,1),'Throat')}


def chain(name,pivots,parent):
    names=[parent]
    for i,p in enumerate(pivots):
        k=name+str(i)
        bones[k]=(p,names[-1])
        names.append(k)
    return names


def weight(names,t):
    n=clamp(t)*(len(names)-1)
    a=min(int(n),len(names)-2)
    return {names[a]:1-n+a,names[a+1]:n-a}


def torso(y):
    return weight([root,body],ramp(895,1035,y))


class Batch:
    def __init__(self):
        self.pos,self.uv,self.rgba,self.weights,self.faces=[],[],[],[],[]


parts=defaultdict(Batch)


def grid(mat,n,m,point,reverse=False):
    """UV-parametric surfaces. Shared vertices carry color, UV and at most two bone influences."""
    b=parts[mat]
    base=len(b.pos)
    for j in range(m+1):
        v=j/m
        for i in range(n+1):
            u=i/n
            p,c,w,*uv=point(u,v)
            b.pos.append(xyz(p))
            b.rgba.extend((*color(c),1.))
            b.uv.append(uv[0] if uv else (u,v))
            b.weights.append({w:1} if isinstance(w,str) else w)
            if i*j:
                k=base+j*(n+1)+i
                f=(k-n-2,k-n-1,k,k-1)
                b.faces.append(f[::-1] if reverse else f)


def oval(mat,p,r,c,w,n=9,m=6,tilt=0):
    def surface(u,v):
        a = (u-.5)*tau
        q = (v-.5)*(pi-.003)
        x,y=r[0]*sin(a)*cos(q),r[1]*sin(q)
        return ((p[0]+x*cos(tilt)-y*sin(tilt),p[1]+x*sin(tilt)+y*cos(tilt),p[2]+r[2]*cos(a)*cos(q)),
                color(c,.69+.31*v),w)
    grid(mat,n,m,surface)


def tube(mat,points,r,c,w,n=6,m=None,axis=(1,0,0),uv=None):
    centers=[V(x) for x in points]
    if not m:
        m=3*(len(points)-1)
    frames=[]
    right=V(axis)
    for j in range(m+1):
        t=j/m
        aim=(lerp(centers,t+.0001)-lerp(centers,t-.0001)).normalized()
        if abs(aim.dot(right))>.999:
            right=aim.orthogonal().normalized()
        front=right.cross(aim).normalized()
        right=aim.cross(front).normalized()
        size=r(t) if callable(r) else (r,r)
        frames.append((lerp(centers,t),right*size[0],front*size[1],w(t) if callable(w) else w))
    def surface(u,v):
        origin,X,Z,influences=frames[round(v*m)]
        a=tau*(u-.5)
        pos=origin+sin(a)*X+cos(a)*Z
        return pos,c(a,v) if callable(c) else c,influences,uv(u,v) if uv else (u,v)
    grid(mat,n,m,surface)


def thread(points,r=1.6,c=gold,w=head,m=None,mat=metal):
    tube(mat,points,r,c,w,5,m)


def jewel(p,r=5,c=jade,w=head):
    oval(metal,p,(r,r*1.16,r),c,w,7,5)


def blossom(p,r,w=head,spin=0):
    x,y,z=p
    for i in range(5):
        q=tau*i/5+spin
        oval(metal,(x+r*.55*cos(q),y+r*.55*sin(q),z+.8*cos(i)),
             (.30*r,.55*r,.19*r),white if i%2 else blue,w,6,4,q-pi/2)
    jewel((x,y,z+r*.23),r*.257,gold,w)


# Face profile, front features and occipital volume. The UV chart stops at the temples.
def width(y):
    return curve([(0,2),(3,14),(9,25),(23,42),(42,56),(65,65),(89,70),(120,72),(151,67),
                  (171,57),(190,35),(199,2)],y)


def facepoint(a,y):
    x=sin(a)*width(y)
    ca=cos(a)
    z0=curve([(0,61),(9,43),(24,20),(46,4),(75,-2),(130,-1),(184,1),(199,1)],y)
    front=curve([(0,63),(5,70),(16,73),(24,72),(34,74),(48,76),(68,76),(87,75),
                 (100,74),(115,78),(136,78),(158,72),(176,59),(191,35),(199,3)],y)
    rear=curve([(0,2),(12,15),(33,42),(56,67),(85,83),(123,88),(157,78),(184,53),(199,3)],y)
    z=z0-rear*abs(ca) if ca<0 else z0+(front-z0)*ca**.76
    if ca>0:
        X=abs(x)
        nose=10*bell(x/8.7)*bell((y-76)/26)+11.8*bell(x/10)*bell((y-60)/8)+5*bell((X-9)/6)*bell((y-55)/6)
        cheek=4.7*bell((X-34)/18)*bell((y-71)/16)
        lid=-6*bell((X-30)/21)*bell((y-96)/14)+3.3*bell((X-30)/13)*bell((y-96)/6)
        lips=(3.8*bell((y-38)/3)+3.2*bell((y-32)/3.1))*bell(x/16)
        z+=(nose+cheek+lid+lips)*ramp(0,.35,ca)
    return x,y+1262,z+5


def face(u,v):
    a=(u-.5)*tau
    y=v*199
    x,h,z=facepoint(a,y)
    # Keep the whole back of the jaw inside an empty patch of cheek.
    # Sampling the center of the atlas here would duplicate the mouth below the ears.
    t=min(.351,abs(x)/160,.82*width(y)/160)
    if cos(a)<=0:
        t=min(.351,.82*width(y)/160)
    return (x,h,z),white,head,(.5+(t if x>0 else -t),min(.977,.023+y/161))


grid(iris,96,74,face)
closed=[]
for s in (-1,1):
    oval(skin,(s*70,1339,-1),(10,23,14),peach,head)
    oval(skin,(s*75,1340,5),(6,14,9),'edbab4',head)
    # Eyelids are a separate pair of skinned patches. A shape key moves the
    # lashes along the curvature of the socket without scaling the face.
    def lid(u,v,close):
        x=13+43*u
        arc=sin(u*pi)**.78
        y=91+7*u+8.25*arc-14.9*arc*close
        top=93+6*u+11*arc
        h=y+(top-y)*v
        a=asin(x/width(h))
        X,Y,Z=facepoint(s*a,h)
        return (X,Y,Z+(.65+.82*close)*arc-.2)
    # Upper lashes and a fine rose lid shadow.
    for k in (0,1):
        def patch(u,v):
            r=v if k==0 else -.082*(1-v)
            pos=lid(u,r,0)
            p=lid(u,r,1)
            closed.append(xyz(p))
            shade=blend("a16569","efd0bf",v**.6) if not k else "351c2f"
            return pos,shade,head,(u,1-v if not k else 1.)
        grid("Lids",27,6 if not k else 1,patch,s<0)
    # Pendant earrings
    pendant=chain('Drop'+str(s),[(s*74,1320,6)],head)[-1]
    jewel((s*74,1321,6),4.8,gold,head)
    thread([(s*74,1321,6),(s*78,1306,9),(s*80,1285,11)],.96,gold,pendant)
    jewel((s*78,1306,9),4,white,pendant)
    oval(metal,(s*80,1284,11),(4.3,10,4.3),jade,pendant)

# A swept-up crown, sideburns and long independent wind chains.
def hairtone(a,t,id=0):
    k=.25+.12*sin(5*a+id)+.13*sin(11*a-t*4+id)+.39*bell((t-.32-.05*sin(a+id))/.09)+.17*bell((t-.79)/.15)
    return blend('100f23','4c5077',clamp(k))


def lock(points,r,w=head,id=0,n=9,m=None,spread=.62,axis=(1,0,0)):
    def radius(t):
        a=max(.24,lerp(r,t))
        return a,max(.17,a*spread)
    tube(ink,points,radius,lambda a,t:hairtone(a,t,id),w,n,m,axis)


def scalp(u,v):
    a=(u-.5)*tau
    rise=209-(209-(39+112*ramp(-.22,.97,cos(a))-6*bell(a/.26)))*(1-v)**1.55
    x,y,z=facepoint(a,min(rise*.941,199))
    return (x*1.12,y+7,z*1.12-4),hairtone(3*a,v),head


grid(ink,64,19,scalp)
oval(ink,(0,1455,-41),(56,53,57),'28253f',head,23,14)
for i in range(8):
    a=i/8*tau
    lock([(34*sin(a),1442,-35+32*cos(a)),(46*sin(a+.56),1474,-39+45*cos(a+.56)),
          (32*sin(a+1.45),1498,-42+31*cos(a+1.45)),(0,1505,-40)],[17,18,15,5],id=i)
for side in (-1,1):
    s=side
    for j in range(5):
        lock([(s*(-5+j),1414+j*6,80-4*j),(s*(27+j*2),1415+j*6,79-5*j),
              (s*(61+j),1398+j*7,54-5*j),(s*(73+j),1388+j*6,14-6*j),
              (s*64,1395+j*6,-38),(s*26,1443,-75)],
             [2,12,17,13,4],id=j,spread=.42,axis=(0,1,0))
    lock([(s*5,1413,81),(s*29,1415,78),(s*60,1392,55),(s*66,1352,42),
          (s*64,1304,56),(s*92,1242,90),(s*81,1192,120),(s*63,1161,120)],
         [6,7,5,4,3,2,.1],id=4,n=10,m=29)
    lock([(s*64,1394,48),(s*72,1361,28),(s*74,1330,30),(s*67,1296,53),(s*89,1240,66)],
         [8,7,5,3,.1],id=5)
    thread([(s*19,1414,79),(s*43,1406,71),(s*60,1389,57),(s*61,1364,49)],
           .73,'332d47',head,14,ink)
    for k in range(6):
        lock([(s*(49+k),1375,-24),(s*(57+k*3),1335,-43),(s*(42+4*k),1270,-55-8*k),
              (s*(64+6*k),1190,-120-25*k),(s*(135+10*k),1080,-275-45*k),
              (s*(173+k*5),1020+12*k,-460-32*k),(s*(218-k*6),995+19*k,-620-32*k)],
             [18,15,14,17,11,5,.12] if k<3 else [6,6,4,6,3,.17],w=lambda t:weight([head,'Tress'+('0' if s<0 else '2')+'0','Tress'+('0' if s<0 else '2')+'1'],t*t),id=k)
    # Fine face-framing wisps, swept from a single off-center part.
    for k in range(8):
        lock([(s*(-3+k),1415+k*3,83-k*2),(s*(18+2*k),1416+k*2,82-k*2),
              (s*(45+2*k),1403+k*2,70-k*3),(s*(66+k),1382+k*4,46-k),
              (s*(66+2*k),1360+k*5,30-k*3)],
             [1,3.1,2.6,1.7,.1],id=k,m=15,n=6,spread=.6,axis=(0,1,0))
    # Ornamental hair combs with branching gold stems and clusters of frost flowers.
    thread([(s*18,1453,28),(s*73,1456,-2),(s*137,1478,-20)],2.2)
    for i in range(3):
        thread([(s*48,1443,31),(s*(72+14*i),1451+9*i,13),(s*(86+14*i),1480+7*i,5)],1.32)
        jewel((s*(86+14*i),1480+7*i,5),4,ivory)
    for x,y,z,r in ((64,1444,27,18),(90,1456,20,14),(78,1433,18,12),(98,1470,11,9),(43,1457,35,10)):
        blossom((s*x,y,z),r,head,x)
    for x,y,z in ((102,1393,3),(124,1416,-17),(114,1382,-7)):
        thread([(s*x,1466,z),(s*(x+1),y,z)],.88)
        for j in range(3):
            jewel((s*x,y+12*j,z),3 if j else 4.3,silver if j else jade)
    for i in range(2):
        thread([(s*58,1461,31),(s*29,1458-8*i,53),(0,1450-10*i,60)],1.5)
    for i in range(10):
        a=i*tau/10
        jewel((s*(51+8*cos(a)),1453+14*sin(a),44),2.65,white)

blossom((0,1453,63),16)
for s in (-1,1):
    thread([(0,1456,61),(s*15,1476,37),(s*10,1493,24),(0,1516,11)],2)
jewel((0,1500,23),7)
jewel((0,1517,11),5,gold)

# Snow-petal clasp seen from the back of the coiffure.
for x,y,z,r in [(0,1443,-109,21),(-25,1441,-102,14),(25,1441,-102,14)]:
    blossom((x,y,z),r,head,x)
    jewel((x,y,z-5),4,gold,head)
for s in (-1,1):
    thread([(0,1448,-110),(s*40,1469,-89),(s*61,1465,-59)],1.9)
    for j in range(5):
        jewel((s*(5+j*7),1451+4*j,-111+4*j),3.2,silver)

for i,s in enumerate((-1,0,1)):
    flow=chain('Tress'+str(i),[(s*52,1390,-99),(s*89,1318,-287),
                               (s*128,1230,-486),(s*153,1170,-689),(s*180,1123,-892)],head)
    for j in range(12):
        r=random.uniform
        x=s*60+r(-31,31)
        dx=r(-45,45)
        crest=r(-49,62)
        reach=r(845,1120)
        tip=r(-114,89)
        paths=[(x*.45,1440,-54),(x*.96,1371,-116),(x*1.48+dx,1320+crest*.54,-reach*.26),
               (x*1.98+dx*1.2,1256+crest,-reach*.46),(x*2.56+dx*1.5,1224+crest*.68+tip*.5,-reach*.68),
               (x*2.95+dx*1.4,1160+tip,-reach*.86),(x*3.22+dx*1.4,1116+tip+crest*.4,-reach)]
        rad=r(9,21) if j<6 else r(1.4,4.7)
        lock(paths,[rad*.73,rad*1.16,rad,rad*.88,rad*.46,rad*.16,.18],
             lambda t:weight(flow,t),i*5+j,10 if j<5 else 6,26,.39)
        if j<5:
            sheen=[(a,b+rad*.55*(1-(k/6)**2),c) for k,(a,b,c) in enumerate(paths)]
            tube(ink,sheen,lambda t:(1.5*(1-t)+.1,1.25*(1-t)+.1),
                 '575375',lambda t:weight(flow,t),4,23)

# The lower half falls from the nape, under the longer windblown tresses.
for i in range(11):
    x=(i-5)*10
    d=1-abs(x)/55
    bias=cos(i*4.33)*54
    reach=35*sin(i*2.57)
    flow=['Head','Tress10','Tress11','Tress12']
    lock([(x*.75,1370,-51),(x*1.26,1270,-85),(x*1.38,1200,-115),(x*1.74+reach*.6,1120+bias*.57,-234),
          (x*2.6+reach*1.4,1030+68*sin(i*4),-381),(x*3.26+reach*2.6,995-85*d+bias*1.4,-560),(x*3.8+reach*3.6,895+88*cos(i)+bias,-735+reach*2)],
         [21,23,26,23,13,4,.1],lambda t:weight(flow,t**1.6),i,8,23,.37)
# Neck and fitted crossed silk bodice.
def neck(u,v):
    h=1147+175*v
    r=curve([(1147,61),(1180,62),(1218,42),(1252,36),(1286,38),(1322,43)],h)
    a=(u-.5)*tau
    return (r*sin(a),h,8+cos(a)*r*.89),color(peach,.90-.37*ramp(1222,1280,h)),weight([body,'Throat',head],2*v-1)


grid(skin,32,17,neck)
# height, shoulder span, half depth, center
bust=[(860,125,93,-5),(912,99,74,0),(987,106,82,8),(1042,125,101,21),(1090,140,109,26),
      (1127,149,94,21),(1164,162,81,9),(1185,159,70,4),(1205,111,56,2),(1218,48,39,2)]


def contour(h):
    return [curve([(r[0],r[i]) for r in bust],h) for i in (1,2,3)]


def bodice(u,v):
    a=tau*(u-.5)
    top=1215-70*bell(a/.353)
    h=860+v*(top-860)
    r,d,z=contour(h)
    fl=2.4*sin(17*a-8*v)*sin(v*pi)
    return ((r+fl)*sin(a),h,z+(d+fl)*cos(a)),ivory,torso(h),(u*3,.015+.79*v)


grid(silk,63,30,bodice)


def crossing(side):
    def line(u,v):
        # Curve the lapel over the chest, with brocade piping on both edges.
        h=1205-241*v+8*(u-.5)
        x=side*(52-139*v+43*(u-.5))
        r,d,z=contour(h)
        surface=z+d*sqrt(max(.01,1-(x/r)**2))
        return (x,h,surface+5+4*sin(pi*u)+side*4*bell((v-.4)/.2)-ramp(.088,0,v)*22)
    def lapel(u,v):
        x,y,z=line(u,v)
        return (x,y,z),silver if u<.23 else ivory,torso(y),(.5*u,v*.8)
    grid(silk,12,30,lapel)
    for edge in (.03,.23,.98):
        tube(metal,[line(edge,j/20) for j in range(21)],1.95 if edge<.1 else 1.25,
             gold if edge!=.23 else jade,lambda f:torso(1212-256*f),4,22)


crossing(-1)
crossing(1)
for s in (-1,1):
    thread([(s*30,1241,-14),(s*39,1236,5),(s*35,1224,32),(s*20,1204,60),(0,1190,74)],1.8,gold,body)
jewel((0,1190,74),6,jade,body)

# Each skirt layer has a separate, weighted arc following the wind.
def skirt(index):
    wind=chain('Train'+str(index),[(0,896,-54),(0,687,-242),(0,526,-456),(0,425,-752)],root)
    def surface(u,v):
        # v runs from belt to hem. The train reaches backwards, shoes remain on the blade.
        t=(u-.5)*tau
        a=t+(.07+.09*index)*sin(v*pi)
        back=(1-cos(a))*.5
        wave=sin(14*t+index*2+.9*sin(v*6+2*t))+.32*sin(26*t+1.7*v)
        pleat=wave*(6+v*14)
        cinch=1-ramp(.053,.17,v)
        radius=113+(95+index*56)*v**1.38+26*sin(v*pi)+pleat-23*cinch
        radius+=50*v*v*back
        x=sin(a)*radius*(1+.41*back*v)
        h=919-((845-54*index)-(327+81*index)*back**1.8)*v
        h+=(18*sin(6*t+index*2)+24*sin(3*t+v*4))*v*v+back*45*sin(6*v+4*t)*v
        z=(87+pleat+73*v+17*index*v-31*cinch)*cos(a)
        z-=v**1.89*(back**1.73*(551+140*index)+53)+back*v*32
        d=clamp(v*(.14+.86*back**.7))
        shade=.91+.079*wave-.14*back+.07*v
        c=blend(('d7edff',ivory,white)[index],('85b6f3','bbdcff','d3ecff')[index],v*v)
        return (x,h,z),color(c,shade),weight(wind,d),((u*3+.05*index),1-v)
    grid(veil if index==2 else silk,98,21,surface,True)
    for v in (.975,1.):
        rim=[surface(i/110,v) for i in range(111)]
        tube(metal,[k[0] for k in rim],1.7 if v==1 else 1.1,silver if v==1 else gold,
             lambda f:rim[round(f*110)][2],4,110,axis=(0,1,0))


for i in range(3):
    skirt(i)
for s in (-1,1):
    wind=chain("Sash"+str(s),[(s*108,865,41),(s*171,681,67),(s*213,503,-96),(s*318,462,-280)],root)
    def streamer(u,v):
        spread=(u-.5)*(31+39*v)
        x=s*(94+155*v+123*v*v+24*sin(7*v)+spread)
        z=83+67*sin(v*4.7)-536*v**2.51+spread*sin(v*9)
        y=885-662*v+303*v*v+v*53*sin(9*v+s)+spread*cos(v*6)+35*v**6*abs(2*u-1)
        return (x,y,z),blend(white,"91dafa",v*.77),weight(wind,v),(u*.36,1-v)
    grid(veil,9,27,streamer)
    for edge in (0,1):
        tube(metal,[streamer(edge,i/28)[0] for i in range(29)],1.4,
             silver if edge else gold,lambda t:weight(wind,t),4,28)

for side in (-1,1):
    # Small embroidered boots, one behind the other.
    x=side*29
    z=-side*68
    tube(silk,[(x,23,z-35),(x,26,z+6),(x,20,z+66),(x,16,z+99),(x,28,z+117)],
         lambda t:(lerp([16,31,33,26,.5],t),lerp([16,25,18,13,.7],t)),ivory,root,14,17)
    oval(silk,(x,78,z),(31,76,38),white,root,12)
    oval(metal,(x,5,z+42),(31,6,73),'e5ccad',root,13,5)
    blossom((x,37,z+70),8,root)

# High-waisted sash and two rows of pearls with a carved jade drop.
def belt(u,v):
    a=tau*(u-.5)
    h=869+111*v-5*cos(a)
    r,d,z=contour(h)
    q=16-9*v+1.6*sin(v*6*pi+3*a)
    return ((r+q)*sin(a),h,z+(d+q)*cos(a)),blend('64aacb','cef8ff',v),torso(h),(3*u,.54*v)


grid(silk,50,12,belt)
for f in (.012,.107,.87,.981):
    stripe=[belt(j/60,f) for j in range(61)]
    tube(metal,[k[0] for k in stripe],2.2,gold if f in (.012,.981) else silver,
         lambda v:stripe[round(v*60)][2],5,60,(0,1,0))
for i in range(20):
    u=(i+.5)/20
    p,_,w,_=belt(u,.48+.18*sin(tau*u*6))
    jewel(p,4,white,w)
for i in (-1,1):
    blossom((i*45,922,101),17,root)
    for a in (0,1):
        thread([(0,911,117),(i*65,874-21*a,110),(i*115,853-19*a,67),
                (i*143,864,0),(i*101,890,-38)],1.5,gold,root,23)
    for j in range(8):
        jewel((i*(16+13*j),902-6.9*j,116-41*(j/8)**2),3.3,white,root)
blossom((0,923,110),30,root)
oval(metal,(0,923,122),(10,17,7),jade,root)
pend=chain('Pearl',[(0,904,123)],root)[1]
thread([(0,915,121),(0,845,125),(0,798,133)],1.8,gold,pend)
for j in range(6):
    jewel((0,891-13*j,128),3.4,white,pend)
oval(metal,(0,799,135),(8,21,8),jade,pend)

# The offered right palm and resting left hand are modeled in different poses.
for s in (-1,1):
    label='R' if s<0 else 'L'
    shoulder=V((s*148,1145,12))
    elbow=V((-238,942,56) if s<0 else (211,920,11))
    wrist=V((-353,916,241) if s<0 else (132,823,185))
    axis=(wrist-elbow).normalized()
    names=chain('Arm'+label,[shoulder,elbow,wrist],body)
    arm,fore,hand=names[1:]
    folds=chain('Sleeve'+label,[elbow,(s*229,797,-106),(s*271,665,-229)],fore)

    def armweight(t):
        if t<.23:
            return weight([body,arm],ramp(.03,.21,t))
        return weight([arm,fore],ramp(.37,.63,t))

    def sleeve_size(t):
        r=lerp([31,54,56,47,51,48,35,25],t)
        return r,r*1.08

    tube(silk,[(s*113,1161,9),shoulder,shoulder.lerp(elbow,.52),elbow,elbow.lerp(wrist,.38),
               elbow.lerp(wrist,.77),wrist],sleeve_size,ivory,armweight,24,27,uv=lambda u,v:(u,1-v))
    oval(silk,shoulder,(55,54,54),ivory,arm,17,12)

    def drape(u,v):
        a=tau*(u-.5)
        fall=(1-cos(a))*.5
        arc=lerp([shoulder,shoulder.lerp(elbow,.6),elbow,elbow.lerp(wrist,.5),wrist],v)
        r=lerp([48,61,74,61,37],v)
        edge=(v**1.05)*fall
        p=arc+V((r*sin(a),r*cos(a),-r*.43*cos(a)))
        p.y-=edge*(360+70*sin(v*pi))+6*fall*sin(v*15)
        p.x+=s*(edge*89+11*fall*sin(7*a+4*v))
        p.z-=edge*(389+80*sin(v*pi))
        if v<.5:
            w=weight([arm,fore],ramp(.26,.5,v))
        else:
            w=weight(folds,edge)
        return p,color(ivory,.86+.11*cos(a*6-v*5)),w,(u*1.7,v*.93)
    grid(veil,35,19,drape)
    edge=[drape(k/44,1) for k in range(45)]
    tube(metal,[k[0] for k in edge],2,gold,lambda t:edge[round(44*t)][2],5,44)
    # Brocade cuff, bracelet and finger joints.
    for h,r,shade in ((-43,35,gold),(-20,31,silver),(-13,29,gold),(-4,26,jade)):
        p=wrist+h*axis
        tube(metal,[p-2*axis,p+2*axis],r,shade,fore,16,1)
    for j in range(9):
        v=j/8*tau
        right=axis.orthogonal().normalized()
        up=axis.cross(right)
        jewel(wrist-13*axis+28*cos(v)*up+28*sin(v)*right,3.8,white,fore)
    if s<0:
        forward=V((-.70,.085,.72)).normalized()
        normal=V((.04,1,-.12)).normalized()
    else:
        forward=V((-.59,-.77,.23)).normalized()
        normal=V((.25,-.34,-.92)).normalized()
    across=forward.cross(normal).normalized()
    if across.x>0:
        across=-across
    palm=wrist+forward*60
    tube(skin,[wrist-axis*17,wrist,wrist+forward*33,palm,palm+forward*12],
         lambda t:(lerp([22,22,29,30,21],t),lerp([14,16,15,11,8],t)),peach,hand,16,12,across)
    for j in range(4):
        length=(59,67,62,47)[j]
        delta=(1.5-j)*13.4
        first=palm+across*delta
        end=first+length*forward+delta*.425*across+normal*((14,9,3,-4)[j] if s<0 else (25,20,15,11)[j])
        knuckle=first.lerp(end,.55)-normal*6+forward*3
        finger=chain('Finger'+label+str(j),[first,knuckle],hand)
        tube(skin,[first-9*forward,first,knuckle,end,end+forward*4],
             lambda t:(lerp([7.4,6.6,5.8,4.7,.36],t),lerp([8,6.7,5.8,4.5,.39],t)),lambda a,t:blend(peach,"e79692",.37*t),lambda t:weight(finger,ramp(.05,.66,t)),9,12,across)
    thumb=wrist+forward*20-across*14
    tube(skin,[thumb,thumb+forward*23-across*13+normal*8,thumb+forward*45-across*22+normal*21,
               thumb+forward*59-across*22+normal*30],lambda t:(lerp([16,11,8,.4],t),lerp([14,10,8,.4],t)),
         peach,hand,9,11,across)
    # Brooch and shoulder chains
    blossom((s*163,1145,68),26,arm,1.25)
    for j in (0,1):
        thread([(s*178,1155,53),(s*209,1129-j*16,29),(s*212,1124-j*12,-6),(s*185,1152,-41)],1.65,gold,arm)

# Create compact indexed batches rather than a draw call for each individual hairpin.
rig=bpy.data.armatures.new('Xueji')
ob=bpy.data.objects.new('Xueji',rig)
scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active=ob
ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for key,(p,parent) in bones.items():
    bone=rig.edit_bones.new(key)
    bone.head=xyz(p)
    bone.tail=xyz((p[0],p[1]+52,p[2]))
    if parent:
        bone.parent=rig.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
ob.show_in_front=True
rig.display_type='STICK'
textures={}
for mat,b in parts.items():
    mesh=bpy.data.meshes.new(mat)
    mesh.from_pydata(b.pos,[],b.faces,shade_flat=False)
    mesh.update()
    uv=mesh.uv_layers.new(name="UV")
    uv.data.foreach_set("uv",[a for loop in mesh.loops for a in b.uv[loop.vertex_index]])
    attr=mesh.color_attributes.new(name="COLOR_0",type="BYTE_COLOR",domain="POINT")
    attr.data.foreach_set("color",b.rgba)
    item=bpy.data.objects.new(mat,mesh)
    scene.collection.objects.link(item)
    item.parent=ob
    if mat=="Lids":
        item.shape_key_add(name="Basis",from_mix=False)
        blink=item.shape_key_add(name="Blink",from_mix=False)
        for vert,p in zip(blink.data,closed):
            vert.co=p
    groups={key:item.vertex_groups.new(name=key) for key in bones}
    for i,w in enumerate(b.weights):
        for key,amount in w.items():
            if amount>1.e-6:
                groups[key].add([i],amount,'REPLACE')
    item.modifiers.new('Rig','ARMATURE').object=ob
    m=bpy.data.materials.new(mat)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=.28 if mat in (metal,ink) else .64
    bsdf.inputs['Metallic'].default_value=.21 if mat==metal else 0
    col=nodes.new('ShaderNodeVertexColor')
    col.layer_name=attr.name
    col.location=(-720,180)
    base=col.outputs['Color']
    if mat in (iris,silk,veil):
        name='face.jpg' if mat==iris else 'brocade.jpg'
        if name not in textures:
            image=bpy.data.images.load(str(HERE/name))
            image.pack()
            textures[name]=image
        tex=nodes.new('ShaderNodeTexImage')
        tex.location=(-740,-100)
        tex.image=textures[name]
        mix=nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.location=(-370,150)
        mix.inputs[0].default_value=1
        links.new(tex.outputs[0],mix.inputs[1])
        links.new(base,mix.inputs[2])
        base=mix.outputs[0]
    links.new(base,bsdf.inputs['Base Color'])
    if mat==veil:
        bsdf.inputs['Alpha'].default_value=.68
    mesh.materials.append(m)
    print(mat,len(b.pos),2*len(b.faces))
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Xueji.blend'),compress=True)
target=OUT/'Xueji.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_animations=False,
                          export_skins=True,export_vertex_color="ACTIVE",export_yup=True)
# One self-contained asset for file://, Pages, and WebView2. No CDN, no loader fetch().
encoded=base64.b64encode(gzip.compress(target.read_bytes(),compresslevel=7,mtime=0)).decode()
(HERE.parent/'assets/xueji.js').write_text('document.currentScript.model="'+encoded+'";\n')
print('Joints',len(bones),'GLB',target.stat().st_size,'Packed',len(encoded))
