#!/usr/bin/env python3
"""Génère les sprites des travaux du conseil syndical (public/sprites/) :
   - stair_lvl1..3.png (320x360) : textures de palier d'escalier, progression visible
   - light_lvl1..3.png : applique murale / plafonnier LED / lustre (fond transparent)
   - roof_lvl1..3.png  : bac de fleurs / bac+banc / pergola végétalisée (fond transparent)
Rendu vectoriel sur-échantillonné (SS=4) puis moyenné -> contours lissés style cartoon.
Usage : python3 tools/gen_works_sprites.py"""
import math
import os
import struct
import zlib
from array import array

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'public', 'sprites'))
os.makedirs(OUT, exist_ok=True)
SS = 4


def hx(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


class Img:
    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.px = array('f', [bg[0], bg[1], bg[2], bg[3] / 255.0] * (w * h * SS * SS))
        self.W, self.H = w * SS, h * SS

    def _set(self, x, y, c):
        if 0 <= x < self.W and 0 <= y < self.H:
            i = (y * self.W + x) * 4
            sa = c[3] / 255.0
            da = self.px[i + 3]
            oa = sa + da * (1 - sa)
            if oa <= 0:
                return
            for k in range(3):
                self.px[i + k] = (c[k] * sa + self.px[i + k] * da * (1 - sa)) / oa
            self.px[i + 3] = oa

    def rect(self, x0, y0, x1, y1, c):
        x0, y0, x1, y1 = int(x0 * SS), int(y0 * SS), int(x1 * SS), int(y1 * SS)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self._set(x, y, c)

    def circle(self, cx, cy, r, c):
        cx, cy, r = cx * SS, cy * SS, r * SS
        for y in range(int(cy - r), int(cy + r) + 1):
            for x in range(int(cx - r), int(cx + r) + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    self._set(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c):
        cx, cy, rx, ry = cx * SS, cy * SS, rx * SS, ry * SS
        for y in range(int(cy - ry), int(cy + ry) + 1):
            for x in range(int(cx - rx), int(cx + rx) + 1):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                    self._set(x, y, c)

    def poly(self, pts, c):
        pts = [(x * SS, y * SS) for x, y in pts]
        ys = [p[1] for p in pts]
        n = len(pts)
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for i in range(n):
                x1, y1 = pts[i]
                x2, y2 = pts[(i + 1) % n]
                if (y1 <= y < y2) or (y2 <= y < y1):
                    xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(xs[i]), int(xs[i + 1]) + 1):
                    self._set(x, y, c)

    def line(self, x0, y0, x1, y1, th, c):
        x0, y0, x1, y1, th = x0 * SS, y0 * SS, x1 * SS, y1 * SS, th * SS
        dx, dy = x1 - x0, y1 - y0
        L2 = dx * dx + dy * dy
        pad = int(th / 2) + 2
        for y in range(int(min(y0, y1) - pad), int(max(y0, y1) + pad) + 1):
            for x in range(int(min(x0, x1) - pad), int(max(x0, x1) + pad) + 1):
                t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / L2))
                px, py = x0 + t * dx, y0 + t * dy
                if (x - px) ** 2 + (y - py) ** 2 <= (th / 2) ** 2:
                    self._set(x, y, c)

    def rrect(self, x0, y0, x1, y1, rad, c):
        self.rect(x0 + rad, y0, x1 - rad, y1, c)
        self.rect(x0, y0 + rad, x1, y1 - rad, c)
        self.circle(x0 + rad, y0 + rad, rad, c)
        self.circle(x1 - rad, y0 + rad, rad, c)
        self.circle(x0 + rad, y1 - rad, rad, c)
        self.circle(x1 - rad, y1 - rad, rad, c)

    def vgrad(self, x0, y0, x1, y1, top, bottom):
        for y in range(int(y0 * SS), int(y1 * SS) + 1):
            t = (y / SS - y0) / max(1e-6, (y1 - y0))
            c = tuple(int(top[k] + (bottom[k] - top[k]) * t) for k in range(3)) + (255,)
            for x in range(int(x0 * SS), int(x1 * SS) + 1):
                self._set(x, y, c)

    def outline(self, x0, y0, x1, y1, th, c):
        self.rect(x0, y0, x1, y0 + th, c)
        self.rect(x0, y1 - th, x1, y1, c)
        self.rect(x0, y0, x0 + th, y1, c)
        self.rect(x1 - th, y0, x1, y1, c)

    def save(self, name):
        w, h = self.w, self.h
        raw = bytearray()
        for y in range(h):
            raw.append(0)
            for x in range(w):
                r = g = b = a = 0.0
                for sy in range(SS):
                    for sx in range(SS):
                        i = ((y * SS + sy) * self.W + (x * SS + sx)) * 4
                        r += self.px[i]
                        g += self.px[i + 1]
                        b += self.px[i + 2]
                        a += self.px[i + 3]
                n = SS * SS
                raw += bytes((
                    max(0, min(255, int(r / n))),
                    max(0, min(255, int(g / n))),
                    max(0, min(255, int(b / n))),
                    max(0, min(255, int(a / n * 255))),
                ))

        def ch(t, d):
            return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xFFFFFFFF)

        png = (b'\x89PNG\r\n\x1a\n'
               + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
               + ch(b'IDAT', zlib.compress(bytes(raw), 9))
               + ch(b'IEND', b''))
        with open(os.path.join(OUT, name), 'wb') as f:
            f.write(png)
        print('ok', name)


