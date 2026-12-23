"""GW-02 GT body, run via build_formula.py -- GW-02. +Z in game is forward."""
paint=mat('Onyx black','121216',.48,.245)
shadow=mat('Satin graphite','242b35',.51,.32)
glass=mat('Privacy glass','101b2b',.36,.16)
trim=mat('Bright smoked aluminium','909aa5',.74,.27)
lamp=mat('Ice LED','eefbff',.07,.17,3.4)
stripeRed=mat('Racing scarlet','c40510',.32,.25)
cyan=mat('Torch red','dc0912',.28,.26,.09)
rear=mat('Ruby lens','7e0612',.42,.21)
red=mat('Red lightguide','ff1a18',.09,.22,2.2)
disc=mat('Brake rotor','454b52',.54,.42)
def line(name,m,pts,r,loop=False):
    cu=bpy.data.curves.new(name,'CURVE')
    cu.dimensions='3D';cu.resolution_u=5;cu.bevel_depth=r;cu.bevel_resolution=2;cu.use_fill_caps=True
    sp=cu.splines.new('POLY');sp.points.add(len(pts)-1);sp.use_cyclic_u=loop
    for p,v in zip(sp.points,pts):p.co=(*xyz(v),1)
    o=bpy.data.objects.new(name,cu);scene.collection.objects.link(o)
    o.parent=parent;o.location-=parent.location;cu.materials.append(m)
    return o
def spline(pts,n=6):
    data=[Vector(p) for p in pts]
    pp=[data[0]]+data+[data[-1]]
    samples=[]
    for a,b,c,d in zip(pp,pp[1:],pp[2:],pp[3:]):
        for i in range(n):
            t=i/n
            samples.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)))
    return samples+[pts[-1]]
def grid(name,m,rows,closed=False,cap=False,reverse=False):
    N=len(rows[0]);vs=sum(rows,[]);fs=[]
    for j in range(1,len(rows)):
        for i in range(N if closed else N-1):
            k=j*N+i;l=j*N+(i+1)%N
            fs.append((k-N,l-N,l,k))
    if cap:fs.extend([tuple(reversed(range(N))),tuple(range(len(vs)-N,len(vs)))])
    if reverse:fs=[tuple(reversed(f)) for f in fs]
    return mesh(name,m,vs,fs)
def gauss(u):return math.exp(-u*u)
def width(z):return 4.61+.39*gauss((z+6.52)/2.53)+.26*gauss((z-6.31)/2.55)-(.69 if z<0 else .47)*max(0,(abs(z)-8.35)/2.35)**2
def deck(z):return 3.925+.19*gauss((z+7)/3.4)-.088*max(0,z-1)-.049*max(0,z-7.87)**2-.057*max(0,-z-8.72)**2
def shoulder(z):return 3.72+.56*gauss((z+6.64)/2.65)+.418*gauss((z-6.24)/2.34)+.36*gauss((z-7.80)/2.47)-.045*max(0,z-7.93)**2-.09*max(0,-z-8.5)**2
axles=[-6.54,6.39]
def arch(z):
    u=min(abs(z-a) for a in axles)
    if u<=2.045:return 1.81+math.sqrt(max(0,2.045**2-u*u))
    return max(.57,1.81-(u-2.045)*5.35)
