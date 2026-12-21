#!/usr/bin/env python3
"""Remove the solid magenta studio background from the generated car photo,
feather the alpha edge, despill magenta fringe, crop to content, export WebP+alpha."""
import numpy as np
from PIL import Image, ImageFilter

SRC = "work/car-raw.png"
DST = "src/assets/car-cutout.webp"
MAX_W = 1400

img = Image.open(SRC).convert("RGB")
rgb = np.asarray(img).astype(np.float32)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

# Background = magenta: high red, high blue, low green.
magnetaness = np.minimum(r, b) - g  # big for magenta/purple, small/negative elsewhere
# Smooth alpha ramp over the "magenta-ness" measure -> anti-aliased edges, no halo.
t0, t1 = 60.0, 130.0
alpha = np.clip((magnetaness - 0) * 0 + (t1 - np.clip(magnetaness, t0, t1)) / (t1 - t0), 0, 1)
# Pixels clearly not magenta are fully opaque; clearly magenta fully transparent.
alpha = np.where(magnetaness <= t0, 1.0, alpha)
alpha = np.where(magnetaness >= t1, 0.0, alpha)

a = Image.fromarray((alpha * 255).astype(np.uint8), "L")
# Erode ~1px to cut the blended outer ring, then soften.
a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
alpha = np.asarray(a).astype(np.float32) / 255.0

# Despill: kill blue/purple fringe on semi-transparent edges.
edge = (alpha > 0.02) & (alpha < 0.98)
fringe = edge & (b > g + 24) & (r > g + 10)
b2 = np.where(fringe, np.minimum(b, g + (r - g) * 0.45), b)
rgb2 = np.stack([r, g, b2], axis=-1)

# Crop to the opaque bounding box with a small margin.
ys, xs = np.where(alpha > 0.04)
if len(xs) == 0:
    raise SystemExit("background removal failed: empty foreground")
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
pad = 10
x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
x1, y1 = min(rgb.shape[1], x1 + pad), min(rgb.shape[0], y1 + pad)

out = np.dstack([rgb2, alpha[..., None] * 255.0]).astype(np.uint8)
res = Image.fromarray(out[y0:y1, x0:x1], "RGBA")
if res.width > MAX_W:
    res = res.resize((MAX_W, round(res.height * MAX_W / res.width)), Image.LANCZOS)
res.save(DST, "WEBP", quality=90, method=6)
print("saved", DST, res.size, f"{res.width}x{res.height}")
