"""Blender --background --factory-startup --python build_formula.py -- GW-01 (or GW-02)."""
import bpy,bmesh,math
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.001
def mat(name,hexcode,metal=.2,rough=.3,emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    rgb=tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    m.diffuse_color=rgb
    bs=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',rgb),('Metallic',metal),('Roughness',rough),('Emission Color',rgb),('Emission Strength',emit)]:
        bs.inputs[k].default_value=v
    return m
paint=mat('Solar flare','ff4615',.38,.23)
black=mat('Graphite','181c28',.55,.32)
dark=mat('Inlet','070910',.02,.62)
silver=mat('Machined titanium','a1b1c6',.83,.21)
white=mat('Ice pearl','eef7ff',.26,.21)
rubber=mat('Slick','11131b',.02,.77)
cyan=mat('Ion edge','13fafa',.18,.22,.85)
glass=mat('Reflective visor','115280',.78,.12)
red=mat('Rain LED','ff1537',0,.2,3)
gold=mat('Amber','ffb324',.46,.24)
def xyz(p):return Vector((p[0],-p[2],p[1]))
def group(name,p=(0,0,0)):
    ob=bpy.data.objects.new(name,None)
    ob.empty_display_size=.3
    scene.collection.objects.link(ob)
    ob.location=xyz(p)
    return ob
body=group('Monocoque')
parent=body
def finish(o,name,m,smooth=True):
    o.name=name
    o.parent=parent
    o.location-=parent.location
    o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons:f.use_smooth=True
    return o
def mesh(name,m,verts,faces,smooth=True):
    data=bpy.data.meshes.new(name)
    data.from_pydata([xyz(v) for v in verts],[],faces)
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data);bm.free()
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o)
    return finish(o,name,m,smooth)
