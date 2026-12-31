"""Draws src/arrows.woff2: the arrows of the page, in the colour of the text around them.

Phones have their own pictures for some of these characters, small and hard to read. With a font of the game in front,
every arrow is the same everywhere. Run it after a change here: python3 scripts/arrows.py (needs fonttools and brotli).
"""
from math import cos, pi, sin
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

WIDE, MIDDLE = 900, 350  # of a letter 1000 high; the middle is that of the capitals
ARROW = [(-390, 65), (20, 65), (20, 270), (390, 0), (20, -270), (20, -65), (-390, -65)]
TRIANGLE = [(-260, 330), (320, 0), (-260, -330)]
# character: shape, eighths of a turn from the right, against the clock
SIGNS = {'→': (ARROW, 0), '↗': (ARROW, 1), '↑': (ARROW, 2), '↖': (ARROW, 3), '←': (ARROW, 4), '↙': (ARROW, 5),
         '↓': (ARROW, 6), '↘': (ARROW, 7), '▶': (TRIANGLE, 0), '▲': (TRIANGLE, 2), '◀': (TRIANGLE, 4), '▼': (TRIANGLE, 6)}


def glyph(shape, eighths):
    pen, a = TTGlyphPen(None), eighths * pi / 4
    for i, (x, y) in enumerate(shape):
        at = (round(WIDE / 2 + x * cos(a) - y * sin(a)), round(MIDDLE + x * sin(a) + y * cos(a)))
        (pen.lineTo if i else pen.moveTo)(at)
    pen.closePath()
    return pen.glyph()


names = {c: f'uni{ord(c):04X}' for c in SIGNS}
font = FontBuilder(1000)
font.setupGlyphOrder(['.notdef', *names.values()])
font.setupCharacterMap({ord(c): n for c, n in names.items()})
font.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), **{names[c]: glyph(*s) for c, s in SIGNS.items()}})
font.setupHorizontalMetrics({n: (WIDE, font.font['glyf'][n].xMin if n != '.notdef' else 0) for n in font.font.getGlyphOrder()})
font.setupHorizontalHeader(ascent=800, descent=-200)
font.setupNameTable({'familyName': 'Arrows', 'styleName': 'Regular'})
font.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
font.setupPost()
font.font['head'].created = font.font['head'].modified = 0
font.font.recalcTimestamp = False
font.font.flavor = 'woff2'
font.font.save(Path(__file__).parent.parent / 'src/arrows.woff2')
