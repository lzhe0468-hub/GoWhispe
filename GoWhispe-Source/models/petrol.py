"""G (GW-01), the pure petrol formula car. Run through build_formula.py -- GW-01.

Kept apart from H on purpose: blunt raised nose on two struts, upright short sidepods,
an exposed V10 with its header pipes, a tall airbox without a shark fin, straight wings.
Side silhouette and the thick body-coloured Halo follow 本地资料/Previews/G/概念稿/GW-01-concept-*.jpg.
"""
import sys
from math import radians
sys.path.insert(0,str(out))
from wordmark import letter_plates
burnt=mat('Burnt titanium','b98a5e',.86,.27)
block=mat('Cast engine','3a3d42',.6,.48)
letter=mat('Race letter','f3efe7',.1,.35)
accent=mat('Race accent','15171b',.2,.35)  # recoloured per livery in Finish.js
bpy.data.materials['Solar flare'].node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.5

def spline(rows,k=6):
    rows=[list(r) for r in rows];pts=[rows[0]]+rows+[rows[-1]];res=[]
    for j in range(1,len(pts)-2):
        for i in range(k):
            u=i/k
            res.append([.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3) for a,b,c,d in zip(*pts[j-1:j+3])])
    return res+[rows[-1]]
def hull(name,m,rows,ex=.62,tones=()):
    # tones: (material, first, last) bands of the 40 panels around the section. 0 is the side, 10 the crown.
    o=loft(name,m,spline(rows),40,ex)
    for k,(tone,a,b) in enumerate(tones):
        o.data.materials.append(tone)
        for f in o.data.polygons:
            if len(f.vertices)==4 and a<=f.index%40<=b:f.material_index=k+1
    return o
def sweep(name,m,controls,flatten=1,k=8,n=16):
    s=[Vector(p) for p in spline(controls,k)]
    vs=[];fs=[];axis=Vector((1,0,0))
    for i,p in enumerate(s):
        t=(s[min(i+1,len(s)-1)]-s[max(0,i-1)]).to_3d().normalized()
        axis=(axis-t*axis.dot(t)).normalized();other=t.cross(axis)
        for j in range(n):
            a=2*pi*j/n
            vs.append(tuple(p.to_3d()+p[3]*(axis*cos(a)*flatten+other*sin(a))))
            v=i*n+j;w=i*n+(j+1)%n
            if i:fs.append((v,w,w-n,v-n))
    fs.extend([tuple(range(n)),tuple(range(len(vs)-n,len(vs)))])
    return mesh(name,m,vs,fs)
