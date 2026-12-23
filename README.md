# PoE II Companion

A personal Path of Exile 2 levelling companion that follows one build at a time. It ships with ZiggyD’s Dagger Assassin Shadow, and any build exported from Maxroll can replace it. The app is static and serves from `index.html`. It needs no build step, API key or backend.

## Using it

The **Now** tab is the in-game view. It shows your next passive points, what changed in your gems at this level, the next campaign tasks and the gear slot to check. Set your character level at the top. The other tabs hold the full detail. The **Gems** tab marks skills and supports that are new in your level bracket and previews the next change.

### Checking your gear

**Gear → My gear** judges what you’re wearing at your level: keep it, replace it when you can, or replace it soon. Type the numbers from the item’s tooltip, or on PC paste the text the game copies with Ctrl+C. **Compare a new find** weighs a drop against the item you’re wearing. Opened as a Claude artifact, the app can also read items from photos: Claude transcribes the tooltip and the checker scores it. That button is hidden on a self-hosted copy. The weakest slots are listed under **Upgrade first** and on the Now tab.

Weapons are scored on damage per second, critical hits and skill levels against the guide’s weapon. Other items are scored on life, resistances, damage and the stats the guide lists. The weights are estimates in `item-check.js`. Armour, evasion and energy shield totals are not scored. Uniques are scored on their numbers, with their special effects listed as not counted.

## Switching builds

1. On a Maxroll build guide, choose **Export Build Planner (GGG)**. It downloads a `.build` file, the game’s Build Planner format. Mobalytics exports one `.build` file per guide stage; poe.ninja character pages export the same format.
2. In the app, open **Build → Choose build files** and pick the file, or every stage file at once. Stage files are joined into one route using the level range in each file’s name (such as “Level 14-51”): each stage’s gems and gear apply to its levels, and passives a later stage drops are flagged for refund.

The app reads the passive order, level-bracketed gems and gear targets from the file and lays them out in its own tabs. It draws the right class tree and Ascendancy. Each build keeps its own progress on the device, so re-importing a build picks up where you left off. **Go back to ZiggyD’s Dagger Shadow** restores the included build.

Hand-written extras such as combat rotations and gear-stage advice live in `extras.js`. They are keyed by the build’s planner link and appear only for that build. Imported builds show the guide author’s description instead.

## Run and install

Serve this directory over HTTP for local development (`python3 -m http.server 8765`) or HTTPS for public hosting. On GitHub Pages, publish the root of the default branch. The manifest, service worker and assets use relative URLs so project subpaths work.

On iPhone and iPad, open the HTTPS site in Safari and use **Share → Add to Home Screen**. The service worker caches the app after the first successful online load. Class artwork is cached the first time a class is used. Progress is stored in the browser’s local storage.

## Data

- `build.json` is ZiggyD’s Maxroll Build Planner export, the build included with the app.
- `assets/tree.json` and the tree artwork are compiled from [Grinding Gear Games’ official tree export](https://github.com/grindinggear/poe2-skilltree-export) by `tools/build-tree.py`. It keeps every class and Ascendancy and each class’s node overrides. To update after a game patch, clone the export and run `python3 tools/build-tree.py path/to/poe2-skilltree-export` (needs Pillow).
- `assets/bases.json` holds weapon damage and flask levels, compiled from [Path of Building’s](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) item data by `tools/build-bases.py`.
- The campaign checklist draws on [Waypost](https://waypost.gg/poe-2/campaign) and [PoE2 Forge](https://www.poe2forge.com/guides/path-of-exile-2-permanent-bonuses/). The Dagger Shadow combat notes summarise [ZiggyD’s guide](https://maxroll.gg/poe2/build-guides/the-dagger-shadow-leveling-guide).

Path of Exile, its artwork and the passive tree assets belong to Grinding Gear Games. This is an unofficial companion.

Gem and equipment artwork for the included build comes from the game icon images indexed by [PoE2DB](https://poe2db.tw/). For imported builds, `assets/icons/` (96 small packs) and `assets/icons.json` hold icons for every equippable base, unique and gem, built by `tools/build-icons.py` from the [poe2-icons](https://github.com/FURYER/poe2-icons) mirror: clone it and run `python3 tools/build-icons.py path/to/poe2-icons 2`, raising the last number each time so browsers fetch the new packs (needs Pillow). When an item has no icon, its slot shows a faded generic picture with the item name. Gems without artwork show a lettered placeholder.

## Asking Claude

Opened as a Claude artifact, the app can also ask Claude to explain an item, compare two items, write a play guide for the current level and answer questions. `advisor.js` holds the prompts and turns answers into safe HTML; the character's level, build, gems and saved gear are sent along with each request. Answers are saved with the build's progress and labelled as opinion, separate from the calculated verdicts. These controls are hidden on a self-hosted copy.

Gem names and descriptions in `assets/gems.json` are built by `tools/build-gems.py` from Path of Building's data. The fonts in `assets/fonts` are Grenze and Alegreya Sans, both under the SIL Open Font License.