def box(name,m,p,d,b=.04):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p))
    o=bpy.context.object
    o.dimensions=(d[0],d[2],d[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if b:
        bev=o.modifiers.new('Edge radius','BEVEL');bev.width=b;bev.segments=3;bev.harden_normals=True
        o.modifiers.new('Surface normals','WEIGHTED_NORMAL')
    return finish(o,name,m,False)
def oval(name,m,p,d):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=xyz(p))
    o=bpy.context.object;o.scale=d[0],d[2],d[1]
    return finish(o,name,m)
def rod(m,a,b,r,name='Link'):
    a,b=xyz(a),xyz(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=(a-b).length,location=(a+b)/2)
    o=bpy.context.object;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return finish(o,name,m)
def rail(m,path,r,name='Pinstripe'):
    for a,b in zip(path,path[1:]):rod(m,a,b,r,name)
def loft(name,m,rows,n=24,ex=.64):
    # Stations along the spine: longitudinal coordinate, half beam, floor, crown, lateral centre
    vs=[];fs=[]
    def powr(a):return math.copysign(abs(a)**ex,a)
    for j,(z,w,lo,hi,*x) in enumerate(rows):
        for i in range(n):
            a=2*pi*i/n
            vs.append(((x or [0])[0]+w*powr(cos(a)),(lo+hi+(hi-lo)*powr(sin(a)))/2,z))
            k=j*n+i;t=j*n+(i+1)%n
            if j:fs.append((k,t,t-n,k-n))
    fs.extend([tuple(range(n)),tuple(range(len(vs)-n,len(vs)))])
    return mesh(name,m,vs,fs)
def foil(name,m,p,width,chord,h,sweep,dihedral=0):
    x,y,z=p;vs=[];fs=[]
    profile=[(1,0),(.87,.32),(.42,.65),(-.48,.88),(-1,1),(-.94,.33),(-.2,-.36),(.52,-.5),(.91,-.32)]
    n=len(profile)
    for j,u in enumerate([-1,-.85,-.56,-.27,0,.27,.56,.85,1]):
        for i,(v,t) in enumerate(profile):
            vs.append((x+u*width*.5,y+t*h+dihedral*u*u,z+v*chord*.5-sweep*u*u))
            k=j*n+i;l=j*n+(i+1)%n
            if j:fs.append((k,l,l-n,k-n))
    fs.extend([tuple(range(n)),tuple(range(8*n,9*n))])
    mesh(name,m,vs,fs)
import sys
proto='GW-02' in sys.argv
model='GW-02' if proto else 'GW-01'
if proto:
    exec(compile((out/'gt.py').read_text(encoding='utf8'),'gt.py','exec'))
else:
    loft('Venturi floor',black,[(-9,3.4,.58,1.1),(-6,3.8,.31,.72),(-3,4.32,.29,.56),(1,4.35,.29,.54),(3.5,3.7,.32,.61),(4.3,1.3,.4,.8)],ex=.3)
    loft('Survival cell',paint,[(-8.2,1,.9,2.1),(-6,1.24,.6,2.45),(-3,1.72,.48,3.23),(-1,1.87,.49,3.44),(1.4,1.78,.52,3.19),(3,1.42,.66,2.95),(4.5,1.06,.97,2.67),(6.7,.81,1,2.09),(9.5,.53,.87,1.45),(10.4,.47,.78,1.24),(10.8,.35,.74,1.04)])
    loft('Cowl',black,[(-8.1,.61,1.88,2.3),(-5,1.1,1.58,3.32),(-3.6,1.23,2.1,4.31),(-2.7,1.28,2.56,5.44),(-2.1,1.19,2.97,5.58),(-1.92,1.02,3,5.46)])
    oval('Airbox',dark,(0,4.81,-1.89),(.8,.54,.16))
    rail(paint,[(0,5.54,-2.26),(0,5.37,-2.71),(0,4.28,-3.65),(0,3.36,-5.03),(0,2.44,-7.65)],.105)
    oval('Cockpit rim',black,(0,3.26,.08),(1.62,.36,2.38))
    oval('Cockpit well',dark,(0,3.48,.12),(1.39,.23,1.95))
    for d in [-1,1]:
        def path(pts):return [(x*d,y,z) for x,y,z in pts]
        rod(black,*path([(1.62,3.04,1.68),(2.69,3.49,1.38)]),.055)
        box('Mirror',paint,(d*2.7,3.51,1.46),(.76,.33,.41),.14)
        box('Glass',glass,(d*2.7,3.51,1.25),(.59,.21,.04),.018)
        for axle in [6.36,-6.86]:
            for h in [1.06,1.96]:
                for dz in [-1.37,1.35]:
                    rod(black,*path([(.5,h,axle+dz),(4.76,h*.74+.42,axle)]),.096,'Wishbone')
            rod(silver,*path([(1,2.15,axle+.38),(4.68,1.03,axle)]),.063,'Pushrod')
        rail(white,path([(.31,1.24,10.17),(.43,1.49,9.13),(.58,2.08,6.34),(.86,2.62,4.12),(1.2,2.83,2.96)]),.068)
    # One continuous swept arch. Parallel transport avoids twisting at the crown.
    def sweep(name,m,controls,flatten=1):
        controls=[Vector(p) for p in controls]
        pts=[controls[0]]+controls+[controls[-1]]
        samples=[]
        for j in range(1,len(pts)-2):
            a,b,c,d=pts[j-1:j+3]
            for k in range(8):
                u=k/8
                samples.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3))
        samples.append(controls[-1])
        vs=[];fs=[];n=16
        axis=Vector((1,0,0))
        for i,p in enumerate(samples):
            t=(samples[min(i+1,len(samples)-1)]-samples[max(0,i-1)]).to_3d().normalized()
            axis=(axis-t*axis.dot(t)).normalized()
            other=t.cross(axis)
            for k in range(n):
                angle=2*pi*k/n
                vs.append(tuple(p.to_3d()+p[3]*(axis*cos(angle)*flatten+other*sin(angle))))
                a=i*n+k;b=i*n+(k+1)%n
                if i:fs.append((a,b,b-n,a-n))
        fs.extend([tuple(range(n)),tuple(range(len(vs)-n,len(vs)))])
        mesh(name,m,vs,fs)
    arc=[(1.15,3.04,-1.62,.218),(1.28,3.48,-1.55,.151),(1.38,4.08,-1.41,.102),(1.46,4.75,-1.21,.09),(1.515,5.03,-.88,.087),(1.55,5.11,-.24,.084),(1.51,5.07,.61,.083),(1.31,4.99,1.36,.083),(.98,4.89,1.82,.084),(.52,4.82,2.13,.087)]
    sweep('Halo continuous rim',black,arc+[(0,4.8,2.24,.093)]+[(-x,y,z,r) for x,y,z,r in reversed(arc)])
    sweep('Halo swept keel',black,[(0,2.81,2.78,.194),(0,3.14,2.65,.148),(0,3.49,2.5,.096),(0,4.19,2.31,.082),(0,4.62,2.24,.086),(0,4.8,2.24,.121)],.69)
    for d in [-1,1]:
        sweep('Halo shoulder fairing',paint,[(d*1.12,2.94,-1.62,.259),(d*1.21,3.31,-1.58,.216),(d*1.29,3.56,-1.53,.154),(d*1.32,3.69,-1.5,.119)])
    parent=group('Helmet',(0,4.21,-.49))
    oval('Shell',white,(0,4.16,-.49),(1.05,1.13,1.16))
    oval('Seal',black,(0,4.27,-.18),(1.096,.61,1.04))
    oval('Visor',glass,(0,4.31,-.11),(1.09,.48,1.04))
    oval('Crown',cyan,(0,5.02,-.54),(.77,.36,.87))
    for d in [-1,1]:rod(paint,(d*.98,4.24,-.32),(d*1.118,4.24,-.32),.22)
    
    
    # Interchangeable pod shells. Keep mirrors and pushrods on the tub.
    parent=group('Pod1')
    for d in [-1,1]:
        loft('Undercut sidepod',white,[(z,w,a,b,d*x) for z,w,a,b,x in [
          (-6.8,.37,.72,1.62,1.75),(-5,.73,.53,2.01,2.01),(-3.35,1.15,.52,2.46,2.56),(-1.42,1.26,.66,2.87,2.79),(.68,1.29,.89,2.93,2.84),(1.88,1.19,1.19,2.73,2.8),(2.18,1.01,1.61,2.66,2.77)]])
        loft('Intake',dark,[(2.16,.99,1.65,2.59,d*2.79),(2.24,.92,1.71,2.54,d*2.79)],ex=.47)
        rail(paint,path([(1.83,2.6,2.22),(2.4,2.77,2.09),(3.63,2.72,1.93),(3.99,2.49,1.7),(4.12,2.15,.69),(4.04,1.98,-1.35),(3.66,1.35,-3.56),(2.7,1.09,-5.13)]),.11)
        rail(cyan,path([(4.27,.48,1.4),(4.26,.47,-2.8),(3.79,.53,-5.96)]),.05)
        for i in range(5):
            box('Gills',black,(d*2.85,2.947-i*.016,.68-i*.43),(1.13,.108,.18)).rotation_euler.z=d*.24
    
    for variant in [0,2]:
        parent=group('Pod'+str(variant))
        wide=variant==2
        for d in [-1,1]:
            x=2.82 if wide else 2.53
            w=1.45 if wide else .95
            h=3.02 if wide else 2.57
            loft('Shoulder duct' if wide else 'Slim intake',paint if wide else white,[
                (-6.6,.35,.68,1.43,d*1.76),(-4.65,.67,.53,1.91,d*1.96),
                (-2.8,w*.86,.54,h-.41,d*(x-.21)),(-1.3,w,.69,h-.12,d*x),
                (.63,w,.86,h,d*x),(1.96,w*.91,1.26,h-.08,d*x),(2.31,w*.8,1.57,h-.21,d*x)])
            loft('Radiator mouth',dark,[(2.29,w*.75,1.6,h-.23,d*x),(2.37,w*.68,1.64,h-.29,d*x)],ex=.48)
            rail(white if wide else paint,path([(x-w*.68,h-.22,2.34),(x+w*.52,h-.21,2.34),(x+w*.91,h-.42,1.9),(x+w,h-.54,.63),(x+w,h-.63,-1.3),(x+w*.84-.21,h-.98,-2.8),(2.52,1.45,-4.65)]),.105)
            for i in range(3 if wide else 2):
                box('Louvres',black,(d*x,h-.02*i,.44-.5*i),(w*1.21,.12,.21))
            if wide:
                loft('Outwash blade',black,[(z,.1,.5,y,d*b) for z,b,y in [(-3.5,4.11,.68),(-.6,4.36,1.09),(1.55,4.42,2.02),(2.52,4.08,2.32),(2.99,3.86,.62)]])
                rail(cyan,path([(4.11,.68,-3.5),(4.36,1.09,-.6),(4.42,2.02,1.55),(4.08,2.32,2.52)]),.052)
    parent=group('NoseWing')
    foil('Mainplane',black,(0,.57,10.42),12.1,1.86,.29,.79,.24)
    foil('Second plane',paint,(0,.95,9.68),11.89,1.17,.28,.67,.46)
    foil('Slotted edge',white,(0,1.24,9.21),11.75,.58,.17,.52,.49)
    for d in [-1,1]:
        box('End fence',paint,(d*6,1.04,9.52),(.2,1.51,2.6),.095)
        rod(cyan,(d*6.105,.93,10.64),(d*6.105,1.42,8.5),.052)
        for j in range(2):box('Strake',black,(d*(3.2+j*1.27),.94,9.98),(.077,.84,1.34))
    
    for variant in [0,2]:
        parent=group('Nose'+str(variant))
        wide=variant==2
        span=12.24 if wide else 9.84
        foil('Front blade',paint if wide else white,(0,.62,10.29),span,1.83,.34,.64,.18)
        if wide:
            foil('Cascade',black,(0,1.04,9.51),span,1.13,.31,.49,.41)
            foil('Upper cascade',white,(0,1.41,9.15),span,.71,.24,.37,.61)
            foil('Lip',paint,(0,1.68,8.88),span,.39,.18,.33,.69)
        for d in [-1,1]:
            box('Endplate',black if wide else paint,(d*span/2,1.32 if wide else .84,9.63),(.19,2.12 if wide else 1.02,2.46))
            rod(cyan,(d*(span/2+.1),.7,10.63),(d*(span/2+.1),2.14 if wide else 1.1,8.5),.055)
            if wide:
                for x in [3.4,4.56,5.37]:
                    box('Fence',black,(d*x,1.23,9.6),(.085,1.26,1.56))
