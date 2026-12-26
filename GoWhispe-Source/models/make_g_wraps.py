"""Compose the G car side wraps after the concept art in 本地资料/Previews/G/概念稿/.

Graphics only: no baked wheels, Halo or line art, because the model supplies those.
u runs tail (z=-11) to nose (z=11), v runs floor to y=5.5, matching Finish.js.
The left flank shares u, so its lettering is stored mirrored. The sidepod emblems are
transparent decals that Finish.js projects at an angle; both face the nose.
Run: python models/make_g_wraps.py
"""
from pathlib import Path
import re
import cv2
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

here = Path(__file__).resolve().parent
art = here.parent.parent / '本地资料' / 'Previews' / 'G' / '概念稿'
out = here.parent / 'src' / 'textures'
W, H, S = 2048, 768, 2


def px(z, y):
    return ((z+11)/22*W*S, (1-y/5.5)*H*S)


def curve(pts, k=24):
    p = [pts[0], *pts, pts[-1]]
    res = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(k):
            u = i/k
            res.append([.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(-a[j]+3*b[j]-3*c[j]+d[j])*u**3) for j in range(len(b))])
    return res+[list(pts[-1])]


def base(stops):
    stops = sorted(stops)
    v = np.linspace(5.5, 0, H*S)
    col = np.stack([np.interp(v, [s[0] for s in stops], [s[1][i] for s in stops]) for i in range(3)], -1)
    return Image.fromarray(np.repeat(col[:, None], W*S, 1).astype(np.uint8))


def ribbon(im, pts, color):
    """(z, y, width) centreline that tapers with its width."""
    c = curve(pts)
    ImageDraw.Draw(im).polygon([px(z, y+w/2) for z, y, w in c]+[px(z, y-w/2) for z, y, w in reversed(c)], fill=color)


def wordmark(color, h):
    """Rasterise brand/GoWhispe-wordmark.svg (M L H V Q Z only) at pixel height h."""
    svg = (here.parent/'brand'/'GoWhispe-wordmark.svg').read_text(encoding='utf-8')
    k = h/98
    full = Image.new('L', (round(574*k), h), 0)
    for d in re.findall(r' d="([^"]+)"', svg):
        layer = Image.new('L', full.size, 0)
        for sub in d.split('M')[1:]:
            pts, cur = [], (0, 0)
            for cmd, args in re.findall(r'([MLHVQZ])([^MLHVQZ]*)', 'M'+sub):
                v = [float(n) for n in re.findall(r'-?[\d.]+', args)]
                if cmd in 'ML':
                    for i in range(0, len(v), 2):
                        cur = (v[i], v[i+1]); pts.append(cur)
                elif cmd == 'H':
                    cur = (v[-1], cur[1]); pts.append(cur)
                elif cmd == 'V':
                    cur = (cur[0], v[-1]); pts.append(cur)
                elif cmd == 'Q':
                    for i in range(0, len(v), 4):
                        p0, p1, p2 = cur, v[i:i+2], v[i+2:i+4]
                        for t in np.linspace(.1, 1, 10):
                            pts.append(tuple((1-t)**2*p0[j]+2*t*(1-t)*p1[j]+t*t*p2[j] for j in (0, 1)))
                        cur = tuple(p2)
            one = Image.new('L', full.size, 0)
            skew = np.tan(np.radians(-13))
            ImageDraw.Draw(one).polygon([((x+skew*y+195-176)*k, (y+17-12)*k) for x, y in pts], fill=255)
            layer = ImageChops.difference(layer, one)   # even-odd holes
        full = ImageChops.lighter(full, layer)
    im = Image.new('RGBA', full.size, color)
    im.putalpha(full)
    return im


def save(im, name, words=()):
    for side in ('right', 'left'):
        o = im.copy()
        for pic, z, y, w in words:
            h = w*pic.height/pic.width
            e = pic.resize((round(w/22*W*S), round(h/5.5*H*S)), Image.LANCZOS)
            if side == 'left':
                e = e.transpose(Image.FLIP_LEFT_RIGHT)
            x0, y0 = px(z, y)
            o.paste(e, (round(x0-e.width/2), round(y0-e.height/2)), e)
        o.resize((W, H), Image.LANCZOS).save(out/f'{name}-{side}.jpg', quality=92)


