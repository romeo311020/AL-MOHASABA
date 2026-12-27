"""Regenerates the logo files. The wordmark is drawn as strokes, so it needs no font."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent

def mark(tile, ink, rule, x=0, radius=12):
    return (f'<g transform="translate({x} 0)"><rect width="48" height="48" rx="{radius}" fill="{tile}"/>'
            f'<path d="M13 29V12.5l11 11 11-11V29" fill="none" stroke="{ink}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="M13 34.5h22M13 39h22" stroke="{rule}" stroke-width="2.2" stroke-linecap="round"/></g>')

GLYPHS = {  # width, path on a 0..16 high grid
    'A': (12, 'M0 16L6 0L12 16M2.6 10.5H9.4'), 'L': (9, 'M0 0V16H9'),
    'M': (14, 'M0 16V0L7 9L14 0V16'), 'O': (13, 'M6.5 0C10 0 13 3 13 8S10 16 6.5 16S0 13 0 8S3 0 6.5 0Z'),
    'H': (11, 'M0 0V16M11 0V16M0 8H11'), 'S': (10, 'M9.5 2.5C8.5 .8 7 0 5 0C2.5 0 .8 1.6 .8 3.8C.8 9 10 6.8 10 12C10 14.4 8 16 5 16C2.8 16 1 15 0 13.2'),
    'B': (10, 'M0 0V16H5.5C8.5 16 10 14.4 10 12S8.5 8 5.5 8H0M5.5 8C8 8 9.2 6.2 9.2 4S8 0 5.5 0H0'),
}

def wordmark(ink, x0):
    x, out = x0, []
    for ch in 'AL MOHASABA':
        if ch == ' ': x += 9; continue
        w, d = GLYPHS[ch]
        out.append(f'<path transform="translate({x} 16)" d="{d}"/>'); x += w + 5.5
    return f'<g fill="none" stroke="{ink}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">{"".join(out)}</g>', x

def svg(w, body, h=48, label='AL MOHASABA'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">{body}</svg>\n'

LIGHT = ('#16335c', '#ffffff', '#8fb4e8', '#16335c')
DARK = ('#e8eef8', '#12213a', '#3f6fb5', '#e8eef8')
for name, (tile, ink, rule, text) in (('light', LIGHT), ('dark', DARK)):
    words, end = wordmark(text, 62)
    (root / f'brand/logo-on-{name}.svg').write_text(svg(round(end), mark(tile, ink, rule) + words))
    (root / f'brand/mark-on-{name}.svg').write_text(svg(48, mark(tile, ink, rule)))
(root / 'public/favicon.svg').write_text(svg(48, mark(*LIGHT[:3])))
(root / 'brand/app-icon.svg').write_text(svg(48, mark(*LIGHT[:3], radius=0)))
