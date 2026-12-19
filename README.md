# The Dagger Shadow

A Path of Exile 2 levelling companion for ZiggyD’s Dagger Assassin Shadow build. The app is static and serves from `index.html`. It needs no build step, API key or backend.

## Using it

The **Now** tab is the in-game view. It shows your next passive points, what changed in your gems at this level, the next campaign tasks and the gear slot to check. Set your character level at the top. The other tabs hold the full detail. The **Gems** tab marks skills and supports that are new in your level bracket and previews the next change.

## Run and install

Serve this directory over HTTP for local development (`python3 -m http.server 8765`) or HTTPS for public hosting. On GitHub Pages, publish the root of the default branch. The manifest, service worker and assets use relative URLs so project subpaths work.

On iPhone and iPad, open the HTTPS site in Safari and use **Share → Add to Home Screen**. The service worker caches the app and tree after the first successful online load. Progress is stored in the browser’s local storage. The app reads progress written by the original companion under the same origin and storage key.

## Data

- `build.json` is the supplied ZiggyD Maxroll export. It sets the point order, level brackets, skill and support choices, and equipment recommendations.
- `assets/tree.json` was compiled from [Grinding Gear Games’ official 1.0.0 preview export](https://github.com/grindinggear/poe2-skilltree-export/tree/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18). That is the available official 1.0 dataset. All 110 export IDs resolve uniquely. The app applies official Shadow overrides to displayed passives and uses the export’s coordinates, adjacency and orbit centres.
- The campaign checklist draws on [Waypost](https://waypost.gg/poe-2/campaign) and [PoE2 Forge](https://www.poe2forge.com/guides/path-of-exile-2-permanent-bonuses/). The combat section summarises [ZiggyD’s guide](https://maxroll.gg/poe2/build-guides/the-dagger-shadow-leveling-guide).

Path of Exile, its artwork and the passive tree assets belong to Grinding Gear Games. This is an unofficial companion.

Gem and equipment artwork comes from the game icon images indexed by [PoE2DB](https://poe2db.tw/). The equipment cards show the base item art when the export describes a specific crafted example of that base.
