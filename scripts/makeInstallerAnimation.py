# Mini's Windows installer animation (icons/windows-installer.gif, scripts/buildWindows.js): its icon on the
# frame's light grey, "Installing Mini", and three dots pulsing in turn under it, 500x400 as the installer
# shows it. Text in Liberation Sans (SIL Open Font License), which pdf.js already brings. Run:
#   python3 scripts/makeInstallerAnimation.py icons/windows-installer.gif
import math, os, sys
from PIL import Image, ImageDraw, ImageFont
MINI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, S = 500, 400, 3           # drawn at 3x, then scaled down for smooth edges
BG = (244, 244, 244)            # css/base.css --frame
INK = (23, 23, 23)
icon = Image.open(MINI + '/icons/app-icon-light.png').convert('RGBA')
font = ImageFont.truetype(MINI + '/node_modules/pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf', 25 * S)
FRAMES, MS = 24, 60
frames = []
for f in range(FRAMES):
    im = Image.new('RGB', (W * S, H * S), BG)
    size = 168 * S
    ic = icon.resize((size, size), Image.LANCZOS)
    im.paste(ic, ((W * S - size) // 2, 62 * S), ic)
    d = ImageDraw.Draw(im)
    text = 'Installing Mini'
    tw = d.textlength(text, font=font)
    d.text(((W * S - tw) / 2, 252 * S), text, font=font, fill=INK)
    # three dots, each brightening in turn: a soft wave across them
    for i in range(3):
        phase = (f / FRAMES) * 2 * math.pi - i * 0.9
        a = (math.sin(phase) + 1) / 2                 # 0..1
        shade = [round(BG[k] + (INK[k] - BG[k]) * (0.18 + 0.82 * a)) for k in range(3)]
        r = 4.2 * S
        cx = W * S / 2 + (i - 1) * 16 * S
        cy = 312 * S
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=tuple(shade))
    frames.append(im.resize((W, H), Image.LANCZOS))
# one palette for every frame, so nothing shimmers between them
pal = frames[0].quantize(colors=255, method=Image.Quantize.MEDIANCUT)
out = [fr.quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG) for fr in frames]
out[0].save(sys.argv[1], save_all=True, append_images=out[1:], duration=MS, loop=0, optimize=True, disposal=1)
print('frames', len(out))
