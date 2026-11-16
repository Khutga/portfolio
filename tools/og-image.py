"""Build a proper 1200x630 social preview card (the old og:image was the raw
portrait, which crops badly in every unfurl)."""
import os

from PIL import Image, ImageDraw, ImageFont, ImageOps

W, H = 1200, 630
CYAN = (0, 255, 255)
WHITE = (255, 255, 255)


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


bold_path = 'C:/Windows/Fonts/segoeuib.ttf'
reg_path = 'C:/Windows/Fonts/segoeui.ttf'
mono_path = 'C:/Windows/Fonts/consola.ttf'

card = Image.new('RGB', (W, H), (5, 5, 16))
d = ImageDraw.Draw(card)

# Soft vertical gradient (cyan-ish top, near-black bottom).
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=(int(4 + 6 * t), int(6 + 16 * (1 - t)), int(20 + 26 * (1 - t))))

# Faint grid, anchored to the left block.
for x in range(0, W, 60):
    d.line([(x, 0), (x, H)], fill=(10, 14, 30))
for y in range(0, H, 60):
    d.line([(0, y), (W, y)], fill=(10, 14, 30))

# Avatar, ringed in cyan.
try:
    avatar = Image.open('assets/profile.webp').convert('RGB')
    avatar = ImageOps.fit(avatar, (250, 250), Image.LANCZOS)
    mask = Image.new('L', (250, 250), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, 250, 250), fill=255)
    card.paste(avatar, (860, 150), mask)
    d.ellipse((854, 144, 1116, 406), outline=CYAN, width=4)
except Exception as e:
    print('avatar skipped:', e)

# Left text block.
d.rectangle((80, 168, 86, 470), fill=CYAN)

name_font = font(bold_path, 88)
while d.textlength('ALİ SEYİDZADE', font=name_font) > 740 and name_font.size > 40:
    name_font = font(bold_path, name_font.size - 4)

d.text((124, 166), 'ALİ SEYİDZADE', font=name_font, fill=WHITE)
d.text((126, 288), 'FULL-STACK DEVELOPER', font=font(bold_path, 32), fill=CYAN)
d.text((126, 352), 'Flutter · Dart · React · Three.js', font=font(mono_path, 26), fill=(168, 190, 200))
d.text((126, 402), 'Mobile apps · Node.js backends · 3D web', font=font(mono_path, 22), fill=(120, 140, 152))
d.text((126, 470), 'seyidzade.sbs', font=font(mono_path, 28), fill=CYAN)

card.save('assets/og.png', 'PNG', optimize=True)
print('assets/og.png', card.size, f'{os.path.getsize("assets/og.png") // 1024} KB')
