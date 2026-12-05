#!/usr/bin/env python3
"""Build preview images and photos.json for the portfolio.

Usage (from the site folder):  python3 tools/build.py
Needs Pillow:                  pip install Pillow

Reads tools/collections.json (which photos go in which trip, their type and
caption), makes small WebP previews in images/sm and images/md for any photo
that doesn't have them yet, and writes photos.json for the site to load.
"""
import json, os, sys
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'images')
SIZES = {'sm': 480, 'md': 1200}   # long edge of each preview, in px
QUALITY = 72

def find_original(num):
    for ext in ('jpg', 'JPG', 'jpeg', 'JPEG', 'png'):
        name = f'photo ({num}).{ext}'
        if os.path.exists(os.path.join(IMG, name)):
            return name
    return None

def main():
    cfg = json.load(open(os.path.join(ROOT, 'tools', 'collections.json')))
    for d in SIZES:
        os.makedirs(os.path.join(IMG, d), exist_ok=True)
    photos, missing, seen = {}, [], set()
    for col in cfg['collections']:
        for p in col['photos']:
            n = p['n']
            if n in seen:
                sys.exit(f'Photo {n} is listed twice in collections.json')
            seen.add(n)
            orig = find_original(n)
            if not orig:
                missing.append(n); continue
            src = os.path.join(IMG, orig)
            im = None
            for d, edge in SIZES.items():
                out = os.path.join(IMG, d, f'{n}.webp')
                if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src):
                    continue
                if im is None:
                    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
                t = im.copy(); t.thumbnail((edge, edge), Image.LANCZOS)
                t.save(out, 'WEBP', quality=QUALITY, method=6)
            with Image.open(os.path.join(IMG, 'md', f'{n}.webp')) as m:
                w, h = m.size
                r, g, b = m.convert('RGB').resize((1, 1), Image.BOX).getpixel((0, 0))
            photos[n] = {
                'n': n, 'w': w, 'h': h,
                'color': f'#{r:02x}{g:02x}{b:02x}',
                'full': 'images/' + orig,
                'type': p['type'],
                'caption': p.get('caption', ''),
                'collection': col['id'],
            }
    on_disk = sorted(int(f[7:f.index(')')]) for f in os.listdir(IMG) if f.startswith('photo (') and ')' in f)
    unlisted = [n for n in on_disk if n not in seen]
    out = {
        'site': cfg['site'],
        'types': cfg['types'],
        'regions': cfg['regions'],
        'collections': [{k: v for k, v in c.items() if k != 'photos'} | {'photos': [p['n'] for p in c['photos'] if p['n'] in photos]} for c in cfg['collections']],
        'photos': photos,
    }
    with open(os.path.join(ROOT, 'photos.json'), 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print(f'photos.json written: {len(photos)} photos in {len(cfg["collections"])} collections')
    if missing:  print('Listed but no image file found:', missing)
    if unlisted: print('Image files not in any collection yet (add them to tools/collections.json):', unlisted)

if __name__ == '__main__':
    main()