if not proto:
    parent=group('RearWing',(0,4.24,-9.28))
    foil('Rear plane',black,(0,4.13,-9.21),8.94,2.11,.31,.04)
    foil('Flap',paint,(0,4.64,-10.06),8.97,.84,.23,.04)
    box('Trailing trim',cyan,(0,4.81,-10.52),(8.76,.079,.089))
    for d in [-1,1]:
        box('Wing fence',paint,(4.44*d,4.27,-9.31),(.19,1.97,2.96),.088)
        # Raised stencil-style race number on the outside of both endplates.
        def stencil(u,v):return (d*4.552,4.27+v,-9.31-d*(u+.18*v))
        def stripe(points,r=.09):
            rail(white,[stencil(u,v) for u,v in points],r,'Race number 01')
        stripe([(-.71,-.43),(-.71,.38),(-.57,.54),(-.18,.54),(-.09,.43),(-.09,-.38),(-.22,-.54),(-.61,-.54),(-.71,-.43)])
        if proto:stripe([(.15,.38),(.28,.54),(.63,.54),(.74,.41),(.74,.16),(.18,-.39),(.18,-.54)])
        else:stripe([(.16,.32),(.44,.54),(.57,.54),(.57,-.54)])
        stripe([(.18 if proto else .31,-.54),(.81,-.54)])
        box('Vertical LED',red,(4.44*d,4.21,-10.81),(.118,1.13,.09))
    
    for variant in [0,2]:
        parent=group('Tail'+str(variant),(0,4.24,-9.28))
        wide=variant==2
        span=9.82 if wide else 7.41
        foil('Beam',black if wide else paint,(0,4.12,-9.23),span,2.37 if wide else 1.38,.33,.09)
        if wide:
            foil('Upper plane',paint,(0,4.65,-9.77),span,1.35,.29,.07)
            foil('Gurney',white,(0,5.11,-10.29),span,.64,.21,.08)
        box('Tip',cyan,(0,5.31 if wide else 4.44,-10.61 if wide else -9.96),(span,.08,.1))
        for d in [-1,1]:
            box('Rear plate',paint if wide else black,(d*span/2,4.42,-9.38),(.2,2.39 if wide else 1.2,2.98 if wide else 1.83))
            for i in range(3):
                rod(white,(d*(span/2+.11),4.05,-9.1-i*.37),(d*(span/2+.11),4.79,-8.82-i*.37),.078)
    parent=body
    for d in ([] if proto else [-1,1]):
        rod(black,(d*.73,1.49,-7.23),(d*.73,4.15,-9.22),.17,'Pylon')
        rod(silver,(d*1.08,1.94,-7.81),(d*1.08,2.08,-9.02),.46,'Exhaust')
        rod(dark,(d*1.08,2.08,-9.02),(d*1.08,2.09,-9.06),.36)
    parent=group('Floor1')
    for d in [-1,1]:
        for x in [.68,1.66,2.78,3.46]:
            box('Diffuser vane',black,(d*x,.72,-8.31),(.12,.86,2.36)).rotation_euler.x=.17
    parent=group('Floor2')
    loft('Ramped diffuser',black,[(-10.35,3.78,1.28,1.48),(-9.12,3.47,.83,1.06),(-7.3,3.25,.44,.66)],ex=.18)
    for d in [-1,1]:
        for x in [.7,1.35,2.01,2.71,3.4]:
            loft('Tunnel fence',black,[(-10.36,.07,.32,1.41,d*x*1.08),(-9,.07,.27,.93,d*x),(-7.4,.07,.25,.62,d*x*.95)],ex=.26)
        rod(paint,(d*.64,1.48,-10.36),(d*3.71,1.48,-10.36),.07)
    parent=body
    box('Crash structure',black,(0,1.47,-8.65),(1.12,1.54,1.41),.19)
    for i in range(4):box('Rain light',red,(0,1.12+i*.24,-9.38),(.66,.115,.078))
    
    for d in [-1,1]:
        for front in [True,False]:
            r,w,z=(1.68,1.69,6.36) if front else (1.83,2.21,-6.86)
            if proto:r,w=1.635,1.7
            x=d*(5.28 if proto else 5.29)
            parent=group(('Front' if front else 'Rear')+('L' if d>0 else 'R'),(x,r,z))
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
# Editable component objects remain separate in the source. Batch per assembly for glTF.
bpy.ops.object.select_all(action='DESELECT')
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_distance=33
        a.spaces.active.region_3d.view_location=(0,0,2)
        a.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
