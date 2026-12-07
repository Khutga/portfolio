"""Make the small 9:16 phone-shaped images used by the app wall on the opening
screen (assets/wall/). Run from the repo root after adding screenshots:

    python tools/wall-thumbs.py

Each source is centre-cropped to 9:16 and resized to 270x480: big enough for
the wall (cards show at roughly 200-300 px tall), small enough to load fast.
Keep the list in sync with WALL_IMAGES in js/AppWall.js.
"""
import os

from PIL import Image

SOURCES = [
    'guitar1', 'guitar2', 'guitar3', 'guitar4', 'guitar5',
    'unitools', 'unitools2', 'unitools3', 'unitools4',
    'ramadan2', 'ramadan3', 'ramadan4',
    'macro2', 'macro3', 'macro4', 'macro5', 'macro6', 'macro7', 'macro8', 'macro9',
]
W, H = 270, 480
os.makedirs('assets/wall', exist_ok=True)

total = 0
for name in SOURCES:
    im = Image.open(f'assets/{name}.webp').convert('RGB')
    target = W / H
    if im.width / im.height > target:          # too wide: trim the sides
        w = round(im.height * target)
        x = (im.width - w) // 2
        im = im.crop((x, 0, x + w, im.height))
    else:                                       # too tall: trim top and bottom
        h = round(im.width / target)
        y = (im.height - h) // 2
        im = im.crop((0, y, im.width, y + h))
    im = im.resize((W, H), Image.LANCZOS)
    out = f'assets/wall/{name}.webp'
    im.save(out, 'WEBP', quality=74, method=6)
    total += os.path.getsize(out)

print(f'{len(SOURCES)} images, {total // 1024} KB total')
