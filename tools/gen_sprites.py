import os, struct, zlib, random

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'Assets', '_Project', 'Resources', 'Sprites'))
os.makedirs(OUT, exist_ok=True)

class C:
    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.px = [[bg for _ in range(w)] for _ in range(h)]
    def set(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = c
    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.set(x, y, c)
    def rect_o(self, x0, y0, x1, y1, c, th=2):
        self.rect(x0, y0, x1, y0 + th - 1, c)
        self.rect(x0, y1 - th + 1, x1, y1, c)
        self.rect(x0, y0, x0 + th - 1, y1, c)
        self.rect(x1 - th + 1, y0, x1, y1, c)
    def disk(self, cx, cy, r, c):
        for y in range(int(cy - r), int(cy + r) + 1):
            for x in range(int(cx - r), int(cx + r) + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    self.set(x, y, c)
    def ring(self, cx, cy, r, c, th=2):
        for y in range(int(cy - r - th), int(cy + r + th) + 1):
            for x in range(int(cx - r - th), int(cx + r + th) + 1):
                d2 = (x - cx) ** 2 + (y - cy) ** 2
                if (r - th) ** 2 <= d2 <= r * r:
                    self.set(x, y, c)
    def tri(self, p1, p2, p3, c):
        pts = sorted([p1, p2, p3], key=lambda p: p[1])
        (x1, y1), (x2, y2), (x3, y3) = pts
        def interp(ya, yb, xa, xb, y):
            return xa if yb == ya else xa + (xb - xa) * (y - ya) / (yb - ya)
        y = y1
        while y <= y3:
            if y < y2:
                xa, xb = interp(y1, y2, x1, x2, y), interp(y1, y3, x1, x3, y)
            else:
                xa, xb = interp(y2, y3, x2, x3, y), interp(y1, y3, x1, x3, y)
            for x in range(int(min(xa, xb)), int(max(xa, xb)) + 1):
                self.set(x, y, c)
            y += 1
    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        n = len(pts)
        for y in range(min(ys), max(ys) + 1):
            xs = []
            for i in range(n):
                x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % n]
                if (y1 <= y < y2) or (y2 <= y < y1):
                    xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(xs[i]), int(xs[i + 1]) + 1):
                    self.set(x, y, c)
    def hline(self, x0, x1, y, c, th=1):
        self.rect(x0, y, x1, y + th - 1, c)
    def vgrad(self, top, bottom):
        for y in range(self.h):
            t = y / (self.h - 1)
            c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(4))
            for x in range(self.w):
                self.px[y][x] = c
    def save(self, name):
        raw = b''
        for row in self.px:
            raw += b'\x00' + b''.join(bytes(px) for px in row)
        def ch(t, d):
            return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
        png = (b'\x89PNG\r\n\x1a\n'
               + ch(b'IHDR', struct.pack('>IIBBBBB', self.w, self.h, 8, 6, 0, 0, 0))
               + ch(b'IDAT', zlib.compress(raw, 9))
               + ch(b'IEND', b''))
        path = os.path.join(OUT, name)
        with open(path, 'wb') as f:
            f.write(png)
        print('wrote', name, os.path.getsize(path), 'bytes')

T = (0, 0, 0, 0)
WHITE = (255, 255, 255, 255)
SKIN = (242, 200, 155, 255)
BLACK = (20, 20, 30, 255)

# ---------- background.png 512 ----------
bg = C(512, 512)
bg.vgrad((11, 16, 38, 255), (30, 42, 74, 255))
rnd = random.Random(42)
for _ in range(90):
    x, y = rnd.randint(0, 511), rnd.randint(0, 260)
    s = 2 if rnd.random() < 0.12 else 1
    bg.rect(x, y, x + s - 1, y + s - 1, (255, 255, 255, 255))
bg.disk(430, 80, 28, (245, 233, 200, 255))
bg.disk(419, 73, 24, (14, 21, 45, 255))  # crescent shadow
for i in range(9):
    x = 10 + i * 56 + rnd.randint(-8, 8)
    h = 60 + rnd.randint(0, 90)
    col = (18, 23, 46, 255) if i % 2 == 0 else (14, 18, 38, 255)
    bg.rect(x, 440 - h, x + 40 + rnd.randint(0, 14), 440, col)
