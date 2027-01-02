"""Air round the cars for the pressure and velocity maps of the laboratory. Needs numpy and scipy.

    python aero/bake_flow.py          writes src/scene/FlowFields.js
    python aero/bake_flow.py sphere   checks the solver against the exact answer for a sphere

Method: potential flow. The car is filled into a grid of small cubes, and Laplace's equation for the velocity potential is
solved outside it, with no flow through the car, the road as a mirror and undisturbed wind far away. That is exact for air
without friction. It has no boundary layer and no wake. Those are added in the shader, see WindTunnel.js.
Wings are left out: they work by circulation, which this does not give. Their pressure comes from WingPanels.js.
"""
import base64, json, struct, sys
from pathlib import Path
import numpy as np
from scipy import ndimage, sparse
from scipy.sparse.linalg import cg, spilu, LinearOperator

root = Path(__file__).resolve().parents[1]
WIND = -1.0                      # the nose points to +z, the air moves to -z
BOX = dict(x=(0, 7.68), y=(0, 7.04), z=(-13.44, 13.44)); STORE = .32

def read(path):
    data = path.read_bytes(); n = struct.unpack('<I', data[12:16])[0]
    doc, blob = json.loads(data[20:20+n]), data[20+n+8:]
    nodes = doc['nodes']; parent = {c: i for i, x in enumerate(nodes) for c in x.get('children', [])}
    def accessor(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
        kind = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]; wide = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        size = np.dtype(kind).itemsize*wide; step = v.get('byteStride', size); at = v.get('byteOffset', 0)+a.get('byteOffset', 0)
        raw = np.lib.stride_tricks.as_strided(np.frombuffer(blob, np.uint8, offset=at, count=step*(a['count']-1)+size), (a['count'], size), (step, 1)).copy()
        return raw.view(kind).reshape(-1, wide).astype(float)
    def own(x):
        if 'matrix' in x: return np.array(x['matrix']).reshape(4, 4).T
        m = np.eye(4); a, b, c, d = x.get('rotation', [0, 0, 0, 1])
        turn = np.array([[1-2*(b*b+c*c), 2*(a*b-c*d), 2*(a*c+b*d)], [2*(a*b+c*d), 1-2*(a*a+c*c), 2*(b*c-a*d)], [2*(a*c-b*d), 2*(b*c+a*d), 1-2*(a*a+b*b)]])
        m[:3, :3] = turn*np.array(x.get('scale', [1, 1, 1])); m[:3, 3] = x.get('translation', [0, 0, 0]); return m
    def world(i):
        m = own(nodes[i])
        while i in parent: i = parent[i]; m = own(nodes[i])@m
        return m
    def triangles(i):
        out = []; x = nodes[i]
        if 'mesh' in x:
            m = world(i)
            for p in doc['meshes'][x['mesh']]['primitives']:
                v = accessor(p['attributes']['POSITION']); v = (m@np.c_[v, np.ones(len(v))].T).T[:, :3]
                out.append(v[accessor(p['indices']).astype(int).ravel()].reshape(-1, 3, 3) if 'indices' in p else v.reshape(-1, 3, 3))
        for c in x.get('children', []): out += triangles(c)
        return out
    skip = ('Nose0', 'Nose2', 'NoseWing', 'RearWing', 'Tail0', 'Tail2', 'Pod0', 'Pod2', 'Floor2')
    return np.concatenate([t for i, x in enumerate(nodes) if i not in parent and x.get('name') not in skip for t in triangles(i)])