# Sidepod decals: 6.6 x 2.7 model units, x tail to nose. Must match `pods` in Finish.js.
PW, PH, U = 6.6, 2.7, 400


def pod():
    return Image.new('RGBA', (round(PW*U), round(PH*U)))


def save_pod(im, name):
    im.resize((im.width//2, im.height//2), Image.LANCZOS).save(out/name, quality=90, method=6)
    print(name, (out/name).stat().st_size)


def concave(cx, cy, rx, ry, waist, k=24):
    """Four-point star whose edges are smooth inward curves."""
    tips = [(0, -ry), (rx, 0), (0, ry), (-rx, 0)]
    pts = []
    for (ax, ay), (bx, by) in zip(tips, tips[1:]+tips[:1]):
        mx, my = (ax+bx)*waist, (ay+by)*waist
        for t in np.arange(k)/k:
            pts.append((cx+(1-t)**2*ax+2*t*(1-t)*mx+t*t*bx, cy+(1-t)**2*ay+2*t*(1-t)*my+t*t*by))
    return pts


# Carbon Drift: brushed silver crown, graphite flank, one teal line from tail to nose
im = base([(5.5, (150, 156, 163)), (4.6, (128, 134, 142)), (3.7, (62, 68, 77)), (2.9, (38, 43, 51)), (0, (22, 25, 31))])
ImageDraw.Draw(im).rectangle([px(-11, 5.5), px(-7.9, 2.75)], fill='#20252d')
teal = '#12c9b4'
ribbon(im, [(-4.3, 1.75, .02), (-3.2, 1.25, .1), (-1.6, .98, .17), (.4, 1.0, .2), (2.4, 1.42, .21), (4.6, 1.95, .19), (7, 1.92, .13), (9.3, 1.55, .06), (10.6, 1.22, .01)], teal)
ribbon(im, [(-7.95, 2.95, .02), (-9.2, 3.12, .16), (-10.7, 3.6, .3)], teal)
silver = '#c3cad2'
ribbon(im, [(-3.4, 1.12, .01), (-1.6, .77, .035), (.4, .78, .04), (2.4, 1.2, .04), (4.6, 1.74, .035), (7, 1.76, .02), (8.6, 1.6, .01)], silver)
save(im, 'gw01-carbon-drift', [(wordmark('#dfe4e9', 220), -3.75, 3.42, 2.1)])

p = pod()
d = ImageDraw.Draw(p)
cx, cy = 5.15*U, 1.3*U
# Halftone wake behind the star, fading toward the tail
for i in range(30):
    for j in range(-7, 8):
        x = cx-.62*U-i*.125*U
        y = cy+j*.125*U
        edge = 1-abs(j)/(8.2-i*.2)
        size = .034*U*(1-i/31)**.8*min(1, 2.2*edge)
        if edge > 0 and size > 2 and np.hypot((x-cx)/(1.0*U), (y-cy)/(1.2*U)) > .62:
            c = (21, 214, 191) if (i+j) % 3 else (178, 189, 199)
            d.ellipse((x-size, y-size, x+size, y+size), fill=c+(round(235*(1-i/33)),))
# Silver arcs in the four quadrants
for sx in (-1, 1):
    for sy in (-1, 1):
        arc = [(.30, .92), (.40, .56), (.60, .36), (.88, .26)]
        inner = [(.88, .26), (.53, .29), (.33, .49), (.30, .92)]
        d.polygon([(cx+sx*a*U*.98, cy+sy*b*U*1.02) for a, b in curve(arc)+curve(inner)], fill=(204, 211, 219, 255))
d.polygon(concave(cx, cy, 1.12*U, 1.27*U, .055), fill=(16, 205, 183, 255))
# Facets: the lower-right half of every arm is darker, so the star reads as cut metal
shade = Image.new('L', p.size, 0)
ImageDraw.Draw(shade).polygon(concave(cx, cy, 1.12*U, 1.27*U, .055), fill=255)
half = Image.new('L', p.size, 0)
h = ImageDraw.Draw(half)
r9 = 1.4*U
for a0, a1 in ((0, 45), (90, 135), (180, 225), (270, 315)):
    h.polygon([(cx, cy)]+[(cx+r9*np.cos(np.radians(a)), cy+r9*np.sin(np.radians(a))) for a in (a0, a1)], fill=255)
p.paste((9, 142, 132, 255), (0, 0), ImageChops.multiply(shade, half))
d.polygon(concave(cx, cy, .31*U, .36*U, .14), fill=(18, 24, 31, 255))
save_pod(p, 'gw01-carbon-pod.webp')

# Rosso Whisper: deep red, gold line along the airbox and a graphite tail behind a gold edge
im = base([(5.5, (196, 22, 32)), (3.4, (184, 18, 28)), (1.6, (150, 12, 22)), (0, (92, 8, 16))])
d = ImageDraw.Draw(im)
d.rectangle([px(-11, 5.5), px(-7.9, 2.75)], fill='#24262b')
edge = [(-6.2, 2.5), (-4.0, 1.95), (-2.7, 1.1), (-2.2, .4)]
d.polygon([px(*p) for p in [(-11, 2.5)]+[tuple(q) for q in curve(edge)]+[(-2.2, 0), (-11, 0)]], fill='#24262b')
gold = '#dcbf86'
ribbon(im, [(z, y, w) for (z, y), w in zip(edge, (.03, .09, .11, .11))], gold)
ribbon(im, [(-7.4, 2.55, .02), (-5.6, 3.3, .07), (-3.9, 4.18, .09), (-2.4, 4.6, .09), (-1.2, 4.62, .06)], gold)
ribbon(im, [(1.2, 3.02, .02), (3.6, 2.72, .08), (6.4, 2.28, .08), (9.6, 1.5, .03)], gold)
ribbon(im, [(1.6, 2.78, .01), (3.6, 2.55, .03), (6.4, 2.12, .03), (9.2, 1.45, .01)], '#f0e4c6')
ribbon(im, [(z-.24, y-.1, w) for (z, y), w in zip(edge, (.01, .03, .035, .035))], '#a98a50')
save(im, 'gw01-rosso-whisper', [(wordmark('#ecdcb4', 220), -3.75, 3.42, 2.1)])

# Eagle shield. The bird is traced from the concept at 24x so its edge is sharp; the frame is redrawn.
src = Image.open(art/'GW-01-concept-rosso-whisper.jpg').convert('L').crop((104, 318, 161, 381))
K = 24
big = np.asarray(src.resize((src.width*K, src.height*K), Image.BICUBIC)).astype(np.float32)
big = cv2.GaussianBlur(big, (0, 0), 7)
bird = ((big > 118)*255).astype(np.uint8)


def shield(grow):
    c = (131.9, 349)
    half = [(131.9, 321.6), (137.2, 324.4), (143.6, 326.4), (156.3, 329.2), (156.6, 340), (155.2, 349.5), (151.6, 358.5), (145, 367.4), (138.4, 373.2), (131.9, 377.4)]
    pts = curve(half[:1]+half[1:4], 8)+curve(half[3:], 12)
    pts = pts+[(2*c[0]-x, y) for x, y in reversed(pts)]
    return [((c[0]+(x-c[0])*grow-104)*K, (c[1]+(y-c[1])*grow-318)*K) for x, y in pts]


keep = Image.new('L', (src.width*K, src.height*K), 0)
ImageDraw.Draw(keep).polygon(shield(.775), fill=255)
bird = Image.fromarray(bird)
bird = ImageChops.multiply(bird, keep).filter(ImageFilter.GaussianBlur(2))
crest = Image.new('RGBA', keep.size)
d = ImageDraw.Draw(crest)
for grow, color in ((1.03, '#7d6330'), (1.015, '#ecd49a'), (.965, '#a5833f'), (.95, '#15171b'), (.915, '#e8ebee'), (.865, '#17191e')):
    d.polygon(shield(grow), fill=color)
v = np.linspace(0, 1, crest.height)[:, None, None]
metal = np.array([252, 253, 255])*(1-v)+np.array([176, 184, 194])*v
metal = Image.fromarray(np.repeat(metal, crest.width, 1).astype(np.uint8))
crest.paste(metal, (0, 0), bird)
crest = crest.crop(crest.getbbox())
p = pod()
h = round(2.34*U)
crest = crest.resize((round(h*crest.width/crest.height), h), Image.LANCZOS)
p.alpha_composite(crest, (round(5.1*U-crest.width/2), round(1.28*U-h/2)))
save_pod(p, 'gw01-rosso-pod.webp')
