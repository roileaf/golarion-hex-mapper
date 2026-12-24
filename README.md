# Golarion Hex Mapper

## Preamble

I've finally "made" the Foundry VTT module that I've always wanted, and I'm very happy to share it with you. The Pathfinder community benefits tremendously from Paizo's generous Community Use Policy and OGL/ORC licenses, which have fostered a virtuous cycle of wonderful projects that enrich our games. The Golarion Hex Mapper module builds upon the hard work of so many community volunteers who share their work freely because of their passion for the products that Paizo has created. See all of the acknowledgments [here](#acknowledgments). Now it's my turn to give back a little.

Of course, Claude did all of the coding, something that I'm still a novice at, even though I've been tinkering with Foundry and JavaScript for the last five years or more. I hope you enjoy this module and that it might help you and your friends have even more fantastic roleplaying adventures.

## About the module

Golarion Hex Mapper is a free module for [Foundry Virtual Tabletop](https://foundryvtt.com). It turns any part of Golarion, the world of Pathfinder, into a hex map for travel and exploration. Place a frame on a map of the whole world, choose how large the hexes are, and the module draws the hex map: coasts, rivers, forests and mountains, with pins and notes for the places, names, a legend and a compass rose.

The maps are drawn from the [interactive map of Golarion](https://map.pathfinderwiki.com) that the volunteers of PathfinderWiki make.

![A hex map of the Isle of Kortos, with pins, names, a legend and a compass rose](docs/isle-of-kortos.jpg)

- [What it does](#what-it-does)
- [What you need](#what-you-need)
- [Installing the module](#installing-the-module)
- [Downloading the map](#downloading-the-map)
- [Making a hex map](#making-a-hex-map)
- [Examples](#examples)
- [Questions](#questions)
- [Use of AI](#use-of-ai)
- [License](#license)
- [Acknowledgments](#acknowledgments)

## What it does

- **All of Golarion, true to scale.** From the Inner Sea to the poles. The hexes are set up in Foundry with the right distance, so measuring works right away.
- **Terrain that slows travel.** If you want, each terrain becomes a scene region with a movement cost, so that crossing a forest or a mountain range takes longer than open land.
- **Hexes of any size.** From a tenth of a mile, for the land around a village, to hundreds of miles, for a whole continent.
- **Pins with notes.** Every place you choose gets a pin with a journal page: the wiki's description and a link to its article. The notes hold text only, no pictures. Pages with story spoilers are marked SPOILER at the top.
- **Names you can change.** Every name on the map is an item of its own. Move it, edit it, hide it or delete it.
- **Your own look.** Six color schemes, or your own colors. You choose how mountains, forests, coasts and rivers are drawn, and see it in a preview before the map is made.
- **You decide what players see.** Pins and names can be visible from the start, or stay secret until you share them.
- **History.** A timeline shows borders and places as they were, from before 4609 AR to today.

It works with any game system.

## What you need

- Foundry Virtual Tabletop version 14.
- A Gamemaster login for your world.
- About 700 MB of free space on the computer where Foundry runs. While you download the map, you need the same on your own computer.

## Installing the module

1. On Foundry's setup screen, where you choose your world, open the **Add-on Modules** tab and click **Install Module**.
2. Paste this address into **Manifest URL** at the bottom, and click **Install**:

   ```
   https://github.com/roileaf/golarion-hex-mapper/releases/latest/download/module.json
   ```

3. Start your world and log in as Gamemaster.
4. In the sidebar, open the **Settings** tab (the gears) and click **Module Management**.
5. Check **Golarion Hex Mapper** and click **Save Module Settings**. If Foundry asks to reload, confirm it.

## Downloading the map

The map itself does not come with the module. You download it once from PathfinderWiki's map and add it in Foundry. It consists of 14 files, about 680 MB in total. You only do this once per Foundry server, not for every world.

### 1. Open the Map Data window

The window **Golarion Hex Mapper: Map Data** opens by itself the first time a Gamemaster starts a world with the module.

To open it yourself: open the **Settings** tab in the sidebar (the gears), click **Game Settings**, choose **Golarion Hex Mapper** in the list, and click the button **Map Data**.

### 2. Download the three map pieces

Under **1. Download the map**, click each of the three links. Your browser saves them in its Downloads folder:

| Link | File | Size |
| --- | --- | --- |
| Map piece 0 | `golarion-0.pmtiles` | 265 MB |
| Map piece 1 | `golarion-1.pmtiles` | 265 MB |
| Map piece 2 | `golarion-2.pmtiles` | 148 MB |

Wait until your browser says that all three downloads are complete.

### 3. Download the names and descriptions

Under **2. Download the names and descriptions**, there are eleven small files: **Search list** and **Places 0** to **Places 9**. These links open in a new tab and show plain text. For each of them:

1. Click the link.
2. In the new tab, press **Ctrl+S** (**Cmd+S** on a Mac).
3. Save the file under the suggested name: `search.json` for the search list, `0.json` to `9.json` for the places.
4. Close the tab.

### 4. Add the files to Foundry

1. Open your Downloads folder next to the Foundry window.
2. Drag all 14 files onto the box under **3. Add the files**. You can also click the box and choose them. The order does not matter, and you can add several at once.
3. Wait while the files are checked and saved. A bar shows the progress, and each finished file gets a check mark.
4. Wait for the message **Everything is there**, then click **Open the map**.

That's it. You can now delete the 14 files from your Downloads folder.

### If something goes wrong

- **You don't have all the files yet.** Click **Not now** and come back later. What you added is kept. With the three map pieces, the map already works, but without the small files there is no search, and places have no descriptions.
- **The connection was lost.** Add the same file again. It continues where it stopped.
- **"… is not one of these files, or its download is not complete."** Download that file again, and wait until it is finished. The name of the file does not matter, so `golarion-0 (1).pmtiles` is fine.
- **A new version of the wiki's map.** When an update of the module uses a newer map, the window opens again by itself. Until you add the new files, your current map keeps working.

Updating the module does not remove the map.

## Making a hex map

1. Open the **Scenes** tab in the sidebar and click **Golarion Map**.
2. Find your area. Type a name in the search box and click **Frame** next to the right result, or click the hexagon button (**Create hex map**), click **Place frame**, and click the map.
3. Set how many hexes wide and high the map is, and the **Hex size** in miles.
4. Move the red frame where you want it: drag it, or use the arrow keys (with Shift, five hexes at a time; with Ctrl, half a hex).
5. Type a name for the hex map and click **Create Hex Map**.
6. The window **Add to the map** opens with a preview. Choose what your hex map gets (see below).
7. Click **Create Hex Map** in that window. The finished hex map is in the **Scenes** tab.

![The map window with the red frame around the Isle of Kortos](docs/map-window.jpg)

**Before you start:** the layers button in the map window changes the color scheme, the colors of pins and labels, and which borders, roads and buildings are shown. The slider at the top left changes the year.

### The "Add to the map" window

![The window "Add to the map", with the choices on the left and the preview on the right](docs/add-to-the-map.jpg)

- **Places and labels:** which places get a pin, and which names become labels. Check whole groups, or open **Choose single places and labels**.
- **Pins and labels:** the size of the icons and labels, and the font.
- **In the map:** terrain symbols, paper grain, and the button **Adjust Terrain Style** for the size of mountains and trees, soft or hard edges between terrains, and shore lines.
- **Map extras:** legend, compass rose and scale. You can move or delete them afterwards.
- **Movement:** check **Terrain regions with movement costs** to make a scene region for each terrain, and choose how much each one slows travel (see [the question below](#questions)). It is off at first.
- **Let players see right away:** what is not checked is only visible to you until you share it.
- **Embed in the map:** draws pins, labels or extras into the picture itself. Everyone can then see them, and they cannot be clicked or moved.
- **Pixels per hex** and **Image quality**, below the preview: more is sharper, but makes a larger file.

## Examples

All examples start in the map window (**Scenes** tab, **Golarion Map**). The module remembers your choices from the last hex map. If you try several examples in a row, set those back first.

### 1. Your first hex map: the Isle of Kortos

The island around Absalom, with every choice left as it is. The colors are those of the wiki's own map.

1. In the map window, type `Isle of Kortos` in the search box and click **Frame** next to it.
2. Set the frame to **17** × **14** hexes. Leave the **Hex size** at **12** miles.
3. Drag the red frame up by about one hex, so that the small island in the north is inside too.
4. Type `Isle of Kortos` as the name and click **Create Hex Map**.
5. In **Add to the map**, change nothing and click **Create Hex Map**.

The result is the picture at the top of this page. The capital and the towns have pins and labels, and rivers, forests and mountains have labels. Players see the labels, but not the pins, until you share them.

### 2. A wilderness to explore: the Stolen Lands

For hexploration, where the players find things out for themselves. You see every ruin and tower. They start with a map that has no places or names on it.

1. Click the layers button (**Map color style and layers**) and choose **Parchment** under **Map Color Style**.
2. Search for `Tuskwater` and click **Frame**.
3. Set the frame to **20** × **14** hexes and the **Hex size** to **10.4** miles.
4. Name it `Stolen Lands` and click **Create Hex Map**.
5. Under **Places and labels**, check **Pin** for **Other places and sites**.
6. Under **Let players see right away**, uncheck **The labels**. **The pins** is off already.
7. Click **Create Hex Map**.

![A hex map of the Stolen Lands with pins for all sites](docs/stolen-lands.jpg)

When the players find a place, show them its pin: see [Questions](#questions).

> **Why 10.4 miles?** The hexes in *GM Core* are 12 miles from corner to corner. This module measures from flat side to flat side, which is 10.4 miles for the same hex.

### 3. Around one town: Sandpoint

One-mile hexes, for day trips around a home base.

1. Click the layers button and choose **Vivid** under **Map Color Style**.
2. Search for `Sandpoint` and click **Frame** next to **Sandpoint Hinterlands**.
3. Set the frame to **16** × **12** hexes and the **Hex size** to **1** mile.
4. Name it `Around Sandpoint` and click **Create Hex Map**.
5. Under **Places and labels**, check **Pin** and **Label** for **Other places and sites**.
6. Click **Create Hex Map**.

![A hex map of the land around Sandpoint with one-mile hexes](docs/sandpoint.jpg)

Labels that would cover another are turned off. You can turn them back on under **Pins and labels**, or check **Adjust label positions to avoid overlap**. You can also move labels by hand once the map is made: see [Questions](#questions).

### 4. A map to hand out: the Shackles

One picture with everything in it, to show, send or print.

1. Click the layers button and choose **Blue** under **Map Color Style**.
2. Search for `The Shackles` and click **Frame** next to the first result.
3. Set the frame to **18** × **13** hexes and the **Hex size** to **24** miles.
4. Name it `The Shackles` and click **Create Hex Map**.
5. Under **In the map**, set **Paper grain** to **Light**.
6. Under **Embed in the map**, check all three boxes.
7. Click **Create Hex Map**.

![A map of the Shackles with names, a legend and a compass rose in the picture](docs/shackles.jpg)

The picture is in your world's own folder: see [Questions](#questions). The hex lines are not in it, as Foundry draws them itself.

What is embedded cannot be moved afterwards, so look at the preview first. Labels that would cover another are turned off. You can turn them back on under **Pins and labels**, or check **Adjust label positions to avoid overlap**. You can uncheck single labels under **Choose single places and labels**.

## Questions

**How do the terrain regions work?**
Check **Terrain regions with movement costs** in the window **Add to the map**. When a token then moves over the ground through difficult terrain, each mile costs two or three times as much movement. You can change these costs before you make the map:

| Terrain | Cost |
| --- | --- |
| Land, water | x1 |
| Forest, hills, desert, ice | x2 |
| Mountains, swamp | x3 |

Each hex counts as the terrain that covers most of it. It is water if more than half of it is water, but a hex with a city, town or village never counts as water. Flying, swimming and burrowing are not slowed. Roads do not make travel faster, and water does not stop anyone.

**How do I change the terrain regions later?**
On the left side of the screen, click **Region Controls**. There you can change a region's hexes and its movement cost, or delete it. Hex maps you made before do not get regions; make the map again to add them.

**How do I show a pin to the players later?**
Open the journal with the name of your hex map and "- places". In its list of pages, right-click the place and choose **Configure Ownership**. Set **All Players** to **Observer**, and save. To share all pins at once, do the same with the whole journal in the **Journal** tab.

**How do I move, change or delete a label?**
On the left side of the screen, click **Drawing Tools**. Drag the label to move it. Double-click it to change its text or color on the **Text** tab. To delete it, click it and press Delete.

**How do I move the legend or the compass rose?**
On the left side of the screen, click **Tile Controls**, then drag it where you want it. In the first example, the legend can go to the lower right, so that it does not cover the northern island.

**How do I hide or show all labels at once?**
On the left side of the screen, click **Tile Controls**, then **Show or hide map labels** (the letter A).

**Can the hexes stand on their flat side?**
Yes. In the module's settings (**Settings** tab, **Game Settings**, **Golarion Hex Mapper**), change **Hex direction**. It applies to the hex maps you make from then on.

**Where are the pictures saved?**
In your world's own folder: `worlds/<your world>/assets/golarion-hex-maps` in Foundry's data folder. Foundry's backups of the world include them. If you delete the world, its hex map pictures are deleted too. In the module's settings you can choose another folder.

**The image is too big, or making a map is slow.**
Choose fewer **Pixels per hex**, or a frame with fewer hexes. An image can have at most 16,383 pixels on each side. In the module's settings, setting **Edge smoothing** to **Medium** or **Off** makes the drawing faster. If even a small map takes very long, check your browser's settings: hardware acceleration should be on, so that the browser uses your graphics card.

**My server refuses the finished image.**
Some web servers limit the size of uploads. Choose fewer pixels per hex or a lower image quality, or raise the limit of the web server. The image is saved in your Downloads folder, so it is not lost.

## Use of AI

AI was used in the development of this module. Its code and this page were written with the help of Claude, an AI assistant made by Anthropic.

**There is no AI-generated art in this module or in the maps it makes.** No AI image generator was used:

- The terrain symbols (trees, mountains, hills, reeds and dunes), the legend and the compass rose are drawn by procedural generation. The module's code draws them line by line on your computer, with sizes and shapes varied by calculated random numbers. That drawing code was written with the help of AI, like the rest of the code.
- Coasts, rivers, roads and borders are drawn from PathfinderWiki's map data.
- The place icons are the wiki's own. This module only changes their colors.
- The names and descriptions of places are the work of the wiki's volunteers.

The module does not contact any AI service while you use it.

## License

The code of this module is under the [MIT License](LICENSE). That does not cover the work of others: the map data, the place icons, the star background and the pictures of maps on this page are under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and Paizo's Community Use Policy applies to everything that comes from Golarion. The libraries and the font have their own licenses, listed below.

## Acknowledgments

**Paizo.** Golarion Hex Mapper uses trademarks and/or copyrights owned by Paizo Inc., used under Paizo's Community Use Policy ([paizo.com/licenses/communityuse](https://paizo.com/licenses/communityuse)). We are expressly prohibited from charging you to use or access this content. Golarion Hex Mapper is not published, endorsed, or specifically approved by Paizo. For more information about Paizo Inc. and Paizo products, visit [paizo.com](https://paizo.com).

**PathfinderWiki.** The names, descriptions and articles are the work of the volunteers of [PathfinderWiki](https://pathfinderwiki.com), who share them under Paizo's Community Use Policy. See the wiki's [copyright policy](https://pathfinderwiki.com/wiki/PathfinderWiki:Copyrights) and [disclaimer](https://pathfinderwiki.com/wiki/PathfinderWiki:General_disclaimer).

**PathfinderWiki map project.** The map data and icons come from the [interactive map of Golarion](https://map.pathfinderwiki.com) ([about the project](https://pathfinderwiki.com/wiki/Map), [source](https://github.com/pf-wikis/mapping)), licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It builds on map data by [John Mechalas](https://www.dungeonetics.com/golarion-geography/index.html) and Oznogon, and on the work of many contributors ([their acknowledgments](https://github.com/pf-wikis/mapping#acknowledgments)). Golarion Hex Mapper changes how the map looks and turns parts of it into hex maps. The pictures on this page are made from this data and are shared under the same license.

**The PF2e team.** Thank you to the [PF2e For Foundry VTT volunteer development team](https://github.com/foundryvtt/pf2e). They maintain the [Pathfinder Second Edition system](https://foundryvtt.com/packages/pf2e) for Foundry, and in the process they have built the foundation upon which the PF2e community on Foundry continues to grow.

**Software and font.** [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt) and [PMTiles](https://github.com/protomaps/PMTiles/blob/main/LICENSE) (BSD licenses), [Noto Sans](https://github.com/notofonts/latin-greek-cyrillic/blob/main/OFL.txt) (SIL Open Font License).

**Contact.** Originally made by [ditzer252](https://github.com/ditzer252) as [Golarion Hex Map](https://github.com/ditzer252/golarion-hexmap), now maintained by [RoiLeaf](https://github.com/roileaf/golarion-hex-mapper).