def fill(tri, h, low, shape, gap=0):
    """Cubes that the surface touches, then everything the outside air cannot reach."""
    edge = np.linalg.norm(tri-np.roll(tri, 1, 1), axis=2).max(1); solid = np.zeros(shape, bool)
    for k in range(0, 200):
        pick = tri[(np.ceil(edge/(h*.45)).astype(int) == k+1) | ((k == 0) & (edge < 1e-9))]
        if not len(pick): continue
        n = k+1; a, b = np.meshgrid(np.arange(n+1)/n, np.arange(n+1)/n); ok = a+b <= 1+1e-9; a, b = a[ok], b[ok]
        for part in np.array_split(pick, max(1, len(pick)*len(a)//2000000+1)):
            p = part[:, None, 0]*(1-a-b)[None, :, None]+part[:, None, 1]*a[None, :, None]+part[:, None, 2]*b[None, :, None]
            q = np.floor((p.reshape(-1, 3)-low)/h).astype(int); q = q[((q >= 0) & (q < shape)).all(1)]; solid[q[:, 0], q[:, 1], q[:, 2]] = True
    # Panels of a closed body leave narrow gaps. They are bridged for finding the outside, then the outside grows back.
    ball = ndimage.iterate_structure(ndimage.generate_binary_structure(3, 1), gap) if gap else None
    wide = ndimage.binary_dilation(solid, ball) if gap else solid
    label, _ = ndimage.label(~wide); out = label == label[-1, -1, -1]
    return ~(ndimage.binary_dilation(out, ball) & ~solid) if gap else ~out

def solve(solid, h):
    """Perturbation potential. x = 0 and y = 0 are mirrors, the other sides are far away."""
    air = ~solid; number = -np.ones(solid.shape, int); number[air] = np.arange(air.sum()); n = air.sum()
    rows, cols, vals, rhs, diag = [], [], [], np.zeros(n), np.zeros(n)
    for axis in range(3):
        a = number.take(range(solid.shape[axis]-1), axis).ravel(); b = number.take(range(1, solid.shape[axis]), axis).ravel()
        both = (a >= 0) & (b >= 0); rows += [a[both], b[both]]; cols += [b[both], a[both]]; vals += [np.ones(2*both.sum())]
        np.add.at(diag, a[both], 1); np.add.at(diag, b[both], 1)
        if axis == 2:  # the wall has to cancel the wind
            wall = (a >= 0) & (b < 0); np.add.at(rhs, a[wall], WIND*h); wall = (a < 0) & (b >= 0); np.add.at(rhs, b[wall], -WIND*h)
        for end in ((-1,) if axis < 2 else (0, -1)): q = number.take(end, axis).ravel(); np.add.at(diag, q[q >= 0], 2)
    m = sparse.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (n, n))
    lhs = sparse.diags(diag)-m; pre = LinearOperator((n, n), lambda r: r/diag)
    phi, info = cg(lhs, -rhs, rtol=1e-6, maxiter=4000, M=pre); assert info == 0
    full = np.zeros(solid.shape); full[air] = phi; u = []
    for axis in range(3):
        step = np.diff(full, axis=axis)/h; lo = [slice(None)]*3; hi = [slice(None)]*3; lo[axis] = slice(None, -1); hi[axis] = slice(1, None)
        open_ = air[tuple(lo)] & air[tuple(hi)]; face = np.where(open_, step+(WIND if axis == 2 else 0), 0)
        edge = np.full([1 if k == axis else s for k, s in enumerate(solid.shape)], WIND if axis == 2 else 0.)
        first = edge if axis == 2 else edge*0
        # Only open sides count. The closed steps of the cubes are not in the real, smooth skin.
        f = np.concatenate([first, face, edge], axis); w = np.concatenate([edge*0+1, open_.astype(float), edge*0+1], axis)
        one, two = [q.take(range(solid.shape[axis]), axis) for q in (f, w)], [q.take(range(1, solid.shape[axis]+1), axis) for q in (f, w)]
        u.append((one[0]+two[0])/np.maximum(1, one[1]+two[1]))
    u = np.stack(u); u[:, solid] = 0; return u

def carry(u, solid, h, blur=1.0):
    """Smooths over the steps of the cubes and carries the values a little way into the car, so that they can be read at its skin."""
    w = ndimage.gaussian_filter((~solid).astype(float), blur, mode='nearest'); v = np.stack([ndimage.gaussian_filter(c, blur, mode='nearest') for c in u])/np.maximum(w, .02)
    far = w < .12; at = ndimage.distance_transform_edt(far, return_distances=False, return_indices=True); return v[:, at[0], at[1], at[2]]

def grid(tri, h, gap, room=(13, 12, 22.4)):
    shape = (int(room[0]/h), int(room[1]/h), int(2*room[2]/h)); low = np.array([0, 0, -room[2]]); return fill(tri, h, low, shape, gap), low

def sample(v, low, h, p): return np.stack([ndimage.map_coordinates(c, ((p-low)/h-.5).T, order=1, mode='nearest') for c in v], 1)

def skin_cp(v, low, h, p, n, near=.35, far=.70, reach=.45):
    """Two readings off the skin, drawn out to the skin itself: the speed changes quickly there."""
    a, b = sample(v, low, h, p+n*near), sample(v, low, h, p+n*far); u = a+(a-b)*reach/(far-near)
    u -= (u*n).sum(1, keepdims=True)*n; return 1-(u**2).sum(1)

if __name__ == '__main__' and sys.argv[1:] == ['sphere']:
    for h in (.32, .24, .16):
        r = 2.4; c = np.array([0, 7.0, 0]); low = np.array([0, 0, -13.44]); shape = (int(12/h), int(14/h), int(26.88/h))
        x, y, z = [low[k]+(np.arange(shape[k])+.5)*h for k in range(3)]; solid = (x[:, None, None]**2+(y[None, :, None]-c[1])**2+z[None, None]**2) < r*r
        v = carry(solve(solid, h), solid, h)
        m = [int(q/STORE) for q in (12, 14, 26.88)]; v = sample(v, low, h, np.stack(np.meshgrid(*[low[i]+(np.arange(m[i])+.5)*STORE for i in range(3)], indexing='ij'), -1).reshape(-1, 3)).T.reshape(3, *m)
        k = np.arange(2000)+.5; a = np.arccos(1-2*k/2000); b = np.pi*(1+5**.5)*k; n = np.stack([abs(np.sin(a)*np.cos(b)), np.sin(a)*np.sin(b), np.cos(a)], 1)
        got = skin_cp(v, low, STORE, c+r*n, n); want = 1-2.25*(1-n[:, 2]**2); print(f'cell {h}: sphere radius {r/h:.0f} cells, Cp error rms {np.sqrt(np.mean((got-want)**2)):.3f}, mean {np.mean(got-want):+.3f}, lowest {got.min():.2f} (exact -1.25)')
elif __name__ == '__main__':
    h = .16; out = {}; size = [round((b-a)/STORE) for a, b in BOX.values()]
    for car, name in ((1, 'GW-01'), (2, 'GW-02'), (3, 'GW-03'), (4, 'GW-04')):
        solid, low = grid(read(root/'models'/f'{name}.glb'), h, 1 if car in (1, 3) else 4); v = carry(solve(solid, h), solid, h)
        p = np.stack(np.meshgrid(*[a+(np.arange(s)+.5)*STORE for (a, _), s in zip(BOX.values(), size)], indexing='ij'), -1).reshape(-1, 3)
        u = sample(v, low, h, p).reshape(*size, 3).transpose(2, 1, 0, 3); print(name, 'solid', f'{solid.mean():.3f}', 'speed', np.linalg.norm(u, axis=-1).min().round(2), np.linalg.norm(u, axis=-1).max().round(2))
        out[car] = base64.b64encode(np.clip(np.round((u+2)/4*255), 0, 255).astype(np.uint8).tobytes()).decode()
    (root/'src'/'scene'/'FlowFields.js').write_text('// Made by aero/bake_flow.py. Air velocity round each car, without its wings: three bytes a point, (v + 2) / 4, wind 1 towards -z.\n'
        f'export const flowBox = {json.dumps({**BOX, "size": size})};\nexport const flowData = {json.dumps(out)};\n', encoding='utf8')
