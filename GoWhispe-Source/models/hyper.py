"""GW-04, the S car, second body: a mid-engined concept coupe drawn after a shark. Run via build_formula.py -- GW-04. +Z in game is forward.

One body function draws the skin: taut, nearly flat panels between three crisp lines (bonnet, shoulder, flank).
A separate cabin function draws one black glass arc from bonnet to tail. Openings are real holes cut in the end panels.
The nose is retro-future: a black display across the full width with square pixel lamps, fine ribs below it, one round
camera eye and one orange key, after Japanese electronics and science fiction of the 1980s and 90s. Shark cues: gill slits
and a pair of small triangular fins on the edges of the rear window, cut on a slant like the mark on the doors. Colour-shift black all over; the game adds the
shift (src/scene/ChameleonPaint.js). The lower flank is the same paint in satin. Earlier bodies: 本地资料/Archive/S-v1 to S-v4."""
import numpy as np
from mathutils.geometry import delaunay_2d_cdt
paint=mat('Shark back','07080c',.88,.2)
belly=mat('Shark belly','07080c',.88,.36)
carbon=mat('Satin carbon','14171a',.4,.34)
blade=mat('Dark titanium','2a2f34',.72,.3)
alloy=mat('Wheel grey','7d848b',.72,.3)
glass=mat('Black glass','06090b',.3,.07)
trim=mat('Brushed steel','aeb5b9',.85,.24)
bone=mat('Letter steel','8f9bb0',.85,.25)
lamp=mat('White lightguide','f4faff',.05,.2,3.2)
red=mat('Red lightguide','f0060a',.05,.22,1.25)
disc=mat('Carbon rotor','33373a',.3,.5)
ember=mat('Unlit pixel','1e0508',.1,.35)
amber=mat('Orange key','ff5a12',.05,.35,.9)
caliper=mat('Caliper red','b3121a',.2,.32)

def line(name,m,pts,r,loop=False,res=2):
    cu=bpy.data.curves.new(name,'CURVE')
    cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=res;cu.use_fill_caps=True
    for path in (pts if isinstance(pts[0][0],(tuple,list)) else [pts]):
        sp=cu.splines.new('POLY');sp.points.add(len(path)-1);sp.use_cyclic_u=loop
        for p,v in zip(sp.points,path):p.co=(*xyz(v),1)
    o=bpy.data.objects.new(name,cu);scene.collection.objects.link(o)
    o.parent=parent;o.location-=parent.location;cu.materials.append(m)
    return o
def spline(pts,n=6):
    data=[Vector(p) for p in pts];pp=[data[0]]+data+[data[-1]];s=[]
    for a,b,c,d in zip(pp,pp[1:],pp[2:],pp[3:]):
        for i in range(n):
            t=i/n
            s.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)))
    return s+[tuple(data[-1])]
def straight(pts,step=.2):
    """Points along straight runs."""
    s=[]
    for a,b in zip(pts,pts[1:]):
        n=max(1,math.ceil(math.dist(a,b)/step));s+=[tuple(p+(q-p)*i/n for p,q in zip(a,b)) for i in range(n)]
    return s+[tuple(pts[-1])]
def grid(name,m,rows,closed=False,cap=False,reverse=False):
    N=len(rows[0]);vs=sum(rows,[]);fs=[]
    for j in range(1,len(rows)):
        for i in range(N if closed else N-1):
            k=j*N+i;l=j*N+(i+1)%N
            fs.append((k-N,l-N,l,k))
    if cap:fs.extend([tuple(reversed(range(N))),tuple(range(len(vs)-N,len(vs)))])
    if reverse:fs=[tuple(reversed(f)) for f in fs]
    return mesh(name,m,vs,fs)
def outward(o,out):
    want=xyz(out)
    if sum((f.normal.dot(want)*f.area for f in o.data.polygons))<0:o.data.flip_normals()
    return o
def sheet(name,m,rows,out):return outward(grid(name,m,rows),out)
def plate(name,m,x,pts,t=.035):
    n=len(pts);return mesh(name,m,[(x+s,y,z) for s in (-t,t) for z,y in pts],[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],False)
def smooth(t):
    t=min(1,max(0,t));return t*t*(3-2*t)

# ---- feature curves -------------------------------------------------------------------------------------------
Z=[-10.9,-9.6,-8.2,-6.6,-4.6,-2.4,0,2.4,4.6,6.8,8.6,10,11.1]
def feature(*v,at=Z):
    """C2 cubic through the stations, flat curvature at both ends."""
    at=np.array(at,float);v=np.array(v,float);h=np.diff(at);n=len(at)
    A=np.eye(n);b=np.zeros(n)
    for i in range(1,n-1):
        A[i,i-1:i+2]=[h[i-1],2*(h[i-1]+h[i]),h[i]]
        b[i]=6*((v[i+1]-v[i])/h[i]-(v[i]-v[i-1])/h[i-1])
    M=np.linalg.solve(A,b)
    def f(z):
        z=min(at[-1],max(at[0],z));i=min(n-2,max(0,int(np.searchsorted(at,z))-1))
        a,c,H=at[i+1]-z,z-at[i],h[i]
        return float(M[i]*a**3/(6*H)+M[i+1]*c**3/(6*H)+(v[i]/H-M[i]*H/6)*a+(v[i+1]/H-M[i+1]*H/6)*c)
    return f
#               -10.9 -9.6  -8.2  -6.6  -4.6  -2.4   0    2.4   4.6   6.8   8.6   10   11.1
spineY=feature(4.00, 3.98, 3.98, 3.98, 3.94, 3.90, 3.90, 3.92, 3.92, 3.72, 3.32, 2.82, 2.30)
hoodX =feature(2.60, 2.70, 2.80, 2.90, 2.95, 3.00, 3.05, 3.05, 2.92, 2.95, 3.00, 3.05, 3.10)
hoodY =feature(3.94, 3.92, 3.92, 3.92, 3.88, 3.82, 3.80, 3.82, 3.84, 3.66, 3.27, 2.78, 2.27)
edgeX =feature(4.68, 4.80, 4.86, 4.86, 4.76, 4.62, 4.56, 4.58, 4.68, 4.74, 4.74, 4.70, 4.62)
edgeY =feature(3.96, 4.10, 4.18, 4.20, 4.16, 4.08, 4.02, 3.98, 3.95, 3.86, 3.48, 2.92, 2.30)
beam  =feature(4.90, 5.08, 5.20, 5.24, 5.12, 4.94, 4.86, 4.88, 5.00, 5.12, 5.12, 5.06, 4.94)
flankY=feature(2.86, 2.92, 2.96, 2.96, 2.88, 2.76, 2.62, 2.50, 2.40, 2.32, 2.16, 1.90, 1.62)
sillX =feature(4.78, 4.92, 5.04, 5.08, 4.86, 4.58, 4.52, 4.58, 4.78, 5.00, 5.02, 4.98, 4.88)
FRONT,REAR=(6.8,1.72,1.88),(-6.6,1.86,2.02)   # axle z, tyre radius, arch radius
SILL=.62
NOSE,TAIL=11.1,-10.9
def lower(z):
    for a,r,R in (FRONT,REAR):
        if abs(z-a)<=R+1e-6:return r+math.sqrt(max(0,R*R-(z-a)**2))
    if z<REAR[0]:return 1.16        # a square bumper, so little of the diffuser shows
    return SILL