def profile(z):
    w=width(z);c=deck(z);h=shoulder(z);lo=arch(z);rise=(lo-.57)/3.285
    ramp=min(1,max(0,(z-5.8)/3.9));ramp=ramp*ramp*(3-2*ramp)
    q=w-.18+.19*rise
    # Top sheet to sill. Section stations converge to the rolled edge around the tyre.
    section=[(0,c),(.29*w,c-.025-.064*gauss((z-8.1)/2.61)),(.51*w,c-.088-.064*gauss((z-8.1)/2.61)),(.608*w,c-.146),(.64*w,c-.139+.242*gauss((z-6.48)/1.92)),
        ((.72-.019*ramp)*w,.48*c+.52*h-.055+.135*gauss((z-6.48)/1.92)+ramp*.16*(h-c)),((.81-.032*ramp)*w,h-.032-.057*ramp),(.865*w,h),(.933*w,h-.047-.038*ramp),
        (.976*w,h-.132),(w,h-(h-lo)*.195),(w-.026,h-(h-lo)*.27),
        (w-.136+.11*rise,h-(h-lo)*.54),(q-.091+.055*rise,h-(h-lo)*.81),
        (q-.036,h-(h-lo)*.949),(q,lo),(q-.071,lo-.027),(3.82,lo-.048),(3.195,min(lo-.049,c-.254)),(2.67,.57),(0,.57)]
    if z>1.9:
        a=min(1,(z-1.9)/3.65)
        a=a*a*(3-2*a)
        # A continuous crown with a shallow crest over the front axle.
        top=[3.81,3.76,3.72,3.76,3.81,3.92,4.015,4.06,4.04,3.998]
        edge=[2.48,2.49,2.57,2.65,2.73,2.86,2.99,3.01,2.94,2.76]
        for k,(hi,end) in enumerate(zip(top,edge)):
            x,y=section[k]
            u=max(0,(z-6.08)/4.54)
            ht=hi-(hi-end)*u**1.8
            section[k]=(x,y+a*(ht-y))
        for k,target in [(10,2.55),(11,2.36)]:
            x,y=section[k]
            crown=section[9][1]
            f=(crown-target)/(crown-.57)
            t=min(1,max(0,(z-7.1)/3.52))
            y2=crown-(crown-lo)*((.18 if k==10 else .29)*(1-t)+t*f)
            section[k]=(x,y+a*(y2-y))
        for k,f in [(12,.54),(13,.81),(14,.949)]:
            x,y=section[k]
            section[k]=(x,y+a*(crown-(crown-lo)*f-y))
    return section
zs=sorted(set([-10.44,10.62]+[i*.125 for i in range(-83,85)]+[a+s*2.045*sin(i*pi/48) for a in axles for s in [-1,1] for i in range(25)]+[a+s*u for a in axles for s in [-1,1] for u in [2.085,2.16,2.23,2.28]]))
def endZ(x,y):
    return 11.34-.036*x*x-.00128*x**4-.105*(y-1.53)**2-.24*max(0,y-2.03)**2
def skin(x,y,z):
    # Spread plan-view curvature over the upper wing without moving the wheel opening.
    v=min(1,max(0,(y-1.85)/.85))
    if z<=8.66 and y<=arch(z)+.001:return (x,y,z)
    # Outer flank starts later so the skin never folds over the arch lip.
    o=min(1,max(0,(abs(x)-2.6)/1.6));o=o*o*(3-2*o)
    start=8.66-(2.57-2.11*o)*v
    t=min(1,max(0,(z-start)/(10.62-start)))
    return (x,y,z+t*t*(2-t)*(endZ(x,min(3.01,y))-10.62))
rows=[]
for z in zs:
    sec=profile(z)
    rows.append([skin(x,y,z) for x,y in sec]+[skin(-x,y,z) for x,y in reversed(sec[1:-1])])
grid('Continuous shoulder and rolled arches',paint,rows,True)
tail=mesh('Tail closure',paint,rows[0],[tuple(range(len(rows[0])))],False)
# A single polygon has no inside: face it rearwards explicitly (+Y in Blender).
if tail.data.polygons[0].normal.y<0:tail.data.flip_normals()
# Transverse bumper skin follows the bonnet lip and slopes back at the chin.
rows=[]
sec=profile(10.62)
for i in range(9):
    x0,y0=sec[i];x1,y1=sec[i+1]
    for j in range(6):
        t=j/6
        x=x0*(1-t)+x1*t;y=y0*(1-t)+y1*t
        rows.append([(x, .55+(y-.55)*k/12,endZ(x,.55+(y-.55)*k/12)) for k in range(13)])
x,y=sec[9]
rows.append([(x,.55+(y-.55)*k/12,endZ(x,.55+(y-.55)*k/12)) for k in range(13)])
for d in [-1,1]:
    grid('Split prow',paint,[[(d*x,y,z) for x,y,z in r] for r in rows],reverse=d<0)
    # Close shoulder flank with a narrow taper back into the fender.
    boundary=[]
    for y in sorted(set([.55+(sec[9][1]-.55)*k/12 for k in range(13)]+[h for _,h in sec[9:16]])):

        for j in range(9,15):
            a,b=sec[j];c,e=sec[j+1]
            if y>=e:break
        x=a+(c-a)*min(1,max(0,(b-y)/(b-e)))
        boundary.append([skin(d*x,y,10.62),skin(d*sec[9][0],y,10.62)])
    grid('Bumper return',paint,boundary,reverse=d>0)

