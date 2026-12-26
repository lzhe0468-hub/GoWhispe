"""Build GoWhispe H (GW-03) Hybrid Formula car in Blender.

Design language (deliberately distinct from G / GW-01):
- "Titanium Mist × Forged Carbon × HV Copper × ERS Teal"
- Longer, lower-slung needle nose with gull-wing multi-element front wing
  and swept curved outwash endplates.
- Deep-undercut downwash sidepods with boomerang radiator intakes, visible
  high-voltage copper busbar accents, and teal ERS cooling channels.
- Sleek spine shark-fin engine cover merging into swan-neck rear wing pylons.
- Modern swept, curved rear wing endplates with twin-plane curved airfoil
  and vertical + horizontal ERS pulse tail lights.
- Semi-closed aero wheel covers with forged deep-dish spokes, teal charge
  rings, and copper center-lock nuts.

Usage:
  blender --background --factory-startup --python build_hybrid_h.py
Outputs:
  GW-03.blend, GW-03.glb
"""
import math
import sys
from math import sin, cos, pi
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

out = Path(__file__).resolve().parent
sys.path.insert(0, str(out))
from wordmark import letter_plates
MODEL = "GW-03"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 0.001


def make_mat(name, hexcode, metal=0.2, rough=0.3, emit=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = tuple((int(hexcode[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1.0,)
    m.diffuse_color = rgb
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = rgb
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    if "Emission Color" in bs.inputs:
        bs.inputs["Emission Color"].default_value = rgb
        bs.inputs["Emission Strength"].default_value = emit
    if coat and "Coat Weight" in bs.inputs:
        bs.inputs["Coat Weight"].default_value = coat
        bs.inputs["Coat Roughness"].default_value = 0.08
    return m


# H (Hybrid) palette: cool titanium + forged carbon + HV copper + ERS teal
titanium = make_mat("Titanium Mist", "d6dde6", metal=0.34, rough=0.20, coat=0.65)
carbon = make_mat("Forged Carbon", "141923", metal=0.45, rough=0.34, coat=0.25)
slate = make_mat("Matte Slate", "262f3d", metal=0.40, rough=0.42)
dark = make_mat("Inlet Dark", "07090e", metal=0.05, rough=0.68)
alloy = make_mat("Brushed Alloy", "98a7b8", metal=0.88, rough=0.22)
copper = make_mat("HV Copper", "dc7624", metal=0.86, rough=0.24, coat=0.3)
teal = make_mat("ERS Teal", "00e5c8", metal=0.22, rough=0.18, emit=1.15)
rubber = make_mat("Slick Rubber", "101218", metal=0.02, rough=0.78)
visor = make_mat("Visor Mirror", "0d3b5c", metal=0.90, rough=0.08, coat=0.8)
letter = make_mat("Race letter", "f3efe7", metal=0.10, rough=0.35)
red_led = make_mat("ERS Red LED", "ff1738", metal=0.0, rough=0.18, emit=3.2)


# Game space (+X left, +Y up, +Z forward) -> Blender (X, -Z, Y)
def xyz(p):
    return Vector((p[0], -p[2], p[1]))


def group(name, p=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = 0.3
    scene.collection.objects.link(ob)
    ob.location = xyz(p)
    return ob


body = group("Monocoque")
parent = body


def finish(o, name, m, smooth=True):
    o.name = name
    o.parent = parent
    o.location -= parent.location
    o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    return o


def mesh(name, m, verts, faces, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(v) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    return finish(o, name, m, smooth)


def box(name, m, p, d, b=0.04, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz(p))
    o = bpy.context.object
    o.dimensions = (d[0], d[2], d[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = rot
    if b:
        bev = o.modifiers.new("Edge radius", "BEVEL")
        bev.width = b
        bev.segments = 3
        bev.harden_normals = True
        o.modifiers.new("Surface normals", "WEIGHTED_NORMAL")
    return finish(o, name, m, False)


def oval(name, m, p, d):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=xyz(p))
    o = bpy.context.object
    o.scale = (d[0], d[2], d[1])
    return finish(o, name, m)


def rod(m, a, b, r, name="Link", verts=12):
    a_v, b_v = xyz(a), xyz(b)
    length = (b_v - a_v).length
    if length < 1e-5:
        return None
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=(a_v + b_v) / 2)
    o = bpy.context.object
    o.rotation_euler = (b_v - a_v).to_track_quat("Z", "Y").to_euler()
    return finish(o, name, m)


def rail(m, path, r, name="Trim"):
    for a, b in zip(path, path[1:]):
        rod(m, a, b, r, name)


def loft(name, m, rows, n=28, ex=0.58):
    """Loft along Z: (z, half_width, y_floor, y_crown, [x_center])."""
    vs = []
    fs = []

    def powr(a):
        return math.copysign(abs(a) ** ex, a)

    for j, (z, w, lo, hi, *x) in enumerate(rows):
        cx = x[0] if x else 0.0
        for i in range(n):
            a = 2 * pi * i / n
            vs.append((cx + w * powr(cos(a)), (lo + hi + (hi - lo) * powr(sin(a))) / 2.0, z))
            k = j * n + i
            t = j * n + (i + 1) % n
            if j:
                fs.append((k, t, t - n, k - n))
    fs.extend([tuple(range(n)), tuple(range(len(vs) - n, len(vs)))])
    return mesh(name, m, vs, fs)


def sweep(name, m, controls, flatten=1.0, segs=10, n=16):
    """Parallel-transport swept tube along (x, y, z, r) control points."""
    pts_in = [Vector(p) for p in controls]
    pts = [pts_in[0]] + pts_in + [pts_in[-1]]
    samples = []
    for j in range(1, len(pts) - 2):
        a, b, c, d = pts[j - 1 : j + 3]
        for k in range(segs):
            u = k / segs
            samples.append(
                0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u ** 3)
            )
    samples.append(pts_in[-1])
    vs = []
    fs = []
    axis = Vector((1, 0, 0))
    for i, p in enumerate(samples):
        t = (samples[min(i + 1, len(samples) - 1)] - samples[max(0, i - 1)]).to_3d().normalized()
        proj = axis - t * axis.dot(t)
        if proj.length < 1e-4:
            proj = Vector((0, 0, 1)) - t * Vector((0, 0, 1)).dot(t)
        axis = proj.normalized()
        other = t.cross(axis)
        for k in range(n):
            angle = 2 * pi * k / n
            vs.append(tuple(p.to_3d() + p[3] * (axis * cos(angle) * flatten + other * sin(angle))))
            a_i = i * n + k
            b_i = i * n + (k + 1) % n
            if i:
                fs.append((a_i, b_i, b_i - n, a_i - n))
    fs.extend([tuple(range(n)), tuple(range(len(vs) - n, len(vs)))])
    return mesh(name, m, vs, fs)


def foil(name, m, p, width, chord, h, sweep_amt, dihedral=0.0, aoa_deg=0.0):
    x, y, z = p
    vs = []
    fs = []
    profile = [
        (1.0, 0.0), (0.86, 0.30), (0.42, 0.64), (-0.42, 0.86),
        (-1.0, 1.0), (-0.94, 0.32), (-0.22, -0.34), (0.50, -0.48), (0.90, -0.28),
    ]
    n = len(profile)
    aoa = math.radians(aoa_deg)
    ca, sa = cos(aoa), sin(aoa)
    stations = [-1.0, -0.84, -0.58, -0.28, 0.0, 0.28, 0.58, 0.84, 1.0]
    for j, u in enumerate(stations):
        for i, (v, t) in enumerate(profile):
            dz_local = v * chord * 0.5
            dy_local = t * h
            dz_rot = dz_local * ca - dy_local * sa
            dy_rot = dz_local * sa + dy_local * ca
            vs.append((x + u * width * 0.5, y + dy_rot + dihedral * u * u, z + dz_rot - sweep_amt * u * u))
            k = j * n + i
            l = j * n + (i + 1) % n
            if j:
                fs.append((k, l, l - n, k - n))
    fs.extend([tuple(range(n)), tuple(range((len(stations) - 1) * n, len(stations) * n))])
    return mesh(name, m, vs, fs)


def curved_plate(name, m, x, y_center, z_center, thickness, profile_yz):
    """Extrude a 2D (z_offset, y_offset) polygon slightly along X for sculpted endplates."""
    n = len(profile_yz)
    vs = []
    for dz, dy in profile_yz:
        vs.append((x - thickness * 0.5, y_center + dy, z_center + dz))
    for dz, dy in profile_yz:
        vs.append((x + thickness * 0.5, y_center + dy, z_center + dz))
    fs = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        fs.append((i, j, n + j, n + i))
    return mesh(name, m, vs, fs, smooth=False)


def surface(ob):
    bpy.context.view_layer.update()
    return BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get()), ob.location.copy()


def hug(target, path, lift, step=0.22):
    """Resample a trim line and seat it on the panel below, so none of it sinks in."""
    tree, base = target
    out_pts = []
    for a, b in zip(path, path[1:]):
        n = max(1, int((Vector(b) - Vector(a)).length / step))
        for k in range(n + (b is path[-1])):
            p = xyz(Vector(a).lerp(Vector(b), k / n))
            hit, nor, _, _ = tree.find_nearest(p - base)
            q = hit + base + nor * lift
            out_pts.append((q.x, q.z, -q.y))
    return out_pts


def trim(m, target, path, lift, r, name):
    sweep(name, m, [(*p, r) for p in hug(target, path, lift, 0.45)], segs=2, n=8)


def deck_panel(name, m, target, stations, lift=0.025, cols=10):
    """Panel draped over a crown: (z, half_width) stations, sampled from above."""
    tree, base = target
    rows = []
    for (z0, w0), (z1, w1) in zip(stations, stations[1:]):
        n = max(1, int(abs(z1 - z0) / 0.25))
        for k in range(n + ((z1, w1) == stations[-1])):
            u = k / n
            z, w = z0 + (z1 - z0) * u, w0 + (w1 - w0) * u
            row = []
            for i in range(cols + 1):
                x = w * (2 * i / cols - 1)
                hit, nor, _, _ = tree.ray_cast(xyz((x, 20, z)) - base, Vector((0, 0, -1)))
                row.append((x, hit.z + base.z + lift, z))
            rows.append(row)
    N = cols + 1
    fs = [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(len(rows) - 1) for i in range(cols)]
    o = mesh(name, m, sum(rows, []), fs)
    if sum(f.normal.z for f in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def sym_pts(pts, d):
    return [(x * d, y, z) for x, y, z in pts]


# ==============================================================================
# 1. MONOCOQUE, FLOOR, SHARP NEEDLE NOSE & SHARK FIN
# ==============================================================================
# Longer, wider forged-carbon ground-effect floor plank
loft(
    "Venturi floor",
    carbon,
    [
        (-9.65, 3.65, 0.44, 0.92),
        (-7.40, 4.02, 0.25, 0.62),
        (-4.00, 4.38, 0.24, 0.50),
        (1.20, 4.40, 0.24, 0.48),
        (3.85, 3.55, 0.26, 0.54),
        (4.85, 1.35, 0.34, 0.68),
    ],
    ex=0.22,
)

# Sharp, low-slung needle nose survival cell (Titanium Mist)
cell = loft(
    "Survival cell",
    titanium,
    [
        (-8.60, 0.92, 0.86, 2.04),
        (-6.20, 1.18, 0.56, 2.42),
        (-3.20, 1.62, 0.44, 3.16),
        (-1.10, 1.76, 0.46, 3.34),
        (1.50, 1.66, 0.48, 3.06),
        (3.40, 1.30, 0.62, 2.74),
        (5.20, 0.94, 0.86, 2.34),
        (7.40, 0.68, 0.78, 1.80),
        (9.60, 0.44, 0.66, 1.24),
        (10.85, 0.34, 0.56, 0.96),
        (11.35, 0.21, 0.54, 0.76),
    ],
    ex=0.52,
)

# Contrasting carbon nose spine, draped on the cell so its outline stays clean
cell = surface(cell)
deck_panel("Nose carbon spine", carbon, cell, [(2.75, 0.10), (3.30, 0.52), (4.80, 0.50), (7.40, 0.34), (9.60, 0.22), (10.95, 0.12)])

# Sculpted high-voltage nose badge strip (sits flush along titanium/carbon nose spine)
trim(copper, cell, [(0, 0.98, 10.85), (0, 1.20, 9.85), (0, 1.76, 7.65), (0, 2.30, 5.45)], 0.045, 0.032, "Nose copper vein")

# Sleek engine cover / roll-hoop cowl (forged carbon + titanium flanks)
loft(
    "Engine cover",
    carbon,
    [
        (-8.60, 0.50, 1.72, 2.26),
        (-6.20, 0.92, 1.58, 3.02),
        (-4.20, 1.12, 1.98, 4.02),
        (-2.85, 1.18, 2.52, 5.18),
        (-2.10, 1.06, 2.92, 5.44),
        (-1.82, 0.86, 2.96, 5.34),
    ],
    ex=0.48,
)

# Central triangular ICE intake + twin slim ERS battery cooling ears
oval("Airbox", dark, (0, 4.76, -1.78), (0.64, 0.46, 0.16))
for d in [-1, 1]:
    oval("ERS ear inlet", dark, (d * 0.72, 4.38, -2.02), (0.20, 0.26, 0.12))
    rail(teal, sym_pts([(0.72, 4.62, -2.02), (0.86, 4.46, -2.42), (0.84, 3.82, -3.45)], d), 0.038, "ERS ear trim")

# Prominent swept shark fin (classic modern hybrid endurance / F1 silhouette)
shark_fin_profile = [
    (-2.00, 5.34),
    (-2.85, 5.18),
    (-4.80, 4.86),
    (-6.85, 4.42),
    (-7.65, 3.72),
    (-7.35, 2.58),
    (-4.20, 2.98),
]
curved_plate("Shark fin", carbon, 0.0, 0.0, 0.0, 0.11, shark_fin_profile)
# Teal energy crest tracing the top edge of the shark fin
rail(
    teal,
    [(0, 5.50, -2.12), (0, 5.24, -2.86), (0, 4.92, -4.80), (0, 4.48, -6.85), (0, 3.78, -7.68)],
    0.058,
    "Fin crest LED",
)

# Cockpit rim & recessed seat well
oval("Cockpit rim", carbon, (0, 3.16, 0.08), (1.52, 0.30, 2.28))
oval("Cockpit well", dark, (0, 3.36, 0.12), (1.28, 0.22, 1.88))

# Mirrors on sculpted aero stalks + front wheel deflectors + suspension
FRONT_AXLE = 6.75
REAR_AXLE = -7.05
TRACK_X = 5.35

for d in [-1, 1]:
    # Winged mirror pods
    rod(carbon, (d * 1.48, 2.92, 1.72), (d * 2.66, 3.36, 1.48), 0.052, "Mirror stalk")
    box("Mirror housing", titanium, (d * 2.74, 3.38, 1.56), (0.86, 0.28, 0.44), 0.12)
    box("Mirror trim", copper, (d * 2.74, 3.50, 1.56), (0.80, 0.06, 0.32), 0.02)
    box("Mirror glass", visor, (d * 2.74, 3.38, 1.33), (0.68, 0.18, 0.04), 0.015)

    # Signature copper & teal nose flank pinstripes (tucked flush along nose flanks)
    trim(copper, cell, sym_pts([(0.20, 0.74, 10.85), (0.31, 1.04, 9.45), (0.48, 1.58, 7.15), (0.74, 2.12, 4.65), (1.08, 2.48, 2.95)], d), 0.012, 0.032, "Nose accent")
    trim(teal, cell, sym_pts([(0.34, 0.72, 10.60), (0.48, 1.02, 8.95), (0.78, 1.28, 6.20), (1.26, 1.12, 3.45)], d), 0.012, 0.036, "Lower aero stripe")

    # Modern curved floor-edge bargeboard / knife wing
    loft(
        "Floor edge wing",
        carbon,
        [
            (-4.20, 0.08, 0.26, 0.62, d * 4.22),
            (-1.60, 0.09, 0.26, 0.74, d * 4.38),
            (1.30, 0.09, 0.26, 0.88, d * 4.42),
            (3.15, 0.08, 0.28, 0.94, d * 3.86),
        ],
        ex=0.35,
    )
    rail(teal, sym_pts([(4.26, 0.56, -4.10), (4.42, 0.66, -1.60), (4.46, 0.78, 1.25), (3.92, 0.82, 3.05)], d), 0.040, "Floor edge LED")

    # Suspension wishbones + pullrod/pushrod with copper collar accent
    for axle in [FRONT_AXLE, REAR_AXLE]:
        is_front = axle > 0
        for h in [1.02, 1.94]:
            for dz in [-1.42, 1.38]:
                rod(carbon, (d * 0.52, h, axle + dz), (d * (TRACK_X - 0.58), h * 0.76 + 0.40, axle), 0.088, "Wishbone")
        if is_front:
            rod(alloy, (d * 1.06, 2.08, axle + 0.42), (d * (TRACK_X - 0.68), 0.98, axle), 0.056, "Pushrod")
        else:
            rod(alloy, (d * 0.92, 1.08, axle - 0.36), (d * (TRACK_X - 0.70), 1.96, axle), 0.056, "Pullrod")
        rod(copper, (d * 1.95, 1.82 if is_front else 1.32, axle + (0.28 if is_front else -0.24)), (d * 2.38, 1.66 if is_front else 1.48, axle + (0.20 if is_front else -0.18)), 0.072, "Suspension sensor")

    # Front wheel aero brows (sculpted wider blade hugging inner shoulder of front tire)
    brow_pts = [
        (d * 4.26, 1.85, FRONT_AXLE + 0.92, 0.095),
        (d * 4.34, 2.58, FRONT_AXLE + 0.45, 0.115),
        (d * 4.36, 3.04, FRONT_AXLE - 0.25, 0.110),
        (d * 4.32, 2.86, FRONT_AXLE - 1.15, 0.088),
    ]
    sweep("Wheel brow", carbon, brow_pts, flatten=0.35, segs=8, n=14)

# Fluid, low-slung F1-style teardrop Halo blending organically into nose spine & headrest shoulders
halo_arc = [
    (1.16, 2.86, -1.78, 0.235),
    (1.26, 3.24, -1.62, 0.165),
    (1.34, 3.68, -1.36, 0.118),
    (1.40, 4.02, -0.96, 0.102),
    (1.42, 4.18, -0.42, 0.095),
    (1.36, 4.16, 0.34, 0.094),
    (1.18, 4.04, 1.12, 0.096),
    (0.84, 3.86, 1.72, 0.102),
    (0.42, 3.70, 2.08, 0.112),
]
sweep("Halo rim", carbon, halo_arc + [(0, 3.64, 2.22, 0.125)] + [(-x, y, z, r) for x, y, z, r in reversed(halo_arc)], flatten=0.92, segs=12, n=18)
# Sculpted airfoil center pylon melting smoothly down into the forward monocoque crest
sweep(
    "Halo keel",
    carbon,
    [
        (0, 2.52, 3.16, 0.220),
        (0, 2.82, 2.94, 0.172),
        (0, 3.14, 2.70, 0.132),
        (0, 3.42, 2.48, 0.116),
        (0, 3.64, 2.22, 0.136),
    ],
    flatten=0.52,
    segs=10,
    n=16,
)
for d in [-1, 1]:
    # Recessed teal energy strip hugging the outer top edge of the Halo
    rail(teal, sym_pts([(1.36, 4.18, -0.58), (1.34, 4.16, 0.34), (1.14, 4.04, 1.12), (0.58, 3.76, 1.94)], d), 0.022, "Halo status LED")

# Rear crash structure, single central titanium exhaust + dual ERS wastegate pipes, LED cluster
box("Crash structure", carbon, (0, 1.36, -9.05), (1.02, 1.38, 1.62), 0.16)
rod(alloy, (0, 2.02, -7.85), (0, 2.12, -9.45), 0.36, "Main exhaust", verts=20)
rod(dark, (0, 2.12, -9.45), (0, 2.13, -9.49), 0.28, "Exhaust bore", verts=20)
for d in [-1, 1]:
    rod(copper, (d * 0.56, 1.88, -8.10), (d * 0.56, 1.96, -9.28), 0.16, "Wastegate", verts=14)
    rod(dark, (d * 0.56, 1.96, -9.28), (d * 0.56, 1.97, -9.31), 0.12, "Wastegate bore", verts=14)
# Vertical ERS pulse rain light stack
for i in range(5):
    box("ERS pulse light", red_led, (0, 1.00 + i * 0.20, -9.88), (0.48, 0.10, 0.07), 0.015)

# ==============================================================================
# 2. COMPACT DRIVER HELMET (proportionate, retaining subtle stylized charm)
# ==============================================================================
parent = group("Helmet", (0, 3.60, -0.44))
oval("Helmet shell", titanium, (0, 3.58, -0.44), (0.74, 0.78, 0.88))
oval("Helmet aero tail", carbon, (0, 3.64, -0.78), (0.62, 0.56, 0.60))
oval("Helmet seal", carbon, (0, 3.66, -0.20), (0.78, 0.41, 0.76))
oval("Helmet visor", visor, (0, 3.69, -0.13), (0.77, 0.33, 0.76))
oval("Helmet crest", teal, (0, 4.21, -0.47), (0.48, 0.20, 0.66))
for d in [-1, 1]:
    rod(copper, (d * 0.69, 3.63, -0.30), (d * 0.79, 3.63, -0.30), 0.145, "Helmet pivot")

# ==============================================================================
# 3. DEEP-UNDERCUT DOWNWASH SIDEPODS (Pod1)
# ==============================================================================
parent = group("Pod1")
for d in [-1, 1]:
    # Sculpted titanium outer shell sloping sharply down toward the rear coke-bottle
    shell = loft(
        "Downwash sidepod",
        titanium,
        [
            (z, w, a, b, d * x)
            for z, w, a, b, x in [
                (-7.45, 0.28, 0.62, 1.38, 1.56),
                (-5.60, 0.58, 0.50, 1.72, 1.88),
                (-3.40, 1.06, 0.52, 2.28, 2.48),
                (-1.20, 1.24, 0.78, 2.74, 2.78),
                (0.95, 1.28, 1.18, 2.86, 2.86),
                (2.25, 1.16, 1.52, 2.74, 2.82),
                (2.72, 0.98, 1.86, 2.66, 2.78),
            ]
        ],
        ex=0.46,
    )
    shell = surface(shell)
    # Recessed forged-carbon downwash trough / channel along the top shoulder
    loft(
        "Downwash trough",
        carbon,
        [
            (z, w, a, b, d * x)
            for z, w, a, b, x in [
                (-6.10, 0.34, 1.54, 1.78, 1.86),
                (-3.60, 0.66, 2.08, 2.38, 2.42),
                (-1.10, 0.78, 2.58, 2.84, 2.72),
                (1.10, 0.74, 2.76, 2.94, 2.80),
            ]
        ],
        ex=0.40,
    )
    # Slim boomerang radiator inlet + protruding lower shark lip
    loft("Sidepod intake", dark, [(2.68, 0.94, 1.88, 2.60, d * 2.80), (2.78, 0.86, 1.94, 2.55, d * 2.80)], ex=0.42)
    box("Intake lip", carbon, (d * 2.78, 1.84, 2.96), (1.96, 0.12, 0.58), 0.04)

    # Secondary ERS teal cooling accent inside the undercut
    trim(teal, shell, sym_pts([
        (4.05, 1.40, 1.85), (4.00, 1.15, -0.55), (3.52, 0.85, -3.15), (2.48, 0.78, -5.35),
    ], d), 0.012, 0.038, "ERS cooling stripe")
    # Tight array of angled cooling gills on the shoulder deck
    for i in range(6):
        box("Cooling gill", dark, (d * 2.76, 2.86 - i * 0.055, 0.82 - i * 0.42), (1.02, 0.085, 0.16), 0.015, (0, 0, d * 0.30))

# ==============================================================================
# 4. GULL-WING MULTI-ELEMENT FRONT WING (NoseWing standard, Nose0 single, Nose2 cascade)
# ==============================================================================
def endplate_axis(wing, d, x):
    axis = group(wing + ("L" if d > 0 else "R"), (d * x, 1.06, 9.64))
    axis.parent = bpy.data.objects[wing]
    return axis


parent = group("NoseWing")
# Wide, swept, gently upturned gull-wing mainplane + 2 cascade flaps
foil("Mainplane", carbon, (0, 0.52, 10.62), 12.60, 1.76, 0.25, 0.98, dihedral=0.34, aoa_deg=2.5)
foil("Second plane", titanium, (0, 0.90, 9.86), 12.34, 1.12, 0.24, 0.84, dihedral=0.48, aoa_deg=5.0)
foil("Upper flap", carbon, (0, 1.22, 9.32), 12.10, 0.62, 0.16, 0.68, dihedral=0.52, aoa_deg=8.0)

# Twin nose-to-wing vanity pillars
for d in [-1, 1]:
    box("Nose pylon", carbon, (d * 0.34, 0.74, 10.48), (0.09, 0.54, 0.86), 0.025)
    # Sculpted curved outwash front wing endplates (swept shark-fin shape)
    fw_endplate = [
        (1.22, -0.44),
        (0.42, -0.62),
        (-0.98, -0.58),
        (-1.26, 0.36),
        (-0.96, 1.02),
        (0.32, 0.72),
        (1.12, 0.12),
    ]
    # Each endplate has its own upright axis, so the game can turn it outward.
    parent = endplate_axis("NoseWing", d, 6.32)
    curved_plate("Front endplate", titanium, d * 6.32, 1.06, 9.64, 0.16, fw_endplate)
    # Upper teal LED diveplane lip on the outside of the endplate
    rail(teal, sym_pts([(6.41, 0.76, 10.74), (6.41, 1.28, 9.62), (6.41, 1.66, 8.64)], d), 0.044, "Front endplate LED")
    # Outwash diveplane fin
    box("Outwash diveplane", copper, (d * 6.46, 1.08, 9.72), (0.28, 0.07, 1.28), 0.02, (0.12, 0, d * 0.18))
    parent = parent.parent
    # Subtle slotted aero strakes
    for j in range(2):
        box("Front strake", carbon, (d * (3.10 + j * 1.48), 0.88, 10.02), (0.068, 0.72, 1.18), 0.015)

# Alternates. Nose0: one element and shallow endplates. Nose2: four stacked elements, tall endplates and cascades.
def alternate_nose(name, span, planes, plate, led):
    global parent
    parent = group(name)
    for title, m, y, z, chord, h, sweep_amt, rise, angle in planes:
        foil(title, m, (0, y, z), span, chord, h, sweep_amt, dihedral=rise, aoa_deg=angle)
    x = span / 2 + 0.02
    for d in [-1, 1]:
        box("Nose pylon", carbon, (d * 0.34, 0.74, 10.48), (0.09, 0.54, 0.86), 0.025)
        parent = endplate_axis(name, d, x)
        curved_plate("Front endplate", titanium, d * x, 1.06, 9.64, 0.16, plate)
        rail(teal, sym_pts([(x + 0.09, y, z) for y, z in led], d), 0.044, "Front endplate LED")
        parent = parent.parent


alternate_nose(
    "Nose0", 11.60, [("Mainplane", carbon, 0.52, 10.50, 1.50, 0.22, 0.90, 0.30, 2.5)],
    [(1.10, -0.44), (0.30, -0.62), (-0.86, -0.56), (-0.98, -0.10), (-0.40, 0.10), (0.62, 0.02), (1.06, -0.12)],
    [(0.80, 10.62), (0.98, 9.92), (0.94, 8.86)],
)
alternate_nose(
    "Nose2", 12.80,
    [
        ("Mainplane", carbon, 0.52, 10.62, 1.80, 0.26, 0.98, 0.34, 2.5),
        ("Second plane", titanium, 0.92, 9.88, 1.14, 0.25, 0.86, 0.46, 0.0),
        ("Third plane", carbon, 1.32, 9.32, 0.84, 0.22, 0.74, 0.50, -8.0),
        ("Upper flap", titanium, 1.72, 8.92, 0.62, 0.18, 0.62, 0.52, -18.0),
    ],
    [(1.26, -0.44), (0.42, -0.62), (-1.10, -0.58), (-1.42, 0.40), (-1.24, 1.62), (-0.40, 1.60), (0.62, 1.06), (1.18, 0.20)],
    [(0.80, 10.78), (1.62, 9.98), (2.30, 9.06), (2.54, 8.50)],
)
for d in [-1, 1]:
    foil("Cascade blade", carbon, (d * 5.42, 1.62, 10.16), 1.90, 0.70, 0.14, 0.0, aoa_deg=-6.0)
    foil("Cascade blade", copper, (d * 5.42, 2.00, 9.78), 1.90, 0.50, 0.12, 0.0, aoa_deg=-14.0)
    box("Cascade fence", titanium, (d * 4.46, 1.58, 9.98), (0.07, 1.10, 1.20), 0.02)
    for j in range(3):
        box("Front strake", carbon, (d * (2.60 + j * 1.20), 0.88, 10.02), (0.068, 0.72, 1.18), 0.015)

# ==============================================================================
# 5. SWAN-NECK MODERN REAR WING (RearWing)
# ==============================================================================
parent = group("RearWing", (0, 4.18, -9.45))
# Dual sculpted swan-neck pylons coming over the top of the mainplane
for d in [-1, 1]:
    sweep(
        "Swan-neck pylon",
        carbon,
        [
            (d * 0.54, 1.72, -7.70, 0.16),
            (d * 0.58, 3.10, -7.92, 0.14),
            (d * 0.58, 4.02, -8.02, 0.13),
            (d * 0.58, 4.44, -8.34, 0.12),
            (d * 0.58, 4.42, -8.86, 0.11),
            (d * 0.58, 4.20, -9.20, 0.10),
        ],
        flatten=0.45,
        segs=8,
        n=12,
    )

# Spoon-shaped low-drag/high-efficiency curved rear mainplane & DRS flap
foil("Rear mainplane", carbon, (0, 4.02, -9.38), 9.10, 2.02, 0.28, 0.24, dihedral=-0.22, aoa_deg=4.0)
foil("DRS flap", titanium, (0, 4.58, -10.18), 9.14, 0.90, 0.22, 0.20, dihedral=-0.16, aoa_deg=9.0)
# Lower beam wing for hybrid rear diffuser synergy
foil("Beam wing", carbon, (0, 2.18, -9.75), 6.20, 1.15, 0.18, 0.10, dihedral=0.0, aoa_deg=6.0)
# Central DRS actuator pod with copper cap
box("DRS actuator", carbon, (0, 4.62, -9.85), (0.34, 0.42, 0.92), 0.06)
box("DRS cap", copper, (0, 4.82, -10.02), (0.28, 0.08, 0.52), 0.02)
# Subtle teal trailing gurney trim
box("Trailing trim", teal, (0, 4.82, -10.62), (8.94, 0.068, 0.082), 0.01)

# The H of the wordmark on the outer face of each endplate, one corner in the metal accent.
def letter_h(x, y, z, height, d):
    for accent, vs, fs in letter_plates("H", x, y, z, height, d):
        mesh("Letter H", copper if accent else letter, vs, fs, smooth=False)


# Modern curved/swept rear wing endplates (distinct silhouette vs G's boxy 01 plate)
rw_endplate = [
    (1.48, -0.45),
    (1.36, -1.62),
    (0.88, -2.02),
    (-0.88, -1.78),
    (-1.42, -0.82),
    (-1.38, 0.98),
    (-0.86, 1.24),
    (0.68, 0.92),
    (1.34, 0.36),
]
for d in [-1, 1]:
    curved_plate("Rear endplate", carbon, d * 4.58, 4.22, -9.45, 0.16, rw_endplate)
    letter_h(d * 4.66, 3.88, -9.46, 1.40, d)
    # Integrated vertical LED rain strips on rear endplate trailing edges
    box("Endplate LED", red_led, (d * 4.58, 4.18, -10.82), (0.105, 1.22, 0.08), 0.015)

# Alternates on the same pivot. Tail0: one element and shallow endplates. Tail2: three elements and tall ones.
def alternate_wing(name, span, planes, plate, low, badge):
    global parent
    parent = group(name, (0, 4.18, -9.45))
    for d in [-1, 1]:
        sweep(
            "Swan-neck pylon",
            carbon,
            [(d * 0.54, 1.72, -7.70, 0.16), (d * 0.58, 3.10, -7.92, 0.14), (d * 0.58, 4.02, -8.02, 0.13),
             (d * 0.58, 4.44, -8.34, 0.12), (d * 0.58, 4.42, -8.86, 0.11), (d * 0.58, 4.20, -9.20, 0.10)],
            flatten=0.45, segs=8, n=12,
        )
    for title, m, y, z, chord, h, angle in planes:
        foil(title, m, (0, y, z), span, chord, h, 0.20, dihedral=-0.18, aoa_deg=angle)
    if low:
        foil("Beam wing", carbon, (0, 2.18, -9.75), 6.20, 1.15, 0.18, 0.10, dihedral=0.0, aoa_deg=6.0)
    for d in [-1, 1]:
        x = d * (span / 2 + 0.01)
        curved_plate("Rear endplate", carbon, x, 4.22, -9.45, 0.16, plate)
        letter_h(x + d * 0.08, 4.22 + badge[0], -9.45 + badge[1], badge[2], d)


alternate_wing(
    "Tail0", 8.60, [("Rear mainplane", carbon, 4.08, -9.40, 1.70, 0.22, 3.0)],
    [(1.30, -0.42), (0.80, -0.62), (-0.90, -0.62), (-1.30, -0.30), (-1.26, 0.38), (-0.80, 0.50), (0.70, 0.42), (1.22, 0.14)],
    False, (-0.09, 0.0, 0.66),
)
box("Trailing trim", teal, (0, 4.31, -10.45), (8.42, 0.060, 0.074), 0.01)
alternate_wing(
    "Tail2", 9.40,
    [("Rear mainplane", carbon, 3.92, -9.30, 2.10, 0.30, 4.0), ("Lower flap", titanium, 4.50, -10.08, 1.00, 0.23, 12.0), ("Upper flap", carbon, 5.06, -10.52, 0.66, 0.18, 22.0)],
    [(1.58, -0.60), (1.42, -1.86), (0.90, -2.24), (-0.94, -1.98), (-1.60, -0.90), (-1.58, 1.24), (-1.02, 1.52), (0.62, 1.16), (1.44, 0.48)],
    True, (-0.36, 0.0, 1.62),
)
box("Trailing trim", teal, (0, 5.27, -10.90), (9.22, 0.068, 0.082), 0.01)
for d in [-1, 1]:
    box("Endplate LED", red_led, (d * 4.72, 4.18, -11.00), (0.105, 1.36, 0.08), 0.015)

# ==============================================================================
# 6. DIFFUSERS (Floor1 standard, Floor2 extended)
# ==============================================================================
parent = group("Floor1")
loft("Diffuser ramp", carbon, [(-10.12, 3.86, 1.14, 1.32), (-8.90, 3.56, 0.68, 0.88), (-7.20, 3.32, 0.32, 0.52)], ex=0.20)
for d in [-1, 1]:
    for x in [0.68, 1.48, 2.38, 3.22]:
        loft(
            "Diffuser strake",
            carbon,
            [(-10.10, 0.07, 0.34, 1.26, d * x * 1.06), (-8.80, 0.07, 0.28, 0.80, d * x), (-7.35, 0.07, 0.26, 0.50, d * x * 0.96)],
            ex=0.24,
        )
    rail(copper, sym_pts([(0.68, 1.28, -10.08), (3.62, 1.28, -10.08)], d), 0.048, "Diffuser lip")

# Extended: the ramp starts further forward and leaves higher and wider, with one more strake a side.
parent = group("Floor2")
loft("Long diffuser ramp", carbon, [(-11.15, 4.02, 1.40, 1.58), (-9.70, 3.72, 0.90, 1.10), (-8.10, 3.48, 0.50, 0.70), (-6.60, 3.30, 0.32, 0.52)], ex=0.20)
for d in [-1, 1]:
    for x in [0.52, 1.18, 1.90, 2.62, 3.34]:
        loft(
            "Long diffuser strake",
            carbon,
            [(-11.12, 0.07, 0.34, 1.52, d * x * 1.08), (-9.40, 0.07, 0.28, 1.00, d * x), (-6.80, 0.07, 0.26, 0.50, d * x * 0.96)],
            ex=0.24,
        )
    rail(copper, sym_pts([(0.52, 1.54, -11.11), (3.78, 1.54, -11.11)], d), 0.048, "Long diffuser lip")

# ==============================================================================
# 7. WHEELS WITH SEMI-CLOSED AERO COVERS & ERS CHARGE RINGS
# ==============================================================================
for d in [-1, 1]:
    for front in [True, False]:
        r, w, z = (1.66, 1.64, FRONT_AXLE) if front else (1.84, 2.26, REAR_AXLE)
        x = d * TRACK_X
        parent = group(("Front" if front else "Rear") + ("L" if d > 0 else "R"), (x, r, z))

        def spin(name, m, profile, segs=48):
            vs = []
            fs = []
            for j, (a, b) in enumerate(profile):
                for k in range(segs):
                    t = 2 * pi * k / segs
                    vs.append((x + d * a, r + b * cos(t), z + b * sin(t)))
                    v = j * segs + k
                    u = j * segs + (k + 1) % segs
                    fs.append((v, u, (u + segs) % (segs * len(profile)), (v + segs) % (segs * len(profile))))
            return mesh(name, m, vs, fs)

        h = w * 0.5
        # Tire slick
        spin(
            "Slick",
            rubber,
            [
                (h, 0.62 * r), (h, 0.84 * r), (0.978 * h, 0.946 * r), (0.84 * h, 0.992 * r),
                (0.69 * h, r), (-0.69 * h, r), (-0.84 * h, 0.992 * r), (-0.978 * h, 0.946 * r),
                (-h, 0.84 * r), (-h, 0.62 * r),
            ],
        )
        # Signature ERS teal glowing sidewall ring (replaces G's amber stripe)
        spin("ERS wheel ring", teal, [(h, 0.835 * r), (h + 0.018, 0.835 * r), (h + 0.018, 0.875 * r), (h, 0.875 * r)])
        # Forged dark alloy rim barrel
        spin("Rim barrel", slate, [(h + 0.01, 0.64 * r), (h + 0.01, 0.58 * r), (-h, 0.58 * r), (-h, 0.64 * r)])
        # Semi-closed outer aero cover ring
        spin("Aero wheel cover", carbon, [(h + 0.025, 0.60 * r), (h + 0.025, 0.42 * r), (h - 0.06, 0.42 * r), (h - 0.06, 0.60 * r)])
        # Brake rotor
        spin("Brake rotor", alloy, [(h - 0.24, 0.56 * r), (h - 0.24, 0.14 * r), (-h + 0.10, 0.14 * r), (-h + 0.10, 0.56 * r)])

        x0 = x + d * h
        # 6 sculpted twin-turbine alloy spokes visible inside the aero cover
        for k in range(6):
            a = k * pi / 3.0
            for offset in [-0.09, 0.09]:
                rod(alloy, (x0 + d * 0.01, 0.22 * cos(a) + r, z + 0.22 * sin(a)), (x0 - d * 0.03, 0.56 * r * cos(a + offset + 0.16) + r, z + 0.56 * r * sin(a + offset + 0.16)), 0.056, "Turbine spoke")
        # Copper brake caliper peek inside the rim
        box("Brake caliper", copper, (x - d * 0.08, r + 0.18, z - 0.34 * r * (1 if front else -1)), (0.28, 0.46, 0.24), 0.04)
        # Center-lock nut assembly
        rod(carbon, (x0 - d * 0.16, r, z), (x0 + d * 0.09, r, z), 0.30, "Hub", verts=16)
        rod(copper, (x0 + d * 0.09, r, z), (x0 + d * 0.15, r, z), 0.19, "Center lock", verts=12)

# ==============================================================================
# SAVE .BLEND AND EXPORT .GLB
# ==============================================================================
bpy.ops.object.select_all(action="DESELECT")
for a in bpy.context.screen.areas:
    if a.type == "VIEW_3D":
        a.spaces.active.region_3d.view_distance = 35
        a.spaces.active.region_3d.view_location = (0, 0, 2)
        a.spaces.active.shading.color_type = "MATERIAL"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{MODEL}.blend"))

# Join children per assembly Empty for clean glTF export
for node in [o for o in scene.objects if o.type == "EMPTY"]:
    parts = [o for o in node.children if o.type == "MESH"]
    if not parts:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()

bpy.ops.export_scene.gltf(
    filepath=str(out / f"{MODEL}.glb"),
    export_format="GLB",
    export_texcoords=False,
    export_tangents=False,
    export_animations=False,
)
print(f"SUCCESS: Exported {out / (MODEL + '.blend')} and {out / (MODEL + '.glb')}")