def scoop(z):
    """The flank sinks slightly under the gills, then runs out to the rear fender."""
    return .3*smooth((.9-z)/3.6)*smooth((z+4.62)/1.5)
SEG=[('s',10),('f',6),('s',12),('f',8),('s',12),('f',6),('s',10)]
FLANK=10+6+12+8+12+3                 # index of the flank crease, where the back colour ends
CREST=10+6+12+4                      # index of the shoulder line in a section
def section(z):
    """Dense half section, centreline to sill, before the wheel openings are cut. Rows of (x,y)."""
    q=scoop(z)
    P=[np.array(p,float) for p in [(0,spineY(z)),(hoodX(z),hoodY(z)),(edgeX(z)-.16*q,edgeY(z)),(beam(z)-.62*q,flankY(z)),(sillX(z)-.42*q,SILL)]]
    nose=smooth((z-4)/5)            # panels go flat and creases tighten towards the nose, like a lid
    bulge=[.03-.025*nose,.045-.045*nose,-.035,-.07];cut=[.42-.32*nose,.16-.06*nose,.13];ends=[]
    U=[(b-a)/np.linalg.norm(b-a) for a,b in zip(P,P[1:])]
    runs=[]
    for i,(a,b) in enumerate(zip(P,P[1:])):
        s=a+U[i]*(cut[i-1] if i else 0);e=b-U[i]*(cut[i] if i<3 else 0);runs.append((s,e,np.array([-U[i][1],U[i][0]])*bulge[i]))
    out=[]
    for i,(s,e,n) in enumerate(runs):
        N=[10,12,12,10][i]
        out+=[s+(e-s)*t+n*4*t*(1-t) for t in [k/N for k in range(N)]]
        if i<3:
            f=runs[i+1][0];K=[6,8,6][i]
            # Match the end slopes of the two panels so the reflection runs into the crease without a kink.
            m0=(e-s)-4*n;m1=(runs[i+1][1]-f)+4*runs[i+1][2];m0=m0/np.linalg.norm(m0);m1=m1/np.linalg.norm(m1);L=np.linalg.norm(f-e)
            for t in [k/K for k in range(K)]:
                out.append((2*t**3-3*t*t+1)*e+(t**3-2*t*t+t)*m0*L+(-2*t**3+3*t*t)*f+(t**3-t*t)*m1*L)
    out.append(P[-1]);return np.array(out)
cache={}
def sec(z):
    k=round(z,5)
    if k not in cache:cache[k]=section(z)
    return cache[k]
def tuck_under(y):
    """How far the tail leans in below the lamps."""
    return .95*smooth((2.80-y)/1.75)
def warp(x,y,z):
    """Plan curvature of both ends: flat across the middle, wrapping quickly round the corners."""
    e=lambda X,n=2.8:1-(1-min(.995,abs(x)/X)**n)**(1/n)
    t=min(1,max(0,(z-8.70)/(NOSE-8.70)));z-=t*t*(2-t)*2.6*e(5.35,4.6)
    t=min(1,max(0,(-z-8.64)/(-TAIL-8.64)));z+=t*t*(2-t)*(1.35*e(5.4,4.6)+tuck_under(y))
    return (x,y,z)
def top(x,z,lift=0):
    s=sec(z);k=int(np.argmax(s[:,0]))+1;ax=abs(x)
    return warp(x,float(np.interp(ax,s[:k,0],s[:k,1]))+lift,z)
def side(y,z,d=1,lift=0):
    s=sec(z)[CREST:]
    return warp(d*(float(np.interp(-y,-s[:,1],s[:,0]))+lift),y,z)
def spot(z,k):
    s=sec(z);i=min(len(s)-2,int(k));f=k-i
    return np.array(warp(*(s[i]*(1-f)+s[i+1]*f),z))
def facing(z,at):
    e=.02;lo,hi=max(0,at-.25),min(len(sec(z))-1.001,at+.25)
    n=np.cross(spot(min(NOSE,z+e),at)-spot(max(TAIL,z-e),at),spot(z,hi)-spot(z,lo))
    return n/np.linalg.norm(n)
# ---- outer skin -----------------------------------------------------------------------------------------------
stations=[(z,lower(z)) for z in sorted({*np.arange(TAIL,NOSE+.001,.2).round(4),*np.arange(-4.62,-4.0,.05).round(4)})]
stations=[(z,l) for z,l in stations if all(abs(z-a)>R+.02 for a,r,R in (FRONT,REAR))]
for a,r,R in (FRONT,REAR):
    for i in range(49):
        z=a-R*cos(i*pi/48);stations.append((z,r+math.sqrt(max(0,R*R-(z-a)**2))))
    stations+=[(a-R-.004,lower(a-R-.004)),(a+R+.004,lower(a+R+.004))]
stations.sort()
def half(z,low):
    """Section vertices keep their index, so creases stay on edges. Whatever hangs below the opening is pulled up to it."""
    s=sec(z);b=s[CREST:];cut=float(np.interp(-low,-b[:,1],CREST+np.arange(len(b))))
    return [(*(s[k] if k<=cut else (lambda i,f:s[i]*(1-f)+s[min(i+1,len(s)-1)]*f)(int(cut),cut-int(cut))),min(k,cut)) for k in range(len(s))]
halves=[half(z,l) for z,l in stations]
for d in [-1,1]:
    vs=[];ns=[];fs=[];low=[];N=len(halves[0])
    for (z,_),h in zip(stations,halves):
        for x,y,k in h:
            vs.append(warp(d*x,y,z));n=facing(z,k);n=np.array([0,n[1],n[2]])/math.hypot(n[1],n[2]) if k==0 else n;n=n if n[1]>0 or n[0]>0 else -n
            ns.append(xyz((d*n[0],n[1],n[2])))
    for j in range(1,len(halves)):
        for i in range(N-1):
            f=[]
            for k in [(j-1)*N+i,(j-1)*N+i+1,j*N+i+1,j*N+i]:
                if all(math.dist(vs[k],vs[m])>1e-5 for m in f):f.append(k)
            if len(f)>2:fs.append(f);low.append(i>=FLANK)
    o=outward(mesh('Outer skin',paint,vs,fs),(d*.6,1,0));o.data.materials.append(belly)
    for f,l in zip(o.data.polygons,low):f.material_index=int(l)
    o.data.normals_split_custom_set_from_vertices(ns)
    grid('Panel return',carbon,[[warp(d*x,y,z),warp(d*(x-.03),y-.035,z),warp(d*(x-.62),y+.02,z)] for (z,_),h in zip(stations,halves) for x,y,_ in [h[-1]]],reverse=d>0)
    for a,r,R in (FRONT,REAR):
        line('Arch bead',carbon,[side(r+R*sin(i*pi/40),a-R*cos(i*pi/40),d,.002 if a>0 else -.03) for i in range(41)],.03)
        arc=[(r+(R-.02)*sin(t),a-(R-.02)*cos(t)) for t in [(-.32+1.64*i/40)*pi for i in range(41)] if r+(R-.02)*sin(t)>.5]
        deep=2.95;under=lambda x,y,z:(d*x,min(y,top(x,z)[1]-.09),z)
        grid('Wheel house',dark,[[under(deep+(beam(a)-(.3 if a>0 else .5)-deep)*k/6,y,z) for k in range(7)] for y,z in arc])
        mesh('Wheel house wall',dark,[under(deep,y,z) for y,z in arc],[tuple(range(len(arc)))],False)
