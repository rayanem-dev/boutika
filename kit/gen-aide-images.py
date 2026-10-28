"""Convertit les captures utilisées par kit/aide.json en web/aide/<langue>/*.webp (images de l'aide intégrée, publiées avec le site).
Usage : python3 -I kit/gen-aide-images.py      (captures : node dev/kit-shots.js fr|ar|en)"""
import json, os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(ROOT, 'kit', 'aide.json'), encoding='utf-8'))
used = {i for r in d['roles'].values() for t in r for i in t['img']}
n = 0
for l in ('fr', 'ar', 'en'):
    out = os.path.join(ROOT, 'web', 'aide', l); os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.webp') and f[:-5] not in used: os.remove(os.path.join(out, f))
    for name in sorted(used):
        im = Image.open(os.path.join(ROOT, 'kit', 'captures', l, name + '.png')).convert('RGB'); w = 900 if im.width > 800 else 560
        im.resize((w, int(im.height * w / im.width)), Image.LANCZOS).save(os.path.join(out, name + '.webp'), quality=76, method=6); n += 1
print(n, 'images (', len(used), 'captures x 3 langues ) dans web/aide/')
