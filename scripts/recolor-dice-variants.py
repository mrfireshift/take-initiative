# TD-23 of the VTT's docs/STUDIO_TIRADADI.md: the dice styles that are colour variants of Owlbear Rodeo Dice's (GPLv3,
# public/dice/NOTICE.md). Their materials are in src/diceAssets.json ("variantOf"); this makes their pictures: the green
# glass's albedo (the glass's, its hue turned to green), and the previews of the bar's dice for the three variants,
# recoloured from the iron's and the glass's. Run from the repository: python scripts/recolor-dice-variants.py .
# Needs Pillow and NumPy.
import colorsys, sys
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(sys.argv[1]) / "public" / "dice"
DICE = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"]

def hue_shift(rgb, degrees):
    # rgb float 0..1, shape (..., 3); rotate hue keeping saturation and value.
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.where(m, d, 1), 0); gc = np.where(m, (mx - g) / np.where(m, d, 1), 0); bc = np.where(m, (mx - b) / np.where(m, d, 1), 0)
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2.0 + rc - bc, 4.0 + gc - rc))
    h = (h / 6.0) % 1.0
    h = (h + degrees / 360.0) % 1.0
    s = np.where(mx > 0, d / np.where(mx > 0, mx, 1), 0); v = mx
    i = np.floor(h * 6).astype(int) % 6; f = h * 6 - np.floor(h * 6)
    p = v * (1 - s); q = v * (1 - s * f); t = v * (1 - s * (1 - f))
    out = np.stack([np.choose(i, [v, q, p, p, t, v]), np.choose(i, [t, v, v, q, p, p]), np.choose(i, [p, p, t, v, v, q])], -1)
    return out

def load(path):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(np.float32) / 255.0
    return a[..., :3], a[..., 3:]

def save(rgb, alpha, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = np.concatenate([np.clip(rgb, 0, 1), alpha], -1) if alpha is not None else np.clip(rgb, 0, 1)
    im = Image.fromarray((data * 255 + 0.5).astype(np.uint8), "RGBA" if alpha is not None else "RGB")
    if path.suffix == ".jpg": im.save(path, quality=90)
    else: im.save(path, optimize=True)

GREEN = -58  # glass cyan (about 186°) to green (about 128°)
# The green glass's albedo, the glass's mask and normal kept.
rgb, _ = load(root / "materials/glass/albedo.jpg")
save(hue_shift(rgb, GREEN), None, root / "materials/glassgreen/albedo.jpg")

RED = np.array([0.93, 0.30, 0.26])
IVORY = np.array([0.96, 0.91, 0.79])
for die in DICE:
    iron, alpha = load(root / f"previews/iron/{die}.png")
    luminance = iron @ np.array([0.2126, 0.7152, 0.0722])
    # Red metal: the iron tinted, its brightest highlights kept a little whiter.
    red = iron * RED + (luminance[..., None] ** 6) * 0.35
    save(red, alpha, root / f"previews/redsteel/{die}.png")
    # Bone: lighter and softer than iron, the numbers dark.
    bone = (luminance ** 0.55)[..., None] * IVORY
    bone = 0.18 + 0.82 * bone
    bone = np.where(luminance[..., None] < 0.18, luminance[..., None] * IVORY * 1.4, bone)
    save(bone, alpha, root / f"previews/bone/{die}.png")
    glass, galpha = load(root / f"previews/glass/{die}.png")
    save(hue_shift(glass, GREEN), galpha, root / f"previews/glassgreen/{die}.png")
print("ok")
