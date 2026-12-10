"""Make transparent WebP profiles from the archive studio plates (Pillow, NumPy, SciPy).

Run without arguments to rebuild both sizes, or supply a source and destination.
Guide points below trace the ambiguous white paper against the white sweep in
these specific 2025 plates. Coordinates are (x, top, bottom) at 1400 by 350.
"""
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ASSETS = Path(__file__).resolve().parents[1] / "assets"
PAPER_EDGES = {
    # No. 6, Rocky Patel Emerald
    "932b3a5df6523d854fe7752b70b02365e3f57b75ede692ee7bdc5bff60bbdcb8": [
        [(38, 78, 258), (44, 74, 262), (51, 72, 264), (95, 71, 265),
         (150, 70, 265), (190, 70, 266), (207, 72, 267)],
        [(730, 75, 263), (761, 75, 264), (810, 74, 265), (856, 74, 264)],
        [(918, 73, 263), (946, 73, 264), (995, 73, 265), (1020, 73, 265),
         (1064, 74, 265)],
    ],
    # No. 15, Davidoff
    "d3d8b41b99387c8626647954984cb81187d346e98eae9479708f13678914d7e2": [
        [(620, 67, 266), (666, 68, 266), (695, 68, 266)],
        [(799, 69, 265), (810, 69, 267), (845, 70, 269), (884, 71, 269),
         (902, 71, 268), (916, 73, 266)],
    ],
    # No. 17, Viaje
    "8636e5b6908827dbde662efd8dba57e0976ea8387242028d1ddfb182f6ec7c14": [
        [(0, 64, 276), (26, 63, 276), (46, 64, 276)],
        [(874, 70, 275), (888, 69, 275), (935, 69, 274), (978, 71, 274),
         (1014, 69, 274), (1040, 69, 274)],
    ],
    # No. 21, C.L.E.
    "31f54d78f09389e601084f3eb5ed09ccc1c1f1cd9e2d0154ebb60d1a1d638d83": [
        [(103, 171, 179), (105, 165, 194), (107, 160, 204), (111, 154, 210),
         (117, 149, 212), (121, 138, 214), (125, 122, 216), (130, 109, 224),
         (138, 95, 239), (146, 87, 250), (155, 79, 258), (168, 75, 262),
         (185, 74, 263), (265, 74, 263), (394, 75, 264), (545, 75, 265),
         (685, 76, 266), (749, 76, 266), (760, 76, 265)],
        [(758, 76, 265), (800, 77, 264), (851, 76, 264), (891, 76, 263),
         (930, 76, 263), (964, 77, 263), (1019, 77, 265), (1040, 77, 265)],
    ],
    # No. 24, La Aurora
    "fcf0a5fb433f5d7f6c4d1ecd6f23c680ae32b044629bd7dfc0ccafd685cc82e1": [
        [(139, 79, 254), (145, 75, 260), (157, 73, 263), (181, 74, 263),
         (206, 72, 265), (220, 70, 266)],
    ],
}


def paper_seam(gradient, guide, scale):
    """Follow a continuous paper edge through ink, soft shadow and white gaps."""
    height, width = gradient.shape
    rows = np.arange(height)
    distance = np.abs(rows[:, None] - guide)
    score = np.minimum(gradient, 58) * 0.35 - 0.68 * distance / scale
    score[distance > 17 * scale] = -1e5
    offsets = np.arange(-3, 4)
    parent = np.zeros((height, width), dtype=np.int8)
    previous = score[:, 0]
    for x in range(1, width):
        padded = np.pad(previous, 3, constant_values=-np.inf)
        choices = np.stack([padded[3 - d:3 - d + height] - 2.25 * abs(d) for d in offsets])
        best = choices.argmax(axis=0)
        parent[:, x] = offsets[best]
        previous = choices[best, rows] + score[:, x]
    edge = np.empty(width, dtype=int)
    edge[-1] = previous.argmax()
    for x in range(width - 1, 0, -1):
        edge[x - 1] = edge[x] - parent[edge[x], x]
    return np.clip(edge, guide - 12 * scale, guide + 12 * scale)


