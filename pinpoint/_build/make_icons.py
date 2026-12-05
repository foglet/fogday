"""Draw the Pinpoint home screen icons: an orange tile with a white arrow (outlined, like the app's arrows)."""
import pathlib
from PIL import Image, ImageDraw
out = pathlib.Path(__file__).parent.parent
def icon(n):
    s = 4; N = n * s
    im = Image.new("RGB", (N, N), "#d9330a"); d = ImageDraw.Draw(im)
    a, b = (0.27 * N, 0.73 * N), (0.70 * N, 0.30 * N)  # tail, tip
    w = 0.085 * N
    hl, hw = 0.26 * N, 0.17 * N
    import math
    ux, uy = (b[0]-a[0]), (b[1]-a[1]); L = math.hypot(ux, uy); ux/=L; uy/=L
    bx, by = b[0]-ux*hl, b[1]-uy*hl
    d.line([a, (bx+ux*hl*.3, by+uy*hl*.3)], fill="white", width=int(w))
    r = w/2; d.ellipse([a[0]-r, a[1]-r, a[0]+r, a[1]+r], fill="white")
    d.polygon([b, (bx-uy*hw, by+ux*hw), (bx+uy*hw, by-ux*hw)], fill="white")
    return im.resize((n, n), Image.LANCZOS)
for n in (180, 192, 512):
    icon(n).save(out / f"icon-{n}.png")
print("icons written")
