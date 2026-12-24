// Finds out which terrain is where in a frame.

import { BRIDGE_COLOUR, BUILDING_COLOUR, ROAD_COLOUR, TERRAINS, WALL_COLOUR, WATER_COLOUR, withGroundFilter } from "../look/ground.js";
import { SCATTER_KINDS } from "../look/symbols.js";
import { closeMask, smoothField, traceLevel } from "./masks.js";
import { paintPolarCaps } from "./polar.js";

// The kinds of terrain drawn with symbols. "code" is how the terrain is marked in the mask picture (red 1,
// green 2, blue 4, added together). Spacing and height are fractions of one hex's width; gaps is the share of
// the area left open. "half" is how far a symbol reaches to each side, as a share of its height ("box": all the way
// up, otherwise narrowing to the top); it is used to keep rivers clear. "top" is
// the reach at the top, "groups" puts smaller ones beside many of them, and "foot" is how far it goes below its standing point. "tile" holds other sizes for the map window.
export const WATER_CODE = 7;

// Layers that give each kind of terrain and water a flat colour, to find where they are. They lie unseen on top of
// a scene's layers and are switched on for a second look at each piece.
export const CODE_LAYERS = { "ghm-code-water": "background-opacity", "ghm-code-terrain": "fill-opacity", "ghm-code-ice": "fill-opacity" };

export function codeLayers() {
  const colour = ["match", ["get", "color"], WATER_COLOUR, "rgb(255,255,255)"];
  for (const [hex, terrain] of Object.entries(TERRAINS)) {
    const kind = SCATTER_KINDS.find((k) => k.terrain === terrain);
    if (kind) colour.push(hex, `rgb(${kind.code & 1 ? 255 : 0},${kind.code & 2 ? 255 : 0},${kind.code & 4 ? 255 : 0})`);
  }
  colour.push(ROAD_COLOUR, "rgb(255,128,128)", BUILDING_COLOUR, "rgb(255,128,128)",
    WALL_COLOUR, "rgb(255,128,128)", BRIDGE_COLOUR, "rgb(255,128,128)", "rgb(0,0,0)");
  return [
    { id: "ghm-code-water", type: "background", paint: { "background-color": "rgb(255,255,255)", "background-opacity": 0 } },
    withGroundFilter({ id: "ghm-code-terrain", source: "golarion", "source-layer": "geometry", type: "fill", paint: { "fill-color": colour, "fill-antialias": false, "fill-opacity": 0 } }),
    { id: "ghm-code-ice", source: "ghm-ice", type: "fill", paint: { "fill-color": colour, "fill-antialias": false, "fill-opacity": 0 } }
  ];
}