# ---------- palettes ----------
INK = hx('#2b2b33')
WOOD_D = hx('#6e4423')
WOOD = hx('#8a5a33')
WOOD_L = hx('#a9713d')
BRASS = hx('#c9973f')
BRASS_L = hx('#e8c26a')
CREAM = hx('#f7e8c8')
GLOW = hx('#ffd76a')


def stair_canvas(wall_top, wall_bot):
    im = Img(320, 360)
    im.vgrad(0, 0, 320, 360, wall_top, wall_bot)
    return im


def draw_window(im, x, y, w, h, pane):
    im.rrect(x - 5, y - 5, x + w + 5, y + h + 5, 6, INK)
    im.rrect(x - 2, y - 2, x + w + 2, y + h + 2, 4, WOOD_D)
    im.rect(x, y, x + w, y + h, pane)
    im.line(x + w / 2, y, x + w / 2, y + h, 4, WOOD_D)
    im.line(x, y + h / 2, x + w, y + h / 2, 4, WOOD_D)
    im.line(x + 4, y + 4, x + w - 8, y + 8, 3, hx('#fff3c9'))  # reflet


def draw_stairs(im, step_col, nosing, riser):
    pts = [(150, 292)]
    for i in range(6):
        pts.append((150 + i * 28, 292 - 18 * i))
        pts.append((150 + (i + 1) * 28, 292 - 18 * i))
    pts.append((320, 292))
    im.poly(pts, step_col)
    for i in range(6):
        x = 150 + i * 28
        y = 292 - 18 * i
        im.rect(x, y - 3, x + 28, y, nosing)
        im.rect(x + 26, y, x + 28, y + 18, riser)


def draw_railing(im, x0, y0, x1, y1, col, th, balusters=True, curls=False):
    for i in range(6):
        bx = 150 + i * 28 + 14
        by = 292 - 18 * i - 6
        top_y = y0 + (y1 - y0) * ((bx - x0) / (x1 - x0))
        if balusters:
            im.line(bx, by, bx, top_y, 3, col)
        if curls:
            im.circle(bx, (by + top_y) / 2, 4, col)
    im.line(x0, y0, x1, y1, th, col)
    im.line(x0, y0 + th, x1, y1 + th, 2, hx('#00000033'))