# Glazed fastback loft with an inset roof and narrow body-coloured window frame.
cabin=spline([(-9.06,2.57,3.64,4.065),(-8.01,3.12,3.54,4.39),(-6.66,3.49,3.52,4.94),(-5.13,3.69,3.48,5.548),(-3.56,3.77,3.47,5.932),(-2.21,3.78,3.46,6.014),(-1.03,3.74,3.46,5.856),(.04,3.68,3.45,5.36),(1.39,3.59,3.44,4.537),(2.46,3.33,3.45,3.86)],9)
def cab(z):
    for a,b in zip(cabin,cabin[1:]):
        if z<=b[0]:
            t=(z-a[0])/(b[0]-a[0])
            return [a[k]*(1-t)+b[k]*t for k in range(1,4)]
    return cabin[-1][1:]
def cabinPoint(z,u,extra=0):
    w,low,hi=cab(z)
    # u ranges from the bottom to the roof centre
    f=1-(1-u)**3.4
    return (w*(1-.247*f-.753*u**3.5)+extra,low+(hi-low)*f,z)
can=[]
for z,w,low,hi in cabin:
    half=[cabinPoint(z,i/24) for i in range(25)]
    can.append(half+[(-x,y,z) for x,y,z in reversed(half[:-1])])
grid('Swept roof and C pillars',paint,can,True,True)
# Twin stripes follow the same stations as the body panels.
for sign in [-1,1]:
    for left,right in [(.115,.935),(.992,1.028)]:
        for stations in [[z for z in zs if z>=2.375],[z for z in zs if z<=-9.125]]:
            bands=[]
            for z in stations:
                (_,h),(w,b)=profile(z)[:2]
                bands.append([skin(sign*x,h+(b-h)*x/w+.012,z) for x in [left+(right-left)*i/6 for i in range(7)]])
            grid('Le Mans stripes',stripeRed,bands,reverse=sign<0)
        bands=[]
        for z,w,low,high in cabin:
            if -4.62<z<-1.27:
                row=[]
                for x in [left+(right-left)*i/6 for i in range(7)]:
                    for j in range(24):
                        p=cabinPoint(z,j/24);q=cabinPoint(z,(j+1)/24)
                        if q[0]<=x<=p[0]:break
                    row.append((sign*x,p[1]+(q[1]-p[1])*(p[0]-x)/(p[0]-q[0])+.013,z))
                bands.append(row)
        grid('Roof stripes',stripeRed,bands,reverse=sign<0)