if proto:
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=next(o for o in scene.objects if o.type=='MESH')
    bpy.ops.object.convert(target='MESH')
    bpy.context.view_layer.update()
    for part in scene.objects:
        if part.parent and part.parent.name in ['Monocoque','NoseWing','Nose0','Nose2','Tail0','Tail2','RearWing']:
            # Roll both bumper ends around the plan view. Preserve original wheel and hinge axes.
            M=part.matrix_world.copy()
            inv=M.inverted()
            for v in part.data.vertices:
                q=M@v.co
                u=max(0,min(1,(abs(q.y)-8.15)/2.24))
                bend=max(0,abs(q.x)-1.73)**2*(0 if q.y<0 else .063)
                q.y-=math.copysign(bend*u*u*(3-2*u),q.y)
                v.co=inv@q
            part.data.update()
    bpy.ops.object.select_all(action='DESELECT')
alternates=[o for o in scene.objects if o.parent and o.parent.name in {'Pod0','Pod2','Tail0','Tail2','Nose0','Nose2','Floor2'}]
for o in alternates:
    o.hide_set(True)
    o.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=str(out/(model+'.blend')))
for o in alternates:
    o.hide_set(False)
    o.hide_render=False
for node in [o for o in scene.objects if o.type=='EMPTY']:
    parts=list(node.children)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(out/(model+'.glb')),export_format='GLB',export_texcoords=False,export_tangents=False,export_animations=False)