tray=[]
for z in np.arange(-8.2,9.6,.4):
    w=min(sillX(z)-.42*scoop(z)-.12,2.7 if any(abs(z-a)<R for a,r,R in (FRONT,REAR)) else 9)
    tray.append([(-w,.55,z),(-w*.5,.52,z),(0,.52,z),(w*.5,.52,z),(w,.55,z)])
sheet('Flat floor',black,tray,(0,-1,0));sheet('Tray lid',black,[[(x,y+.12,z) for x,y,z in r] for r in tray],(0,1,0))

# ---- end panels with real openings ----------------------------------------------------------------------------
def inside(p,poly):
    c=False
    for (a,b),(e,f) in zip(poly,poly[1:]+poly[:1]):
        if (b>p[1])!=(f>p[1]) and p[0]<(e-a)*(p[1]-b)/(f-b)+a:c=not c
    return c
def rounded(pts,r=.1,step=.14):
    """Closed polygon with softened corners and even steps."""
    q=[]
    n=len(pts)
    for i in range(n):
        a,b,c=[Vector(pts[(i+k)%n]) for k in (-1,0,1)];u=(a-b);v=(c-b);k=min(r,u.length*.45,v.length*.45)
        s,e=b+u.normalized()*k,b+v.normalized()*k
        q+=[tuple(s*(1-t)**2+b*2*t*(1-t)+e*t*t) for t in (0,.25,.5,.75,1)]
    return [p for p in straight(q+[q[0]],step)[:-1]]
def flip(poly):return [(-x,y) for x,y in reversed(poly)]
def panel(name,m,outline,holes,F,out,step=.17,split=None):
    """Triangulated face of F(x,y) with holes. Normals come from F, so the triangles never show."""
    xs=[p[0] for p in outline];ys=[p[1] for p in outline];loops=[outline]+holes;pts=[];edges=[]
    for l in loops:
        k=len(pts);pts+=l;edges+=[(k+i,k+(i+1)%len(l)) for i in range(len(l))]
    if split:k=len(pts);pts+=split;edges+=[(k+i,k+i+1) for i in range(len(split)-1)]
    near=np.array(pts)
    # Rows that follow the outline keep the rolled edge even. A square grid alone leaves scallops there.
    cx,cy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2
    for k in (.965,.92,.86):
        for x,y in outline:
            q=(cx+(x-cx)*(1-(1-k)*.35),cy+(y-cy)*k)
            if inside(q,outline) and not any(inside(q,h) for h in holes) and np.min(np.hypot(near[:,0]-q[0],near[:,1]-q[1]))>.03:pts.append(q)
    near=np.array(pts)
    for x in np.arange(min(xs),max(xs),step):
        for y in np.arange(min(ys),max(ys),step):
            if inside((x,y),outline) and not any(inside((x,y),h) for h in holes) and np.min(np.hypot(near[:,0]-x,near[:,1]-y))>step*.55:pts.append((x,y))
    v,_,f,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,1e-5)
    keep=[t for t in f if (lambda c:inside(c,outline) and not any(inside(c,h) for h in holes))((sum(v[i][0] for i in t)/3,sum(v[i][1] for i in t)/3))]
    o=outward(mesh(name,m,[F(*p) for p in v],[tuple(t) for t in keep]),out)
    if split:
        o.data.materials.append(belly)
        for f,t in zip(o.data.polygons,keep):
            x,y=[sum(v[i][k] for i in t)/3 for k in (0,1)];f.material_index=int(y<np.interp(x,[q[0] for q in split],[q[1] for q in split]))
    want=Vector(out);ns=[]
    for x,y in v:
        e=.012;a=Vector(F(x+e,y))-Vector(F(x-e,y));b=Vector(F(x,y+e))-Vector(F(x,y-e));n=a.cross(b).normalized()
        ns.append(xyz(n if n.dot(want)>0 else -n))
    o.data.normals_split_custom_set_from_vertices(ns)
def recess(F,hole,depth,m=dark,rim=paint):
    """Wall and floor behind a hole."""
    c=Vector((sum(p[0] for p in hole)/len(hole),sum(p[1] for p in hole)/len(hole)))
    def at(p,h,s):
        q=c+(Vector(p)-c)*s;x,y,z=F(*q);return (x,y,z-h)
    loop=hole+hole[:1]
    grid('Opening edge',rim,[[at(p,0,1) for p in loop],[at(p,.05*np.sign(depth),.995) for p in loop]])
    grid('Opening wall',carbon,[[at(p,.05*np.sign(depth),.995) for p in loop],[at(p,depth,.95) for p in loop]])
    panel('Opening floor',m,[tuple(c+(Vector(p)-c)*.955) for p in hole],[],lambda x,y:(F(x,y)[0],y,F(x,y)[2]-depth),(0,0,np.sign(depth)),.4)
def comb(F,hole,depth,size=.17):
    """Honeycomb laid just behind the opening."""
    seg=[];c=Vector((sum(p[0] for p in hole)/len(hole),sum(p[1] for p in hole)/len(hole)));near=[tuple(c+(Vector(p)-c)*.97) for p in hole]
    xs=[p[0] for p in hole];ys=[p[1] for p in hole];seen=set()
    for i in range(-60,61):
        for j in range(-30,31):
            cx,cy=i*size*1.5*1.25,(j+.5*(i%2))*size*math.sqrt(3)+1.2
            if not(min(xs)-size<cx<max(xs)+size and min(ys)-size<cy<max(ys)+size):continue
            q=[(cx+size*1.25*cos(k*pi/3),cy+size*sin(k*pi/3)) for k in range(6)]
            for a,b in zip(q,q[1:]+q[:1]):
                key=tuple(sorted([(round(a[0],2),round(a[1],2)),(round(b[0],2),round(b[1],2))]))
                if key in seen or not(inside(a,near) and inside(b,near)):continue
                seen.add(key);seg.append([(F(*p)[0],p[1],F(*p)[2]-depth) for p in (a,b)])
    if seg:line('Honeycomb',black,seg,.022,res=0)
