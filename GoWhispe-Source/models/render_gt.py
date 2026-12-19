# Render the same GLB shipped in the game, with stock geometry.
import bpy,math,sys
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'GW-02.glb'))
s=bpy.context.scene
for o in s.objects:
    if o.name in ['Pod0','Pod2','Nose0','Nose2','Tail0','Tail2','Floor2']:
        for c in o.children_recursive:c.hide_render=True
    if o.name=='RearWing':o.rotation_mode='XYZ';o.rotation_euler.x=math.radians(8)
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
s.render.engine='CYCLES';s.cycles.samples=20;s.cycles.use_denoising=True
s.render.resolution_x=1600;s.render.resolution_y=900;s.render.resolution_percentage=100
s.world=bpy.data.worlds.new('Soft grey');s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.42,.47,.56,1)
bpy.ops.mesh.primitive_plane_add(size=1400,location=(0,0,-.009))
floor=bpy.data.materials.new('Cyclorama');floor.diffuse_color=(.224,.254,.306,1);floor.roughness=.62
bpy.context.object.data.materials.append(floor)
for pos,energy,w,h,color in [((6,-7,19),4800,7,24,(1,.969,.916)),((-10,6,12),4500,4,25,(.8,.885,1)),((4,17,8),1800,14,4,(1,.89,.82)),((12,1,5),570,2,18,(.82,.903,1)),((0,-19,6),1300,12,5,(.9,.97,1))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    o=bpy.context.object;o.data.shape='RECTANGLE';o.data.energy=energy;o.data.size=w;o.data.size_y=h;o.data.color=color;aim(o,(0,0,2))
bpy.ops.object.camera_add()
cam=bpy.context.object;s.camera=cam
views={'face':((0,-43,3.1),20),'side':((46,0,3),28.1),'front':((32,-39,13.2),27.3),'rear':((34,39,14),27.4)}
for name in sys.argv[sys.argv.index('--')+1:]:
    view=name.split('-')[0]
    pos,span=views[view];cam.location=pos;aim(cam,(0,0,2.92 if view=='face' else 2.87 if view!='side' else 3))
    cam.data.type='ORTHO' if view=='side' else 'PERSP';cam.data.ortho_scale=span;cam.data.lens=84 if view=='face' else 64
    if 'draft' in name:s.render.resolution_percentage=60;s.cycles.samples=4
    s.render.filepath=str(root/(name+'.png'))
    bpy.ops.render.render(write_still=True)