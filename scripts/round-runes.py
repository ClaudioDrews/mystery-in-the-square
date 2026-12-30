"""Draw the round signs of src/runes.js out of Tamil characters.

    python3 scripts/round-runes.py

Reads the four pages of the cult (PAGES) in src/runes.js and rewrites its table ROUND, one sign for each syllable.
A syllable is thinned to a line, laid on its side, seen in a mirror, and its corners are rounded off: the rhythm of
the text stays, and nobody reads it. Needs numpy, ImageMagick with Raqm and the font Noto Sans Tamil.
"""
import pathlib, re, subprocess
import numpy as np

SOURCE = pathlib.Path(__file__).parent.parent / 'src/runes.js'
FONT = '/usr/share/fonts/noto/NotoSansTamil-Light.ttf'
SYLLABLE = r'[\u0b83-\u0bb9][\u0bbe-\u0bcd\u0bd7]*'
AROUND = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1)]
TALL = 14                       # height of a sign in the units of the drawing


def ink(syllable):
    raw = subprocess.run(['magick', '-background', 'black', '-fill', 'white', '-font', FONT, '-pointsize', '110', 'label:' + syllable,
                          '-trim', '+repage', '-bordercolor', 'black', '-border', '4', '-depth', '8', 'pgm:-'], capture_output=True, check=True).stdout
    _, size, _, data = raw.split(b'\n', 3)
    w, h = map(int, size.split())
    return np.frombuffer(data, np.uint8).reshape(h, w) > 110


def thin(a):
    """Zhang and Suen: down to lines one pixel wide."""
    a = a.astype(np.uint8)
    while True:
        gone = 0
        for turn in (0, 1):
            n = [np.roll(a, (-dy, -dx), (0, 1)) for dy, dx in AROUND]
            count = sum(n)
            steps = sum((n[i] == 0) & (n[(i + 1) % 8] == 1) for i in range(8))
            x, y = (n[0] * n[2] * n[4], n[2] * n[4] * n[6]) if turn == 0 else (n[0] * n[2] * n[6], n[0] * n[4] * n[6])
            out = (a == 1) & (count >= 2) & (count <= 6) & (steps == 1) & (x == 0) & (y == 0)
            a[out] = 0
            gone += out.sum()
        if not gone:
            return a


def lines(a):
    """The lines between ends and crossings."""
    dots = {(int(y), int(x)) for y, x in zip(*np.nonzero(a))}
    near = {p: [q for dy, dx in AROUND if (q := (p[0] + dy, p[1] + dx)) in dots] for p in dots}
    used, found = set(), []
    for start in sorted(dots, key=lambda p: (len(near[p]) == 2, p)):
        for q in near[start]:
            if frozenset((start, q)) in used:
                continue
            way = [start, q]
            used.add(frozenset((start, q)))
            while len(near[way[-1]]) == 2 and way[-1] != start:
                on = next(p for p in near[way[-1]] if p != way[-2])
                if frozenset((way[-1], on)) in used:
                    break
                used.add(frozenset((way[-1], on)))
                way.append(on)
            if len(way) > 11:
                found.append(way)
    return found


def fewer(way, most):
    """Only the points that make the shape."""
    a, b = np.array(way[0], float), np.array(way[-1], float)
    if np.allclose(a, b):
        half = len(way) // 2
        return way if half < 2 else fewer(way[:half + 1], most)[:-1] + fewer(way[half:], most)
    d = b - a
    off = [abs(d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0])) / np.hypot(*d) for p in way]
    i = int(np.argmax(off))
    return [way[0], way[-1]] if off[i] <= most else fewer(way[:i + 1], most)[:-1] + fewer(way[i:], most)


def draw(syllable):
    a = thin(ink(syllable))
    h, w = a.shape
    flat = w > 1.5 * h
    k = TALL / (h if flat else w)
    # Rows become columns and the other way round: on its side and in the mirror at once. A wide one is only mirrored.
    at = lambda p: np.array(((w - p[1]) * k, p[0] * k) if flat else (p[0] * k, p[1] * k))
    path = ''
    for way in lines(a):
        p = [at(q) for q in fewer(way, 6)]
        if len(p) == 2:
            # Nothing is straight.
            d = p[1] - p[0]
            p.insert(1, (p[0] + p[1]) / 2 + np.array((-d[1], d[0])) * .3)
        say = lambda q: '{:g} {:g}'.format(*np.round(q, 1))
        path += 'M' + say(p[0])
        for i in range(1, len(p) - 1):
            path += f'Q{say(p[i])} {say(p[-1] if i == len(p) - 2 else (p[i] + p[i + 1]) / 2)}'
    return [round((w if flat else h) * k, 1), path]


source = SOURCE.read_text()
text = re.search(r'const PAGES = \[(.*?)\];', source, re.S)[1]
signs = {s: draw(s) for s in dict.fromkeys(re.findall(SYLLABLE, text))}
table = ',\n'.join(f"        '{s}': [{w:g}, '{d}']" for s, (w, d) in signs.items())
SOURCE.write_text(re.sub(r'const ROUND = \{.*?\};', lambda _: 'const ROUND = {\n' + table + '\n    };', source, flags=re.S))
print(len(signs), 'signs')
