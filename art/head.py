"""Sculpt and rig a new face from bladesero's Base Female Head (CC BY 4.0).
Attribution, source and modifications are in assets/xueji-CREDITS.txt.
Coordinates here are in the base mesh's rest space. The same deformation is
applied to the lids, eyeballs, cheeks and eyelashes before any skinning.
"""
from math import cos, sin, exp, sqrt, pi, tau, hypot
from pathlib import Path
import numpy as np


def smooth(a,b,x):
    t=min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)


def fall(x):
    return exp(-x*x)


def sculpt(p):
    x,y,z = p
    X=abs(x)
    front=smooth(.15,.57,z)
    # Reduce the projection of the midface and the depth of the orbital rim.
    nose=fall(X/.156)*fall((y-16.21)/.223)
    lips=fall(X/.227)*fall((y-15.9)/.16)
    eye=fall(((y-16.5)/.213)**2)*fall(((X-.323)/.279)**2)*smooth(.31,.52,z)
    cheek=fall((X-.37)/.26)*fall((y-16.23)/.25)
    chin=fall((y-15.62)/.34)
    X1=X+eye*(X-.323)*.25*smooth(.05,.15,X)
    dx=(1-.16*chin-.038*cheek)*X1
    dy=y+eye*(.113*(X-.318)+.067*(y-16.5))
    dy+=front*(.023*fall((X-.193)/.081)*fall((y-15.872)/.08)-.014*nose)
    dz=z-front*(.105*nose+.067*lips+.017*fall((y-16.57)/.18)-.032*cheek)
    dz+=eye*.036
    dy+=front*(.01*fall((y-15.52)/.215)-.009*fall((y-16.51)/.22))
    dz-=front*.022*fall((y-15.58)/.19)
    dx*=1-front*.067*fall((y-16.13)/.115)*fall((X-.071)/.111)
    return (dx*(95 if x>=0 else -95),1261+(dy-15.49)*91,3+dz*93)


# Rest-space samples of the inner edge loops. Both sides converge on a curve
# that sits over the front of each cornea. Outer corners do not slide.
border=[(.19,.468,.49,.70),(.20,.461,.514,.715),(.22,.456,.537,.725),
        (.25,.452,.555,.729),(.28,.448,.563,.729),(.32,.446,.566,.725),
        (.36,.448,.561,.715),(.39,.454,.552,.703),(.41,.462,.541,.689),
        (.43,.477,.525,.67),(.444,.49,.496,.65)]


def line(x,i):
    for a,b in zip(border,border[1:]):
        if x<=b[0]:
            return a[i]+(b[i]-a[i])*min(1,max(0,(x-a[0])/(b[0]-a[0])))
    return border[-1][i]


def shut(p):
    x,y,z=p
    X=abs(x)
    if not (.151<X<.46 and 16.31<y<16.71 and z>.39):
        return p
    low,high=line(X,1)+16,line(X,2)+16
    t=y-(low+high)*.5
    edge=high if t>=0 else low
    target=low+.22*(high-low)
    effect=smooth(.153,.178,X)*smooth(.468,.438,X)*smooth(.40,.605,z)
    f=effect*smooth(.14 if t>=0 else .094,.008,abs(y-edge))
    return (x,y+f*(target-edge+(-.008 if t>=0 else .012)),
            z+f*(.019 if t>=0 else .031)*fall((X-.311)/.135))


def colorize_neck(c,y,blend):
    return blend(c,'b77577',.38*fall((y-15.49)/.15))


