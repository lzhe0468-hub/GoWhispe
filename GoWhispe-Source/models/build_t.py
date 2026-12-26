"""GW-05, the T: a two-wheeler with the rider inside one closed shell. Exports the game model.
blender --background --factory-startup --python build_t.py
The study it grew from, with its stills and paint tests, is 本地资料/研发/T-素模/cocoon.py. +Z forward, Y up, +X left, 0.001 per unit in the game.
Nodes the game uses: Front, Rear (turning wheels, origin on the axle), <End>Rim<style><side>, Shell (UV: x tail to nose,
y around from the keel over the left side), Canopy, NitroLine, NitroInner, Ledge, Cowl."""
import bpy,math,json
import numpy as np
from math import sin,cos,pi
from mathutils import Vector,Matrix
from pathlib import Path
here=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
xyz=lambda p:(p[0],-p[2],p[1])
def mat(name,rgb,rough=.5,metal=0,glow=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if glow:b.inputs['Emission Color'].default_value=(*rgb,1);b.inputs['Emission Strength'].default_value=glow
    return m
clay=mat('T shell',(.79,.80,.81),.3);dark=mat('T glass',(.012,.014,.017),.08);rubber=mat('T tyre',(.016,.017,.018),.72);arm=mat('T graphite',(.055,.057,.06),.42,.4)
metal=mat('T metal',(.80,.81,.83),.26,.9);spoke=mat('T spoke',(.55,.56,.58),.35,.6);face=mat('T wheel face',(.05,.052,.056),.45,.4)
beam=mat('T headlight',(1,.95,.88),.4,0,2.6);tail=mat('T tail light',(1,.10,.03),.4,0,2.2);line=mat('T nitro',(1,.16,.04),.4,0,1);ledge=mat('T cabin',(.018,.02,.023),.6);glow=tail
def group(name,p=(0,0,0),up=None):
    o=bpy.data.objects.new(name,None);scene.collection.objects.link(o);o.parent=up;o.location=xyz(p);return o
root=group('T');parent=root;off={}
def origin(o):
    v=Vector((0,0,0))
    while o:v+=o.location;o=o.parent
    return v
def mesh(name,m,vs,fs,uv=None):
    v0=origin(parent);me=bpy.data.meshes.new(name);me.from_pydata([Vector(xyz(v))-v0 for v in vs],[],fs);me.update();me.materials.append(m)
    if uv:
        l=me.uv_layers.new(name='UVMap')
        for f in me.polygons:
            for i in f.loop_indices:l.data[i].uv=uv[me.loops[i].vertex_index]
    for f in me.polygons:f.use_smooth=True
    o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);o.parent=parent
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    return o
def grid(name,m,rows,loop=False,uv=None):
    n=len(rows[0]);return mesh(name,m,[p for r in rows for p in r],[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(rows)-1) for i in range(n if loop else n-1)],[q for r in uv for q in r] if uv else None)
def tube(name,m,pts,r):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=2;c.use_fill_caps=True;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*xyz(q),1)
    c.materials.append(m);o=bpy.data.objects.new(name,c);scene.collection.objects.link(o);o.parent=root;return o
# ---- the shell: one surface S(z, a). a = 0 is the crown, pi the keel ----
Z=[-6.9,-6.0,-4.8,-3.0,-1.4,0.4,2.2]
def curve(v):
    at=np.array(Z);v=np.array(v,float);h=np.diff(at);n=len(at);A=np.eye(n);b=np.zeros(n)
    for i in range(1,n-1):A[i,i-1:i+2]=[h[i-1],2*(h[i-1]+h[i]),h[i]];b[i]=6*((v[i+1]-v[i])/h[i]-(v[i]-v[i-1])/h[i-1])
    M=np.linalg.solve(A,b)
    def f(z):
        z=min(at[-1],max(at[0],z));i=min(n-2,max(0,int(np.searchsorted(at,z))-1));a,c,H=at[i+1]-z,z-at[i],h[i]
        return float(M[i]*a**3/(6*H)+M[i+1]*c**3/(6*H)+(v[i]/H-M[i]*H/6)*a+(v[i+1]/H-M[i+1]*H/6)*c)
    return f
