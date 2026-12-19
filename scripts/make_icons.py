"""Draws the app icon, Android adaptive foreground and splash mark (run: python3 scripts/make_icons.py assets/images)."""
import math, sys
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
S = 2048  # supersampled canvas

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))

def radial(size, center, radius, stops, bg=(0, 0, 0, 0)):
    """Soft radial gradient drawn as many concentric circles."""
    img = Image.new("RGBA", size, bg)
    d = ImageDraw.Draw(img)
    steps = 220
    for i in range(steps, 0, -1):
        t = i / steps
        for j in range(len(stops) - 1):
            if stops[j][0] <= t <= stops[j + 1][0]:
                u = (t - stops[j][0]) / max(1e-6, stops[j + 1][0] - stops[j][0])
                c = lerp(stops[j][1], stops[j + 1][1], u)
                break
        r = radius * t
        d.ellipse([center[0] - r, center[1] - r, center[0] + r, center[1] + r], fill=c)
    return img

def ball(transparent_bg=False, scale=1.0):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0) if transparent_bg else (0, 0, 0, 255))
    if not transparent_bg:
        img.alpha_composite(radial((S, S), (S / 2, S * 0.42), S * 0.75, [(0, (24, 44, 120, 255)), (0.5, (6, 9, 30, 255)), (1, (0, 0, 0, 255))]))
    R = S * 0.36 * scale
    cx, cy = S / 2, S / 2
    # shell, lit from the upper left
    shell = radial((S, S), (cx - R * 0.25, cy - R * 0.38), R * 1.5,
                   [(0, (64, 64, 78, 255)), (0.2, (23, 23, 31, 255)), (0.5, (6, 6, 8, 255)), (1, (0, 0, 0, 255))])
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).ellipse([cx - R, cy - R, cx + R, cy + R], fill=255)
    img.paste(shell, (0, 0), mask)
    # blue bounce light on the rim
    rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(rim).ellipse([cx - R * 0.96, cy - R * 0.92, cx + R * 1.0, cy + R * 1.02], outline=(61, 123, 255, 120), width=int(R * 0.06))
    rim = rim.filter(ImageFilter.GaussianBlur(R * 0.05))
    img.alpha_composite(Image.composite(rim, Image.new("RGBA", (S, S)), mask))
    # window
    W = R * 0.62
    d = ImageDraw.Draw(img)
    d.ellipse([cx - W, cy - W, cx + W, cy + W], fill=(30, 30, 40, 255))
    d.ellipse([cx - W * 0.93, cy - W * 0.93, cx + W * 0.93, cy + W * 0.93], fill=(0, 0, 0, 255))
    L = W * 0.88
    liquid = radial((S, S), (cx, cy - L * 0.08), L * 1.1, [(0, (8, 16, 58, 255)), (1, (0, 0, 12, 255))])
    lmask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(lmask).ellipse([cx - L, cy - L, cx + L, cy + L], fill=255)
    img.paste(liquid, (0, 0), lmask)
    # die
    side = L * 1.66
    h = side * math.sqrt(3) / 2
    top = cy - h * 2 / 3
    tri = [(cx, top), (cx + side / 2, top + h), (cx - side / 2, top + h)]
    die = radial((S, S), (cx, top + h * 0.66), side * 0.75, [(0, (20, 120, 252, 255)), (0.75, (12, 24, 156, 255)), (1, (12, 24, 156, 255))])
    tmask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(tmask).polygon(tri, fill=255)
    tmask = tmask.filter(ImageFilter.GaussianBlur(S * 0.002))
    img.paste(die, (0, 0), tmask)
    # vignette inside the glass
    vig = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(vig).ellipse([cx - L, cy - L, cx + L, cy + L], outline=(0, 0, 0, 200), width=int(L * 0.16))
    vig = vig.filter(ImageFilter.GaussianBlur(L * 0.08))
    img.alpha_composite(Image.composite(vig, Image.new("RGBA", (S, S)), lmask))
    # specular highlight
    spec = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(spec).ellipse([cx - R * 0.78, cy - R * 0.8, cx - R * 0.08, cy - R * 0.4], fill=(228, 228, 252, 120))
    spec = spec.rotate(32, center=(cx - R * 0.43, cy - R * 0.6)).filter(ImageFilter.GaussianBlur(R * 0.08))
    img.alpha_composite(Image.composite(spec, Image.new("RGBA", (S, S)), mask))
    return img

def save(img, name, size):
    img.resize((size, size), Image.LANCZOS).save(f"{OUT}/{name}")

save(ball(), "icon.png", 1024)
save(ball(transparent_bg=True, scale=0.78), "adaptive-icon.png", 1024)
save(ball(transparent_bg=True, scale=1.15), "splash-icon.png", 1024)
save(ball(), "favicon.png", 96)