def draw_floor(im, col, y=292):
    im.rect(0, y, 320, 360, col)
    im.rect(0, y, 320, y + 4, INK)


def gen_stair_lvl1():
    im = stair_canvas(hx('#faf3e0'), hx('#efe0c2'))
    im.rect(0, 330, 320, 360, hx('#d9c9a3'))  # plinthe
    draw_window(im, 34, 42, 92, 108, GLOW)
    draw_window(im, 210, 30, 78, 92, hx('#ffe9a8'))
    draw_floor(im, hx('#cbb489'))
    draw_stairs(im, hx('#6b93c4'), hx('#8fb4dd'), hx('#54779f'))
    draw_railing(im, 146, 252, 322, 178, hx('#3f6b4f'), 5)
    # petite plante en pot sur une marche
    im.rect(258, 246, 276, 262, hx('#b55d3c'))
    im.circle(267, 238, 10, hx('#3f8f5a'))
    im.circle(261, 244, 7, hx('#57b06f'))
    im.circle(273, 244, 7, hx('#2f7d4f'))
    im.save('stair_lvl1.png')


def gen_stair_lvl2():
    im = stair_canvas(hx('#f0e2c4'), hx('#e2cfa6'))
    # boiseries (wainscot) avec panneaux
    im.rect(0, 236, 320, 330, WOOD)
    for px in (14, 94, 174, 254):
        im.outline(px, 246, px + 66, 320, 3, WOOD_D)
    im.rect(0, 330, 320, 360, hx('#d9c9a3'))
    # tableau encadré doré
    im.rect(120, 60, 186, 120, BRASS)
    im.rect(126, 66, 180, 114, hx('#7fb2d9'))
    im.circle(153, 90, 14, hx('#e8c26a'))
    draw_window(im, 224, 36, 72, 86, GLOW)
    draw_floor(im, hx('#b99a6d'))
    draw_stairs(im, hx('#7d8ea8'), hx('#a3b4c9'), hx('#5f7086'))
    # tapis rouge déroulé sur les marches
    pts = [(150, 288)]
    for i in range(6):
        pts.append((150 + i * 28, 288 - 18 * i))
        pts.append((150 + (i + 1) * 28, 288 - 18 * i))
    im.poly(pts + [(320, 292), (150, 292)], hx('#b03a2e'))
    im.line(150, 288, 320, 180, 3, hx('#8e2f24'))
    draw_railing(im, 146, 248, 322, 174, WOOD_D, 6)
    im.save('stair_lvl2.png')


def gen_stair_lvl3():
    im = stair_canvas(hx('#e6ebd8'), hx('#d3dcc2'))
    # moulure de plafond
    im.rect(0, 0, 320, 14, hx('#c9d2b8'))
    im.rect(0, 14, 320, 18, INK)
    draw_window(im, 36, 44, 92, 108, hx('#ffe9a8'))
    # miroir/tableau ovale
    im.ellipse(232, 84, 34, 44, BRASS)
    im.ellipse(232, 84, 29, 39, hx('#bcd6e8'))
    im.line(218, 100, 246, 68, 4, hx('#ffffff88'))
    # parquet en chevrons
    im.rect(0, 292, 320, 360, WOOD_L)
    for i in range(-8, 24):
        im.line(i * 20, 292, i * 20 + 68, 360, 2, hx('#8a5a33'))
        im.line(i * 20, 360, i * 20 + 68, 292, 2, hx('#8a5a33'))
    im.rect(0, 292, 320, 296, INK)
    draw_stairs(im, hx('#b0793f'), BRASS_L, hx('#8a5a33'))
    draw_railing(im, 146, 248, 322, 174, hx('#23262e'), 4, curls=True)
    im.save('stair_lvl3.png')