def silhouette(rgb, paper):
    height, width = rgb.shape[:2]
    scale = width / 1400
    x = np.arange(width)
    chroma = np.ptp(rgb, axis=2)
    # Neutral black belongs to many bands. Near the ends it must retain some
    # wrapper colour, since the studio shadow can also be nearly black.
    body = (x > width * 0.12) & (x < width * 0.86)
    leaf = (chroma >= 25) | ((rgb.max(axis=2) < 110) & (body | (chroma >= 8)))
    components, _ = ndi.label(leaf, np.ones((3, 3)))
    sizes = np.bincount(components.ravel())
    sizes[0] = 0
    solid = sizes[components] >= max(8, round(38 * scale**2))
    visible = np.flatnonzero(solid.any(axis=0))
    if not len(visible):
        raise ValueError("No cigar could be identified in the studio photograph")
    left, right = visible[0], visible[-1]
    top = np.interp(x, visible, solid.argmax(axis=0)[visible])
    bottom = np.interp(x, visible, height - 1 - solid[::-1].argmax(axis=0)[visible])
    top = ndi.median_filter(top, 3, mode="nearest")
    bottom = ndi.median_filter(bottom, 3, mode="nearest")

    # Bridge a band only within the body. Both ends follow their own pixels,
    # including straight cropped feet, chisel heads and the Cohiba's pigtail.
    span = max(3, round(width * 0.067) | 1)
    interior = (x > left + width * 0.055) & (x < right - width * 0.085)
    blur = ndi.gaussian_filter(rgb.astype(np.float32), (1.15 * scale, 1.15 * scale, 0))
    gradient = np.linalg.norm(np.roll(blur, 2, axis=0) - np.roll(blur, -2, axis=0), axis=2) / np.sqrt(3)
    for edge, guide, outward in (
        (top, ndi.grey_opening(top, size=span), -1),
        (bottom, ndi.grey_closing(bottom, size=span), 1),
    ):
        gaps = ndi.maximum_filter1d(outward * (guide - edge) > 3 * scale, size=max(3, round(19 * scale)))
        use = interior & gaps
        if np.any(use):
            seam = paper_seam(gradient, guide, scale)
            edge[use] += outward * np.maximum(0, outward * (seam[use] - edge[use]))

    for points in paper:
        px, upper, lower = np.asarray(points).T.astype(float)
        px *= scale
        region = (x >= round(px[0])) & (x <= round(px[-1]))
        top[region] = np.interp(x[region], px, upper * height / 350)
        bottom[region] = np.interp(x[region], px, lower * height / 350)
        left = min(left, round(px[0]))
        right = max(right, round(px[-1]))
    rows = np.arange(height)[:, None]
    return (rows >= top) & (rows <= bottom) & (x >= left) & (x <= right)


def cut(src, dst):
    src = Path(src)
    with Image.open(src) as source:
        rgb = np.asarray(source.convert("RGB"))
    # A replacement photo at the same rank must never inherit another plate’s tracing.
    paper = PAPER_EDGES.get(sha256(src.read_bytes()).hexdigest(), ())
    mask = silhouette(rgb, paper)
    scale = rgb.shape[1] / 1400
    coverage = ndi.gaussian_filter(mask.astype(np.float32), max(0.5, 0.70 * scale), mode="nearest")

    # The source is already composited on white. Carry actual adjacent wrapper
    # or band colour into the antialiased edge so the studio matte cannot glow.
    inset = max(1, round(2 * scale))
    core = ndi.minimum_filter(mask, size=inset * 2 + 1, mode="nearest")
    near_edge = (coverage > 0) & ~core
    nearest = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    clean = rgb.copy()
    clean[near_edge] = rgb[nearest[0][near_edge], nearest[1][near_edge]]
    result = Image.fromarray(clean).convert("RGBA")
    result.putalpha(Image.fromarray(np.rint(coverage * 255).astype(np.uint8)))
    dst = Path(dst)
    with NamedTemporaryFile(dir=dst.parent, suffix=".webp", delete=False) as tmp:
        temporary = Path(tmp.name)
    try:
        result.save(temporary, quality=93, method=6, alpha_quality=100)
        temporary.replace(dst)
    finally:
        temporary.unlink(missing_ok=True)
    return dst.stat().st_size


if __name__ == "__main__":
    if len(sys.argv) == 3:
        print(cut(sys.argv[1], sys.argv[2]), "bytes")
    elif len(sys.argv) == 1:
        for directory in (ASSETS, ASSETS / "hi"):
            for source in sorted(directory.glob("c[0-9]*.webp")):
                cut(source, directory / ("k" + source.name[1:]))
    else:
        sys.exit("Usage: cutouts.py [source.webp destination.webp]")