# Conformal glazing: each patch samples the actual roof profile.
for d in [-1,1]:
    def mirror(p):return (d*p[0],p[1],p[2])
    def path(pts):return [mirror(p) for p in pts]
    side=[]
    for z,base,top in spline([(-7.04,4.2,4.22),(-6.63,4.152,4.49),(-5.49,4.091,5.054),(-4.1,4.043,5.487),(-2.56,4.023,5.696),(-1.4,4.015,5.64),(-.59,4.005,5.353),(.43,3.995,4.821),(1.49,3.988,4.128),(1.56,3.99,4.01)],8):
        w,lo,hi=cab(z)
        def windowPoint(h):
            u=1-max(.001,(hi-h)/(hi-lo))**(1/3.4)
            return mirror(cabinPoint(z,u,.036))
        side.append([windowPoint(base+(top-base)*i/12) for i in range(13)])
    grid('Frameless side glass',glass,side,reverse=d<0)
    edge=[r[0] for r in side]+[r[-1] for r in reversed(side)]
    line('Daylight opening',shadow,edge,.038,True)
    line('Waist trim',trim,[r[0] for r in side],.022)
    line('Quarter light',black,side[19],.054)
    for back in [False,True]:
        panes=[]
        for i in range(31):
            s=i/30
            z=(-8.39+3.75*s) if back else (2.27-3.52*s)
            u=.31+.125*s if not back else .4+.072*s
            row=[]
            for j in range(25):
                v=j/24
                xx,yy,zz=cabinPoint(z,u+v*(1-u))
                row.append(mirror((xx+.027*(1-v),yy+.019,zz)))
            panes.append(row)
        grid('Rear glass' if back else 'Windshield',glass,panes,reverse=(d>0)==back)
        line('Glass seal',black,[r[0] for r in panes],.031)
        line('Roof seal',black,panes[-1],.026)
    # Individual side detailing
    for a in axles:
        edge=[]
        for z in zs:
            if abs(z-a)<2.28:
                x,y=profile(z)[15];edge.append((d*x,y,z))
        line('Rolled arch bead',shadow,edge,.04)
        oval('Wheel well',dark,(d*3.139,1.75,a),(.084,1.491,1.942))
    def sideX(h,z):
        sec=profile(z)
        for j in range(8,15):
            x,a=sec[j];y,b=sec[j+1]
            if h>=b:return x+(y-x)*max(0,(a-h)/max(.001,a-b))
        return sec[15][0]
    seam=spline([(-4.14,3.711),(-4.15,3.35),(-4.03,2.24),(-3.45,1.07),(-2.61,.898),(1.48,.875),(2.28,1.17),(2.41,2.66),(2.17,3.57),(1.6,3.699)])
    line('Door shut line',black,[(d*(sideX(h,z)+.012),h,z) for z,h in seam],.019)
    box('Flush handle',shadow,(d*(sideX(3.2,-3.22)+.022),3.2,-3.22),(.094,.119,.85),.052)
    box('Handle blade',trim,(d*(sideX(3.2,-3.22)+.072),3.22,-3.22),(.03,.033,.64),.012)
    rod(black,*path([(3.51,3.81,.74),(4.63,4.13,.51)]),.085)
    oval('Mirror shell',paint,(d*4.81,4.189,.52),(.59,.211,.33))
    oval('Mirror insert',glass,(d*4.81,4.176,.313),(.48,.148,.14))
    # Side gill and strakes
    pts=[(d*(sideX(h,z)+.035),h,z) for z,h in [(2.53,3.09),(3.86,3.19),(3.62,2.04),(3.39,2.01),(2.61,2.92)]]
    mesh('Side extractor',dark,pts,[tuple(range(5)),tuple(reversed(range(5)))],False)
    for i in range(2):
        h=2.94-i*.2
        line('Extractor trim',trim,path([(sideX(h,z)+.053,h,z) for z in [2.82+.18*i,3.31,3.78-.05*i]]),.026)
    # Slim longitudinal hood creases
    seam=[]
    for z in zs:
        if 2.3<z<=10.62:
            x,y=profile(z)[3]
            seam.append(skin(d*x,y+.012,z))
    line('Hood seam',shadow,seam,.016)

# Bumper masks in the transverse plane. Stack rounded rings for recessed fascias.
def panel(name,m,cx,cy,z,w,h,taper=0,exp=.57,slant=0,depth=.092):
    rows=[]
    for off,k in [(-depth,1),(-.016,1),(0,.956)]:
        row=[]
        for i in range(64):
            a=i*pi/32
            x=math.copysign(abs(cos(a))**exp,cos(a))
            y=math.copysign(abs(sin(a))**exp,sin(a))
            row.append((cx+w*k*x*(1+taper*y),cy+h*k*y+slant*x,z+math.copysign(1,z)*off))
        rows.append(row)
    grid(name,m,rows,True,True)
# Recessed paired side ducts, low contrast guide vanes, narrow swept lighting.
def fascia(name,m,d,pts,offset):
    def point(x,y):return (d*x,y,endZ(x,y)+offset)
    rows=[]
    for a,b in zip(pts,pts[1:]):
        for j in range(6):
            x,lo,hi=[u+(v-u)*j/6 for u,v in zip(a,b)]
            rows.append([point(x,lo+(hi-lo)*k/7) for k in range(8)])
    x,lo,hi=pts[-1]
    rows.append([point(x,lo+(hi-lo)*k/7) for k in range(8)])
    grid(name,m,rows,reverse=d<0)
    return [r[0] for r in rows]+[r[-1] for r in reversed(rows)]
