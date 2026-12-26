"""Studio stills of GW-04.glb with the stock kit. Blender --background --python render_s.py -- outdir [draft] view..."""
import bpy,math,sys
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:];out=Path(args[0]);draft='draft' in args
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'GW-04.glb'))
s=bpy.context.scene
for o in s.objects:
    if o.name in ['Pod0','Pod2','Nose0','Nose2','Tail0','Tail2','Floor2']:
        for c in o.children_recursive:c.hide_render=True
    if o.name=='RearWing':o.rotation_mode='XYZ';o.rotation_euler.x=math.radians(8)
# The same colour shift as ChameleonPaint.js, as nodes.
for m in bpy.data.materials:
    if not m.name.startswith('Shark '):continue
    t=m.node_tree;bs=t.nodes.get('Principled BSDF');facing=t.nodes.new('ShaderNodeLayerWeight');facing.inputs['Blend'].default_value=.5
    ramp=t.nodes.new('ShaderNodeValToRGB');t.links.new(facing.outputs['Facing'],ramp.inputs['Fac']);t.links.new(ramp.outputs['Color'],bs.inputs['Base Color'])
    e=ramp.color_ramp.elements;e.new(.55);e.new(.8)
    for k,(at,c) in enumerate([(.24,'07080c'),(.55,'1c0d42'),(.8,'0c3282'),(.98,'18a79f')]):
        e[k].position=at;e[k].color=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
s.render.engine='CYCLES';s.cycles.samples=6 if draft else 40;s.cycles.use_denoising=True
s.render.resolution_x,s.render.resolution_y=(960,540) if draft else (1600,900)
s.world=bpy.data.worlds.new('Soft grey');s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.42,.47,.56,1)
bpy.ops.mesh.primitive_plane_add(size=1400,location=(0,0,-.009))
floor=bpy.data.materials.new('Cyclorama');floor.diffuse_color=(.224,.254,.306,1);floor.roughness=.62
bpy.context.object.data.materials.append(floor)
for pos,energy,w,h,color in [((6,-7,19),4800,7,24,(1,.969,.916)),((-10,6,12),4500,4,25,(.8,.885,1)),((4,17,8),1800,14,4,(1,.89,.82)),((12,1,5),570,2,18,(.82,.903,1)),((0,-19,6),1300,12,5,(.9,.97,1))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    o=bpy.context.object;o.data.shape='RECTANGLE';o.data.energy=energy;o.data.size=w;o.data.size_y=h;o.data.color=color;aim(o,(0,0,2))
bpy.ops.object.camera_add();cam=bpy.context.object;s.camera=cam
views={'front':((31,-39,13.2),64),'rear':((33,39,14),62),'side':((46,0,2.9),25.5),'face':((0,-46,4.2),84),'back':((0,46,5.5),84),'top':((0,-.01,60),26),'low':((24,-40,4.2),62),'near':((17,-37,7.6),88)}
for v in [a for a in args[1:] if a!='draft']:
    pos,k=views[v];cam.location=pos;aim(cam,(0,-6.5,2.3) if v=='near' else (0,0,2.7) if v!='top' else (0,0,0))
    ortho=v in('side','top');cam.data.type='ORTHO' if ortho else 'PERSP'
    if ortho:cam.data.ortho_scale=k
    else:cam.data.lens=k
    if v=='top':cam.rotation_euler=(0,0,math.pi/2)
    s.render.filepath=str(out/('S-'+v+'.png'));bpy.ops.render.render(write_still=True)
