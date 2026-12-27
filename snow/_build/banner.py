"""Puts the words on ../banner.png, the picture shown with a link to pixelflakes.

  python3 banner.py SNOW.png PIXELIFY_600.ttf

SNOW.png: the 1200x630 picture without words (git show 2ff187c7:snow/banner.png). Font: npm @fontsource/pixelify-sans, turned into a ttf.
"""
import sys, pathlib
from PIL import Image, ImageDraw, ImageFont
TEXT, INK, PANEL, LINE = 'SHOW MORE LOVE', '#f6f1ea', '#111a2e', '#46557a'
im = Image.open(sys.argv[1]).convert('RGB'); d = ImageDraw.Draw(im); d.fontmode = '1'   # hard pixel edges
f = ImageFont.truetype(sys.argv[2], 112)
l, t, r, b = d.textbbox((0, 0), TEXT, font=f); w, h = r-l, b-t
x, y, px, py = (1200-w)//2, (630-h)//2-20, 52, 44   # a little high, clear of the snow
d.rectangle((x-px, y-py, x+w+px, y+h+py), fill=PANEL, outline=LINE, width=6)
d.text((x-l, y-t), TEXT, font=f, fill=INK)
im.save(pathlib.Path(__file__).parent.parent/'banner.png'); print(w, h)
