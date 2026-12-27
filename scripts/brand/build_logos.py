#!/usr/bin/env python3
"""Build the site's logo files from the supplied brand artwork (needs Pillow).

    python3 scripts/brand/build_logos.py "<folder with Icon.webp and Name.webp>"

The horizontal logo follows page 8 of the Brand Style Guide: with the icon's
diameter as 1, the gap is 0.155, the name is 2.556 wide and starts 0.18 down.
On dark backgrounds the name is white, and its accents are the guide's cyan.
"""
import sys
from pathlib import Path

from PIL import Image

SRC = Path(sys.argv[1])
PUBLIC = Path(__file__).resolve().parents[2] / 'public'
LOGO = PUBLIC / 'images' / 'logo'
CYAN = (54, 209, 249)
NAVY = (4, 4, 44)


def trimmed(name):
    image = Image.open(SRC / name).convert('RGBA')
    # Ignore near-invisible edge pixels when finding the artwork's bounds.
    return image.crop(image.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())


def for_dark(name):
    """Letters (navy to black) become white; the purple dot and tagline cyan."""
    out = name.copy()
    pixels = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, _, _, a = pixels[x, y]
            if a:
                pixels[x, y] = (*(CYAN if r > 40 else (255, 255, 255)), a)
    return out


def horizontal(icon, name, height=168):
    scale = 4  # composed large, then reduced once
    d = height * scale
    mark = icon.resize((d, d), Image.LANCZOS)
    width = round(d * 2.556)
    text = name.resize((width, round(width * name.height / name.width)), Image.LANCZOS)
    left = round(d * 1.155)
    canvas = Image.new('RGBA', (left + width, d))
    canvas.alpha_composite(mark)
    canvas.alpha_composite(text, (left, round(d * 0.18)))
    return canvas.resize((round(canvas.width / scale), height), Image.LANCZOS)


def on_square(icon, size, share, background=None):
    canvas = Image.new('RGBA', (size, size), (*background, 255) if background else (0, 0, 0, 0))
    inner = round(size * share)
    canvas.alpha_composite(icon.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2,) * 2)
    return canvas


icon, name = trimmed('Icon.webp'), trimmed('Name.webp')

light = horizontal(icon, name)
light.save(LOGO / 'opticore-logo.webp', quality=92, method=6)
light.save(LOGO / 'opticore-logo.png', optimize=True)
horizontal(icon, for_dark(name)).save(LOGO / 'opticore-logo-dark.webp', quality=92, method=6)
on_square(icon, 256, 1).save(LOGO / 'opticore-icon.webp', quality=92, method=6)

on_square(icon, 32, 1).save(PUBLIC / 'favicon-32x32.png', optimize=True)
on_square(icon, 48, 1).save(PUBLIC / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
on_square(icon, 512, 0.74, NAVY).convert('RGB').save(PUBLIC / 'apple-touch-icon.png', optimize=True)
