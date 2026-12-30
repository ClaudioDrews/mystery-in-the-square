"""Carve the signs of src/runes.js out of Chinese characters.

    python3 scripts/runes.py

Reads the text in src/runes.js and rewrites its table of signs, one for each character. A character keeps three
to five straight cuts, the ones that cover most of its ink on a coarse grid, and none of them is horizontal: it is
how one writes across the grain of wood. Needs numpy, ImageMagick and the font Noto Sans CJK.
"""
import itertools, json, pathlib, re, subprocess
import numpy as np

SOURCE = pathlib.Path(__file__).parent.parent / 'src/runes.js'
W, H, STEP = 2, 4, 12           # cells of the grid, pixels in a cell
PAD = 4
NODES = [(x, y) for x in range(W + 1) for y in range(H + 1)]


def ink(char):
    """The character stretched over the grid."""
    w, h = W * STEP * 2, H * STEP
    # A character that is one flat stroke would become a block if stretched.
    size = ['-gravity', 'center', '-resize', f'{w}x{h}', '-extent', f'{w}x{h}'] if char == '一' else ['-resize', f'{w}x{h}!']
    raw = subprocess.run(['magick', '-background', 'black', '-fill', 'white', '-font', 'Noto-Sans-CJK-SC', '-pointsize', '96',
                          'label:' + char, '-trim', '+repage', *size, '-bordercolor', 'black', '-border', str(PAD),
                          '-depth', '8', 'gray:-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(h + 2 * PAD, w + 2 * PAD) / 255


def cut(a, b):
    """What a cut covers, in the same pixels as the ink."""
    ys, xs = np.mgrid[0:H * STEP + 2 * PAD, 0:W * STEP * 2 + 2 * PAD]
    (ax, ay), (bx, by) = [(PAD + x * STEP * 2, PAD + y * STEP) for x, y in (a, b)]
    dx, dy = bx - ax, by - ay
    t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    return np.hypot(xs - ax - t * dx, ys - ay - t * dy) < 3.5


CUTS = {(a, b): cut(a, b) for a, b in itertools.combinations(NODES, 2)
        if (a[0] == b[0] and b[1] - a[1] >= 2) or (a[0] != b[0] and 1 <= abs(a[1] - b[1]) <= 2 * abs(a[0] - b[0]))}


def carve(char, taken):
    left, chosen = ink(char).copy(), []
    while len(chosen) < 5:
        def worth(c):
            m = CUTS[c]
            joined = not chosen or any((m & CUTS[o]).any() for o in chosen)
            along = max((m & CUTS[o]).sum() / m.sum() for o in chosen) if chosen else 0
            return left[m].sum() - .3 * m.sum() - (0 if joined else 60) - 250 * (along > .5)
        best = max((c for c in CUTS if c not in chosen), key=worth)
        if len(chosen) >= (1 if char == '一' else 3) and worth(best) < 25 and frozenset(chosen) not in taken:
            break
        chosen.append(best)
        left[CUTS[best]] = 0
    # Two characters never share a sign.
    while frozenset(chosen) in taken:
        chosen[-1] = next(c for c in CUTS if c not in chosen and frozenset(chosen[:-1] + [c]) not in taken)
    taken.add(frozenset(chosen))
    return ''.join(f'M{1 + ax * 4} {1 + ay * 3}L{1 + bx * 4} {1 + by * 3}' for (ax, ay), (bx, by) in sorted(chosen))


source = SOURCE.read_text()
text = ''.join(re.search(rf'const {name} = `(.*?)`', source, re.S)[1] for name in ('TEXT', 'ORDER'))
taken, signs = set(), {}
for char in dict.fromkeys(re.findall(r'[\u4e00-\u9fff]', text)):
    signs[char] = carve(char, taken)
table = ',\n'.join('        ' + ', '.join(f"{c}: '{d}'" for c, d in row) for row in itertools.batched(signs.items(), 4))
SOURCE.write_text(re.sub(r'const SIGNS = \{.*?\};', lambda _: 'const SIGNS = {\n' + table + '\n    };', source, flags=re.S))
print(len(signs), 'signs')