top =curve([4.62,4.58,4.72,5.14,5.42,5.46,5.42])
keel=curve([3.76,3.62,2.88,1.55,0.98,0.80,0.98])
wide=curve([1.00,1.20,1.48,1.78,1.99,2.08,1.99])
TAIL,NOSE,FULL,TIP=Z[0],6.55,.4,3.47      # FULL: the fullest section. From there to the nose each outline is one single arc, blunt as a drop of water
ease=lambda t:(lambda t:t*t*t*(t*(6*t-15)+10))(min(1,max(0,t)))
def section(z):
    """Half width, height of the middle, reach upwards and downwards."""
    if z<=FULL:T,K=top(z),keel(z);yc=K+(T-K)*.46;return wide(z),yc,T-yc,yc-K
    t=min(1,(z-FULL)/(NOSE-FULL));arc=lambda n:math.sqrt(max(0,1-t**n));T,K=top(FULL),keel(FULL);yc=TIP+(K+(T-K)*.46-TIP)*(1-ease(t))
    return wide(FULL)*arc(2.6),yc,max(0,TIP+(T-TIP)*arc(2.3)-yc),max(0,yc-TIP+(TIP-K)*(1-t**2.05)**.9)      # below, it clears the front wheel early, so nothing hangs over the tyre
def S(z,a,off=0):
    w,yc,up,dn=section(z);c,s=cos(a),sin(a);e=1-ease((z-1)/5.4);p=2/(2+.25*e)
    y=math.copysign(abs(c)**p,c);x=math.copysign(abs(s)**p,s)*(1-.24*e*max(0,y)**2)
    P=np.array([w*x,yc+(up if y>0 else dn)*y,z])
    if off:
        e=.01;u=np.array(S(min(NOSE-.01,z+e),a))-np.array(S(max(TAIL+.01,z-e),a));v=np.array(S(z,a+e))-np.array(S(z,a-e));n=np.cross(u,v);n/=np.linalg.norm(n)+1e-9
        if n@np.array([sin(a),cos(a),0])<0:n=-n
        P=P+n*off
    return tuple(P)
zs=[NOSE-(NOSE-TAIL)*(1-i/96)**2 for i in range(97)]
# The tail is one straight cut with a shallow dish and a single line of light. The dish closes the shell.
c=np.array([0,(top(TAIL)+keel(TAIL))/2,TAIL]);COLS=96;ring=[np.array(S(TAIL,-pi+2*pi*i/COLS)) for i in range(COLS+1)]
inner=lambda k,d:[tuple(c+(q-c)*k+np.array([0,0,d])) for q in ring]
shell=grid('Shell',clay,[[S(z,-pi+2*pi*i/COLS) for i in range(COLS+1)] for z in zs]+[inner(.93,-.012),inner(.91,.03),inner(.86,.42),inner(.002,.42)],uv=[[((z-TAIL)/(NOSE-TAIL),i/COLS) for i in range(COLS+1)] for z in zs]+[[(0,i/COLS) for i in range(COLS+1)]]*4)
grid('Tail dish',dark,[inner(k,d) for k,d in ((.90,.03),(.84,.22),(.4,.26),(.002,.26))])
tube('Tail light',glow,[(x,c[1]+.02,TAIL+.12) for x in np.linspace(-.74,.74,9)],.055)
# Belly: the lower shell in graphite, one line from under the nose to the tail. It takes the weight out of the side.
def low(s):return .30+.82*sin(pi*min(1,s*1.02))**.8
belly=grid('Belly',arm,[[S(-5.5+11.1*s,pi+low(s)*j/24*1.12,.018) for j in range(-24,25,2)] for s in np.linspace(0,1,72)])
# Canopy: a patch of the same surface. Its edge is where a gently bent sheet cuts the shell, so in front it is one round arc, like the visor of a helmet.
at_=[-2.0,-.2,1.8,4.0,6.1];sill=np.poly1d(np.polyfit(at_,[5.30,5.00,4.50,4.00,3.74],4))      # it sweeps up from the nose to the roof and leaves the back to the paint
crown=lambda z:section(z)[1:3]
def cross(lo,hi):
    f=lambda z:sum(crown(z))-sill(z);up=f(hi)>f(lo)
    for _ in range(60):
        m=(lo+hi)/2
        if (f(m)>0)==up:hi=m
        else:lo=m
    return (lo+hi)/2
z0,z1=cross(-3.2,-.6),cross(3.5,NOSE-.01);print('GLASS',round(z0,2),round(z1,2))
def reach(z):
    yc,up=crown(z);q=(2+.25*(1-ease((z-1)/5.4)))/2;return math.acos(min(1,max(0,(sill(z)-yc)/up))**q)