def gen_light_lvl1():
    im = Img(96, 96)
    im.circle(48, 30, 9, BRASS)                      # rosace murale
    im.line(48, 30, 48, 52, 6, BRASS)                 # bras
    im.poly([(32, 78), (64, 78), (58, 52), (38, 52)], CREAM)   # abat-jour
    for (x0, y0), (x1, y1) in [((32, 78), (64, 78)), ((64, 78), (58, 52)), ((58, 52), (38, 52)), ((38, 52), (32, 78))]:
        im.line(x0, y0, x1, y1, 2.5, INK)
    im.circle(48, 72, 7, GLOW)                        # ampoule
    im.circle(45, 70, 2.5, hx('#fff6d8'))
    im.save('light_lvl1.png')


def gen_light_lvl2():
    im = Img(128, 128)
    im.rect(56, 0, 72, 14, INK)                       # rosace plafond
    im.rect(60, 0, 68, 10, BRASS)
    im.line(64, 10, 64, 34, 5, BRASS)                 # tige
    im.circle(64, 34, 8, BRASS)
    # globe dépoli
    for r, c in [(46, hx('#f3e2b6')), (40, hx('#f9ecd0')), (30, hx('#fdf6e3')), (18, hx('#fffdf4'))]:
        im.circle(64, 78, r, c)
    # contour du globe
    cx, cy, r = 64 * SS, 78 * SS, 46 * SS
    for y in range(int(cy - r), int(cy + r) + 1):
        for x in range(int(cx - r), int(cx + r) + 1):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if r - 2.5 * SS <= d <= r:
                im._set(x, y, INK)
    im.circle(52, 64, 6, hx('#ffffffcc'))             # reflet
    im.save('light_lvl2.png')


def gen_light_lvl3():
    im = Img(160, 160)
    im.line(80, 0, 80, 18, 4, INK)                    # chaîne
    im.poly([(68, 18), (92, 18), (86, 30), (74, 30)], BRASS)   # auvent
    im.line(80, 30, 80, 44, 5, BRASS)                 # fût
    im.ellipse(80, 96, 52, 12, (0, 0, 0, 0))
    # anneau
    cx, cy, rx, ry = 80 * SS, 96 * SS, 52 * SS, 12 * SS
    for y in range(int(cy - ry) - 4, int(cy + ry) + 5):
        for x in range(int(cx - rx) - 4, int(cx + rx) + 5):
            d = (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) ** 0.5
            if 0.9 <= d <= 1.1:
                im._set(x, y, BRASS)
    # bras + bougies + flammes
    for i, bx in enumerate((34, 57, 80, 103, 126)):
        im.line(80, 44, bx, 88, 4, BRASS)
        im.rect(bx - 3, 88, bx + 3, 100, CREAM)
        im.line(bx - 3, 88, bx - 3, 100, 1.5, INK)
        im.line(bx + 3, 88, bx + 3, 100, 1.5, INK)
        im.ellipse(bx, 80, 4, 7, hx('#ffca4d'))
        im.ellipse(bx, 82, 2, 4, hx('#fff3c9'))
    im.line(80, 44, 80, 60, 5, BRASS)
    # cristaux suspendus
    for bx in (46, 66, 94, 114):
        im.line(bx, 100, bx, 112, 1.5, hx('#9fc6e8'))
        im.circle(bx, 115, 3, hx('#cfe6f7'))
    im.save('light_lvl3.png')


def gen_roof_lvl1():
    im = Img(192, 112)
    # bac en bois
    im.poly([(36, 66), (156, 66), (146, 106), (46, 106)], WOOD)
    im.rect(32, 58, 160, 70, WOOD_D)
    im.rect(48, 74, 144, 100, hx('#4a3220'))         # terre
    # buisson + fleurs
    im.circle(70, 48, 18, hx('#3f8f5a'))
    im.circle(96, 40, 22, hx('#57b06f'))
    im.circle(122, 48, 18, hx('#2f7d4f'))
    for fx, fy, fc in [(70, 40, hx('#e86a8a')), (96, 30, hx('#f2f0f0')), (120, 42, hx('#e8b23a')), (84, 52, hx('#e86a8a'))]:
        im.circle(fx, fy, 5, fc)
        im.circle(fx, fy, 2, hx('#ffd76a'))
    im.save('roof_lvl1.png')