// Collects where water and each kind of terrain are, from the pieces handed over by renderFrameImage. The shore
// line is traced at full size, piece by piece; everything else keeps only every second pixel, to save memory.
export function terrainCollector(frame) {
  const width = Math.ceil(frame.width / 2);
  const height = Math.ceil(frame.height / 2);
  const terrain = { width, height, classes: new Uint8Array(width * height), clear: new Uint8Array(width * height), mixed: new Uint8Array(width * height), shoreLines: [], seen: new Set() };
  terrain.add = (pixels, x0, y0, extent) => {
    const water = new Uint8Array(extent * extent);
    let found = 0;
    for (let y = 0, i = 0, p = 0; y < extent; y++) {
      for (let x = 0; x < extent; x++, i++, p += 4) {
        const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
        let code = 0;
        if (r > 140 && g > 140 && b > 140) code = WATER_CODE;   // swamp and hills blend to a middling grey, which is not water
        else if ((r < 60 || r > 195) && (g < 60 || g > 195) && (b < 60 || b > 195)) code = (r > 127 ? 1 : 0) + (g > 127 ? 2 : 0) + (b > 127 ? 4 : 0);
        // Roads and buildings have their own code, half as much green and blue as red, also where they blend with
        // the land beside them. Anything else is a blend of two kinds, on the line between them.
        const built = !code && r > 90 && Math.abs(g - b) < 30 && g > r * 0.3 && g < r * 0.7;
        const px = x0 + x;
        const py = y0 + y;
        const inside = px >= 0 && py >= 0 && px < frame.width && py < frame.height;
        const half = (py >> 1) * width + (px >> 1);
        if (code === WATER_CODE) {
          water[i] = 1;
          found++;
        }
        if (inside && (built || code === WATER_CODE)) terrain.clear[half] = 1;   // no symbols here
        if (inside && !(px & 1) && !(py & 1)) {
          terrain.classes[half] = code;
          if (!code && (r >= 60 || g >= 60 || b >= 60)) terrain.mixed[half] = 1;   // not plain land, though it has no code
        }
      }
    }
    if (!found || found === water.length) return;
    // Trace only this piece's own part; the outer pixels are there to smooth the line correctly
    const own = (x, y) => x >= 2 && y >= 2 && x < extent - 3 && y < extent - 3;
    terrain.shoreLines.push(traceLevel(smoothField(closeMask(water, extent, extent), extent, extent), extent, extent, 0.4, 1, 1, x0, y0, own));
  };
  // Notes which roads, buildings, walls and bridges are in the frame, for the legend of the scene
  terrain.addFeatures = (helper) => {
    const kinds = { [ROAD_COLOUR]: "road", [BUILDING_COLOUR]: "building", [WALL_COLOUR]: "wall", [BRIDGE_COLOUR]: "bridge" };
    const wanted = Object.keys(kinds).filter((colour) => !terrain.seen.has(kinds[colour]));
    if (!wanted.length || !helper.getLayer("geometry--fill")) return;
    for (const { properties, geometry } of helper.queryRenderedFeatures({ layers: ["geometry--fill"], filter: ["in", ["get", "color"], ["literal", wanted]] })) {
      const kind = kinds[properties.color];
      if (terrain.seen.has(kind)) continue;
      const rings = geometry.type === "Polygon" ? geometry.coordinates : geometry.type === "MultiPolygon" ? geometry.coordinates.flat() : [];
      const inside = ([lon, lat]) => {
        const [x, y] = frame.toPixel(lon, lat);
        return x >= 0 && y >= 0 && x < frame.width && y < frame.height;
      };
      if (rings.some((ring) => ring.some(inside))) terrain.seen.add(kind);
    }
  };
  // Keeps symbols off the borders seen in a piece, along the lines in the map data
  terrain.addBorders = (helper) => {
    const layers = helper.getStyle().layers.filter((layer) => layer.type === "line" && layer.id.includes("borders--")).map((layer) => layer.id);
    if (!layers.length) return;
    const REACH = 2;
    for (const { geometry, layer } of helper.queryRenderedFeatures({ layers })) {
      const kind = /borders--(region|subregion|nation|province|district)s/.exec(layer.id)?.[1];
      const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.type === "MultiLineString" ? geometry.coordinates : [];
      for (const line of lines) {
        let from = null;
        for (const [lon, lat] of line) {
          const to = frame.toPixel(lon, lat).map((v) => v / 2);
          const outside = !from || [0, 1].some((i) => Math.max(from[i], to[i]) < -REACH || Math.min(from[i], to[i]) > [width, height][i] + REACH);
          const steps = outside ? 0 : Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2);
          if (kind && !outside) terrain.seen.add(kind);
          for (let k = 0; k <= steps && !outside; k++) {
            const x = Math.round(from[0] + ((to[0] - from[0]) * k) / (steps || 1));
            const y = Math.round(from[1] + ((to[1] - from[1]) * k) / (steps || 1));
            for (let row = Math.max(0, y - REACH); row <= Math.min(height - 1, y + REACH); row++) {
              for (let col = Math.max(0, x - REACH); col <= Math.min(width - 1, x + REACH); col++) terrain.clear[row * width + col] = 1;
            }
          }
          from = to;
        }
      }
    }
  };
  // Beyond the edge of the map data there is ice
  terrain.addCaps = () => {
    if (!frame.polar) return;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    paintPolarCaps(context, frame, () => "#000", 0.5);
    const ice = SCATTER_KINDS.find((kind) => kind.terrain === "ice").code;
    const pixels = context.getImageData(0, 0, width, height).data;
    for (let i = 0; i < terrain.classes.length; i++) {
      if (pixels[i * 4 + 3] < 128) continue;
      terrain.classes[i] = ice;
      terrain.clear[i] = 0;
    }
  };
  return terrain;
}
