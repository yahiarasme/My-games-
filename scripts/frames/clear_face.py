"""Lift the bunting (frame-lantern) and the light bulbs (frame-spark) off the avatar's face.

Reads the first drawings from scripts/frames/art and writes public/frames. Run cut.py afterwards.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from cut import BULBS_FIRST, FLAG_1, FLAG_2, FLAG_3, FLAG_H, FLAG_W, FLAGS_AT, GARLAND, INK, S, circle, mask_of, mirror, radius, string, xx, yy

ROOT = Path(__file__).resolve().parents[2]
BIG = 4


def load(name):
    return np.array(Image.open(ROOT / f'scripts/frames/art/frame-{name}.webp').convert('RGBA'))


def piece(art, points):
    img = art.copy()
    img[~mask_of(points)] = 0
    im = Image.fromarray(img)
    box = im.getbbox()
    return im.crop(box), box


def line(im, points, width, colour):
    """A smooth line, drawn large and brought down."""
    layer = Image.new('RGBA', (S * BIG, S * BIG))
    d = ImageDraw.Draw(layer)
    pts = [(x * BIG, y * BIG) for x, y in points]
    d.line(pts, fill=colour, width=width * BIG, joint='curve')
    for x, y in (pts[0], pts[-1]):
        d.ellipse([x - width * BIG / 2, y - width * BIG / 2, x + width * BIG / 2, y + width * BIG / 2], fill=colour)
    im.alpha_composite(layer.resize((S, S), Image.LANCZOS))


def lantern():
    art = load('lantern')
    flags = [piece(art, p)[0] for p in (FLAG_1, FLAG_2, FLAG_3, mirror(FLAG_2, 511), mirror(FLAG_1, 511))]
    out = art.copy()
    # The string, the flags and the grey haze that filled the gap above them.
    hang = (yy > 96) & (yy < 180) & (xx > 123) & (xx < 388) & ((radius < 176) | (yy > 103))
    # The curtain's own lower edge: everything above this outline stays.
    keep = mask_of([(100, 60), (412, 60), (412, 92), (384, 101), (350, 103), (318, 99), (290, 95), (256, 112), (222, 95), (194, 99), (162, 103), (128, 101), (100, 92)])
    out[hang & ~keep] = 0
    haze = (art[..., 3] < 245) & (yy > 84) & (yy < 126) & (xx > 130) & (xx < 382) & (radius < 176)
    out[haze] = 0
    im = Image.fromarray(out)
    line(im, [(x, string(x)) for x in range(124, 389, 4)], 5, (*INK, 255))
    for f, x in zip(flags, FLAGS_AT):
        f = f.resize((round(f.width * FLAG_W), round(f.height * FLAG_H)), Image.LANCZOS)
        im.alpha_composite(f, (round(x - f.width / 2), round(string(x) - 2)))
    return im


def spark():
    art = load('spark')
    bulbs = [piece(art, circle(x, y, 18))[0] for x, y in BULBS_FIRST]
    out = art.copy()
    angle = np.degrees(np.arctan2(256 - yy, xx - 256))
    top = (angle > 36) & (angle < 144)
    out[top & (radius < 192)] = 0
    # A new stretch of the wooden hoop where the wires and bulbs used to cross it.
    hoop = top & (radius >= 190) & (radius <= 233)
    t = (radius - 190) / 43
    grain = np.sin(angle * 1.9 + np.sin(t * 5) * 2.5) * .5 + np.sin(angle * .7 + t * 9) * .5
    light, dark = np.array([226, 176, 104]), np.array([158, 98, 46])
    mix = np.clip(.18 + t * .72 + grain * .13, 0, 1)[..., None]
    out[hoop, :3] = (dark + (light - dark) * mix)[hoop]
    out[hoop, 3] = 255
    out[hoop & ((radius < 196) | (radius > 227)), :3] = INK
    out[top & (radius > 227) & (out[..., 3] > 0), :3] = INK
    im = Image.fromarray(out)
    for a in (58, 77, 101, 124):  # joints in the wood
        r, c, s = np.array([206, 220]), np.cos(np.radians(a)), np.sin(np.radians(a))
        line(im, [(256 + k * c + d, 256 - k * s) for k, d in zip(r, (0, 3))], 3, (92, 54, 26, 255))
    # One string that follows the hoop, dipping between its hooks.
    wire = [(256 + (207 - 5 * abs(np.sin(np.radians((a - 38) * 180 / 13)))) * np.cos(np.radians(a)),
             256 - (207 - 5 * abs(np.sin(np.radians((a - 38) * 180 / 13)))) * np.sin(np.radians(a))) for a in np.arange(38, 142.5, .5)]
    line(im, wire, 5, (*INK, 255))
    for b, (x, y) in zip(bulbs, GARLAND):
        im.alpha_composite(b, (round(x - b.width / 2), round(y - b.height / 2)))
    return im


if __name__ == '__main__':
    for name, draw in (('lantern', lantern), ('spark', spark)):
        im = draw()
        im.save(ROOT / f'public/frames/frame-{name}.webp', quality=90, alpha_quality=95, method=6)
        print(name, (ROOT / f'public/frames/frame-{name}.webp').stat().st_size // 1024, 'KB')
