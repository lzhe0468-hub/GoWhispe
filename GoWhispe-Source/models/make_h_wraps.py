"""Compose the H car side wraps from the concept art in 本地资料/Previews/H/概念稿/.

One texture per flank. u runs tail to nose, v runs top to floor, matching the
side projection in Finish.js. The left flank samples the same u, so its lettering
is stored mirrored and reads correctly on the car. The big sidepod emblems are separate
transparent decals: Finish.js projects them at an angle so they wrap onto the pod's top.
Run: python models/make_h_wraps.py
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

here = Path(__file__).resolve().parent
art = here.parent.parent / '本地资料' / 'Previews' / 'H' / '概念稿'
out = here.parent / 'src' / 'textures'
W, H = 2048, 768


def load(name):
    return np.asarray(Image.open(art / name).convert('RGB')).astype(np.float32)


def ramp(x, a, b):
    return np.clip((x-a)/(b-a), 0, 1)


def cut(rgb, alpha, box):
    x0, y0, x1, y1 = box
    a = Image.fromarray((alpha[y0:y1, x0:x1]*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))
    im = Image.fromarray(rgb[y0:y1, x0:x1].clip(0, 255).astype(np.uint8)).convert('RGBA')
    im.putalpha(a)
    bb = a.point(lambda v: 255 if v > 24 else 0).getbbox()
    return im.crop(bb)


def fill(rgb, known, steps=260):
    """Diffuse known colours into the gaps left by the lettering."""
    small = (rgb.shape[1]//4, rgb.shape[0]//4)
    k = np.asarray(Image.fromarray((known*255).astype(np.uint8)).resize(small, Image.BOX)).astype(np.float32)/255
    c = np.stack([np.asarray(Image.fromarray((rgb[..., i]*known).clip(0, 255).astype(np.uint8)).resize(small, Image.BOX)) for i in range(3)], -1).astype(np.float32)
    base, bk = c.copy(), k.copy()
    for _ in range(steps):
        c = (np.roll(c, 1, 0)+np.roll(c, -1, 0)+np.roll(c, 1, 1)+np.roll(c, -1, 1))/4
        k = (np.roll(k, 1, 0)+np.roll(k, -1, 0)+np.roll(k, 1, 1)+np.roll(k, -1, 1))/4
        c = base+(1-bk[..., None])*c
        k = bk+(1-bk)*k
    c = c/np.maximum(k[..., None], 1e-3)
    big = np.asarray(Image.fromarray(c.clip(0, 255).astype(np.uint8)).resize((rgb.shape[1], rgb.shape[0]), Image.BICUBIC)).astype(np.float32)
    return rgb*known[..., None]+big*(1-known[..., None])


def base(stops):
    v = np.linspace(0, 1, H)
    col = np.stack([np.interp(v, [s[0] for s in stops], [s[1][i] for s in stops]) for i in range(3)], -1)
    return Image.fromarray(np.repeat(col[:, None], W, 1).astype(np.uint8)).convert('RGBA')


def put(canvas, im, centre, width, angle=0, flip=False):
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im = im.resize((width, round(im.height*width/im.width)), Image.LANCZOS)
    im = im.rotate(angle, Image.BICUBIC, expand=True)
    canvas.alpha_composite(im, (round(centre[0]-im.width/2), round(centre[1]-im.height/2)))


def save(canvas, name):
    canvas.convert('RGB').save(out/name, quality=90, subsampling=0)
    print(name, (out/name).stat().st_size)


# Pod decals cover 8.1 x 3.0 model units. x runs tail to nose. Must match `pods` in Finish.js.
def sheet():
    return Image.new('RGBA', (1620, 600))


def save_decal(im, name):
    im.save(out/name, quality=88, method=6)
    print(name, (out/name).stat().st_size)


# --- NINJAGO LEGENDS -------------------------------------------------------
car = load('GW-03-concept-blue-blaze.jpg')
decal = load('GW-03-decal-blue-ninja.jpg')
warm = ramp(car[..., 0]-car[..., 2], 25, 75)
fin = cut(car, warm, (285, 285, 600, 352))
badge_box = (90, 288, 186, 380)
badge_alpha = np.maximum(warm, ramp(car.min(-1), 95, 135))
badge = np.zeros(car.shape[:2], np.uint8)
bx0, by0, bx1, by1 = badge_box
badge[by0:by1, bx0:bx1] = badge_alpha[by0:by1, bx0:bx1] > .4
badge = cv2.morphologyEx(badge, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
_, lab, stat, _ = cv2.connectedComponentsWithStats(badge)
badge = (lab == 1+np.argmax(stat[1:, 4])).astype(np.float32)
mask = cut(car, badge, badge_box)

bg = decal[20:60, 20:60].reshape(-1, 3).mean(0)
diff = np.abs(decal-bg).max(-1)
solid = ramp(diff, 26, 60)
flame_known = ramp(decal[..., 0]-decal[..., 2], 40, 90)


def largest(alpha, close=0):
    m = (alpha > .5).astype(np.uint8)
    if close:
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((close, close), np.uint8))
    _, lab, stat, _ = cv2.connectedComponentsWithStats(m)
    return (lab == 1+np.argmax(stat[1:, 4])).astype(np.float32)


# The nose-side decal is the artwork itself without the small LEGENDS line.
def blank_legends(m):
    m = m.copy()
    m[513:, 432:930] = 0
    return m


x0, y0, x1, y1 = 200, 255, 1180, 525
core = np.zeros_like(solid)
core[y0:y1, x0:x1] = (solid*(1-flame_known))[y0:y1, x0:x1]
core = blank_legends(core)
# Opening drops the thin dark lines that outline the flames.
word = largest(cv2.morphologyEx((core > .5).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))).astype(np.float32))
filled = cv2.morphologyEx(word.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
near = cv2.dilate(filled, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
full = blank_legends(solid)
art_right = cut(decal, full, (60, 170, 1290, 545))
letters = cut(decal, core*cv2.dilate(filled, np.ones((3, 3), np.uint8)), (190, 250, 1190, 530))
# A wider navy keyline hides most of the seam where the word is swapped.
pad = Image.new('RGBA', (letters.width+36, letters.height+36))
pad.paste(letters, (18, 18))
ring = cv2.dilate((np.asarray(pad.getchannel('A')) > 90).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))).astype(np.float32)
key = Image.new('RGBA', pad.size, (12, 26, 66, 255))
key.putalpha(Image.fromarray((ramp(cv2.GaussianBlur(ring, (0, 0), 1.6), .3, .7)*255).astype(np.uint8)))
key.alpha_composite(pad)
letters = key
# The other flank keeps the flame streaming aft, so the lettering is lifted off,
# the gap is refilled in the flame's own flat colours, and the word goes back flipped.
known = ((flame_known > .6) & (near == 0)).astype(np.float32)
tone = fill(decal, known, 420)
flat = np.array([(236, 38, 22), (250, 96, 24), (253, 150, 48), (253, 212, 92)], np.float32)
band = flat[np.digitize(cv2.GaussianBlur(tone[..., 1], (0, 0), 4), (70, 112, 176))]
band = cv2.GaussianBlur(band, (0, 0), .8)
silhouette = (full > .5).astype(np.uint8)
edges, _ = cv2.findContours(silhouette, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
body = cv2.drawContours(np.zeros_like(silhouette), [max(edges, key=cv2.contourArea)], -1, 1, -1)
body = cv2.morphologyEx(body, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71)))
body = cv2.GaussianBlur(body.astype(np.float32), (0, 0), 1)
outer = full*(near == 0)
rgb = np.where(((near > 0) & (body > .3))[..., None], band, decal)
flame = cut(rgb, np.maximum(outer, body), (60, 170, 1290, 545))

blue = [(0, (18, 74, 206)), (.45, (24, 104, 236)), (.72, (16, 70, 190)), (1, (9, 26, 84))]
for side in ('right', 'left'):
    c = base(blue)
    put(c, fin, (610, 235), 520, 14)
    put(c, fin, (1470, 520), 330, -10)
    put(c, mask, (172, 362), 118)
    save(c, f'gw03-ninjago-legends-{side}.jpg')

    d = sheet()
    if side == 'right':
        put(d, art_right, (815, 300), 1560)
    else:
        put(d, flame, (815, 300), 1560)
        put(d, letters, (815, 312), 1560*letters.width//art_right.width, flip=True)
    save_decal(d, f'gw03-ninjago-pod-{side}.webp')

# --- Violet phantom --------------------------------------------------------
car = load('GW-03-concept-purple-dynasty.jpg')
r, g, b = car[..., 0], car[..., 1], car[..., 2]
gold = ramp(r-b, 12, 55)
teal = ramp(g-r, 25, 60)*ramp(g, 90, 130)
accent = np.maximum(gold, teal)
# Ghost: enlarged first, then cut along its gold outline (traced in concept-art pixels).
K = 6
gx0, gy0, gx1, gy1 = 424, 360, 724, 490
patch = Image.fromarray(car[gy0:gy1, gx0:gx1].astype(np.uint8)).resize(((gx1-gx0)*K, (gy1-gy0)*K), Image.LANCZOS)
p = cv2.bilateralFilter(np.asarray(patch), 9, 26, 7).astype(np.float32)
p = np.clip(p+.9*(p-cv2.GaussianBlur(p, (0, 0), 5)), 0, 255)


def at(pts):
    return [((x+.5-gx0)*K, (y+.5-gy0)*K) for x, y in pts]


outline = [
    (442, 401.5), (449, 407), (460, 410.5), (475, 410.5), (489, 406), (499, 401), (507, 395), (518, 392.5), (531, 394),
    (543, 392.5), (545, 389), (552, 385.5), (565, 384), (578, 386), (590, 390), (602, 392.5), (612, 393), (619, 391.5), (622, 389),
    (617, 385), (611, 379), (607.5, 370.5), (613, 375), (622, 375), (632, 371), (645, 369.5), (658, 370.5), (669, 376),
    (677, 385), (681.5, 397), (681.5, 409), (677.5, 420.5), (683, 421), (690, 418.5), (698, 421), (703, 428), (704.5, 436),
    (700, 445), (692.5, 449.5), (689, 444), (683, 443.5), (679, 452), (669, 459), (656, 461), (650.5, 459.5), (655, 455),
    (648, 456.5), (640, 463), (632, 469), (622, 473.5), (612, 476.5), (598, 478), (603, 473), (592, 476), (580, 476), (567, 472),
    (554, 465), (568, 464), (572, 461), (567, 459), (556, 461), (544, 462), (534, 459), (533, 452), (524, 449), (512, 445),
    (505, 438), (499, 429), (512, 431), (518, 429), (513, 426.5), (500, 427.5), (485, 429), (468, 427.5), (455, 420.5), (446, 410)]
mask = Image.new('L', patch.size, 0)
ImageDraw.Draw(mask).polygon(at(outline), fill=255)
soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(5))).astype(np.float32)/255
ghost = Image.fromarray(p.astype(np.uint8)).convert('RGBA')
ghost.putalpha(Image.fromarray((ramp(soft, .38, .62)*255).astype(np.uint8)))
# Lightning is redrawn behind it so nothing of the painted bodywork comes along.
bolts = [
    [(494, 375, .6), (515, 386, 2.2), (532, 380, 3), (543, 392, 3), (556, 402, 2)],
    [(462, 392, .5), (481, 398, 1.7), (492, 391, 2.2), (504, 402, 1.6)],
    [(568, 374, .5), (581, 379, 1.7), (595, 379, 2.2), (601, 388, 2.2), (616, 398, 1.6)],
    [(472, 437, .5), (491, 441, 2), (498, 441, 2.6), (514, 449, 2.8), (528, 460, 3.2), (538, 450, 2.6), (551, 441, 2)],
    [(450, 446, .5), (474, 454, 1.6), (488, 446, 2), (497, 440, 1.8)],
    [(626, 460, 1.6), (638, 472, 2.6), (650, 468, 1.8), (666, 471, .4)]]


def bolt_layer(extra, colour):
    m = Image.new('L', patch.size, 0)
    dr = ImageDraw.Draw(m)
    for pts in bolts:
        for (xa, ya, wa), (xb, yb, wb) in zip(pts, pts[1:]):
            n = np.array([ya-yb, xb-xa])/np.hypot(xb-xa, yb-ya)/2
            q = [(xa+n[0]*(wa+extra), ya+n[1]*(wa+extra)), (xb+n[0]*(wb+extra), yb+n[1]*(wb+extra)),
                 (xb-n[0]*(wb+extra), yb-n[1]*(wb+extra)), (xa-n[0]*(wa+extra), ya-n[1]*(wa+extra))]
            dr.polygon(at(q), fill=255)
    layer = Image.new('RGBA', patch.size, colour+(255,))
    layer.putalpha(m)
    return layer


full_ghost = Image.new('RGBA', patch.size)
for extra, colour, blur in [(3, (255, 190, 60), 9), (1.1, (240, 178, 58), 1), (0, (255, 240, 178), 1)]:
    full_ghost.alpha_composite(bolt_layer(extra, colour).filter(ImageFilter.GaussianBlur(blur)))
full_ghost.alpha_composite(ghost)
ghost = full_ghost.crop(full_ghost.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox())
swoosh = cut(car, accent, (300, 256, 536, 303))
bolt = cut(car, accent, (765, 366, 958, 426))
tail = cut(car, accent, (72, 290, 196, 348))
stripe_a = accent.copy()
yy, xx = np.mgrid[:car.shape[0], :car.shape[1]]
stripe_a[(xx > 440) & (yy < 440)] = 0
stripe = cut(car, largest(cv2.GaussianBlur(stripe_a, (0, 0), .8), 3)*stripe_a, (250, 342, 545, 480))

violet = [(0, (74, 30, 160)), (.45, (104, 44, 200)), (.72, (66, 28, 146)), (1, (30, 12, 78))]
for side in ('right', 'left'):
    c = base(violet)
    put(c, swoosh, (590, 185), 430, 9)
    put(c, stripe, (520, 520), 330, 6)
    put(c, bolt, (1450, 505), 380, -4)
    put(c, tail, (172, 372), 170)
    save(c, f'gw03-violet-phantom-{side}.jpg')
d = sheet()
glow = sheet()
put(glow, ghost, (850, 300), 1390)
halo = glow.getchannel('A').filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(255, int(v*.9)))
d.paste(Image.new('RGBA', d.size, (36, 12, 92, 255)), (0, 0), halo)
d.alpha_composite(glow)
save_decal(d, 'gw03-violet-pod.webp')
