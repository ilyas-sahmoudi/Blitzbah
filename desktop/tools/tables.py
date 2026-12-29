# Textures des tables derrière l'échiquier (resources/tables). Lancer : python3 tools/tables.py
# Textures des tables derrière l'échiquier (bois, feutre, ardoise, nuit), générées de zéro.
import numpy as np, cv2
W, H = 1600, 1000
rng = np.random.default_rng(3)

def noise(w, h, cell, seed):
    r = np.random.default_rng(seed).random((h // cell + 2, w // cell + 2)).astype(np.float32)
    return cv2.resize(r, (w + 2 * cell, h + 2 * cell), interpolation=cv2.INTER_CUBIC)[cell:cell + h, cell:cell + w]

def fbm(w, h, seed, cells=(160, 80, 40, 20, 10, 5)):
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for i, c in enumerate(cells):
        out += amp * noise(w, h, c, seed + i); tot += amp; amp *= 0.55
    return out / tot

def save(name, rgb):
    img = np.clip(rgb, 0, 255).astype(np.uint8)
    cv2.imwrite(name, cv2.cvtColor(img, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 84])

def colorize(t, dark, light):
    dark = np.array(dark, np.float32); light = np.array(light, np.float32)
    return dark + t[..., None] * (light - dark)

# ---- Bois : planches horizontales, veines ----
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
plank_h = 125
plank = (y // plank_h).astype(int)
warp = fbm(W, H, 11, (400, 200, 100)) * 40
offset = (plank * 977) % 600
rings = (y + warp * 1.6 + noise(W, H, 260, 5) * 60 + np.sin((x + offset) * 0.003) * 25) * 0.09
grain = np.sin(rings + 2.0 * np.sin(rings * 0.37)) * 0.6 + 0.4 * np.sin(rings * 3.1)
fine = fbm(W, H, 21, (40, 20, 8, 4, 2))
streak = fbm(W, H, 71, (600, 300, 150))
streak = cv2.resize(cv2.resize(streak, (W // 8, H)), (W, H))
t = 0.42 + 0.12 * grain + 0.25 * (fine - 0.5) + 0.35 * (streak - 0.5)
t += ((plank * 37) % 7 - 3) * 0.025               # chaque planche un peu différente
wood = colorize(np.clip(t, 0, 1), (38, 22, 14), (122, 78, 46))
seam = np.abs((y % plank_h) - 0.5) < 1.5
wood[seam] *= 0.45
save('table_bois.jpg', wood)

# ---- Feutre vert ----
f = 0.5 + 0.12 * (fbm(W, H, 31, (200, 100, 50)) - 0.5) + 0.25 * (rng.random((H, W)).astype(np.float32) - 0.5)
f = cv2.GaussianBlur(f, (0, 0), 0.8)
save('table_feutre.jpg', colorize(np.clip(f, 0, 1), (14, 58, 38), (40, 112, 74)))

# ---- Ardoise ----
a = fbm(W, H, 41)
a = 0.5 + 0.6 * (a - 0.5) + 0.06 * (rng.random((H, W)).astype(np.float32) - 0.5)
veins = np.abs(np.sin((x * 0.6 + y + fbm(W, H, 51, (300, 150, 75)) * 300) * 0.02))
a -= 0.10 * (veins < 0.03)
save('table_ardoise.jpg', colorize(np.clip(a, 0, 1), (30, 34, 42), (88, 96, 110)))

# ---- Nuit : bleu marine, petites lumières douces ----
n = 0.35 + 0.25 * (fbm(W, H, 61, (300, 150, 75)) - 0.5)
img = colorize(np.clip(n, 0, 1), (8, 16, 34), (34, 62, 104))
glow = np.zeros((H, W), np.float32)
for _ in range(60):
    cx, cy, r = rng.integers(0, W), rng.integers(0, H), rng.integers(6, 30)
    cv2.circle(glow, (int(cx), int(cy)), int(r), float(rng.uniform(0.15, 0.6)), -1, cv2.LINE_AA)
glow = cv2.GaussianBlur(glow, (0, 0), 9)
img += glow[..., None] * np.array([60, 170, 210], np.float32)
save('table_nuit.jpg', img)
