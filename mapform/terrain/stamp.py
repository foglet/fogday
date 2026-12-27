"""Set the cache-busting version tags from the file contents, so every push refreshes them.
Run from anywhere: python3 mapform/terrain/stamp.py. Idempotent; push.sh runs it before each commit."""
import glob, hashlib, os, re
T = os.path.dirname(os.path.abspath(__file__)) + '/'
def h(files, n):
    x = hashlib.sha1()
    for f in files: x.update(open(f, 'rb').read())
    return x.hexdigest()[:n]
# terrain pages: view.js, view.css, layers.js, layers.json
TV = h([T+'view.js', T+'view.css', T+'layers.js', T+'layers.json'], 8)
# globe: every js, css, json and relief file, same as the globe patch
G = T+'globe/'
GV = h(sorted(glob.glob(G+'*.js')+glob.glob(G+'*.css')+glob.glob(G+'*.json')+glob.glob(G+'relief/*')), 10)
changed = []
for p in glob.glob(T+'**/index.html', recursive=True):
    s = open(p).read(); o = s
    m = re.search(r'view\.js\?v=(\w+)', s)
    if m:
        old = m.group(1)
        s = s.replace(f'view.js?v={old}', f'view.js?v={TV}').replace(f'view.css?v={old}', f'view.css?v={TV}').replace(f'data-v="{old}"', f'data-v="{TV}"')
    s = re.sub(r'(/mapform/terrain/globe/[\w.]+\?v=)[0-9a-f]+', lambda m: m.group(1)+GV, s)
    s = re.sub(r'data-v="[0-9a-f]{10}" defer', f'data-v="{GV}" defer', s)
    if s != o:
        open(p, 'w').write(s); changed.append(os.path.relpath(p, T))
print('terrain', TV, 'globe', GV, 'pages changed', len(changed))