P=[(z,reach(z)) for z in [z0+(z1-z0)*(1-cos(pi*i/96))/2 for i in range(97)]]
grid('Canopy',dark,[[S(z,r*j/28,.03) for j in range(-28,29,2)] for z,r in P])
# The nose carries nothing: no lamp, no line, nothing that could read as a face. The round edge of the glass is its only drawing.
# Inside the canopy: a dark ledge under the edge of the glass, and the line that will show the nitro, filling from the tail.
inside=[grid('Ledge',ledge,[[S(z,d*(r+a),o) for a,o in ((-.015,.02),(-.03,-.10),(.10,-.20),(.9,-.22))] for z,r in P]) for d in (-1,1)]
# The nitrous line carries its position from tail to nose in the UV, so the game can fill it. One outside, one for the rider.
def ribbon(name,m,shift,o,w):
    at=lambda z,r,d,o:np.array(S(z,d*max(0,r+shift),o))
    for d in (-1,1):
        rows=[];L=len(P)-1
        for k,(z,r) in enumerate(P):
            c=at(z,r,d,o);n=at(z,r,d,o+.05)-c;n/=np.linalg.norm(n)+1e-9
            u=at(*P[k-1],d,o) if k else at(*P[1],d,o)*(-1,1,1);v=at(*P[k+1],d,o) if k<L else at(*P[k-1],d,o)*(-1,1,1)
            e=np.cross(n,v-u);e/=np.linalg.norm(e)+1e-9      # across the edge, so the two halves meet in one piece in front and behind
            rows.append([tuple(c+e*w*cos(t)+n*w*sin(t)) for t in np.linspace(0,pi,5)])
        grid(name,m,rows,uv=[[(k/L,t/4) for t in range(5)] for k in range(L+1)])
ribbon('NitroLine',line,.012,.030,.030);ribbon('NitroInner',line,-.07,-.10,.020)
rows=[]
for z,r in P:
    if z<.4:continue
    l,q=np.array(S(z,-(r+.05),-.12)),np.array(S(z,r+.05,-.12));rows.append([tuple(l+(q-l)*u-np.array([0,(.02+.44*min(1,(z1-z)/2.4))*(1-(2*u-1)**4),0])) for u in np.linspace(0,1,25)])
grid('Cowl',ledge,rows)
# ---- wheels: fat round tyres, a deep dark rim, a dished face with curved vanes ----
AXLES=((4.95,.82,1.80),(-4.8,1.08,2.0))   # z, half width, radius
def close(o):
    """Cap the open end and give thin sheets some body, so the wheel wells can be cut out."""
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    if o is belly:m=o.modifiers.new('s','SOLIDIFY');m.thickness=.05;m.offset=-1
close(shell);close(belly);well=mat('Well',(.01,.011,.012),.8)
for z,w,R in AXLES:
    parent=root
    # The well follows the tyre with an even gap, so the body closes tightly around it.
    q=[(-w-.13,.001),(-w-.13,R+.02),(-w+.05,R+.15),(w-.05,R+.15),(w+.13,R+.02),(w+.13,.001)]
    cut=grid('Cutter',well,[[(a,R+b*cos(k*pi/36),z+b*sin(k*pi/36)) for k in range(72)] for a,b in q],True);close(cut)
    cut.hide_render=True;cut.display_type='WIRE'
    for o in (shell,belly):
        m=o.modifiers.new('well','BOOLEAN');m.object=cut;m.operation='DIFFERENCE';m.solver='EXACT';m.material_mode='TRANSFER'
    parent=group('Front' if z>0 else 'Rear',(0,R,z));rim=R*.65;p=2/2.1      # round enough to roll onto its shoulder in a lean
    prof=[(math.copysign(abs(sin(t))**p,t)*w,rim+(R-rim)*max(0,cos(t))**p) for t in np.linspace(-pi/2,pi/2,19)]
    grid('Tyre',rubber,[[(a,R+b*cos(k*pi/36),z+b*sin(k*pi/36)) for k in range(72)] for a,b in prof],True)
    for d in (-1,1):
        turn=lambda prof,name,m:grid(name,m,[[(d*a,R+b*cos(k*pi/32),z+b*sin(k*pi/32)) for k in range(64)] for a,b in prof],True)
        turn([(w-.02,rim+.03),(w+.03,rim),(w+.03,rim-.05),(w-.02,rim-.08)],'Rim edge',metal)
        turn([(w-.02,rim-.08),(w-.30,rim-.14),(w-.34,rim-.20)],'Rim well',well)
        dish=lambda b:w-.34+.20*(1-(b/(rim-.18))**2)
        turn([(dish(b),b) for b in np.linspace(rim-.18,.001,8)],'Face',face)
        turn([(dish(.3),.30),(dish(.3)+.05,.27),(dish(.3)+.06,.001)],'Cap',metal)
        hub=parent
        def bars(n,sweep,wide,taper,inner,name):
            # Curved bars on the dished face. sweep: how far the outer end runs ahead.
            for j in range(n):
                rows=[]
                for t in np.linspace(0,1,10):
                    b=inner+(rim-.24-inner)*t;c=j*2*pi/n+sweep*t;h=wide*(1-taper*t)*(1 if taper<=0 else 1)/b
                    rows.append([(d*(dish(b)+o),R+b*cos(c+h*u),z+b*sin(c+h*u)) for u,o in ((-1,-.02),(-.8,.022),(0,.03),(.8,.022),(1,-.02))])
                grid(name,spoke,rows)
        g=parent
        for style,args in ((0,(9,.75,.045,-1.6,.42)),(1,(22,.0,.016,0,.30)),(2,(3,.55,.17,-.9,.30))):
            parent=group(('Front' if z>0 else 'Rear')+'Rim'+str(style)+('L' if d>0 else 'R'),(0,0,0),g);bars(*args,'Spoke')
        parent=g
