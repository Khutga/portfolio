"""Cut the real app screens out of the store graphics and banners, so every
project shows the same thing: plain phone screens, one shape (3:5, the top of
the screen), no marketing text or mockup art.

    python tools/screens.py

Reads source-images/, writes:
  assets/screens/<name>.webp   for the project galleries and the lightbox
  assets/wall/<name>.webp      270x450 cards for the app wall on the first screen

Boxes are the inside of each phone's bezel in the source image, measured by
hand (x0, y0, width); the height follows from the 3:5 shape. To add an app,
put plain screenshots in source-images/ and add a line with (0, 0, width).
UniTools is left out on purpose: its store images are AI-rendered, with no
real screen in them. Replace that with real screenshots when available.
"""
import os

from PIL import Image

ASPECT = 3 / 5          # width / height
FULL_MAX_W = 720        # gallery/lightbox copies are capped at this width
WALL = (270, 450)

# name: (source file, x0, y0, width)
SCREENS = {
    'cfd-1': ('cfd.webp', 456, 204, 248),
    'cfd-2': ('cfd.webp', 784, 114, 252),
    'cfd-3': ('cfd.webp', 1114, 199, 252),
    'taxymaxy-1': ('taksi.webp', 554, 221, 242),
    'taxymaxy-2': ('taksi.webp', 840, 169, 242),
    'taxymaxy-3': ('taksi.webp', 1126, 219, 248),
    'streaming-1': ('live.webp', 456, 199, 250),
    'streaming-2': ('live.webp', 781, 114, 255),
    'streaming-3': ('live.webp', 1114, 199, 254),
    'ramadan-1': ('ramadan3.webp', 262, 292, 895),
    'ramadan-2': ('ramadan2.webp', 336, 586, 770),
    'ramadan-3': ('ramadan4.webp', 344, 672, 748),
    'guitar-1': ('guitar1.webp', 0, 0, 559),
    'guitar-2': ('guitar2.webp', 0, 0, 559),
    'guitar-3': ('guitar3.webp', 0, 0, 559),
    'guitar-4': ('guitar4.webp', 0, 0, 559),
    'guitar-5': ('guitar5.webp', 0, 0, 559),
    **{f'macro-{i - 1}': (f'macro{i}.webp', 404, 304, 634) for i in range(2, 10)},
}

os.makedirs('assets/screens', exist_ok=True)
os.makedirs('assets/wall', exist_ok=True)

full_total = wall_total = 0
for name, (src, x0, y0, w) in SCREENS.items():
    im = Image.open(os.path.join('source-images', src)).convert('RGB')
    h = round(w / ASPECT)
    if y0 + h > im.height or x0 + w > im.width:
        raise SystemExit(f'{name}: box {x0},{y0} {w}x{h} runs outside {src} ({im.width}x{im.height})')
    screen = im.crop((x0, y0, x0 + w, y0 + h))

    full = screen
    if full.width > FULL_MAX_W:
        full = full.resize((FULL_MAX_W, round(FULL_MAX_W / ASPECT)), Image.LANCZOS)
    out = f'assets/screens/{name}.webp'
    full.save(out, 'WEBP', quality=82, method=6)
    full_total += os.path.getsize(out)

    out = f'assets/wall/{name}.webp'
    screen.resize(WALL, Image.LANCZOS).save(out, 'WEBP', quality=76, method=6)
    wall_total += os.path.getsize(out)

print(f'{len(SCREENS)} screens: {full_total // 1024} KB full, {wall_total // 1024} KB wall')
