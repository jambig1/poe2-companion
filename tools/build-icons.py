"""Build assets/icons/<pack>.json and assets/icons.json from a clone of
https://github.com/FURYER/poe2-icons (a mirror of the game's item, unique
and gem icons).

    python3 tools/build-icons.py /path/to/poe2-icons [version]

Icons are stored as data URLs in PACKS small JSON files; an icon's pack is its
base-36 id modulo PACKS. Bump version after a rebuild so browsers refetch.

Names in icons.json are lower case with everything but letters and digits
removed, so "Viper's Bite" and "Vipers Bite" find the same icon.
"""
import base64, io, json, os, re, shutil, sys
from PIL import Image

src = sys.argv[1]
root = os.path.join(os.path.dirname(__file__), '..', 'assets')
out = os.path.join(root, 'icons')
PACKS = 96
catalog = json.load(open(os.path.join(src, 'poe2-icons.min.json')))
key = lambda name: re.sub(r'[^a-z0-9]', '', name.lower())
# Only things a build can equip or socket: no currency, maps or quest items.
wanted = re.compile(r'^2DItems/(Amulets|Armours|Belts|Charms|Flasks|Offhand|Quivers|Rings|Weapons|Gems/New)/')
def art_path(rel):
    part = rel.split('/')[0]
    return json.loads(base64.urlsafe_b64decode(part + '=' * (-len(part) % 4)))[2]['f']
shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)

def base36(n):
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    text = ''
    while True:
        n, r = divmod(n, 36)
        text = digits[r] + text
        if not n:
            return text

files, index, packs = {}, {}, {}
for group in ('items', 'uniques', 'gems', 'fallbacks'):
    names = {}
    for name, rel in sorted(catalog[group].items()):
        if group != 'fallbacks' and not wanted.match(art_path(rel)):
            continue
        if rel not in files:
            # Short numbered names keep the index small; icons.json maps names to them.
            short = files[rel] = base36(len(files))
            image = Image.open(os.path.join(src, 'icons', rel)).convert('RGBA')
            data = io.BytesIO()
            image.save(data, 'WEBP', quality=82, method=6)
            packs.setdefault(int(short, 36) % PACKS, {})[short] = 'data:image/webp;base64,' + base64.b64encode(data.getvalue()).decode()
        names[key(name) if group != 'fallbacks' else name] = files[rel]
    index[group] = names

for n, pack in packs.items():
    json.dump(pack, open(os.path.join(out, f'{n}.json'), 'w'), separators=(',', ':'))
index['packs'] = PACKS
index['version'] = int(sys.argv[2]) if len(sys.argv) > 2 else 1
json.dump(index, open(os.path.join(root, 'icons.json'), 'w'), separators=(',', ':'), sort_keys=True)
print(len(files), 'icons')