parent=root
# A failed cut leaves the whole cutter behind as a lid over the wheel. Nothing of the body may hang near the road.
for o in (shell,belly):
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();y=min(v.co.z for v in e.vertices)
    print('CUT',o.name.split('.')[0],len(e.vertices),round(y,2));assert y>.6,'wheel well cut failed'
# ---- one blade per wheel, on the left only: broad where it leaves the belly, thin at the hub ----
def bend(a,b,c,d,n=18):
    a,b,c,d=map(np.array,(a,b,c,d));return [a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3 for t in np.linspace(0,1,n)]
def blade(name,path,tall,thick):
    rows=[];n=len(path)
    for i,p in enumerate(path):
        t=i/(n-1);q=path[min(n-1,i+1)]-path[max(0,i-1)];q/=np.linalg.norm(q);u=np.cross(q,(1,0,0));u/=np.linalg.norm(u);u=u if u[1]>0 else -u;v=np.cross(q,u)
        H=tall[0]+(tall[1]-tall[0])*t;W=thick[0]+(thick[1]-thick[0])*t;e=2/3.2
        rows.append([tuple(p+u*H*math.copysign(abs(sin(k*pi/12))**e,sin(k*pi/12))+v*W*math.copysign(abs(cos(k*pi/12))**e,cos(k*pi/12))) for k in range(24)])
    grid(name,arm,rows,True)
for (z,w,R),(a,b,c) in zip(AXLES,(((.95,1.75,1.5),(1.45,1.45,2.5),(1.04,1.6,4.0)),((1.0,1.9,-1.0),(1.62,1.65,-2.3),(1.30,1.75,-3.8)))):
    x=w+.13;blade('Arm',bend(a,b,c,(x-.06,R,z)),(.52,.30),(.24,.12))
    grid('Hub cover',arm,[[(x+q,R+e*cos(k*pi/20),z+e*sin(k*pi/20)) for k in range(40)] for q,e in ((-.40,.36),(.03,.36),(.09,.31),(.11,.001))],True)
    grid('Hub ring',metal,[[(x+q,R+e*cos(k*pi/20),z+e*sin(k*pi/20)) for k in range(40)] for q,e in ((.095,.22),(.12,.205),(.12,.17),(.09,.155))],True)

# ---- export: apply the cuts, then one mesh per parent and material so the game draws little ----
for o in [o for o in scene.objects if o.name.startswith('Cutter')]:o.hide_viewport=False
bpy.ops.object.select_all(action='DESELECT')
for o in list(scene.objects):
    if o.type in('MESH','CURVE'):o.select_set(True)
bpy.context.view_layer.objects.active=shell;bpy.ops.object.convert(target='MESH')
for o in (shell,belly):o.data.set_sharp_from_angle(angle=.7)      # a cut edge is a crease, not a soft shoulder
for o in [o for o in scene.objects if o.name.startswith('Cutter')]:bpy.data.objects.remove(o)
keep=('Shell','Canopy','NitroLine','NitroInner','Ledge','Cowl','Tail light')
sets={}
for o in scene.objects:
    if o.type!='MESH':continue
    n=o.name.split('.')[0];sets.setdefault((o.parent.name,n if n in keep else o.data.materials[0].name),[]).append(o)
for (up,key),group_ in sets.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in group_:o.select_set(True)
    bpy.context.view_layer.objects.active=group_[0]
    if len(group_)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=key if key in keep else up+' '+key.replace('T ','')
    print('PART',o.name,len(o.data.polygons),[m.name for m in o.data.materials])
low=[Vector(o.matrix_world@Vector(c)) for o in scene.objects if o.type=='MESH' for c in o.bound_box]
print('SIZE',[round(max(v[i] for v in low)-min(v[i] for v in low),2) for i in range(3)],round(min(v[2] for v in low),3))
# The curves of the shell, for paint that has to follow it.
json.dump({'tail':TAIL,'nose':NOSE,'glass':[[round(z,3),round(a,3)] for z,a in P]},open(here/'GW-05.json','w'))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'GW-05.blend'))
bpy.ops.export_scene.gltf(filepath=str(here/'GW-05.glb'),export_format='GLB',export_apply=True,export_yup=True)
