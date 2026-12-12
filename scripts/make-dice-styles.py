# TD-24 of the VTT's docs/STUDIO_TIRADADI.md (TD-D22 (c), TD-D23): the pictures of the dice styles, generated. The seven
# dice share one picture (an atlas) in which only the numbers are drawn: Owlbear Rodeo Dice's (GPLv3), taken from its
# iron style (public/dice/materials/iron: albedo and occlusion here, and every generated style uses its normal map, the
# engraving of the numbers). Each pixel of the atlas is a point of a die: the meshes'
# triangles drawn in the atlas give it; the patterns (marble, scales, cracks, frost) are computed at that point in 3D,
# so they run on from one face to the next. Writes public/dice/materials/<style>/ (albedo, orm, emissive, bump, alpha,
# thickness, as the style needs them); the materials are in src/diceAssets.json ("generated": true), the pictures of
# the dice bar come from scripts/render-dice-previews.mjs.
#
# Run from the repository: python scripts/make-dice-styles.py .   Needs Pillow and NumPy.
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
DICE_DIR = ROOT / "public" / "dice"
DICE = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"]
FULL = 2048  # the atlas, as the numbers are drawn
WORK = 1024  # the patterns, computed at half size and enlarged

# ---- the atlas: each pixel's point of a die ----

def read_glb(path):
    data = path.read_bytes()
    length = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20:20 + length])
    binary_at = 20 + length
    binary = data[binary_at + 8:]
    def accessor(index):
        acc = doc["accessors"][index]
        view = doc["bufferViews"][acc["bufferView"]]
        dtype = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[acc["componentType"]]
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[acc["type"]]
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        array = np.frombuffer(binary, dtype=dtype, count=acc["count"] * width, offset=start)
        return array.reshape(acc["count"], width) if width > 1 else array
    primitive = doc["meshes"][0]["primitives"][0]
    return accessor(primitive["attributes"]["POSITION"]), accessor(primitive["attributes"]["TEXCOORD_0"]), accessor(primitive["indices"]).astype(np.int64)


def point_map(size):
    points = np.zeros((size, size, 3), np.float32)
    covered = np.zeros((size, size), bool)
    for die_index, die in enumerate(DICE):
        positions, uvs, indices = read_glb(DICE_DIR / "meshes" / f"{die}.glb")
        # Each die apart in space, so that two dice never share a pattern.
        positions = positions + np.array([die_index * 7.0, 0, 0], np.float32)
        for tri in indices.reshape(-1, 3):
            uv = uvs[tri] * size - 0.5
            p = positions[tri]
            x0, y0 = np.floor(uv.min(0) - 1).astype(int)
            x1, y1 = np.ceil(uv.max(0) + 1).astype(int)
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size - 1), min(y1, size - 1)
            if x1 < x0 or y1 < y0:
                continue
            ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1]
            (ax, ay), (bx, by), (cx, cy) = uv
            det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(det) < 1e-12:
                continue
            w0 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / det
            w1 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / det
            w2 = 1 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not inside.any():
                continue
            value = w0[..., None] * p[0] + w1[..., None] * p[1] + w2[..., None] * p[2]
            points[ys[inside], xs[inside]] = value[inside]
            covered[ys[inside], xs[inside]] = True
    # The pixels outside the dice take the point of the nearest pixel on a die (jump flooding): no seams where the
    # picture is filtered, and no edge of a thin triangle stretched far from it.
    ys, xs = np.mgrid[0:size, 0:size]
    source = np.where(covered[..., None], np.stack([ys, xs], -1), -1)
    step = size // 2
    while step >= 1:
        best = source.copy()
        best_d = np.where(best[..., 0] >= 0, (best[..., 0] - ys) ** 2 + (best[..., 1] - xs) ** 2, 1 << 40)
        for dy in (-step, 0, step):
            for dx in (-step, 0, step):
                if dy == 0 and dx == 0:
                    continue
                other = np.full_like(source, -1)
                y0, y1 = max(dy, 0), size + min(dy, 0)
                x0, x1 = max(dx, 0), size + min(dx, 0)
                other[y0 - dy:y1 - dy, x0 - dx:x1 - dx] = source[y0:y1, x0:x1]
                d = np.where(other[..., 0] >= 0, (other[..., 0] - ys) ** 2 + (other[..., 1] - xs) ** 2, 1 << 40)
                nearer = d < best_d
                best[nearer] = other[nearer]
                best_d = np.where(nearer, d, best_d)
        source = best
        step //= 2
    return points[source[..., 0], source[..., 1]]