def outline_of(h,base):
    r=[(float(x),float(y)) for x,y,_ in h];r=[p for i,p in enumerate(r) if i==0 or math.dist(p,r[i-1])>1e-4]
    ring=[(-x,y) for x,y in reversed(r[1:])]+r
    a,b=ring[-1],ring[0];n=40
    return ring+[(a[0]+(b[0]-a[0])*i/n,a[1]) for i in range(1,n)]
def edgeAt(h,y):
    r=[(x,yy) for x,yy,_ in h][CREST:];return float(np.interp(-y,[-p[1] for p in r],[p[0] for p in r]))
def bulged(h,z0,base,amount,shape):
    lipx=[p[0] for p in h[:CREST+5]];lipy=[p[1] for p in h[:CREST+5]]
    def F(x,y):
        # t may run past 1, so that normals taken at the lip stay true.
        t=max(0,(y-base)/(float(np.interp(abs(x),lipx,lipy))-base));w=min(1,abs(x)/edgeAt(h,min(y,h[CREST][1])))
        X,Y,ZZ=warp(x,y,z0);return (X,Y,ZZ+amount*shape(t)*(1-w**5))
    return F
def folded(name,m,outline,holes,F,out,folds,step=.17):
    xs=[p[0] for p in outline];ys=[p[1] for p in outline];pts=[];edges=[]
    for l in [outline]+holes:
        k=len(pts);pts+=l;edges+=[(k+i,k+(i+1)%len(l)) for i in range(len(l))]
    for l in folds:
        k=len(pts);pts+=l;edges+=[(k+i,k+i+1) for i in range(len(l)-1)]
    near=np.array(pts)
    for x in np.arange(min(xs),max(xs),step):
        for y in np.arange(min(ys),max(ys),step):
            if inside((x,y),outline) and not any(inside((x,y),h) for h in holes) and np.min(np.hypot(near[:,0]-x,near[:,1]-y))>step*.55:pts.append((x,y))
    v,_,f,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,1e-5)
    mid=lambda t:(sum(v[i][0] for i in t)/3,sum(v[i][1] for i in t)/3)
    keep=[t for t in f if inside(mid(t),outline) and not any(inside(mid(t),h) for h in holes)]
    o=outward(mesh(name,m,[F(*p) for p in v],[tuple(t) for t in keep]),out);want=xyz(out);ns=[]
    for poly in o.data.polygons:
        c=mid(poly.vertices)
        for i in poly.vertices:
            x,y=[v[i][k]+(c[k]-v[i][k])*.35 for k in (0,1)];e=.004
            a=Vector(F(x+e,y))-Vector(F(x-e,y));b=Vector(F(x,y+e))-Vector(F(x,y-e));n=xyz(a.cross(b).normalized());ns.append(n if n.dot(want)>0 else -n)
    o.data.normals_split_custom_set(ns)
def bar(m,path,r,h=.02):line('Light',m,[back(x,y,h) for x,y in path],r)
def slab(m,poly,h0,h1):
    n=len(poly);mesh('Slab',m,[back(x,y,h) for h in (h0,h1) for x,y in poly],[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],False)
# Profile of the front, bottom to top: chin, a fold, the upright screen leaning back a little, the lid edge.
FOLD=[(0,.06),(.27,.30),(.40,.46),(.87,.32),(1,0)]
face=bulged(halves[-1],NOSE,SILL,1,lambda t:float(np.interp(t,[a for a,b in FOLD],[b for a,b in FOLD])))
lipx=[p[0] for p in halves[-1][:CREST+5]];lipy=[p[1] for p in halves[-1][:CREST+5]]
fold=lambda t:[(x,SILL+t*(float(np.interp(abs(x),lipx,lipy))-SILL)) for x in np.linspace(-4.82,4.82,61)]
back=lambda x,y,h:(lambda p:(p[0],p[1],p[2]-h))(face(x,y))
screen=rounded([(-4.72,1.99),(4.72,1.99),(4.80,1.36),(4.70,1.31),(-4.70,1.31),(-4.80,1.36)],.04)
vent=rounded([(-3.35,1.08),(3.35,1.08),(3.12,.75),(-3.12,.75)],.05)
folded('Front panel',paint,outline_of(halves[-1],SILL),[screen,vent],face,(0,0,1),[fold(.27)])
recess(face,screen,.07,glass,carbon);recess(face,vent,.55)
line('Screen frame',trim,[back(x,y,-.004) for x,y in screen],.014,True)
for x in np.arange(-3.2,3.21,.128):
    # Fine upright ribs, like the grip or the speaker of a cassette deck.
    top_,low_=1.06,.77;w=.024
    if abs(x)>3.12:low_=.86
    slab(blade,[(x-w,low_),(x+w,low_),(x+w,top_),(x-w,top_)],.03,.30)
PITCH=.19;ROWS=[1.46,1.65,1.84]
def pixel(m,x,y,k=.076):slab(m,[(x-k,y-k),(x+k,y-k),(x+k,y+k),(x-k,y+k)],.02,.05)
for d in [-1,1]:
    # Six full columns of pixels are the headlamp. Then the pattern thins out towards the middle.
    keep={6:(0,1,2),7:(0,2),8:(1,2),9:(0,),10:(1,),12:(2,),13:(0,)}
    for i in range(14):
        for k,y in enumerate(ROWS):
            if i<6:pixel(lamp,d*(4.56-PITCH*i),y)
            elif k in keep.get(i,()):pixel(lamp if i in(6,8,10) else trim,d*(4.56-PITCH*i),y,.062)
    # The screen runs round the corner on to the fender, with two columns of orange pixels.
    rows=[[side(y,z,d,.014) for y in np.linspace(1.36,1.93,5)] for z in np.linspace(9.35,10.98,16)]
    sheet('Side screen',glass,rows,(d,0,0))
    edge=[r[0] for r in rows]+[r[-1] for r in reversed(rows)];line('Side screen frame',trim,edge,.012,True)
    for i in range(3):
        for k,y in enumerate(ROWS):
            if i==2 and k!=1:continue
            z=10.02-.20*i;sheet('Marker pixel',amber,[[side(y+b,z+a,d,.024) for b in (-.07,.07)] for a in (-.07,.07)],(d,0,0))
    # Chin: one orange key on the car's left, a plain slot of the same size on the right.
    slab(amber if d>0 else carbon,[(d*3.80,.85),(d*4.18,.85),(d*4.18,1.02),(d*3.80,1.02)],-.05,.06)
    line('Chin groove',black,[back(d*x,1.17,.0) for x in np.linspace(.2,4.6,24)],.011)
    # Grooves on the lid by the screen.
    for i in range(5):
        z=5.75-.22*i;sheet('Lid groove',dark,[[top(d*(1.35+1.25*u/10),z+.075*v/2,.01) for u in range(11)] for v in range(3)],(0,1,0))
    line('Lid shut line',black,[top(d*(hoodX(z)+.03),z,.004) for z in np.linspace(4.7,10.72,40)],.013)