def select(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def carve(o,cutters):
    """Real openings: subtract the cutters and give the cut faces their material."""
    for c in cutters:
        b=o.modifiers.new('Opening','BOOLEAN');b.object=c;b.operation='DIFFERENCE';b.solver='EXACT';b.material_mode='TRANSFER'
    select(o);bpy.ops.object.convert(target='MESH')
    for c in cutters:bpy.data.objects.remove(c)
    o.data.set_sharp_from_angle(angle=radians(38))
    return o
def plate(name,m,x,pts,t=.12,toe=0):
    """Side-view outline (z, y) with a small edge radius. toe moves the rear edge outboard."""
    front=max(z for z,_ in pts);d=math.copysign(1,x);n=len(pts)
    vs=[(x+s*t/2+d*toe*(front-z),y,z) for s in (-1,1) for z,y in pts]
    fs=[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    o=mesh(name,m,vs,fs,False)
    b=o.modifiers.new('Edge radius','BEVEL');b.width=t*.3;b.segments=2;b.limit_method='ANGLE'
    return o
def element(name,m,y,z,span,chord,aoa,root=0,camber=.09,thick=.1,lift=0):
    """Inverted cambered aerofoil. Positive aoa raises the trailing edge. root leaves a centre gap."""
    N=11
    up=[(1-cos(pi*i/N))/2 for i in range(N+1)]
    def half(s):return 5*thick*(.2969*s**.5-.126*s-.3516*s*s+.2843*s**3-.1036*s**4)
    sec=[(s,-4*camber*s*(1-s)+half(s)) for s in up]+[(s,-4*camber*s*(1-s)-half(s)) for s in up[-2:0:-1]]
    ca,sa=cos(radians(aoa)),sin(radians(aoa))
    for d in ([-1,1] if root else [1]):
        stations=[root+(span/2-root)*i/8 for i in range(9)] if root else [span*(i/12-.5) for i in range(13)]
        vs=[];fs=[];n=len(sec)
        for j,x in enumerate(stations):
            e=lift*max(0,1-abs(x)/2.6)**2
            for i,(s,h) in enumerate(sec):
                a,b=(s-.5)*chord,h*chord
                vs.append((d*x,y+e+a*sa+b*ca,z-a*ca+b*sa))
                k=j*n+i;l=j*n+(i+1)%n
                if j:fs.append((k,l,l-n,k-n))
        fs.extend([tuple(range(n)),tuple(range(len(vs)-n,len(vs)))])
        mesh(name,m,vs,fs).data.set_sharp_from_angle(angle=radians(50))
def letter_g(x,y,z,h,d):
    for cut,vs,fs in letter_plates('G',x,y,z,h,d):mesh('Letter G',accent if cut else letter,vs,fs,False)
def side(pts,d):return [(p[0]*d,*p[1:]) for p in pts]

# --- Tub and nose
loft('Stepped floor',black,spline([(-8.6,3.0,.5,.72),(-6,3.5,.31,.55),(-3,4.05,.29,.5),(1,4.1,.29,.5),(2.9,3.6,.31,.52),(4.4,1.3,.4,.62)],4),24,.3)
hull('Survival cell',paint,[
    (-3.35,.98,.62,2.6),(-2.3,1.38,.5,3.08),(-1,1.6,.48,3.28),(.7,1.62,.5,3.28),(2.3,1.44,.6,3.16),(4,1.16,.86,2.98),
    (6,.93,1.12,2.68),(8,.76,1.16,2.2),(9.5,.64,1.04,1.74),(10.45,.54,.94,1.42),(10.8,.42,.98,1.3),(10.9,.2,1.07,1.2)],.62,[(white,8,11),(black,24,35)])
for d in [-1,1]:
    plate('Nose strut',black,d*.44,[(10.4,.55),(9.5,.55),(9.2,1.3),(10.2,1.22)],.1)
# Closed deck. A soft collar seals the helmet, so only its upper half shows.
collar=[(.86*sin(pi*i/16),3.27-.035*abs(sin(pi*i/16)),-.44+.98*cos(pi*i/16),.085) for i in range(17)]
sweep('Helmet collar',black,collar+[(-x,y,z,r) for x,y,z,r in reversed(collar[:-1])],1,3,10)
oval('Deck seal',black,(0,3.25,-.44),(.84,.13,.96))

# --- Airbox and engine cover: tall intake, falls away to leave the V10 in view
cover=hull('Engine cover',paint,[
    (-1.2,.56,3.3,4.72),(-1.32,.66,3.1,4.84),(-1.9,.8,2.7,4.86),(-2.9,.9,2.45,4.58),(-4.1,.74,2.42,3.98),
    (-5.4,.52,2.36,3.27),(-6.7,.33,2.22,2.7),(-7.7,.2,2.12,2.36),(-7.95,.08,2.16,2.27)],.74,[(white,8,11)])
carve(cover,[loft('Airbox throat',dark,[(-2.1,.36,3.92,4.6),(-1.7,.42,3.86,4.66),(-1.1,.49,3.78,4.72)],32,.8)])
box('Roll hoop camera',black,(0,5.02,-1.75),(.62,.17,.3),.06)
box('Camera post',black,(0,4.9,-1.78),(.12,.2,.22),.03)

# --- Exposed V10
box('Engine block',block,(0,1.42,-4.65),(1.2,1.5,3.1),.12)
box('Gearbox',silver,(0,1.5,-7.15),(1.04,1.3,2.2),.24)
for d in [-1,1]:
    head=box('Cylinder head',block,(d*.72,2.05,-4.6),(.62,.6,2.96),.1);head.rotation_euler.y=d*.5
    cam=box('Cam cover',silver,(d*.88,2.32,-4.6),(.5,.18,2.8),.07);cam.rotation_euler.y=d*.5
    for i in range(5):
        z=-3.5-.55*i
        sweep('Header pipe',burnt,side([(.92,1.92,z,.125),(1.28,1.86,z-.04,.125),(1.5,1.55,z-.22,.12),(1.5+.02*i,1.22+.07*(i%3),z-.62,.115),(1.46,1.24,-6.35,.11)],d),1,7,12)
    sweep('Tailpipe',burnt,side([(1.46,1.24,-6.15,.2),(1.44,1.27,-6.6,.27),(1.34,1.5,-7.3,.29),(1.16,1.88,-8.15,.3),(1.08,2.08,-9.02,.33)],d),1,8,24)
    rod(dark,(d*1.08,2.08,-9.0),(d*1.08,2.09,-9.045),.3,'Exhaust bore')
    # Mirrors, suspension
    sweep('Mirror stalk',black,side([(1.42,2.98,1.75,.05),(1.9,3.22,1.74,.045),(2.38,3.34,1.7,.045)],d),1,6,10)
    box('Mirror',paint,(d*2.56,3.42,1.66),(.74,.3,.34),.12)
    box('Mirror glass',glass,(d*2.56,3.42,1.485),(.6,.2,.02),0)
    for axle,inner,low,high in [(6.36,.62,1.38,2.2),(-6.86,.42,1.16,1.98)]:
        for h,o in [(low,.72),(high,2.26)]:
            for dz in [-1.25,1.2]:
                rod(black,(d*inner,h,axle+dz),(d*4.72,o,axle+dz*.1),.075,'Wishbone')
        rod(black,(d*(inner+.1),high+.1,axle+.3),(d*4.68,.86,axle+.05),.06,'Pushrod')
        rod(black,(d*4.4,1.5,axle),(d*4.8,1.5,axle),.56,'Brake drum')

# --- Halo: one solid body-coloured band growing out of the headrest and the nose crest
ring=[(1.12,2.86,-2.15,.3),(1.2,3.28,-1.75,.24),(1.27,3.72,-1.1,.185),(1.31,3.98,-.3,.155),(1.27,4.07,.6,.145),(1.08,4.06,1.4,.14),(.62,3.98,2.03,.145)]
sweep('Halo band',paint,ring+[(0,3.93,2.27,.16)]+[(-x,y,z,r) for x,y,z,r in reversed(ring)],1,10,20)
sweep('Halo strut',paint,[(0,2.84,3.9,.2),(0,3.12,3.38,.18),(0,3.5,2.82,.145),(0,3.84,2.38,.145),(0,3.93,2.25,.14)],.62,10,20)

parent=group('Helmet',(0,3.3,-.42))
oval('Shell',white,(0,3.42,-.44),(.6,.66,.74))
oval('Chin bar',white,(0,3.2,-.2),(.52,.36,.62))
oval('Visor seal',black,(0,3.45,-.36),(.607,.28,.735))
oval('Visor',glass,(0,3.46,-.33),(.6,.235,.735))
oval('Helmet stripe',paint,(0,3.44,-.45),(.2,.665,.75))
for d in [-1,1]:rod(black,(d*.56,3.47,-.42),(d*.622,3.47,-.42),.1,'Visor pivot')
parent=body

# --- Sidepods: short, upright, square mouths. Variants 0 slim, 1 standard, 2 outwash
for v,(w,x,top) in enumerate([(.92,2.18,2.62),(1.2,2.5,2.92),(1.34,2.66,3.02)]):
    parent=group('Pod'+str(v))
    for d in [-1,1]:
        pod=hull('Sidepod',paint,[(z,w*a,lo,.5+(top-.5)*hi,d*(1.2+(x-1.2)*c)) for z,a,lo,hi,c in [
            (-4.15,.24,.62,.36,.28),(-3.6,.48,.55,.6,.5),(-2.5,.8,.48,.86,.8),(-1,.97,.46,.985,.97),(.6,1,.5,1,1),(1.75,.97,.6,.985,1),(2.2,.92,.68,.96,1),(2.28,.87,.74,.93,1)]],.42,[(black,22,37)])
        cuts=[loft('Duct',dark,[(1.1,w*.62,1.1,top-.42,d*x),(2.6,w*.75,.92,top-.27,d*x)],32,.38)]
        for i in range(4):
            g=box('Gill',dark,(d*(x+w*.92),top*.62,-.35-.42*i),(w*.55,top*.3,.13),0);g.rotation_euler.x=.42
            cuts.append(g)
        bpy.context.view_layer.update()
        carve(pod,cuts)
        box('Radiator',block,(d*x,(top+.6)/2,1.25),(w*1.22,top-1.45,.06),0)
        if v:
            tall=1.55 if v==1 else 2.25
            plate('Bargeboard',black,d*(2.35 if v==1 else 2.75),[(4.6,.5),(2.55,.42),(2.6,tall*.82),(3.1,tall),(4.35,tall*.9)],.09,.36 if v==1 else .52)
        if v==2:
            plate('Flank turning vane',black,d*4.02,[(2.3,.5),(-1.6,.5),(-1.3,1.05),(1.2,1.75),(2.05,1.8)],.09)

# --- Front wings: straight blades and square endplates. 0 single, 1 twin, 2 cascade
def front(node,span,flaps,height,vanes):
    global parent
    parent=group(node)
    element('Mainplane',black,.52,10.0,span,1.5,3,0,.07,.11,.1)
    for i,(m,y,z,chord,a) in enumerate(flaps):element('Flap',m,y,z,span,chord,a,.95,.08,.09)
    wing=parent
    for d in [-1,1]:
        x=d*span/2
        # Each endplate has its own upright axis, so the game can turn it outward.
        parent=group(node+('L' if d>0 else 'R'),(x,.7,9.6));parent.parent=wing
        plate('Endplate',paint,x,[(10.85,.34),(8.15,.34),(8.15,height),(9.1,height),(10.5,height*.66),(10.85,.7)],.12,.05)
        plate('Footplate',black,x+d*.1,[(10.7,.3),(8.1,.3),(8.1,.4),(10.7,.4)],.42,.05)
        parent=wing
        plate('Flap root',black,d*.95,[(9.9,.5),(8.7,.62),(8.55,height*.72),(9.0,height*.72)],.06)
        for q in vanes:plate('Under-wing fence',black,d*q,[(10.5,.24),(8.7,.24),(8.7,.52),(10.4,.48)],.06,.1)
front('Nose0',10.2,[(paint,.74,9.05,.72,16)],.98,[])
front('NoseWing',11.7,[(paint,.76,9.1,.86,17),(white,1.08,8.55,.62,31)],1.42,[3.4])
front('Nose2',12.1,[(paint,.76,9.16,.84,17),(white,1.06,8.62,.6,30),(paint,1.4,8.3,.46,42)],1.86,[2.9,4.2])
for d in [-1,1]:
    for y,z,c in [(1.3,9.95,.62),(1.62,9.55,.5)]:
        vs=[];cs=[(.5,0),(.1,-.07),(-.5,.12),(-.46,.17),(.1,.02)]
        for xx in (d*4.5,d*6.02):vs+=[(xx,y+b*c,z+a*c) for a,b in cs]
        mesh('Cascade blade',black,vs,[(0,1,2,3,4),(5,6,7,8,9)]+[(i,(i+1)%5,5+(i+1)%5,5+i) for i in range(5)],False)
    plate('Cascade fence',paint,d*4.5,[(10.35,1.2),(9.3,1.2),(9.3,1.78),(9.7,1.78)],.07)

# --- Rear wings rotate about (0, 4.24, -9.28)
def rear(node,span,planes,low,high):
    global parent
    parent=group(node,(0,4.24,-9.28))
    for m,y,z,chord,a in planes:element('Rear plane',m,y,z,span,chord,a,0,.1,.12)
    for d in [-1,1]:
        plate('Rear endplate',paint,d*span/2,[(-8.0,low+.12),(-8.12,low),(-9.7,low),(-10.6,low+.5),(-10.6,high),(-8.75,high),(-8.0,high-.3)],.13)
        letter_g(d*(span/2+.065),(low+high)/2-.02,-9.36,min(1.5,(high-low)*.72),d)
rear('RearWing',7.9,[(black,4.05,-8.95,1.62,4),(paint,4.6,-9.98,.86,30)],3.1,5.0)
rear('Tail0',7.4,[(black,4.2,-9.2,1.35,3)],3.72,4.62)
rear('Tail2',8.3,[(black,3.95,-8.92,1.7,5),(paint,4.52,-9.86,.95,28),(white,5.05,-10.28,.62,44)],2.85,5.42)
parent=body
for d in [-1,1]:
    plate('Wing pylon',black,d*.42,[(-7.3,1.9),(-8.0,1.9),(-9.24,3.8),(-8.49,3.8)],.12)
element('Beam wing',black,2.72,-8.75,5.2,.95,10)

# --- Diffusers, crash structure, single rain light
parent=group('Floor1')
for d in [-1,1]:
    for x in [.72,1.62,2.5,3.2]:
        plate('Diffuser vane',black,d*x,[(-7.3,.42),(-9.35,.5),(-9.35,1.16),(-8.2,.86),(-7.3,.62)],.08)
loft('Diffuser roof',black,[(-9.3,3.2,1.12,1.22),(-8.2,3.12,.8,.92),(-7.2,3.0,.55,.7)],24,.18)
parent=group('Floor2')
loft('Ramped diffuser',black,[(-10.35,3.78,1.28,1.44),(-9.12,3.47,.83,1.0),(-7.3,3.25,.44,.62)],24,.18)
for d in [-1,1]:
    for x in [.7,1.35,2.01,2.71,3.4]:
        plate('Tunnel fence',black,d*x*1.04,[(-7.4,.32),(-10.35,.32),(-10.35,1.38),(-9,.92),(-7.4,.6)],.08)
parent=body
box('Crash structure',black,(0,1.5,-8.75),(.86,.8,1.5),.2)
box('Rain light surround',black,(0,1.5,-9.52),(.5,.66,.12),.04)
for i in range(3):box('Rain light',red,(0,1.32+i*.18,-9.59),(.34,.11,.05),.02)

# --- Wheels keep their radii and hubs: physics and the wheel options use them
for d in [-1,1]:
    for steer in [True,False]:
        r,w,z=(1.68,1.69,6.36) if steer else (1.83,2.21,-6.86)
        x=d*5.29
        parent=group(('Front' if steer else 'Rear')+('L' if d>0 else 'R'),(x,r,z))
        def spin(name,m,profile):
            verts=[];faces=[]
            for j,(a,b) in enumerate(profile):
                for k in range(48):
                    t=k*pi/24
                    verts.append((x+d*a,r+b*cos(t),z+b*sin(t)))
                    v=j*48+k;u=j*48+(k+1)%48
                    faces.append((v,u,(u+48)%(48*len(profile)),(v+48)%(48*len(profile))))
            mesh(name,m,verts,faces)
        h=w*.5
        spin('Slick',rubber,[(h,.6*r),(h,.84*r),(.977*h,.945*r),(.84*h,.991*r),(.69*h,r),(-.69*h,r),(-.84*h,.991*r),(-.977*h,.945*r),(-h,.84*r),(-h,.6*r)])
        spin('Tire stripe',gold,[(h,.838*r),(h+.014,.838*r),(h+.014,.875*r),(h,.875*r)])
        spin('Bead',silver,[(h+.01,.62*r),(h+.01,.56*r),(-h,.56*r),(-h,.62*r)])
        spin('Disc',black,[(h-.18,.61*r),(h-.18,.11*r),(-h,.11*r),(-h,.61*r)])
        x0=x+d*h
        for k in range(10):
            a=k*pi/5
            rod(silver,(x0,.26*cos(a)+r,z+.26*sin(a)),(x0-d*.05,.57*r*cos(a+.21)+r,z+.57*r*sin(a+.21)),.068,'Spoke')
        rod(black,(x0-d*.21,r,z),(x0+d*.08,r,z),.34)
        rod(paint,(x0+d*.08,r,z),(x0+d*.135,r,z),.216)