bg.rect(0, 440, 511, 442, (58, 64, 80, 255))
bg.rect(0, 443, 511, 511, (32, 36, 46, 255))
bg.rect(70, 468, 104, 482, (122, 59, 59, 255))
bg.rect(76, 462, 98, 470, (159, 205, 232, 255))
bg.disk(80, 484, 5, BLACK); bg.disk(96, 484, 5, BLACK)
bg.rect(330, 476, 364, 490, (59, 91, 122, 255))
bg.rect(336, 468, 358, 476, (159, 205, 232, 255))
bg.disk(340, 492, 5, BLACK); bg.disk(356, 492, 5, BLACK)
bg.save('background.png')

# ---------- facade.png 256 (transparent holes where rooms sit) ----------
fa = C(256, 256)
BEIGE = (232, 217, 184, 255); EDGE = (201, 182, 143, 255); ROOF = (192, 57, 43, 255)
fa.poly([(24, 46), (232, 46), (224, 18), (32, 18)], ROOF)
fa.poly([(24, 46), (232, 46), (232, 52), (24, 52)], (150, 40, 32, 255))
fa.rect(28, 46, 228, 255, BEIGE)
fa.rect_o(28, 46, 228, 255, EDGE, 3)
# cut 6 room holes: world 4.2x4.4 -> 256px ; rooms at x=+-0.95, y=-1.45/0/1.45 ; room 1.6x1.1
sx, sy = 256 / 4.2, 256 / 4.4
for cxm in (-0.95, 0.95):
    for cym in (-1.45, 0.0, 1.45):
        cxp = 128 + cxm * sx
        cyp = 128 - cym * sy
        wpx, hpx = 1.6 * sx, 1.1 * sy
        fa.rect(int(cxp - wpx / 2), int(cyp - hpx / 2), int(cxp + wpx / 2), int(cyp + hpx / 2), T)
# door
dp = (128, 128 + 1.85 * sy)
fa.rect(int(dp[0] - 0.275 * sx), int(dp[1] - 0.4 * sy), int(dp[0] + 0.275 * sx), 255, (107, 74, 47, 255))
fa.rect_o(int(dp[0] - 0.275 * sx), int(dp[1] - 0.4 * sy), int(dp[0] + 0.275 * sx), 255, (80, 54, 33, 255), 2)
fa.disk(int(dp[0] + 8), int(dp[1] + 6), 2, (240, 210, 120, 255))
fa.save('facade.png')

# ---------- logo.png 256 ----------
lo = C(256, 256, (16, 26, 51, 255))
lo.rect_o(4, 4, 251, 251, (242, 193, 78, 255), 4)
lo.rect(70, 92, 160, 224, BEIGE); lo.rect_o(70, 92, 160, 224, EDGE, 3)
lo.poly([(62, 94), (168, 94), (160, 66), (70, 66)], ROOF)
for wx, wy in [(86, 112), (126, 112), (86, 152), (126, 152)]:
    lo.rect(wx, wy, wx + 24, wy + 28, (255, 215, 106, 255))
    lo.rect_o(wx, wy, wx + 24, wy + 28, EDGE, 2)
lo.rect(104, 192, 134, 224, (107, 74, 47, 255))
lo.ring(202, 118, 16, (242, 193, 78, 255), 6)
lo.rect(199, 132, 205, 192, (242, 193, 78, 255))
lo.rect(205, 168, 220, 176, (242, 193, 78, 255))
lo.rect(205, 182, 216, 190, (242, 193, 78, 255))
lo.save('logo.png')

# ---------- markers 64 ----------
def badge(name, col, draw):
    m = C(64, 64)
    m.disk(32, 32, 29, col)
    m.ring(32, 32, 29, WHITE, 3)
    draw(m)
    m.save(name)

def m_fuite(m):
    m.disk(32, 40, 10, WHITE)
    m.tri((24, 36), (40, 36), (32, 16), WHITE)
def m_colis(m):
    m.rect(18, 26, 46, 48, WHITE)
    m.rect_o(18, 26, 46, 48, (150, 110, 70, 255), 2)
    m.rect(31, 26, 33, 48, (200, 160, 100, 255))
def m_dispute(m):
    m.rect(29, 12, 35, 38, WHITE)
    m.disk(32, 47, 4, WHITE)