for d in [-1,1]:
    def surround(name,outline,material,rim,weight,closed=True):
        edge=fascia(name,material,d,spline(outline,5),.027)
        line(name+' bevel',rim,edge,weight,closed)
    def strip(points,r,m,depth=.065):
        line('Swept blade',m,[(d*x,y,endZ(x,y)+depth) for x,y in spline(points,8)],r)
    mouth=[(0,.746,1.92),(.96,.75,1.88),(1.63,.753,1.81),(1.84,.76,1.68),(2.19,.78,1.22),(2.36,.84,1.02),(2.37,.91,.925)]
    surround('Radiator core',mouth,dark,shadow,.047,False)
    for i,w in enumerate([2.34,2.19,2.06,1.88]):
        h=.952+.239*i
        strip([(0,h),(w*.51,h-.006),(w,h-.043)],.027,black)
    for i in range(1,14):
        x=i*.158
        strip([(x,.79+.055*(x/2)**4),(x,1.29),(x,1.88-.07*(x/1.7)**2-1.26*max(0,x-1.68))],.012,black,.041)
    duct=[(2.54,.876,.90),(2.72,.80,1.18),(3.21,.823,1.578),(3.68,.917,1.761),(3.895,1.08,1.76),(3.937,1.44,1.691),(3.93,1.58,1.59)]
    surround('Brake duct',duct,dark,black,.035)
    strip([(2.86,1.02),(3.38,1.13),(3.86,1.256)],.035,shadow)
    lens=[(1.92,2.14,2.155),(2.21,2.011,2.265),(2.75,2.042,2.463),(3.32,2.148,2.688),(3.77,2.345,2.794),(3.98,2.628,2.748),(4,2.69,2.702)]
    surround('Smoked lamp pocket',lens,glass,black,.032)
    strip([(2.07,2.164),(2.46,2.289),(3.14,2.547),(3.66,2.712),(3.93,2.715)],.035,lamp,.085)
    strip([(2.24,2.059),(2.72,2.097),(3.25,2.196),(3.57,2.311)],.014,trim)
    for cx,cy,r in [(3.264,2.402,.166),(2.79,2.249,.108)]:
        def ring(rad,depth):
            return [(d*x,y,endZ(x,y)+depth) for x,y in [(cx+rad*cos(j*pi/20),cy+rad*sin(j*pi/20)) for j in range(40)]]
        grid('Projector barrel',black,[ring(r,.035),ring(r,.12),ring(.78*r,.137)],True,reverse=d<0)
        line('Optical bezel',trim,ring(r,.125),.019,True)
        line('Halo',lamp,ring(.69*r,.143),.014,True)
        grid('Projector lens',glass,[ring(.77*r,.138),ring(.52*r,.17),ring(.003,.187)],True,reverse=d<0)
    for i in range(4):
        rows=[]
        for k in range(21):
            u=k/20
            x=1.34+.077*i+u*(.97-.067*i)
            row=[]
            for j in range(4):
                z=5.02+i*.521-.286*u+j*.071*(.26+.74*sin(pi*u)**.45)
                sec=profile(z)
                for (a,b),(c,e) in zip(sec,sec[1:]):
                    if a<=x<=c:break
                row.append(skin(d*x,b+(e-b)*(x-a)/(c-a)+.021,z))
            rows.append(row)
        grid('Bonnet vent',dark,rows,reverse=d<0)
        line('Louvre',shadow,[r[-1] for r in rows],.024)
    pts=[]
    for j in range(15):
        u=j/14;z=-10.44+u*1.09;h=3.092+.17*u
        pts.append((d*(sideX(h,z)+.027),h,z))
    line('Wrap lens',black,pts,.104)
    line('Wrap guide',red,[(x+d*.078,y+.035,z) for x,y,z in pts[:-2]],.034)
    panel('Tail bezel',black,d*2.619,3.003,-10.518,1.448,.238,.04,.59,d*.083)
    panel('Ruby inset',rear,d*2.619,3.003,-10.535,1.37,.176,.04,.58,d*.083)
    line('Blade tail lamp',red,[(d*x,y,-10.57) for x,y in [(1.42,3.002),(3.9,3.154),(3.624,2.953),(2.43,2.94)]],.043)
    panel('Rear outlet',black,d*3.31,1.184,-10.528,.715,.367,.04,.6,d*.04)
    panel('Tailpipe lip',trim,d*3.31,1.184,-10.562,.578,.246,.04,.69,d*.04)
    panel('Tailpipe',dark,d*3.31,1.184,-10.594,.506,.19,.04,.69,d*.04)
