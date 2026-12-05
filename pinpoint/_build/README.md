# Pinpoint (fogday.com/pinpoint)

Mark up a screenshot on your phone: arrows, boxes, text, blur (pixelate), nine colors, then share, save, copy or email. Original web take on the idea behind PinpointKit (archived). Personal use. No backend; nothing leaves the device unless you share it.

- Edit `template.html`, then `python3 build.py` writes `../index.html`. Never edit index.html.
- localStorage keys: `pinpoint:color`, `pinpoint:settings`.
- Icons: Phosphor 2.1 regular (MIT), inlined as SVG symbols.
- Gates: run the UX/UI Agent Skills kit gates (see fogday-mobile-app-build-deploy skill). Gates only see the home screen; test the editor with a Playwright script.
