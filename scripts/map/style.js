// The style of the map in the window.

import { MODULE_ID } from "../constants.js";
import { groundColours, withGroundFilter } from "../look/ground.js";
import { ART } from "../look/palette.js";
import { stylePaints } from "./mark-colours.js";
import { mapState } from "./state.js";
import { CAPITAL_SIZE } from "../marks/categories.js";
import { labelPaint, placeIconImage } from "../marks/colours.js";
import { polarIce } from "../render/polar.js";
import { localize, localizeHtml } from "../text.js";

const mapCredits = () => [
  ["https://map.pathfinderwiki.com", "GHM.Map.CreditWiki"], ["https://paizo.com/licenses/communityuse", "GHM.Map.CreditPaizo"],
  ["https://github.com/pf-wikis/mapping#acknowledgments", "GHM.Map.CreditOthers"]
].map(([address, key]) => `<a href="${address}" target="_blank">${localizeHtml(key)}</a>`).join(", ");

// How the map window shows the world: "wiki" is a globe when zoomed far out and flat close up, "flat" is never a globe
// Near a pole the globe stays, however close the view is: a flat map stretches the poles without end

// How each kind of border is drawn. "type" is its number in the map file, "seen" gives its strength at some zoom levels,
// "width" its width likewise, and "dash" the length of its strokes and gaps, in line widths.
export const BORDERS = {
  region: { type: 1, seen: [3.2, 1, 4.2, 0], width: [2, 1.6, 4, 2] },
  subregion: { type: 2, width: [1, 0.6, 3.5, 2], dash: [4, 2] },
  province: { type: 4, seen: [4.3, 0, 5.5, 1], dash: [6, 5] },
  district: { type: 5, seen: [8.4, 0, 9.4, 1], dash: [2, 3] },
  nation: { type: 3, width: [2.5, 0.6, 5, 2] }
};

const byZoom = (stops) => ["interpolate", ["linear"], ["zoom"], ...stops];

// How the names of whole lands are drawn: the zoom levels at which they show, their size and the edge around them in the wiki scheme
const LAND_NAMES = {
  region: { from: 0.5, to: 3.2, size: 20 },
  subregion: { from: 2.8, to: 5.2, size: [3.6, 11, 5, 25] },
  nation: { from: 2.8, to: 6.2, size: [3.6, 11, 5, 25] },
  province: { from: 4.2, size: [4.6, 7, 6.6, 20] }
};

export const PLACE_NAME_ZOOM = 4.8;   // how much closer than its icon a place gets its name

