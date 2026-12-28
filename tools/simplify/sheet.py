"""Join pictures side by side with a caption above each. usage: sheet.py out.png "caption=path" ... [--h=844]"""
import sys
from PIL import Image, ImageDraw, ImageFont
args = [a for a in sys.argv[2:] if not a.startswith('--h=')]
H = int(next((a[4:] for a in sys.argv if a.startswith('--h=')), 844))
try: font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', max(16, H // 40))
except OSError: font = ImageFont.load_default()
ims = []
for a in args:
    cap, path = a.split('=', 1); im = Image.open(path).convert('RGB'); ims.append((cap, im.resize((round(im.width * H / im.height), H))))
top, gap = H // 20, 16
out = Image.new('RGB', (sum(i.width for _, i in ims) + gap * (len(ims) + 1), H + top + gap), 'white'); x = gap; d = ImageDraw.Draw(out)
for cap, im in ims: d.text((x, top // 4), cap, fill='black', font=font); out.paste(im, (x, top)); x += im.width + gap
out.save(sys.argv[1])