panel('Rear valance',shadow,0,1.082,-10.49,2.59,.526,-.19,.47)
panel('Number panel',black,0,2.19,-10.483,1.34,.399,0,.34)
for x in [-.91,-.73,-.55]:line('Three cuts',cyan,[(x,2.03,-10.499),(x+.17,2.35,-10.499)],.032)
box('Plaque',trim,(.45,2.18,-10.504),(1.02,.059,.033),.013)
for i in range(3):
    parent=group(['Nose0','NoseWing','Nose2'][i])
    span=4.12+.089*i
    lip=[]
    for k in range(-54,55):
        x=k*span/54
        z=endZ(x,.58)+.139+.105*i
        lip.append([(x,.43,9.27),(x,.427,z-.06),(x,.468,z),(x,.564,z-.019),(x,.624,z-.15),(x,.635,9.27)])
    grid('Double swept splitter',black,lip,True,True)
    if i>0:
        for d in [-1,1]:
            line('Cold edge',cyan,[(d*x,.524,endZ(x,.58)+.136+.105*i) for x in [1.3+.068*k for k in range(41)]],.019)
    if i==2:
        for d in [-1,1]:foil('Corner flick',shadow,(d*3.93,.73,10.48),.98,.96,.124,.09,.11)
    parent=group('Pod'+str(i))
    for d in [-1,1]:
        loft('Sill blade',shadow,[(z,.24+.092*i,.431,.68+(i*.063 if z<0 else 0),d*(4.43+.16*abs(z/4)**2)) for z in [-4.19,-3.81,-2.94,1,3.59,4.08]],ex=.42)
        if i>0:line('Sill inlay',cyan,[(d*(4.69+.092*i+.16*abs(z/4)**2),.57,z) for z in [-3.98,-3.25,-2.14,0,2.1,3.94]],.024)
    parent=group(['Tail0','RearWing','Tail2'][i],(0,3.916,-10.01))
    foil('Active ducktail',paint if i<2 else shadow,(0,3.933,-10.153),6.65+.41*i,.56+.19*i,.095+.063*i,-.115,-.106)
    if i==2:line('Gurney edge',black,[(x,4.138-.106*(x/3.7)**2,-10.613+.115*(x/3.7)**2) for x in range(-3,4)],.051)
    if i:
        parent=group('Floor'+str(i))
        for j in range(-i-1,i+2):
            box('Diffuser fence',black,(j*.696,.604,-10.11),(.064,.44,.91+.173*i),.022).rotation_euler.x=.143
# Thin sidewall tyres, machined split five-spokes and inset discs.
for d in [-1,1]:
    for front in [True,False]:
        r=1.819;z=axles[int(front)];x=d*(4.011 if front else 4.118);h=.733
        parent=group(('Front' if front else 'Rear')+('L' if d>0 else 'R'),(x,r,z))
        def spin(name,m,profile):
            rows=[]
            for a,b in profile+[profile[0]]:
                rows.append([(x+d*a,r+b*cos(k*pi/40),z+b*sin(k*pi/40)) for k in range(80)])
            grid(name,m,rows,True,reverse=d<0)
        spin('Sport tyre',rubber,[(h,1.349),(h+.012,1.565),(h-.036,1.703),(h-.109,1.787),(h-.184,r),(-h+.227,r),(-h+.115,1.685),(-h+.115,1.343)])
        spin('Barrel',shadow,[(h-.053,1.433),(h+.025,1.412),(h+.025,1.311),(-h,1.311),(-h,1.411)])
        spin('Diamond cut lip',trim,[(h+.033,1.431),(h+.04,1.396),(h+.016,1.387),(h+.005,1.43)])
        spin('Vented rotor',disc,[(h-.22,1.137),(h-.27,1.17),(h-.34,1.082),(h-.34,.097),(h-.22,.097)])
        spin('Rotor track',silver,[(h-.216,1.108),(h-.211,1.081),(h-.231,1.083)])
        for j in range(5):
            a=j*2*pi/5
            for k in [-1,1]:
                def wp(rad,da,dep):return (x+d*(h+dep),r+rad*cos(a+da*k),z+rad*sin(a+da*k))
                rows=[]
                for radius,w,ang,dep in [(.23,.315,.16,-.092),(.676,.088,.094,.053),(1.37,.047,.231,.011)]:
                    rows.append([wp(radius,ang+s*w,dep+f) for s,f in [(-1,0),(1,0),(1,-.128),(-1,-.128)]])
                grid('Fork spoke',trim,rows,True,True)
            rod(silver,(x+d*(h-.115),r+.239*cos(a),z+.239*sin(a)),(x+d*(h+.027),r+.239*cos(a),z+.239*sin(a)),.046)
        rod(black,(x+d*(h-.285),r,z),(x+d*(h+.012),r,z),.311)
        rod(trim,(x+d*h,r,z),(x+d*(h+.043),r,z),.162)
        rod(black,(x+d*(h+.04),r,z),(x+d*(h+.055),r,z),.132)
        parent=body
        box('Fixed caliper',cyan,(x+d*(h-.297),r,z+(-.93 if front else .93)),(.256,.87,.298),.118)
