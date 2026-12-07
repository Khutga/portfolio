"""Cut the real app screens out of the store graphics and banners, so every
project shows the same thing: the app's own UI, with no marketing text,
mockup art, status bar or mockup notch.

    python tools/screens.py

Reads source-images/, writes:
  source-images/screens/<name>.webp  whole screen (below the status bar), the
                                     material for the project covers
                                     (tools/covers/build.py); not deployed
  assets/wall/<name>.webp            270x450 card (top 3:5 of the screen) for
                                     the app wall on the first screen

Boxes are the inside of each phone in the source image, measured by hand:
(x0, y0, x1, y1), with y0 just below the status bar. To add an app, put plain
screenshots in source-images/ and add a line with the part below the status
bar. UniTools is left out on purpose: its store images are AI-rendered, with
no real screen in them.
"""
import os

from PIL import Image, ImageFilter

FULL_MAX_W = 720   # full screens are capped at this width
SMALL_W = 480      # narrower sources (the banner phones, ~250 px) are
                   # pre-scaled 2x with Lanczos + a light sharpen: crisper on
                   # high-density screens than letting the browser stretch them
WALL = (270, 450)  # 3:5

# name: (source file, x0, y0, x1, y1)
SCREENS = {
    'cfd-1': ('cfd.webp', 456, 221, 704, 736),
    'cfd-2': ('cfd.webp', 784, 133, 1036, 658),
    'cfd-3': ('cfd.webp', 1114, 217, 1366, 741),
    'taxymaxy-1': ('taksi.webp', 554, 248, 796, 748),
    'taxymaxy-2': ('taksi.webp', 840, 191, 1082, 696),
    'taxymaxy-3': ('taksi.webp', 1126, 250, 1374, 750),
    'streaming-1': ('live.webp', 456, 216, 706, 733),
    'streaming-2': ('live.webp', 781, 133, 1036, 659),
    'streaming-3': ('live.webp', 1114, 212, 1368, 736),
    'ramadan-1': ('ramadan3.webp', 262, 356, 1157, 1920),
    'ramadan-2': ('ramadan2.webp', 336, 648, 1106, 1920),
    'ramadan-3': ('ramadan4.webp', 316, 732, 1121, 1920),
    # Store screenshots (Google Play / App Store), full resolution: below the
    # status bar, above the AdMob test banner.
    **{f'gs-{i}': (f'store/guitarscales-android-{i}.webp', 0, 120, 1440, 2520) for i in range(1, 6)},
    **{f'rm-{i}': (f'store/ramazan-ios-{i}.webp', 0, 210, 1242, 2190) for i in range(1, 4)},
    **{f'macro-{i - 1}': (f'macro{i}.webp', 404, 352, 1038, 1688) for i in range(2, 10)},
    'macro-home': ('macro1.webp', 601, 231, 841, 712),
}

os.makedirs('source-images/screens', exist_ok=True)
os.makedirs('assets/wall', exist_ok=True)

full_total = wall_total = 0
for name, (src, x0, y0, x1, y1) in SCREENS.items():
    im = Image.open(os.path.join('source-images', src)).convert('RGB')
    if x1 > im.width or y1 > im.height:
        raise SystemExit(f'{name}: box runs outside {src} ({im.width}x{im.height})')
    screen = im.crop((x0, y0, x1, y1))

    full = screen
    if full.width < SMALL_W:
        full = full.resize((full.width * 2, full.height * 2), Image.LANCZOS)
        full = full.filter(ImageFilter.UnsharpMask(radius=1.4, percent=70, threshold=2))
    if full.width > FULL_MAX_W:
        full = full.resize((FULL_MAX_W, round(full.height * FULL_MAX_W / full.width)), Image.LANCZOS)
    out = f'source-images/screens/{name}.webp'
    full.save(out, 'WEBP', quality=84, method=6)
    full_total += os.path.getsize(out)

    # Wall card: the top 3:5 of the screen.
    h = round(screen.width * WALL[1] / WALL[0])
    card = screen.crop((0, 0, screen.width, min(h, screen.height)))
    out = f'assets/wall/{name}.webp'
    card.resize(WALL, Image.LANCZOS).save(out, 'WEBP', quality=78, method=6)
    wall_total += os.path.getsize(out)

print(f'{len(SCREENS)} screens: {full_total // 1024} KB full, {wall_total // 1024} KB wall')
