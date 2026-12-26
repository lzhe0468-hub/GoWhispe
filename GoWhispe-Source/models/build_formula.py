"""Blender --background --factory-startup --python build_formula.py -- GW-01 (or GW-02, GW-04)."""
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
model='GW-02' if proto else 'GW-04' if 'GW-04' in sys.argv else 'GW-01'
if model=='GW-04':
    exec(compile((out/'hyper.py').read_text(encoding='utf8'),'hyper.py','exec'))
elif proto:
    exec(compile((out/'gt.py').read_text(encoding='utf8'),'gt.py','exec'))
else:
    exec(compile((out/'petrol.py').read_text(encoding='utf8'),'petrol.py','exec'))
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
alternates=[o for o in scene.objects if o.type=='MESH' and o.parent and o.parent.name in {'Pod0','Pod2','Tail0','Tail2','Nose0','Nose0L','Nose0R','Nose2','Nose2L','Nose2R','Floor2'}]
for o in alternates:
    o.hide_set(True)
    o.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=str(out/(model+'.blend')))
for o in alternates:
    o.hide_set(False)
    o.hide_render=False
for node in [o for o in scene.objects if o.type=='EMPTY']:
    parts=[o for o in node.children if o.type=='MESH']
    if not parts:continue  # a group of curves is exported as it is
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(out/(model+'.glb')),export_format='GLB',export_texcoords=False,export_tangents=False,export_animations=False)

