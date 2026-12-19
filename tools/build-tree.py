#!/usr/bin/env python3
"""Compile assets/tree.json from GGG's poe2-skilltree-export.

Usage: python3 tools/build-tree.py path/to/poe2-skilltree-export

Keeps every class's main tree and every ascendancy, plus per-class node
overrides, so any imported build can be drawn. Copies the class artwork.
"""
import json, shutil, sys
from pathlib import Path

src = Path(sys.argv[1])
out = Path(__file__).resolve().parent.parent / 'assets'
data = json.loads((src / 'data.json').read_text())
nodes = data['nodes']

def kind(n):
    if n.get('classStartIndex') is not None: return 'start'
    if n.get('isAscendancyStart'): return 'ascStart'
    if n.get('isJewelSocket'): return 'jewel'
    if n.get('isMastery'): return 'mastery'
    if n.get('isKeystone'): return 'keystone'
    if n.get('isNotable'): return 'notable'
    return 'normal'

compiled = {}
for key, n in nodes.items():
    if key == 'root' or 'x' not in n: continue
    entry = {'x': n['x'], 'y': n['y'], 'id': n['id'], 'name': n['name'], 'icon': n['icon'],
             'kind': kind(n), 'stats': n.get('stats', [])}
    if n.get('ascendancyId'): entry['asc'] = n['ascendancyId']
    if n.get('classStartIndex') is not None: entry['classes'] = n['classStartIndex']
    if n.get('variantEffects'): entry['variants'] = [v.get('stats', []) for v in n['variantEffects']]
    compiled[key] = entry

edges, seen = [], set()
arcs = {(k, c['to']): (c['orbitX'], c['orbitY'])
        for k, n in nodes.items() for c in n.get('connections', []) if c.get('orbit')}
for key, n in nodes.items():
    if key not in compiled: continue
    for other in n.get('out', []) + n.get('in', []):
        pair = frozenset((key, other))
        if other not in compiled or pair in seen: continue
        if compiled[key].get('asc') != compiled[other].get('asc'): continue  # start → ascendancy link
        seen.add(pair)
        arc = arcs.get((key, other))
        if arc: edges.append([key, other, *arc])
        elif (other, key) in arcs: edges.append([other, key, *arcs[(other, key)]])
        else: edges.append([key, other])

overrides = {}
for cls in data['classes']:
    pairs = cls.get('overridePairs') or {}
    if pairs:
        overrides[cls['name']] = {k: {f: data['skillOverrides'][str(v)][f] for f in ('name', 'icon', 'stats')
                                      if f in data['skillOverrides'][str(v)]} for k, v in pairs.items()}

classes = [{'name': c['name'], 'ascendancies': {a['id']: a.get('name') for a in c['ascendancies']}}
           for c in data['classes']]

atlases = {}
for name in ['skills', 'skills-disabled', 'frame', 'background', 'group-background'] + \
        sorted(p.stem for p in (src / 'assets').glob('background-*.json')):
    frames = json.loads((src / 'assets' / f'{name}.json').read_text())['frames']
    atlases[name] = {k: [f['frame'][d] for d in 'xywh'] for k, f in frames.items()}
    shutil.copyfile(src / 'assets' / f'{name}.webp', out / f'{name}.webp')

tree = {'source': 'grindinggear/poe2-skilltree-export', 'nodes': compiled, 'edges': edges,
        'classes': classes, 'overrides': overrides, 'atlases': atlases}
(out / 'tree.json').write_text(json.dumps(tree, separators=(',', ':'), ensure_ascii=False))
print(len(compiled), 'nodes,', len(edges), 'edges,', len(atlases), 'atlases')

# Header artwork: each class illustration (Class0 frame) at half size.
from PIL import Image
for name, frames in atlases.items():
    if not name.startswith('background-'): continue
    key = next(k for k in frames if k.endswith(':Class0'))
    x, y, w, h = frames[key]
    with Image.open(out / f'{name}.webp') as sheet:
        sheet.crop((x, y, x + w, y + h)).resize((w // 2, h // 2), Image.LANCZOS) \
            .save(out / f"class-{name.removeprefix('background-')}.webp", quality=80)