def complexion(x,y,z,blend):
    # Vertex pigments supply depth at the eye socket, nostrils and beneath the jaw.
    X=abs(x)
    c=blend('facfc1','ffe1d9',smooth(15.46,15.79,y))
    c=colorize_neck(c,y,blend)
    if z<.18:
        return blend(c,'e19e9e',smooth(.68,.83,X))
    c=blend(c,'b17686',.48*smooth(16.779,17.158,y)*smooth(.21,.45,z))
    c=blend(c,'be6c70',.44*smooth(.24,.52,z)*smooth(.32,.684,X)*fall((y-15.96)/.76))
    c=blend(c,'e77a76',.21*fall((y-16.155)/.082)*fall(X/.134))
    c=blend(c,'fff2e5',.58*fall(X/.04)*fall((y-16.195)/.146))
    c=blend(c,'f69098',.40*fall((X-.421)/.222)*fall((y-16.269)/.159))
    c=blend(c,'ce8384',.46*fall((X-.335)/.209)*fall((y-16.523)/.123))
    c=blend(c,'ac4c5c',.58*fall((X-.416)/.082)*fall((y-16.504)/.054))
    c=blend(c,'83424d',.64*fall((X-.079)/.034)*fall((y-16.086)/.023))
    if .18<X<.45:
        edge=line(X,2)+16
        c=blend(c,'6d384c',.86*fall((y-edge)/.041))
        lower=y-line(X,1)-16
        c=blend(c,'aa525e',.77*fall(lower/.012))
        c=blend(c,'ffe7da',.21*fall((lower+.022)/.014))
        c=blend(c,'ce8183',.18*fall((lower+.05)/.021))
        c=blend(c,'8e3b53',.46*fall((y-edge-.041)/.012))
    return c


