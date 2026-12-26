"""The G and H of the GoWhispe wordmark as raised plates for the rear endplates. Used by petrol.py and build_hybrid_h.py.

Same outlines as brand/make_font.py: 65 units tall, 20-unit stems, slashed terminals, 13 degree lean.
As on the i of the wordmark, one end is cut off on the slash and takes the accent colour of the car.
"""
import math
import re

LEAN = math.tan(math.radians(13))
# letter: (width, body, accent). SVG units, y down.
LETTERS = {
    'G': (78, 'M57 0L49 16H32Q20 16 20 29V38Q20 50 32 50H54V40H36L43 27H74V65H29Q0 65 0 40V27Q0 0 30 0Z', 'M61 0H78L70 16H53Z'),
    'H': (78, 'M0 0H20V24H58V21L78 13V65H58V40H20V65H0Z', 'M58 0H78V9L58 17Z'),
}


def outline(path, steps=7):
    pts = []
    for cmd, args in re.findall(r'([MLHVQ])([^MLHVQZ]*)', path):
        n = [float(v) for v in re.findall(r'-?[\d.]+', args)]
        x, y = pts[-1] if pts else (0, 0)
        if cmd == 'H':
            pts.append((n[0], y))
        elif cmd == 'V':
            pts.append((x, n[0]))
        elif cmd == 'Q':
            for i in range(1, steps + 1):
                t = i / steps
                pts.append(tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for a, b, c in zip((x, y), n[:2], n[2:])))
        else:
            pts.append((n[0], n[1]))
    return pts


def letter_plates(letter, x, y, z, height, d, thickness=.045):
    """Yields (is_accent, vertices, faces). (x, y, z) is the centre on the outer face of a plate on side d."""
    width, *paths = LETTERS[letter]
    k = height / 65
    for accent, path in enumerate(paths):
        q = [(z - d * k * (u - width / 2 + LEAN * (32.5 - v)), y + k * (32.5 - v)) for u, v in outline(path)]
        n = len(q)
        vs = [(x + d * s, b, a) for s in (-.01, thickness) for a, b in q]
        fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        yield bool(accent), vs, fs
