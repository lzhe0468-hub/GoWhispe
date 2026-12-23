"""Racing capitals drawn to the rules of the GoWhispe wordmark: 65 units tall, 20-unit
stems, 16-unit bars, slashed terminals, 13 degree lean. Only the letters the game sets
in this face are drawn (GHOST, START RACE, OUTRUN YOUR GHOST, WHISPER, WHIP, GOWHISPE).   python make_font.py OUT.woff2"""
import math, sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.areaPen import AreaPen
from fontTools.svgLib.path import parse_path

# letter: (advance, outer contour, holes)
glyphs = {
 'G': (78, 'M78 0L70 16H32Q20 16 20 29V38Q20 50 32 50H54V40H36L43 27H74V65H29Q0 65 0 40V27Q0 0 30 0Z'),
 'H': (78, 'M0 0H20V24H58V0H78V65H58V40H20V65H0Z'),
 'O': (82, 'M30 0H52Q82 0 82 27V38Q82 65 52 65H30Q0 65 0 38V27Q0 0 30 0Z', 'M32 16Q20 16 20 28V37Q20 49 32 49H50Q62 49 62 37V28Q62 16 50 16Z'),
 'S': (78, 'M78 0L70 16H27Q20 16 20 20.500Q20 25 27 25H52Q78 25 78 45Q78 65 50 65H0L8 49H50Q58 49 58 44.500Q58 40 50 40H26Q0 40 0 20Q0 0 28 0Z'),
 'T': (78, 'M0 0H78L70 16H49V65H29V16H0Z'),
 'A': (80, 'M30 0H50Q80 0 80 28V65H60V47H20V65H0V28Q0 0 30 0Z', 'M32 16Q20 16 20 28V32H60V28Q60 16 48 16Z'),
 'R': (80, 'M0 0H51Q79 0 79 23Q79 38 65 43L82 65H57L43 46H20V65H0Z', 'M20 16V31H50Q59 31 59 23.500Q59 16 50 16Z'),
 'C': (78, 'M78 0L70 16H32Q20 16 20 28V37Q20 49 32 49H76L68 65H30Q0 65 0 38V27Q0 0 30 0Z'),
 'U': (80, 'M0 0H20V37Q20 49 32 49H48Q60 49 60 37V0H80V38Q80 65 50 65H30Q0 65 0 38Z'),
 'N': (78, 'M0 0H21L58 36V0H78V65H57L20 29V65H0Z'),
 'P': (80, 'M0 0H51Q79 0 79 23.500Q79 47 51 47H20V65H0Z', 'M20 16V31H50Q59 31 59 23.500Q59 16 50 16Z'),
 'I': (20, 'M0 0H20V65H0Z'),
 'W': (110, 'M0 0H21L31 42L46 0H64L79 42L89 0H110L91 65H69L55 26L41 65H19Z'),
 'Y': (80, 'M0 0H23L40 24L57 0H80L50 42V65H30V42Z'),
 'E': (75, 'M75 0L67 16H20V25H65L58 39H20V49H73L65 65H0V0Z'),
}
EM, K, GAP = 1000, 700/65, 9          # cap height 700, gap between letters 9 units
lean = math.tan(math.radians(13))

def draw(contours):
    pen = TTGlyphPen(None)
    for i, d in enumerate(contours):
        rec = RecordingPen()
        # svg y goes down; flip, scale and lean around the baseline
        parse_path(d, TransformPen(rec, (K, 0, -K*lean, -K, 65*K*lean, 65*K)))
        area = AreaPen(None); rec.replay(area)
        # outer contours clockwise, holes counter-clockwise
        rec.replay(pen if (area.value < 0) == (i == 0) else ReverseContourPen(pen))
    return pen.glyph()

order = ['.notdef', 'space', *glyphs]
fb = FontBuilder(EM, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap({32: 'space', **{ord(c): c for c in glyphs}})
fb.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph(), **{c: draw(g[1:]) for c, g in glyphs.items()}})
glyf = fb.font['glyf']
adv = {'.notdef': 500, 'space': round(34*K), **{c: round((g[0]+GAP)*K) for c, g in glyphs.items()}}
fb.setupHorizontalMetrics({n: (adv[n], getattr(glyf[n], 'xMin', 0) or 0) for n in order})
fb.setupHorizontalHeader(ascent=860, descent=-160)
fb.setupNameTable({'familyName': 'GoWhispe Race', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=860, sTypoDescender=-160, usWinAscent=860, usWinDescent=160, sCapHeight=700)
fb.setupPost()
if sys.argv[1].endswith('woff2'): fb.font.flavor = 'woff2'
fb.save(sys.argv[1])
