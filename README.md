# GTA Map Comparison

A 3D animation that puts the maps of six GTA games side by side at the same scale. It is built with [Three.js](https://threejs.org/) and runs in a web browser.

**This is a fan project. It is not affiliated with, endorsed by or connected to Rockstar Games or Take-Two Interactive.** GTA names and maps belong to their owners.

## What it shows

- A 22-second camera move with no cuts.
- Six maps rise out of the sea, one after another, all at the same scale. One grid square is 1 km.
- At the end, the fifth map lifts up and lands on the sixth, so you can see the size difference.

**The real map data is not in this repo.** The demo uses six made-up islands, so you can still run everything.

## How to run it

You need [Node.js](https://nodejs.org/) 22.2 or newer.

```
npm install
npm run demo
npm start
```

Then open http://localhost:8080. A computer with a real graphics card is best.

Keys: **Space** pauses, **R** restarts, **left and right arrows** move one frame.

## How it works

- `src/main.js` builds the land, buildings, trees, sea, text and clouds, then plays the animation.
- `src/camera.js` turns a few camera positions into one smooth path.
- `tools/make-demo-data.mjs` makes the demo islands.

Buildings and trees are drawn as instances, so thousands of them stay fast. The sea, the grid and the windows are drawn with small shaders.

## Using your own map data

Put these files in a `data` folder. Only use data you are allowed to use. Git ignores this folder, so it won't be uploaded by mistake.

The six map ids are `iii`, `vc`, `sa`, `iv`, `v` and `vi`. Number files are 32-bit floats, little-endian. Positions are in metres from the centre of the map: x goes east, z goes south.

| File | What is inside |
| --- | --- |
| `meta.json` | For each id: `label`, `area` (km²), `pos` (x and z in km), `w` and `h` (grid size), `cell` (metres per grid point), `n` (buildings), `nt` (trees) |
| `<id>.h` | Ground height in metres, `w` × `h` values, row by row from the north-west. Water is below 0 |
| `<id>.png` | Colour picture of the map, seen from above |
| `<id>.b` | Six values per building: x, z, width, depth, height, ground height |
| `<id>.t` | Four values per tree: x, z, ground height, size |
| `v_slab.json` | Outline of map `v`, as lists of [x, z] points in km |
| `sea.png` | Sea colour for the area x -9 to 41 km, z -23 to 9 km |

Run `npm run demo` once and look in `data` to see a working example.

## Why the real data is missing

The original video used the sources below to get coastlines, colours, heights and sizes. I left all of that data out.

| Source | Used for | Why it is not here |
| --- | --- | --- |
| [GTADB](https://map.gtadb.org) and its contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | GTA IV, V and VI maps and heights | GTADB says its GTA VI work may use information from leaks. The maps are also based on Rockstar's games |
| [Bloxodes](https://bloxodes.com/maps/gta-iii), which credits [GTA Wiki](https://gta.wiki) | GTA III, Vice City and San Andreas map pictures | The site says the map artwork is © Rockstar Games |
| KeWiS on GTAForums, listed by [Sportskeeda](https://www.sportskeeda.com/gta/gta-ranking-maps-order-size) | Land sizes of GTA III, Vice City and San Andreas | Only used to set the scale |

Thank you to everyone who made these.

## My part

I chose the topic for my YouTube channel and directed the project. I set the style (bright, clean, one smooth camera move), reviewed the test pictures and decided what went ahead.

I built it with **Claude Code**. It wrote the code, found the sources and prepared the map data.

## Libraries

- [Three.js](https://github.com/mrdoob/three.js) (MIT)
- [opentype.js](https://github.com/opentypejs/opentype.js) (MIT)
- [Poppins](https://github.com/itfoundry/Poppins) font, through Fontsource (SIL Open Font License 1.1)
- [http-server](https://github.com/http-party/http-server) (MIT)

## Licence

The code is under the [MIT licence](LICENSE). It does not cover GTA names, maps or any map data.