line('Lid shut line',black,[top(x,10.72,.004) for x in np.linspace(-3.08,3.08,40)],.013)
# Camera eye, off centre.
eye=lambda r,h:[back(-1.18+r*cos(k*pi/20),1.65+r*math.sin(k*pi/20),h) for k in range(40)]
grid('Eye ring',trim,[eye(.25,.06),eye(.25,-.05),eye(.215,-.07),eye(.19,-.02)],True)
grid('Eye glass',glass,[eye(.19,-.02),eye(.12,-.045),eye(.004,-.055)],True)
grid('Eye iris',amber,[eye(.105,-.052),eye(.082,-.056)],True)
def label(text,x,y,h):
    """Small printed lettering on the screen."""
    bpy.ops.object.text_add();o=bpy.context.object;o.data.body=text;o.data.size=h;o.data.align_x='CENTER';o.data.extrude=.004;o.data.space_character=1.12
    p=back(x,y,.055);o.rotation_euler=(pi/2,0,0);o.location=xyz(p);bpy.context.view_layer.update()
    bpy.ops.object.convert(target='MESH');o=bpy.context.object;bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    return finish(o,'Label',trim,False)
label('GoWhispe',1.18,1.60,.21)
label('S-04',1.18,1.42,.12)
# Tail: the same language as the nose. A level black display with square red pixels whose inner edge runs on a slant.
RFOLD=[(0,.04),(.28,.22),(.55,.34),(.91,.20),(1,0)]
base=lower(TAIL);rear=bulged(halves[0],TAIL,base,-1,lambda t:float(np.interp(t,[a for a,b in RFOLD],[b for a,b in RFOLD])))
rx=[p[0] for p in halves[0][:CREST+5]];ry=[p[1] for p in halves[0][:CREST+5]]
rfold=lambda t:[(x,base+t*(float(np.interp(abs(x),rx,ry))-base)) for x in np.linspace(-4.86,4.86,61)]
behind=lambda x,y,h:(lambda p:(p[0],p[1],p[2]+h))(rear(x,y))
def rslab(m,poly,h0,h1):
    n=len(poly);mesh('Slab',m,[behind(x,y,h) for h in (h0,h1) for x,y in poly],[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],False)
tailscreen=rounded([(-4.60,3.66),(4.60,3.66),(4.66,2.96),(4.50,2.78),(-4.50,2.78),(-4.66,2.96)],.04)
outlet=rounded([(-1.12,2.18),(1.12,2.18),(1.12,1.66),(-1.12,1.66)],.2,.1)
gap=[(1.62,2.12),(4.30,2.12),(3.92,1.72),(1.62,1.72)];gaps=[rounded(gap,.05),flip(rounded(gap,.05))]
folded('Rear panel',paint,outline_of(halves[0],base),[tailscreen,outlet]+gaps,rear,(0,0,-1),[rfold(.28),rfold(.91)])
recess(rear,tailscreen,-.07,glass,carbon);line('Tail screen frame',trim,[behind(x,y,-.004) for x,y in tailscreen],.014,True)
for g in gaps:recess(rear,g,-.45)
for d in [-1,1]:
    for x in np.arange(1.72,4.2,.128):
        lo=max(1.75,1.72+(x-3.92)/.38*.40+.05);
        if lo<2.0:rslab(blade,[(d*x-.024,lo),(d*x+.024,lo),(d*x+.024,2.09),(d*x-.024,2.09)],.03,.28)
    for i in range(24):
        for k in range(4):
            x=4.465-PITCH*i;y=2.935+PITCH*k
            # Lit block, then two loose diagonals, then unlit pixels to the middle. Both sides lean the same way on purpose.
            edge=i-k if d>0 else i-(3-k);lit=edge<=6 or edge in (8,11)
            rslab(red if lit else ember,[(d*x-.074,y-.074),(d*x+.074,y-.074),(d*x+.074,y+.074),(d*x-.074,y+.074)],.02,.05)
    rows=[[side(y,z,d,.014) for y in np.linspace(3.03,3.60,5)] for z in np.linspace(-10.72,-9.55,14)]
    sheet('Tail side screen',glass,rows,(d,0,0));line('Side screen frame',trim,[r[0] for r in rows]+[r[-1] for r in reversed(rows)],.012,True)
    for i in range(4):
        for k in range(3):
            if i+k>4:continue
            z=-10.52+PITCH*i;y=2.935+PITCH*(k+1);sheet('Marker pixel',red,[[side(y+b,z+a,d,.024) for b in (-.07,.07)] for a in (-.07,.07)],(d,0,0))
# One rounded-rectangle outlet in the middle. The nitro flame leaves here, see MicroKartBuilder.js.
MOUTH=TAIL+tuck_under(1.92)
def ringed(k,h):return [(x*k,1.92+(y-1.92)*k,MOUTH+h) for x,y in outlet]
grid('Exhaust',trim,[ringed(a,b) for a,b in [(1.0,.35),(1.0,-.36),(.97,-.39),(.90,-.39),(.87,-.36),(.87,.4)]],True)
mesh('Exhaust throat',dark,ringed(.88,.3),[tuple(range(len(outlet)))],False)
grid('Exhaust splitter',blade,[[(x,1.92+a,MOUTH+b) for a,b in [(-.02,.25),(.02,.25),(.03,-.2),(-.03,-.2)]] for x in np.linspace(-.92,.92,7)],True,True)

# ---- cabin: one arc from bonnet to tail ------------------------------------------------------------------------
CZ=[-10.9,-9.8,-8,-6,-4,-2.2,-.8,.4,1.6,3,4.4,5.2,6.2]
roofY=feature(3.74,3.98,4.50,5.08,5.58,5.88,5.92,5.76,5.40,4.76,3.98,3.52,2.96,at=CZ)
railY=feature(3.60,3.84,4.34,4.88,5.35,5.64,5.67,5.50,5.10,4.40,3.56,3.06,2.44,at=CZ)
railX=feature(1.84,1.96,2.14,2.34,2.54,2.72,2.84,2.95,3.08,3.24,3.40,3.48,3.56,at=CZ)
baseX=feature(2.50,2.70,3.00,3.36,3.68,3.90,4.00,4.05,4.08,4.10,4.10,4.10,4.10,at=CZ)
def ribs(z):
    a,b,c=[np.array(p) for p in [(baseX(z),3.70),(railX(z),railY(z)),(0,roofY(z))]];f=.2
    u=(b-a)/np.linalg.norm(b-a);n=np.array([u[1],-u[0]]);e=b-u*f;out=[]
    for k in range(24):t=k/24;out.append(a+(e-a)*t+n*.16*4*t*(1-t))
    crown=lambda x:np.array([x,c[1]-(c[1]-b[1])*(x/b[0])**2]);s=crown(b[0]-f)
    m0=(e-a)-n*.64;m0=m0/np.linalg.norm(m0);m1=crown(b[0]-f-.02)-s;m1=m1/np.linalg.norm(m1);L=np.linalg.norm(s-e)
    for k in range(8):t=k/8;out.append((2*t**3-3*t*t+1)*e+(t**3-2*t*t+t)*m0*L+(-2*t**3+3*t*t)*s+(t**3-t*t)*m1*L)
    for k in range(25):out.append(crown((b[0]-f)*(1-k/24)))
    return np.array(out)
