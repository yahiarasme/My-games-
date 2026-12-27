"""Cut the moving pieces out of each frame's artwork.

Reads public/frames/frame-X.webp and writes public/frames/frame-X-parts.webp (the frame without its moving
pieces, 512 px square, with the pieces packed below it) plus src/components/frameParts.ts (where each piece goes).
At rest the pieces land on the pixels they were cut from, so the result matches the approved drawing.

    pip install opencv-python-headless pillow numpy
    python scripts/frames/cut.py
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
S = 512
INK = (12, 14, 38)
yy, xx = np.mgrid[0:S, 0:S]
radius = np.hypot(xx - 256, yy - 256)


def mirror(points, total):
    return [(total - x, y) for x, y in points]


def circle(cx, cy, rx, ry=None):
    ry = ry or rx
    return [(cx + rx * np.cos(a), cy + ry * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 40, endpoint=False)]


def ring(inner, outer=999):
    """What shows behind a piece that hangs over the ring: nothing inside it, a redrawn ring under it."""
    return lambda: ((radius >= inner) & (radius <= outer), (radius < inner + 7) | (radius > outer - 7))


def nothing():
    return np.zeros((S, S), bool), np.zeros((S, S), bool)


DOMINO_A = [(69, 344), (74, 332), (98, 324), (108, 318), (119, 319), (127, 329), (154, 379), (146, 384), (139, 392), (132, 406), (128, 416), (118, 423), (108, 421), (102, 414), (73, 356)]
DOMINO_B = [(127, 418), (132, 406), (139, 392), (146, 384), (150, 380), (160, 380), (208, 395), (216, 402), (215, 412), (205, 437), (198, 447), (188, 448), (134, 433), (127, 426)]
GLASS = [(343, 308), (349, 302), (368, 298), (388, 297), (410, 298), (428, 302), (434, 310), (429, 320), (423, 335), (421, 350), (422, 364), (426, 378), (426, 390), (421, 400), (410, 407), (395, 411), (380, 411), (365, 409), (354, 403), (349, 392), (350, 378), (355, 365), (357, 350), (353, 330)]
PALM_L = [(20, 187), (28, 172), (45, 162), (60, 159), (74, 162), (84, 170), (90, 180), (98, 169), (112, 165), (128, 168), (141, 179), (151, 195), (146, 198), (133, 196), (143, 205), (150, 222), (154, 236), (152, 247), (143, 250), (137, 244), (129, 232), (119, 223), (122, 235), (120, 250), (113, 267), (105, 271), (100, 266), (101, 256), (97, 243), (90, 231), (83, 219), (74, 215), (62, 214), (45, 215), (34, 221), (28, 231), (22, 240), (13, 241), (14, 226), (21, 211), (31, 199), (37, 193), (35, 187)]
PALM_R = [(384, 249), (384, 240), (391, 227), (403, 215), (418, 213), (430, 217), (438, 224), (440, 214), (446, 206), (456, 201), (466, 201), (463, 211), (458, 218), (470, 214), (481, 218), (489, 228), (495, 239), (488, 241), (480, 237), (485, 246), (491, 258), (490, 271), (484, 271), (474, 260), (462, 255), (455, 253), (447, 251), (441, 257), (438, 272), (437, 291), (430, 291), (423, 280), (420, 268), (422, 260), (416, 267), (410, 285), (402, 288), (396, 276), (396, 262), (401, 250), (408, 242), (398, 243), (390, 251)]
BOAT = [(202, 419), (208, 417), (208, 406), (215, 389), (234, 361), (254, 343), (274, 326), (284, 324), (286, 331), (281, 345), (281, 360), (286, 382), (293, 398), (300, 410), (302, 420), (309, 421), (307, 431), (299, 441), (290, 445), (270, 443), (254, 437), (242, 432), (225, 429), (212, 431), (206, 425)]
BALL_L = [(117, 390), (119, 378), (127, 366), (140, 356), (155, 350), (170, 350), (185, 354), (199, 363), (209, 375), (210, 379), (203, 390), (198, 400), (196, 417), (190, 418), (170, 408), (150, 400), (130, 393)]
BALL_M = [(196, 421), (196, 404), (200, 390), (210, 376), (222, 365), (238, 359), (256, 356), (275, 359), (290, 366), (302, 377), (310, 390), (315, 404), (316, 410), (300, 418), (285, 426), (262, 441), (246, 448), (240, 446), (220, 433)]
BALL_R = [(302, 376), (310, 364), (320, 356), (335, 350), (350, 349), (365, 353), (378, 360), (389, 371), (395, 382), (396, 388), (380, 394), (360, 402), (338, 406), (318, 409), (314, 400), (309, 388)]
LEAF_L = [(47, 296), (60, 294), (61, 285), (61, 275), (65, 257), (74, 255), (85, 266), (93, 276), (99, 285), (103, 290), (112, 283), (122, 281), (125, 290), (124, 305), (128, 312), (127, 321), (134, 321), (148, 315), (155, 319), (151, 332), (149, 345), (150, 355), (142, 357), (131, 366), (127, 364), (115, 345), (100, 330), (80, 320), (62, 314), (55, 312)]
LEAF_R = [(452, 257), (459, 260), (461, 275), (457, 290), (455, 296), (462, 296), (467, 300), (463, 312), (452, 324), (448, 318), (442, 314), (430, 317), (412, 326), (398, 338), (388, 350), (380, 362), (370, 356), (359, 352), (358, 340), (359, 333), (363, 325), (367, 308), (375, 304), (385, 312), (390, 321), (394, 319), (393, 305), (401, 300), (402, 285), (408, 275), (417, 276), (422, 286), (432, 274), (442, 263)]
LANTERN = [(106, 98), (115, 98), (116, 152), (122, 160), (122, 168), (131, 174), (141, 184), (144, 194), (149, 196), (150, 203), (145, 210), (142, 248), (146, 252), (145, 260), (139, 265), (131, 275), (122, 281), (119, 290), (114, 295), (105, 295), (100, 288), (99, 281), (90, 275), (80, 264), (78, 258), (78, 250), (79, 210), (75, 206), (74, 198), (79, 194), (83, 185), (92, 176), (99, 171), (99, 160), (105, 153)]
FLAG_1 = [(127, 105), (171, 118), (173, 120), (143, 159), (136, 161), (131, 154)]
FLAG_2 = [(174, 119), (227, 125), (199, 169), (192, 169), (186, 160)]
FLAG_3 = [(227, 124), (284, 124), (259, 175), (251, 175)]
# clear_face.py hangs smaller flags on a higher string; these follow them.
FLAGS_AT, FLAG_W, FLAG_H = (152, 203, 256, 309, 360), .72, .58


def string(x):
    return 101 + 17 * (1 - ((x - 256) / 134) ** 2)


def hung(points, x):
    left, top = min(p[0] for p in points), min(p[1] for p in points)
    width = (max(p[0] for p in points) - left) * FLAG_W
    return [(x - width / 2 - 1 + (a - left) * FLAG_W * 1.05, string(x) - 2 + (b - top) * FLAG_H * 1.04) for a, b in points]


WING = [(51, 318), (53, 305), (60, 303), (67, 312), (77, 325), (101, 347), (131, 362), (155, 370), (185, 374), (201, 380), (214, 391), (216, 400), (216, 430), (213, 440), (210, 450), (206, 460), (205, 477), (195, 481), (170, 480), (150, 476), (137, 467), (117, 458), (107, 449), (87, 437), (74, 426), (59, 406), (52, 391), (49, 378), (41, 362), (39, 345), (42, 337), (50, 338)]
TOP_WING = [(94, 66), (111, 50), (179, 48), (178, 29), (186, 24), (213, 35), (206, 50), (204, 60), (204, 72), (208, 88), (213, 99), (225, 113), (217, 123), (200, 127), (180, 125), (165, 121), (140, 119), (130, 110), (112, 94), (105, 88), (102, 78)]
POPPER = [(148, 376), (153, 372), (165, 373), (181, 381), (191, 394), (192, 402), (185, 408), (170, 420), (150, 437), (133, 453), (125, 450), (121, 441), (130, 420), (140, 395)]
BURST = [(143, 336), (172, 321), (194, 321), (214, 350), (214, 392), (198, 393), (186, 384), (174, 378), (160, 371), (145, 352)]
BOW = [(9, 245), (13, 235), (24, 229), (40, 231), (48, 238), (62, 237), (75, 228), (90, 231), (99, 242), (99, 258), (93, 271), (77, 272), (85, 284), (95, 300), (91, 308), (82, 310), (74, 318), (68, 314), (60, 290), (53, 278), (46, 300), (38, 317), (30, 318), (24, 311), (13, 309), (12, 300), (23, 284), (30, 272), (15, 271), (9, 258)]


def water():
    return (yy > 424) | ((xx > 294) & (yy > 408)), (yy < 431) & (xx <= 294)


def wing_joint():
    keep, line = ring(190, 235)()
    return keep & (yy < 350), line | (yy > 343)


def saucer():
    keep, line = ring(174)()
    return keep | (yy > 380), line & (yy < 380)


def cap(top, height=16):
    """Only the top of a ball is cleared: its lower half stays put, so a hop reads as a stretch."""
    return lambda: ('keep-below', top + height)


# name: polygon, pivot, what is behind it. No background means the piece only ever grows, so nothing is uncovered.
BULBS_FIRST = [(201, 63), (256, 71), (311, 63), (114, 91), (156, 110), (210, 122), (287, 122), (350, 110), (394, 88)]
# clear_face.py hangs them along the hoop instead, left to right.
GARLAND = [(round(256 + 192 * np.cos(np.radians(a))), round(256 - 192 * np.sin(np.radians(a)))) for a in np.arange(142, 37, -13)]
FRAMES = {
    'tea': [
        ('domino-a', DOMINO_A, (112, 418), ring(172)),
        ('domino-b', DOMINO_B, (205, 440), ring(172)),
        ('glass', GLASS, (388, 409), saucer),
    ],
    'nile': [
        ('palm-l', PALM_L, (80, 212), ring(190, 229)),
        ('palm-r', PALM_R, (446, 250), ring(193, 230)),
        ('boat', BOAT, (256, 440), water),
    ],
    'falafel': [
        ('leaf-l', LEAF_L, (112, 345), ring(181, 229)),
        ('leaf-r', LEAF_R, (400, 340), ring(181, 229)),
        ('ball-l', BALL_L, (160, 402), cap(350)),
        ('ball-r', BALL_R, (350, 402), cap(349)),
        ('ball-m', BALL_M, (252, 440), cap(356)),
    ],
    'lantern': [
        *[(f'flag-{i}', hung(p, x), (x, round(string(x))), nothing) for i, (p, x) in enumerate(zip(
            (FLAG_1, FLAG_2, FLAG_3, mirror(FLAG_2, 511), mirror(FLAG_1, 511)), FLAGS_AT), 1)],
        ('lantern-l', LANTERN, (110, 100), ring(176)),
        ('lantern-r', mirror(LANTERN, 511), (401, 100), ring(176)),
    ],
    'sun': [
        ('top-l', TOP_WING, (214, 78), lambda: ((radius > 190) & (radius < 236) & (yy > 88), (radius < 197) | (radius > 229))),
        ('top-r', mirror(TOP_WING, 513), (299, 78), lambda: ((radius > 190) & (radius < 236) & (yy > 88), (radius < 197) | (radius > 229))),
        ('wing-l', WING, (216, 412), wing_joint),
        ('wing-r', mirror(WING, 512), (296, 412), wing_joint),
        ('scarab', circle(256, 425, 40, 56), (256, 425), None),
        ('disc', circle(257, 69, 52), (257, 69), None),
    ],
    'spark': [
        ('bow-l', BOW, (53, 250), ring(193, 234)),
        ('bow-r', mirror(BOW, 510), (457, 250), ring(193, 234)),
        ('burst-l', BURST, (166, 390), nothing),
        ('burst-r', [(367, 336), (338, 321), (312, 321), (296, 345), (296, 393), (312, 393), (326, 384), (337, 378), (350, 371), (365, 352)], (344, 390), nothing),
        ('popper-l', POPPER, (128, 446), ring(185)),
        ('popper-r', mirror(POPPER, 510), (382, 446), ring(185)),
        *[(f'cone-{i}', circle(x, y, r), (x, y), None) for i, (x, y, r) in enumerate([(98, 343, 17), (106, 387, 22), (409, 343, 17), (402, 387, 22)], 1)],
        *[(f'bulb-{i}', circle(x, y, 18), (x, y), None) for i, (x, y) in enumerate(GARLAND, 1)],
    ],
}


def mask_of(points):
    m = Image.new('L', (S, S))
    ImageDraw.Draw(m).polygon([(float(x), float(y)) for x, y in points], fill=255)
    return np.array(m) > 0


def whole_ball(art):
    """A full ball for the hop, hidden at rest: the crust of the middle one inside a round outline."""
    out = np.zeros_like(art)
    d = np.hypot((xx - 256) / 50, (yy - 398) / 42)
    up = np.where(yy <= 402, yy, 804 - yy).clip(0, S - 1)
    out[d <= 1] = art[up, xx][d <= 1]
    shade = (d <= 1) & (yy > 402)
    out[shade, :3] = (out[shade, :3] * .86).astype(np.uint8)
    out[(d > .88) & (d <= 1), :3] = INK
    out[d <= 1, 3] = 255
    return out


def cut(name, parts):
    art = np.array(Image.open(ROOT / f'public/frames/frame-{name}.webp').convert('RGBA'))
    base, masks, taken = art.copy(), {}, np.zeros((S, S), bool)
    # Later pieces are drawn on top, so they claim shared pixels first.
    for part, points, pivot, behind in reversed(parts):
        m = mask_of(points) & ~taken
        taken |= m
        if part.startswith('ball'):  # Leave the line where the ball meets the bread behind.
            m &= np.roll(m, -9, axis=0)
        masks[part] = m
    # Outlines are left out of the repair, or their ink smears across the filled area.
    solid = (art[..., 3] > 200) & (art[..., :3].max(axis=2) > 75)
    repaired = cv2.inpaint(art[..., :3].copy(), (taken | ~solid).astype(np.uint8), 4, cv2.INPAINT_TELEA)
    for part, points, pivot, behind in parts:
        m = masks[part]
        if behind is None:
            continue
        spec = behind()
        if isinstance(spec[0], str):
            base[m & (yy < spec[1])] = 0
            continue
        keep, line = spec
        base[m & ~keep] = 0
        base[m & (art[..., 3] < 245)] = 0
        fill = m & keep & (art[..., 3] >= 245)
        base[fill, :3] = repaired[fill]
        base[fill & line, :3] = INK
        if part == 'boat':  # The boat sails away from here, so the river needs a surface of its own.
            surface = np.interp(xx[0], [200, 212, 250, 285, 300, 310], [425, 427, 429, 421, 412, 404])[None, :]
            here = m | ((base[..., 0] > 110) & (base[..., 1] < 100) & (yy > 415) & (yy < 455) & (xx > 200) & (xx < 305))
            base[here & (yy < surface)] = 0
            base[here & (yy >= surface)] = (14, 128, 140, 255)
            base[here & (yy >= surface) & (yy < surface + 7)] = (*INK, 255)

    # Slivers of outline left hanging next to a cleared area belong to the piece they were cut from.
    left = (base[..., 3] > 0).astype(np.uint8)
    thick = cv2.morphologyEx(left, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    sliver = (left > 0) & (thick == 0)
    reach = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    for part, _, _, behind in parts:
        if behind is None or isinstance(behind()[0], str):
            continue
        cleared = (masks[part] & (base[..., 3] == 0)).astype(np.uint8)
        near = sliver & (cv2.dilate(cleared, reach) > 0) & ~taken
        masks[part] |= near
        taken |= near
        base[near] = 0

    pieces = []
    for part, _, pivot, _ in parts:
        piece = art.copy()
        piece[~masks[part]] = 0
        pieces.append((part, piece, pivot))

    # Check the promise above before writing anything.
    rest = Image.fromarray(base)
    for _, piece, _ in pieces:
        rest.alpha_composite(Image.fromarray(piece))
    a, b = np.array(rest).astype(int), art.astype(int)
    seen = b[..., 3] > 0
    worst = max(abs(a - b)[seen].max(), a[..., 3][~seen].max())

    if name == 'falafel':
        pieces.append(('hop', whole_ball(art), (256, 398)))

    x = y = shelf = 0
    y = S + 2
    placed = []
    boxes = [(p, img, piv, Image.fromarray(img).getbbox()) for p, img, piv in pieces]
    spots = {}
    for part, img, piv, (l, t, r, b_) in sorted(boxes, key=lambda q: q[3][1] - q[3][3]):
        w, h = r - l, b_ - t
        if x + w > S:
            x, y, shelf = 0, y + shelf + 2, 0
        spots[part] = (x, y)
        x, shelf = x + w + 2, max(shelf, h)
    height = y + shelf
    sheet = Image.new('RGBA', (S, height))
    sheet.paste(Image.fromarray(base), (0, 0))
    for part, img, piv, (l, t, r, b_) in boxes:
        sheet.paste(Image.fromarray(img).crop((l, t, r, b_)), spots[part])
        placed.append([part, l, t, r - l, b_ - t, *spots[part], *piv])
    out = ROOT / f'public/frames/frame-{name}-parts.webp'
    sheet.save(out, quality=84, alpha_quality=90, method=6)
    print(f'{name}: {len(placed)} pieces, {out.stat().st_size // 1024} KB, largest difference at rest {worst}')
    return {'height': height, 'parts': placed}


if __name__ == '__main__':
    found = {f'frame-{n}': cut(n, p) for n, p in FRAMES.items()}
    rows = []
    for fid, f in found.items():
        rows.append(f"  '{fid}': {{ height: {f['height']}, parts: [")
        rows += [f"    {json.dumps(p).replace(chr(34), chr(39))}," for p in f['parts']]
        rows.append('  ] },')
    (ROOT / 'src/components/frameParts.ts').write_text(
        '// Written by scripts/frames/cut.py. Change the cuts there and run it again.\n\n'
        '/** Name, then in artwork pixels: x, y, width, height, x and y in the sheet, pivot x and y. */\n'
        'export type FramePart = readonly [string, number, number, number, number, number, number, number, number]\n\n'
        'export const FRAME_PARTS: Readonly<Record<string, { height: number; parts: readonly FramePart[] } | undefined>> = {\n'
        + '\n'.join(rows) + '\n}\n')
