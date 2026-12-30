#!/usr/bin/env python3
"""Copy new photos into images/ at web size, ready for build.py.

Usage (from the site folder):
    python3 tools/add_photos.py "C:/path/to/IMG_1234.JPG" "C:/path/to/IMG_1240.JPG" ...

Each photo is resized to 2400px on its long edge, rotated upright, converted to
sRGB so phone colours (Display P3) don't come out dull, saved as
images/photo (N).jpg using the next free numbers, and stripped of GPS location.
It prints the numbers it used so you can add them to tools/collections.json.
"""
import io, os, re, sys
from PIL import Image, ImageCms, ImageOps

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'images')
LONG_EDGE = 2400

def next_number():
    nums = [int(m.group(1)) for f in os.listdir(IMG) if (m := re.match(r'photo \((\d+)\)', f))]
    return max(nums, default=0) + 1

def main(paths):
    if not paths:
        sys.exit(__doc__)
    n = next_number()
    for src in paths:
        im = Image.open(src)
        exif = im.getexif()
        icc = im.info.get('icc_profile')
        im = ImageOps.exif_transpose(im).convert('RGB')
        if icc:
            im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'))
        im.info.pop('icc_profile', None)
        im.thumbnail((LONG_EDGE, LONG_EDGE), Image.LANCZOS)
        exif.pop(0x8825, None)           # GPS location
        exif.pop(0x0112, None)           # orientation (already applied)
        out = os.path.join(IMG, f'photo ({n}).jpg')
        im.save(out, 'JPEG', quality=82, optimize=True, progressive=True, exif=exif.tobytes())
        print(f'{n}\t{os.path.basename(src)}\t{im.size[0]}x{im.size[1]}\t{os.path.getsize(out)//1024} KB')
        n += 1

if __name__ == '__main__':
    main(sys.argv[1:])