ribcache={}
def cab(z,u,d=1,lift=0):
    """u: 0 waist, 1 to 2 the roof rail, 3 the centreline."""
    k=round(z,5)
    if k not in ribcache:ribcache[k]=ribs(z)
    s=ribcache[k];i=u*24 if u<1 else 24+(u-1)*8 if u<2 else 32+(u-2)*24
    at=lambda i:(lambda j,f:s[j]*(1-f)+s[j+1]*f)(min(len(s)-2,int(i)),i-min(len(s)-2,int(i)))
    p=at(i);t=at(min(56,i+.4))-at(max(0,i-.4));t=t/np.linalg.norm(t);x,y=p+np.array([t[1],-t[0]])*lift
    return (d*x,y,z)
long=np.arange(-10.4,6.01,.2);rowu=[k/12 for k in range(12)]+[1+k/6 for k in range(6)]+[2+k/12 for k in range(13)]
sheet('Black cabin',glass,[[cab(z,u,-1) for u in rowu]+[cab(z,u,1) for u in reversed(rowu[:-1])] for z in long],(0,1,0))
def kick(u):return -2.55-1.5*u          # raked rear edge of the side glass
for d in [-1,1]:
    # The body-coloured roof rail is the one long line of the car.
    sheet('Roof rail',paint,[[cab(z,u,d,.03) for u in [.90,.95,1,1.2,1.4,1.6,1.8,2,2.05,2.10]] for z in long],(d,1,0))
    for u in (.90,2.10):line('Rail edge',black,[cab(z,u,d,.02) for z in long],.022)
    sheet('Rear quarter',paint,[[cab(kick(u)+(-10.4-kick(u))*j/30,u,d,.03) for u in np.linspace(0,.92,14)] for j in range(31)],(d,1,0))
    line('Quarter edge',black,[cab(kick(u),u,d,.02) for u in np.linspace(0,.92,14)],.022)
    # Camera pods replace the mirrors.
    grid('Camera arm',carbon,[[(d*x,y+a,z+b) for a,b in [(-.05,-.2),(.05,-.2),(.06,.14),(0,.24),(-.06,.14)]] for x,y,z in [(4.0,3.98,2.75),(4.5,4.16,2.62),(4.9,4.30,2.52)]],True,True)
    loft('Camera pod',paint,[(2.0,.20,4.20,4.46,d*4.98),(2.35,.24,4.17,4.48,d*4.98),(2.8,.20,4.21,4.45,d*4.96),(3.1,.05,4.30,4.38,d*4.92)],16,.6)
line('Screen top',black,[cab(1.15-.25*((3-u)/1)**2,u,d,.012) for d,us in [(-1,np.linspace(2.1,3,12)),(1,np.linspace(3,2.1,12))] for u in us],.02)
# Engine deck: straight blades, each a little narrower than the last.
for i in range(8):
    z=-3.55-.78*i;rows=[]
    for w in np.linspace(-1,1,17):
        d=1 if w>=0 else -1;u=3-.80*abs(w)
        a,b=cab(z,u,d,.035),cab(z-.5,u,d,.055);rows.append([a,b,(b[0],b[1]-.05,b[2]+.01),(a[0],a[1]-.05,a[2])])
    grid('Deck blade',carbon if i%8 else blade,rows,True,True)

# The mark: a fin as one straight triangle, cut on the slant from the middle of its base to the middle of its front edge.
def slantcut(front,back_,tip,gap):
    """Returns the small front triangle and the rest."""
    a,b,t=[np.array(p,float) for p in (front,back_,tip)];on=lambda p,k:tuple(a+(p-a)*k)
    return [tuple(a),on(b,.5-gap),on(t,.5-gap)],[on(b,.5+gap),tuple(b),tuple(t),on(t,.5+gap)]
def finblade(m,poly,at,w,inset):
    """A flat blade with chamfered edges. poly: (z,y); at(z,y) gives x."""
    n=len(poly);c=np.mean(np.array(poly),axis=0);small=[tuple(np.array(q)+(c-np.array(q))*inset) for q in poly]
    v=[(at(z,y),y,z) for z,y in poly]+[(at(z,y)+w,y,z) for z,y in small]+[(at(z,y)-w,y,z) for z,y in small]
    mesh('Fin',m,v,[tuple(range(n,2*n)),tuple(range(2*n,3*n))]+[(i,(i+1)%n,k+(i+1)%n,k+i) for k in (n,2*n) for i in range(n)],False)
for d in [-1,1]:
    # A small fin on each edge of the rear window, leaning out a little.
    z0,z1=-5.75,-7.45;root=lambda z:cab(z,1.5,1,.0)
    a,b=root(z0),root(z1);sit=lambda z:float(np.interp(-z,[-z0,-z1],[a[0],b[0]]));foot=lambda z:float(np.interp(-z,[-z0,-z1],[a[1],b[1]]))
    at=lambda z,y:d*(sit(z)+.14*(y-foot(z)))
    for part in slantcut((z0,a[1]-.02),(z1,b[1]-.05),(z1-.42,a[1]+.78),.045):finblade(paint,part,at,.05,.16)
    # The mark on the door, small, tip towards the tail.
    for part in slantcut((0,0),(1.06,0),(1.12,.92),.045):
        n=len(part);q=[side(3.02+v*.40,2.62-u*.40,d,h) for h in (.004,.022) for u,v in part]
        mesh('Door mark',bone,q,[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],False)

