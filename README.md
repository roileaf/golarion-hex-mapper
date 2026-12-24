# Golarion Hex Mapper

Turn any part of Golarion into a hex map scene in Foundry VTT v14. Place a frame on the world map, pick a hex size, and get a scene with coasts, rivers, terrain, pins, labels and a legend. Works with any game system.

![A hex map of the Isle of Kortos, with pins, labels, a legend and a compass rose](docs/isle-of-kortos.jpg)

> **Not released yet.** The module is being restructured and tested. Until the first release it only runs [from source](#development).

## Features

- **The whole world, to scale**: hexes from 0.1 to 500 miles, with the scene's grid distance already set.
- **Pins with journal pages**: each place gets the wiki's description and a link to its article. Spoiler pages are marked.
- **Editable labels**: every name is a drawing you can move, change, hide or delete.
- **Map styles**: built-in color schemes or your own colors, with adjustable terrain symbols, shores and paper grain.
- **Terrain regions** (optional): one scene region per terrain, with a movement cost you choose.
- **Player visibility**: pins stay hidden and labels are shown by default; change either before you create the map.
- **Timeline**: borders and places from before 4609 AR to today.

| | |
|---|---|
| ![Stolen Lands in the Parchment style](docs/stolen-lands.jpg) | ![The Shackles in the Blue style](docs/shackles.jpg) |

## Map data

The map comes from the [PathfinderWiki map](https://map.pathfinderwiki.com) and is not part of the module. A GM downloads it once per Foundry server: 14 files, about 680 MB.

The **Map Data** window opens the first time a GM starts a world with the module, and is also in the module's settings. It links to every file. Drop them all on the window, in any order. If an upload breaks off, add the same file again and it continues.

## Making a hex map

1. In the **Scenes** sidebar, click **Golarion Map**.
2. Search for a place and click **Frame**, or click the hexagon button and place the frame yourself.
3. Set the width, height and hex size. Drag the frame or use the arrow keys (Shift: five hexes, Ctrl: half a hex).
4. Click **Create Hex Map**, choose pins, labels and extras in the preview window, and confirm.

![The map window with the frame around the Isle of Kortos](docs/map-window.jpg)

## Good to know

- **Hex size is flat side to flat side.** For the 12-mile corner-to-corner hexes in *GM Core*, use 10.4.
- **Reveal a pin**: open the "… - places" journal and set that page's ownership to Observer.
- **Hide all labels**: Tile Controls, then **Show or hide map labels**.
- **Upload refused or too slow**: lower **Pixels per hex** or the image quality.
- **Terrain regions** only slow movement on the ground. Roads give no bonus and water blocks nobody.

## Development

Needs Node.js. Clone into `Data/modules/golarion-hex-mapper`, then:

```
npm install
npm run build
```

`npm run build` puts MapLibre and PMTiles into `lib/`. `npm test` and `npm run lint` check the code. All texts are in `lang/en.json`; to translate the module, copy that file and add the copy under `languages` in `module.json`. Report bugs on the [issue tracker](https://github.com/roileaf/golarion-hex-mapper/issues).

## Credits

Originally made by [ditzer252](https://github.com/ditzer252) as [Golarion Hex Map](https://github.com/ditzer252/golarion-hexmap). Maintained by [RoiLeaf](https://github.com/roileaf).

**PathfinderWiki.** Place names, descriptions and articles are the work of the volunteers of [PathfinderWiki](https://pathfinderwiki.com), shared under Paizo's Community Use Policy ([copyrights](https://pathfinderwiki.com/wiki/PathfinderWiki:Copyrights), [disclaimer](https://pathfinderwiki.com/wiki/PathfinderWiki:General_disclaimer)).

**PathfinderWiki map project.** The map data, place icons and star background come from the [interactive map of Golarion](https://map.pathfinderwiki.com) ([source](https://github.com/pf-wikis/mapping)), licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It builds on map data by [John Mechalas](https://www.dungeonetics.com/golarion-geography/index.html) and Oznogon, and on [many contributors](https://github.com/pf-wikis/mapping#acknowledgments). This module recolors the icons and restyles the map.

**Paizo.** Golarion Hex Mapper uses trademarks and/or copyrights owned by Paizo Inc., used under Paizo's Community Use Policy ([paizo.com/licenses/communityuse](https://paizo.com/licenses/communityuse)). We are expressly prohibited from charging you to use or access this content. Golarion Hex Mapper is not published, endorsed, or specifically approved by Paizo. For more information about Paizo Inc. and Paizo products, visit [paizo.com](https://paizo.com).

**AI use.** The code was written with AI assistance. No AI image generator was used: terrain symbols, legend and compass rose are drawn by the module's code.

## License

Code: [MIT](LICENSE). Map data, place icons, star background and the map pictures on this page: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) and [PMTiles](https://github.com/protomaps/PMTiles) are BSD licensed; [Noto Sans](https://github.com/notofonts/latin-greek-cyrillic) is under the SIL Open Font License.
