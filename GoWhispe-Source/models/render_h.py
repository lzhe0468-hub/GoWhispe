"""Render studio preview angles of GW-03.glb (H Hybrid Formula) into 本地资料/Previews/H/."""
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parent
previews = root.parent.parent / "本地资料" / "Previews" / "H"
previews.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / "GW-03.glb"))

# Alternates share the pivot of the stock parts, so show the stock kit only.
for o in bpy.data.objects:
    if o.parent and o.parent.name in {"Floor2", "Tail0", "Tail2", "Nose0", "Nose0L", "Nose0R", "Nose2", "Nose2L", "Nose2R"}:
        o.hide_render = True

s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 24
s.cycles.use_denoising = True
s.render.resolution_x = 1440
s.render.resolution_y = 810
s.render.resolution_percentage = 100

s.world = bpy.data.worlds.new("Cool Studio")
s.world.use_nodes = True
bg = s.world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.045, 0.062, 0.095, 1.0)
bg.inputs["Strength"].default_value = 0.85

# Studio floor plane with subtle dark slate sheen
bpy.ops.mesh.primitive_plane_add(size=1400, location=(0, 0, -0.01))
floor_mat = bpy.data.materials.new("StudioFloor")
floor_mat.use_nodes = True
bsdf = floor_mat.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.055, 0.068, 0.092, 1.0)
bsdf.inputs["Roughness"].default_value = 0.36
bsdf.inputs["Metallic"].default_value = 0.15
bpy.context.object.data.materials.append(floor_mat)


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


# Three-point + rim cool/warm hybrid studio lighting
lights = [
    ((8, -10, 20), 6500, 8, 24, (0.94, 0.97, 1.0)),   # Cool overhead key
    ((-14, 4, 11), 5200, 5, 26, (0.65, 0.92, 1.0)),   # Cyan-tinted fill
    ((5, 18, 9), 2600, 14, 4, (1.0, 0.85, 0.68)),     # Warm copper-accent rear rim
    ((14, -2, 6), 1400, 3, 18, (0.88, 0.95, 1.0)),    # Side grazing highlight
]
for pos, energy, w, h, color in lights:
    bpy.ops.object.light_add(type="AREA", location=pos)
    o = bpy.context.object
    o.data.shape = "RECTANGLE"
    o.data.energy = energy
    o.data.size = w
    o.data.size_y = h
    o.data.color = color
    aim(o, (0, 0, 2.0))

bpy.ops.object.camera_add()
cam = bpy.context.object
s.camera = cam

views = {
    "GW-03-front": ((26, -34, 11.5), (0, 0, 2.2), "PERSP", 52, 0),
    "GW-03-side": ((42, 0, 2.8), (0, 0, 2.5), "ORTHO", 50, 27.5),
    "GW-03-rear": ((28, 34, 12.2), (0, 0, 2.2), "PERSP", 52, 0),
}

requested = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else list(views.keys())
for name in requested:
    pos, target, ctype, lens, ortho = views[name]
    cam.location = pos
    aim(cam, target)
    cam.data.type = ctype
    if ctype == "ORTHO":
        cam.data.ortho_scale = ortho
    else:
        cam.data.lens = lens
    s.render.filepath = str(previews / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {s.render.filepath}")
