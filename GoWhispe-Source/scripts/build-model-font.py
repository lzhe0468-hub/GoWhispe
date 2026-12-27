"""Supplement the home model names without changing the shared race font.
Rebuild with Python, fonttools and brotli. Outlines use an upright 700-unit cap.
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from fontTools.pens.transformPen import TransformPen

letters = {
    'L': (797, 'M0 0 V700 H215 V172 H775 L689 0 Z'),
    'B': (946, 'M0 0 V700 H592 Q830 700 830 524 Q830 395 728 360 Q850 333 850 199 Q850 0 608 0 Z '
          'M215 421 H535 Q611 421 611 481 Q611 541 535 541 H215 Z '
          'M215 159 H552 Q630 159 630 223 Q630 287 552 287 H215 Z'),
    'D': (971, 'M0 0 V700 H540 Q874 700 874 409 V291 Q874 0 540 0 Z '
          'M215 172 H510 Q656 172 656 302 V398 Q656 528 510 528 H215 Z'),
    'X': (974, 'M0 0 L317 358 L19 700 H290 L458 492 L628 700 H889 L586 358 L900 0 H626 L447 220 L268 0 Z'),
    'K': (949, 'M0 0 V700 H215 V441 H337 L588 700 H865 L514 362 L875 0 H588 L336 268 H215 V0 Z'),
}
font = FontBuilder(1000, isTTF=True)
glyphs = {'.notdef': TTGlyphPen(None).glyph()}
metrics = {'.notdef': (500, 0)}
for char, (advance, outline) in letters.items():
    pen = TTGlyphPen(None)
    parse_path(outline, TransformPen(pen, (1, 0, 162/700, 1, 0, 0)))
    glyphs[char] = pen.glyph()
    metrics[char] = (advance, 0)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap({ord(c):c for c in letters})
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics)
font.setupHorizontalHeader(ascent=860, descent=-160)
font.setupNameTable(dict(familyName='GoWhispe Model', styleName='Regular', psName='GoWhispeModel-Regular'))
font.setupOS2(sTypoAscender=860, sTypoDescender=-160, usWinAscent=860, usWinDescent=160)
font.setupPost()
font.font.flavor = 'woff2'
font.save(Path(__file__).resolve().parents[1]/'src/fonts/GoWhispe-Model.woff2')