# ---- flanks ---------------------------------------------------------------------------------------------------
def border(rows):return [r[0] for r in rows]+list(rows[-1][1:-1])+[r[-1] for r in reversed(rows)]+list(reversed(rows[0][1:-1]))
for d in [-1,1]:
    # Dark lower band, rising in a straight line to the intake.
    rise=lambda z:.96+.52*max(0,min(1,(4.7-z)/8.6))
    sheet('Lower band',carbon,[[side(SILL+(rise(z)-SILL)*k/6,z,d,.012) for k in range(7)] for z in np.arange(-4.15,4.86,.15)],(d,0,0))
    # Gills: slanted slits that feed the engine, each under the lifted edge of the plate in front of it.
    def gill(z0,lo,hi,lean,w,cover,rise):
        at=lambda t:(lo+(hi-lo)*t,z0-lean*t-.10*math.sin(pi*t))
        swell=lambda t:max(0,math.sin(pi*t))**.55
        T=np.linspace(0,1,25)
        sheet('Gill slit',dark,[[side(at(t)[0],at(t)[1]-w*swell(t)*k/3,d,.012) for k in range(4)] for t in T],(d,0,0))
        for m,part in ((belly,[t for t in np.linspace(0,1,41) if at(t)[0]<=flankY(at(t)[1])+.02]),(paint,[t for t in np.linspace(0,1,41) if at(t)[0]>=flankY(at(t)[1])-.03])):
            if len(part)<2:continue
            sheet('Gill plate',m,[[side(at(t)[0],at(t)[1]+cover*(1-k/6),d,.006+rise*swell(t)*(k/6)**2) for k in range(7)] for t in part],(d,0,0))
            sheet('Gill lip',carbon,[[side(at(t)[0],at(t)[1],d,.006+rise*swell(t)),side(at(t)[0],at(t)[1]-.02,d,-.01)] for t in part],(d,0,-1))
    for i in range(5):gill(-1.72-.50*i,1.50+.09*i,3.62-.04*i,.42,.17,.30,.085)
    # The same cut, smaller, lets the air out behind the front wheel.
    for i in range(3):gill(4.62-.34*i,1.30+.10*i,2.36-.20*i,.30,.11,.16,.05)
    door=straight([(3.35,3.80),(3.05,2.2),(2.55,1.30),(-.45,1.40),(-.95,2.4),(-1.05,3.92)],.15)
    line('Door shut line',black,[side(y,z,d,.003) for z,y in door],.015)
    line('Door pull',carbon,[side(3.42,z,d,.004) for z in np.linspace(.35,-.5,8)],.03)

# ---- under the tail -------------------------------------------------------------------------------------------
DEND=-10.15                      # the diffuser stops under the tucked bumper
def dy(z):return .56+.46*smooth((-7.9-z)/2.3)
WIDE=2.55
for lift,m,o in ((0,black,-1),(.05,carbon,1)):sheet('Diffuser',m,[[(x,dy(z)+lift,z) for x in np.linspace(-WIDE,WIDE,5)] for z in np.linspace(DEND,-7.9,14)],(0,o,0))
for d in [-1,1]:plate('Diffuser wall',carbon,d*(WIDE+.02),[(-8.6,.52),(DEND+.2,.60),(DEND-.03,dy(DEND)+.06),(-8.6,.95)])

# ---- parts that can be swapped --------------------------------------------------------------------------------
def splitter(name,grow,canards):
    global parent
    parent=group(name)
    xs=[4.92*i/40 for i in range(-40,41)];rows=[]
    lead=lambda x:face(max(-4.6,min(4.6,x)),.95)[2]-.10+grow-(abs(x)-4.6 if abs(x)>4.6 else 0)*1.6
    for f,y in [(0,.40),(1,.40),(1.0,.45),(.985,.50),(.9,.54),(0,.62)]:rows.append([(x,y,8.75+(lead(x)-8.75)*f) for x in xs])
    grid('Splitter',carbon,rows)
    for d in [-1,1]:
        plate('Splitter fence',carbon,d*4.94,[(8.76,.40),(lead(4.92)+.02,.40),(lead(4.92)-.1,.74+.2*grow),(8.76,.98+.3*grow)],.03)
        for i in range(canards):
            y=1.02+.42*i;pts=[]
            for t in np.linspace(0,1,9):
                z=9.75-.2*i-.95*t;h=y+.16*t;x,_,zz=side(h,z,1,-.05);reach=.34*min(1,t*1.8)
                pts.append([(d*x,h,zz),(d*(x+reach+.06),h+.02,zz),(d*(x+reach+.06),h+.06,zz),(d*x,h+.05,zz)])
            grid('Dive plane',carbon,pts,True,True,reverse=d<0)
splitter('Nose0',.02,0);splitter('NoseWing',.20,0);splitter('Nose2',.42,2)
for i in range(3):
    parent=group('Pod'+str(i));reach=[.06,.24,.46][i]
    for d in [-1,1]:
        rows=[];outer=lambda z:beam(z)-.12+reach-.4*smooth((abs(z-.1)-3.5)/1.1)
        for z in np.arange(-4.4,4.75,.2):
            x=sillX(z)-.42*scoop(z);e=outer(z)
            rows.append([(d*(x-.3),.40,z),(d*e,.40,z),(d*(e+.015),.45,z),(d*(e-.02),.50,z),(d*(x-.1),.64,z)])
        grid('Floor edge',carbon,rows,True,True,reverse=d<0)
        if i==2:
            grid('Edge wing',carbon,[[(d*(outer(z)-.05),.46,z),(d*(outer(z)-.01),.46,z),(d*(outer(z)+.04),1.0,z-.12),(d*outer(z),1.0,z-.12)] for z in np.arange(-4.0,-1.2,.2)],True,True,reverse=d<0)
def wing(name,level):
    global parent
    H=[4.30,5.02,5.50][level];zc=[-10.55,-10.35,-10.35][level]
    parent=group(name,(0,H,zc))
    if level==0:
        rows=[]
        for x in np.linspace(-4.35,4.35,49):
            a,b=top(x,TAIL+.75,.0),top(x,TAIL,.0);y=b[1]+.24-.10*smooth((abs(x)-3.4)/.95)
            rows.append([(x,a[1]-.02,a[2]),(x,y,b[2]-.16),(x,y-.05,b[2]-.17),(x,b[1]-.06,b[2]+.04)])
        grid('Tail lip',carbon,rows,True,True);return
    span=[0,8.7,9.5][level]
    foil('Main plane',carbon,(0,H,zc),span,[0,1.45,1.75][level],.07,.10,0)
    if level>1:foil('Flap',blade,(0,H+.30,zc-.86),span,.72,.05,.10,0)
    for d in [-1,1]:
        x=d*(span/2+.02);e=.32*(level-1)
        plate('End plate',carbon,x,[(zc+.72,H-.22),(zc+.62,H+.13),(zc-.92-e,H+.24+e*.8),(zc-1.02-e,H-.02),(zc-.72-e,H-.34)],.03)
        n=d*[0,2.35,2.1][level]
        if level==1:plate('Upright',carbon,n,[(zc+.45,H-.02),(zc-.45,H-.02),(zc-.10,3.8),(zc+1.05,3.8)],.045)
        else:plate('Swan neck',carbon,n,[(zc+1.6,3.8),(zc+1.05,H+.12),(zc+.55,H+.42),(zc-.15,H+.42),(zc-.25,H+.06),(zc+.15,H+.2),(zc+.55,H+.05),(zc+.75,3.8)],.05)