def makeup(bpy):
    # A continuous UV chart of the front of the head, in head-space units.
    # Paint only the skin. The eyes, lid edge, lashes and jewelry are geometry.
    n=1024
    y,x=np.mgrid[:n,:n].astype(np.float32)
    x=x*(1.8/(n-1))-.9
    y=y*(1.8/(n-1))+15.36
    X=np.abs(x)
    rgba=np.ones((n,n,4),dtype=np.float32)
    def feather(a,b,k):
        t=np.clip((k-a)/(b-a),0,1)
        return t*t*(3-2*t)
    def paint(rgb,alpha):
        a=alpha[:,:,None]
        rgba[:,:,:3]+=a*(np.array(rgb,dtype=np.float32)/255-rgba[:,:,:3])
    def gauss(t):
        return np.exp(-t*t)

    # Fine, low willow arches; tapered ends follow the curvature of the temples.
    t=np.clip((X-.123)/.48,0,1)
    dy=y-(16.706+.029*np.sin(t*3.51)+.012*t)
    thick=.003+.015*np.sin(np.pi*t**.68)
    ends=feather(.115,.193,X)*feather(.624,.489,X)
    paint((109,61,72),.37*ends*gauss(dy/.033))
    grain=.84+.058*np.sin(543*(dy-.57*X))+.055*np.sin(611*(dy+.41*X))
    paint((45,36,53),grain*ends*feather(1.39,.28,np.abs(dy)/thick))

    # Vermilion wash, cupid's bow, lower lip reflection and the lip crease.
    t=X/.212
    dy=y-15.884-.004*t**2+.006*gauss((X-.071)/.045)
    height=np.where(dy>0,.048+.016*gauss((X-.053)/.036),.068)
    falloff=feather(1.19,.65,(dy/height)**2+t**1.81)
    paint((241,105,122),.45*gauss(dy/.084)*gauss((X/.173)**2))
    paint((203,54,84),falloff*(.81-.23*feather(-.01,-.049,dy)))
    paint((122,32,51),.57*gauss(dy/.014)*feather(.22,.055,X))
    paint((255,204,206),.75*gauss((dy+.042)/.009)*gauss((X/.084)**2))

    paint((255,236,232),.7*gauss((dy+.038)/.004)*gauss((X-.021)/.01))
    # Petal-shaped huadian.
    h=y-16.842
    petals=feather(1.,.65,((X-.69*h-.015)/.013)**2+((h-.011)/.042)**2)
    core=feather(.99,.56,(X/.017)**2+((h-.051)/.047)**2)
    paint((162,45,62),np.maximum(core,petals)*.94)
    paint((232,141,62),feather(1.,.53,(X/.009)**2+((h+.037)/.011)**2))
    # The UV seam is in the plain white margin, away from all painted details.
    image=bpy.data.images.new("Petals.png",width=n,height=n,alpha=False)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def make_head(parts,grid,xyz,blend,weight):
    data=np.load(Path(__file__).with_name('head.npz'))
    face=parts['Porcelain']
    closed={'Porcelain':[], 'Lids':[]}
    # Remove the bust and blend the remaining neck into the dress collar.
    remap={}
    weld={}
    for i,(x,y,z) in enumerate(data['points'].astype(float)):
        if y<14.99:
            continue
        p=(x,y,z)
        key=tuple(round(k,5) for k in p)
        if key in weld:
            remap[i]=weld[key]
            continue
        weld[key]=remap[i]=len(face.pos)
        def fit(point):
            a,b,c=sculpt(point)
            f=smooth(16.09,15.36,y)*smooth(.48,.23,z)
            # Close the neck around its own centre, well below the jawline.
            b-=max(15.32-y,0)*317
            r=36+26*smooth(1249,1179,b)
            d=max(.1,hypot(x,z+.32))
            return (a*(1-f)+f*r*x/d,b,c*(1-f)+f*(8+.89*r*(z+.32)/d))
        face.pos.append(xyz(fit(p)))
        closed['Porcelain'].append(xyz(fit(shut(p))))
        if y<=15.36:
            face.weights.append(weight(['Spine','Throat'],smooth(15.15,15.32,y)))
        else:
            face.weights.append(weight(['Throat','Head'],smooth(15.48,15.90,y+.26*z)))
        face.rgba.extend((*complexion(x,y,z,blend),1.))
        # Coordinates for small cosmetic decals only. No eyes are painted onto the face.
        margin=smooth(.11,.48,z)
        u=.5+x/1.8*margin+(.495 if x>=0 else -.495)*(1-margin)
        face.uv.append((u,min(.99,max(.01,(y-15.36)/1.8)) if z>0 else .007))
    face.faces.extend(tuple(remap[j] for j in f) for f in data['faces'] if all(j in remap for j in f))

    # The small opening between the lips needs a dark inner mouth.
    def mouth(u,v):
        x=(u-.5)*.416
        return sculpt((x,15.845+v*.076,.829-2.8*x*x)),'651830','Head',(.01,.01)
    grid('Lids',16,1,mouth)
    closed['Lids'].extend(parts['Lids'].pos)

    for side in (-1,1):
        # A closed eyeball with a flatter front and a shallow clear corneal bulge.
        def globe(u,v):
            a=(u-.5)*tau
            lat=(v-.5)*(pi-.001)
            dx=.174*sin(a)*cos(lat)
            dy=.17*sin(lat)
            dx0=dx+.012
            r=sqrt(dx0*dx0+dy*dy)
            z=.537+.169*cos(a)*cos(lat)-.174*dx+.009*fall(r/.076)
            point=(side*(.319+dx),16.505+dy,z)
            pigment=blend('42678b','221827',smooth(.044,.074,r))
            pigment=blend(pigment,'160f20',smooth(.044,.027,r))
            pigment=blend(pigment,'f5e3df',smooth(.068,.076,r))
            return sculpt(point),pigment,'Head',(.5+side*dx0/.15,.5+(dy+.003)/.15)
        grid('Eyes',32,23,globe,side<0)
        # Tapered eyeliner and a few curved lashes following the upper edge.
        def strip(u,v):
            x=.19+u*.283
            k=sin(u*pi)
            outer=smooth(.414,.506,x)
            y=16+line(x,2)+.018*outer+.027*k*(v-.27)
            z=line(x,3)+.022+.009*k+.017*outer
            end=shut((x,16+line(x,2),z))
            y+=.043*smooth(.402,.448,x)
            closed['Lids'].append(xyz(sculpt((side*x,y+end[1]-16-line(x,2),end[2]))))
            return sculpt((side*x,y,z)),'2a1829','Head'
        grid('Lids',48,2,strip,side<0)
        for j in range(16):
            x=.236+j*.0133
            h=16+line(x,2)
            z=line(x,3)+.015
            def lash(u,v):
                n=.022*sin((j+1)*.21)
                px=x+.014*v+.018*v*v
                y=h+.003+.009*v*v+n*v
                pz=z+.039*v
                w=(u-.5)*.011*(1-v*v)
                dest=shut((x,h,z))
                closed['Lids'].append(xyz(sculpt((side*(px+w),dest[1]-.025*v,dest[2]+.045*v))))
                return sculpt((side*(px+w),y,pz)),'412237','Head'
            grid('Lids',1,4,lash,side<0)
    return closed