def m_chat(m):
    m.tri((20, 20), (29, 34), (15, 36), WHITE)
    m.tri((44, 20), (35, 34), (49, 36), WHITE)
    m.disk(32, 38, 13, WHITE)
    m.set(27, 36, BLACK); m.set(37, 36, BLACK)
    m.disk(32, 42, 2, (230, 120, 140, 255))
    for yy in (40, 43, 46):
        m.hline(17, 26, yy, WHITE, 1)
        m.hline(38, 47, yy, WHITE, 1)
def m_facture(m):
    m.rect(20, 12, 44, 52, WHITE)
    m.rect_o(20, 12, 44, 52, (180, 180, 190, 255), 2)
    for i, yy in enumerate((22, 30, 38)):
        m.hline(25, 39, yy, (150, 150, 160, 255), 2)
    m.disk(39, 47, 5, (220, 80, 70, 255))

badge('marker_fuite.png', (40, 110, 220, 255), m_fuite)
badge('marker_colis.png', (130, 80, 210, 255), m_colis)
badge('marker_dispute.png', (240, 140, 40, 255), m_dispute)
badge('marker_chat.png', (60, 180, 90, 255), m_chat)
badge('marker_facture.png', (220, 60, 60, 255), m_facture)

# ---------- residents 64 ----------
def resident(name, bgc, hair, cloth, draw_extra=None, glasses=False):
    r = C(64, 64, bgc)
    r.rect(18, 42, 46, 63, cloth)          # body
    r.rect_o(18, 42, 46, 63, tuple(max(0, c - 40) for c in cloth[:3]) + (255,), 2)
    r.disk(32, 26, 14, SKIN)               # head
    draw_hair(r, hair)
    r.set(27, 25, BLACK); r.set(37, 25, BLACK)   # eyes
    r.hline(28, 36, 32, (176, 101, 58, 255), 2)  # smile
    if glasses:
        r.ring(27, 25, 5, BLACK, 2); r.ring(37, 25, 5, BLACK, 2)
        r.hline(32, 32, 25, BLACK, 1)
    if draw_extra:
        draw_extra(r)
    r.save(name)

def draw_hair(r, col):
    r.disk(32, 18, 13, col)
    r.rect(18, 18, 24, 28, col); r.rect(40, 18, 46, 28, col)

resident('resident_mme_dubois.png', (247, 217, 227, 255), (201, 201, 201, 255), (229, 139, 176, 255),
         lambda r: r.disk(32, 8, 6, (201, 201, 201, 255)), glasses=True)
resident('resident_lucas.png', (217, 231, 247, 255), (107, 74, 47, 255), (74, 127, 212, 255),
         lambda r: r.ring(32, 46, 11, (30, 30, 40, 255), 5))
resident('resident_martin.png', (223, 240, 216, 255), (74, 56, 38, 255), (95, 160, 90, 255),
         lambda r: (r.disk(32, 33, 10, (74, 56, 38, 255)), r.hline(26, 38, 36, (242, 200, 155, 255), 4)))
resident('resident_karim.png', (247, 233, 200, 255), (30, 26, 24, 255), (232, 185, 60, 255),
         lambda r: [r.disk(x, y, 6, (30, 26, 24, 255)) for x, y in [(22, 14), (32, 10), (42, 14), (18, 22), (46, 22)]])
resident('resident_mamie.png', (234, 217, 247, 255), (237, 237, 237, 255), (179, 157, 219, 255), glasses=True)

# couple: two heads
def couple():
    r = C(64, 64, (250, 217, 204, 255))
    r.rect(6, 44, 30, 63, (232, 140, 60, 255))
    r.rect(34, 44, 58, 63, (192, 57, 43, 255))
    r.disk(19, 28, 11, SKIN); r.disk(45, 28, 11, SKIN)
    r.disk(19, 21, 9, (122, 74, 33, 255))
    r.disk(45, 21, 9, (192, 57, 43, 255))
    r.rect(36, 22, 40, 36, (192, 57, 43, 255)); r.rect(50, 22, 54, 36, (192, 57, 43, 255))
    for cx in (19, 45):
        r.set(cx - 4, 27, BLACK); r.set(cx + 4, 27, BLACK)
        r.hline(cx - 3, cx + 3, 32, (176, 101, 58, 255), 1)
    r.save('resident_couple1a.png')
couple()

print('ALL DONE')