wing('Tail0',0);wing('RearWing',1);wing('Tail2',2)
for i in (1,2):
    # Kept low and short: the tail is about the display, not the diffuser.
    parent=group('Floor'+str(i));end=[DEND+.05,DEND-.32][i-1]
    for x in ([-1.5,-.5,.5,1.5] if i==1 else [-2.0,-1.2,-.4,.4,1.2,2.0]):
        plate('Diffuser strake',carbon,x,[(-8.6,.52),(end+.25,.58),(end,dy(DEND)),(-9.4,dy(-9.4)),(-8.6,dy(-8.6))],.026)
    if i==2:
        for lift,o in ((0,-1),(.05,1)):sheet('Long diffuser',carbon,[[(x,dy(DEND)+lift+.07*k/4,DEND+.02-.36*k/4) for x in np.linspace(-WIDE,WIDE,5)] for k in range(5)],(0,o,0))

parent=body

# ---- rear wheel covers ---------------------------------------------------------------------------------------------------
# The body section still exists inside the arch, so the cover is that same surface, flush with the panels around it. The
# rear wheels stand further in to leave room. The lower edge is one straight cut from the sill to the bumper. The front wheels
# steer and stay open.
parent=group('RearCover')
ax,rt,arch=REAR
def cover(z,y):
    s=sec(z)[CREST:];return float(np.interp(-y,-s[:,1],s[:,0]))
cut=lambda z:.58+.36*(-4.58-z)/4.04
edge=arch-.07
hoop=[(ax+edge*cos(t),rt+edge*sin(t)) for t in np.linspace(0,pi,41)]
outline=[(ax+edge,cut(ax+edge))]+hoop+[(ax-edge,cut(ax-edge))]
outline=rounded(outline,.07,.13)
def slot(z,y):
    w,h,k=.075,.62,.34          # leaning like the mark on the doors
    return [(z-w,y),(z+w,y),(z+w+k*h,y+h),(z-w+k*h,y+h)]
slots=[rounded(slot(ax-1.42+.30*i,1.42),.05,.1) for i in range(3)]
for d in [-1,1]:
    F=lambda z,y,off=0:warp(d*(cover(z,y)-off),y,z)
    zs=np.linspace(min(p[0] for p in outline)+.012,max(p[0] for p in outline)-.012,30)
    panel('Rear cover',paint,outline,slots,F,(d,0,0),.085,[(float(z),float(flankY(z))) for z in zs])
    ring=outline+outline[:1]
    grid('Cover edge',carbon,[[F(z,y,o) for z,y in ring] for o in (0,.035,.10)],reverse=d<0)
    grid('Slot backing',dark,[[F(ax-1.62+1.2*i/6,y,.05) for i in range(7)] for y in np.linspace(1.36,2.10,6)],reverse=d<0)
    # A dark flange behind the gap keeps daylight out.
    wider=[(ax+(z-ax)*1.04,rt+(y-rt)*(1.04 if y>rt else 1)) for z,y in ring]
    grid('Cover flange',dark,[[F(z,y,.10) for z,y in ring],[F(*q,.16) for q in wider]],reverse=d<0)
    for h in slots:grid('Slot wall',carbon,[[F(z,y,o) for z,y in h+h[:1]] for o in (0,.045)],reverse=d>0)
# A hairline of light down in the round gap, an outline of the hidden wheel. Its own node, so the garage can leave it off.
# The game fades it towards both ends (src/scene/ChameleonPaint.js).
parent=group('RearCoverLight')
glow=mat('Cover light','c8321a',.05,.4,.6)
for d in [-1,1]:line('Cover light',glow,[warp(d*(cover(z,y)-.022),y,z) for z,y in [(ax+(arch-.050)*cos(t),rt+(arch-.050)*sin(t)) for t in np.linspace(0,pi,97)]],.015)
parent=body
# ---- wheels: eight straight spokes in a deep polished lip --------------------------------------------------------------------------
for d in [-1,1]:
    for front in [True,False]:
        z,r,_=FRONT if front else REAR;h=.76 if front else .84;x=d*(4.26 if front else 3.92)
        parent=group(('Front' if front else 'Rear')+('L' if d>0 else 'R'),(x,r,z));R=r-.33
        def spin(name,m,profile):
            rows=[[(x+d*a,r+b*cos(k*pi/40),z+b*sin(k*pi/40)) for k in range(80)] for a,b in profile+[profile[0]]]
            grid(name,m,rows,True,reverse=d<0)
        spin('Slick tyre',rubber,[(h-.02,R),(h+.012,R+.10),(h-.02,r-.10),(h-.09,r-.03),(h-.2,r),(-h+.2,r),(-h+.09,r-.05),(-h,R)])
        spin('Barrel',carbon,[(h-.05,R+.01),(h-.02,R+.01),(h-.03,R-.08),(-h,R-.08),(-h,R)])
        # Stepped lip: a wide polished band falls away to the face, as on the cast wheels of the 1980s.
        spin('Rim lip',trim,[(h-.03,R+.012),(h+.012,R),(h+.006,R-.035),(h-.17,R-.10),(h-.17,R-.16),(h-.23,R-.16),(h-.23,R-.02)])
        spin('Rotor',disc,[(h-.36,R-.24),(h-.46,R-.24),(h-.46,.2),(h-.36,.2)])
        def wp(rad,off,ang,dep):return (x+d*(h+dep),r+rad*sin(ang)+off*cos(ang),z+rad*cos(ang)-off*sin(ang))
        for j in range(8):
            a=j*pi/4+pi/8;rows=[]
            for u in range(6):
                t=u/5;rad=.22+(R-.33)*t;w=.165-.045*t+.03*max(0,t-.8)/.2;dep=-.085-.075*t
                rows.append([wp(rad,o*w,a,dep+q) for o,q in [(-1,-.12),(-1,-.045),(-.55,0),(.55,0),(1,-.045),(1,-.12)]])
            grid('Spoke',alloy,rows,True,True,reverse=d<0)
        spin('Hub face',alloy,[(h-.06,.34),(h-.035,.30),(h-.035,.12),(h-.16,.12),(h-.16,.34)])
        for j in range(4):
            a=j*pi/2+pi/4;c=wp(.215,0,a,-.05);e=wp(.215,0,a,-.005);rod(trim,c,e,.034,'Wheel nut')
        rod(carbon,(x+d*(h-.45),r,z),(x+d*(h-.09),r,z),.28,'Hub');rod(trim,(x+d*(h-.10),r,z),(x+d*(h-.02),r,z),.105,'Centre cap')
        # Without the covers the garage moves the rear wheels out to fill the arches, and these with them.
        parent=body if front else group('RearBrake'+('L' if d>0 else 'R'))
        box('Caliper',caliper,(x+d*(h-.42),r+.25,z+(-.86 if front else .86)),(.26,.92,.34),.09)
parent=body