// Makes the style of the map in the window from what the map file contains, and keeps it as the base style that scenes are drawn from
export function buildBaseStyle({ header, meta, url, assets, spriteUrl, fontsBase, layersEl }) {
  const layerIds = (meta?.vector_layers ?? []).map((layer) => layer.id);
  const encoding = header.tileType === 6 ? "mlt" : "mvt";   // the two formats of map tiles
  if (!layerIds.length) {
    layersEl.textContent = localize("GHM.Errors.EmptyMapFile");
  }

  // Styling based on what the file actually contains: land and water shapes
  // carry their own colours, borders are lines, and places are dots whose
  // size depends on importance. Text labels are not drawn yet.
  const styleLayers = [
    { id: "ghm-background", type: "background", paint: { "background-color": ART.tints.deep } }
  ];
  const has = (id) => layerIds.includes(id);
  const src = (id) => ({ source: "golarion", "source-layer": id });

  if (has("geometry")) {
    styleLayers.push({
      ...src("geometry"), id: "geometry--fill", type: "fill",
      paint: { "fill-color": groundColours(), "fill-antialias": false }
    });
    styleLayers.push(withGroundFilter(styleLayers.pop()));
    // The shores are drawn in the finished scene image (drawShores). They cannot be lines here: the map
    // file's water shapes are cut along tile edges and partly hidden, so lines around them show as stray marks.
  }

  if (has("geometry")) {
    styleLayers.push({ id: "geometry--ice", source: "ghm-ice", type: "fill",
      paint: { "fill-color": groundColours(), "fill-antialias": false } });
  }

  // Newer files tag each border line with a type (1-5) and the range of
  // eras it belongs to. Older files have separate border layers instead.
  const timeIndex = Number(game.settings.get(MODULE_ID, "timeIndex")) || 0;
  const eraNow = ["number", ["global-state", "timeIndex"]];   // changed by the timeline on the map
  // Shown if the era lies between its first and last one; without those it is always shown
  const inEra = ["all", ["<=", ["coalesce", ["get", "timeIndexStart"], -999], eraNow], ["<", eraNow, ["coalesce", ["get", "timeIndexEnd"], 999]]];
  if (has("borders")) {
    for (const [name, { type, seen, width, dash }] of Object.entries(BORDERS)) {
      const paint = { "line-color": ART.tints[name] };
      if (width) paint["line-width"] = byZoom(width);
      if (seen) paint["line-opacity"] = byZoom(seen);
      if (dash) paint["line-dasharray"] = dash;
      const layer = { ...src("borders"), id: `borders--${name}s`, type: "line", filter: ["all", ["==", ["get", "borderType"], type], inEra], layout: { "line-cap": dash ? "butt" : "round" }, paint };
      if (seen?.at(-1) === 0) layer.maxzoom = seen.at(-2);
      else if (seen) layer.minzoom = seen[0];
      styleLayers.push(layer);
    }
  }
  const borderStyles = [
    ["subregion-borders", "#9a8f78", 0.6, [2, 2]],
    ["region-borders", "#8a7f68", 0.8, [3, 2]],
    ["province-borders", "#8a6f5a", 0.8, [4, 2]],
    ["nation-borders", "#5b2a2a", 1.6, null]
  ];
  for (const [id, colour, width, dash] of borderStyles) {
    if (!has(id)) continue;
    const paint = { "line-color": colour, "line-width": width };
    if (dash) paint["line-dasharray"] = dash;
    styleLayers.push({ ...src(id), id: `${id}--line`, type: "line", paint });
  }

  if (has("locations") && !assets.sprites) {
    // One layer per importance level, so less important places only
    // appear when the map is zoomed in far enough.
    for (let level = 0; level <= 12; level++) {
      styleLayers.push({
        ...src("locations"), id: `locations--level${level}`, type: "circle",
        minzoom: level,
        filter: ["==", ["coalesce", ["get", "pregroupMinzoom"], ["get", "filterMinzoom"], 0], level],
        paint: {
          "circle-radius": ["match", ["get", "icon"],
            ["city-major-capital", "city-large-capital"], 6,
            ["city-major", "city-large", "city-medium-capital"], 5,
            "city-medium", 4,
            3],
          "circle-color": ["match", ["get", "icon"],
            ["city-major-capital", "city-large-capital", "city-medium-capital", "city-small-capital"],
            "#a4161a",
            "#3b2f1e"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1
        }
      });
    }
  }

  const font = ["NotoSans-Medium"];

  // Place icons, the same in every style
  if (has("locations") && assets.sprites) {
    // An icon is small when its place first shows, and has its full size two zoom levels later
    const capital = ["case", ["in", "capital", ["to-string", ["get", "icon"]]], CAPITAL_SIZE, 1];
    const shownFrom = ["coalesce", ["get", "pregroupMinzoom"], 0];
    const sizes = [];
    for (let zoom = 2; zoom <= 14; zoom++) sizes.push(zoom, ["*", capital, ["max", 0.15, ["min", 1, ["+", 0.3, ["*", 0.35, ["-", zoom, shownFrom]]]]]]);
    styleLayers.push({
      ...src("locations"), id: "locations--icons", type: "symbol", minzoom: 2,
      layout: {
        "icon-image": placeIconImage(), "icon-pitch-alignment": "map", "icon-overlap": "always",
        "icon-ignore-placement": true, "icon-size": byZoom(sizes)
      }
    });
  }

  // Text needs the downloaded font files
  if (assets.fonts) {
    // The wiki's whitish text on a dark blue halo, or the palette's text colours in the art styles
    const textPaint = (wikiColour, wikiHalo, haloWidth) => (!ART.wiki
      ? { "text-color": ART.text, "text-halo-color": ART.halo, "text-halo-width": 1.5 }
      : { "text-color": wikiColour, "text-halo-color": wikiHalo, "text-halo-width": haloWidth });
    const ownColours = (haloWidth) => (!ART.wiki
      ? { "text-color": ART.text, "text-halo-color": ART.halo, "text-halo-width": 1.5 }
      : { "text-color": ["get", "color"], "text-halo-color": ["get", "halo"], "text-halo-width": haloWidth });

    if (has("line-labels")) {
      // River and road names go under the place icons
      const icons = styleLayers.findIndex((layer) => layer.id === "locations--icons");
      styleLayers.splice(icons < 0 ? styleLayers.length : icons, 0, {
        ...src("line-labels"), id: "line-labels--text", type: "symbol", minzoom: 6,
        layout: {
          "text-field": ["get", "label"], "text-font": font, "text-size": byZoom([6, 7, 9.5, 16]),
          "symbol-placement": "line", "symbol-spacing": 420, "text-max-angle": 30
        },
        paint: ownColours(1)
      });
    }
    if (has("labels")) {
      styleLayers.push({
        ...src("labels"), id: "labels--areas", type: "symbol",
        filter: ["all", [">=", ["zoom"], ["coalesce", ["get", "minzoom"], 0]], ["<=", ["zoom"], ["coalesce", ["get", "maxzoom"], 99]]],
        layout: {
          "text-field": ["get", "label"], "text-rotate": ["coalesce", ["get", "angle"], 0], "text-rotation-alignment": "map",
          "text-font": font, "text-size": 16, "text-overlap": "always"
        },
        paint: ownColours(1.5)
      });
    }
    if (has("locations")) {
      styleLayers.push({
        ...src("locations"), id: "locations--labels", type: "symbol", minzoom: 2,
        filter: ["all", ["has", "label"], [">=", ["zoom"], ["+", ["coalesce", ["get", "pregroupMinzoom"], 0], PLACE_NAME_ZOOM]]],
        layout: {
          "text-field": ["get", "label"], "text-font": font, "text-size": 14,
          "text-variable-anchor": ["left", "right", "bottom", "top"], "text-radial-offset": 1.1,
          "text-rotation-alignment": "map"
        },
        paint: textPaint("#ffffff", "#141414", 1)
      });
    }
    for (const [name, { from, to, size }] of Object.entries(LAND_NAMES)) {
      if (!has(`${name}-labels`)) continue;
      const layer = {
        ...src(`${name}-labels`), id: `${name}-labels--text`, type: "symbol", minzoom: from, filter: inEra,
        layout: {
          "text-field": ["get", "label"], "text-font": font, "text-size": Array.isArray(size) ? byZoom(size) : size,
          "text-rotation-alignment": "map", "text-variable-anchor": ["center", "bottom", "top"], "text-radial-offset": 0.3
        },
        paint: name === "region" ? textPaint("#1c2f5c", "#dccb95", 1.5) : textPaint("#ffffff", "#1c2f5c", 1.5)
      };
      if (to) layer.maxzoom = to;
      // A nation that is part of a subregion waits until there is room for both names
      if (name === "nation") layer.filter = ["all", inEra, ["any", ["!", ["coalesce", ["get", "inSubregion"], false]], [">=", ["zoom"], 4.3]]];
      styleLayers.push(layer);
    }
  }

  const drawnLayers = new Set(styleLayers.map((l) => l["source-layer"]).filter(Boolean));

  // Names in the colour chosen under Map Color Style. The style's own colours are kept, to go back to them.
  stylePaints.clear();
  for (const layer of styleLayers) {
    if (layer.type !== "symbol" || !layer.layout?.["text-field"]) continue;
    stylePaints.set(layer.id, layer.paint);
    layer.paint = labelPaint(layer.paint);
  }

  mapState.baseStyle = {
    version: 8,
    state: { timeIndex: { default: timeIndex } },
    sources: {
      golarion: { type: "vector", url: `pmtiles://${url}`, encoding, sparse: true, attribution: mapCredits() },
      "ghm-ice": { type: "geojson", data: polarIce() }
    },
    layers: styleLayers
  };
  if (assets.sprites) mapState.baseStyle.sprite = spriteUrl;
  if (assets.fonts) mapState.baseStyle.glyphs = `${fontsBase}/{fontstack}/{range}.pbf`;
  return {
    layerIds, drawnLayers,
    placeLayerIds: styleLayers.filter((layer) => layer["source-layer"] === "locations").map((layer) => layer.id)
  };
}