def gen_roof_lvl2():
    im = Img(224, 144)
    # grand bac à gauche
    im.poly([(14, 84), (104, 84), (96, 136), (22, 136)], WOOD)
    im.rect(10, 74, 108, 88, WOOD_D)
    im.rect(24, 92, 94, 130, hx('#4a3220'))
    im.circle(38, 62, 20, hx('#3f8f5a'))
    im.circle(62, 52, 24, hx('#57b06f'))
    im.circle(88, 64, 18, hx('#2f7d4f'))
    for fx, fy, fc in [(50, 44, hx('#e86a8a')), (70, 38, hx('#f2f0f0')), (86, 56, hx('#e8b23a'))]:
        im.circle(fx, fy, 5, fc)
        im.circle(fx, fy, 2, hx('#ffd76a'))
    # banc à droite
    im.rect(128, 96, 212, 104, WOOD_L)                # assise
    im.rect(128, 70, 212, 78, WOOD_L)                 # dossier
    im.rect(134, 78, 142, 96, WOOD_D)
    im.rect(198, 78, 206, 96, WOOD_D)
    im.rect(134, 104, 142, 136, WOOD_D)               # pieds
    im.rect(198, 104, 206, 136, WOOD_D)
    im.outline(128, 96, 212, 104, 2, WOOD_D)
    im.save('roof_lvl2.png')


def gen_roof_lvl3():
    im = Img(288, 192)
    post = WOOD_D
    # pergola : 4 poteaux + lames de toit
    for px in (30, 96, 192, 258):
        im.rect(px - 5, 40, px + 5, 188, post)
        im.rect(px - 8, 182, px + 8, 190, hx('#4a3220'))
    for i in range(9):
        im.rect(16 + i * 30, 24, 16 + i * 30 + 12, 44, WOOD_L)
        im.rect(16 + i * 30, 24, 16 + i * 30 + 12, 28, INK)
    # lierre pendant
    for vx, ln in ((48, 46), (120, 60), (170, 40), (236, 54)):
        x = vx
        for seg in range(ln // 6):
            y = 44 + seg * 6
            im.line(x, y, x + (3 if seg % 2 else -3), y + 6, 3, hx('#2f7d4f'))
            im.circle(x + (3 if seg % 2 else -3), y + 6, 3.5, hx('#57b06f'))
    # guirlande lumineuse entre poteaux
    for (x0, x1) in ((30, 96), (96, 192), (192, 258)):
        for i in range(5):
            t = (i + 0.5) / 5
            gx = x0 + (x1 - x0) * t
            gy = 52 + math.sin(t * math.pi) * 14 + 4
            im.circle(gx, gy, 4, GLOW)
            im.circle(gx, gy, 7, (255, 215, 106, 60))
    # bac de fleurs à la base
    im.poly([(110, 150), (178, 150), (170, 186), (118, 186)], WOOD)
    im.rect(106, 142, 182, 152, WOOD_D)
    im.circle(128, 132, 14, hx('#3f8f5a'))
    im.circle(150, 124, 17, hx('#57b06f'))
    im.circle(168, 134, 13, hx('#2f7d4f'))
    im.circle(150, 116, 4.5, hx('#e86a8a'))
    im.circle(150, 116, 1.8, hx('#ffd76a'))
    im.save('roof_lvl3.png')


if __name__ == '__main__':
    gen_stair_lvl1()
    gen_stair_lvl2()
    gen_stair_lvl3()
    gen_light_lvl1()
    gen_light_lvl2()
    gen_light_lvl3()
    gen_roof_lvl1()
    gen_roof_lvl2()
    gen_roof_lvl3()
