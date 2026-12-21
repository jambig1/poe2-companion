"""Build assets/bases.json (weapon damage and flask levels by base name) from
Path of Building's item data, which is generated from the game files.

    python3 tools/build-bases.py /path/to/PathOfBuilding-PoE2/src/Data/Bases

A weapon is [physical min, physical max, elemental and chaos min, the same max,
critical hit chance, attacks per second, required level]. A flask is its level.
"""
import glob, json, os, re, sys

weapons, flasks = {}, {}
for path in sorted(glob.glob(os.path.join(sys.argv[1], '*.lua'))):
    text = open(path, encoding='utf-8').read()
    for block in re.split(r'\nitemBases\[', text)[1:]:
        name = re.search(r'name = "([^"]+)"', block)
        if not name:
            continue
        name = name[1]
        required = re.search(r'req = \{[^}]*level = (\d+)', block)
        required = int(required[1]) if required else 1
        weapon = re.search(r'weapon = \{([^}]*)\}', block)
        if weapon:
            v = {k: float(n) for k, n in re.findall(r'(\w+) = ([\d.]+)', weapon[1])}
            if 'AttackRateBase' not in v:
                continue
            other = lambda end: sum(v.get(t + end, 0) for t in ('Fire', 'Cold', 'Lightning', 'Chaos'))
            weapons.setdefault(name, [v.get('PhysicalMin', 0), v.get('PhysicalMax', 0), other('Min'), other('Max'),
                                      v.get('CritChanceBase', 0), v['AttackRateBase'], required])
        elif re.search(r'(Life|Mana) Flask$', name):
            flasks.setdefault(name, required)

out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'bases.json')
json.dump({'weapons': weapons, 'flasks': flasks}, open(out, 'w'), separators=(',', ':'), sort_keys=True)
print(len(weapons), 'weapons,', len(flasks), 'flasks')
