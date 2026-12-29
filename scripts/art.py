"""Göstermelik afiş ve sahne görsellerini kodla çizer.

Her sahne iki kez çizilir: geniş (sahne) ve dikey (afiş).
Kullanım: python scripts/art.py [slug ...]      Gerekenler: numpy, opencv-python
"""
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np

OUT = Path(__file__).resolve().parent.parent / "public" / "art"


def rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


class Scene:
    def __init__(self, w, h, cx, seed):
        self.w, self.h, self.cx = w, h, cx * w
        self.r = np.random.default_rng(seed)
        self.y, self.x = np.mgrid[0:h, 0:w].astype(np.float32)
        self.im = np.zeros((h, w, 3), np.float32)

    # --- koordinatlar: x yatay merkeze göre, y yukarıdan; ikisi de yükseklik biriminde
    def px(self, x):
        return self.cx + x * self.h

    def sky(self, *stops):
        t = self.y[:, 0] / self.h
        ps = [s[0] for s in stops]
        cs = np.array([rgb(s[1]) for s in stops])
        self.im[:] = np.stack([np.interp(t, ps, cs[:, i]) for i in range(3)], 1)[:, None]

    def noise(self, scale=.3, oct=5, stretch=1.0):
        out, amp, tot = np.zeros((self.h, self.w), np.float32), 1.0, 0
        for o in range(oct):
            c = scale * self.h / 2 ** o
            gw, gh = max(2, int(self.w / (c * stretch)) + 3), max(2, int(self.h / c) + 3)
            g = self.r.random((gh, gw), np.float32)
            out += amp * cv2.resize(g, (self.w, self.h), interpolation=cv2.INTER_CUBIC)
            tot += amp
            amp *= .5
        return np.clip(out / tot, 0, 1)

    def add(self, m, color, k=1.0):
        self.im += (m * k)[..., None] * rgb(color)

    def mix(self, m, color, k=1.0):
        a = np.clip(m * k, 0, 1)[..., None]
        self.im = self.im * (1 - a) + rgb(color) * a

    def glow(self, x, y, r, color, k=1.0, p=2.0):
        cx, cy, q = self.px(x), y * self.h, r * self.h * 2.8
        b = self.box(cx - q, cy - q, cx + q, cy + q)
        if b:
            d = np.hypot(self.x[b] - cx, self.y[b] - cy) / (r * self.h)
            self.im[b] += (np.exp(-d ** p) * k)[..., None] * rgb(color)

    def box(self, x0, y0, x1, y1):
        """Şeklin kapladığı alan; kare dışındaysa None. Çizim yalnızca burada yapılır."""
        x0, y0 = max(0, int(x0)), max(0, int(y0))
        x1, y1 = min(self.w, int(x1) + 1), min(self.h, int(y1) + 1)
        return (slice(y0, y1), slice(x0, x1)) if x1 > x0 and y1 > y0 else None

    def mixbox(self, b, m, color, k):
        a = np.clip(m * k, 0, 1)[..., None]
        self.im[b] = self.im[b] * (1 - a) + rgb(color) * a

    def clouds(self, y0, y1, color, k=.6, scale=.35, stretch=3.5, cut=.45):
        n = np.clip((self.noise(scale, 6, stretch) - cut) / (1 - cut) * 2, 0, 1)
        t = self.y / self.h
        env = np.clip((t - y0) / .12, 0, 1) * np.clip((y1 - t) / .12, 0, 1)
        self.mix(n * env, color, k)

    def fog(self, y, thick, color, k=.7, stretch=4):
        env = np.exp(-((self.y / self.h - y) / thick) ** 2)
        self.mix(env * (.35 + .9 * self.noise(.4, 5, stretch)), color, k)

    def stars(self, n=500, ymax=.6, k=.8):
        m = np.zeros((self.h, self.w), np.float32)
        for _ in range(n):
            x, y = self.r.integers(0, self.w), int(self.r.random() ** 1.4 * ymax * self.h)
            cv2.circle(m, (int(x), y), 1 if self.r.random() < .93 else 2, float(self.r.random() ** 2), -1, cv2.LINE_AA)
        self.add(cv2.GaussianBlur(m, (0, 0), .7), "#dfeaff", k)

    def disc(self, x, y, r, color, k=1.0, soft=1.2):
        d = np.hypot(self.x - self.px(x), self.y - y * self.h) - r * self.h
        m = np.clip(.5 - d / soft, 0, 1)
        self.mix(m, color, k)
        return m

    def poly(self, pts, color=None, k=1.0, blur=0):
        p = np.array([[self.px(x), y * self.h] for x, y in pts], np.float32)
        q = blur * 4 + 3
        b = self.box(p[:, 0].min() - q, p[:, 1].min() - q, p[:, 0].max() + q, p[:, 1].max() + q)
        if color is None:
            b = (slice(0, self.h), slice(0, self.w))
        if not b:
            return None
        m = np.zeros((b[0].stop - b[0].start, b[1].stop - b[1].start), np.uint8)
        cv2.fillPoly(m, [((p - [b[1].start, b[0].start]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        m = m.astype(np.float32) / 255
        if blur:
            m = cv2.GaussianBlur(m, (0, 0), blur)
        if color:
            self.mixbox(b, m, color, k)
        return m

    def rect(self, x, y, w, h, color, k=1.0):
        return self.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], color, k)

    def ell(self, x, y, rx, ry, color, k=1.0, a0=0, a1=360, rot=0):
        t = np.radians(np.linspace(a0, a1, 70))
        c, s = np.cos(np.radians(rot)), np.sin(np.radians(rot))
        ex, ey = rx * np.cos(t), ry * np.sin(t)
        return self.poly(list(zip(x + ex * c - ey * s, y + ex * s + ey * c)), color, k)

    def line(self, pts, w, color, k=1.0):
        p = np.array([[self.px(x), y * self.h] for x, y in pts], np.float32)
        t = max(1, int(w * self.h))
        q = t + 3
        b = self.box(p[:, 0].min() - q, p[:, 1].min() - q, p[:, 0].max() + q, p[:, 1].max() + q)
        if not b:
            return
        m = np.zeros((b[0].stop - b[0].start, b[1].stop - b[1].start), np.uint8)
        cv2.polylines(m, [((p - [b[1].start, b[0].start]) * 16).astype(np.int32)], False, 255, t, cv2.LINE_AA, 4)
        self.mixbox(b, m.astype(np.float32) / 255, color, k)

    def ridge(self, y, amp, color, rough=.5, scale=.5, light=None, lk=.35, shape=None):
        n = self.w // 2
        xs = np.linspace(0, self.w, n)
        v, a, c = np.zeros(n), 1.0, scale * self.h
        for _ in range(8):
            g = self.r.random(int(self.w / c) + 3) - .5
            v += a * np.interp(xs / c, np.arange(len(g)), g)
            a *= rough
            c /= 2
        line = y * self.h - v * amp * self.h
        if shape is not None:
            line -= shape((xs - self.cx) / self.h) * self.h
        full = np.interp(np.arange(self.w), xs, line)
        m = np.clip(self.y - full[None] + .5, 0, 1).astype(np.float32)
        self.mix(m, color)
        if light:
            tex = self.noise(.12, 5, 1.5)
            depth = np.exp(-(self.y - full[None]) / (.16 * self.h)) * m
            self.mix(depth * tex, light, lk)
        return full

    def ground(self, xpx, full):
        return full[int(np.clip(xpx, 0, self.w - 1))] / self.h

    def pine(self, x, base, ht, color, k=1.0):
        pts_l, pts_r, n = [], [], 13
        for i in range(n):
            t = i / n
            w = ht * .2 * (t ** .85 + .03) * (1 + .3 * (self.r.random() - .5))
            yy = base - ht * (1 - t)
            pts_l += [(x - w * .45, yy), (x - w, yy + ht * .055)]
            pts_r += [(x + w * .45, yy), (x + w * (.9 + .2 * self.r.random()), yy + ht * .055)]
        self.poly([(x, base - ht * 1.04)] + pts_r + [(x + ht * .012, base)] + [(x - ht * .012, base)] + pts_l[::-1], color, k)

    def forest(self, full, n, lo, hi, color, avoid=0.0, k=1.0):
        half = self.w / self.h
        for _ in range(n):
            x = (self.r.random() * self.w - self.cx) / self.h
            if abs(x) < avoid:
                continue
            self.pine(x, self.ground(self.px(x), full) + .02, lo + (hi - lo) * self.r.random() ** 1.5, color, k)
        return half

    def person(self, x, base, ht, color, coat=True, lean=0.0):
        hd = ht * .075
        self.ell(x + lean, base - ht + hd, hd * .85, hd, color)
        sw = ht * .13
        hem = ht * (.17 if coat else .1)
        bot = base - ht * (.24 if coat else .42)
        self.poly([(x + lean - sw * .45, base - ht * .85), (x + lean + sw * .45, base - ht * .85), (x + lean + sw, base - ht * .78),
                   (x + sw * 1.05, base - ht * .5), (x + hem, bot), (x - hem, bot), (x - sw * 1.05, base - ht * .5), (x + lean - sw, base - ht * .78)], color)
        for s in (-1, 1):
            self.poly([(x + s * ht * .015, bot - .01 * ht), (x + s * ht * .1, bot - .01 * ht), (x + s * ht * .085, base), (x + s * ht * .02, base)], color)

    def water(self, y, tint, k=.45, ripple=.012):
        """y altını, üstteki sahnenin dalgalı yansımasıyla doldurur."""
        yp = int(y * self.h)
        n = self.noise(.035, 4, 9) - .5
        dep = np.clip((self.y - yp) / (self.h - yp), 0, 1)
        mx = self.x + n * ripple * self.h * (1 + 5 * dep)
        my = np.clip(2 * yp - self.y + n * self.h * .09 * (dep + .1), 0, yp - 2)
        ref = cv2.remap(self.im, mx, my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        ref = cv2.GaussianBlur(ref, (0, 0), 2) * (1 + (n * 1.1)[..., None])
        t = (k + .35 * dep)[..., None]
        ref = ref * (1 - t) + rgb(tint) * t
        m = (self.y >= yp)[..., None]
        self.im = np.where(m, ref, self.im).astype(np.float32)

    def rays(self, x, y, color, k=.2, spread=9):
        a = np.arctan2(self.y - y * self.h, self.x - self.px(x))
        g = self.r.random(400).astype(np.float32)
        g = np.convolve(g, np.ones(5) / 5, "same")
        v = np.interp((a + np.pi) / (2 * np.pi) * 400, np.arange(400), g) ** spread * 2 ** (spread * .9)
        d = np.hypot(self.x - self.px(x), self.y - y * self.h) / self.h
        self.add((np.clip(v, 0, 2) * np.exp(-d * 1.8)).astype(np.float32), color, k)

    def rain(self, n=900, color="#cfe0f5", k=.16, ln=.05):
        m = np.zeros((self.h, self.w), np.float32)
        for _ in range(n):
            x, y, s = self.r.random() * self.w, self.r.random() * self.h, .4 + self.r.random()
            cv2.line(m, (int(x), int(y)), (int(x - ln * self.h * .16 * s), int(y + ln * self.h * s)), float(s / 1.4), 1, cv2.LINE_AA)
        self.add(m, color, k)

    def flakes(self, n=350, color="#eaf3ff", k=.7, up=False):
        m = np.zeros((self.h, self.w), np.float32)
        for _ in range(n):
            r = 1 + self.r.random() ** 4 * 5
            cv2.circle(m, (self.r.integers(0, self.w), self.r.integers(0, self.h)), int(r), float(.25 + .6 * self.r.random()), -1, cv2.LINE_AA)
        self.add(cv2.GaussianBlur(m, (0, 0), 1.4), color, k)

    def finish(self, sat=1.08, bloom=.1):
        im = np.clip(self.im, 0, 1.6).astype(np.float32)
        hi = np.clip(im - .62, 0, 1)
        im += cv2.GaussianBlur(hi, (0, 0), self.h * .02) * bloom * 3
        im = 1 - np.exp(-im * .95)
        im = im / (1 - np.exp(-1.05))
        g = im.mean(2, keepdims=True)
        im = g + (im - g) * sat
        d = np.hypot((self.x / self.w - .5) * 1.1, (self.y / self.h - .5)) * 1.35
        im *= (1 - .5 * np.clip(d - .25, 0, 1) ** 1.4)[..., None]
        gr = self.r.normal(0, 1, (self.h, self.w)).astype(np.float32)
        im += (cv2.GaussianBlur(gr, (0, 0), .8) * .02)[..., None]
        return (np.clip(im, 0, 1) * 255).astype(np.uint8)


# ---------------------------------------------------------------- sahneler
def sis_evi(s):
    s.sky((0, "#0a1a26"), (.45, "#24475a"), (.75, "#3c6473"), (1, "#0b1820"))
    s.glow(.1, .3, .5, "#5d8a9a", .35)
    for y, c, a, b in ((.62, "#2b4e5e", .3, .5), (.68, "#1c3947", .35, .62)):
        f = s.ridge(y, .06, c)
        s.forest(f, 90, a, b, c)
        s.fog(y - .03, .13, "#6b97a5", .5)
    f = s.ridge(.76, .04, "#0d1f29", light="#31535f")
    b = .77
    w = "#0a151c"
    s.rect(-.17, b - .17, .34, .19, w)
    s.poly([(-.215, b - .165), (-.1, b - .29), (.1, b - .29), (.215, b - .165)], "#0d1b23")
    s.poly([(-.06, b - .2), (0, b - .33), (.06, b - .2)], "#101f28")
    s.rect(.09, b - .34, .028, .09, w)
    for x, y, ww, h in ((-.125, -.12, .045, .06), (.08, -.12, .045, .06), (-.022, -.11, .044, .125), (-.014, -.245, .028, .034)):
        s.rect(x, b + y, ww, h, "#ffc35e")
        s.glow(x + ww / 2, b + y + h / 2, .07, "#ff9d2e", .35)
        s.rect(x + ww / 2 - .0015, b + y, .003, h, "#3a2410")
        s.rect(x, b + y + h * .45, ww, .003, "#3a2410")
    s.glow(0, b, .24, "#ff9a35", .28)
    s.poly([(-.02, b + .015), (.024, b + .015), (.13, 1.02), (-.1, 1.02)], "#c98a43", .2, 12)
    s.fog(.8, .07, "#7ea6b1", .5)
    f = s.ridge(.93, .05, "#050c11")
    s.forest(f, 26, .5, 1.0, "#050c11", avoid=.33)
    s.person(.02, .945, .13, "#04090d")
    s.fog(.99, .06, "#456a76", .35)


def kara_hilal(s):
    s.sky((0, "#2b2f45"), (.35, "#8a6a63"), (.6, "#e2a468"), (1, "#5a3a2c"))
    s.glow(-.3, .55, .4, "#ffd08a", .55)
    s.clouds(0, .55, "#4a3f4c", .75, .3, 4)
    s.clouds(.15, .6, "#f3c089", .4, .2, 6, .52)
    s.ridge(.66, .16, "#8b6a5c", light="#c9966c")
    s.fog(.66, .08, "#e8b27c", .55)
    hill = lambda x: .2 * np.exp(-(x / .3) ** 2)
    s.ridge(.72, .06, "#2c2222", light="#a87650", shape=hill, lk=.5)
    c, b = "#1f191c", .56
    for x, w, h in ((-.24, .07, .15), (-.13, .06, .2), (-.02, .11, .3), (.12, .06, .19), (.21, .07, .14)):
        s.rect(x, b - h, w, h + .04, c)
        s.rect(x - .006, b - h, w + .012, .014, c)
        for i in range(4):
            s.rect(x - .006 + i * (w + .012 - .012) / 3, b - h - .014, .012, .015, c)
        s.poly([(x, b - h), (x + w * .28, b - h), (x + w * .28, b + .03), (x, b + .03)], "#d6925a", .3)
        s.rect(x + w * .5, b - h * .7, .007, .024, "#f1b066", .8)
    s.rect(-.25, b - .09, .54, .13, c)
    for i in range(19):
        s.rect(-.25 + i * .029, b - .104, .015, .016, c)
    s.line([(.035, b - .3), (.035, b - .46)], .004, c)
    s.poly([(.035, b - .46), (.09, b - .45), (.13, b - .462), (.125, b - .405), (.08, b - .395), (.035, b - .4)], "#120d12")
    s.ell(.078, b - .428, .016, .016, "#efe2cf")
    s.ell(.084, b - .43, .013, .013, "#120d12")
    s.fog(.74, .06, "#d79c6d", .55)
    f = s.ridge(.93, .05, "#120d0e", light="#4d3327")
    for x in (-.045, .05):
        s.person(x, .945, .2, "#0c090a")
        s.line([(x + .035, .86), (x + .075, .955)], .004, "#0c090a")


def yildiz_agaci(s):
    s.sky((0, "#0d0b2b"), (.5, "#38286b"), (.8, "#7a4a96"), (1, "#1b1236"))
    s.stars(700, .8)
    s.clouds(.05, .75, "#5a3d94", .5, .4, 2.5)
    s.ridge(.75, .1, "#2b1e52", light="#6a4a9a")
    s.fog(.74, .1, "#a673c4", .5)
    s.ridge(.84, .03, "#150e2b", light="#573a80", shape=lambda x: .1 * np.exp(-(x / .34) ** 4))
    s.glow(.03, .33, .36, "#c06ae8", .5)
    col = "#1a1030"

    def branch(x, y, a, ln, w, d):
        x2, y2 = x + ln * np.sin(a), y - ln * np.cos(a)
        s.line([(x, y), ((x + x2) / 2 + .008 * (s.r.random() - .5), (y + y2) / 2), (x2, y2)], w, col)
        if d == 0:
            tips.append((x2, y2))
            return
        if d < 3:
            tips.append((x2, y2))
        for da in ((-.5, .45) if d < 4 else (-.75, -.15, .6)):
            branch(x2, y2, a + da + .3 * (s.r.random() - .5), ln * (.72 + .12 * s.r.random()), w * .62, d - 1)
    tips = []
    s.poly([(-.07, .78), (-.022, .7), (-.02, .58), (.045, .58), (.05, .7), (.11, .78)], col)
    branch(.012, .6, 0, .13, .045, 5)
    leaf = np.zeros((s.h, s.w, 3), np.float32)
    pal = [rgb(c) for c in ("#6b35a8", "#9b57d8", "#d08cf5", "#f3c6ff")]
    for lvl in range(4):
        for x, y in tips:
            for _ in range(16):
                q = s.r.normal(0, .03, 2)
                cv2.circle(leaf, (int(s.px(x + q[0])), int((y + q[1] - lvl * .005) * s.h)), int(s.h * (.0065 - lvl * .0012)) + 1, pal[lvl].tolist(), -1, cv2.LINE_AA)
    m = np.clip(cv2.GaussianBlur(leaf, (0, 0), 1).max(2) * 2, 0, 1)[..., None]
    s.im = s.im * (1 - m * .92) + leaf * m * .92
    s.im += cv2.GaussianBlur(leaf, (0, 0), s.h * .03) * .35
    s.fog(.86, .05, "#8e5fb8", .4)
    s.person(-.26, .8, .11, "#0c0719")
    for _ in range(70):
        s.glow(s.r.normal(0, .35), .3 + .5 * s.r.random(), .003, "#f1c4ff", .8)


def yol_arkadaslari(s):
    s.sky((0, "#6f8fae"), (.35, "#e6b08a"), (.6, "#ffd39a"), (1, "#c98d62"))
    s.disc(-.32, .47, .055, "#fff3cf")
    s.glow(-.32, .47, .3, "#ffcf87", .5)
    s.clouds(.05, .5, "#f7c7a4", .7, .22, 6)
    s.ridge(.575, .05, "#a98a8f", shape=lambda x: .07 * np.exp(-((x - .55) / .35) ** 2))
    yp = .58
    s.water(yp, "#4e8296", .35)
    s.im = np.clip(s.im, 0, 1)
    s.poly([(-2.5, .76), (-.5, .73), (.2, .72), (2.5, .69), (2.5, 1.1), (-2.5, 1.1)], "#b98a5a")
    s.poly([(-2.5, .8), (2.5, .745), (2.5, .92), (-2.5, 1.0)], "#4b4a50")
    for i in range(-9, 10):
        s.poly([(i * .24, .872 - i * .0045), (i * .24 + .1, .87 - i * .0045), (i * .24 + .1, .878 - i * .0045), (i * .24, .88 - i * .0045)], "#efd9a7", .8)
    b = .81
    s.poly([(-.3, b + .03), (.32, b + .02), (.38, b + .05), (-.34, b + .06)], "#26262c", .7, 8)
    s.poly([(-.27, b), (-.28, b - .1), (-.25, b - .2), (-.22, b - .215), (.2, b - .215), (.235, b - .2), (.275, b - .1), (.285, b)], "#e2902a")
    s.poly([(-.28, b - .1), (.276, b - .1), (.285, b), (-.27, b)], "#c8731d")
    s.poly([(-.25, b - .2), (-.22, b - .215), (.2, b - .215), (.235, b - .2)], "#f7e6c4")
    s.rect(-.28, b - .106, .556, .008, "#f7e6c4")
    for x, w in ((-.235, .1), (-.125, .1), (-.015, .1), (.095, .07)):
        s.rect(x, b - .185, w, .068, "#35505e")
        s.poly([(x, b - .117), (x + w * .5, b - .185), (x + w * .8, b - .185), (x + w * .3, b - .117)], "#f8cf9d", .45)
    s.poly([(.175, b - .185), (.222, b - .185), (.255, b - .117), (.175, b - .117)], "#35505e")
    s.rect(-.17, b - .245, .3, .006, "#5b3b20")
    for x, w, h, c in ((-.16, .1, .036, "#7a3b2b"), (-.05, .07, .028, "#37606a"), (.03, .085, .042, "#8a6a3a")):
        s.rect(x, b - .245 - h, w, h, c)
    s.disc(.274, b - .06, .014, "#fff4cf")
    s.glow(.29, b - .06, .06, "#ffe6a6", .5)
    for x in (-.17, .17):
        s.disc(x, b + .004, .047, "#1c1a1d")
        s.disc(x, b + .004, .024, "#d9cdb8")
        s.disc(x, b + .004, .009, "#4a4440")
    s.ridge(.98, .06, "#5d4a30", light="#c99a55", scale=.2)


def kirik_kiyilar(s):
    s.sky((0, "#39405f"), (.35, "#a0708a"), (.55, "#f0a98c"), (1, "#3b3147"))
    s.glow(.22, .53, .32, "#ffc79a", .55)
    s.clouds(0, .5, "#5a4a6e", .75, .3, 5)
    s.clouds(.2, .55, "#ffb99a", .4, .16, 7, .52)
    s.disc(.22, .52, .035, "#fff0d6")
    s.water(.55, "#3a3856", .3)
    for x0, sg, c in ((-.75, 1, "#4b3c56"), (.95, -1, "#54425a")):
        p = [(x0 - sg * 2, .56), (x0 - sg * 2, .3), (x0 - sg * .3, .3), (x0 - sg * .12, .32), (x0 - .02 * sg, .41), (x0, .47), (x0 + sg * .05, .56)]
        s.poly(p, c)
    s.fog(.55, .025, "#f6bd9f", .5)
    s.poly([(-2.5, .66), (-.6, .665), (-.3, .69), (-.1, .7), (.02, .712), (.05, .74), (.03, .79), (.08, .84), (.05, .92), (.1, 1.1), (-2.5, 1.1)], "#1d1826")
    t = s.poly([(-2.5, .66), (-.6, .665), (-.3, .69), (-.1, .7), (.02, .712), (.05, .74), (.03, .79), (.08, .84), (.05, .92), (.1, 1.1), (-2.5, 1.1)])
    s.mix(t * np.clip(s.noise(.08, 5, 2) * 1.6 - .6, 0, 1), "#a06a66", .4)
    s.poly([(.4, 1.1), (.44, .95), (.5, .86), (.56, .83), (.62, .87), (.68, .97), (.72, 1.1)], "#1d1826")
    s.person(-.06, .708, .24, "#120e18")
    s.poly([(-.085, .52), (-.16, .535), (-.2, .56), (-.14, .56), (-.085, .575)], "#7c2f3a")


def minik_kasifler(s):
    s.sky((0, "#3f8fd0"), (.5, "#a9dcee"), (.7, "#f6f0cf"), (1, "#7fb06a"))
    s.clouds(.02, .5, "#ffffff", .85, .28, 2.2, .5)
    s.ridge(.62, .16, "#83bcc4", rough=.35)
    s.ridge(.68, .12, "#5fa58c", rough=.3, light="#b9dd9a")
    s.fog(.68, .05, "#eaf7dc", .45)
    f = s.ridge(.76, .07, "#3f8a58", rough=.3, light="#a6d66e", lk=.5)
    for i in range(10):
        x = (-1.3 + i * .27) + .1 * s.r.random()
        if abs(x) < .3:
            continue
        g = s.ground(s.px(x), f)
        s.line([(x, g + .02), (x, g - .1)], .012, "#5b4632")
        for dx, dy, r in ((0, .15, .07), (-.045, .11, .05), (.045, .11, .05)):
            s.disc(x + dx, g - dy, r, "#2f7a4d")
            s.disc(x + dx - .012, g - dy - .014, r * .72, "#58a75c", .8, 14)
    s.ridge(.88, .04, "#2f6f45", rough=.3, light="#93c95c", lk=.55)
    b = .9
    x = -.09  # kaşif
    s.rect(x - .034, b - .07, .027, .075, "#31405e"); s.rect(x + .007, b - .07, .027, .075, "#31405e")
    s.ell(x - .022, b + .005, .026, .013, "#6d3d23"); s.ell(x + .024, b + .005, .026, .013, "#6d3d23")
    s.ell(x - .045, b - .125, .03, .055, "#a5562c")
    s.poly([(x - .048, b - .06), (x - .036, b - .18), (x + .036, b - .18), (x + .048, b - .06)], "#e0a33a")
    s.line([(x + .035, b - .165), (x + .1, b - .2)], .02, "#e0a33a"); s.disc(x + .106, b - .203, .013, "#eab891")
    s.disc(x, b - .245, .076, "#5b3421"); s.ell(x + .012, b - .232, .06, .058, "#f0c19b")
    s.poly([(x - .06, b - .262), (x + .068, b - .275), (x + .05, b - .305), (x, b - .322), (x - .05, b - .3)], "#5b3421")
    for dx in (-.004, .042):
        s.ell(x + dx, b - .235, .0095, .013, "#2b1a14"); s.disc(x + dx + .003, b - .24, .0035, "#ffffff")
    for dx in (-.025, .035):
        s.disc(x + dx, b - .296, .027, "#7a5130"); s.disc(x + dx, b - .296, .019, "#a7dcee")
    s.line([(x + .01, b - .205), (x + .022, b - .2), (x + .034, b - .206)], .004, "#9a4a3a")
    x = .15  # robot
    s.ell(x, b - .055, .046, .055, "#e8edf0"); s.rect(x - .02, b - .075, .04, .028, "#7fb7cc")
    s.ell(x - .025, b + .003, .02, .011, "#5d6c78"); s.ell(x + .025, b + .003, .02, .011, "#5d6c78")
    s.ell(x, b - .155, .066, .05, "#f3f6f7"); s.ell(x, b - .153, .05, .032, "#22343f")
    for dx in (-.02, .02):
        s.disc(x + dx, b - .153, .01, "#8fe4ff")
    s.line([(x, b - .2), (x, b - .235)], .005, "#8b99a5"); s.disc(x, b - .24, .01, "#e0693a")
    for _ in range(90):
        fx, fy = s.r.uniform(-1.7, 1.4), s.r.uniform(.9, 1)
        s.line([(fx, fy), (fx, fy + .03)], .003, "#3d7f45")
        s.disc(fx, fy, .006 + .006 * s.r.random(), ("#fff4d0", "#f4c542", "#ef8f7a")[s.r.integers(3)])


def dune(s, y, amp, c, light, seed_shift, crest):
    xs = (np.arange(s.w) - s.cx) / s.h
    ln = y - amp * np.exp(-((xs - crest) / .55) ** 2) - amp * .4 * np.sin(xs * 2.1 + seed_shift)
    m = np.clip(s.y - ln[None] * s.h + .5, 0, 1)
    s.mix(m, c)
    side = np.clip(((s.x - s.cx) / s.h - crest) * -6 + (s.y / s.h - ln[None]) * -5 + np.sin(s.y / s.h * 26 + xs[None] * 5) * .06, 0, 1)
    s.mix(m * side, light, .85)
    s.mix(m * np.clip(np.sin((s.y / s.h + .05 * np.sin(xs * 9)[None]) * 420) - .3, 0, 1), light, .06)
    return ln


def tuz_yolu(s):
    s.sky((0, "#b9763c"), (.4, "#eeb468"), (.62, "#ffe0a4"), (1, "#c67b3b"))
    s.disc(.12, .36, .12, "#fff2cc")
    s.glow(.12, .36, .45, "#ffdf9a", .4)
    dune(s, .64, .06, "#c07c44", "#e4a662", 1.0, .5)
    s.fog(.63, .05, "#ffdfa6", .5)
    ln = dune(s, .74, .1, "#7a3f22", "#d38544", 0.2, .1)
    for i in range(6):
        x = -.46 + i * .165
        g = ln[int(np.clip(s.px(x), 0, s.w - 1))] + .004
        c = "#2a1510"
        s.ell(x, g - .073, .036, .02, c); s.ell(x - .004, g - .094, .015, .015, c)
        for dx in (-.027, -.018, .018, .027):
            s.line([(x + dx, g - .07), (x + dx * 1.05, g)], .0045, c)
        s.line([(x + .032, g - .075), (x + .05, g - .073), (x + .057, g - .112)], .008, c)
        s.ell(x + .064, g - .115, .013, .006, c)
        s.rect(x - .024, g - .083, .04, .024, "#e9dcc4", .95)
        if i % 2 == 0:
            s.person(x + .09, g + .002, .078, c)
    dune(s, .97, .13, "#3c1c12", "#8d4c28", 2.4, -.7)


def son_kayikci(s):
    s.sky((0, "#4e4a68"), (.4, "#c78b7a"), (.62, "#f4c68d"), (1, "#604a52"))
    s.disc(-.12, .43, .06, "#ffe9bd"); s.glow(-.12, .43, .35, "#ffc988", .45)
    s.clouds(0, .45, "#8b6a7c", .5, .3, 5)
    for c, sc, sh in (("#a77a77", .75, -.3), ("#6e4d59", 1.05, .25)):
        x = -2.2 + sh
        while x < 2.2:
            w = sc * (.09 + .09 * s.r.random()); h = sc * (.1 + .13 * s.r.random())
            s.rect(x, .63 - h, w, h, c)
            k = s.r.random()
            if k < .35:
                s.poly([(x + w * .1, .635 - h), (x + w * .3, .63 - h * 1.5), (x + w * .44, .63 - h * 1.9), (x + w * .5, .63 - h * 2.1), (x + w * .56, .63 - h * 1.9), (x + w * .7, .63 - h * 1.5), (x + w * .9, .635 - h)], c)
            elif k < .6:
                s.ell(x + w / 2, .63 - h, w * .3, w * .32, c)
            for i in range(4):
                if s.r.random() < .5:
                    s.rect(x + w * (.15 + .2 * i), .63 - h * .7, w * .08, h * .16, "#ffcf87", .55)
            x += w * .95
        s.fog(.6, .06, "#f1bd92", .4)
    s.water(.63, "#6b5260", .22)
    b, c = .84, "#1a1118"
    s.poly([(-.3, b - .045), (-.2, b - .01), (0, b), (.2, b - .01), (.32, b - .055), (.24, b + .035), (.12, b + .05), (-.12, b + .05), (-.22, b + .035)], c)
    s.person(.13, b + .005, .23, c)
    s.line([(.09, b - .24), (.31, b + .14)], .006, c)
    s.disc(-.17, b - .03, .008, "#ffd98f"); s.glow(-.17, b - .03, .07, "#ffb14f", .8)
    s.poly([(-.28, b + .06), (.28, b + .06), (.2, b + .13), (-.2, b + .13)], "#2b1c26", .6, 9)
    for _ in range(16):
        x, y = s.r.uniform(-1.3, 1), s.r.uniform(.68, .98)
        s.disc(x, y, .004, "#ffd38a"); s.glow(x, y, .025, "#ff9f3f", .5)


def kuzey_sessizligi(s):
    s.sky((0, "#041019"), (.5, "#0c2c3a"), (.7, "#2a5b66"), (1, "#0a1a24"))
    s.stars(700, .6)
    xs = s.x / s.h
    for a, b, c, k in ((.34, 1.1, "#38d6a0", .75), (.26, 1.7, "#4fb8c9", .45), (.42, .8, "#2fae8d", .4)):
        ctr = a + .09 * np.sin(xs * 2.2 * b + b * 4) + .035 * np.sin(xs * 6.3 * b)
        t = s.y / s.h - ctr
        st = .55 + .45 * np.sin(xs * 60 + 6 * np.sin(xs * 9)) * np.sin(xs * 23 + b)
        s.add(np.where(t > 0, np.exp(-(t / .02) ** 2), np.exp(t / .13)) * st, c, k)
    s.ridge(.68, .3, "#35606c", rough=.55, light="#a8dcdc", lk=.6)
    s.fog(.67, .04, "#7fc4c0", .4)
    s.ridge(.7, .03, "#15323d")
    s.water(.7, "#0b2a33", .3, .006)
    ice = np.clip((s.noise(.07, 5, 5) - .5) * 9, 0, 1) * np.clip((s.y / s.h - .74) * 8, 0, 1)
    s.mix(ice, "#8fb9c2", .55)
    s.poly([(-2.5, .93), (-.3, .885), (.3, .885), (2.5, .92), (2.5, 1.1), (-2.5, 1.1)], "#b4d0d6", .75, 3)
    s.person(0, .92, .26, "#071218")
    s.line([(.05, .8), (.075, .84)], .005, "#071218"); s.disc(.076, .85, .012, "#ffcf7a"); s.glow(.076, .85, .13, "#ffa53d", .6)
    s.flakes(200, k=.4)


def obsidyen(s):
    s.sky((0, "#101a22"), (.4, "#2c5148"), (.65, "#b9a55f"), (1, "#152019"))
    s.glow(0, .34, .42, "#ffe28a", .55); s.rays(0, .28, "#ffe7a0", .22)
    s.clouds(0, .5, "#17262a", .8, .35, 3)
    s.ridge(.68, .1, "#4a6a4c"); s.fog(.66, .08, "#d9c982", .5)
    b, c = .8, "#1b2420"
    for i in range(7):
        w, h = .46 - i * .055, .062
        y = b - i * h
        s.poly([(-w, y), (w, y), (w - .028, y - h), (-w + .028, y - h)], c)
        s.poly([(-w + .028, y - h), (w - .028, y - h), (w - .03, y - h + .006), (-w + .03, y - h + .006)], "#b7a45f", .7)
        s.poly([(-w, y), (-w + .028, y - h), (-.07, y - h), (-.07, y)], "#6d6a43", .25)
    top = b - 7 * .062
    s.poly([(-.075, b), (-.045, top), (.045, top), (.075, b)], "#2d352a")
    for i in range(38):
        t = i / 38
        s.rect(-.075 + .03 * t, b - t * (b - top), .15 - .06 * t, .003, "#c5b16a", .35)
    s.rect(-.065, top - .07, .13, .07, c); s.rect(-.08, top - .083, .16, .015, c)
    s.rect(-.018, top - .052, .036, .052, "#ffe08a"); s.glow(0, top - .03, .1, "#ffc64a", .8)
    s.fog(.8, .05, "#9fa468", .45)
    f = s.ridge(.9, .1, "#0a120e", scale=.12)
    for _ in range(26):
        x = s.r.uniform(-1.6, 1.6)
        if abs(x) < .26:
            continue
        for a in np.linspace(-1.5, 1.5, 9):
            ln = .16 + .14 * s.r.random()
            s.ell(x + np.sin(a) * ln / 2, .93 - np.cos(a) * ln / 2, .013, ln / 2, "#060c09", rot=np.degrees(a))
    s.person(0, .945, .17, "#050a08", coat=False)


def windows(s, x, y, w, h, cols, k=.8, dens=.4, sz=.008):
    for iy in range(int(h / (sz * 2.2))):
        for ix in range(int(w / (sz * 2))):
            if s.r.random() < dens:
                s.rect(x + sz * .6 + ix * sz * 2, y + sz + iy * sz * 2.2, sz, sz * 1.1, cols[s.r.integers(len(cols))], k * (.4 + .6 * s.r.random()))


def osaka(s):
    s.sky((0, "#101a2e"), (.5, "#2f4a66"), (.75, "#7a8a96"), (1, "#101722"))
    s.glow(0, .55, .4, "#ffd2a0", .4)
    for sc, c in ((.55, "#3a526a"), (.8, "#24374c")):
        for sg in (-1, 1):
            x = .06 * sc
            while x < 1.9:
                w, h = .1 + .1 * s.r.random(), sc * (.3 + .35 * s.r.random()) * (.6 + x)
                xx = x if sg > 0 else -x - w
                s.rect(xx, .74 - h, w, h, c)
                windows(s, xx, .74 - h, w, h * .8, ("#ffd9a0", "#cfe4ff"), .55, .22, .009)
                x += w
        s.fog(.68, .1, "#8ba2b4", .35)
    for sg in (-1, 1):
        p = lambda d, y: (sg * d, y)
        s.poly([p(.22, .45), p(2.5, -.6), p(2.5, 1), p(.22, .76)], "#121b28")
        for i in range(6):
            d = .3 + i * .2
            hgt = .05 + d * .1
            y = .76 - (.12 + d * .25)
            col = ("#ffb46a", "#f5f1e6", "#e8705a", "#9ccbf0")[(i + (sg > 0)) % 4]
            s.poly([p(d, y), p(d + .045 + d * .05, y - .01), p(d + .045 + d * .05, y + hgt * 1.5), p(d, y + hgt * 1.4)], col, .85)
            s.glow(sg * (d + .03), y + hgt * .7, .1, col, .22)
            s.poly([p(d - .02, .68 + d * .02), p(d + .13, .68 + d * .05), p(d + .13, .75 + d * .07), p(d - .02, .74 + d * .02)], "#ffcf94", .5)
    for i in range(4):
        y = .3 - i * .08
        s.line([(-1.8, y - .1), (-.4, y + .05), (.4, y + .05), (1.8, y - .1)], .0025, "#0b1119", .8)
    s.water(.76, "#18222f", .15, .02)
    c = "#0a0f17"
    for x, h in ((-.045, .27), (.05, .25)):
        s.person(x, .93, h, c)
    s.ell(0, .67, .17, .085, "#9c2f33", a0=180, a1=360)
    for a in (-.085, 0, .085):
        s.line([(0, .586), (a, .67)], .002, "#5f1b20")
    s.line([(0, .59), (0, .79)], .004, c)
    s.rain(1100, k=.2)


def derin_mavi(s):
    s.sky((0, "#3fa7c4"), (.3, "#14638a"), (.65, "#082f50"), (1, "#03101f"))
    s.rays(.05, -.15, "#bff2ff", .5, 7)
    s.glow(.05, -.05, .5, "#a8ecff", .45)
    s.ridge(.8, .1, "#0a3453", light="#1f6a8c")
    s.fog(.76, .1, "#1a6186", .4)
    f = s.ridge(.88, .06, "#05192b", light="#15506e")
    for i in range(7):  # batık sütunlar
        x = -.62 + i * .2; h = (.32, .4, .2, .44, .38, .14, .3)[i]
        s.rect(x - .024, .9 - h, .048, h, "#0a2a42")
        s.rect(x - .024, .9 - h, .014, h, "#3b8dab", .4)
        s.rect(x - .036, .9 - h - .02, .072, .022, "#0c3350")
    s.poly([(-.66, .46), (-.38, .46), (-.38, .5), (-.66, .5)], "#0c3350")
    # balina
    wx, wy = .12, .3
    t = np.linspace(0, 1, 40)
    top = [(wx - .4 + .75 * u, wy - .07 * np.sin(np.pi * u ** .5) ** .8) for u in t]
    bot = [(wx - .4 + .75 * u, wy + .1 * np.sin(np.pi * u ** .42) ** .75) for u in t]
    s.poly(top + bot[::-1], "#0a2f4b")
    s.poly([(wx + .3, wy - .012), (wx + .4, wy - .075), (wx + .46, wy - .08), (wx + .41, wy - .01), (wx + .45, wy + .055), (wx + .385, wy + .045), (wx + .3, wy + .012)], "#0a2f4b")
    s.poly([(wx - .17, wy + .055), (wx - .1, wy + .15), (wx - .05, wy + .165), (wx - .09, wy + .06)], "#082741")
    for i in range(6):
        s.line([(wx - .385 + i * .012, wy + .035 + i * .009), (wx - .2 + i * .02, wy + .06 + i * .007), (wx - .06, wy + .062 + i * .005)], .002, "#3f8fae", .6)
    s.line([(wx - .395, wy + .012), (wx - .3, wy + .022), (wx - .235, wy + .012)], .003, "#04182a")
    s.disc(wx - .222, wy + .004, .0045, "#bfeaf5")
    s.poly([(a, b) for a, b in top] + [(a, b + .025) for a, b in top[::-1]], "#5fb9d2", .4, 4)
    x, y, c = -.1, .66, "#020b15"  # dalgıç
    s.ell(x, y, .065, .017, c, rot=-14); s.disc(x + .072, y - .022, .017, c); s.ell(x + .005, y - .024, .035, .012, "#0e2c42", rot=-14)
    s.line([(x - .06, y + .014), (x - .12, y + .02), (x - .155, y + .045)], .011, c); s.line([(x - .055, y + .01), (x - .125, y + .005), (x - .165, y + .012)], .011, c)
    s.poly([(x + .09, y - .026), (x + .5, y - .12), (x + .5, y + .07)], "#d6f6ff", .16, 10); s.glow(x + .09, y - .026, .02, "#ffffff", 1)
    s.flakes(260, "#c9f3ff", .35)


def demir_ova(s):
    s.sky((0, "#26384a"), (.45, "#96867a"), (.62, "#e5b87c"), (1, "#4a3a2c"))
    s.glow(.3, .6, .4, "#ffd79a", .5)
    s.clouds(0, .58, "#37424f", .85, .4, 3.4, .4)
    s.clouds(.3, .6, "#f2c791", .4, .15, 8, .52)
    s.ridge(.65, .09, "#6d625f"); s.fog(.65, .03, "#eec38c", .5)
    s.poly([(-3, .67), (3, .67), (3, 1.1), (-3, 1.1)], "#6b5434")
    n = s.noise(.03, 4, 7)
    s.mix(np.clip((s.y / s.h - .67) * 30, 0, 1) * n, "#c99c58", .55)
    b, c = .755, "#17171b"
    s.rect(-3, b, 6, .01, "#231d19")
    s.poly([(-.02, b - .012), (-.02, b - .1), (.03, b - .1), (.03, b - .13), (.11, b - .13), (.11, b - .085), (.32, b - .085), (.345, b - .05), (.345, b - .012)], c)
    s.rect(.27, b - .13, .026, .05, c); s.ell(.2, b - .09, .018, .016, c)
    s.rect(.04, b - .118, .055, .024, "#ffcb74")
    for x in (.02, .075, .14, .2, .26, .31):
        s.disc(x, b - .008, .02, c); s.disc(x, b - .008, .012, "#4a4540")
    for i in range(12):
        x = -.03 - (i + 1) * .2
        s.rect(x, b - .095, .188, .083, "#1d1c20"); s.rect(x + .188, b - .03, .014, .008, c)
        for j in range(5):
            s.rect(x + .016 + j * .034, b - .076, .021, .025, "#ffcf82", .85 if s.r.random() < .75 else .1)
        for dx in (.03, .155):
            s.disc(x + dx, b - .008, .014, c)
    for i in range(38):
        q = i / 38
        s.mix(np.exp(-(np.hypot(s.x - s.px(.28 - q * 1.3), (s.y - (b - .16 - .17 * q ** .6 + .02 * np.sin(i)) * s.h)) / ((.02 + .075 * q) * s.h)) ** 2) * s.noise(.08, 3), "#d9c5b1", .42 * (1 - q * .7))
    s.glow(.36, b - .06, .05, "#fff0c0", .9)
    s.ridge(.95, .03, "#221a12", light="#8d6b3c")
    x, g, c = -.18, .955, "#0f0c0b"  # atlı
    s.ell(x, g - .115, .07, .032, c)
    for dx, k in ((-.055, -.008), (-.043, .008), (.045, -.006), (.056, .012)):
        s.line([(x + dx, g - .11), (x + dx + k, g - .055), (x + dx, g)], .011, c)
    s.poly([(x + .04, g - .14), (x + .085, g - .2), (x + .1, g - .205), (x + .125, g - .17), (x + .115, g - .16), (x + .095, g - .17), (x + .07, g - .1)], c)
    s.poly([(x - .066, g - .13), (x - .09, g - .1), (x - .085, g - .04), (x - .066, g - .09)], c)
    s.poly([(x - .025, g - .13), (x - .03, g - .22), (x + .02, g - .22), (x + .026, g - .13)], c); s.disc(x - .004, g - .242, .017, c); s.ell(x - .004, g - .253, .026, .008, c)


def altinci_gezegen(s):
    s.sky((0, "#07060d"), (.6, "#2a1522"), (.8, "#6e2f2a"), (1, "#1a0d0d"))
    s.stars(900, .8)
    r, x, y = .3, .1, .36
    m = s.disc(x, y, r, "#c98a5c")
    band = np.sin((s.y / s.h - y) * 62 + (s.x / s.h) * -14 + s.noise(.2, 4) * 5)
    s.mix(m * np.clip(band, 0, 1), "#7c4636", .55)
    s.mix(m * np.clip(-band - .4, 0, 1), "#f3cb9b", .5)
    sh = np.clip(((s.x - s.px(x)) * .8 + (s.y - y * s.h) * .5) / (r * s.h) * 1.3 + .35, 0, 1)
    s.mix(m * sh, "#0b0710", .95)
    a = np.radians(-17); dx, dy = s.x - s.px(x), s.y - y * s.h
    u = dx * np.cos(a) + dy * np.sin(a); v = (-dx * np.sin(a) + dy * np.cos(a)) / .2
    d = np.hypot(u, v) / (r * s.h)
    ring = np.clip((d - 1.28) * 40, 0, 1) * np.clip((2.05 - d) * 40, 0, 1) * (.35 + .65 * np.clip(np.sin(d * 48) * .5 + .6 + .3 * np.sin(d * 131), 0, 1))
    s.mix(ring * np.where((v < 0), 1 - m, 1), "#e9c39c", .8)
    s.disc(-.42, .17, .028, "#d8cfd4"); s.disc(-.41, .164, .027, "#120b14", .8)
    s.ridge(.78, .2, "#6a322c", light="#d98658", rough=.55); s.fog(.77, .06, "#c8674a", .45)
    s.ridge(.86, .1, "#371a1a", light="#a14f38")
    s.poly([(-.36, .84), (-.33, .77), (-.29, .75), (-.23, .75), (-.19, .77), (-.16, .84)], "#1c1216")
    for q in (-.3, -.26, -.22):
        s.rect(q - .01, .778, .02, .014, "#ffd592")
    s.glow(-.26, .785, .1, "#ff9f4a", .5)
    s.line([(-.21, .75), (-.21, .66)], .003, "#1c1216"); s.disc(-.21, .658, .004, "#ff5a45")
    s.ridge(.95, .05, "#0d0709", light="#5a2a22")
    s.person(.06, .95, .17, "#d9d1cb", coat=False); s.disc(.06, .795, .02, "#ece6e0"); s.ell(.064, .795, .013, .011, "#c4703f"); s.rect(.038, .815, .044, .06, "#a7a0a0")


def fenerci(s):
    s.sky((0, "#0b1420"), (.5, "#2a3f52"), (.7, "#51697a"), (1, "#0a1119"))
    s.clouds(0, .65, "#0f1a27", .9, .35, 3, .38); s.clouds(.1, .6, "#6d8597", .35, .2, 5, .52)
    lx, ly = .06, .24
    for sg, a in ((-1, .06), (1, -.05)):
        s.poly([(lx, ly), (lx + sg * 2.4, ly + a - .3), (lx + sg * 2.4, ly + a + .14)], "#ffeebc", .34, 14)
    s.water(.68, "#14222e", .3, .02)
    foam = np.clip((s.noise(.05, 5, 6) - .56) * 9, 0, 1) * np.clip((s.y / s.h - .69) * 9, 0, 1)
    s.mix(foam, "#b9cbd5", .55)
    s.poly([(-.42, .9), (-.32, .8), (-.2, .74), (-.08, .7), (.2, .695), (.3, .74), (.42, .8), (.56, .92), (.7, 1.1), (-.6, 1.1)], "#0c1218")
    m = s.poly([(-.42, .9), (-.32, .8), (-.2, .74), (-.08, .7), (.2, .695), (.3, .74), (.42, .8), (.56, .92), (.7, 1.1), (-.6, 1.1)])
    s.mix(m * np.clip(s.noise(.06, 5) * 2 - .9, 0, 1), "#54697a", .4)
    s.poly([(lx - .052, .71), (lx - .034, .3), (lx + .034, .3), (lx + .052, .71)], "#d5dade")
    for i in range(3):
        y0 = .36 + i * .115; q = lambda y: .034 + (y - .3) / .41 * .018
        s.poly([(lx - q(y0), y0), (lx + q(y0), y0), (lx + q(y0 + .055), y0 + .055), (lx - q(y0 + .055), y0 + .055)], "#8f2b2c")
    s.poly([(lx + .004, .3), (lx + .034, .3), (lx + .052, .71), (lx + .012, .71)], "#0d161f", .6, 4)
    s.rect(lx - .046, .288, .092, .013, "#10161c"); s.rect(lx - .026, .215, .052, .075, "#fff3c9"); s.poly([(lx - .034, .216), (lx, .178), (lx + .034, .216)], "#10161c")
    for q in (-.026, -.009, .008, .024):
        s.rect(lx + q, .215, .003, .075, "#10161c")
    s.glow(lx, ly + .01, .16, "#ffe6a0", .75)
    s.rect(-.13, .645, .11, .065, "#1b232b"); s.poly([(-.145, .647), (-.12, .605), (-.03, .605), (-.005, .647)], "#11181f"); s.rect(-.09, .665, .02, .022, "#ffc766")
    for x, h in ((-.36, .1), (.5, .12), (-.46, .07)):
        s.mix(np.exp(-((s.x - s.px(x)) / (.05 * s.h)) ** 2 - ((s.y - .84 * s.h) / (h * s.h)) ** 2) * np.clip(s.noise(.04, 4) * 2.4 - .8, 0, 1), "#dce8ee", .8)
    s.rain(900, k=.13)


def balonlar(s):
    s.sky((0, "#5f7fa8"), (.4, "#e3b0a0"), (.6, "#ffdcae"), (1, "#a8785e"))
    s.disc(-.34, .52, .05, "#fff4d6"); s.glow(-.34, .52, .4, "#ffd9a0", .45)
    s.clouds(.05, .55, "#ffe2cf", .5, .2, 7, .5)
    s.ridge(.63, .08, "#c39a90"); s.fog(.62, .04, "#ffe0bd", .5)
    for y, c, l, h, n in ((.72, "#a97763", "#f0bd92", .14, 26), (.86, "#6e473f", "#d79a72", .24, 17)):
        for _ in range(n):
            x, hh = s.r.uniform(-1.7, 1.4), h * (.5 + .7 * s.r.random()); w = hh * .3
            p = [(x - w, y + .06), (x - w * .55, y - hh * .45), (x - w * .2, y - hh * .85), (x, y - hh), (x + w * .22, y - hh * .82), (x + w * .6, y - hh * .4), (x + w, y + .06)]
            s.poly(p, c); s.poly([p[0], p[1], p[2], p[3], (x - w * .02, y - hh * .5), (x - w * .1, y + .06)], l, .6, 3)
            s.poly([(x - w * .28, y - hh * .8), (x, y - hh * 1.06), (x + w * .3, y - hh * .8)], "#5a3a36", .8)
        s.ridge(y + .05, .03, c, light=l); s.fog(y + .03, .04, "#ffd3a6", .35)
    for x, y, r, cs in ((.06, .27, .14, ("#b5362f", "#f1dcc0")), (-.32, .2, .055, ("#2f5f86", "#f4cf86")), (.42, .42, .06, ("#d98a2b", "#7a2f35")), (-.6, .4, .045, ("#8e3b4a", "#f0d6b0")), (-.16, .5, .03, ("#446f6a", "#f0d6b0")), (.62, .16, .035, ("#d9a441", "#345a7a"))):
        for i in range(8, 0, -1):
            s.ell(x, y, r * i / 8, r * 1.03, cs[i % 2])
            q = r * i / 8
            s.poly([(x - q * .93, y + r * .36), (x + q * .93, y + r * .36), (x + r * .16 * i / 8, y + r * 1.32), (x - r * .16 * i / 8, y + r * 1.32)], cs[i % 2])
        d = np.hypot(s.x - s.px(x - r * .4), s.y - (y - r * .2) * s.h) / (r * s.h)
        ms = np.clip((np.hypot(s.x - s.px(x), s.y - y * s.h) < r * s.h) * 1.0, 0, 1).astype(np.float32)
        s.mix(cv2.GaussianBlur(ms, (0, 0), 1) * np.clip(d - .7, 0, 1), "#2d1a26", .75)
        s.rect(x - r * .14, y + r * 1.5, r * .28, r * .2, "#4a2d1f")
        for sg in (-1, 1):
            s.line([(x + sg * r * .15, y + r * 1.3), (x + sg * r * .13, y + r * 1.52)], .0015, "#3a2318")
        s.glow(x, y + r * 1.33, r * .25, "#ffc46a", .5)
    s.ridge(.97, .03, "#2b1a19")
    s.person(-.1, .965, .15, "#1b1012"); s.person(-.025, .965, .1, "#1b1012")


def bin_fener(s):
    s.sky((0, "#0a1230"), (.5, "#27305c"), (.7, "#6d4a5f"), (1, "#0b0f20"))
    s.stars(300, .4); s.disc(.36, .15, .045, "#f7ecd0"); s.glow(.36, .15, .16, "#e6d7b0", .3)
    for sg in (-1, 1):
        x = .16 if sg > 0 else .3
        while x < 2:
            w, h = .2 + .1 * s.r.random(), .24 + .12 * s.r.random() + x * .08
            xx = x if sg > 0 else -x - w
            s.rect(xx, .66 - h, w, h, "#2a2136")
            s.poly([(xx - .025, .665 - h), (xx + w * .15, .62 - h), (xx + w * .85, .62 - h), (xx + w + .025, .665 - h), (xx + w + .035, .65 - h), (xx + w * .87, .598 - h), (xx + w * .13, .598 - h), (xx - .035, .65 - h)], "#151022")
            for i in range(3):
                s.rect(xx + w * (.1 + .3 * i), .66 - h * .8, w * .18, h * .24, "#ffbf6a", .75)
                s.rect(xx + w * (.1 + .3 * i), .66 - h * .4, w * .2, h * .4, "#f09a48", .65)
            s.glow(xx + w / 2, .6, .14, "#ff9a45", .25)
            x += w + .015
    s.poly([(-.32, .66), (-.2, .615), (-.06, .59), (.08, .615), (.2, .66), (.17, .665), (.06, .635), (-.06, .622), (-.18, .635), (-.29, .665)], "#130e1c")
    for i in range(9):
        x = -.29 + i * .058; y = .655 - .062 * (1 - ((x + .06) / .25) ** 2)
        s.rect(x, y - .035, .005, .04, "#130e1c")
    pal = ("#ffcf6a", "#ff8a4a", "#f2584a", "#ffe6a8", "#e8729a")
    for row in range(3):
        y0 = .2 + row * .085
        s.line([(q, y0 + .05 * (1 - (q / 1.6) ** 2)) for q in np.linspace(-1.9, 1.7, 40)], .0015, "#1a1424")
        for q in np.linspace(-1.85, 1.65, 26 - row * 4):
            x, y, r = q + .02 * s.r.random(), y0 + .05 * (1 - (q / 1.6) ** 2) + .03, .015 + .008 * row * .7
            c = pal[s.r.integers(5)]
            s.glow(x, y, r * 3.4, c, .3); s.ell(x, y, r, r * 1.2, c); s.ell(x, y, r * .45, r * 1.1, "#fff3cc", .6); s.rect(x - r * .4, y - r * 1.35, r * .8, r * .25, "#3a1f1a"); s.line([(x, y + r * 1.2), (x, y + r * 2)], .002, c)
    s.water(.665, "#1a1830", .12, .022)
    b, c = .85, "#0a0814"
    s.poly([(-.22, b - .05), (-.12, b), (.12, b), (.23, b - .055), (.15, b + .035), (-.14, b + .035)], c); s.person(.08, b, .16, c)
    s.poly([(.035, b - .148), (.08, b - .178), (.125, b - .148)], "#c9a566")
    for _ in range(46):
        x, y = s.r.uniform(-1.6, 1.4), s.r.uniform(.7, .98); r = .004 + .011 * (y - .68)
        s.glow(x, y, r * 6, "#ff9a45", .5); s.rect(x - r, y - r * 1.4, r * 2, r * 1.8, "#ffd98a")


def kutup_postasi(s):
    s.sky((0, "#24426a"), (.45, "#7fa3c4"), (.65, "#f1d9d2"), (1, "#a9c1d6"))
    s.glow(-.2, .6, .35, "#ffe3cf", .45); s.clouds(0, .55, "#d6e0ec", .5, .3, 5)
    s.ridge(.62, .34, "#8fabc6", light="#ffffff", rough=.55, lk=.7); s.fog(.63, .05, "#f3e6e6", .5)
    f = s.ridge(.7, .1, "#b5cadb"); s.forest(f, 60, .05, .11, "#4c6a80"); s.fog(.72, .03, "#eef4f8", .5)
    f = s.ridge(.8, .06, "#dfeaf2", light="#ffffff"); s.forest(f, 26, .1, .22, "#27435a", avoid=.42)
    b, c = .8, "#a62f2b"  # posta kulübesi
    s.rect(.04, b - .15, .24, .16, c); s.poly([(.01, b - .145), (.08, b - .25), (.24, b - .25), (.31, b - .145)], "#f6fafd"); s.poly([(.01, b - .145), (.31, b - .145), (.31, b - .135), (.01, b - .135)], "#9db6c9")
    for i in range(12):
        s.rect(.04 + i * .02, b - .135, .0015, .145, "#6e1b1b", .7)
    for x in (.065, .205):
        s.rect(x, b - .105, .048, .05, "#f7f2ea"); s.rect(x + .005, b - .1, .038, .04, "#ffcf7d")
    s.rect(.135, b - .11, .05, .12, "#3b2420"); s.glow(.16, b - .08, .2, "#ffbf6a", .22); s.rect(.215, b - .3, .03, .08, "#5c3733"); s.rect(.21, b - .305, .04, .01, "#f6fafd")
    for i in range(14):
        s.mix(np.exp(-(np.hypot(s.x - s.px(.23 + i * .014), s.y - (b - .32 - i * .022) * s.h) / ((.012 + i * .005) * s.h)) ** 2), "#f3f5f8", .35)
    s.ridge(.93, .05, "#eef5fa", light="#ffffff", rough=.35)
    x, g, c = -.34, .93, "#1f2f40"  # kızak
    s.poly([(x - .1, g - .012), (x + .07, g - .012), (x + .1, g - .045), (x + .105, g - .04), (x + .075, g - .004), (x - .1, g - .004)], c); s.rect(x - .06, g - .06, .1, .045, "#7a5230"); s.rect(x - .03, g - .085, .05, .026, "#b5423a")
    s.person(x - .1, g, .16, c)
    for i in range(4):
        q = x + .19 + i * .085
        s.ell(q, g - .037, .028, .012, c); s.disc(q + .03, g - .05, .011, c); s.poly([(q + .03, g - .055), (q + .036, g - .072), (q + .041, g - .055)], c); s.line([(q - .026, g - .04), (q - .042, g - .065)], .005, c)
        for d in (-.021, -.013, .014, .022):
            s.line([(q + d, g - .035), (q + d * 1.4, g - .002)], .0045, c)
    s.line([(x + .1, g - .042), (x + .47, g - .045)], .002, c); s.flakes(420, k=.6)


def golge_tiyatrosu(s):
    s.sky((0, "#0c0605"), (1, "#140a07"))
    w, t, b = .5, .16, .78
    s.rect(-w, t, 2 * w, b - t, "#e9a24a")
    m = s.poly([(-w, t), (w, t), (w, b), (-w, b)])
    d = np.hypot((s.x - s.px(0)) / s.h, s.y / s.h - .56)
    s.mix(m * np.exp(-(d / .3) ** 2), "#fff0bd", .95); s.mix(m * np.clip(d * 1.6 - .35, 0, 1), "#7c2f14", .85)
    s.mix(m * np.clip(s.noise(.02, 3) - .4, 0, 1), "#a35a22", .35)
    c = "#1c0b06"
    s.poly([(-w, .7), (-.3, .69), (0, .7), (.3, .69), (w, .7), (w, b), (-w, b)], c)
    for x, h in ((-.44, .2), (-.36, .28), (-.29, .17), (.4, .22)):
        s.rect(x - .025, .7 - h, .05, h, c); s.ell(x, .7 - h, .032, .035, c); s.line([(x, .67 - h), (x, .62 - h)], .003, c)
    s.disc(.31, .28, .045, "#fff6d8", .9); s.disc(.328, .272, .04, "#dc9440", .95)

    def puppet(x, f, col, acc):
        s.poly([(x - .055, .705), (x - .042, .55), (x - .03, .475), (x + .03, .475), (x + .045, .55), (x + .06, .705)], c)
        s.poly([(x - .034, .66), (x - .026, .5), (x + .024, .5), (x + .034, .66)], col, .85)
        for i in range(3):
            s.ell(x, .53 + i * .045, .009, .009, acc)
        s.ell(x + f * .004, .44, .03, .035, c); s.poly([(x + f * .025, .435), (x + f * .056, .452), (x + f * .025, .46)], c)
        s.poly([(x + f * .005, .465), (x + f * .045, .475), (x + f * .015, .51)], c); s.disc(x + f * .012, .434, .005, "#ffe9b0")
        s.poly([(x - .04, .418), (x - .03, .36), (x + .03, .355), (x + .04, .418)], c); s.poly([(x - .028, .41), (x - .021, .37), (x + .021, .368), (x + .028, .41)], acc, .8)
        s.line([(x + f * .03, .505), (x + f * .09, .53), (x + f * .135, .47)], .017, c); s.disc(x + f * .138, .463, .011, c)
        s.line([(x, .55), (x - f * .03, .8)], .003, c, .7)
    puppet(-.13, 1, "#a8322a", "#e3b23f"); puppet(.16, -1, "#2f6b62", "#d9702f")
    s.rect(-w - .05, t - .05, 2 * w + .1, .055, "#3a1a10"); s.rect(-w - .05, b, 2 * w + .1, .035, "#3a1a10")
    for sg in (-1, 1):
        for i in range(9):
            x = sg * (w + .02 + i * .06)
            s.poly([(x - .034, -.05), (x + .034, -.05), (x + .034 + sg * .012, 1.05), (x - .034 + sg * .012, 1.05)], ("#4d0f12", "#74191b")[i % 2]); s.poly([(x - .01, -.05), (x + .008, -.05), (x + .02 * sg, 1.05), (x - .01 + .02 * sg, 1.05)], "#a32c28", .5, 5)
    s.glow(0, .8, .5, "#ff9d45", .12)
    x = -1.55
    while x < 1.4:
        y = .97 - .02 * s.r.random(); s.disc(x, y - .05, .034, "#080403"); s.ell(x, y + .06, .068, .08, "#080403"); x += .115 + .035 * s.r.random()


def sehir_uyurken(s):
    s.sky((0, "#0a1322"), (.5, "#213750"), (.68, "#8a6a58"), (1, "#0b111b"))
    s.clouds(0, .55, "#111c2c", .7, .35, 4); s.glow(0, .64, .5, "#e09a5c", .3)
    for sc, c, k in ((.5, "#3b4d62", .3), (.75, "#22334a", .55), (1, "#101b2a", .85)):
        x = -2.2
        while x < 2.2:
            w = .06 + .08 * s.r.random(); h = sc * (.12 + .32 * s.r.random() ** 1.5 + .16 * np.exp(-((x - .1) / .35) ** 2))
            s.rect(x, .72 - h, w, h, c)
            if s.r.random() < .3:
                s.line([(x + w / 2, .72 - h), (x + w / 2, .67 - h)], .002, c); s.disc(x + w / 2, .67 - h, .003, "#ff5b4d")
            windows(s, x, .72 - h, w, h, ("#ffd08a", "#ffe9c4", "#a9cdf0"), k, .3, .0065)
            x += w + .004
        s.fog(.7, .06, "#a47a63", .3)
    s.water(.72, "#0d1724", .2, .02)
    for i in range(3):
        s.rect(-2.5, .705 - i * .001, 5, .004, "#0b121c")
    c = "#060a10"
    s.poly([(-2.5, .9), (2.5, .9), (2.5, 1.1), (-2.5, 1.1)], c); s.rect(-2.5, .8, 5, .007, c); s.rect(-2.5, .845, 5, .004, c)
    for i in range(-20, 20):
        s.rect(i * .12, .8, .006, .11, c)
    s.person(.02, .91, .32, c); s.ell(.02, .605, .043, .008, c); s.poly([(-.006, .605), (0, .578), (.04, .578), (.046, .605)], c)
    s.disc(.062, .625, .003, "#ff9a4a"); s.glow(.062, .625, .02, "#ff7a2a", .7)
    s.line([(-.5, .92), (-.5, .3), (-.42, .285)], .008, c); s.poly([(-.44, .28), (-.39, .28), (-.4, .295), (-.43, .295)], "#ffe3b0"); s.poly([(-.44, .295), (-.39, .295), (-.2, .93), (-.66, .93)], "#ffd79a", .16, 14); s.glow(-.415, .29, .09, "#ffd08a", .6)
    s.rain(500, k=.1)


SCENES = {
    "sis-evi": sis_evi, "kara-hilal": kara_hilal, "yildiz-agaci": yildiz_agaci, "yol-arkadaslari": yol_arkadaslari,
    "kirik-kiyilar": kirik_kiyilar, "minik-kasifler": minik_kasifler, "tuz-yolu": tuz_yolu, "son-kayikci": son_kayikci,
    "kuzey-sessizligi": kuzey_sessizligi, "obsidyen": obsidyen, "yagmurdan-sonra-osaka": osaka, "derin-mavi-arsiv": derin_mavi,
    "demir-ova": demir_ova, "altinci-gezegen": altinci_gezegen, "fenerci": fenerci, "balonlar-kalkmadan": balonlar,
    "bin-fener": bin_fener, "kutup-postasi": kutup_postasi, "golge-tiyatrosu": golge_tiyatrosu, "sehir-uyurken": sehir_uyurken,
}


def render(job):
    slug, kind = job
    w, h, cx = (1920, 1080, .66) if kind == "genis" else (720, 1080, .5)
    s = Scene(w, h, cx, zlib.crc32(slug.encode()))
    SCENES[slug](s)
    cv2.imwrite(str(OUT / f"{slug}-{kind}.webp"), s.finish()[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 84])
    return job


if __name__ == "__main__":
    cv2.setNumThreads(2)
    OUT.mkdir(parents=True, exist_ok=True)
    slugs = sys.argv[1:] or list(SCENES)
    with ProcessPoolExecutor(4) as ex:
        for j in ex.map(render, [(g, k) for g in slugs for k in ("genis", "afis")]):
            print(*j)
