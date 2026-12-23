"""Build assets/gems.json (real name and in-game description by gem id) from
Path of Building's data, which is generated from the game files.

    python3 tools/build-gems.py Gems.lua act_dex.lua act_int.lua ... sup_str.lua other.lua

Each entry is [name, description, tags]. Ids are the last part of the game id,
e.g. SkillGemViperStrike, which is what .build files use.
"""
import json, os, re, sys

unquote = lambda s: re.sub(r'\\(.)', lambda m: ' ' if m[1] == 'n' else m[1], s)
effects = {}
for path in sys.argv[2:]:
    for block in re.split(r'\nskills\["', open(path, encoding='utf-8').read())[1:]:
        text = re.search(r'\n\tdescription = "((?:[^"\\]|\\.)*)"', block)
        if text:
            clean = re.sub(r'\[([^\]|]+)(?:\|([^\]]+))?\]', lambda m: m[2] or m[1], unquote(text[1]))
            effects[block.split('"', 1)[0]] = re.sub(r'\s+', ' ', clean).strip()
gems = {}
for block in re.split(r'\n\t\["', open(sys.argv[1], encoding='utf-8').read())[1:]:
    field = lambda name: (re.search(r'\n\t\t%s = "((?:[^"\\]|\\.)*)"' % name, block) or [0, ''])[1]
    key = field('gameId').split('/')[-1]
    text = effects.get(field('grantedEffectId'))
    if key and text and key not in gems:
        gems[key] = [unquote(field('name')), text, field('tagString')]
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'gems.json')
json.dump(gems, open(out, 'w'), separators=(',', ':'), sort_keys=True, ensure_ascii=False)
print(len(gems), 'gems')
