"""Turn the original Unity-era sprites in /Sprites into web-ready assets in /game/assets."""
import colorsys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "Sprites", ROOT / "game" / "assets"
OUT.mkdir(parents=True, exist_ok=True)

# Grass/dirt block: key out magenta, crop the big flat platform piece.
im = Image.open(SRC / "grass_dirt.png").convert("RGBA")
px = im.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b, a = px[x, y]
        if r > 200 and g < 60 and b > 200:
            px[x, y] = (0, 0, 0, 0)
block = im.crop((576, 0, 770, 64))
block = block.crop(block.getbbox())
block.save(OUT / "block.png")
print("block", block.size)

# Backgrounds, downsized.
Image.open(SRC / "layer-1-sky.png").convert("RGB").resize((1536, 768), Image.LANCZOS).save(OUT / "sky.jpg", quality=88)
Image.open(SRC / "layer-2-mountain.png").convert("RGBA").resize((1536, 768), Image.LANCZOS).save(OUT / "mountains.png")

# Hero sheet as-is.
Image.open(SRC / "platformer_sprites_base.png").convert("RGBA").save(OUT / "hero.png")

# Slime in several colours (hue shifted from the green original).
slime = Image.open(SRC / "slime-monster.png").convert("RGBA")
slime = slime.resize((160, round(160 * slime.height / slime.width)), Image.LANCZOS)
variants = {"green": (0, 1.0, 1.0), "blue": (0.36, 1.1, 1.0), "red": (0.70, 1.3, 1.0),
            "purple": (0.55, 1.0, 0.95), "gold": (-0.10, 1.6, 1.08), "grey": (0, 0.15, 0.9)}
for name, (dh, sm, vm) in variants.items():
    out = slime.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = p[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s > 0.25:  # only recolour the body, keep eyes/lips/outline
                h = (h + dh) % 1.0
                s = min(1, s * sm)
                v = min(1, v * vm)
            r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
            p[x, y] = (round(r2 * 255), round(g2 * 255), round(b2 * 255), a)
    out.save(OUT / f"slime_{name}.png")
print("slime", slime.size)