# ---- noise in 3D ----

def _hash(ix, iy, iz, seed):
    h = (ix.astype(np.uint64) * np.uint64(73856093)) ^ (iy.astype(np.uint64) * np.uint64(19349663)) ^ (iz.astype(np.uint64) * np.uint64(83492791)) ^ np.uint64(seed * 2654435761 % (2 ** 32))
    h = (h ^ (h >> np.uint64(13))) * np.uint64(1274126177)
    h = h ^ (h >> np.uint64(16))
    return (h & np.uint64(0xFFFFFF)).astype(np.float32) / np.float32(0xFFFFFF)


def value_noise(p, seed=0):
    cell = np.floor(p).astype(np.int64)
    f = p - cell
    f = f * f * (3 - 2 * f)
    ix, iy, iz = (cell[..., i] + 1_000_000 for i in range(3))
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * _hash(ix + dx, iy + dy, iz + dz, seed)
    return out


def fbm(p, octaves=4, seed=0):
    total, amplitude, scale, norm = 0, 1.0, 1.0, 0
    for octave in range(octaves):
        total = total + amplitude * value_noise(p * scale, seed + octave * 31)
        norm += amplitude
        amplitude *= 0.5
        scale *= 2.03
    return total / norm


def voronoi(p, seed=0):
    cell = np.floor(p).astype(np.int64)
    f1 = np.full(p.shape[:-1], 9.0, np.float32)
    f2 = np.full(p.shape[:-1], 9.0, np.float32)
    ident = np.zeros(p.shape[:-1], np.float32)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                ix, iy, iz = cell[..., 0] + dx + 1_000_000, cell[..., 1] + dy + 1_000_000, cell[..., 2] + dz + 1_000_000
                feature = np.stack([cell[..., 0] + dx + _hash(ix, iy, iz, seed), cell[..., 1] + dy + _hash(ix, iy, iz, seed + 1), cell[..., 2] + dz + _hash(ix, iy, iz, seed + 2)], -1)
                d = np.linalg.norm(feature - p, axis=-1)
                nearer = d < f1
                f2 = np.where(nearer, f1, np.minimum(f2, d))
                ident = np.where(nearer, _hash(ix, iy, iz, seed + 3), ident)
                f1 = np.where(nearer, d, f1)
    return f1, f2, ident

# ---- helpers ----

def up(field):
    """A pattern of WORK pixels enlarged to the atlas."""
    if field.ndim == 2:
        return np.asarray(Image.fromarray(field.astype(np.float32), "F").resize((FULL, FULL), Image.BICUBIC))
    return np.stack([up(field[..., i]) for i in range(field.shape[-1])], -1)


def rgb(*value):
    return np.array(value, np.float32)


def mix(a, b, t):
    # A colour (its last axis of 3) mixed by a field of the atlas: the field gets that axis.
    colour = (np.ndim(a) in (1, 3) and np.shape(a)[-1] == 3) or (np.ndim(b) in (1, 3) and np.shape(b)[-1] == 3)
    if colour and np.ndim(t) == 2:
        t = t[..., None]
    return a * (1 - t) + b * t


def halo(numbers, size=15):
    """A soft dark ring around the numbers (dilated, blurred, minus the numbers), to read them on a busy pattern."""
    from PIL import ImageFilter
    picture = Image.fromarray((clamp(numbers) * 255).astype(np.uint8), "L")
    grown = picture.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.GaussianBlur(size / 3))
    return clamp(np.asarray(grown, np.float32) / 255 - numbers)


def clamp(x, lo=0.0, hi=1.0):
    return np.clip(x, lo, hi)


# The maps that carry no numbers' edges (glow, relief, thickness) at half size: lighter to download.
HALF = ("emissive", "bump", "thickness")


def save(image, path, half=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = (clamp(image) * 255 + 0.5).astype(np.uint8)
    picture = Image.fromarray(data, "L" if data.ndim == 2 else "RGB")
    if half:
        picture = picture.resize((FULL // 2, FULL // 2), Image.LANCZOS)
    picture.save(path, quality=84, optimize=True)


def orm(occlusion, rough, metal):
    return np.stack([occlusion, rough, metal], -1)

# ---- the styles ----

def main():
    sources = DICE_DIR / "materials" / "iron"
    iron = np.asarray(Image.open(sources / "albedo.jpg").convert("L"), np.float32) / 255
    occlusion = np.asarray(Image.open(sources / "orm.jpg").convert("RGB"), np.float32)[..., 0] / 255
    numbers = clamp((0.68 - iron) / 0.42)  # 1 on the numbers, 0 on the dice
    N = numbers[..., None]
    P = point_map(WORK) * 1.0
    out = {}

    # Oro antico: warm gold, worn a little; the engraved numbers dark with patina.
    wear = up(fbm(P * 3.0, 5, 11))
    body = rgb(1.0, 0.77, 0.36) * (0.72 + 0.34 * wear)[..., None]
    out["gold"] = {
        "albedo": mix(body, rgb(0.22, 0.15, 0.07), numbers),
        "orm": orm(occlusion, mix(0.08 + 0.16 * wear, 0.8, numbers), mix(np.ones_like(wear), 0.25, numbers)),
    }

    # Madreperla: ivory with soft swirls of rose and blue; slate numbers; the iridescence's thickness varies.
    swirl = up(fbm(P * 2.0 + fbm(P * 1.4, 3, 21)[..., None] * 1.6, 4, 22))
    tint = up(fbm(P * 1.3, 3, 23))
    body = mix(mix(rgb(0.9, 0.86, 0.8), rgb(0.93, 0.6, 0.76), swirl ** 1.5), rgb(0.52, 0.8, 0.88), clamp(tint * 1.3 - 0.2))
    out["pearl"] = {
        "albedo": mix(body, rgb(0.17, 0.19, 0.27), numbers),
        "orm": orm(occlusion, mix(0.22 + 0.1 * swirl, 0.55, numbers), np.zeros_like(swirl)),
        "thickness": clamp(0.15 + 0.85 * swirl),
    }

    # Cristallo: clear and holographic (the user's picture, 12/12): sharp shards of pink, sky blue, violet and mint
    # inside, the map showing through between them; the numbers silver.
    palette = np.array([[1.0, 0.32, 0.74], [0.18, 0.8, 1.0], [0.56, 0.34, 1.0], [0.22, 0.44, 1.0], [0.3, 1.0, 0.74], [1.0, 0.62, 0.9]], np.float32)
    shards = np.zeros(P.shape[:-1] + (3,), np.float32)
    strength = np.zeros(P.shape[:-1], np.float32)
    for layer, (scale, seed) in enumerate(((2.2, 81), (3.7, 83))):
        f1, f2, ident = voronoi(P * scale + layer * 0.37, seed)
        colour = palette[np.minimum((ident * len(palette)).astype(int), len(palette) - 1)]
        edge = clamp((f2 - f1) / 0.05)
        shine = clamp(0.35 + 0.65 * fbm(P * 5.0, 3, seed + 1)) * edge
        shards += colour * shine[..., None]
        strength += shine
    shards = shards / np.maximum(strength, 1e-3)[..., None]
    strength_full = up(clamp(strength / 2))
    body = mix(rgb(0.95, 0.96, 1.0), up(shards), 0.9 * strength_full)
    out["crystal"] = {
        "albedo": mix(body, rgb(0.6, 0.62, 0.68), numbers),
        "orm": orm(np.ones_like(numbers), mix(0.03, 0.22, numbers), mix(np.zeros_like(numbers), 1.0, numbers)),
        "alpha": clamp(0.58 + 0.4 * strength_full + numbers),
        "emissive": up(shards) * (0.25 + 0.75 * strength_full)[..., None] * (1 - numbers)[..., None],
    }

    # Fosforescente: charcoal with a few glowing specks; the numbers glow (emissive, its colour in the material).
    grain = up(fbm(P * 6.0, 4, 31))
    specks = up(clamp((fbm(P * 22.0, 3, 32) - 0.66) / 0.08))
    out["phosphor"] = {
        "albedo": mix(rgb(0.09, 0.1, 0.11) * (0.75 + 0.5 * grain)[..., None], rgb(0.78, 1.0, 0.72), numbers),
        "orm": orm(occlusion, mix(0.62 + 0.1 * grain, 0.4, numbers), np.zeros_like(grain)),
        "emissive": clamp(numbers + specks * 0.18 * (1 - numbers)),
    }

    # Marmo: white Carrara with grey veins; the numbers inlaid in gold.
    turbulence = fbm(P * 1.7, 5, 41)
    stripes = np.abs(np.sin((P[..., 0] * 1.6 + P[..., 1] * 1.1 + P[..., 2] * 0.4 + turbulence * 4.2) * np.pi))
    veins = up(clamp((0.2 - stripes) / 0.2) ** 1.3)
    fine = up(clamp((0.05 - np.abs(np.sin((P[..., 2] * 3.1 - P[..., 0] * 1.7 + fbm(P * 3.2, 4, 42) * 5.0) * np.pi))) / 0.05) * 0.5)
    cloud = up(fbm(P * 4.0, 4, 43))
    body = rgb(0.95, 0.94, 0.92) * (0.93 + 0.07 * cloud)[..., None]
    body = mix(body, rgb(0.36, 0.38, 0.4), clamp(veins * 1.2 + fine))
    out["marble"] = {
        "albedo": mix(body, rgb(0.84, 0.66, 0.3), numbers),
        "orm": orm(occlusion, mix(0.28 + 0.06 * cloud, 0.3, numbers), mix(np.zeros_like(cloud), 1.0, numbers)),
    }

    # Lava (the user's picture, 12/12): grey speckled stone, grains of black, white and brown, with patches glowing
    # orange from within; the numbers gold, set off by a dark halo.
    f1, f2, ident = voronoi(P * 26.0, 51)
    grains = np.select([ident < 0.3, ident < 0.52, ident < 0.62, ident < 0.74], [0, 1, 2, 3], 4)
    # Anthracite (the user, 12/12: darker): dark grey grains, the pale ones dimmed.
    grain_colours = np.array([[0.17, 0.17, 0.18], [0.03, 0.03, 0.035], [0.46, 0.46, 0.45], [0.17, 0.11, 0.1], [0.25, 0.25, 0.26]], np.float32)
    stone = up(grain_colours[grains] * (0.85 + 0.3 * fbm(P * 40.0, 2, 52))[..., None])
    warp = np.stack([fbm(P * 2.0, 3, 53 + i) for i in range(3)], -1) - 0.5
    heat = fbm(P * 2.6 + warp * 1.2, 5, 56)
    patch = up(clamp((heat - 0.5) / 0.14))
    core = up(clamp((heat - 0.6) / 0.1))
    glow = mix(rgb(0.92, 0.28, 0.02), rgb(1.0, 0.6, 0.14), core)
    lava_halo = halo(numbers)
    patch = patch * (1 - lava_halo)
    core = core * (1 - lava_halo)
    body = mix(stone, glow, patch * 0.85)
    body = body * (1 - 0.55 * lava_halo)[..., None]
    out["lava"] = {
        "albedo": mix(body, rgb(0.95, 0.74, 0.32), numbers),
        "orm": orm(occlusion, mix(0.38, 0.3, numbers), clamp(numbers)),
        "emissive": clamp(glow * (patch * (0.35 + 0.65 * core))[..., None] * (1 - numbers)[..., None]),
    }

    # Pelle di drago (the user's picture, 12/12): small domed scales, teal and grey, dark between them and misted
    # pale in patches; the numbers copper, sunk into the skin (bump, with the engraving).
    f1, f2, ident = voronoi(P * 10.0 + (np.stack([fbm(P * 2.0, 3, 62 + i) for i in range(3)], -1) - 0.5) * 0.6, 61)
    gap = clamp((f2 - f1) / 0.24)
    dome = gap ** 0.6
    dome_full = up(dome)
    gap_full = up(gap)
    shade = up(ident)
    mist = up(clamp((fbm(P * 2.6, 4, 63) - 0.5) / 0.25))
    scale_colour = mix(rgb(0.15, 0.3, 0.28), rgb(0.24, 0.31, 0.31), shade)
    scale_colour = mix(scale_colour, rgb(0.5, 0.58, 0.58), mist * 0.18)
    body = mix(rgb(0.04, 0.07, 0.07), scale_colour * (0.6 + 0.55 * dome_full)[..., None], clamp(gap_full * 2.2))
    out["dragon"] = {
        "albedo": mix(body, rgb(0.72, 0.33, 0.24), numbers),
        "orm": orm(occlusion, mix(0.85 - 0.15 * dome_full, 0.32, numbers), mix(np.zeros_like(dome_full), 1.0, numbers)),
        "bump": clamp(0.3 + 0.6 * dome_full - 0.45 * numbers),
    }

    # Ghiaccio: clear pale blue, frosted in patches; the numbers white frost.
    frost = up(clamp((fbm(P * 4.5, 5, 71) - 0.47) / 0.22))
    cracks = up(clamp(1 - np.abs(np.sin((P[..., 0] * 2.3 - P[..., 2] * 1.9 + fbm(P * 2.6, 4, 72) * 3.0) * np.pi)) / 0.035) * 0.6)
    frosty = clamp(frost + cracks)
    out["ice"] = {
        "albedo": mix(mix(rgb(0.5, 0.78, 1.0), rgb(0.88, 0.95, 1.0), frosty), rgb(0.05, 0.16, 0.42), numbers),
        "orm": orm(np.ones_like(frost), mix(0.04 + 0.55 * frosty, 0.75, numbers), np.zeros_like(frost)),
        "alpha": clamp(0.82 + 0.18 * frosty + numbers),
    }

    # Petali (the user's reference, 12/12): black resin with pearly silver-grey swirls, small red petals, torn gold
    # leaf and a little glitter; the numbers gold. Opaque, glossy.
    warp = np.stack([fbm(P * 1.6, 4, 101 + i) for i in range(3)], -1) - 0.5
    swirl_line = np.abs(np.sin((P[..., 0] * 1.3 - P[..., 1] * 0.9 + P[..., 2] * 0.7 + fbm(P * 1.4 + warp * 2.0, 5, 104) * 5.5) * np.pi))
    cloud = clamp((fbm(P * 1.5 + warp * 2.5, 5, 105) - 0.46) / 0.16)
    swirl = up(clamp(cloud * (0.55 + 0.45 * clamp((0.7 - swirl_line) / 0.7))))
    mica = up(fbm(P * 30.0, 2, 106))
    f1, f2, ident = voronoi(P * np.array([5.0, 2.4, 3.6], np.float32) + warp * 1.2, 107)
    petal_shape = clamp((0.4 - f1) / 0.08) * clamp((ident - 0.78) / 0.02)
    petals = up(petal_shape * clamp(fbm(P * 7.0, 3, 108) * 2.4 - 0.5))
    petal_shade = up(fbm(P * 12.0, 3, 109))
    g1, g2, gident = voronoi(P * 3.2 + warp * 1.6, 110)
    torn = clamp((fbm(P * 9.0, 4, 111) - 0.42) / 0.1)
    leaf = up(clamp((gident - 0.84) / 0.03) * clamp((g2 - g1) / 0.06) * torn)
    crinkle = up(fbm(P * 16.0, 3, 112))
    s1, s2, sident = voronoi(P * 60.0, 113)
    glitter = up(clamp((0.12 - s1) / 0.05) * (sident > 0.93))
    petals_halo = halo(numbers, 17)
    petals = petals * (1 - petals_halo)
    leaf = leaf * (1 - petals_halo)
    resin = mix(rgb(0.018, 0.018, 0.024), rgb(0.64, 0.66, 0.7) * (0.75 + 0.5 * mica)[..., None], swirl * 0.9)
    gold_leaf = rgb(1.0, 0.8, 0.38) * (0.7 + 0.45 * crinkle)[..., None]
    body = mix(resin, rgb(0.78, 0.03, 0.05) * (0.75 + 0.45 * petal_shade)[..., None], petals)
    body = mix(body, gold_leaf, leaf)
    body = mix(body, rgb(0.9, 0.9, 0.95), glitter * 0.7)
    metal = clamp(swirl * 0.2 + leaf + glitter + numbers)
    out["petals"] = {
        "albedo": mix(body, rgb(0.95, 0.76, 0.36), numbers),
        "orm": orm(occlusion, mix(mix(mix(0.12, 0.3, swirl), 0.45, petals), 0.25, numbers), metal),
        "emissive": clamp(rgb(1.0, 0.95, 0.85) * (0.35 * glitter)[..., None]),
    }

    for style, maps in out.items():
        folder = DICE_DIR / "materials" / style
        for old in folder.glob("*.*") if folder.exists() else []:
            old.unlink()
        for name, image in maps.items():
            save(image, folder / f"{name}.jpg", name in HALF)
        print(style, ", ".join(sorted(maps)))


if __name__ == "__main__":
    main()
