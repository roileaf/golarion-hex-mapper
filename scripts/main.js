import { createMapDataWindow, findMapData, offerMapData, openMapDataWindow, readJson } from "./map-data.js";

const MODULE_ID = "golarion-hexmap";

// The map library (MapLibre 6). It is loaded the first time the map window is opened.
let maplibregl = null;
async function loadMapLibrary() {
  maplibregl ??= await import("../lib/maplibre-gl.mjs");
}

/* ---------- Art styles (palettes in Watabou's Realm / Perilous Shores format) ---------- */

// Style files from Watabou's Perilous Shores generator are flat JSON files of named settings.
// These are the ones this module understands. Anything else in a file is ignored.
const DRAWING = {   // how the built-in color schemes are drawn
  alphaLandShadow: "0.18", widthLandShadow: "0.5", shallowSize: "1.2", shallowEdge: "0.0",
  ultraThin: "1.0", thin: "1.2", normal: "2.6", thick: "3.0", floatStroke: "1.0",
  treesDensity: "1.0", treesRegularity: "0.6", ruggedMountains: "true"
};
const BUILTIN_PALETTES = {
  // The colours of the wiki's own map. "wiki" keeps two things a scheme cannot say: its shades of ice and its name colours.
  wiki: {
    ...DRAWING, label: "PathfinderWiki", wiki: true, colorForeground: "#46506a", textColor: "#46506a", colorBackground: ["#f8f1e1"], outlineColor: "#f8f1e1",
    colorWater: "#8ab4f8",
    tints: {
      deep: "#6ea0f5", forest: "#bbe2c6", hills: "#ebe3cd", mountains: "#ded4b8", desert: "#fff7be", swamp: "#b7c5bc", ice: "#fdfbf7",
      road: "#b99d5c", building: "#778899", wall: "#696969", bridge: "#a9a9a9",
      region: "#6b2a21", subregion: "#aaaaaa", nation: "#aaaaaa", province: "#aaaaaa", district: "#aaaaaa"
    },
    symbols: {
      trees: ["#acd8b8", "#86bd98"], peak: "#e6ddc4", hill: "#f2ebd8",
      lines: { forest: "#4d7a5e", mountains: "#5d5a4c", hills: "#7a7460", swamp: "#4f6b5c", desert: "#a3925a", ice: "#7f9cc8" }
    }
  },
  vivid: {
    ...DRAWING, label: "Vivid", colorForeground: "#2b2a3a", textColor: "#2b2a3a", colorBackground: ["#dff2bd"], outlineColor: "#dff2bd",
    colorWater: "#62bdf0",
    tints: {
      deep: "#2f93d8", forest: "#86d36b", hills: "#cf944f", mountains: "#a5673a", desert: "#ffe338", swamp: "#4fb596", ice: "#ffffff",
      road: "#d3261f", building: "#ea6a42", wall: "#4a4458", bridge: "#a88f8c",
      region: "#7430e8", subregion: "#a03cc0", nation: "#5c1470", province: "#1f7d34", district: "#1d4fb0"
    },
    symbols: {
      trees: ["#6cc75a", "#2f9a4a"], peak: "#b27244", hill: "#d9a25f",
      lines: { forest: "#1d5a2c", mountains: "#43200e", hills: "#6e3d12", swamp: "#125a4c", desert: "#a8781a", ice: "#4a90c8" }
    }
  },
  muted: {
    ...DRAWING, label: "Muted", colorForeground: "#4d4a45", textColor: "#4d4a45", colorBackground: ["#e6e1d3"], outlineColor: "#e6e1d3",
    colorWater: "#aabdc4",
    tints: {
      deep: "#8da5af", forest: "#b4c4a1", hills: "#d3c4a0", mountains: "#c4b18c", desert: "#ecdca6", swamp: "#98ad9c", ice: "#fbfaf6",
      road: "#ab4a42", building: "#c29585", wall: "#55534f", bridge: "#a2988c",
      region: "#b08638", subregion: "#806f93", nation: "#6f4a48", province: "#5f7a5f", district: "#55748c"
    },
    symbols: {
      trees: ["#a6b893", "#7f956f"], peak: "#cbb996", hill: "#d9cba9",
      lines: { forest: "#4a5540", mountains: "#5d4f3c", hills: "#75664a", swamp: "#46584a", desert: "#8f7f55", ice: "#7f97a3" }
    }
  },
  // All tan, brown and beige; every symbol has the same fill and the same brown lines
  parchment: {
    ...DRAWING, label: "Parchment", colorForeground: "#46301c", textColor: "#46301c", colorBackground: ["#f4e8cf"], outlineColor: "#f4e8cf",
    colorWater: "#b5a88f",
    tints: {
      deep: "#978b7f", forest: "#bb9f6e", hills: "#dcc6a0", mountains: "#ccb187", desert: "#efd6a0", swamp: "#a58a58", ice: "#fffcf5",
      road: "#b3352a", building: "#a56e50", wall: "#4d4032", bridge: "#86725a",
      region: "#b9791f", subregion: "#735062", nation: "#36200f", province: "#5f6236", district: "#50626c"
    },
    symbols: {
      trees: ["#e0c99f", "#e0c99f"], peak: "#e0c99f", hill: "#e0c99f", snow: "#fffaf0",
      lines: { forest: "#5a3d20", mountains: "#5a3d20", hills: "#5a3d20", swamp: "#5a3d20", desert: "#5a3d20", ice: "#5a3d20" }
    }
  },
  blue: {
    ...DRAWING, label: "Blue", colorForeground: "#1f3354", textColor: "#1f3354", colorBackground: ["#c3dcf3"], outlineColor: "#e6f1fb",
    colorWater: "#f3f3f3",
    tints: {
      deep: "#eaeaea", forest: "#8cc3cb", hills: "#abbdec", mountains: "#95a5de", desert: "#e0d2f2", swamp: "#70a6ad", ice: "#caf3f4",
      road: "#c23b52", building: "#7d74bd", wall: "#24324e", bridge: "#8087a0",
      region: "#1f4fd0", subregion: "#7a4fc0", nation: "#12306e", province: "#1f7f86", district: "#2b8fd0"
    },
    symbols: {
      trees: ["#7ab8c4", "#4a8fa6"], peak: "#a3b2e6", hill: "#b8c8f1",
      lines: { forest: "#1e5566", mountains: "#2c3a7a", hills: "#4a5a9c", swamp: "#17505a", desert: "#5a80b8", ice: "#6fa3d6" }
    }
  },
  grey: {
    ...DRAWING, label: "Grey", colorForeground: "#2b2b2b", textColor: "#2b2b2b", colorBackground: ["#eeeeee"], outlineColor: "#eeeeee",
    colorWater: "#98a1aa",
    tints: {
      deep: "#7a838d", forest: "#a9afa8", hills: "#cfcdca", mountains: "#bdbab6", desert: "#e0ddd3", swamp: "#8a928e", ice: "#ffffff",
      road: "#a04843", building: "#6e6262", wall: "#3c3c3c", bridge: "#7b746d",
      region: "#6f6535", subregion: "#5f5372", nation: "#1a1a1a", province: "#45604a", district: "#3f5f7a"
    },
    symbols: {
      trees: ["#9ca29b", "#7d847c"], peak: "#c6c3bf", hill: "#d8d6d3",
      lines: { forest: "#3a3f3a", mountains: "#333333", hills: "#555250", swamp: "#3c4340", desert: "#807b70", ice: "#8d99a5" }
    }
  }
};
const DEFAULT_STYLE = "wiki";
// The styles there were before, and what takes their place
const OLD_STYLES = { tolkien: "parchment", atlas: "muted", haan: "muted" };
function chosenStyle() {
  const key = game.settings.get(MODULE_ID, "mapStyle");
  return OLD_STYLES[key] ?? key;
}

// The colours that can be chosen in the Custom scheme, as shown under Map Color Style
const CUSTOM_COLOURS = {
  "Terrain": { land: "Land", water: "Water", deep: "Deep water", forest: "Forest", hills: "Hills", mountains: "Mountains", desert: "Desert", swamp: "Swamp", ice: "Ice" },
  "Terrain symbols": {
    tree: "Trees", peak: "Mountains", snow: "Snow", hill: "Hills", outline: "Outlines of these", reeds: "Reeds in swamps", dunes: "Dunes", floes: "Lines on ice", ink: "Coast and rivers"
  },
  "Roads and buildings": { road: "Roads", building: "Buildings", wall: "City walls", bridge: "Bridges" },
  "Borders": { region: "Regions", subregion: "Subregions", nation: "Nations", province: "Provinces", district: "Districts" }
};
const CUSTOM_KEYS = Object.values(CUSTOM_COLOURS).flatMap((group) => Object.keys(group));

// A built-in scheme as a list of colours to start a custom one from
function schemeColours(key) {
  const { colorForeground, colorBackground, colorWater, tints, symbols } = BUILTIN_PALETTES[key] ?? BUILTIN_PALETTES.vivid;
  return {
    ...tints, land: colorBackground[0], water: colorWater, ink: colorForeground,
    tree: symbols.trees[0], peak: symbols.peak, hill: symbols.hill, snow: symbols.snow ?? "#ffffff",
    outline: symbols.lines.mountains, reeds: symbols.lines.swamp, dunes: symbols.lines.desert, floes: symbols.lines.ice
  };
}

// The saved custom colours. Anything missing or unusable is filled in.
function customColours() {
  let saved = {};
  try { saved = JSON.parse(game.settings.get(MODULE_ID, "customColours") || "{}") ?? {}; } catch (error) { /* start afresh */ }
  const colours = schemeColours("vivid");
  for (const key of CUSTOM_KEYS) if (/^#[0-9a-f]{6}$/i.test(saved[key])) colours[key] = saved[key].toLowerCase();
  return colours;
}

function customPalette(c) {
  return {
    ...DRAWING, colorForeground: c.ink, textColor: c.ink, colorBackground: [c.land], outlineColor: c.land, colorWater: c.water,
    tints: c,
    symbols: {
      trees: [c.tree, mixColours(c.tree, c.outline, 0.3)], peak: c.peak, hill: c.hill, snow: c.snow,
      lines: { forest: c.outline, mountains: c.outline, hills: c.outline, swamp: c.reeds, desert: c.dunes, ice: c.floes }
    }
  };
}

// "symbols" gives the colours of the terrain symbols: light and dark trees, the fill of peaks and hills (close to the
// ground they stand on), and the lines each kind is drawn with. What is missing follows from the ground and the ink.
// Reads a style file into one tidy object, with sensible fallbacks for anything missing.
function paletteFromWatabou(data) {
  const isColour = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
  const colour = (key, fallback) => (isColour(data[key]) ? data[key].toLowerCase() : fallback);
  const list = (key, fallback) => {
    const found = Array.isArray(data[key]) ? data[key].filter(isColour).map((c) => c.toLowerCase()) : [];
    return found.length ? found : fallback;
  };
  const number = (key, fallback) => {
    const value = parseFloat(data[key]);
    return Number.isFinite(value) ? value : fallback;
  };
  const ink = colour("colorForeground", "#4d3f36");
  const earth = list("colorBackground", ["#ebe8df"]);
  const water = colour("colorWater", earth[0]);
  return {
    ink, earth, water, symbols: data.symbols ?? {}, wiki: data.wiki === true,
    tints: Object.fromEntries(Object.entries(data.tints ?? {}).filter(([, value]) => isColour(value))),
    shallow: colour("colorShallow", water),
    shadow: colour("colorLandShadow", "#665c57"),
    shadowAlpha: number("alphaLandShadow", 0.2),
    shadowWidth: number("widthLandShadow", 0.666),
    rivers: colour("colorRivers", ink),
    routes: colour("colorRoutes", ink),
    contours: colour("colorContours", ink),
    lightWood: list("colorLightWood", [earth[0]]),
    roofs: colour("colorRoofs", earth[0]),
    walls: colour("colorWalls", earth[0]),
    flags: colour("colorFlags", ink),
    danger: colour("colorDanger", earth[0]),
    text: colour("textColor", ink),
    halo: colour("outlineColor", earth[0]),
    shallowEdge: number("shallowEdge", 0.666),
    shallowSize: number("shallowSize", 0.4),
    outline: number("floatStroke", 1),
    density: number("treesDensity", 0.6),
    regularity: number("treesRegularity", 0.5),
    rugged: data.ruggedMountains !== "false" && data.ruggedMountains !== false,
    ultraThin: number("ultraThin", 0.4),
    thin: number("thin", 0.8),
    normal: number("normal", 1.4),
    thick: number("thick", 3)
  };
}

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixColours(a, b, amount) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const channel = (x, y) => Math.round(x + (y - x) * amount).toString(16).padStart(2, "0");
  return `#${channel(r1, r2)}${channel(g1, g2)}${channel(b1, b2)}`;
}

function withAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function artFromPalette(palette) {
  const tints = elementColours(palette);
  const { trees, peak, hill, snow, lines } = palette.symbols;
  return {
    ...palette, land: palette.earth[0], tints, lines: lines ?? {}, peak: peak ?? tints.mountains, hill: hill ?? tints.hills, snow: snow ?? "#ffffff",
    trees: trees ?? [0.1, 0.34].map((part) => mixColours(tints.forest, "#4c6b2c", part))
  };
}

// A colour as lightness and two colour directions (OKLab), where equal distances look about equally different
function toLab(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}

// The colour of every map element in a drawn style. No two may look alike. The built-in styles list theirs under
// "tints"; for a style file they are worked out here, and made darker until they differ from the ones before.
function elementColours(palette) {
  const { earth, water, ink, tints } = palette;
  const land = earth[0];
  const wanted = {
    ice: mixColours(land, "#ffffff", 0.65), deep: mixColours(water, ink, 0.15),
    desert: earth[1] ?? mixColours(land, "#f0c850", 0.3), hills: earth[2] ?? mixColours(land, "#b08d4a", 0.25),
    forest: mixColours(mixColours(land, palette.lightWood[0], 0.4), "#7fa05a", 0.25), swamp: mixColours(land, "#6f8f78", 0.4),
    mountains: mixColours(land, "#8a6f55", 0.4), bridge: mixColours(land, ink, 0.4), road: mixColours(land, ink, 0.7),
    building: mixColours(land, palette.roofs, 0.7), wall: mixColours(land, ink, 0.85), nation: palette.routes,
    region: "#c4492e", subregion: "#80608a", province: "#56704c", district: "#41677f"
  };
  const result = { ...tints };
  const used = [land, water, ...Object.values(tints)].map(toLab);
  for (const [element, first] of Object.entries(wanted)) {
    if (result[element]) continue;
    let colour = first;
    const alike = () => used.some((other) => Math.hypot(...toLab(colour).map((v, i) => v - other[i])) < 0.04);
    for (let tries = 1; tries <= 30 && alike(); tries++) colour = mixColours(first, "#201810", tries * 0.03);
    result[element] = colour;
    used.push(toLab(colour));
  }
  return result;
}

// The colours and settings of the color scheme currently in use
let ART = artFromPalette(paletteFromWatabou(BUILTIN_PALETTES[DEFAULT_STYLE]));

// The map file colours its land shapes directly, with no terrain names. This table says which colour
// means which terrain. It was worked out from the map file: from the colour that lies under the names of woods, hills and so on.
const WATER_COLOUR = "#8AB4F8";
const TERRAINS = {
  "#BBE2C6": "forest",
  "#DED4B8": "mountains",
  "#EBE3CD": "hills",
  "#B7C5BC": "swamp",
  "#FFF7BE": "desert",
  // Ice is see-through white, so its colour depends on what is under it: land, hills, mountains, water, deep water
  "#FDFBF7": "ice",
  "#F9F7F2": "ice",
  "#F6F4ED": "ice",
  "#E1ECFD": "ice",
  "#DAE7FC": "ice"
};
const ROAD_COLOUR = "#B99D5C";
const BUILDING_COLOUR = "#789";
const WALL_COLOUR = "#696969";
const BRIDGE_COLOUR = "#A9A9A9";
const DARK_FEATURE_COLOUR = "#3b331d";   // a single feature with a colour of its own
// Parts of the ground that can be switched off
const GROUND_SWITCHES = [
  { setting: "showRoads", label: "Roads", colours: [ROAD_COLOUR] },
  { setting: "showBuildings", label: "Buildings, city walls and bridges", colours: [BUILDING_COLOUR, WALL_COLOUR, BRIDGE_COLOUR] }
];
// The filter that leaves out what is switched off, or null when everything is shown
function groundFilter() {
  const hidden = GROUND_SWITCHES.filter(({ setting }) => !game.settings.get(MODULE_ID, setting)).flatMap(({ colours }) => colours);
  return hidden.length ? ["!", ["in", ["get", "color"], ["literal", hidden]]] : null;
}
const withGroundFilter = ({ filter, ...layer }) => (groundFilter() ? { ...layer, filter: groundFilter() } : layer);
const PATTERN_TERRAINS = new Set(["forest", "mountains", "hills", "desert", "swamp", "ice"]);

// What each colour in the map file looks like in a drawn style
function groundTints() {
  const { tints, land, ink } = ART;
  return {
    [WATER_COLOUR]: ART.water,
    ...Object.fromEntries(Object.entries(TERRAINS).map(([colour, terrain]) => [colour, tints[terrain] ?? land])),
    [ROAD_COLOUR]: tints.road, [BUILDING_COLOUR]: tints.building, [WALL_COLOUR]: tints.wall, [BRIDGE_COLOUR]: tints.bridge,
    [DARK_FEATURE_COLOUR]: mixColours(land, ink, 0.8),
    ...(ART.wiki ? Object.fromEntries(Object.keys(TERRAINS).map((colour) => [colour, colour])) : {})
  };
}

// The same for the map's fill layer
const groundColours = () => ["match", ["get", "color"], ...Object.entries(groundTints()).flat(), ART.land];

// Whether terrain symbols are drawn
const symbolsWanted = () => !!game.settings.get(MODULE_ID, "scatterSymbols");

// Works out which look to use from the saved choice. Style files you add live in the module's styles folder.
async function resolveLook() {
  const key = chosenStyle();
  if (BUILTIN_PALETTES[key]) return artFromPalette(paletteFromWatabou(BUILTIN_PALETTES[key]));
  if (key === "custom") return artFromPalette(paletteFromWatabou(customPalette(customColours())));
  if (typeof key === "string" && key.startsWith("file:")) {
    try {
      const path = `modules/${MODULE_ID}/styles/${encodeURIComponent(key.slice(5))}`;
      const response = await fetch(new URL(foundry.utils.getRoute(path), window.location.origin).href);
      if (!response.ok) throw new Error(`error ${response.status}`);
      return artFromPalette(paletteFromWatabou(await response.json()));
    } catch (error) {
      console.warn("Golarion Hex Map | could not load the style file:", error);
      ui.notifications.warn(`Golarion Hex Map: could not load that style file, so the ${BUILTIN_PALETTES[DEFAULT_STYLE].label} colors are being used.`);
    }
  }
  return artFromPalette(paletteFromWatabou(BUILTIN_PALETTES[DEFAULT_STYLE]));
}

// Style files found in the module's styles folder
async function listStyleFiles() {
  try {
    const FilePickerClass = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const result = await FilePickerClass.browse("data", `modules/${MODULE_ID}/styles`);
    return (result.files ?? [])
      .filter((file) => file.toLowerCase().endsWith(".json"))
      .map((file) => {
        const name = decodeURIComponent(file.split("/").pop());
        return { value: `file:${name}`, label: name.replace(/^realm_/i, "").replace(/\.json$/i, "").replace(/_/g, " ") };
      });
  } catch (error) {
    return [];
  }
}

function seededRandom(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth random values between 0 and 1 across an area, so woods and hills vary from place to place
function makeNoise(seed) {
  const corner = (x, y) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const ease = (t) => t * t * (3 - 2 * t);
    const u = ease(x - x0), v = ease(y - y0);
    const top = corner(x0, y0) * (1 - u) + corner(x0 + 1, y0) * u;
    const bottom = corner(x0, y0 + 1) * (1 - u) + corner(x0 + 1, y0 + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}

/* Hand-drawn terrain symbols. Each one is drawn a little differently every time. x and y are the middle
   of the foot of the symbol. */

// A leafy tree with an uneven crown, or a conifer. Trees deep in a wood get lighter outlines.
function drawTree(ctx, x, y, height, rand, { conifer = false, inside = false, tone = rand() } = {}) {
  const [light, dark] = ART.trees;
  const fill = mixColours(light, dark, tone * 0.6);
  const shade = mixColours(dark, ART.ink, 0.12);
  const line = ctx.lineWidth;
  ctx.save();
  ctx.lineWidth = line * (inside ? 0.65 : 0.85);
  if (conifer) {
    const half = height * (0.24 + rand() * 0.08);
    const lean = (rand() - 0.5) * height * 0.08;
    const steps = 3;
    const side = (sign) => {
      const points = [];
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        points.push([x + lean * (1 - t) + sign * half * t * (0.9 + rand() * 0.25), y - height * (1.05 - 0.92 * t)]);
        if (k < steps) points.push([x + lean * (1 - t) + sign * half * t * 0.55, y - height * (1.08 - 0.92 * t)]);
      }
      return points;
    };
    const left = side(-1), right = side(1);
    const top = [x + lean, y - height * 1.05];
    ctx.beginPath();
    ctx.moveTo(...top);
    for (const p of right) ctx.lineTo(...p);
    for (const p of [...left].reverse()) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...top);
    for (const p of right) ctx.lineTo(...p);
    ctx.lineTo(x + half * 0.1, y - height * 0.13);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.globalAlpha = 0.6;
    ctx.fill();
  } else {
    const radius = height * (0.34 + rand() * 0.1);
    const cy = y - height * 0.58;
    const lobes = 5 + Math.floor(rand() * 3);
    const turn = rand() * Math.PI;
    const points = [];
    for (let k = 0; k < lobes; k++) {
      const angle = turn + (k / lobes) * Math.PI * 2;
      const reach = radius * (0.82 + rand() * 0.3);
      points.push([x + Math.cos(angle) * reach * 1.08, cy + Math.sin(angle) * reach * 0.92, angle]);
    }
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let k = 0; k < lobes; k++) {
        const a = points[k], b = points[(k + 1) % lobes];
        const middle = a[2] + Math.PI / lobes;
        const bulge = radius * 1.42;
        ctx.quadraticCurveTo(x + Math.cos(middle) * bulge * 1.05, cy + Math.sin(middle) * bulge * 0.92, b[0], b[1]);
      }
      ctx.closePath();
    };
    if (!inside) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * height * 0.05, y - height * 0.3);
      ctx.stroke();
    }
    crown();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shade;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(x + radius * 0.75, cy + radius * 0.6, radius * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (inside) ctx.globalAlpha = 0.75;
    crown();
    ctx.stroke();
    if (rand() < 0.5) {   // a stroke of leaves inside the crown
      const start = Math.PI * (0.9 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(x - radius * 0.1, cy + radius * 0.15, radius * 0.5, start, start + Math.PI * 0.45);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// How far down from its top a mountain is white, as a share of its height. Tall mountains and cold lands have the most
// snow; small mountains in warm lands have none. size is 1 for the tallest ones.
function snowCover(size, latitude, wanted = game.settings.get(MODULE_ID, "snowPeaks")) {
  if (!wanted) return 0;
  const cold = Math.min(1, Math.max(0, (Math.abs(latitude) - 30) / 35));
  const warm = Math.min(1, Math.max(0, (30 - Math.abs(latitude)) / 30));
  if (size < 0.4 - 0.4 * cold + 0.4 * warm) return 0;
  return 0.12 + 0.28 * Math.min(1, size) + 0.15 * cold;
}

// Snow over the top of the mountain shape drawn just before. Its lower edge is one flowing line, with many
// slim, rounded tongues running down.
function drawSnow(ctx, x, y, height, snow, rand) {
  const low = y - height * (1 - snow);
  const half = height * (0.2 + snow);
  const points = [];
  const tongues = 6 + Math.floor(rand() * 3);
  for (let k = 0; k <= tongues * 2; k++) {
    const deep = k % 2 ? 0.15 + rand() * 0.75 : -(0.1 + rand() * 0.25);
    points.push([x - half + (half * 2 * (k + (rand() - 0.5) * 0.7)) / (tongues * 2), low + deep * snow * height]);
  }
  const edge = () => {
    ctx.lineTo(...points[0]);
    for (let k = 1; k < points.length - 1; k++) {
      const [ax, ay] = points[k], [bx, by] = points[k + 1];
      ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
    }
    ctx.lineTo(...points.at(-1));
  };
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(x - half, y - height * 1.1);
  edge();
  ctx.lineTo(x + half, y - height * 1.1);
  ctx.closePath();
  ctx.fillStyle = ART.snow;
  ctx.fill();
  ctx.lineWidth *= 0.45;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  edge();
  ctx.stroke();
  ctx.restore();
}

// Rounds off a mountain: replaces the uppermost part of both slopes (lists of points from the top down) by a curve.
// Returns the new highest point.
function roundTop(top, leftSlope, rightSlope, depth) {
  const level = top[1] + depth;
  const cut = (points) => {
    const k = Math.max(0, points.findIndex((point) => point[1] > level));
    const a = k ? points[k - 1] : top;
    const b = points[k];
    points.splice(0, k, [a[0] + ((b[0] - a[0]) * (level - a[1])) / (b[1] - a[1]), level]);
  };
  cut(leftSlope);
  cut(rightSlope);
  const [from, to] = [leftSlope[0], rightSlope[0]];
  const curve = [];
  for (let k = 1; k < 12; k++) {
    const t = k / 12;
    curve.push([0, 1].map((axis) => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * top[axis] + t * t * to[axis]));
  }
  leftSlope.unshift(...curve.slice(0, 5).reverse());
  rightSlope.unshift(...curve.slice(6));
  return curve[5];
}

// A mountain with a jagged ridge, a shaded side and slope strokes. The foot is left open so ranges run together.
function drawPeak(ctx, x, y, height, rand, { snow = 0, wide = 1, round = game.settings.get(MODULE_ID, "roundPeaks"), hatch = game.settings.get(MODULE_ID, "hatchPeaks") } = {}) {
  const left = height * wide * (0.6 + rand() * 0.35);
  const right = height * wide * (0.6 + rand() * 0.35);
  const top = [x + (rand() - 0.5) * height * 0.3, y - height];
  const slope = (footX, footY, steps) => {
    const points = [];
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const wobble = k < steps ? 1 : 0;
      const sag = Math.sin(t * Math.PI) * height * 0.07;   // slopes are a little hollow
      points.push([top[0] + (footX - top[0]) * t + wobble * (rand() - 0.5) * height * 0.1 / Math.sqrt(large), top[1] + (footY - top[1]) * t + sag + wobble * (rand() - 0.5) * height * 0.08 / Math.sqrt(large)]);
    }
    return points;
  };
  const large = Math.min(3, Math.max(1, height / (ctx.lineWidth * 40)));   // big mountains get more detail
  const steps = Math.round((ART.rugged ? 5 : 3) * (0.6 + 0.4 * large));
  const leftSlope = slope(x - left, y, steps);
  const rightSlope = slope(x + right, y - height * 0.03, steps);
  const apex = round ? roundTop(top, leftSlope, rightSlope, height * 0.26) : top;
  // The line between the bright and the shaded side goes left and right by turns
  const foot = [x + (rand() - 0.35) * height * 0.3, y + height * 0.02];
  const turns = Math.round(8 * (0.7 + 0.3 * large));
  const ridge = [];
  let side = rand() < 0.5 ? -1 : 1;
  for (let k = 1; k <= turns; k++) {
    const last = k === turns;
    const t = last ? 1 : (k + (rand() - 0.5) * 0.6) / turns;
    const swing = last ? 0 : side * height * 0.055 * (0.35 + rand() * 0.65) * Math.min(1, t * 2);
    ridge.push([apex[0] + (foot[0] - apex[0]) * t + swing, apex[1] + (foot[1] - apex[1]) * t]);
    if (rand() < 0.85) side = -side;
  }
  const trace = (points) => { for (const p of points) ctx.lineTo(...p); };
  const line = ctx.lineWidth;

  ctx.beginPath();
  ctx.moveTo(...apex);
  trace(rightSlope);
  ctx.quadraticCurveTo(x, y + height * 0.12, x - left, y);
  trace([...leftSlope].reverse());
  ctx.closePath();
  ctx.fillStyle = ART.peak;
  ctx.fill();
  if (snow > 0) drawSnow(ctx, x, y, height, snow, rand);

  ctx.beginPath();   // the side away from the light
  ctx.moveTo(...apex);
  trace(rightSlope);
  ctx.lineTo(...ridge.at(-1));
  trace([...ridge].reverse());
  ctx.closePath();
  ctx.fillStyle = withAlpha(ART.ink, hatch ? 0.05 : 0.16);
  ctx.fill();
  if (hatch) {   // fine slanted lines instead of an even shade
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    const gap = Math.max(line * 2.6, height * 0.034);
    for (let t = -height; t < height * 1.6; t += gap) {
      const from = y - height + t + (rand() - 0.5) * gap * 0.3;
      ctx.moveTo(x - height * 0.4, from - height * 0.1);
      ctx.lineTo(x + height, from + height);
    }
    ctx.lineWidth = line * 0.6;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.lineWidth = line * 0.6;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  const strokes = hatch ? 0 : Math.round((3 + rand() * 2) * large);
  for (let k = 0; k < strokes; k++) {   // strokes running down the shaded side
    const t = 0.18 + (k / strokes) * 0.62 + rand() * 0.06;
    const from = [top[0] + (rightSlope.at(-1)[0] - top[0]) * t * 0.92, top[1] + (rightSlope.at(-1)[1] - top[1]) * t + height * 0.07];
    const length = height * (0.14 + rand() * 0.2) * (1.1 - t * 0.6) / Math.sqrt(large);
    ctx.moveTo(...from);
    ctx.lineTo(from[0] - length * 0.25, Math.min(y, from[1] + length));
  }
  for (let k = 0; k < Math.round(large * 1.4); k++) {   // a few creases on the sunny side
    const t = 0.3 + rand() * 0.45;
    const from = [top[0] + (x - left - top[0]) * t * 0.7, top[1] + height * t];
    ctx.moveTo(...from);
    ctx.lineTo(from[0] - (height * 0.07) / large, from[1] + (height * (0.12 + rand() * 0.1)) / Math.sqrt(large));
  }
  ctx.moveTo(...apex);
  trace(ridge.slice(0, Math.ceil(ridge.length * 0.75)));
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = line * 1.15;
  ctx.beginPath();
  ctx.moveTo(...leftSlope.at(-1));
  trace([...leftSlope].reverse().slice(1));
  ctx.lineTo(...apex);
  trace(rightSlope);
  ctx.stroke();
  ctx.lineWidth = line;
}

// A low, lopsided hill
function drawHill(ctx, x, y, height, rand) {
  const left = height * (1.1 + rand() * 0.9);
  const right = height * (1.1 + rand() * 0.9);
  const topX = x + (rand() - 0.5) * height * 0.8;
  const tilt = (rand() - 0.5) * height * 0.4;   // the ground is not level, so the feet are not either
  const line = ctx.lineWidth;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x - left, y - tilt);
    ctx.bezierCurveTo(x - left * 0.55, y - height * 0.35 - tilt * 0.6, topX - left * 0.4, y - height, topX, y - height);
    ctx.bezierCurveTo(topX + right * 0.4, y - height, x + right * 0.6, y - height * 0.3 + tilt * 0.6, x + right, y + tilt);
  };
  outline();
  ctx.fillStyle = ART.hill;
  ctx.fill();
  ctx.lineWidth = line * 0.85;
  outline();
  ctx.stroke();
  ctx.lineWidth = line * 0.55;
  ctx.beginPath();
  const strokes = 1 + Math.floor(rand() * 4);
  for (let k = 0; k < strokes; k++) {
    const t = 0.15 + (k + rand() * 0.6) * 0.17;
    const px = topX + right * t;
    const py = y - height * (0.93 - t * t * 0.9);
    ctx.moveTo(px, py + height * 0.08);
    ctx.quadraticCurveTo(px + height * 0.12, py + height * 0.25, px + height * 0.12, py + height * (0.35 + rand() * 0.2));
  }
  ctx.stroke();
  ctx.lineWidth = line;
}

// Reeds, a water line, or both
function drawMarsh(ctx, x, y, height, rand) {
  const line = ctx.lineWidth;
  ctx.lineWidth = line * 0.7;
  const kind = rand();
  ctx.beginPath();
  if (kind > 0.25) {
    const blades = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < blades; k++) {
      const side = (k + 0.5) / blades - 0.5;
      const length = height * (0.6 + rand() * 0.5) * (1 - Math.abs(side) * 0.6);
      ctx.moveTo(x + side * height * 0.6, y);
      ctx.quadraticCurveTo(x + side * height * 0.7, y - length * 0.6, x + side * height * (1.1 + rand() * 0.6), y - length);
    }
  }
  const dashes = kind < 0.25 ? 2 : 1;
  for (let k = 0; k < dashes; k++) {
    const half = height * (0.4 + rand() * 0.6);
    const cx = x + (rand() - 0.5) * height * 0.8;
    const cy = y + height * (0.08 + k * 0.28);
    ctx.moveTo(cx - half, cy);
    ctx.quadraticCurveTo(cx, cy + height * 0.07, cx + half, cy);
  }
  ctx.globalAlpha = 0.8;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
}

// A dune crest, or a scatter of sand
function drawDune(ctx, x, y, height, rand) {
  const line = ctx.lineWidth;
  ctx.globalAlpha = 0.65;
  if (rand() < 0.55) {
    const half = height * (1 + rand() * 1.3);
    const peak = (rand() - 0.3) * half * 0.6;
    ctx.lineWidth = line * 0.75;
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.bezierCurveTo(x - half * 0.4, y - height * 0.1, x + peak - half * 0.3, y - height * 0.7, x + peak, y - height * 0.7);
    ctx.quadraticCurveTo(x + peak + half * 0.25, y - height * 0.2, x + half, y - height * 0.05);
    ctx.stroke();
  }
  ctx.fillStyle = ART.ink;
  const grains = 3 + Math.floor(rand() * 6);
  for (let k = 0; k < grains; k++) {
    ctx.beginPath();
    ctx.arc(x + (rand() - 0.4) * height * 3, y + rand() * height * 0.9, line * (0.35 + rand() * 0.25), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
}

// A crack in the ice, a snowdrift or a ridge of broken ice
function drawIce(ctx, x, y, height, rand) {
  const line = ctx.lineWidth;
  const kind = rand();
  const shade = mixColours(ART.tints.ice ?? "#ffffff", ctx.strokeStyle, 0.22);
  if (kind < 0.4) {
    ctx.lineWidth = line * 0.6;
    ctx.globalAlpha = 0.6;
    let px = x - height * (0.8 + rand() * 0.8);
    let py = y;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const parts = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < parts; k++) {
      px += height * (0.3 + rand() * 0.5);
      py += (rand() - 0.5) * height * 0.7;
      ctx.lineTo(px, py);
      if (rand() < 0.35) {
        ctx.lineTo(px + height * 0.12, py + height * 0.3);
        ctx.moveTo(px, py);
      }
    }
    ctx.stroke();
  } else if (kind < 0.8) {
    // A drift: a soft crest with a shaded hollow under it
    const half = height * (1 + rand() * 1.1);
    const top = x + (rand() - 0.5) * half * 0.8;
    const rise = height * (0.3 + rand() * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.quadraticCurveTo(top - half * 0.3, y - rise * 1.6, x + half, y);
    ctx.quadraticCurveTo(top, y - rise * 0.3, x - half, y);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.lineWidth = line * 0.5;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.quadraticCurveTo(top - half * 0.3, y - rise * 1.6, x + half, y);
    ctx.stroke();
  } else {
    // Broken ice: a few low blocks, each with a shaded side
    const blocks = 2 + Math.floor(rand() * 3);
    let left = x - height * blocks * 0.4;
    ctx.lineWidth = line * 0.6;
    for (let k = 0; k < blocks; k++) {
      const wide = height * (0.55 + rand() * 0.45);
      const high = height * (0.35 + rand() * 0.6);
      const top = left + wide * (0.3 + rand() * 0.3);
      const foot = y + (rand() - 0.5) * height * 0.15;
      ctx.beginPath();
      ctx.moveTo(left, foot);
      ctx.lineTo(top, foot - high);
      ctx.lineTo(left + wide, foot);
      ctx.fillStyle = ART.tints.ice ?? "#ffffff";
      ctx.globalAlpha = 1;
      ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(top, foot - high);
      ctx.lineTo(top + wide * 0.08, foot);
      ctx.lineTo(left + wide, foot);
      ctx.closePath();
      ctx.fillStyle = shade;
      ctx.globalAlpha = 1;
      ctx.fill();
      left += wide * 0.8;
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
}

// The kinds of terrain drawn with symbols. "code" is how the terrain is marked in the mask picture (red 1,
// green 2, blue 4, added together). Spacing and height are fractions of one hex's width; gaps is the share of
// the area left open. "half" is how far a symbol reaches to each side, as a share of its height ("box": all the way
// up, otherwise narrowing to the top); it is used to keep rivers clear. "top" is
// the reach at the top, "groups" puts smaller ones beside many of them, and "foot" is how far it goes below its standing point. "tile" holds other sizes for the map window.
const WATER_CODE = 7;
// Evenly spread hills look like rows, so most hills get up to three smaller neighbours, higher or lower on the map.
// Gives the places of these neighbours, for a hill at a spot; unit is the width of a hex.
function hillGroup({ x, y, scale }, unit, rand) {
  const count = [0, 0, 1, 1, 2, 3][Math.floor(rand() * 6)];
  const group = [];
  // One to each side, both higher or both lower, and the third the other way, so a group is never a line
  const side = rand() < 0.5 ? -1 : 1;
  const rise = rand() < 0.5 ? -1 : 1;
  for (let k = 0; k < count; k++) {
    const [dx, dy] = [[side, rise], [-side, rise], [side * 0.3, -rise * 1.3]][k];
    group.push({
      x: x + dx * unit * (0.1 + rand() * 0.12), y: y + dy * unit * (0.05 + rand() * 0.07),
      scale: Math.max(0.45, scale * (0.5 + rand() * 0.4))
    });
  }
  return group;
}
const SCATTER_KINDS = [
  { terrain: "forest", code: 1, spacing: () => 0.085 / Math.sqrt(Math.max(0.3, ART.density)), height: 0.13, vary: 0.3, gaps: 0.03, half: 0.42, box: true, edge: true, draw: drawTree },
  { terrain: "mountains", code: 2, spacing: () => 0.18, height: 1.65, half: 0.88, top: 0.12, foot: 0.07, draw: drawPeak, tile: { spacing: 0.66, height: 1.05, vary: 0.32 } },
  { terrain: "hills", code: 4, spacing: () => 0.62, height: 0.09, vary: 0.5, gaps: 0.12, half: 2.1, foot: 0.2, groups: true, draw: drawHill },
  { terrain: "swamp", code: 3, spacing: () => 0.17, height: 0.07, vary: 0.4, gaps: 0.18, half: 1.4, box: true, foot: 0.5, draw: drawMarsh },
  { terrain: "desert", code: 5, spacing: () => 0.3, height: 0.07, vary: 0.5, gaps: 0.2, half: 2.2, box: true, foot: 0.9, draw: drawDune },
  { terrain: "ice", code: 6, spacing: () => 0.42, height: 0.1, vary: 0.5, gaps: 0.25, half: 2.2, box: true, foot: 0.8, draw: drawIce }
];

// How a tree looks depends on where it stands: conifers grow in groups, and in cold lands
function treeLook(noise, x, y, unit, latitude, rand) {
  const cold = Math.min(1, Math.max(0, (Math.abs(latitude) - 38) / 22));
  return { conifer: noise(x / unit + 50, y / unit + 50) + (rand() - 0.5) * 0.25 < 0.22 + cold * 0.6, tone: noise(x / unit * 2.5, y / unit * 2.5) };
}

// Draws one large repeating tile of symbols, for the examples in a scene's legend. It joins up with itself on all sides.
function makePatternImage(terrain, background = null) {
  const SIZE = 1024;   // device pixels, shown at 512 on screen
  const UNIT = 150;    // stands in for the width of a hex
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
  const kind = SCATTER_KINDS.find((k) => k.terrain === terrain);
  if (!kind || !symbolOn(terrain)) return ctx.getImageData(0, 0, SIZE, SIZE);
  ctx.strokeStyle = ART.lines[terrain] ?? ART.ink;
  ctx.lineWidth = Math.max(1, ART.thin * 0.95);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const rand = seededRandom(kind.code * 7919);
  const noise = makeNoise(kind.code);
  const { spacing = kind.spacing(), height = kind.height, vary = kind.vary } = kind.tile ?? {};
  const unit = UNIT * symbolSize(terrain);
  const base = (spacing * unit * (terrain === "mountains" ? 1 / Math.sqrt(mountainDensity()) : 1)) * (kind.edge ? 0.85 : 1.15);
  const points = [];
  for (let i = 0; i < 9000; i++) {
    const x = rand() * SIZE, y = rand() * SIZE;
    const scale = 1 - vary + rand() * vary * 2;
    const near = base * (0.6 + 0.4 * scale);
    const free = points.every((p) => {
      const dx = Math.abs(p.x - x), dy = Math.abs(p.y - y);
      return Math.min(dx, SIZE - dx) ** 2 + Math.min(dy, SIZE - dy) ** 2 >= near * near;
    });
    if (free) points.push({ x, y, scale, seed: Math.floor(rand() * 1e9) });
  }
  if (kind.groups) {
    for (const point of [...points]) for (const near of hillGroup(point, unit, rand)) points.push({ ...near, seed: Math.floor((0.2 + rand() * 0.8) * 1e9) });
  }
  const copies = [];
  const margin = height * unit * (1 + vary) * Math.max(1.2, kind.half);   // as far as a symbol can reach
  for (const point of points) {
    if (point.seed / 1e9 < (kind.gaps ?? 0)) continue;
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) {
      const x = point.x + dx, y = point.y + dy;
      if (x > -margin && y > -margin && x < SIZE + margin && y < SIZE + margin) copies.push({ ...point, x, y, home: point });
    }
  }
  copies.sort((a, b) => a.y - b.y);
  for (const { x, y, scale, seed, home } of copies) {
    const own = seededRandom(seed);
    const look = terrain === "forest" ? { ...treeLook(noise, home.x, home.y, 260, 40, own), inside: true }
      : terrain === "mountains" ? { snow: snowCover(scale / (1 + vary), 40) } : undefined;
    kind.draw(ctx, x, y, height * unit * scale, own, look);
  }
  return ctx.getImageData(0, 0, SIZE, SIZE);
}

// MapLibre asks for each icon by name the first time it needs it.
function installIcons(mapInstance) {
  mapInstance.setMissingStyleImageResolver((name) => {
    const id = String(name);
    if (!id.startsWith("ghm-") || mapInstance.hasImage(id)) return;
    const wanted = /^ghm-(red|black|white)-(.+)$/.exec(id);
    if (wanted) {
      const white = mapInstance.getImage(wanted[2]);
      if (!white?.data) return;
      const colour = { red: PIN_RED, black: BLACK, white: "#ffffff" }[wanted[1]];
      mapInstance.addImage(id, recolourIcon(white.data, colour, wanted[2]), { pixelRatio: white.pixelRatio });
      return;
    }
  });
}

// Paper grain and a gentle darkening toward the edges, applied to the finished image.
// Light grain is soft, as an image file stores soft changes in far less room than the strong grain's single specks
const GRAINS = { off: "Off", light: "Light", strong: "Strong (makes the file much larger)" };
const savedGrain = () => {
  const choice = game.settings.get(MODULE_ID, "grain");
  return GRAINS[choice] ? choice : game.settings.get(MODULE_ID, "paperGrain") ? "light" : "off";
};
const grainSheets = {};
function grainSheet(kind) {
  if (grainSheets[kind]) return grainSheets[kind];
  const side = kind === "light" ? 512 : 256;
  const sheet = grainSheets[kind] = document.createElement("canvas");
  sheet.width = sheet.height = side;
  const paper = sheet.getContext("2d");
  const picture = paper.createImageData(side, side);
  const rand = seededRandom(4711);
  let shade;
  if (kind === "light") {
    // Random numbers averaged with their neighbours, also across the edges, so that no seams show
    const soft = (reach) => {
      let field = Float32Array.from({ length: side * side }, () => rand() - 0.5);
      for (const [stepX, stepY] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
        const next = new Float32Array(field.length);
        for (let y = 0; y < side; y++) {
          for (let x = 0; x < side; x++) {
            for (let k = -reach; k <= reach; k++) next[y * side + x] += field[((y + k * stepY + side) % side) * side + ((x + k * stepX + side) % side)];
          }
        }
        field = next;
      }
      const usual = Math.sqrt(field.reduce((sum, v) => sum + v * v, 0) / field.length);
      return field.map((v) => v / usual);
    };
    const fine = soft(1), wide = soft(12);
    shade = (i) => 0.963 + fine[i] * 0.018 + wide[i] * 0.01;
  } else shade = () => 0.927 + rand() * 0.075;
  for (let i = 0; i < side * side; i++) {
    const v = shade(i) * 255;
    picture.data.set([v, v * 0.985, v * 0.955, 255], i * 4);
  }
  paper.putImageData(picture, 0, 0);
  return sheet;
}
function applyParchmentFinish(ctx, { width, height }, grain) {
  if (grain === "light" || grain === "strong") {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = ctx.createPattern(grainSheet(grain), "repeat");
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  const reach = Math.hypot(width, height) / 2;
  const vignette = ctx.createRadialGradient(width / 2, height / 2, reach * 0.5, width / 2, height / 2, reach * 1.05);
  vignette.addColorStop(0, withAlpha(ART.ink, 0));
  vignette.addColorStop(1, withAlpha(ART.ink, 0.25));
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

// The browser window the map is in: Foundry's own, or that of the popped out map
const mapDocument = () => panel?.ownerDocument ?? document;
const isMakingScene = () => !!panel?.querySelector(".ghm-create")?.disabled;

let mapWindow = null;   // the Foundry window, kept after closing so it opens in the same place again
let panel = null;       // the window's content
let map = null;
let resizeObserver = null;
let baseStyle = null;   // the map style used by the window
let lastFrame = null;   // the most recently placed scene frame
let searchCache = null; // the loaded list of searchable places
const windowState = { sceneBar: false, stylePanel: false, sceneName: "" };   // kept while the window reopens
let lastView = null;    // where the map was looking, kept while the window reopens with a new style
const WORLD_CIRCUMFERENCE = 24901;   // miles around Golarion at the equator, the same as the Earth
const AIM_LATITUDE = 85;        // MapLibre's globe cannot be aimed (centred) beyond about this latitude
const CAP_LATITUDE = 85.0511;   // web map tiles contain no data beyond this latitude

// When map data was added: forget what was read from the old files, and show the map
const MapDataWindow = createMapDataWindow((open) => {
  searchCache = searchPointCache = placeTextCache = null;
  if (open) openMap();
  else rebuildMap();
});

/* ---------- Settings ---------- */

// How large the symbols of a terrain are, as chosen in the terrain style window. 1 is the normal size.
const SYMBOL_NAMES = { mountains: "Mountains", hills: "Hills", forest: "Forests", swamp: "Swamps", desert: "Deserts", ice: "Ice" };
const SYMBOL_RANGE = { min: 0.6, max: 2, step: 0.05 };
function symbolSize(terrain) {
  const size = Number(game.settings.get(MODULE_ID, "symbolSizes")?.[terrain]) || 1;
  return Math.max(SYMBOL_RANGE.min, Math.min(SYMBOL_RANGE.max, size));
}

// Whether a terrain gets symbols at all. The switch in the map window turns all of them off together.
const symbolOn = (terrain) => !game.settings.get(MODULE_ID, "symbolsOff")?.[terrain];

// How closely the mountains of a range stand together. 1 is normal; less leaves more open space.
const DENSITY_RANGE = { min: 0.5, max: 1.5, step: 0.05 };
const mountainDensity = () => Math.max(DENSITY_RANGE.min, Math.min(DENSITY_RANGE.max, Number(game.settings.get(MODULE_ID, "mountainDensity")) || 1));

// How mountains fill places too narrow for large peaks. Strict keeps every peak inside its terrain, which makes them tiny.
// The others draw fewer, larger ones that may stand a little over the edge: "share" of a peak must be on mountain
// ground, and "gap" is the space between them.
const NARROW_RANGES = {
  strict: null,
  moderate: { sizes: [0.21, 0.17, 0.13, 0.1, 0.08], share: 0.6, gap: 0.7 },
  bold: { sizes: [0.3, 0.25, 0.2, 0.16, 0.13, 0.1, 0.08], share: 0.42, gap: 0.8 }
};
const NARROW_NAMES = { strict: "Strict", moderate: "Moderate", bold: "Bold" };
const narrowRanges = () => { const choice = game.settings.get(MODULE_ID, "narrowRanges"); return choice in NARROW_RANGES ? choice : "moderate"; };
// A narrow strip of mountains, filled as chosen
function drawNarrowExample(canvas, choice, shown, look) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const middle = (x) => height * 0.62 + 12 * Math.sin(x / 45);
  ctx.fillStyle = ART.land;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  for (let x = 0; x <= width; x += 5) ctx.lineTo(x, middle(x) - 12);
  for (let x = width; x >= 0; x -= 5) ctx.lineTo(x, middle(x) + 12);
  ctx.fillStyle = ART.tints.mountains;
  ctx.fill();
  if (!shown) return;
  const kind = SCATTER_KINDS.find((k) => k.terrain === "mountains");
  const tall = { strict: 15, moderate: 32, bold: 48 }[choice];
  ctx.strokeStyle = ART.lines.mountains ?? ART.ink;
  ctx.lineWidth = choice === "strict" ? 1 : 1.6;
  ctx.lineJoin = ctx.lineCap = "round";
  const rand = seededRandom(5);
  for (let x = tall * 0.7; x < width; x += tall * (1.05 + rand() * 0.35)) kind.draw(ctx, x, middle(x) + 8, tall * (0.85 + rand() * 0.3), seededRandom(Math.round(x)), look);
}

// How far trees may stand over the edge of a wood, onto plain land and hills: the middle of a tree at most this far
// outside, in tree heights. Strict keeps every tree completely inside, which leaves a bare rim.
const WOOD_EDGES = { strict: null, moderate: 0, bold: 0.45 };
const woodEdges = () => { const choice = game.settings.get(MODULE_ID, "forestEdges"); return choice in WOOD_EDGES ? choice : "moderate"; };
// The lower edge of a wood, with trees as chosen
function drawWoodExample(canvas, choice, shown) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const edge = (x) => height * 0.55 + 8 * Math.sin(x / 38);
  ctx.fillStyle = ART.land;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= width; x += 5) ctx.lineTo(x, edge(x));
  ctx.lineTo(width, 0);
  ctx.fillStyle = ART.tints.forest;
  ctx.fill();
  if (!shown) return;
  const kind = SCATTER_KINDS.find((k) => k.terrain === "forest");
  ctx.strokeStyle = ART.lines.forest ?? ART.ink;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = ctx.lineCap = "round";
  const rand = seededRandom(11);
  const lowest = { strict: -5, moderate: 14, bold: 28 }[choice];   // where the foot of the front row stands, below the edge
  for (let row = 5; row >= 0; row--) {
    for (let x = (row % 2) * 12 - 4; x < width + 12; x += 21 + rand() * 6) kind.draw(ctx, x, edge(x) + lowest - row * 17 + rand() * 4, 30 + rand() * 6, seededRandom(Math.round(x * 5 + row)), { inside: row > 0 });
  }
}

// How many fine lines follow the coast
const SHORE_RANGE = { min: 1, max: 5, step: 1 };
const shoreCount = () => Math.max(SHORE_RANGE.min, Math.min(SHORE_RANGE.max, Math.round(Number(game.settings.get(MODULE_ID, "shoreCount"))) || 3));
function drawShoreExample(ctx, width, height, count, shadow) {
  ctx.fillStyle = shoreColours().water;
  ctx.fillRect(0, 0, width, height);
  const coast = (away) => {
    ctx.beginPath();
    for (let x = -10; x <= width + 10; x += 5) ctx.lineTo(x, height * 0.72 - away + 9 * Math.sin(x / 26) + 4 * Math.sin(x / 9));
  };
  ctx.strokeStyle = shoreColours().ink;
  ctx.lineWidth = 1.6;
  for (let k = 1; k <= count; k++) {
    coast(k * 10);
    ctx.globalAlpha = 0.7 * (1 - (k - 1) / (count + 0.5));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  coast(0);
  ctx.strokeStyle = ART.ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.lineTo(width + 10, height);
  ctx.lineTo(-10, height);
  ctx.fillStyle = ART.land;
  ctx.fill();
  if (!shadow) return;
  ctx.save();
  ctx.clip();
  coast(0);
  ctx.strokeStyle = withAlpha(shoreColours().shade, 0.07);
  for (let wide = 4; wide <= 28; wide += 4) {
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  ctx.restore();
}

// Three terrains side by side, faded as chosen
function drawBlendExample(canvas, choice) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const half = (BLENDS[choice] * 130) / 2 / width;   // as if a hex were 130 pixels wide
  const colours = [ART.tints.forest, ART.land, ART.tints.mountains];
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  for (const [i, at] of [1 / 3, 2 / 3].entries()) {
    gradient.addColorStop(at - half, colours[i]);
    gradient.addColorStop(at + half, colours[i + 1]);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

// The percentage sliders run from -20 to 20 with 100% in the middle, though they reach further up than down
const SLIDER_REACH = 20;
const sliderRange = (name) => (name === "density" ? DENSITY_RANGE : SYMBOL_RANGE);
const toSlider = ({ min, max }, value) => (SLIDER_REACH * (value - 1)) / (value < 1 ? 1 - min : max - 1);
const fromSlider = ({ min, max }, place) => Math.round((1 + (place / SLIDER_REACH) * (place < 0 ? 1 - min : max - 1)) * 1000) / 1000;
const sliderValue = (input) => fromSlider(sliderRange(input.name), Number(input.value));

// The switches in the window below and the settings they belong to
const SYMBOL_SWITCHES = { round: "roundPeaks", snow: "snowPeaks", hatch: "hatchPeaks", shadow: "shoreShadow", rivers: "riverShadow", shore: "shoreLines" };

// The window behind the "Adjust Terrain Style" button in the export window: a size for each kind of symbol, with an example
class TerrainSymbolSettings extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "golarion-hexmap-symbols",
    tag: "form",
    window: { title: "Golarion Hex Map: Terrain Style", icon: "fa-solid fa-mountain", contentClasses: ["standard-form"] },
    position: { width: 560 },
    form: { handler: TerrainSymbolSettings.#save, closeOnSubmit: true },
    actions: { reset: TerrainSymbolSettings.#reset }
  };

  async _renderHTML() {
    const sliders = Object.entries(SYMBOL_NAMES).map(([terrain, name]) => [terrain, name, SYMBOL_RANGE, symbolSize(terrain)]);
    sliders.splice(1, 0, ["density", "Mountain density", DENSITY_RANGE, mountainDensity()]);
    sliders.push(["shoreCount", "Number of shore lines", SHORE_RANGE, shoreCount()]);
    const rows = sliders.map(([terrain, name, limits, size]) => {
      const percent = terrain !== "shoreCount";
      const range = percent ? { min: -SLIDER_REACH, max: SLIDER_REACH, step: 0.5 } : limits;
      const value = percent ? toSlider(limits, size) : size;
      const row = document.createElement("div");
      row.className = "form-group";
      row.innerHTML = `<label for="ghm-size-${terrain}">${name}</label>
        <div class="form-fields ghm-example-row">
          <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="${terrain}"></canvas>
          <input type="range" id="ghm-size-${terrain}" name="${terrain}" min="${range.min}" max="${range.max}" step="${range.step}">
          <output></output>
        </div>`;
      row.querySelector("input").value = value;
      if (SYMBOL_NAMES[terrain]) {
        const box = document.createElement("input");
        box.type = "checkbox";
        box.name = `show-${terrain}`;
        box.checked = symbolOn(terrain);
        box.ariaLabel = box.title = `Draw symbols: ${name}`;
        row.querySelector(".form-fields").prepend(box);
      }
      return row;
    });
    const switches = (title, boxes) => {
      const row = document.createElement("div");
      row.className = "form-group";
      row.innerHTML = `<label>${title}</label><div class="form-fields ghm-switches">${boxes.map(([name, text]) => `<label class="checkbox"><input type="checkbox" name="${name}"> ${text}</label>`).join("")}</div>`;
      for (const [name] of boxes) row.querySelector(`[name="${name}"]`).checked = game.settings.get(MODULE_ID, SYMBOL_SWITCHES[name]);
      return row;
    };
    rows.splice(rows.length - 1, 0, switches("Coast and rivers", [["shadow", "Coast shadow"], ["rivers", "River shadow"], ["shore", "Shore lines"]]));
    rows.splice(2, 0, switches("Mountain style", [["round", "Rounded tops"], ["snow", "Snow"], ["hatch", "Hatched shading"]]));
    const narrow = document.createElement("div");
    narrow.className = "form-group";
    narrow.innerHTML = `<label for="ghm-narrow-ranges">Narrow mountain ranges</label>
      <div class="form-fields ghm-example-row">
        <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="narrow"></canvas>
        <select id="ghm-narrow-ranges" name="narrow">${Object.entries(NARROW_NAMES).map(([id, name]) => `<option value="${id}">${name}</option>`).join("")}</select>
      </div>
      <p class="hint">Strict keeps every peak inside the mountains. Moderate and Bold draw fewer, larger peaks that may stand a little over the edge.</p>`;
    narrow.querySelector("select").value = narrowRanges();
    rows.splice(2, 0, narrow);
    const wood = document.createElement("div");
    wood.className = "form-group";
    wood.innerHTML = `<label for="ghm-forest-edges">Forest edges</label>
      <div class="form-fields ghm-example-row">
        <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="wood"></canvas>
        <select id="ghm-forest-edges" name="wood">${Object.entries(NARROW_NAMES).map(([id, name]) => `<option value="${id}">${name}</option>`).join("")}</select>
      </div>
      <p class="hint">Strict keeps every tree inside the forest. With Moderate and Bold, trees may stand a little over the edge.</p>`;
    wood.querySelector("select").value = woodEdges();
    rows.splice(rows.findIndex((row) => row.querySelector('[data-terrain="forest"]')) + 1, 0, wood);
    const blend = document.createElement("div");
    blend.className = "form-group";
    blend.innerHTML = `<label for="ghm-terrain-blend">Blend terrain colors</label>
      <div class="form-fields ghm-example-row">
        <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="blend"></canvas>
        <select id="ghm-terrain-blend" name="blend">${Object.entries(BLEND_NAMES).map(([id, name]) => `<option value="${id}">${name}</option>`).join("")}</select>
      </div>
      <p class="hint">For finished hex maps. Coasts, rivers, roads and borders stay sharp.</p>`;
    blend.querySelector("select").value = terrainBlend();
    rows.unshift(blend);
    const footer = document.createElement("footer");
    footer.className = "form-footer";
    footer.innerHTML = `<button type="button" data-action="reset"><i class="fa-solid fa-arrow-rotate-left"></i> Use Defaults</button>
      <button type="submit"><i class="fa-solid fa-floppy-disk"></i> Save Changes</button>`;
    return [...rows, footer];
  }

  _replaceHTML(parts, content) {
    content.replaceChildren(...parts);
    content.addEventListener("input", () => this.#showExamples());
    this.#showExamples();
  }

  // Draws each symbol at the size its slider stands at, in the colors of the current scheme
  #showExamples() {
    const { elements } = this.form;
    for (const canvas of this.form.querySelectorAll(".ghm-symbol-example")) {
      const { terrain } = canvas.dataset;
      if (terrain === "blend") {
        drawBlendExample(canvas, elements.blend.value);
        continue;
      }
      if (terrain === "wood") {
        const shown = elements["show-forest"].checked;
        elements.wood.disabled = !shown;
        drawWoodExample(canvas, elements.wood.value, shown);
        continue;
      }
      if (terrain === "narrow") {
        const shown = elements["show-mountains"].checked;
        elements.narrow.disabled = !shown;
        drawNarrowExample(canvas, elements.narrow.value, shown, { snow: 0, round: elements.round.checked, hatch: elements.hatch.checked });
        continue;
      }
      const size = terrain === "shoreCount" ? Number(elements[terrain].value) : sliderValue(elements[terrain]);
      const shownSize = terrain === "shoreCount" ? String(size) : `${Math.round(size * 100)}%`;
      canvas.parentElement.querySelector("output").textContent = shownSize;
      elements[terrain].setAttribute("aria-valuetext", shownSize);
      const ctx = canvas.getContext("2d");
      if (terrain === "shoreCount") {
        elements[terrain].disabled = !elements.shore.checked;
        drawShoreExample(ctx, canvas.width, canvas.height, elements.shore.checked ? size : 0, elements.shadow.checked);
        continue;
      }
      const ground = terrain === "density" ? "mountains" : terrain;
      const kind = SCATTER_KINDS.find((k) => k.terrain === ground);
      ctx.fillStyle = ART.tints[ground] ?? ART.land;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const shown = elements[`show-${ground}`].checked;
      elements[terrain].disabled = !shown;
      if (ground === "mountains") for (const name of ["round", "snow", "hatch"]) elements[name].disabled = !shown;
      if (!shown) continue;
      ctx.strokeStyle = ART.lines[ground] ?? ART.ink;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = ctx.lineCap = "round";
      const look = ground === "mountains" ? { snow: snowCover(1, 45, elements.snow.checked), round: elements.round.checked, hatch: elements.hatch.checked } : undefined;
      if (terrain === "density") {   // a small range
        const rand = seededRandom(8);
        const step = 46 / size;
        for (let y = 40; y < canvas.height + 30; y += step * 0.75) {
          for (let x = rand() * step - 10; x < canvas.width + 20; x += step * (0.8 + rand() * 0.4)) kind.draw(ctx, x, y + rand() * 8, 30 + rand() * 14, seededRandom(Math.round(x * 7 + y)), look);
        }
        continue;
      }
      const height = (terrain === "mountains" ? 50 : terrain === "forest" ? 34 : 18) * size;
      const middle = canvas.height / 2 + height * (0.5 - (kind.foot ?? 0) / 2);
      for (const [k, x] of [0.2, 0.5, 0.8].entries()) kind.draw(ctx, canvas.width * x, middle, height, seededRandom(40 + k), look);
    }
  }

  // Only moves the sliders; nothing changes until they are saved
  static #reset() {
    for (const name of [...Object.keys(SYMBOL_NAMES), "density"]) this.form.elements[name].value = 0;   // 100%
    for (const terrain of Object.keys(SYMBOL_NAMES)) this.form.elements[`show-${terrain}`].checked = true;
    this.form.elements.shoreCount.value = 3;
    this.form.elements.narrow.value = game.settings.settings.get(`${MODULE_ID}.narrowRanges`).default;
    this.form.elements.wood.value = game.settings.settings.get(`${MODULE_ID}.forestEdges`).default;
    this.form.elements.blend.value = game.settings.settings.get(`${MODULE_ID}.terrainBlend`).default;
    for (const [name, setting] of Object.entries(SYMBOL_SWITCHES)) this.form.elements[name].checked = game.settings.settings.get(`${MODULE_ID}.${setting}`).default;
    this.#showExamples();
  }

  static async #save(event, form) {
    const sizes = Object.fromEntries(Object.keys(SYMBOL_NAMES).map((terrain) => [terrain, sliderValue(form.elements[terrain])]));
    await game.settings.set(MODULE_ID, "symbolSizes", sizes);
    await game.settings.set(MODULE_ID, "symbolsOff", Object.fromEntries(Object.keys(SYMBOL_NAMES).filter((terrain) => !form.elements[`show-${terrain}`].checked).map((terrain) => [terrain, true])));
    await game.settings.set(MODULE_ID, "mountainDensity", sliderValue(form.elements.density));
    await game.settings.set(MODULE_ID, "narrowRanges", form.elements.narrow.value);
    await game.settings.set(MODULE_ID, "forestEdges", form.elements.wood.value);
    await game.settings.set(MODULE_ID, "terrainBlend", form.elements.blend.value);
    await game.settings.set(MODULE_ID, "shoreCount", Number(form.elements.shoreCount.value));
    for (const [name, setting] of Object.entries(SYMBOL_SWITCHES)) await game.settings.set(MODULE_ID, setting, form.elements[name].checked);
    await this.onSaved?.();
  }
}

// The size of pins, the size of names, and the font of labels in finished hex maps. The map window always has the wiki's sizes.
const MARK_RANGE = { min: 0.5, max: 3, step: 0.05 };
function markLook() {
  const size = (key) => Math.max(MARK_RANGE.min, Math.min(MARK_RANGE.max, Number(game.settings.get(MODULE_ID, key)) || 1));
  return { exportIconScale: size("exportIconScale"), exportTextScale: size("exportTextScale"), labelFont: String(game.settings.get(MODULE_ID, "labelFont") || "Signika"), adjustLabels: !!game.settings.get(MODULE_ID, "adjustLabels") };
}

// Puts every setting of the module back to its default. What is not a choice stays: which map data was offered.
async function restoreDefaults() {
  const own = [...game.settings.settings.values()].filter(({ namespace, key }) => namespace === MODULE_ID && key !== "dataOffered");
  for (const { key, default: usual } of own) {
    const value = foundry.utils.deepClone(usual);
    if (JSON.stringify(game.settings.get(MODULE_ID, key)) !== JSON.stringify(value)) await game.settings.set(MODULE_ID, key, value);
  }
  // Windows that are open still show the old choices, and saving them would bring those back
  const { instances } = foundry.applications;
  await instances.get("golarion-hexmap-symbols")?.close();
  if (instances.get("settings-config")?.rendered) await instances.get("settings-config").render({ force: true });
  rebuildMap();
}

// The button in the module's settings. Foundry opens a window for each such button, and this one is only a question.
class RestoreDefaults extends foundry.applications.api.ApplicationV2 {
  async render() {
    const sure = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Golarion Hex Map: Restore Default Settings", icon: "fa-solid fa-arrow-rotate-left" },
      content: `<p>Put all settings of Golarion Hex Map back to their defaults?</p>
        <p>This includes your choices in the map window, "Add to the map" and "Terrain Style", and your own Custom colors.
        Your hex maps and the downloaded map data stay as they are.</p>`,
      yes: { label: "Restore Defaults", icon: "fa-solid fa-arrow-rotate-left" }, no: { label: "Cancel" }
    });
    if (!sure) return this;
    try {
      await restoreDefaults();
      ui.notifications.info("Golarion Hex Map: all settings are back to their defaults.");
    } catch (error) {
      console.error("Golarion Hex Map | could not restore the defaults:", error);
      ui.notifications.error(`Golarion Hex Map: not all settings could be put back: ${error?.message ?? error}`);
    }
    return this;
  }
}

const DEFAULT_SCENE_NAME = "Golarion Hex Map";   // for a scene without a name of its own
// In the world's own folder, beside the pictures Foundry keeps there, so a backup of the world has the hex maps too.
// "assets/golarion-hex-maps" until 2026-12-24.
const defaultSceneFolder = () => `worlds/${game.world.id}/assets/golarion-hex-maps`;
// The chosen folder for scene images, without stray slashes and without steps out of the data folder
function sceneFolder() {
  const parts = String(game.settings.get(MODULE_ID, "sceneFolder") ?? "").split(/[\\/]+/).map((part) => part.trim());
  return parts.filter((part) => part && part !== "." && part !== "..").join("/") || defaultSceneFolder();
}

Hooks.once("init", () => {
  const add = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: !!data.name, ...data });
  // Shows a changed setting at once if the map is open
  const onChange = foundry.utils.debounce(() => {
    searchCache = null;
    rebuildMap();
  }, 200);

  /* Shown in Foundry's settings, in this order. What the map window or the export window has a control for is not repeated here. */
  add("hexOrientation", {
    name: "Hex direction", type: String, default: "pointy", onChange,
    hint: "Which way the hexes of new hex maps point.",
    choices: { pointy: "Points up (hexes in rows)", flat: "Flat side up (hexes in columns)" }
  });
  add("hexOffset", {
    name: "First row or column", type: String, default: "odd", onChange,
    hint: "Whether the first row (or column) starts with a whole or a half hex. The frame on the map shows the result, and the new hex map is set up to match.",
    // The saved values keep their old names, so saved settings still give the same layout
    choices: { odd: "Starts with a whole hex", even: "Starts with a half hex" }
  });
  add("sceneFolder", {
    name: "Folder for hex map images", type: String, default: defaultSceneFolder(), filePicker: "folder",
    hint: `Where the images of new hex maps are saved, inside Foundry's data folder. The folder is made if it does not exist. Hex maps you already have keep their images where they are. Leave it empty to use this world's own folder, "${defaultSceneFolder()}", which is part of Foundry's backups of the world.`
  });
  add("supersample", {
    name: "Edge smoothing", type: Number, default: 2,
    hint: "How finely a hex map is drawn before it is reduced to its final size. Lower it if making a hex map is slow or runs out of memory.",
    choices: { 1: "Off (fastest)", 1.5: "Medium", 2: "Full (recommended)" }
  });
  game.settings.registerMenu(MODULE_ID, "mapData", {
    name: "Map data", label: "Map Data", icon: "fa-solid fa-download", type: MapDataWindow, restricted: true,
    hint: "Download the Pathfinder Wiki's map and add it to the module, or see whether anything is missing."
  });
  game.settings.registerMenu(MODULE_ID, "restoreDefaults", {
    name: "Restore default settings", label: "Restore Default Settings", icon: "fa-solid fa-arrow-rotate-left", type: RestoreDefaults, restricted: true,
    hint: "Put all settings of this module back to their defaults, also those in its other windows. Your hex maps and the map data stay as they are."
  });
  add("dataOffered", { type: String, default: "" });   // the version of the map data the download was offered for
  /* In the terrain style window, which opens from the export window. They only count for finished hex maps. */
  add("terrainBlend", { type: String, default: "narrow" });
  add("symbolsOff", { type: Object, default: {} });
  add("symbolSizes", { type: Object, default: {} });
  add("mountainDensity", { type: Number, default: 1 });
  add("forestEdges", { type: String, default: "moderate" });
  add("narrowRanges", { type: String, default: "moderate" });
  add("roundPeaks", { type: Boolean, default: false });
  add("hatchPeaks", { type: Boolean, default: false });
  add("snowPeaks", { type: Boolean, default: true });
  add("shoreLines", { type: Boolean, default: true });
  add("shoreShadow", { type: Boolean, default: true });
  add("riverShadow", { type: Boolean, default: true });
  add("shoreCount", { type: Number, default: 3 });

  /* Set in the map window or the "Add to the map" window */
  add("exportIconScale", { type: Number, default: 1 });
  add("adjustLabels", { type: Boolean, default: false });
  add("exportTextScale", { type: Number, default: 1 });
  add("labelFont", { type: String, default: "Signika" });
  add("paperGrain", { type: Boolean, default: false });   // from before there were two kinds of grain
  add("grain", { type: String, default: "" });
  add("imageQuality", { type: Number, default: 0.9 });
  add("hexMiles", { type: Number, default: 12 });
  add("hexPixels", { type: Number, default: 200 });
  add("hexesWide", { type: Number, default: 20 });
  add("hexesHigh", { type: Number, default: 15 });
  add("timeIndex", { type: Number, default: 0 });
  add("mapStyle", { type: String, default: DEFAULT_STYLE });
  add("customColours", { type: String, default: "" });
  add("scatterSymbols", { type: Boolean, default: true });
  for (const { setting } of GROUND_SWITCHES) add(setting, { type: Boolean, default: true });
  add("pinColour", { type: String, default: "white" });
  add("labelColour", { type: String, default: "" });
  add("exportChoices", { type: String, default: "{}" });
  // Where the map window was last, and how large. Each browser keeps its own.
  add("windowPosition", { scope: "client", type: Object, default: {} });
});

// A button in the Tiles tools that shows or hides the map labels layer (Game Master only)
Hooks.on("getSceneControlButtons", (controls) => {
  try {
    const layer = controls.tiles ?? controls.notes;
    if (!layer?.tools) return;
    layer.tools.ghmLabels = {
      name: "ghmLabels", title: "Show or hide map labels", icon: "fa-solid fa-font", button: true,
      visible: game.user.isGM, order: Object.keys(layer.tools).length, onChange: () => toggleMapLabels()
    };
  } catch (error) {
    console.warn("Golarion Hex Map | could not add the labels button:", error);
  }
});

Hooks.once("ready", () => {
  offerMapData(MapDataWindow);
  const mod = game.modules.get(MODULE_ID);
  mod.api = {
    // Checks whether the places in the map window can be found in the place information files
    checkData: async () => {
      if (!map) return "Open the map window first.";
      const text = await loadPlaceText();
      let features = map.querySourceFeatures("golarion", { sourceLayer: "locations" });
      if (!features.length) {
        // Nothing is loaded here, so look at the Inner Sea for a moment
        map.jumpTo({ center: [-7.9, 43.5], zoom: 6 });
        await new Promise((resolve) => { const timer = setTimeout(resolve, 15000); map.once("idle", () => { clearTimeout(timer); resolve(); }); });
        features = map.querySourceFeatures("golarion", { sourceLayer: "locations" });
      }
      const keys = text ? [...text.keys()] : [];
      const sources = { fid: [], id: [], featureId: [] };
      for (const feature of features) {
        for (const { source, value } of candidateIds(feature)) sources[source].push(value);
      }
      const summary = {};
      for (const [source, values] of Object.entries(sources)) {
        const unique = [...new Set(values)];
        summary[source] = {
          distinct: unique.length,
          foundInPlaceFiles: unique.filter((v) => lookupPlaceEntry(text, v) !== undefined).length,
          samples: unique.slice(0, 4)
        };
      }
      // For several places: the ids the map gives them, and the key the same place has in the files (found by name)
      const pairs = [];
      for (const feature of features) {
        if (pairs.length >= 8) break;
        const position = firstPoint(feature.geometry?.coordinates);
        if (!position || !text) continue;
        const info = await resolvePlaceInfo(text, { fid: NaN, ids: [], lon: position[0], lat: position[1], label: feature.properties?.label });
        if (info?.key === undefined) continue;
        pairs.push({
          name: info.name, keyInFiles: info.key,
          mapIds: Object.fromEntries(candidateIds(feature).map(({ source, value }) => [source, value])),
          anIdEqualsKey: candidateIds(feature).some(({ value }) => value === info.key)
        });
      }
      // Every property the places carry, with a few example values, so any id under another name shows up
      const names = {};
      for (const feature of features) {
        for (const [name, value] of Object.entries(feature.properties ?? {})) {
          const entry = (names[name] ??= { type: typeof value, examples: [] });
          if (entry.examples.length < 3 && !entry.examples.includes(String(value).slice(0, 40))) entry.examples.push(String(value).slice(0, 40));
        }
      }
      const result = {
        placeFilesLoaded: !!text, entriesInPlaceFiles: keys.length, placesInView: features.length,
        byKindOfId: summary, pairs: pairs.map((p) => ({ name: p.name, keyInFiles: p.keyInFiles, mapIds: p.mapIds, anIdEqualsKey: p.anIdEqualsKey })),
        samplePlaceFileKeys: keys.slice(0, 4), largestPlaceFileKey: keys.length ? Math.max(...keys) : null,
        propertiesOnPlaces: names,
        firstFeatureId: features[0] ? { value: String(features[0].id), type: typeof features[0].id } : null,
        firstPlaceProperties: features[0] ? { ...features[0].properties } : null
      };
      // One line of plain text, so it can be copied whole
      console.log("Golarion Hex Map | checkData: " + JSON.stringify(result, (key, value) => (typeof value === "bigint" ? Number(value) : value)));
      return result;
    },
    // Looks at the places the visible map window can see, to check that reading them works
    debugPlaces: () => {
      if (!map) return "Open the map window first.";
      const found = map.querySourceFeatures("golarion", { sourceLayer: "locations" });
      const first = found[0];
      const result = {
        placesInView: found.length,
        firstProperties: first ? { ...first.properties } : null,
        geometryType: first?.geometry?.type,
        coordinatesAreArray: Array.isArray(first?.geometry?.coordinates),
        layersUsingPlaces: (map.getStyle().layers ?? []).filter((l) => l["source-layer"] === "locations").map((l) => l.id)
      };
      console.log("Golarion Hex Map | debugPlaces:", result);
      return result;
    },
    toggleMapLabels,
    openMap,
    closeMap,
    // Attaches an already-saved image to an existing scene (by name or id)
    // Creates a scene from the last placed frame using an image you copied into Foundry's data folder yourself
    createSceneFromImage: async (name, imagePath) => {
      if (!lastFrame) throw new Error("Place the hex map frame in the map window first.");
      return buildScene(lastFrame, name, imagePath);
    },
    attachBackground: async (sceneNameOrId, imagePath) => {
      const scene = game.scenes.get(sceneNameOrId) ?? game.scenes.getName(sceneNameOrId);
      if (!scene) throw new Error(`No hex map found called "${sceneNameOrId}".`);
      await setSceneBackground(scene, imagePath);
      return scene;
    }
  };
  console.log("Golarion Hex Map | ready. Open the map with the Golarion Map button in the Scenes tab, or run: game.modules.get('golarion-hexmap').api.openMap()");
});

/* ---------- Button in the Scenes sidebar tab ---------- */

Hooks.on("renderSceneDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".ghm-open-button")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghm-open-button";
  button.innerHTML = '<i class="fa-solid fa-map"></i> Golarion Map';
  button.addEventListener("click", () => openMap());
  const target =
    root.querySelector(".header-actions") ??
    root.querySelector(".directory-header") ??
    root.querySelector("header");
  if (target) target.appendChild(button);
});

/* ---------- Map window ---------- */

/* ---------- Scene frame and hex grid maths ---------- */

const DEG = Math.PI / 180;

// Checks which of the downloaded icon sheet and font files are in the module folder.
async function wikiAssetsAvailable(spriteJsonUrl, fontUrl) {
  const check = async (url) => {
    try {
      return (await fetch(url)).ok;
    } catch (error) {
      return false;
    }
  };
  const [sprites, fonts] = await Promise.all([check(spriteJsonUrl), check(fontUrl)]);
  return { sprites, fonts };
}

// MapLibre only keeps the data of a map layer if some style layer uses it. Names and places are
// read from the map's data but drawn separately, so add invisible layers that make it keep them.
function harvestLayers(sourceLayers) {
  return sourceLayers.map(([layer, type]) => (type === "line"
    ? { id: `ghm-harvest-${layer}`, type: "line", source: "golarion", "source-layer": layer, paint: { "line-opacity": 0, "line-width": 1 } }
    : { id: `ghm-harvest-${layer}`, type: "circle", source: "golarion", "source-layer": layer, paint: { "circle-opacity": 0, "circle-radius": 1 } }));
}
const HARVESTED_SOURCE_LAYERS = [
  ["locations", "circle"], ["labels", "circle"], ["line-labels", "line"],
  ["nation-labels", "circle"], ["province-labels", "circle"], ["subregion-labels", "circle"], ["region-labels", "circle"]
];

// Point reached by travelling a distance (in miles) from a start point on a given compass bearing.
function destinationPoint([lon, lat], bearingDeg, miles, radius) {
  const delta = miles / radius;
  const theta = bearingDeg * DEG;
  const phi1 = lat * DEG;
  const lam1 = lon * DEG;
  const sinPhi2 = Math.sin(phi1) * Math.cos(delta) + Math.cos(phi1) * Math.sin(delta) * Math.cos(theta);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));
  const lam2 = lam1 + Math.atan2(Math.sin(theta) * Math.sin(delta) * Math.cos(phi1), Math.cos(delta) - Math.sin(phi1) * sinPhi2);
  return [lam2 / DEG, phi2 / DEG];
}

// Compass bearing you would set off on to get from the first point to the second.
function initialBearing([lon1, lat1], [lon2, lat2]) {
  const phi1 = lat1 * DEG;
  const phi2 = lat2 * DEG;
  const dLam = (lon2 - lon1) * DEG;
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return ((Math.atan2(y, x) / DEG) + 360) % 360;
}

// Cuts a polygon down to the part inside a rectangle that runs from 0, 0 to width, height
function clipPolygon(points, width, height) {
  const planes = [
    { inside: (p) => p[0] >= 0, cut: (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[0] <= width, cut: (a, b) => [width, a[1] + ((b[1] - a[1]) * (width - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[1] >= 0, cut: (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0] },
    { inside: (p) => p[1] <= height, cut: (a, b) => [a[0] + ((b[0] - a[0]) * (height - a[1])) / (b[1] - a[1]), height] }
  ];
  let output = points;
  for (const plane of planes) {
    const input = output;
    output = [];
    for (let i = 0; i < input.length; i++) {
      const current = input[i];
      const previous = input[(i + input.length - 1) % input.length];
      const currentInside = plane.inside(current);
      const previousInside = plane.inside(previous);
      if (currentInside) {
        if (!previousInside) output.push(plane.cut(previous, current));
        output.push(current);
      } else if (previousInside) {
        output.push(plane.cut(previous, current));
      }
    }
    if (!output.length) break;
  }
  return output;
}

function polygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

const NOT_NEEDED = "Cancelled. This drawing is not needed any more.";
const MAX_IMAGE_SIDE = 16383;   // the most a WebP image can have

// The picture is exactly big enough for the chosen number of whole hexes. Every other row
// (or column) is shifted by half a hex, so there is half a hex of extra room for that,
// but only when a shifted row (or column) actually exists.
function imageSize({
  hexPx = game.settings.get(MODULE_ID, "hexPixels"),
  hexesWide = Math.max(1, Math.round(Number(game.settings.get(MODULE_ID, "hexesWide")) || 20)),
  hexesHigh = Math.max(1, Math.round(Number(game.settings.get(MODULE_ID, "hexesHigh")) || 15))
} = {}) {
  const pointy = game.settings.get(MODULE_ID, "hexOrientation") === "pointy";
  const even = game.settings.get(MODULE_ID, "hexOffset") === "even";
  const r = hexPx / Math.sqrt(3);
  const extra = even || (pointy ? hexesHigh : hexesWide) >= 2 ? 0.5 : 0;
  return {
    width: Math.round(pointy ? hexPx * (hexesWide + extra) : r * (1.5 * hexesWide + 0.5)),
    height: Math.round(pointy ? r * (1.5 * hexesHigh + 0.5) : hexPx * (hexesHigh + extra))
  };
}

const savedImageQuality = () => Math.min(1, Math.max(0.5, Number(game.settings.get(MODULE_ID, "imageQuality")) || 0.9));

// About how big the image file will be, until pieces of the map itself can be
// tried. Measured on real maps: bytes for each pixel at some quality settings. Woods and mountains take far more than open sea.
function estimatedMegabytes({ width, height }, { quality, grain, symbols }) {
  const measured = [[0.5, 0.05], [0.8, 0.085], [0.9, 0.125], [1, 0.42]];
  const next = Math.max(1, measured.findIndex(([q]) => q >= quality));
  const [a, b] = [measured[next - 1], measured[next]];
  const bytes = (a[1] + ((b[1] - a[1]) * (quality - a[0])) / (b[0] - a[0])) * (symbols ? 1 : 0.5) * ({ light: 1.25, strong: 2 }[grain] ?? 1);
  const [least, most] = [0.4, 1.4].map((part) => (width * height * bytes * part) / 1048576);
  return least < 0.1 ? `less than ${niceMegabytes(Math.max(0.1, most))} MB` : `about ${niceMegabytes(least)} to ${niceMegabytes(most)} MB`;
}
const niceMegabytes = (size) => (size < 10 ? size.toFixed(size < 0.1 ? 2 : 1) : String(Math.round(size)));

// Works out the square scene area centred on a point, and the hex grid inside it.
// Everything is laid out in image pixels first, then converted back to map positions.
// The image is a patch of the globe seen from above the centre point
// (distances from the center are exact), so it works at any latitude.
function buildFrame(centreLon, centreLat, overrides = {}) {
  centreLat = Math.max(-89.9, Math.min(89.9, centreLat));
  const circumference = WORLD_CIRCUMFERENCE;
  const hexMiles = game.settings.get(MODULE_ID, "hexMiles");
  const hexPx = overrides.hexPx ?? game.settings.get(MODULE_ID, "hexPixels");
  const hexesWide = Math.max(1, Math.round(overrides.hexesWide ?? (Number(game.settings.get(MODULE_ID, "hexesWide")) || 20)));
  const hexesHigh = Math.max(1, Math.round(overrides.hexesHigh ?? (Number(game.settings.get(MODULE_ID, "hexesHigh")) || 15)));
  const pointy = game.settings.get(MODULE_ID, "hexOrientation") === "pointy";
  const even = game.settings.get(MODULE_ID, "hexOffset") === "even";
  const shifted = even ? 0 : 1;   // which rows or columns are moved by half a hex

  const radius = circumference / (2 * Math.PI);
  const flatMiles = hexMiles;                           // hex width, flat to flat, in miles
  const pxPerMile = hexPx / flatMiles;                  // image pixels per true mile

  const r = hexPx / Math.sqrt(3);                       // corner distance from hex centre, in pixels
  const { width, height } = imageSize({ hexPx, hexesWide, hexesHigh });

  const toLonLat = (px, py) => {
    const x = (px - width / 2) / pxPerMile;   // miles east of the centre
    const y = (height / 2 - py) / pxPerMile;  // miles north of the centre
    const distance = Math.hypot(x, y);
    if (distance < 1e-9) return [centreLon, centreLat];
    return destinationPoint([centreLon, centreLat], Math.atan2(x, y) / DEG, distance, radius);
  };
  const zoom = Math.log2((pxPerMile * circumference) / 512);   // a starting guess; corrected while drawing
  const toPixel = (lon, lat) => {
    const phi1 = centreLat * DEG;
    const phi2 = lat * DEG;
    const dLam = (lon - centreLon) * DEG;
    const cosAngle = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLam);
    const miles = Math.acos(Math.max(-1, Math.min(1, cosAngle))) * radius;
    const bearing = initialBearing([centreLon, centreLat], [lon, lat]) * DEG;
    return [width / 2 + miles * pxPerMile * Math.sin(bearing), height / 2 - miles * pxPerMile * Math.cos(bearing)];
  };

  const startAngle = pointy ? 30 : 0;
  const stepX = pointy ? hexPx : 1.5 * r;
  const stepY = pointy ? 1.5 * r : hexPx;
  // Every hex that touches the frame is drawn. Hexes that run past the edge are cut off at it,
  // the way Foundry shows the grid, and are marked as partial.
  const hexFeatures = [];
  const parity = (n) => ((n % 2) + 2) % 2;
  const firstColumn = overrides.skipHexes ? 0 : -1;
  const lastColumn = overrides.skipHexes ? -1 : Math.ceil(width / stepX) + 1;
  for (let i = firstColumn; i <= lastColumn; i++) {
    for (let j = -1; j <= Math.ceil(height / stepY) + 1; j++) {
      let cx;
      let cy;
      if (pointy) {
        cx = hexPx / 2 + hexPx * i + (parity(j) === shifted ? hexPx / 2 : 0);
        cy = r + stepY * j;
      } else {
        cx = r + stepX * i;
        cy = hexPx / 2 + hexPx * j + (parity(i) === shifted ? hexPx / 2 : 0);
      }
      const corners = [];
      for (let k = 0; k < 6; k++) {
        const angle = (startAngle + 60 * k) * DEG;
        corners.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
      }
      const partial = corners.some(([x, y]) => x < -1 || y < -1 || x > width + 1 || y > height + 1);
      const shape = partial ? clipPolygon(corners, width, height) : corners;
      if (shape.length < 3 || polygonArea(shape) < 4) continue;
      const ring = [...shape, shape[0]].map(([x, y]) => toLonLat(x, y));
      hexFeatures.push({ type: "Feature", properties: { partial }, geometry: { type: "Polygon", coordinates: [ring] } });
    }
  }

  // The frame's edges are curved on a globe, so draw them as many short steps
  const steps = 48;
  const outlinePoints = [];
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat((width * i) / steps, 0));
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat(width, (height * i) / steps));
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat(width - (width * i) / steps, height));
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat(0, height - (height * i) / steps));
  outlinePoints.push(outlinePoints[0]);
  const lons = outlinePoints.map((c) => c[0]);
  const lats = outlinePoints.map((c) => c[1]);
  const topLat = Math.max(...lats);
  const bottomLat = Math.min(...lats);

  const farthest = Math.hypot(width / 2, height / 2) / pxPerMile / radius;   // corner distance, in radians
  const distortion = (farthest / Math.sin(farthest) - 1) * 100;
  const accuracy = `True-scale image: distances from the center are exact and the corners are stretched by about ${distortion.toFixed(2)}%.`;

  return {
    pxPerMile, radius, zoom,
    // Whether the frame is so close to a pole that the map cannot draw it as a shape of its own
    polar: (Math.max(topLat, -bottomLat) > 80 || [90, -90].some((pole) => {
      const [x, y] = toPixel(centreLon, pole);
      return Math.sign(pole) === Math.sign(centreLat) && x >= 0 && y >= 0 && x <= width && y <= height;
    })),
    wikiZoom: Math.log2((pxPerMile * Math.cos(centreLat * DEG) * circumference) / 512),
    hexes: { type: "FeatureCollection", features: hexFeatures },
    outline: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: outlinePoints } },
    bounds: [[Math.min(...lons), bottomLat], [Math.max(...lons), topLat]],
    // Values the scene builder needs later
    toLonLat, toPixel, width, height, hexesWide, hexesHigh, hexPx, hexMiles, flatMiles, pointy, even, circumference, centreLon, centreLat,
    shortSummary: `${[width, height].map((side) => (side / pxPerMile).toFixed(side / pxPerMile < 10 ? 1 : 0)).join(" x ")} miles.`,
    summary:
      `Hex map frame: ${hexesWide} x ${hexesHigh} hexes, about ` +
      `${(width / pxPerMile).toFixed(0)} x ${(height / pxPerMile).toFixed(0)} miles, each hex ${flatMiles} miles flat to flat. ` +
      `Center: ${centreLat.toFixed(2)}, ${centreLon.toFixed(2)}. ${accuracy}`
  };
}

// Aims a hidden map at one piece of the frame, and rotates and zooms
// it so the piece lines up exactly with the rest of the image.
function pointHelperAtPiece(helper, frame, cx, cy, viewSize, aim = null) {
  const centre = frame.toLonLat(cx, cy);
  const aimPoint = aim ?? centre;
  const up = frame.toLonLat(cx, cy - frame.pxPerMile);   // one mile "up" the image
  const bearing = initialBearing(centre, up);
  helper.jumpTo({ center: aimPoint, bearing, zoom: frame.zoom });
  const probeMiles = 20;
  const probe = destinationPoint(centre, bearing, probeMiles, frame.radius);
  for (let i = 0; i < 4; i++) {
    const a = helper.project(centre);
    const b = helper.project(probe);
    const measured = Math.hypot(b.x - a.x, b.y - a.y) / probeMiles;
    if (!(measured > 0)) throw new Error("MapLibre could not measure the globe's scale here.");
    const ratio = frame.pxPerMile / measured;
    if (Math.abs(ratio - 1) < 0.0005) break;
    helper.jumpTo({ center: aimPoint, bearing, zoom: helper.getZoom() + Math.log2(ratio) });
  }
  if (helper.getProjection?.()?.type === "globe" && helper.getZoom() > 11) console.warn("Golarion Hex Map | zoom is high enough that the globe may blend into the flat map, which would reduce accuracy.");
  const placed = helper.project(centre);
  if (!aim && (Math.abs(placed.x - viewSize / 2) > 2 || Math.abs(placed.y - viewSize / 2) > 2)) {
    throw new Error("MapLibre could not center the globe on this spot. Try switching the hex map projection to Flat.");
  }
  return placed;
}

// Wraps a MapLibre protocol handler so only a few tile requests run at once. Near the poles
// the map needs a huge number of very narrow tiles, and asking for them all together can
// overwhelm the browser (error ERR_INSUFFICIENT_RESOURCES).
function limitConcurrency(handler, limit = 8) {
  let active = 0;
  const waiting = [];
  const next = () => {
    while (active < limit && waiting.length) {
      const job = waiting.shift();
      active++;
      job();
    }
  };
  return (...args) => new Promise((resolve, reject) => {
    waiting.push(() => {
      if (args[1]?.signal?.aborted) {
        active--;
        reject(new DOMException("Aborted", "AbortError"));
        next();
        return;
      }
      Promise.resolve()
        .then(() => handler(...args))
        .then(resolve, reject)
        .finally(() => { active--; next(); });
    });
    next();
  });
}

// MapLibre only treats a tile as "not there" (rather than broken) when the error has status 404
function markMissingTiles(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error?.message === "Tile not found.") error.status = 404;
      throw error;
    }
  };
}

// Unpacks map data. Since late 2026 the wiki's map tiles are packed as "raw deflate", which the
// file marks as compression 0 (unknown). Compression 1 is none and 2 is gzip.
async function unpackMapData(data, compression) {
  if (compression === 1) return data;
  const format = { 0: "deflate-raw", 2: "gzip" }[compression];
  if (!format) throw new Error(`This map file uses a compression this module cannot read (code ${compression}).`);
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream(format))).arrayBuffer();
}

// The maps that draw unseen. In a browser window that is closed they are never ready, so they are thrown away then,
// which ends whatever waits for them.
const hiddenMaps = new Set();
function hiddenMap(options) {
  const helper = new maplibregl.Map({ interactive: false, attributionControl: false, fadeDuration: 0, ...options });
  hiddenMaps.add(helper);
  return helper;
}
function dropHiddenMap(helper) {
  if (hiddenMaps.delete(helper)) helper.remove();
}

// Waits for something to happen to a hidden map, and does "act" in the same moment
function waitFor(helper, eventName, act = () => {}, milliseconds = 600000) {
  return new Promise((resolve, reject) => {
    const end = (settle, value) => {
      clearTimeout(timer);
      helper.off(eventName, happened);
      helper.off("remove", removed);
      settle(value);
    };
    const happened = () => {
      try { end(resolve, act()); } catch (error) { end(reject, error); }
    };
    const removed = () => end(reject, new Error(NOT_NEEDED));
    const timer = setTimeout(() => end(reject, new Error(`Timed out waiting for the map (${eventName}).`)), milliseconds);
    helper.on(eventName, happened);
    helper.on("remove", removed);
  });
}

// The map data ends at about 85 degrees. Around both poles that edge is ice, so the ice goes on from there. Its colour
// in the file is that of ice over land in the north and ice over the sea in the south.
const capColour = (sign) => (!ART.wiki ? ART.tints.ice : sign > 0 ? "#FDFBF7" : "#DAE7FC");

// Fills the parts of the picture beyond the map data's northern or southern edge. scale is 0.5 for the terrain masks.
function paintPolarCaps(context, frame, colour, scale = 1) {
  for (const sign of [1, -1]) {
    if (sign * frame.centreLat < 60) continue;
    context.save();
    context.fillStyle = colour(sign);
    context.beginPath();
    for (let i = 0; i <= 360; i++) {
      const [x, y] = frame.toPixel(frame.centreLon - 180 + i, sign * CAP_LATITUDE);
      if (i === 0) context.moveTo(x * scale, y * scale);
      else context.lineTo(x * scale, y * scale);
    }
    context.closePath();
    context.fill();
    context.restore();
  }
}

// One mountain range in the north runs into the edge of the map data, and MapLibre would stretch it to a point at the
// pole. This piece of ice covers that, so the range ends in a ragged edge of its own.
function polarIce() {
  const noise = makeNoise(85);
  const edge = [];
  for (let lon = 4; lon <= 36; lon += 0.1) {
    const side = Math.abs(lon - 20) / 11;
    const rough = [[2.5, 0.45], [0.8, 0.2], [0.25, 0.08]].reduce((sum, [size, part]) => sum + noise(lon / size, size * 7) * part, 0);
    edge.push([lon, 84.95 - 0.5 * side ** 3 - rough]);
  }
  return { type: "Feature", properties: { color: "#FDFBF7" }, geometry: { type: "Polygon", coordinates: [[...edge, [36, 90], [4, 90], edge[0]]] } };
}

// The style used to draw a scene image: the window's style without names, place icons and terrain symbols. Names
// and pins become separate items in the scene or are drawn onto the finished picture, as the symbols are.
function buildSceneStyle() {
  const style = JSON.parse(JSON.stringify(baseStyle));
  style.layers = style.layers.filter((layer) => layer.type !== "symbol" && !layer.id.startsWith("locations--")
    && map?.getLayoutProperty(layer.id, "visibility") !== "none")
    .map((layer) => (layer.id === "geometry--fill" ? withGroundFilter(layer) : layer));
  return style;
}

// Copies a drawn piece into the picture. The globe is seen in perspective, so the map shrinks slightly toward
// the edges of a piece and neighbouring pieces would not meet. Each small square is therefore taken from
// exactly where the map shows it.
function drawStraightened(target, drawn, helper, frame, { x0, y0, extent, left, top, scale }) {
  // Copy the piece from the map once, so the squares below do not each have to fetch it again
  const canvas = document.createElement("canvas");
  canvas.width = drawn.width;
  canvas.height = drawn.height;
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(drawn, 0, 0);
  const STEP = 64;
  const MARGIN = 8;   // the squares overlap a little, or hairlines show between them
  const count = Math.ceil(extent / STEP);
  const corners = [];
  for (let row = 0; row <= count; row++) {
    for (let col = 0; col <= count; col++) {
      const point = helper.project(frame.toLonLat(x0 + col * STEP, y0 + row * STEP));
      corners.push([point.x * scale, point.y * scale]);
    }
  }
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const at = row * (count + 1) + col;
      const a = corners[at], b = corners[at + 1], c = corners[at + count + 1], d = corners[at + count + 2];
      const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0], d[0])) - MARGIN);
      const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1], d[1])) - MARGIN);
      const maxX = Math.min(canvas.width, Math.ceil(Math.max(a[0], b[0], c[0], d[0])) + MARGIN);
      const maxY = Math.min(canvas.height, Math.ceil(Math.max(a[1], b[1], c[1], d[1])) + MARGIN);
      if (!(maxX > minX && maxY > minY)) continue;
      // How far one step right and one step down in the picture moves across the drawn piece
      const ux = (b[0] - a[0] + d[0] - c[0]) / 2 / STEP, uy = (b[1] - a[1] + d[1] - c[1]) / 2 / STEP;
      const vx = (c[0] - a[0] + d[0] - b[0]) / 2 / STEP, vy = (c[1] - a[1] + d[1] - b[1]) / 2 / STEP;
      const area = ux * vy - uy * vx;
      if (!(Math.abs(area) > 1e-6)) continue;
      const middle = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];
      const px = left + col * STEP, py = top + row * STEP;
      target.save();
      target.beginPath();
      target.rect(px, py, STEP + 1, STEP + 1);
      target.clip();
      target.translate(px + STEP / 2, py + STEP / 2);
      target.transform(vy / area, -uy / area, -vx / area, ux / area, 0, 0);
      target.translate(-middle[0], -middle[1]);
      target.drawImage(canvas, minX, minY, maxX - minX, maxY - minY, minX, minY, maxX - minX, maxY - minY);
      target.restore();
    }
  }
  canvas.width = 0;   // frees the memory
}

function forgetHiddenMap(keep) {
  dropHiddenMap(keep.helper);
  keep.holder?.remove();
  keep.helper = keep.holder = undefined;
}

// Draws the scene frame into one big image, a piece at a time. options.detail makes a small picture that shows
// everything a picture that many times as large does: the hidden map is as large as for that one, but has fewer pixels.
// options.keep is an object that keeps the hidden map for the next drawing of the same frame, with all it has loaded.
async function renderFrameImage(frame, onProgress, options = {}) {
  const PIECE = 2048;
  const detail = options.detail ?? 1;
  const side = options.side ?? PIECE;
  const close = detail === 1 ? frame : {
    ...frame, zoom: frame.zoom + Math.log2(detail), pxPerMile: frame.pxPerMile * detail, toLonLat: (x, y) => frame.toLonLat(x / detail, y / detail)
  };
  if (frame.width > MAX_IMAGE_SIDE || frame.height > MAX_IMAGE_SIDE) {
    throw new Error(`The picture would be ${frame.width} x ${frame.height} pixels, which is too big to draw. Choose fewer hexes or fewer pixels per hex.`);
  }
  const output = document.createElement("canvas");
  output.width = frame.width;
  output.height = frame.height;
  const context = output.getContext("2d");
  if (!context) throw new Error(`The browser could not make a ${frame.width} x ${frame.height} pixel image.`);

  context.imageSmoothingEnabled = true;
  // Not "medium" or "high": with those, some browsers leave out pieces larger than 2048 pixels without an error.
  // At half size or more, "low" looks the same.
  context.imageSmoothingQuality = "low";
  const supersample = detail > 1 ? 1 : Math.min(2, Math.max(1, Number(game.settings.get(MODULE_ID, "supersample")) || 1));

  const style = buildSceneStyle();
  if (options.terrain) style.layers.push(...codeLayers());
  style.transition = { duration: 0, delay: 0 };
  if (options.onPiece) style.layers.push(...harvestLayers(HARVESTED_SOURCE_LAYERS));
  // Pieces are drawn from the flat map and straightened to true scale afterwards (drawStraightened). The globe
  // is only used where the flat map stretches too much: near the poles, and for frames of very large areas.
  const reach = side / (frame.radius * frame.pxPerMile);   // how far one piece goes around the world
  const farthest = Math.max(Math.abs(frame.bounds[0][1]), Math.abs(frame.bounds[1][1]));
  const onGlobe = (frame.polar || farthest > 75 || reach > 0.15);
  if (onGlobe) style.projection = { type: "globe" };

  const keep = options.keep ?? {};
  if (keep.onGlobe !== onGlobe) forgetHiddenMap(keep);
  const holder = keep.holder ?? document.createElement("div");
  if (!keep.holder) {
    holder.style.cssText = `position:fixed;left:-20000px;top:0;width:${PIECE}px;height:${PIECE}px;pointer-events:none;`;
    mapDocument().body.appendChild(holder);   // a browser window that cannot be seen draws nothing
  }
  let helper = keep.helper;
  Object.assign(keep, { holder, onGlobe });

  const setViewSize = (css, ratio) => {
    holder.style.width = `${css * detail}px`;
    holder.style.height = `${css * detail}px`;
    try { helper.setPixelRatio(ratio / detail); } catch (e) { /* older MapLibre versions */ }
    helper.resize();
    // The map shrinks its picture when the graphics card has no room for it, which would spoil the scene
    if (helper.getCanvas().width < css * 0.9) {
      throw new Error("The graphics card ran out of memory. Close other browser tabs and try again, or set Edge smoothing to Off in the module's settings.");
    }
  };
  const capture = (draw) => {
    const drawn = waitFor(helper, "render", () => draw(helper.getCanvas()));
    helper.triggerRepaint();
    return drawn;
  };
  // True when a whole square lies beyond the map data's edge (nothing to draw there)
  const isCapOnly = (x0, y0, extent) => {
    for (let i = 0; i <= 6; i++) {
      for (let j = 0; j <= 6; j++) {
        const lat = frame.toLonLat(x0 + (extent * i) / 6, y0 + (extent * j) / 6)[1];
        if (Math.abs(lat) < CAP_LATITUDE) return false;
      }
    }
    return true;
  };

  let done = 0;
  // The pieces, smaller at the right and bottom edges where less is needed
  const pieces = [];
  for (let y = 0; y < frame.height; y += side) {
    for (let x = 0; x < frame.width; x += side) pieces.push([x, y, Math.min(side, Math.ceil(Math.max(frame.width - x, frame.height - y) / 256) * 256)]);
  }
  const total = pieces.reduce((sum, [, , extent]) => sum + extent * extent, 0);
  const drawRegion = async (x0, y0, extent) => {
    if (options.unwanted?.()) throw new Error(NOT_NEEDED);
    const cx = x0 + extent / 2;
    const cy = y0 + extent / 2;
    let aim = null;
    let viewCss = extent + 16;   // a little more than the piece, so its edges are complete
    if (!onGlobe) {
      // The flat map grows toward the poles, so look at a little more than the piece itself
      viewCss = Math.ceil(extent * (1.03 + (extent / side) * reach * Math.tan(farthest * DEG)) / 2) * 2 + 16;
    }
    if (onGlobe) {
      if (isCapOnly(x0, y0, extent)) {
        done += extent * extent;
        return;
      }
      // A piece must not reach too far around the globe, or its edges are seen at a slant
      if (extent > 128 && extent > 0.4 * frame.radius * frame.pxPerMile) {
        const half = extent / 2;
        for (const [dx, dy] of [[0, 0], [half, 0], [0, half], [half, half]]) await drawRegion(x0 + dx, y0 + dy, half);
        return;
      }
      const target = frame.toLonLat(cx, cy);
      if (Math.abs(target[1]) > AIM_LATITUDE) {
        // The globe cannot be aimed this far north (or south), so aim at the nearest point it
        // can reach, draw a larger view, and cut the piece we want out of it.
        if (extent > 1024) {
          const half = extent / 2;
          for (const [dx, dy] of [[0, 0], [half, 0], [0, half], [half, half]]) await drawRegion(x0 + dx, y0 + dy, half);
          return;
        }
        aim = [target[0], Math.sign(target[1]) * AIM_LATITUDE];
        const offsetPixels = (Math.abs(target[1]) - AIM_LATITUDE) * DEG * frame.radius * frame.pxPerMile;
        viewCss = Math.ceil(2 * (offsetPixels + extent / 2)) + 32;
        if (viewCss > 6144) throw new Error("Part of this frame is too far beyond 85 degrees latitude to draw.");
      }
    }
    const ratio = Math.max(1, Math.min(supersample, Math.floor(6144 / viewCss)));
    setViewSize(viewCss, ratio);
    onProgress?.("Drawing the map...", done / total);
    pointHelperAtPiece(helper, close, cx * detail, cy * detail, viewCss * detail, aim);
    await waitFor(helper, "idle");
    try {
      options.onPiece?.(helper);
    } catch (error) {
      console.warn("Golarion Hex Map | could not read the places in a piece:", error);
    }
    options.terrain?.addBorders(helper);
    options.terrain?.addFeatures(helper);
    await capture((canvas) => drawStraightened(context, canvas, helper, frame, { x0, y0, extent, left: x0, top: y0, scale: canvas.width / viewCss / detail }));
    if (options.terrain) {
      // The same piece once more, showing terrain codes. Three extra pixels all round, so lines traced in
      // neighbouring pieces meet exactly.
      const size = extent + 6;
      const part = document.createElement("canvas");
      part.width = size;
      part.height = size;
      const target = part.getContext("2d", { willReadFrequently: true });
      target.imageSmoothingEnabled = false;   // colours are codes here, so they must not blend
      setViewSize(viewCss, 1);   // codes need no extra quality, and this is a quarter of the work
      for (const [id, property] of Object.entries(CODE_LAYERS)) helper.setPaintProperty(id, property, 1);
      // The very next picture may not show the codes yet, so wait until the map has finished
      await waitFor(helper, "idle");
      await capture((canvas) => drawStraightened(target, canvas, helper, frame, { x0: x0 - 3, y0: y0 - 3, extent: size, left: 0, top: 0, scale: canvas.width / viewCss / detail }));
      for (const [id, property] of Object.entries(CODE_LAYERS)) helper.setPaintProperty(id, property, 0);
      options.terrain.add(target.getImageData(0, 0, size, size).data, x0 - 3, y0 - 3, size);
    }
    done += extent * extent;
    onProgress?.("Drawing the map...", done / total);
  };

  try {
    if (!helper) {
    helper = keep.helper = hiddenMap({
      container: holder, style, center: frame.toLonLat(0, 0), maxTileCacheZoomLevels: 40, maxTileCacheSize: 400, zoom: close.zoom,
      pixelRatio: supersample / detail, antialias: true, preserveDrawingBuffer: true,
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true }
    });
    installIcons(helper);
    await waitFor(helper, "load");
    }

    for (const piece of pieces) await drawRegion(...piece);
  } finally {
    if (!options.keep) forgetHiddenMap(keep);
  }

  paintPolarCaps(context, frame, capColour);
  options.terrain?.addCaps();
  return output;
}

/* ---------- Scattered trees, mountains and hills (scene images only) ---------- */

// Layers that give each kind of terrain and water a flat colour, to find where they are. They lie unseen on top of
// a scene's layers and are switched on for a second look at each piece.
const CODE_LAYERS = { "ghm-code-water": "background-opacity", "ghm-code-terrain": "fill-opacity", "ghm-code-ice": "fill-opacity" };
function codeLayers() {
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
function terrainCollector(frame) {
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

// How far neighbouring terrains fade into each other, as a part of a hex
const BLENDS = { off: 0, narrow: 0.12, medium: 0.3, wide: 0.6 };
const BLEND_NAMES = { off: "Off (hard edges)", narrow: "Narrow", medium: "Medium", wide: "Wide" };
const terrainBlend = () => { const choice = game.settings.get(MODULE_ID, "terrainBlend"); return choice in BLENDS ? choice : "narrow"; };

// Fades the ground colours of neighbouring terrains into each other. Water, roads, buildings, borders and shores stay
// as they are. The picture may also be a smaller copy of the scene. It is done in squares, to save memory.
async function blendGround(canvas, frame, terrain, choice, onProgress, part = { scale: canvas.width / frame.width, x: 0, y: 0 }) {
  const fade = BLENDS[choice] * frame.hexPx / 2;   // in the pixels of "terrain", which has every second one
  if (!fade) return;
  const { scale } = part;   // the canvas can show a part of the map: from x, y in the frame, at this scale
  const partX = part.x * scale, partY = part.y * scale;
  const { width, height, classes, clear, mixed } = terrain;
  // The colours are averaged in cells, large ones for wide fades, and then blurred three times
  const cell = Math.max(1, Math.floor(fade / 12), Math.floor(0.5 / scale));
  const radius = Math.round(fade / 3.4 / cell);
  if (!radius) return;   // too small to see
  const margin = 3 * radius + 2;

  const colours = new Array(8).fill(null);
  colours[0] = hexToRgb(ART.land);
  for (const { terrain: id, code } of SCATTER_KINDS) colours[code] = hexToRgb(ART.tints[id]);
  const list = colours.filter(Boolean);
  const between = [];
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => between.push([a, b.map((v, k) => v - a[k])])));
  // 2: exactly a ground colour, 1: a mix of two, as on the edge between them, 0: something else
  const known = new Map();
  const groundKind = (r, g, b) => {
    if (list.some((c) => Math.max(Math.abs(r - c[0]), Math.abs(g - c[1]), Math.abs(b - c[2])) < 3)) return 2;
    return between.some(([a, v]) => {
      const t = Math.max(0, Math.min(1, ((r - a[0]) * v[0] + (g - a[1]) * v[1] + (b - a[2]) * v[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1)));
      return Math.hypot(r - a[0] - t * v[0], g - a[1] - t * v[1], b - a[2] - t * v[2]) < 5;
    }) ? 1 : 0;
  };

  const context = canvas.getContext("2d");
  const cellPixels = cell * 2 * scale;   // the size of a cell in the picture
  const across = Math.max(1, Math.min(Math.floor(1024 / cellPixels), Math.ceil(Math.max(canvas.width, canvas.height) / cellPixels) + 1));   // cells per square
  const cellX = Math.floor(partX / cellPixels), cellY = Math.floor(partY / cellPixels);   // the first cell in sight
  const columns = Math.ceil(((canvas.width + partX) / cellPixels - cellX) / across), rows = Math.ceil(((canvas.height + partY) / cellPixels - cellY) / across);
  const side = across + 2 * margin;
  const planes = [0, 1, 2, 3].map(() => new Float32Array(side * side));
  const line = new Float32Array(side);
  const smooth = (plane, start, stride) => {
    for (let k = 0; k < side; k++) line[k] = plane[start + k * stride];
    let sum = 0;
    for (let k = 0; k <= radius; k++) sum += line[k];
    for (let k = 0; k < side; k++) {
      plane[start + k * stride] = sum / (2 * radius + 1);
      sum += (k + radius + 1 < side ? line[k + radius + 1] : 0) - (k - radius >= 0 ? line[k - radius] : 0);
    }
  };
  let rest = performance.now();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (performance.now() - rest > 100) {   // keeps the browser responsive
        onProgress?.("Blending the terrain colors...", (row * columns + column) / (rows * columns));
        await breathe();
        rest = performance.now();
      }
      // The colours of the ground in and around this square; the last plane counts how much ground there is
      const firstX = cellX + column * across - margin, firstY = cellY + row * across - margin;
      for (const plane of planes) plane.fill(0);
      let first = -1, varied = false;
      for (let cy = 0; cy < side; cy++) {
        for (let cx = 0; cx < side; cx++) {
          const x0 = (firstX + cx) * cell, y0 = (firstY + cy) * cell;
          const at = cy * side + cx;
          for (let y = Math.max(0, y0); y < Math.min(height, y0 + cell); y++) {
            for (let x = Math.max(0, x0); x < Math.min(width, x0 + cell); x++) {
              const i = y * width + x;
              const code = classes[i];
              const colour = colours[code];
              if (!colour || mixed[i] || (!code && clear[i])) continue;
              if (first < 0) first = code;
              else if (code !== first) varied = true;
              planes[0][at] += colour[0];
              planes[1][at] += colour[1];
              planes[2][at] += colour[2];
              planes[3][at]++;
            }
          }
        }
      }
      if (!varied) continue;   // one kind of ground only, so nothing to fade
      for (const plane of planes) {
        for (let pass = 0; pass < 3; pass++) {
          for (let k = 0; k < side; k++) smooth(plane, k * side, 1);
          for (let k = 0; k < side; k++) smooth(plane, k, side);
        }
      }
      const left = Math.max(0, Math.round((cellX + column * across) * cellPixels - partX)), top = Math.max(0, Math.round((cellY + row * across) * cellPixels - partY));
      const w = Math.min(canvas.width, Math.round((cellX + (column + 1) * across) * cellPixels - partX)) - left;
      const h = Math.min(canvas.height, Math.round((cellY + (row + 1) * across) * cellPixels - partY)) - top;
      if (w <= 0 || h <= 0) continue;
      const image = context.getImageData(left, top, w, h);
      const { data } = image;
      const [red, green, blue, amount] = planes;
      let lastColour = -1, lastKind = 0;
      for (let y = 0; y < h; y++) {
        const fy = (top + y + 0.5 + partY) / cellPixels - 0.5 - firstY;
        const iy = Math.floor(fy), v = fy - iy;
        const mapRow = Math.min(height - 1, Math.floor((top + y + 0.5 + partY) / scale / 2)) * width;
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const colour = (data[p] << 16) | (data[p + 1] << 8) | data[p + 2];
          if (colour !== lastColour) {
            lastColour = colour;
            lastKind = known.get(colour) ?? groundKind(data[p], data[p + 1], data[p + 2]);
            known.set(colour, lastKind);
          }
          if (!lastKind) continue;
          // Beside water, roads and borders a mix of colours may be the edge of those
          if (lastKind === 1 && clear[mapRow + Math.min(width - 1, Math.floor((left + x + 0.5 + partX) / scale / 2))]) continue;
          const fx = (left + x + 0.5 + partX) / cellPixels - 0.5 - firstX;
          const ix = Math.floor(fx), u = fx - ix;
          const i = iy * side + ix;
          const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
          const sum = amount[i] * a + amount[i + 1] * b + amount[i + side] * c + amount[i + side + 1] * d;
          if (sum < 1e-3) continue;
          data[p] = (red[i] * a + red[i + 1] * b + red[i + side] * c + red[i + side + 1] * d) / sum;
          data[p + 1] = (green[i] * a + green[i + 1] * b + green[i + side] * c + green[i + side + 1] * d) / sum;
          data[p + 2] = (blue[i] * a + blue[i + 1] * b + blue[i + side] * c + blue[i + side + 1] * d) / sum;
        }
      }
      context.putImageData(image, left, top);
    }
  }
}

// Grows (or shrinks) a mask by one pixel in every direction
function morphMask(source, width, height, grow) {
  const combine = (a, b, c) => (grow ? (a | b | c) : (a & b & c));
  const middle = new Uint8Array(source.length);
  const result = new Uint8Array(source.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const here = source[row + x];
      middle[row + x] = combine(x > 0 ? source[row + x - 1] : here, here, x < width - 1 ? source[row + x + 1] : here);
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const here = middle[i];
      result[i] = combine(y > 0 ? middle[i - width] : here, here, y < height - 1 ? middle[i + width] : here);
    }
  }
  return result;
}

// Fills one-pixel gaps (such as seams between map tiles) so they do not look like edges
const closeMask = (mask, width, height) => morphMask(morphMask(mask, width, height, true), width, height, false);

// For every pixel inside the mask, the distance to the nearest pixel outside it (in thirds of a pixel).
// The picture's own border does not count as an edge.
function distanceInside(mask, width, height) {
  const far = 65000;
  const dist = new Uint16Array(width * height);
  for (let i = 0; i < dist.length; i++) dist[i] = mask[i] ? far : 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let value = dist[i];
      if (value === 0) continue;
      if (x > 0) value = Math.min(value, dist[i - 1] + 3);
      if (y > 0) {
        value = Math.min(value, dist[i - width] + 3);
        if (x > 0) value = Math.min(value, dist[i - width - 1] + 4);
        if (x < width - 1) value = Math.min(value, dist[i - width + 1] + 4);
      }
      dist[i] = value;
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      let value = dist[i];
      if (value === 0) continue;
      if (x < width - 1) value = Math.min(value, dist[i + 1] + 3);
      if (y < height - 1) {
        value = Math.min(value, dist[i + width] + 3);
        if (x < width - 1) value = Math.min(value, dist[i + width + 1] + 4);
        if (x > 0) value = Math.min(value, dist[i + width - 1] + 4);
      }
      dist[i] = value;
    }
  }
  return dist;
}

// For every spot, how large a symbol standing there may be: 100 for full size, less for smaller ones, 0 if none fits.
// free marks the pixels a symbol may cover, and size is the height of a full-size symbol.
const ROOM_PARTS = [0.3, 0.4, 0.5, 0.7, 1];
const SMALL_ROOM = 50;   // below this, symbols are only for places away from any larger ones: narrow strips and small patches
function roomFor(kind, free, width, height, size) {
  const room = new Uint8Array(free.length);
  const streak = new Uint16Array(width);   // for each column, the number of rows with enough width, up to this one
  for (const part of ROOM_PARTS) {
    const half = Math.ceil(size * part * kind.half);
    const foot = Math.ceil(size * part * (kind.foot ?? 0));
    const tall = Math.ceil(size * part) + foot;
    streak.fill(tall);   // the picture's own border is no obstacle
    for (let y = 0; y < height + foot; y++) {
      if (y < height) {
        const row = y * width;
        let blocked = 0;
        for (let x = 0; x < Math.min(half, width); x++) blocked += 1 - free[row + x];
        for (let x = 0; x < width; x++) {
          if (x + half < width) blocked += 1 - free[row + x + half];
          if (x - half - 1 >= 0) blocked -= 1 - free[row + x - half - 1];
          streak[x] = blocked ? 0 : Math.min(tall, streak[x] + 1);
        }
      }
      if (y < foot) continue;
      for (let x = 0; x < width; x++) if (streak[x] === tall) room[(y - foot) * width + x] = part * 100;
    }
  }
  const roomy = distanceInside(room.map((part) => (part < SMALL_ROOM ? 1 : 0)), width, height);
  for (let i = 0; i < room.length; i++) if (room[i] && room[i] < SMALL_ROOM && roomy[i] < size * 0.45 * 3) room[i] = 0;
  return room;
}

// Chooses symbol positions inside a mask (from roomFor), in no particular order so no rows appear. Bigger symbols keep more
// distance. Woods first get a line of trees along their edge, so the edge is drawn by the trees themselves.
function placeSymbols(room, dist, width, height, kind, spacing, noise, rand) {
  const cell = Math.max(1, Math.floor((spacing * 0.5) / Math.SQRT2));
  const gridWidth = Math.ceil(width / cell);
  const gridHeight = Math.ceil(height / cell);
  const grid = new Int32Array(gridWidth * gridHeight).fill(-1);
  const points = [];
  const tryAdd = (x, y, radius, scale) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    const span = Math.ceil(radius / cell);
    for (let gy = Math.max(0, cy - span); gy <= Math.min(gridHeight - 1, cy + span); gy++) {
      for (let gx = Math.max(0, cx - span); gx <= Math.min(gridWidth - 1, cx + span); gx++) {
        const index = grid[gy * gridWidth + gx];
        if (index >= 0 && (points[index].x - x) ** 2 + (points[index].y - y) ** 2 < radius * radius) return;
      }
    }
    points.push({ x, y, scale, depth: dist[y * width + x] / 3 });
    grid[cy * gridWidth + cx] = points.length - 1;
  };
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };

  if (kind.edge) {
    const edge = [];
    // The edge of the places where a full-size tree fits
    for (let i = 0; i < room.length; i++) {
      if (room[i] === 100 && (room[i - 1] < 100 || room[i + 1] < 100 || room[i - width] < 100 || room[i + width] < 100)) edge.push(i);
    }
    for (const index of shuffle(edge)) {
      const x = index % width;
      tryAdd(x, (index - x) / width, spacing * (0.65 + rand() * 0.5), 0.75 + rand() * 0.4);
    }
  }

  const step = spacing * 0.4;
  const across = Math.ceil(width / step);
  const spots = new Uint32Array(across * Math.ceil(height / step));
  for (let i = 0; i < spots.length; i++) spots[i] = i;
  for (const spot of shuffle(spots)) {
    const x = Math.floor(((spot % across) + rand()) * step);
    const y = Math.floor((Math.floor(spot / across) + rand()) * step);
    if (x >= width || y >= height || room[y * width + x] < SMALL_ROOM) continue;
    const local = noise((x + y * 0.6) / (spacing * 6), (y - x * 0.6) / (spacing * 6)) * 0.55 + noise(x / (spacing * 2.3), y / (spacing * 2.3)) * 0.45;
    if (local + (rand() - 0.5) * 0.3 < kind.gaps * 1.3 + 0.08) continue;   // uneven edges, so gaps never look cut out
    const scale = 1 - kind.vary + rand() * kind.vary * 2;
    const part = room[y * width + x] / 100;
    tryAdd(x, y, spacing * (kind.edge ? 0.45 + 0.35 * scale : 0.6 + 0.4 * scale) * Math.max(0.7, part), scale * part);
  }

  // Narrow strips and small patches, where no full-size symbol fits: every spot is tried, the roomiest first
  const small = [];
  const fullAway = distanceInside(room.map((part) => (part < 100 ? 1 : 0)), width, height);
  for (let i = 0; i < room.length; i++) if (room[i] && room[i] < 100 && fullAway[i] > spacing * 3) small.push(i);
  shuffle(small).sort((a, b) => room[b] - room[a]);
  for (const index of small) {
    const part = room[index] / 100;
    const x = index % width;
    tryAdd(x, (index - x) / width, spacing * Math.max(kind.groups ? 0.75 : 0.4, part) * (1 + rand() * 0.5), part * (0.9 + rand() * 0.1));
  }
  // A patch that is still empty gets one symbol, where there is most room
  const areas = largeAreas(dist.map((away) => (away > 4 ? 1 : 0)), width, height, 1);
  const filled = new Set(points.map((p) => areas[p.y * width + p.x]));
  const best = new Map();
  for (let i = 0; i < areas.length; i++) {
    if (!areas[i] || !room[i] || filled.has(areas[i])) continue;
    const other = best.get(areas[i]);
    if (other === undefined || room[i] > room[other] || (room[i] === room[other] && dist[i] > dist[other])) best.set(areas[i], i);
  }
  for (const index of best.values()) {
    const x = index % width;
    tryAdd(x, (index - x) / width, spacing * 0.35, (room[index] / 100) * 0.95);
  }
  return points;
}

// Numbers the connected areas of a mask that have at least this many pixels; 0 is everything else
function largeAreas(mask, width, height, least) {
  const result = new Uint32Array(mask.length);
  const seen = new Uint8Array(mask.length);
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const area = [start];
    seen[start] = 1;
    const look = (near) => {
      if (near < 0 || near >= mask.length || seen[near] || !mask[near]) return;
      seen[near] = 1;
      area.push(near);
    };
    for (let k = 0; k < area.length; k++) {
      const i = area[k], x = i % width;
      if (x) look(i - 1);
      if (x < width - 1) look(i + 1);
      look(i - width);
      look(i + width);
    }
    if (area.length >= least) for (const i of area) result[i] = start + 1;
  }
  return result;
}

// Builds mountain ranges out of peaks as large as possible. Sizes are tried from the largest down, along the middle of
// the range first. A peak must stay within its terrain ("blocked" tells whether it would not) and must mostly stand on
// ground that is still bare, so small ones only fill real gaps and do not crowd around the large ones. Medium ones may
// also stand behind a large one, partly hidden, as long as their top shows. Where a peak of
// normal width does not fit, a steeper one may. "tallest" is the height of the largest peaks, in mask pixels. A lower
// density keeps more ground around each peak bare, a higher one lets them hide each other more.
const PEAK_SIZES = [1, 0.9, 0.8, 0.7, 0.6, 0.52, 0.45, 0.38, 0.32, 0.26, 0.21, 0.17, 0.13];
// Only for ranges too narrow for any of those, such as the ring around Tyrant's Grasp near Absalom
const NARROW_SIZES = [0.11, 0.09, 0.075, 0.062, 0.052, 0.043, 0.036];
// The numbers of the first "count" values, from the highest value to the lowest. Sorting plain numbers is many times
// faster than sorting with a comparison, so each value and its number are packed into one number.
function highestFirst(values, count) {
  let highest = 0;
  for (let i = 0; i < count; i++) highest = Math.max(highest, values[i]);
  const steps = 2 ** Math.max(0, 52 - Math.ceil(Math.log2(count + 1))) - 1;
  const packed = new Float64Array(count);
  for (let i = 0; i < count; i++) packed[i] = Math.floor((1 - values[i] / (highest || 1)) * (steps - 1)) * (count + 1) + i;
  packed.sort();
  const result = new Uint32Array(count);
  for (let i = 0; i < count; i++) result[i] = packed[i] % (count + 1);
  // Values that are nearly the same can be packed into the same step, so put those right
  for (let i = 1; i < count; i++) {
    const own = result[i];
    let k = i;
    for (; k && values[result[k - 1]] < values[own]; k--) result[k] = result[k - 1];
    result[k] = own;
  }
  return result;
}

async function placeRange(mask, dist, width, height, tallest, rand, blocked, fits, density = 1, loose = null, fitsLoosely = null) {
  const points = [];
  let ranges = null;
  let real = null;
  // Thin arms: ground too far from any place with room for a disc of this width. Small peaks fill these closely.
  const core = tallest * 0.1;
  const toCore = distanceInside(dist.map((away) => (away > core * 3 ? 0 : 1)), width, height);
  const thin = (x, y) => toCore[y * width + x] > (core + tallest * 0.03) * 3;
  const covered = new Uint8Array(mask.length);
  // The peaks so far, by squares of the map, so each new one is only compared with those near it
  const wideSquare = Math.max(1, Math.max(...PEAK_SIZES) * 1.05 * (0.95 + 1 / 1.6) * tallest + 1);
  const nearby = () => {
    const across = Math.ceil(width / wideSquare) + 3;
    const squares = [];
    const at = (x, y) => (Math.floor(y / wideSquare) + 2) * across + Math.floor(x / wideSquare) + 1;
    return {
      add: (point, x, y) => { (squares[at(x, y)] ??= []).push(point); },
      some: (x, y, test) => {
        const middle = at(x, y);
        for (let row = middle - across; row <= middle + across; row += across) {
          for (let k = row - 1; k <= row + 1; k++) {
            const square = squares[k];
            if (square) for (let i = 0; i < square.length; i++) if (test(square[i])) return true;
          }
        }
        return false;
      }
    };
  };
  const bigPeaks = nearby(), realPeaks = nearby();
  let rest = performance.now();
  const half = (size, wide, share) => size * wide * (0.08 + 0.72 * share);   // half the width of a peak, share of the way down
  // How much of a peak's face would stand on bare ground, from a sample of spots
  const bareShare = (x, y, size, wide) => {
    let bare = 0, all = 0;
    for (let row = 1; row <= 9; row++) {
      const reach = half(size, wide, row / 9);
      const v = Math.round(y - size + (size * row) / 9);
      for (let k = -row; k <= row; k += 2) {
        const u = Math.round(x + (reach * k) / row);
        if (u < 0 || v < 0 || u >= width || v >= height) continue;   // outside the picture
        all++;
        if (!covered[v * width + u]) bare++;
      }
    }
    return all ? bare / all : 0;
  };
  // For the narrow ranges setting: loose rows of fewer, larger peaks, in thin arms and wherever no peak is near
  const placeLooseRows = async () => {
    const placed = nearby();
    for (const p of points) placed.add(p, p.x, p.y);
    // How much of a peak's face stands on mountain ground
    const onTerrain = (x, y, size, wide) => {
      let on = 0, all = 0;
      for (let row = 1; row <= 9; row++) {
        const reach = half(size, wide, row / 9);
        const v = Math.round(y - size + (size * row) / 9);
        for (let k = -row; k <= row; k += 2) {
          const u = Math.round(x + (reach * k) / row);
          if (u < 0 || v < 0 || u >= width || v >= height) continue;
          all++;
          if (mask[v * width + u]) on++;
        }
      }
      return all ? on / all : 0;
    };
    // Whether nothing, such as a river or border, lies between a spot and a peak. Across one, a strip gets peaks of its own.
    const together = (x, y, p) => {
      const steps = Math.ceil(Math.hypot(p.x - x, p.y - y));
      for (let k = 1; k < steps; k++) if (!mask[Math.round(y + ((p.y - y) * k) / steps) * width + Math.round(x + ((p.x - x) * k) / steps)]) return false;
      return true;
    };
    for (const scale of loose.sizes) {
      const size = tallest * scale;
      const step = Math.max(1, size * 0.14);
      const spots = [];
      for (let gy = 0; gy < height + step; gy += step) {
        if (performance.now() - rest > 40) {
          await pause();
          rest = performance.now();
        }
        for (let gx = 0; gx < width; gx += step) {
          const x = Math.floor(gx + rand() * step), y = Math.floor(gy + rand() * step);
          if (x >= width || y >= height || !mask[y * width + x]) continue;
          if (!thin(x, y) && placed.some(x, y, (p) => (p.x - x) ** 2 + (p.y - y) ** 2 < ((0.15 + p.scale) * tallest) ** 2 && together(x, y, p))) continue;
          spots.push([x, y, Math.min(dist[Math.max(0, Math.round(y - size * 0.25)) * width + x] / 3, size) + rand() * size * 0.3]);
        }
      }
      spots.sort((a, b) => b[2] - a[2]);
      for (const [x, y] of spots) {
        if (performance.now() - rest > 40) {
          await pause();
          rest = performance.now();
        }
        const own = scale * (0.9 + rand() * 0.2), tall = own * tallest, seed = rand();
        if (placed.some(x, y, (p) => {
          const reach = ((p.scale * p.wide + own) / 2) * tallest * (loose.gap / density);
          return ((p.x - x) / (1.6 * reach)) ** 2 + ((p.y - y) / (0.95 * reach)) ** 2 < 1;
        })) continue;
        const wide = [1, 0.84, 0.7].find((part) => onTerrain(x, y, tall, part) >= loose.share && bareShare(x, y, tall, part) >= 0.7 && fitsLoosely(x, y, tall, part, seed));
        if (!wide) continue;
        const point = { x, y, scale: own, wide, seed, loose: true, depth: dist[y * width + x] / 3 };
        points.push(point);
        placed.add(point, x, y);
        for (let v = Math.max(0, Math.floor(y - tall)); v <= Math.min(height - 1, y); v++) {
          const reach = half(tall, wide, (v - y + tall) / tall);
          covered.fill(1, v * width + Math.max(0, Math.round(x - reach)), v * width + Math.min(width, Math.round(x + reach) + 1));
        }
      }
    }
  };
  for (const scale of loose ? PEAK_SIZES : [...PEAK_SIZES, ...NARROW_SIZES]) {
    const narrow = scale <= NARROW_SIZES[0];
    if (narrow && !ranges) {
      ranges = largeAreas(mask, width, height, (tallest * 0.08) ** 2);
      real = new Set(points.filter((p) => p.scale > 0.23).map((p) => ranges[p.y * width + p.x]));   // these have real peaks
    }
    const size = tallest * scale;
    const step = Math.max(narrow ? 1 : 2, size * (narrow ? 0.14 : 0.2));
    const medium = scale > 0.3 && scale < 0.75;
    // Every possible spot: its place in the mask, and its turn. There can be millions, so these are plain lists of numbers.
    let count = 0;
    let spots = new Uint32Array(65536), orders = new Float64Array(65536);
    for (let gy = 0; gy < height + step; gy += step) {
      if (performance.now() - rest > 40) {
        await pause();
        rest = performance.now();
      }
      for (let gx = 0; gx < width; gx += step) {
        const x = Math.floor(gx + rand() * step);
        const y = Math.floor(gy + rand() * step);
        if (x >= width || y >= height || !mask[y * width + x] || (narrow && !ranges[y * width + x])) continue;
        const middle = Math.max(0, Math.round(y - size * 0.4));
        if (count === spots.length) {
          const [moreSpots, moreOrders] = [new Uint32Array(count * 2), new Float64Array(count * 2)];
          moreSpots.set(spots);
          moreOrders.set(orders);
          [spots, orders] = [moreSpots, moreOrders];
        }
        spots[count] = y * width + x;
        orders[count++] = Math.min(dist[middle * width + x] / 3, size) + rand() * size * 0.6;
      }
    }
    for (const at of highestFirst(orders, count)) {
      const x = spots[at] % width, y = (spots[at] - x) / width;
      if (performance.now() - rest > 40) {
        await pause();
        rest = performance.now();
      }
      const own = scale * (0.95 + rand() * 0.1);
      const tall = own * tallest;
      const larger = Math.max(0.4, own * 1.6);
      const beside = (p) => p.scale > larger && (p.x - x) ** 2 + (p.y - p.scale * tallest * 0.3 - y) ** 2 < ((p.scale * 0.95 + own) * tallest) ** 2;
      const arm = scale < 0.3 && thin(x, Math.max(0, Math.round(y - tall * 0.3)));
      if (arm && loose) continue;   // thin arms get their loose rows below
      if (scale < 0.3 && !arm && bigPeaks.some(x, y, beside)) continue;   // no small peaks around much larger ones
      // In a range that has real peaks, the smallest are only for its empty ends
      const range = narrow ? ranges[y * width + x] : 0;
      if (narrow && !arm && real.has(range) && realPeaks.some(x, y, (p) => (p.x - x) ** 2 + (p.y - y) ** 2 < ((0.06 + p.scale) * tallest) ** 2 && ranges[p.y * width + p.x] === range)) continue;
      const inFront = medium && bigPeaks.some(x, y, (p) => beside(p) && y > p.y - p.scale * tallest * 0.15);
      const share = arm ? 0.5 : narrow ? 0.6 : !medium ? (scale > 0.6 ? 0.55 : 0.8) : inFront ? 0.65 : 0.38;   // of its face on bare ground
      const needed = Math.max(0.2, 1 - (1 - share) * density);
      const top = Math.round(y - tall * 0.75);
      if (medium && (top < 0 || covered[top * width + x])) continue;
      const seed = arm ? rand() : 0;   // in thin arms the drawing itself is tested, so it must be the same one later
      const wide = (narrow || arm ? [1, 0.84, 0.7, 0.58] : [1, 0.84, 0.7]).find((part) => bareShare(x, y, tall, part) >= needed && (arm ? fits(x, y, tall, part, seed) : !blocked(x, y, tall, part)));
      if (!wide) continue;
      const point = { x, y, scale: own, wide, seed: arm ? seed : undefined, depth: dist[y * width + x] / 3 };
      points.push(point);
      if (own > 0.4) bigPeaks.add(point, x, y - own * tallest * 0.3);
      if (own > 0.12) realPeaks.add(point, x, y);
      const kept = tall * Math.max(1, 1 / density);
      for (let v = Math.max(0, Math.floor(y - kept)); v <= Math.min(height - 1, Math.floor(y + kept - tall)); v++) {
        const reach = half(kept, wide, Math.min(1, (v - y + kept) / kept));
        covered.fill(1, v * width + Math.max(0, Math.round(x - reach)), v * width + Math.min(width, Math.round(x + reach) + 1));
      }
    }
  }
  if (loose) await placeLooseRows();
  return points;
}

// Traces the line where a field of numbers crosses a level, such as the shore between water and land.
// "keep" can leave parts out, which makes a broken, hand-drawn line.
function traceLevel(field, width, height, level, scale, sample, left, top, keep) {
  const path = new Path2D();
  // The middle of a sampled pixel, in scene pixels
  const at = (value, start) => start + value * scale + sample / 2;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      const a = field[i] - level, b = field[i + 1] - level, c = field[i + width + 1] - level, d = field[i + width] - level;
      const inside = (a > 0) + (b > 0) + (c > 0) + (d > 0);
      if (inside === 0 || inside === 4 || (keep && !keep(x, y))) continue;
      const cuts = [];
      if (a > 0 !== b > 0) cuts.push(x + a / (a - b), y);
      if (b > 0 !== c > 0) cuts.push(x + 1, y + b / (b - c));
      if (d > 0 !== c > 0) cuts.push(x + d / (d - c), y + 1);
      if (a > 0 !== d > 0) cuts.push(x, y + a / (a - d));
      for (let k = 0; k + 3 < cuts.length; k += 4) {
        path.moveTo(at(cuts[k], left), at(cuts[k + 1], top));
        path.lineTo(at(cuts[k + 2], left), at(cuts[k + 3], top));
      }
    }
  }
  return path;
}

// Averages every number with its neighbours, so lines traced from it are smooth
function smoothField(source, width, height) {
  const across = new Float32Array(source.length);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) across[i] = (source[x ? i - 1 : i] + 2 * source[i] + source[x < width - 1 ? i + 1 : i]) / 4;
  }
  const result = new Float32Array(source.length);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) result[i] = (across[y ? i - width : i] + 2 * across[i] + across[y < height - 1 ? i + width : i]) / 4;
  }
  return result;
}

// Draws the shore: a band of shallow water, ripples following the coast, and an inked line
function drawShores(canvas, frame, terrain) {
  const shores = planShores(frame, terrain);
  if (shores) paintShores(canvas.getContext("2d"), shores);
}

// Working the shores out takes long and painting them does not, so the preview and the scene share the first part
function paintShores(ctx, { sheet, strokes }) {
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sheet, -0.5, -0.5, sheet.width * 2, sheet.height * 2);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const { path, colour, width, alpha } of strokes) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  ctx.restore();
}

function planShores(frame, { classes, width, height, shoreLines }) {
  const scaleX = 2;   // classes holds every second pixel
  const unit = frame.hexPx / 200;
  let water = new Uint8Array(classes.length);
  let found = 0;
  for (let i = 0; i < classes.length; i++) if (classes[i] === WATER_CODE) { water[i] = 1; found++; }
  if (!found || found === classes.length) return null;
  water = closeMask(water, width, height);   // hairlines of land show through at sea where map tiles meet
  // All soft bands together, at half size, and the lines to draw over them
  const all = document.createElement("canvas");
  all.width = width;
  all.height = height;
  const strokes = [];
  // Rivers are too narrow for a band and ripples, so those only follow open water
  let open = water;
  const narrow = Math.max(1, Math.round((5 * unit) / scaleX));
  for (let k = 0; k < narrow; k++) open = morphMask(open, width, height, false);
  for (let k = 0; k < narrow; k++) open = morphMask(open, width, height, true);
  const reach = distanceInside(open, width, height);

  // Paints a colour that fades with the distance (in thirds of a pixel) from the coast. The shade of the banks stays off all water, also where one river flows into another.
  const fade = (distance, colour, wide, alpha, power, onLand = false) => {
    const sheet = document.createElement("canvas");
    sheet.width = width;
    sheet.height = height;
    const paper = sheet.getContext("2d");
    const picture = paper.createImageData(width, height);
    const [r, g, b] = hexToRgb(colour);
    for (let i = 0, p = 0; i < distance.length; i++, p += 4) {
      const near = distance[i] && !(onLand && water[i]) ? 1 - distance[i] / 3 / wide : 0;
      if (near <= 0) continue;
      picture.data[p] = r;
      picture.data[p + 1] = g;
      picture.data[p + 2] = b;
      picture.data[p + 3] = alpha * near ** power;
    }
    paper.putImageData(picture, 0, 0);
    all.getContext("2d").drawImage(sheet, 0, 0);
    sheet.width = 0;
  };
  fade(reach, ART.shallow === ART.water ? mixColours(ART.water, ART.ink, 0.22) : ART.shallow, (26 * ART.shallowSize * unit) / scaleX, 190, 2);
  if (game.settings.get(MODULE_ID, "shoreShadow")) fade(distanceInside(open.map((wet) => 1 - wet), width, height), shoreColours().shade, 11 * unit, 105, 1.4, true);
  if (game.settings.get(MODULE_ID, "riverShadow")) {
    // Rivers are the water that is not open. Next to open water that is only a leftover corner of the coast.
    let near = open;
    for (let k = 0; k < narrow; k++) near = morphMask(near, width, height, true);
    fade(distanceInside(water.map((wet, i) => (wet && !near[i] ? 0 : 1)), width, height), shoreColours().shade, 4.5 * unit, 75, 1.2, true);
  }
  const bands = game.settings.get(MODULE_ID, "shoreLines") ? shoreCount() : 0;
  if (bands) {
    const field = smoothField(smoothField(reach, width, height), width, height);
    const noise = makeNoise(77);
    for (let k = 1; k <= bands; k++) {
      const away = (7 * unit * k * (1 + k * 0.12)) / scaleX;
      const size = (26 * unit) / scaleX;
      const path = traceLevel(field, width, height, away * 3, 2, 1, 0, 0, (x, y) => noise(x / size + k * 31, y / size) > Math.min(0.32, 0.05 + k * 0.08));
      strokes.push({ path, colour: shoreColours().ink, width: Math.max(0.7, 0.9 * unit), alpha: 0.7 * (1 - (k - 1) / (bands + 0.5)) });
    }
  }
  for (const path of shoreLines) strokes.push({ path, colour: ART.ink, width: Math.max(1, Math.min(2.2, ART.normal * 0.7) * unit), alpha: 0.95 });
  return { sheet: all, strokes };
}

// Looks for your own symbols (symbols/forest.svg, mountains.svg, hills.svg in the module folder)
async function loadCustomSymbols() {
  const found = {};
  // Look which files there are first, as asking for a missing one leaves an error in the console
  let files = [];
  try {
    const FilePickerClass = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const folder = `modules/${MODULE_ID}/symbols`;
    const parent = await FilePickerClass.browse("data", `modules/${MODULE_ID}`);
    if ((parent.dirs ?? []).some((dir) => decodeURIComponent(dir) === folder)) files = (await FilePickerClass.browse("data", folder)).files ?? [];
  } catch (error) { /* no custom symbols */ }
  for (const name of ["forest", "mountains", "hills"]) {
    if (!files.some((file) => file.endsWith(`/${name}.svg`))) continue;
    try {
      const url = new URL(foundry.utils.getRoute(`modules/${MODULE_ID}/symbols/${name}.svg`), window.location.origin).href;
      const response = await fetch(url);
      if (!response.ok) continue;
      const image = new Image();
      image.src = URL.createObjectURL(await response.blob());
      await image.decode();
      if (image.naturalWidth > 0 && image.naturalHeight > 0) found[name] = image;
    } catch (error) { /* no custom symbol of this kind */ }
  }
  return found;
}

// Lets the browser show the progress before a long calculation
// Browsers slow down the clock of a window that cannot be seen, so the map's own window counts as well
const pause = () => globalThis.scheduler?.postTask?.(() => {}) ?? breathe();   // the same, but much shorter
const breathe = () => new Promise((resolve) => {
  setTimeout(resolve, 20);
  if (mapDocument() !== document) mapDocument().defaultView?.setTimeout(resolve, 20);
});

// Draws separate symbols over the forests, mountain ranges, hills and other terrain in the scene.
async function drawTerrainSymbols(canvas, frame, terrain, onProgress) {
  const paint = await planTerrainSymbols(frame, terrain, onProgress);
  paint(canvas.getContext("2d"));
}

// Finds a place for every symbol, which takes long, and returns a function that paints them, or only those in one part of the map
async function planTerrainSymbols(frame, terrain, onProgress, unwanted) {
  const { classes, clear, width, height } = terrain;
  const custom = await loadCustomSymbols();
  const symbols = [];
  const lineWidth = Math.max(1, ART.thin * (frame.hexPx / 200));
  const draw = (ctx, { kind, x, y, size, seed, look }) => {
    const own = custom[kind.terrain];
    if (own) {
      const ratio = own.naturalWidth / own.naturalHeight;
      ctx.drawImage(own, x - (size * ratio) / 2, y - size, size * ratio, size);
      return;
    }
    ctx.lineWidth = lineWidth * Math.max(0.6, Math.min(1, size / (0.075 * frame.hexPx)));   // finer lines for tiny ones
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = ART.lines[kind.terrain] ?? ART.ink;
    kind.draw(ctx, x, y, size, seededRandom(Math.floor(seed * 1e9)), look);
  };
  // No symbol may reach into anything but its own terrain. "taken" counts, along each row, the pixels a symbol of the
  // current kind must not cover: other terrain, water, roads, buildings and borders, and one pixel around them.
  const taken = new Uint16Array((width + 1) * height);
  // How far trees may stand over the edge of a wood: the middle of a tree this far outside, in tree heights. Null: not at all.
  const woods = WOOD_EDGES[woodEdges()];
  const openGround = (terrains) => {
    const ground = new Set([0, ...SCATTER_KINDS.filter((k) => terrains.includes(k.terrain)).map((k) => k.code)]);
    return distanceInside(classes.map((code, i) => (!clear[i] && ground.has(code) ? 1 : 0)), width, height).map((away) => (away > 4 ? 1 : 0));
  };
  const countRows = (open) => {
    const counts = new Uint16Array((width + 1) * height);
    for (let row = 0, i = 0, k = 0; row < height; row++) {
      counts[k++] = 0;
      for (let col = 0; col < width; col++, i++, k++) counts[k] = counts[k - 1] + 1 - open[i];
    }
    return counts;
  };
  const byWoods = woods !== null && symbolOn("forest") ? openGround(["forest", "hills"]) : null;
  const neverTrees = byWoods && countRows(byWoods);
  const roomForTrees = (kind, free, size) => {
    const room = roomFor(kind, byWoods, width, height, size);
    const away = distanceInside(free.map((v) => 1 - v), width, height);
    const up = Math.round(size * 0.5);
    for (let i = 0; i < room.length; i++) if (away[i >= up * width ? i - up * width : i] / 3 > woods * size) room[i] = 0;
    return room;
  };
  // The loose rows of narrow mountain ranges may also stand on plain land and hills, but never on anything else
  const rows = NARROW_RANGES[narrowRanges()];
  const never = rows && symbolOn("mountains") ? new Uint16Array((width + 1) * height) : null;
  if (never) {
    const ground = new Set([0, ...SCATTER_KINDS.filter((k) => ["mountains", "hills"].includes(k.terrain)).map((k) => k.code)]);
    const away = distanceInside(classes.map((code, i) => (!clear[i] && ground.has(code) ? 1 : 0)), width, height);
    for (let row = 0, i = 0, k = 0; row < height; row++) {
      never[k++] = 0;
      for (let col = 0; col < width; col++, i++, k++) never[k] = never[k - 1] + (away[i] > 4 ? 0 : 1);
    }
  }
  const isFree = (row, from, to, counts = taken) => {
    if (row < 0 || row >= height) return true;
    const start = row * (width + 1);
    return counts[start + Math.min(width, Math.max(0, to + 1))] === counts[start + Math.max(0, Math.min(width, from))];
  };
  // A quick test with the rough outline of a mountain
  const outlineBlocked = (kind, x, y, size, wide) => {
    for (let row = Math.floor(y - size); row <= Math.ceil(y + size * kind.foot); row++) {
      const half = size * wide * Math.min(kind.half, kind.top + (kind.half * (row - (y - size))) / size);
      if (!isFree(row, Math.floor(x - half), Math.ceil(x + half))) return true;
    }
    return false;
  };
  // The strict test: draws the symbol on a scrap of paper at the size of the masks and looks at every pixel it touches
  const scrap = document.createElement("canvas");
  const scrapCtx = scrap.getContext("2d", { willReadFrequently: true });
  const staysInside = (symbol, counts = taken) => {
    const { kind, size } = symbol;
    const [x, y, tall] = [symbol.x / 2, symbol.y / 2, size / 2];
    const own = custom[kind.terrain];
    const side = Math.ceil(tall * (own ? own.naturalWidth / own.naturalHeight / 2 : Math.max(0.8, kind.half * 1.4)) + lineWidth + 2);
    const above = Math.ceil(tall * 1.4 + lineWidth + 2);
    const below = Math.ceil(tall * ((kind.foot ?? 0) + 0.4) + lineWidth + 2);
    let clear = true;
    for (let row = y - above; clear && row < y + below; row++) clear = isFree(row, x - side, x + side, counts);
    if (clear) return true;   // nothing else anywhere near
    const [wide, high] = [side * 2, above + below];
    if (scrap.width < wide || scrap.height < high) {
      scrap.width = Math.max(scrap.width, wide);
      scrap.height = Math.max(scrap.height, high);
    }
    scrapCtx.setTransform(1, 0, 0, 1, 0, 0);
    scrapCtx.clearRect(0, 0, wide, high);
    scrapCtx.setTransform(0.5, 0, 0, 0.5, side - x, above - y);
    draw(scrapCtx, symbol);
    const pixels = scrapCtx.getImageData(0, 0, wide, high).data;
    for (let row = 0, i = 3; row < high; row++) {
      for (let col = 0; col < wide; col++, i += 4) {
        const at = x - side + col;
        if (pixels[i] && !isFree(y - above + row, at, at, counts)) return false;
      }
    }
    return true;
  };
  // The same for a mountain not placed yet, in mask pixels. The middle of its body is looked at first, which is quick.
  const exactFit = (kind, counts = taken) => (x, y, size, wide, seed) => {
    for (const share of [0.15, 0.5, 0.9]) {
      const half = size * wide * 0.6 * share;
      if (!isFree(Math.round(y - size * (1 - share)), Math.round(x - half), Math.round(x + half), counts)) return false;
    }
    return staysInside({ kind, x: x * 2, y: y * 2, size: size * 2, seed, look: { wide } }, counts);
  };
  for (const [index, kind] of SCATTER_KINDS.entries()) {
    onProgress?.("Placing terrain symbols...", (0.7 * index) / SCATTER_KINDS.length);
    await breathe();
    if (unwanted?.()) throw new Error(NOT_NEEDED);
    if (!symbolOn(kind.terrain)) continue;
    const free = new Uint8Array(classes.length);
    let found = 0;
    for (let i = 0; i < classes.length; i++) {
      if (classes[i] === kind.code && !clear[i]) {
        free[i] = 1;
        found++;
      }
    }
    if (!found) continue;
    const dist = distanceInside(free, width, height);
    for (let row = 0, i = 0, k = 0; row < height; row++) {
      taken[k++] = 0;
      for (let col = 0; col < width; col++, i++, k++) {
        free[i] = dist[i] > 4 ? 1 : 0;   // one pixel away from everything else
        taken[k] = taken[k - 1] + 1 - free[i];
      }
    }
    const unit = (frame.hexPx * symbolSize(kind.terrain)) / 2;   // one hex in mask pixels
    const spacing = kind.spacing() * unit;
    const seed = Math.floor(frame.centreLon * 1000) * 31 + Math.floor(frame.centreLat * 1000) + kind.code;
    const rand = seededRandom(seed);
    const noise = makeNoise(seed);
    const points = kind.terrain === "mountains"
      ? await placeRange(free, dist, width, height, kind.height * unit, rand, (...place) => outlineBlocked(kind, ...place), exactFit(kind), mountainDensity(), rows, exactFit(kind, never))
      : placeSymbols(kind.terrain === "forest" && byWoods ? roomForTrees(kind, free, kind.height * unit) : roomFor(kind, free, width, height, kind.height * unit), dist, width, height, kind, spacing, noise, rand);
    if (kind.groups) {
      for (const point of [...points]) {
        for (const near of hillGroup(point, unit, rand)) {
          const x = Math.round(near.x), y = Math.round(near.y);
          if (x >= 0 && y >= 0 && x < width && y < height && free[y * width + x]) points.push({ x, y, scale: near.scale, depth: dist[y * width + x] / 3 });
        }
      }
    }
    let rest = performance.now();
    for (const point of points) {
      if (performance.now() - rest > 40) {
        await pause();
        rest = performance.now();
      }
      // At the edge of its terrain a symbol is drawn smaller, or left out
      const full = kind.height * unit * point.scale * 2;
      const [x, y, seed] = [point.x * 2, point.y * 2, point.seed ?? rand()];
      const look = kind.terrain === "forest"
        ? { ...treeLook(noise, point.x, point.y, spacing * 14, frame.centreLat, rand), inside: point.depth > spacing * 1.2 } : {};
      for (const part of [1, 0.9, 0.8, 0.7, 0.6]) {
        if (kind.terrain === "mountains") {
          if (point.scale * part < (point.scale < 0.12 ? 0.03 : 0.09)) break;
          look.wide = point.wide;
          look.snow = snowCover(point.scale * part, frame.toLonLat(x, y)[1]);
        }
        const symbol = { kind, x, y, size: full * part, seed, look };
        if (!staysInside(symbol, point.loose ? never : kind.terrain === "forest" && byWoods ? neverTrees : taken)) continue;
        symbols.push(symbol);
        break;
      }
    }
  }

  symbols.sort((a, b) => a.y - b.y);   // northern symbols first, so southern ones overlap them
  const paint = (ctx) => {
    ctx.save();
    for (const symbol of symbols) draw(ctx, symbol);
    ctx.restore();
  };
  // The same with pauses, for the preview: only what is in one part of the map, and no further once it is not needed
  paint.slowly = async (ctx, { x, y, width: wide, height: high }, unwanted) => {
    let rest = performance.now();
    ctx.save();
    for (const symbol of symbols) {
      if (performance.now() - rest > 40) {
        await pause();
        if (unwanted()) break;
        rest = performance.now();
      }
      const reach = symbol.size * 3;
      if (symbol.x < x - reach || symbol.x > x + wide + reach || symbol.y < y - reach || symbol.y > y + high + reach) continue;
      draw(ctx, symbol);
    }
    ctx.restore();
  };
  return paint;
}

// Capitals are a star in a ring, and both get the chosen colour
const isCapital = (name) => name.includes("capital");
const CAPITAL_SIZE = 1.25;   // how much larger capitals are than other places, on the map and as pins

// Gives one of the wiki's icons (white with a dark outline) the chosen colour. Takes and returns raw pixels.
// Red works the way Foundry tints a pin. Black is the icon inverted, which gives a light outline. Exceptions:
// - capitals: the star and the ring get the colour. Black is the wiki's own icon; white is that inverted, with a
//   black circle around it, so the result is a little larger
// - the black temple: inverted it would be mostly light lines, so it is all black with a light outer edge
function recolourIcon({ width, height, data }, colour, name) {
  const capital = isCapital(name);
  const pixels = new Uint8ClampedArray(data);
  const red = hexToRgb(PIN_RED);
  const inverted = colour === (capital ? "#ffffff" : BLACK);
  for (let i = 0; i < data.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      // The wiki's dark is not quite black (20), so a capital's white is stretched to be really white
      if (inverted) pixels[i + k] = capital ? 275 - data[i + k] * 1.08 : 255 - data[i + k];
      else if (colour === PIN_RED) pixels[i + k] = capital ? Math.max(data[i + k], red[k]) : (data[i + k] * red[k]) / 255;
    }
  }
  const temple = colour === BLACK && name.includes("temple");
  if (!temple && !(capital && inverted)) return { width, height, data: pixels };

  // The part of the picture the icon takes up
  const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 127;
  let first = width, last = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (solid(x, y)) { first = Math.min(first, x); last = Math.max(last, x); }
  const line = Math.max(1.5, (last - first + 1) * 0.075);
  const reach = Math.ceil(line + 1);
  // How much of a line along the edge covers this spot, from 0 to 1
  const around = [];   // the spots within reach, nearest first
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (Math.hypot(dx, dy) < line + 0.5) around.push([dx, dy, Math.hypot(dx, dy)]);
  around.sort((a, b) => a[2] - b[2]);
  const edge = (x, y, isEdge) => {
    const nearest = around.find(([dx, dy]) => isEdge(x + dx, y + dy))?.[2] ?? Infinity;
    return Math.min(1, Math.max(0, line + 0.5 - nearest));
  };

  if (temple) {
    // Everything around the temple, but not the gaps between its pillars
    const w = width + 2, h = height + 2;
    const outside = new Uint8Array(w * h);
    const queue = [0];
    outside[0] = 1;
    while (queue.length) {
      const at = queue.pop();
      const x = at % w, y = (at - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || outside[ny * w + nx] || solid(nx - 1, ny - 1)) continue;
        outside[ny * w + nx] = 1;
        queue.push(ny * w + nx);
      }
    }
    const isOutside = (x, y) => x < 0 || y < 0 || x >= width || y >= height || outside[(y + 1) * w + x + 1] === 1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels.fill(235 * edge(x, y, isOutside), (y * width + x) * 4, (y * width + x) * 4 + 3);
    return { width, height, data: pixels };
  }

  const pad = first < reach ? reach : 0;   // room for the circle, if the icon fills its picture
  const w = width + pad * 2, h = height + pad * 2;
  const result = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x - pad, py = y - pad, to = (y * w + x) * 4, from = (py * width + px) * 4;
      const own = px >= 0 && py >= 0 && px < width && py < height ? data[from + 3] / 255 : 0;
      const all = own === 1 ? 1 : own + edge(px, py, solid) * (1 - own);
      if (all > 0) for (let k = 0; k < 3; k++) result[to + k] = own ? (pixels[from + k] * own) / all : 0;
      result[to + 3] = all * 255;
    }
  }
  return { width: w, height: h, data: result };
}

// The same for a loaded picture
function tintPicture(image, colour, name, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth * scale;
  canvas.height = image.naturalHeight * scale;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width, height, data } = recolourIcon(ctx.getImageData(0, 0, canvas.width, canvas.height), colour, name);
  canvas.width = width;
  canvas.height = height;
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
}

// Loads icon files in the chosen colour. A file that cannot be loaded gives null.
async function loadIconPictures(paths, colour) {
  const pictures = new Map();
  await Promise.all([...new Set(paths)].map(async (path) => {
    const image = new Image();
    image.src = foundry.utils.getRoute(path);
    pictures.set(path, await image.decode().then(() => tintPicture(image, colour, path), () => null));
  }));
  return pictures;
}

/* ---------- Pins (map notes) and the map labels layer ---------- */

// Colours to choose from for pins and labels, under Map Color Style. They count for the map window and for new scenes.
// The red is dark enough for Foundry to give the text a light outline.
const RED = "#981a1d";
const PIN_RED = "#b81e22";   // brighter, as the icons are small and have black outlines
const BLACK = "#000000";
const PIN_COLOURS = { white: "White", black: "Black", red: "Red" };
const LABEL_COLOURS = { black: "Black", white: "White", red: "Red" };
const pinColour = () => ({ red: PIN_RED, black: BLACK })[game.settings.get(MODULE_ID, "pinColour")] ?? "#ffffff";
// Until a label colour is chosen, names are white in the Wiki scheme, as on the wiki, and black in the others
const labelChoice = () => {
  const choice = game.settings.get(MODULE_ID, "labelColour");
  return LABEL_COLOURS[choice] ? choice : ART.wiki ? "white" : "black";
};
const lightHalo = () => mixColours(ART.halo, "#ffffff", 0.5);

// The colour of label drawings in a scene, with the colour of their outline if it is not Foundry's own
function sceneLabelLook() {
  const choice = labelChoice();
  return choice === "white" ? { colour: "#ffffff" } : { colour: choice === "red" ? RED : BLACK, halo: lightHalo() };
}

// The colours of names in the map window. White in the Wiki scheme means the wiki's own colours, which are nearly all white.
function labelPaint(paint) {
  const choice = labelChoice();
  if (choice === "white" && ART.wiki) return paint;
  const width = paint["text-halo-width"];
  return {
    ...paint, "text-color": { white: "#ffffff", black: BLACK, red: RED }[choice], "text-halo-color": choice === "white" ? "#1c1c1c" : lightHalo(),
    "text-halo-width": typeof width === "number" ? Math.max(1.5, width) : width
  };
}

// Which icon the map window shows for a place; all but white ones are made by installIcons, and white capitals too
const placeIconImage = () => {
  const colour = pinColour();
  if (colour === "#ffffff") return ["case", ["in", "capital", ["get", "icon"]], ["concat", "ghm-white-", ["get", "icon"]], ["get", "icon"]];
  return ["concat", colour === BLACK ? "ghm-black-" : "ghm-red-", ["get", "icon"]];
};

// Applies the chosen colours to the open map window and its legend
const stylePaints = new Map();   // the map style's own colours, by layer
function showMarkColours() {
  for (const [id, paint] of stylePaints) {
    if (!map?.getLayer(id)) continue;
    for (const [property, value] of Object.entries(labelPaint(paint))) map.setPaintProperty(id, property, value);
  }
  if (map?.getLayer("locations--icons")) map.setLayoutProperty("locations--icons", "icon-image", placeIconImage());
  colourLegendIcons(panel?.querySelector(".ghm-legend"));
}

function colourLegendIcons(legend) {
  const colour = pinColour();
  for (const icon of legend?.querySelectorAll(".ghm-legend-icon img") ?? []) {
    icon.dataset.white ??= icon.getAttribute("src");
    if (colour === "#ffffff" && !isCapital(icon.dataset.white)) {
      icon.src = icon.dataset.white;
      continue;
    }
    const image = new Image();
    image.src = icon.dataset.white;
    image.decode().then(() => { if (pinColour() === colour) icon.src = tintPicture(image, colour, icon.dataset.white, 8).toDataURL(); }).catch(() => {});
  }
}

const PLACE_CATEGORIES = [
  { id: "pole", label: "North and south poles" },
  { id: "capital", label: "Capitals" },
  { id: "city", label: "Cities" },
  { id: "town", label: "Towns and villages" },
  { id: "site", label: "Other places and sites" },
  { id: "inside", label: "Places inside towns and cities" }
];

// Labels that are not places: they can be added as text but have no pin
const LABEL_CATEGORIES = [
  { id: "river", label: "River labels" },
  { id: "area", label: "Forests, mountains, seas and other areas" },
  { id: "region", label: "Nations, provinces and regions" }
];

// Which group a place belongs to, from the icon the map uses for it
function categoryOf(icon) {
  const name = String(icon ?? "");
  if (name.includes("capital")) return "capital";
  if (name === "city-major" || name === "city-large") return "city";
  if (name === "city-medium" || name === "city-small") return "town";
  return "site";
}

function decodeEntities(text) {
  return text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

// Reads one entry of the map's place-information files: a name linked to its wiki article,
// then either a short description, or (for a group) a count and a list of smaller places.
function parsePlaceEntry(html) {
  const text = String(html ?? "");
  const heading = text.match(/<h3>([\s\S]*?)<\/h3>/);
  const name = heading ? decodeEntities(heading[1].replace(/<[^>]*>/g, "")).replace(/[\u2060\u200b]/g, "").trim() : "";
  let link = heading?.[1].match(/href="([^"]+)"/)?.[1] ?? "";
  if (link.includes("Map_Locations_Without_Articles")) link = "";
  const rest = heading ? text.slice(heading.index + heading[0].length) : text;
  const isGroup = /^\s*\d+\s+locations?:/.test(rest);
  const description = isGroup ? "" : rest.replace(/<hr\s*\/?>/g, "").replace(/[\u2060\u200b]/g, "").trim();
  const members = isGroup ? rest.replace(/[\u2060\u200b]/g, "").trim() : "";
  return { name, link, description, isGroup, members };
}

// Copies a piece of the wiki's HTML keeping only simple text formatting and web links, so nothing from the data can
// run code in the window, or bring along pictures or other files.
function safeHtmlFragment(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  // The wiki's spoiler warnings end with how to switch them off, which only works on the wiki itself
  for (const advice of doc.querySelectorAll('#spoilerWarning > span:has(a[href*="Special:Preferences"])')) {
    if (advice.previousElementSibling?.tagName === "BR") advice.previousElementSibling.remove();
    advice.remove();
  }
  const allowed = new Set(["P", "B", "I", "EM", "STRONG", "A", "UL", "OL", "LI", "BR", "H3", "BLOCKQUOTE"]);
  const copyInto = (from, to) => {
    for (const child of from.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(child.textContent));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (!allowed.has(child.tagName)) {
          copyInto(child, to);   // keep the words inside tags we do not allow
          continue;
        }
        const copy = document.createElement(child.tagName.toLowerCase());
        if (child.tagName === "A") {
          const href = child.getAttribute("href") ?? "";
          if (/^https?:\/\//i.test(href)) {
            copy.href = href;
            copy.target = "_blank";
            copy.rel = "noopener noreferrer";
          }
        }
        copyInto(child, copy);
        if (child.tagName === "A" && !copy.textContent.trim()) continue;   // a link that was only a picture
        to.appendChild(copy);
      }
    }
  };
  const fragment = document.createDocumentFragment();
  copyInto(doc.body, fragment);
  return fragment;
}

// The text of a pin's journal page: what the wiki says, and the link to its article last (user's wish). Everything goes
// through safeHtmlFragment, so a journal never has pictures or anything else that is loaded from somewhere.
function journalText({ description, link }) {
  const page = document.createElement("div");
  page.append(safeHtmlFragment(`${description}${link ? `<p><a href="${link}">PathfinderWiki article</a></p>` : ""}`));
  if (description.includes("spoilerWarning")) page.insertAdjacentHTML("afterbegin", "<p><strong>SPOILER</strong></p>");   // the wiki's own mark
  for (const a of page.querySelectorAll("a")) for (const name of ["target", "rel"]) a.removeAttribute(name);   // Foundry sees to that
  return page.innerHTML;
}

// The details shown in a bubble when a place is clicked in the map window
async function placePopupContent(feature) {
  const properties = feature.properties ?? {};
  const text = await loadPlaceText();
  const position = firstPoint(feature.geometry?.coordinates);
  const info = text ? await resolvePlaceInfo(text, { fid: properties.fid, ids: candidateIds(feature), lon: position?.[0] ?? 0, lat: position?.[1] ?? 0, label: properties.label }) : null;
  const wrapper = document.createElement("div");
  wrapper.className = "ghm-popup-body";
  const title = document.createElement("h3");
  title.textContent = info?.name || properties.label || "Unnamed place";
  wrapper.appendChild(title);
  if (info?.link) {
    const paragraph = document.createElement("p");
    const link = document.createElement("a");
    link.href = info.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open wiki article";
    paragraph.appendChild(link);
    wrapper.appendChild(paragraph);
  }
  if (info?.isGroup) wrapper.appendChild(safeHtmlFragment(info.members));
  else if (info?.description) wrapper.appendChild(safeHtmlFragment(info.description));
  if (!info || (!info.link && !info.description && !info.isGroup)) {
    const note = document.createElement("p");
    if (!text) {
      note.textContent = "The files with names and descriptions are missing, so no wiki details are available. A Game Master can add them under Map Data in the module's settings.";
    } else if (!info && placeTextCache?.failed) {
      note.textContent = "The details of this place could not be loaded. Click it again in a moment to try once more.";
    } else if (!info) {
      note.textContent = `This place (ID ${properties.fid}) is not in the place information files. If this happens for most places, the files with names and descriptions are probably from another version than the map. A Game Master can check them under Map Data in the module's settings.`;
    } else {
      note.textContent = "The wiki has no article for this place.";
    }
    wrapper.appendChild(note);
  }
  return wrapper;
}

// Finds a place's entry in the place-information files. IDs are normally the same number in
// both, but also try the other ways a 32-bit ID can be written down.
function lookupPlaceEntry(text, rawId) {
  if (!text) return undefined;
  const number = Number(rawId);
  if (!Number.isFinite(number)) return undefined;
  for (const candidate of [number, number >>> 0, Math.abs(number), number & 0x7fffffff]) {
    const entry = text.get(candidate);
    if (entry !== undefined) return entry;
  }
  return undefined;
}

// The map file and the place files can come from different builds, in which case the place IDs
// do not match. Names and positions still do, so places can also be found that way: the nearest
// "locations" entry in the search file gives the name, and the name finds the place's text.
const normaliseName = (name) => String(name ?? "").replace(/[\u2060\u200b]/g, "").trim().toLowerCase();

let placeNameCache = null;
function placeNameIndex(text) {
  if (placeNameCache?.source === text) return placeNameCache.index;
  const index = new Map();
  for (const [id, html] of text) {
    const info = parsePlaceEntry(html);
    if (!info.name || info.isGroup) continue;
    const key = normaliseName(info.name);
    if (!index.has(key)) index.set(key, { ...info, key: id });
  }
  placeNameCache = { source: text, index };
  return index;
}

// Some places have no text of their own and are only named, with their wiki link, in the list of a bundle
// ("Otari, 4 locations: Abomination Vaults, ..."). This collects those links, and every text for a name.
let placeLinkCache = null;
function placeLinkIndex(text) {
  if (placeLinkCache?.source === text) return placeLinkCache;
  const entries = new Map();     // name -> every text entry with that name
  const links = new Map();       // name -> every link given for that name
  const linksByTown = new Map(); // name of the bundle's main place -> (name -> link)
  const addLink = (name, link) => {
    if (!name || !link || link.includes("Map_Locations_Without_Articles")) return;
    if (!links.has(name)) links.set(name, new Set());
    links.get(name).add(link);
  };
  for (const [id, html] of text) {
    const info = parsePlaceEntry(html);
    const name = normaliseName(info.name);
    if (!name) continue;
    addLink(name, info.link);
    if (!info.isGroup) {
      if (!entries.has(name)) entries.set(name, []);
      entries.get(name).push({ ...info, key: id });
      continue;
    }
    if (!linksByTown.has(name)) linksByTown.set(name, new Map());
    for (const [, link, label] of info.members.matchAll(/<li>\s*<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g)) {
      const member = normaliseName(decodeEntities(label));
      addLink(member, link);
      if (!link.includes("Map_Locations_Without_Articles")) linksByTown.get(name).set(member, link);
    }
  }
  placeLinkCache = { source: text, entries, links, linksByTown };
  return placeLinkCache;
}

// The text and link for a place known only by name, inside a given town. Different towns can have places
// with the same name, so the town decides which one is meant. When that is not certain, no link is given.
function placeInfoInTown(text, placeName, town) {
  const { entries, links, linksByTown } = placeLinkIndex(text);
  const name = normaliseName(placeName);
  const candidates = entries.get(name) ?? [];
  const townName = normaliseName(town);
  const listed = linksByTown.get(townName)?.get(name);
  if (listed) return candidates.find((c) => c.link === listed) ?? { link: listed, description: "" };
  if (candidates.length === 1 && (links.get(name)?.size ?? 0) <= 1) return candidates[0];
  const readable = (link) => { try { return decodeURIComponent(link); } catch (error) { return link; } };
  const mentions = (value) => readable(value).replace(/_/g, " ").toLowerCase().includes(townName);
  const local = candidates.filter((c) => mentions(c.link));
  if (local.length === 1) return local[0];
  const described = candidates.filter((c) => mentions(c.description));
  if (described.length === 1) return described[0];
  const known = [...(links.get(name) ?? [])];
  const localLinks = known.filter(mentions);
  const link = localLinks.length === 1 ? localLinks[0] : known.length === 1 ? known[0] : "";
  return candidates.find((c) => link && c.link === link) ?? { link, description: "" };
}

// Reads a file with names or descriptions. If the server does not answer, it is asked a second time. Gives null if the
// file is not there.
async function readTextFile(path) {
  try {
    return await readJson(path, {});
  } catch (error) {
    await new Promise((ready) => { setTimeout(ready, 1000); });
    return readJson(path, {});
  }
}
// What could only be read in part counts for ten seconds. Then it is read again, but not every time, as some ask very often.
const keepUntil = (failed) => (failed ? Date.now() + 10000 : Infinity);

let searchPointCache = null;
async function loadSearchPoints() {
  if (Date.now() < searchPointCache?.until) return searchPointCache.points;
  const points = [];
  let failed = 0;
  try {
    const data = await findMapData();
    if (!data) return [];
    for (const group of (await readTextFile(data.search)) ?? []) {
      if (group.category !== "locations") continue;
      for (const entry of group.entries ?? []) {
        const box = entry.timed?.[0]?.bbox;
        if (entry.label && Array.isArray(box) && box.length === 2) points.push({ name: entry.label, lon: box[0], lat: box[1] });
      }
    }
  } catch (error) {
    console.warn("Golarion Hex Map | could not read the search list:", error);
    failed = 1;
  }
  searchPointCache = { points, failed, until: keepUntil(failed) };
  return points;
}

// The text for one place: by its ID if the files match the map, otherwise by position and name
async function resolvePlaceInfo(text, place) {
  if (!text) return null;
  const ids = place.ids?.length ? place.ids : [{ source: "fid", value: Number(place.fid) }];
  for (const { source, value } of ids) {
    const entry = lookupPlaceEntry(text, value);
    if (entry !== undefined) return { ...parsePlaceEntry(entry), via: `id:${source}` };
  }
  const points = await loadSearchPoints();
  let nearest = null;
  let nearestDistance = 0.02;   // degrees, about a mile and a half
  const scale = Math.cos((place.lat * Math.PI) / 180) || 1;
  for (const point of points) {
    const distance = Math.hypot((point.lon - place.lon) * scale, point.lat - place.lat);
    if (distance < nearestDistance) {
      nearest = point;
      nearestDistance = distance;
    }
  }
  const byName = placeNameIndex(text);
  const match = byName.get(normaliseName(nearest?.name ?? place.label));
  return match ? { ...match, via: "position" } : null;
}

// Loads the ten files with place information (once)
let placeTextCache = null;
async function loadPlaceText() {
  if (Date.now() < placeTextCache?.until) return placeTextCache.all;
  const files = await findMapData();
  if (!files) return null;
  // For each file its entries, null if it is not there, or undefined if it could not be read
  const parts = await Promise.all(Array.from({ length: 10 }, (_, n) => readTextFile(files.places(n)).catch((error) => {
    console.warn(`Golarion Hex Map | could not read the place information file ${n}.json:`, error);
  })));
  if (parts.every((part) => part === null)) return null;
  const all = new Map();
  for (const part of parts) for (const [id, html] of Object.entries(part ?? {})) all.set(Number(id), html);
  const failed = parts.filter((part) => part === undefined).length;
  placeTextCache = { all, failed, until: keepUntil(failed) };
  return all;
}

// Collects the places (positions, importance, icon) that a hidden map has loaded
// A place record can carry more than one ID: a "fid" property, an "id" property, and the
// feature's own ID. Any of them could be the key used in the place-information files.
function candidateIds(feature) {
  const properties = feature?.properties ?? {};
  return [["fid", properties.fid], ["id", properties.id], ["featureId", feature?.id]]
    .filter(([, value]) => value !== undefined && value !== null && Number.isFinite(Number(value)))
    .map(([source, value]) => ({ source, value: Number(value) }));
}

// Finds the first x, y pair in coordinates of any nesting
function firstPoint(coordinates) {
  let current = coordinates;
  while (current && current.length && typeof current[0] !== "number" && typeof current[0] !== "bigint") current = current[0];
  if (!current || current.length < 2) return null;
  const x = Number(current[0]);
  const y = Number(current[1]);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

function harvestLocations(helper, store) {
  const report = (harvestLocations.report ??= {
    calls: 0, rawSource: 0, rawRendered: 0, sample: null, error: null,
    rejected: { noPosition: 0, noId: 0, duplicate: 0 }
  });
  report.calls++;
  let features = [];
  try {
    features = helper.querySourceFeatures("golarion", { sourceLayer: "locations" }) ?? [];
  } catch (error) {
    report.error = String(error?.message ?? error);
    if (!harvestLocations.warned) console.warn("Golarion Hex Map | could not read the places from the map:", error);
    harvestLocations.warned = true;
  }
  report.rawSource += features.length;
  if (!features.length) {
    // A second way of asking, for whatever the hidden map has drawn
    try {
      features = helper.queryRenderedFeatures({ layers: ["ghm-harvest-locations"] }) ?? [];
      report.rawRendered += features.length;
    } catch (error) {
      report.error ??= String(error?.message ?? error);
    }
  }
  if (features.length && !report.sample) {
    let geometry = null;
    try { geometry = features[0].geometry; } catch (error) { report.error ??= String(error?.message ?? error); }
    report.sample = {
      keys: Object.keys(features[0].properties ?? {}).join(","),
      fid: String(features[0].properties?.fid), propertyId: String(features[0].properties?.id), featureId: String(features[0].id),
      geometryType: geometry?.type, coordinates: JSON.stringify(geometry?.coordinates, (k, v) => (typeof v === "bigint" ? Number(v) : v))?.slice(0, 60)
    };
  }
  for (const feature of features) {
    const properties = feature.properties ?? {};
    let geometry = null;
    try { geometry = feature.geometry; } catch (error) { /* counted below */ }
    const position = firstPoint(geometry?.coordinates);
    if (!position) {
      report.rejected.noPosition++;
      continue;
    }
    const rawId = properties.fid ?? properties.id ?? feature.id;
    let id;
    if (rawId !== undefined && rawId !== null && Number.isFinite(Number(rawId))) {
      id = Number(rawId);
    } else {
      report.rejected.noId++;
      id = `at:${position[0].toFixed(5)},${position[1].toFixed(5)}`;
    }
    if (store.has(id)) {
      report.rejected.duplicate++;
      continue;
    }
    store.set(id, {
      fid: id, ids: candidateIds(feature), icon: properties.icon ?? "", importance: Number(properties.pregroupMinzoom ?? 99),
      label: properties.label ?? null, lon: position[0], lat: position[1]
    });
  }
}

// How large each kind of name is next to the name of a town: the wiki map's own text sizes, where a town has 14
const LABEL_SIZES = { area: 16 / 14, river: 16 / 14, province: 20 / 14, nation: 25 / 14, subregion: 25 / 14, region: 20 / 14 };

// Collects area and river names that a hidden map has loaded
function harvestLabels(helper, store) {
  for (const [layer, category] of [["labels", "area"], ["line-labels", "river"]]) {
    let features = [];
    try {
      features = helper.querySourceFeatures("golarion", { sourceLayer: layer });
    } catch (error) {
      continue;
    }
    for (const feature of features) {
      const label = feature.properties?.label;
      const geometry = feature.geometry;
      if (!label || !geometry) continue;
      if (category === "area" && geometry.type === "Point") {
        const [lon, lat] = geometry.coordinates;
        const key = `area|${label}|${lon.toFixed(3)},${lat.toFixed(3)}`;
        if (!store.has(key)) store.set(key, { category, label, lon, lat, angle: Number(feature.properties.angle ?? 0), size: LABEL_SIZES.area });
      } else if (category === "river" && (geometry.type === "LineString" || geometry.type === "MultiLineString")) {
        const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
        for (const line of lines) {
          if (!line?.length) continue;
          const key = `river|${label}|${line[0][0].toFixed(4)},${line[0][1].toFixed(4)}|${line.length}`;
          if (!store.has(key)) store.set(key, { category, label, line });
        }
      }
    }
  }
}

// Nation, province and region names only exist in the map at low zoom, so look at them separately
async function harvestRegionLabels(frame, store) {
  const layers = [["nation-labels", LABEL_SIZES.nation], ["province-labels", LABEL_SIZES.province], ["subregion-labels", LABEL_SIZES.subregion], ["region-labels", LABEL_SIZES.region]];
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-20000px;top:0;width:1024px;height:1024px;pointer-events:none;";
  mapDocument().body.appendChild(holder);   // a browser window that cannot be seen draws nothing
  let helper;
  try {
    helper = hiddenMap({
      container: holder,
      style: {
        version: 8, sources: baseStyle.sources,
        layers: [
          { id: "load-tiles", type: "fill", source: "golarion", "source-layer": "geometry", paint: { "fill-opacity": 0 } },
          ...harvestLayers(HARVESTED_SOURCE_LAYERS.filter(([layer]) => layers.some(([name]) => name === layer)))
        ]
      },
      center: [frame.centreLon, frame.centreLat], zoom: 5
    });
    await waitFor(helper, "load");
    const era = Number(game.settings.get(MODULE_ID, "timeIndex"));
    for (const [layer, size] of layers) {
      for (const feature of helper.querySourceFeatures("golarion", { sourceLayer: layer })) {
        const properties = feature.properties ?? {};
        if (!properties.label || feature.geometry?.type !== "Point") continue;
        if (properties.timeIndexStart !== undefined && properties.timeIndexStart > era) continue;
        if (properties.timeIndexEnd !== undefined && !(era < properties.timeIndexEnd)) continue;
        const [lon, lat] = feature.geometry.coordinates;
        const key = `region|${layer}|${properties.label}|${lon.toFixed(2)},${lat.toFixed(2)}`;
        if (!store.has(key)) store.set(key, { category: "region", label: properties.label, lon, lat, angle: 0, size });
      }
    }
  } catch (error) {
    if (error?.message !== NOT_NEEDED) console.warn("Golarion Hex Map | could not read the region names:", error);
  } finally {
    dropHiddenMap(helper);
    holder.remove();
  }
}

// Turns the harvested names into label items positioned on the scene picture
function prepareLabels(frame, store) {
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < frame.width && y < frame.height;
  const items = [];
  const rivers = new Map();
  for (const entry of store.values()) {
    if (entry.category === "river") {
      const points = entry.line.map(([lon, lat]) => frame.toPixel(lon, lat));
      let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      const best = rivers.get(entry.label);
      if (points.some(inside) && (!best || length > best.length)) rivers.set(entry.label, { points, length });
    } else {
      const point = frame.toPixel(entry.lon, entry.lat);
      if (!inside(point)) continue;
      items.push({
        id: `${entry.category}|${entry.label}|${Math.round(point[0])},${Math.round(point[1])}`, kind: "label",
        category: entry.category, name: entry.label, x: point[0], y: point[1], rotation: entry.angle, size: entry.size
      });
    }
  }
  for (const [name, best] of rivers) {
    const visible = best.points.filter(inside);
    const middle = Math.floor(visible.length / 2);
    // The stretch around the middle that stays in sight: the name can move along it
    const at = best.points.indexOf(visible[middle]);
    let from = at, to = at;
    while (from > 0 && inside(best.points[from - 1])) from--;
    while (to < best.points.length - 1 && inside(best.points[to + 1])) to++;
    const before = visible[Math.max(0, middle - 2)];
    const after = visible[Math.min(visible.length - 1, middle + 2)];
    let angle = (Math.atan2(after[1] - before[1], after[0] - before[0]) * 180) / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;
    items.push({ id: `river|${name}`, kind: "label", category: "river", name, x: visible[middle][0], y: visible[middle][1], rotation: angle, size: LABEL_SIZES.river, course: best.points.slice(from, to + 1) });
  }
  items.sort((a, b) => a.name.localeCompare(b.name));
  return items;
}

// How far (in miles) places can be from a settlement's centre and still count as inside it
function settlementRadius(icon) {
  const name = String(icon ?? "");
  if (name.includes("major")) return 5;
  if (name.includes("large")) return 3;
  return name.includes("medium") ? 2 : 1;
}

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// A big city has dozens of shops, temples and towers that would all be pinned in one hex. Those become
// the category "inside" and remember their settlement, so the export window can offer them separately.
// Only places within half a hex of the settlement are folded, so a close-up map of a city keeps its pins.
async function foldIntoSettlements(frame, places, text) {
  const settlements = places.filter((p) => ["capital", "city", "town"].includes(p.category));
  if (!settlements.length) return;
  const reach = new Map(settlements.map((s) => [s, Math.min(settlementRadius(s.icon) * frame.pxPerMile, frame.hexPx / 2)]));
  // The settlement a spot belongs to: the one it is deepest inside, if any
  const homeOf = (x, y) => {
    let home = null;
    let best = 1;
    for (const [settlement, radius] of reach) {
      const depth = Math.hypot(settlement.x - x, settlement.y - y) / radius;
      if (depth <= best) { best = depth; home = settlement; }
    }
    return home;
  };
  const inside = new Map();
  const file = (home, place) => {
    place.category = "inside";
    place.parent = home.id;
    if (!inside.has(home)) inside.set(home, []);
    inside.get(home).push(place);
  };
  const known = places.map((p) => ({ name: normaliseName(p.name), x: p.x, y: p.y }));
  for (const place of places) {
    if (place.category !== "site") continue;
    const home = homeOf(place.x, place.y);
    if (home) file(home, place);
  }
  // At this scale the map leaves out most places inside a city. The search file has them all.
  if (text) {
    for (const point of await loadSearchPoints()) {
      if (!settlements.some((s) => Math.abs(point.lat - s.lat) < 0.1)) continue;
      const [x, y] = frame.toPixel(point.lon, point.lat);
      if (!(x >= 0 && y >= 0 && x < frame.width && y < frame.height)) continue;
      const home = homeOf(x, y);
      if (!home) continue;
      const name = normaliseName(point.name);
      if (known.some((k) => k.name === name && Math.hypot(k.x - x, k.y - y) < 3 * frame.pxPerMile)) continue;
      known.push({ name, x, y });
      const info = placeInfoInTown(text, point.name, home.name);
      const place = {
        id: `inside|${point.name}|${point.lon},${point.lat}`, kind: "place", fid: info?.key, name: point.name,
        link: info?.link ?? "", description: info?.description ?? "", importance: 99, x, y
      };
      places.push(place);
      file(home, place);
    }
  }
  // List them on the settlement's own journal page, whether or not they get pins
  for (const [home, members] of inside) {
    members.sort((a, b) => a.name.localeCompare(b.name));
    const list = members.map((m) => `<li>${m.link ? `<a href="${escapeHtml(m.link)}">${escapeHtml(m.name)}</a>` : escapeHtml(m.name)}</li>`).join("");
    home.description = `${home.description.split("<h3>Places here</h3>")[0]}<h3>Places here</h3><ul>${list}</ul>`;
  }
}

// Turns the harvested places into a list for the scene: only those inside the frame, with names and descriptions
async function preparePlaces(frame, harvested) {
  const text = await loadPlaceText();
  const places = [];
  const stats = { seen: harvested.size, inside: 0, withText: 0, groups: 0, unnamed: 0, filesLoaded: text?.size ?? 0 };
  for (const place of harvested.values()) {
    let [x, y] = frame.toPixel(place.lon, place.lat);
    // A place right on the frame's edge looks inside it in the preview, so include it, moved just inside
    const edge = (frame.hexPx ?? 0) * 0.1;
    if (!(x >= -edge && y >= -edge && x < frame.width + edge && y < frame.height + edge)) continue;
    x = Math.min(frame.width - 1, Math.max(0, x));
    y = Math.min(frame.height - 1, Math.max(0, y));
    stats.inside++;
    const info = text ? await resolvePlaceInfo(text, place) : null;
    if (info) {
      stats.withText++;
      stats.matchedBy ??= {};
      stats.matchedBy[info.via] = (stats.matchedBy[info.via] ?? 0) + 1;
    }
    let description = info?.description ?? "";
    if (info?.isGroup) {
      // The map bundles nearby places under the main one ("Korvosa, 65 locations"). The main place is
      // real, so keep it, with its own text if it has one and the list of the places bundled with it.
      stats.groups++;
      const own = placeNameIndex(text).get(normaliseName(info.name));
      description = `${own && own.link === info.link ? own.description : ""}<h3>Places here</h3>${info.members}`;
    }
    const name = info?.name || place.label;
    if (!name) {
      stats.unnamed++;
      continue;
    }
    places.push({
      id: place.fid, kind: "place", fid: place.fid, name, link: info?.link ?? "", description,
      category: categoryOf(place.icon), importance: place.importance, x, y, bundled: !!info?.isGroup,
      icon: place.icon, lon: place.lon, lat: place.lat
    });
  }
  // The same place can be in the map several times, bundled with different neighbours. Keep one:
  // the unbundled record if there is one, otherwise the most important.
  const near = 3 * (frame.pxPerMile ?? 1);
  const unique = [];
  for (const place of places.sort((a, b) => a.bundled - b.bundled || a.importance - b.importance)) {
    const twin = unique.some((other) => other.name === place.name && Math.hypot(other.x - place.x, other.y - place.y) < near &&
      (other.bundled || place.bundled));
    if (!twin) unique.push(place);
  }
  places.splice(0, places.length, ...unique);
  await foldIntoSettlements(frame, places, text);
  // The poles are not in the map data, so add them when the frame covers one
  for (const [name, latitude] of [["North Pole", 90], ["South Pole", -90]]) {
    const [x, y] = frame.toPixel(frame.centreLon, latitude);
    if (x >= 0 && y >= 0 && x < frame.width && y < frame.height) {
      places.push({ id: `pole-${latitude}`, kind: "place", fid: `pole-${latitude}`, name, link: "", description: `<p>The ${name.toLowerCase().replace(" pole", "ern pole")} of the map.</p>`, category: "pole", importance: -1, x, y });
    }
  }
  const order = { pole: -1, capital: 0, city: 1, town: 2, site: 3, inside: 4 };
  places.sort((a, b) => order[a.category] - order[b.category] || a.importance - b.importance || a.name.localeCompare(b.name));
  stats.named = places.filter((p) => p.kind === "place" && !String(p.id).startsWith("pole-")).length;
  return { places, haveText: !!text, stats };
}

// Shows the "what to add" window and waits for an answer. Places can become pins and labels;
// other names (rivers, areas, regions) can only become labels. "view" holds what the preview needs.
// "before" is the answer that asked for another number of pixels per hex: its choices are kept, and its window is replaced.
function askWhatToExport(items, saved, view = null, before = null) {
  return new Promise((resolve) => {
    const pinCats = { pole: true, capital: true, city: true, town: true, site: false, inside: false, ...(saved?.pinCats ?? {}) };
    const labelCats = { pole: true, capital: true, city: true, town: true, site: false, inside: false, river: true, area: true, region: true, ...(saved?.labelCats ?? {}) };
    const options = {
      playersSee: !!saved?.playersSee, playersSeeLabels: saved?.playersSeeLabels ?? true, symbols: !!saved?.symbols, grain: GRAINS[saved?.grain] ? saved.grain : "off",
      legend: saved?.legend ?? true, compass: saved?.compass ?? true, scale: saved?.scale ?? true,
      embedPins: !!saved?.embedPins, embedLabels: !!saved?.embedLabels, embedExtras: !!saved?.embedExtras,
      regions: !!saved?.regions, regionCosts: regionCosts(saved?.regionCosts)
    };
    const look = saved?.look ?? markLook();   // changed here, and saved when the hex map is made
    let quality = saved?.quality ?? savedImageQuality();
    const sameAs = labelKey;
    const showAnyway = new Set(look.showAnyway);   // names that stay although they cover another
    const always = (item, on) => {
      if (on) showAnyway.add(labelKey(item));
      else showAnyway.delete(labelKey(item));
      look.showAnyway = [...showAnyway];
    };
    const chosenOf = (kept, cats) => (i) => kept?.get(sameAs(i)) ?? !!cats[i.category];
    const pins = new Set(items.filter((i) => i.kind === "place").filter(chosenOf(before?.kept.pins, pinCats)).map((i) => i.id));
    const labels = new Set(items.filter(chosenOf(before?.kept.labels, labelCats)).map((i) => i.id));

    const overlay = document.createElement("div");
    overlay.className = "ghm-modal";
    const panelBox = document.createElement("div");
    panelBox.className = "ghm-modal-box";
    overlay.appendChild(panelBox);
    let column = panelBox;   // where the next part of the window goes
    const add = (tag, text, className) => {
      const element = document.createElement(tag);
      if (text !== undefined) element.textContent = text;
      if (className) element.className = className;
      column.appendChild(element);
      return element;
    };
    const checkbox = (checked, onChange, disabled = false, name = "") => {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked;
      input.disabled = disabled;
      if (name) input.setAttribute("aria-label", name);
      input.addEventListener("change", () => { onChange(input.checked); showPreview(); });
      return input;
    };
    const spacer = () => {
      const element = document.createElement("span");
      element.className = "ghm-modal-spacer";
      return element;
    };

    add("h2", "Add to the map");
    const columns = add("div", undefined, "ghm-modal-columns");
    const choices = document.createElement("div");
    const side = document.createElement("div");
    side.className = "ghm-modal-side";
    columns.append(choices, side);

    column = side;
    let preview = null;
    if (view) {
      const holder = add("div", undefined, "ghm-modal-view");
      const canvas = document.createElement("canvas");
      canvas.className = "ghm-modal-preview";
      canvas.width = view.picture.width;
      canvas.height = view.picture.height;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Preview of the map");
      const busy = document.createElement("span");
      busy.className = "ghm-modal-busy";
      const showBusy = (text, part) => {
        if (view.failed) return;
        const step = `${text ?? (view.ready() ? "Updating the preview..." : "Drawing the details...")}${part ? ` ${Math.round(part * 100)}%` : ""}`;
        busy.textContent = view.ready() ? step : `Quick preview. ${step}`;
      };
      showBusy();
      if (view.job) {
        view.job.tell = (text, part) => showBusy(text === "Drawing the map..." ? "Drawing the details..." : text, part);
        view.job.done.then(() => {
          if (view.closed) return;
          showBusy();
          showPreview();
        }, (error) => {
          if (view.closed) return;
          console.error("Golarion Hex Map | could not draw the map:", error);
          view.failed = true;
          busy.textContent = `The map could not be drawn: ${error?.message ?? error}`;
          busy.hidden = false;
        });
      }
      preview = mapPreview(canvas, view, busy);
      const tools = document.createElement("div");
      tools.className = "ghm-modal-zoom";
      for (const [icon, text, act] of [["plus", "Zoom in", () => preview.zoom(1.6)], ["minus", "Zoom out", () => preview.zoom(1 / 1.6)], ["expand", "Show the whole map", () => preview.whole()]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.title = text;
        button.setAttribute("aria-label", text);
        button.innerHTML = `<i class="fa-solid fa-${icon}"></i>`;
        button.addEventListener("click", act);
        tools.append(button);
      }
      holder.append(canvas, busy);
      column.append(tools);
    }
    // The size of the image, under the preview
    let showSize = () => {}, showSaved = () => {};
    if (view) {
      const { width, height, hexPx } = view.frame;
      const pixels = document.createElement("input");
      Object.assign(pixels, { type: "number", min: 20, max: 1000, step: 1, value: hexPx, title: "How many pixels of the image one hex takes up, from flat side to flat side. More pixels give a sharper but bigger image." });
      pixels.addEventListener("change", () => {
        const wanted = Math.min(1000, Math.max(20, Math.round(Number(pixels.value))));   // Foundry's grid cannot be smaller than 20
        if (!(Number(pixels.value) > 0) || wanted === hexPx) pixels.value = hexPx;
        else finish("resize", wanted);
      });
      const slider = document.createElement("input");
      Object.assign(slider, { type: "range", min: 0.5, max: 1, step: 0.05, value: quality, title: "Lower makes smaller files, higher makes much larger ones. 90% is a good balance." });
      const shown = document.createElement("output");
      const showQuality = () => { shown.textContent = `${Math.round(quality * 100)}%`; slider.setAttribute("aria-valuetext", shown.textContent); };
      slider.addEventListener("input", () => { quality = Number(slider.value); showQuality(); showSize(); saveSoon(); });
      showQuality();
      const row = add("div", undefined, "ghm-modal-image");
      for (const [id, text, ...controls] of [["hexPixels", "Pixels per hex", pixels], ["imageQuality", "Image quality", slider, shown]]) {
        const label = document.createElement("label");
        label.textContent = text;
        label.htmlFor = controls[0].id = `ghm-look-${id}`;
        row.append(label, ...controls);
      }
      const info = add("p", undefined, "ghm-image-info");
      const tooBig = !view.job;
      const size = `Image: ${width.toLocaleString("en-US")} x ${height.toLocaleString("en-US")} pixels`;
      info.classList.toggle("ghm-too-big", tooBig);
      let latest = 0, waiting = 0;
      showSize = () => {
        const mine = ++latest;
        clearTimeout(waiting);
        if (tooBig) {
          info.textContent = `${size}. That is too big: at most ${MAX_IMAGE_SIDE.toLocaleString("en-US")} on each side. Choose fewer pixels per hex, or a frame with fewer hexes.`;
          return;
        }
        const large = width * height > 100e6 ? " This is a very large image and may be too much for your computer." : "";
        info.textContent = `${size}, file ${estimatedMegabytes(view.frame, { ...options, quality })}.${large}`;
        if (!view.ready()) return;
        const unwanted = () => mine !== latest || view.closed;
        waiting = setTimeout(async () => {
          try {
            const megabytes = await view.megabytes({ ...options }, quality, unwanted);
            if (megabytes !== null && !unwanted()) info.textContent = `${size}, file about ${niceMegabytes(megabytes)} MB.${large}`;
          } catch (error) {
            if (!unwanted()) console.warn("Golarion Hex Map | could not work out the file size:", error);
          }
        }, 600);
      };
      // The size of the file itself, once it has been saved ahead
      showSaved = (blob) => {
        latest++;
        clearTimeout(waiting);
        info.textContent = `${size}, file ${niceMegabytes(blob.size / 1048576)} MB.`;
      };
    }
    const saveSoon = () => view?.saveAhead({ pins, labels, symbols: options.symbols, grain: options.grain, quality, look, options }, showSaved);
    const summary = add("p");
    let turnedOff = new Set();   // the names the last preview turned off
    const updateSummary = () => { summary.textContent = `${items.length === 1 ? "1 place or label was" : `${items.length} places and labels were`} found in this frame. Selected: ${pins.size} ${pins.size === 1 ? "pin" : "pins"} and ${labels.size - turnedOff.size} ${labels.size - turnedOff.size === 1 ? "label" : "labels"}.`; };
    updateSummary();
    if (view) side.querySelector(".ghm-modal-zoom").prepend(add("p", "This is how the map will look. Scroll to zoom in and drag to move around.", "ghm-modal-note"));

    // Draws the preview again after a change; only the last of several quick changes is shown
    let turn = 0;
    let sizedFor = "";
    const showPreview = async () => {
      const mine = ++turn;
      if (!view) return;
      await new Promise((ready) => { mapDocument().defaultView.requestAnimationFrame(ready); });
      if (mine !== turn) return;
      const chosen = items.filter((i) => labels.has(i.id));
      const { family, spots, hidden } = await placeLabels(view.frame, chosen, look);
      if (mine !== turn) return;
      showTurnedOff(hidden);
      const chosenPins = items.filter((i) => i.kind === "place" && pins.has(i.id));
      await preview.update({ family, spots, pins: chosenPins, options, look });
      // Only what is in the picture itself counts for its size
      const inPicture = JSON.stringify([options.symbols, options.grain, view.style, view.ready()]);
      if (mine === turn && inPicture !== sizedFor) {
        sizedFor = inPicture;
        showSize();
      }
      if (mine === turn) saveSoon();
    };

    column = choices;

    // Choose by group. Each row keeps its list checkboxes in step.
    const pinBoxes = new Map();
    const labelBoxes = new Map();
    const cell = (text) => {
      const element = document.createElement("span");
      element.textContent = text;
      return element;
    };
    add("div", undefined, "ghm-modal-group ghm-modal-head").append(cell("Places and labels"), cell("Pin"), cell("Label"));
    const categoryRows = [...PLACE_CATEGORIES.map((c) => ({ ...c, pin: true })), ...LABEL_CATEGORIES.map((c) => ({ ...c, pin: false }))];
    // Only a tick or untick of a whole group is remembered for next time, not choices of single places
    const chosenPinCats = {};
    const chosenLabelCats = {};
    for (const category of categoryRows) {
      const members = items.filter((i) => i.category === category.id);
      const row = document.createElement("div");
      row.className = "ghm-modal-group";
      const pinInput = category.pin
        ? checkbox(members.length > 0 && members.every((i) => pins.has(i.id)), (on) => {
          chosenPinCats[category.id] = on;
          for (const member of members) {
            if (on) pins.add(member.id);
            else pins.delete(member.id);
            const box = pinBoxes.get(member.id);
            if (box) box.checked = on;
          }
          updateSummary();
        }, members.length === 0, `Pins: ${category.label}`)
        : null;
      const labelInput = checkbox(members.length > 0 && members.every((i) => labels.has(i.id)), (on) => {
        chosenLabelCats[category.id] = on;
        for (const member of members) {
          if (on) labels.add(member.id);
          else {
            labels.delete(member.id);
            always(member, false);
          }
          const box = labelBoxes.get(member.id);
          if (box) box.checked = on;
        }
        updateSummary();
      }, members.length === 0, `Labels: ${category.label}`);
      row.append(cell(`${category.label} (${members.length})`), pinInput ?? spacer(), labelInput);
      if (!members.length) row.classList.add("ghm-modal-none");
      column.appendChild(row);
    }

    // Individual choices, folded away until wanted
    const single = add("details", undefined, "ghm-modal-single");
    column = single;
    add("summary", "Choose single places and labels");
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Find a place or label in this list...";
    search.className = "ghm-modal-search";
    single.appendChild(search);
    const list = add("div", undefined, "ghm-modal-list");
    const listHead = document.createElement("div");
    listHead.className = "ghm-modal-group ghm-modal-head ghm-modal-list-head";
    listHead.append(cell("Name"), cell("Pin"), cell("Label"));
    list.appendChild(listHead);
    const rows = [];
    // Places inside a settlement are listed under it, hidden until its button is clicked
    const childrenOf = new Map();
    for (const item of items) {
      if (item.parent === undefined) continue;
      if (!childrenOf.has(item.parent)) childrenOf.set(item.parent, []);
      childrenOf.get(item.parent).push(item);
    }
    const open = new Set();
    const applyFilter = () => {
      const needle = search.value.trim().toLowerCase();
      for (const [row, name, parent] of rows) {
        row.hidden = needle ? !name.includes(needle) : parent !== undefined && !open.has(parent);
      }
    };
    const ordered = items.filter((i) => i.parent === undefined).flatMap((i) => [i, ...(childrenOf.get(i.id) ?? [])]);
    for (const item of ordered) {
      const row = document.createElement("label");
      row.className = item.parent === undefined ? "ghm-modal-group ghm-modal-item" : "ghm-modal-group ghm-modal-item ghm-modal-child";
      let pinInput = null;
      if (item.kind === "place") {
        pinInput = checkbox(pins.has(item.id), (on) => {
          if (on) pins.add(item.id);
          else pins.delete(item.id);
          updateSummary();
        }, false, `Pin: ${item.name}`);
        pinBoxes.set(item.id, pinInput);
      }
      const labelInput = checkbox(labels.has(item.id), (on) => {
        if (on) labels.add(item.id);
        else labels.delete(item.id);
        always(item, on);   // a name chosen by itself is always shown
        updateSummary();
      }, false, `Label: ${item.name}`);
      labelBoxes.set(item.id, labelInput);
      const tag = document.createElement("span");
      tag.className = "ghm-modal-tag";
      tag.textContent = item.category;
      const name = cell(item.name);
      name.className = "ghm-modal-name";
      const children = item.kind === "place" ? childrenOf.get(item.id) : null;
      if (children) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "ghm-modal-toggle";
        const caption = () => { toggle.textContent = `${open.has(item.id) ? "\u25be Hide" : "\u25b8 Show"} ${children.length} inside`; };
        caption();
        toggle.addEventListener("click", (event) => {
          event.preventDefault();
          if (open.has(item.id)) open.delete(item.id);
          else open.add(item.id);
          caption();
          applyFilter();
        });
        name.append(toggle);
      }
      name.append(tag);
      row.append(name, pinInput ?? spacer(), labelInput);
      list.appendChild(row);
      rows.push([row, item.name.toLowerCase(), item.parent]);
    }
    applyFilter();
    search.addEventListener("input", applyFilter);

    // The terrain style window, in front of this one. Saving it shows in the preview.
    let styleWindow = null;
    const openStyle = async () => {
      if (styleWindow?.rendered) return;
      await foundry.applications.instances.get("golarion-hexmap-symbols")?.close();
      styleWindow = new TerrainSymbolSettings({ classes: ["ghm-over-modal"] });
      styleWindow.onSaved = async () => {
        view.restyle();
        showPreview();
      };
      const { windowId } = mapWindow?.window ?? {};   // beside this window, also when the map is popped out
      styleWindow.render({ force: true, ...(windowId ? { window: { windowId } } : {}) });
    };

    column = choices;
    const option = (id, text, disabled = false) => {
      const row = add("label", undefined, "ghm-modal-row");
      row.dataset.option = id;
      const input = checkbox(options[id] && !disabled, (on) => { options[id] = on; showWhoSees(); }, disabled);
      row.append(input, ` ${text}`);
      return input;
    };
    // Everyone sees what is part of the picture, so then there is nothing to choose
    const seen = [];
    const showWhoSees = () => {
      for (const { input, id, embed } of seen) {
        input.disabled = options[embed];
        input.checked = options[embed] || options[id];
      }
    };
    add("h3", "Pins and labels");
    const field = (id, text, control, shown) => {
      const row = add("div", undefined, "ghm-modal-field");
      row.dataset.field = id;
      const label = document.createElement("label");
      label.textContent = text;
      label.htmlFor = control.id = `ghm-look-${id}`;
      row.append(label, control);
      if (shown) row.append(shown);
    };
    const sizeField = (id, text) => {
      const input = document.createElement("input");
      input.type = "range";
      // 100% is in the middle, as in the terrain style window
      Object.assign(input, { min: -SLIDER_REACH, max: SLIDER_REACH, step: 0.5 });
      input.value = toSlider(MARK_RANGE, look[id]);
      const output = document.createElement("output");
      const show = () => {
        output.textContent = `${Math.round(look[id] * 100)}%`;
        input.setAttribute("aria-valuetext", output.textContent);
      };
      input.addEventListener("input", () => {
        look[id] = Math.round(fromSlider(MARK_RANGE, Number(input.value)) / MARK_RANGE.step) / Math.round(1 / MARK_RANGE.step);
        show();
        showPreview();
      });
      show();
      field(id, text, input, output);
    };
    sizeField("exportIconScale", "Size of icons");
    sizeField("exportTextScale", "Size of labels");
    const fonts = foundry.applications.settings?.menus?.FontConfig?.getAvailableFonts?.() ?? [];
    const fontList = document.createElement("select");
    for (const name of [...new Set([look.labelFont, ...fonts])].sort((a, b) => a.localeCompare(b))) {
      const choice = new Option(name, name, false, name === look.labelFont);
      choice.style.fontFamily = `"${name}"`;
      fontList.add(choice);
    }
    fontList.addEventListener("change", () => { look.labelFont = fontList.value; showPreview(); });
    field("labelFont", "Label font", fontList);
    const adjustRow = add("label", undefined, "ghm-modal-row");
    adjustRow.dataset.option = "adjustLabels";
    adjustRow.append(checkbox(!!look.adjustLabels, (on) => { look.adjustLabels = on; }), " Adjust label positions to avoid overlap");
    // The names that were turned off, to turn them on again
    const offNote = add("p", undefined, "ghm-modal-note");
    offNote.textContent = "These labels are turned off because they would cover another one. Check a label to show it anyway.";
    const offList = add("div", undefined, "ghm-modal-off");
    offNote.hidden = offList.hidden = true;
    const offBoxes = new Map();
    const showTurnedOff = (hidden) => {
      turnedOff = new Set(hidden.map((i) => i.id));
      for (const item of items) {
        const box = labelBoxes.get(item.id);
        if (box) box.checked = labels.has(item.id) && !turnedOff.has(item.id);
        // A name that was turned on here stays in the list, so it can be turned off again
        const listed = labels.has(item.id) && (turnedOff.has(item.id) || (offBoxes.has(item.id) && showAnyway.has(labelKey(item))));
        if (listed && !offBoxes.has(item.id)) {
          const row = document.createElement("label");
          const input = checkbox(false, (on) => always(item, on), false, `Show anyway: ${item.name}`);
          row.append(input, ` ${item.name}`);
          offList.append(row);
          offBoxes.set(item.id, input);
        } else if (!listed && offBoxes.has(item.id)) {
          offBoxes.get(item.id).parentElement.remove();
          offBoxes.delete(item.id);
        }
        if (listed) offBoxes.get(item.id).checked = !turnedOff.has(item.id);
      }
      offNote.hidden = offList.hidden = !offBoxes.size;
      updateSummary();
    };
    add("h3", "In the map");
    if (view) {
      const style = add("button", undefined, "ghm-modal-style");
      style.type = "button";
      style.innerHTML = '<i class="fa-solid fa-mountain"></i> Adjust Terrain Style';
      style.addEventListener("click", openStyle);
    }
    option("symbols", "Terrain symbols (trees, mountains, hills, reeds and dunes)");
    const grains = document.createElement("select");
    for (const [id, text] of Object.entries(GRAINS)) grains.add(new Option(text, id, false, id === options.grain));
    grains.addEventListener("change", () => { options.grain = grains.value; showPreview(); });
    field("grain", "Paper grain", grains);
    add("h3", "Map extras");
    const north = view?.contents.north ?? true;
    option("legend", "Legend");
    option("compass", north ? "Compass rose" : "Compass rose (not here: north points different ways across this map)", !north);
    option("scale", "Scale");
    // Regions are not in the picture, so the preview does not change with them
    add("h3", "Movement");
    const terrainShown = view?.hasTerrain ?? true;
    const regionBox = option("regions", terrainShown ? "Terrain regions with movement costs" : "Terrain regions with movement costs (not here: the map shows no terrain)", !terrainShown);
    const costRows = add("div", undefined, "ghm-modal-costs");
    column = costRows;
    for (const { id, label } of REGION_TERRAINS) {
      if (view && !view.contents.present.has(id) && !(id === "water" && view.contents.present.has("deep"))) continue;
      const costs = document.createElement("select");
      for (const [cost, text] of Object.entries(REGION_COSTS)) costs.add(new Option(text, cost, false, Number(cost) === options.regionCosts[id]));
      costs.addEventListener("change", () => { options.regionCosts[id] = Number(costs.value); });
      field(`cost-${id}`, label, costs);
    }
    add("p", "Each hex counts as the terrain that covers most of it, but a hex with a city, town or village is never water. You can change the regions and their costs later with Foundry's Region Controls.", "ghm-modal-note");
    column = choices;
    const showCosts = () => { costRows.hidden = !regionBox.checked; };
    regionBox.addEventListener("change", showCosts);
    showCosts();
    add("h3", "Let players see right away");
    seen.push({ id: "playersSee", embed: "embedPins", input: option("playersSee", "The pins") },
      { id: "playersSeeLabels", embed: "embedLabels", input: option("playersSeeLabels", "The labels") });
    showWhoSees();
    add("p", "What you leave off is only visible to you until you share it.", "ghm-modal-note");
    add("h3", "Embed in the map");
    option("embedPins", "Embed pins");
    option("embedLabels", "Embed labels");
    option("embedExtras", "Embed map extras (legend, compass rose and scale)");
    add("p", "Embedded items are part of the picture: everyone sees them, and they cannot be clicked, moved or hidden. Embedded pins have no journal pages.", "ghm-modal-note");

    column = panelBox;
    const buttons = add("div", undefined, "ghm-modal-buttons");
    const working = document.createElement("div");
    working.className = "ghm-modal-working";
    working.hidden = true;
    const bar = document.createElement("progress");
    Object.assign(bar, { className: "ghm-progress-bar", max: 1, value: 0 });
    bar.setAttribute("aria-label", "Progress");
    const doing = document.createElement("div");
    doing.setAttribute("role", "status");
    working.append(doing, bar);
    buttons.append(working);
    const progress = (text, part) => {
      working.hidden = false;
      doing.textContent = part === undefined ? text : `${text} ${Math.round(part * 100)}%`;
      if (part === undefined) bar.removeAttribute("value");
      else bar.value = part;
    };
    const finish = (action, hexPx) => {
      turn++;   // no more previews
      preview?.stop();
      if (styleWindow?.rendered) styleWindow.close();
      // The window stays while the hex map is made, to show how far it is
      columns.inert = true;
      panelBox.classList.add("ghm-modal-done");
      for (const button of buttons.querySelectorAll("button")) button.disabled = true;
      const answer = { action, window: { progress, close: () => overlay.remove() } };
      if (action === "cancel" || !view) overlay.remove();
      if (action === "resize") progress("Loading the preview...");
      if (action === "cancel") {
        resolve(answer);
        return;
      }
      // The symbols and paper grain are settings of their own; everything else is remembered with the choices
      const { symbols, grain, ...kept } = options;
      resolve({
        ...answer, pins, labels, symbols, grain, quality, look, hexPx, options: kept,
        kept: {
          pins: new Map(items.map((i) => [sameAs(i), pins.has(i.id)])), labels: new Map(items.map((i) => [sameAs(i), labels.has(i.id)])),
          scroll: panelBox.scrollTop, single: single.open
        },
        choices: { version: 2, pinCats: { ...pinCats, ...chosenPinCats }, labelCats: { ...labelCats, ...chosenLabelCats }, ...kept }
      });
    };
    if (view) view.cancel = () => finish("cancel");   // for when the map window is closed
    for (const [action, text] of [["create", "Create Hex Map"], ["cancel", "Cancel"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.disabled = action === "create" && !!view && !view.job;
      button.addEventListener("click", () => finish(action));
      buttons.appendChild(button);
    }
    mapDocument().body.appendChild(overlay);
    if (before) {
      single.open = before.kept.single;
      panelBox.scrollTop = before.kept.scroll;
      before.window.close();
    }
    showSize();
    showPreview();
  });
}

// The preview in the "Add to the map" window: the map just as it will be made, to zoom into and move around
function mapPreview(canvas, view, busy) {
  const { frame } = view;
  const ctx = canvas.getContext("2d");
  const whole = canvas.width / frame.width;
  const closest = Math.max(1, whole * 3);
  const spot = { scale: whole, x: 0, y: 0 };   // the part in sight: its corner in the scene, and its scale
  let marks = null, options = {};
  let ground = null;   // the last finished picture of the ground, and the part it shows
  let turn = 0, timer = 0;

  const show = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (ground) {
      const { part } = ground, grown = spot.scale / part.scale;
      ctx.drawImage(ground.canvas, (part.x - spot.x) * spot.scale, (part.y - spot.y) * spot.scale, canvas.width * grown, canvas.height * grown);
    }
    if (marks) drawMarks(ctx, frame, marks, { ...spot, iconScale: marks.iconScale });
  };
  // Paints the ground again if it has changed or another part is in sight. Until then the old picture is moved along.
  const renew = async () => {
    const mine = ++turn;
    const part = { ...spot };
    const stage = `${view.ready()} ${view.style}`;   // from the quick drawing or the full one, and in which terrain style
    const key = JSON.stringify([part, !!options.symbols, options.grain, stage]);
    if (ground?.key === key) return;
    busy.hidden = false;
    try {
      const unwanted = () => mine !== turn;
      // The first time in each stage, the map is shown without its symbols until those are ready
      if (options.symbols && ground?.stage !== stage) {
        const plain = await view.paint(canvas.width, canvas.height, part, { ...options, symbols: false }, unwanted);
        if (unwanted()) return;
        ground = { canvas: plain, part, key: "", stage };
        show();
      }
      const painted = await view.paint(canvas.width, canvas.height, part, options, unwanted);
      if (unwanted()) return;
      ground = { canvas: painted, part, key, stage };
      show();
    } catch (error) {
      if (mine === turn && error?.message !== NOT_NEEDED) console.error("Golarion Hex Map | could not draw the preview:", error);
    } finally {
      if (mine === turn) busy.hidden = view.ready() || (!view.job && !view.failed);
    }
  };
  const move = (scale, x, y) => {
    spot.scale = Math.max(whole, Math.min(closest, scale));
    spot.x = Math.max(0, Math.min(frame.width - canvas.width / spot.scale, x));
    spot.y = Math.max(0, Math.min(frame.height - canvas.height / spot.scale, y));
    canvas.classList.toggle("ghm-zoomed", spot.scale > whole);
    show();
    clearTimeout(timer);
    timer = setTimeout(renew, 150);
  };
  // Zooms while the point at px, py on the canvas stays where it is
  const zoom = (factor, px = canvas.width / 2, py = canvas.height / 2) => {
    const scale = Math.max(whole, Math.min(closest, spot.scale * factor));
    move(scale, spot.x + px / spot.scale - px / scale, spot.y + py / spot.scale - py / scale);
  };
  const at = (event) => {
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) * canvas.width) / box.width, ((event.clientY - box.top) * canvas.height) / box.height];
  };
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoom(2 ** (-Math.sign(event.deltaY) * 0.4), ...at(event));
  }, { passive: false });
  let grip = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    grip = at(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!grip) return;
    const now = at(event);
    move(spot.scale, spot.x - (now[0] - grip[0]) / spot.scale, spot.y - (now[1] - grip[1]) / spot.scale);
    grip = now;
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => { grip = null; });

  return {
    zoom, whole: () => move(whole, 0, 0),
    update: ({ family, spots, pins, options: chosen, look }) => {
      options = { ...chosen };
      const extras = view.extras.draw(options, pinPaths(pins), markBoxes(frame, pins, spots, look.exportIconScale), family);
      marks = { extras, pins, spots, family, pictures: view.extras.pictures, iconScale: look.exportIconScale };
      show();
      return renew();
    },
    stop: () => { turn++; clearTimeout(timer); view.closed = true; }
  };
}

// Draws pins and names, and over them the legend and compass, onto a picture of the map: the preview, or the scene's own image
function drawMarks(ctx, frame, { extras = [], pins = [], spots = [], family, pictures }, { scale = 1, x = 0, y = 0, iconScale = markLook().exportIconScale } = {}) {
  ctx.save();
  // Everything is drawn in the pixels of the scene; the canvas can show a part of it, smaller or larger
  const from = [-x * scale, -y * scale];
  ctx.setTransform(scale, 0, 0, scale, ...from);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const pin of [...pins].reverse()) {   // the most important ones on top
    const path = pinIcon(pin).src;
    const image = pictures.get(path);
    const side = pinSizeIn(frame, iconScale) * (isCapital(path) ? CAPITAL_SIZE : 1);
    if (image) ctx.drawImage(image, pin.x - side / 2, pin.y - side / 2, side, side);
  }
  const { colour, halo } = sceneLabelLook();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const { item, left, top, width, height, rotation, fontPx } of spots) {
    ctx.setTransform(scale, 0, 0, scale, ...from);
    ctx.translate(left + width / 2, top + height / 2);
    ctx.rotate(rotation * DEG);
    ctx.font = `${fontPx}px "${family}", sans-serif`;
    ctx.lineWidth = Math.max(2, fontPx / 5);
    ctx.strokeStyle = halo ?? "#000000";
    ctx.strokeText(item.name, 0, 0);
    ctx.fillStyle = colour;
    ctx.fillText(item.name, 0, 0);
  }
  // The legend and compass go over everything, as in a scene
  ctx.setTransform(scale, 0, 0, scale, ...from);
  for (const { canvas, left, top } of extras) ctx.drawImage(canvas, left, top);
  ctx.restore();
}

// The boxes that pins and names take up in the scene
const LEAST_PIN = 32;   // the smallest pin Foundry can save
const pinSizeIn = (frame, iconScale) => Math.max(LEAST_PIN, frame.hexPx * 0.16) * 2 * iconScale;   // at 100% twice the wiki's size, as names are
const markBoxes = (frame, pins, spots, iconScale) => {
  const size = pinSizeIn(frame, iconScale);
  return [...spots, ...pins.map((pin) => ({ left: pin.x - size / 2, top: pin.y - size / 2, width: size, height: size }))];
};

// The icon files a scene's legend has to explain
const pinPaths = (pins) => pins.map((pin) => pinIcon(pin).src);

async function uploadFile(blob, fileName, folder) {
  const FilePickerClass = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const parts = folder.split("/");
  for (let i = 1; i <= parts.length; i++) {
    try { await FilePickerClass.createDirectory("data", parts.slice(0, i).join("/")); } catch (error) { /* already there */ }
  }
  const response = await FilePickerClass.upload("data", folder, new File([blob], fileName, { type: blob.type }), {}, { notify: false });
  if (!response?.path) throw new Error(`Foundry did not accept the upload of ${fileName}.`);
  return response.path;
}

const canvasToBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The browser could not save an image."))), type, quality);
});

// The wiki map's own icon for each kind of place. Foundry does not allow pins under 32 pixels, so the
// pictures have empty space around the icon: a 32 pixel pin shows it at twice the wiki's size.
const PIN_ICONS = new Set([
  "city-major", "city-major-capital", "city-large", "city-large-capital", "city-medium", "city-medium-capital",
  "city-small", "city-small-capital", "location-castle", "location-castle-ruin", "location-city-ruins", "location-graveyard",
  "location-manor-house", "location-mountain", "location-other", "location-temple", "location-tower"
]);

// The picture and tint for a place in the chosen colour. Foundry's tint only colours the white parts, so black icons
// and most capitals have pictures of their own.
function pinIcon(place, colour = "#ffffff") {
  const fallback = { capital: "city-large-capital", city: "city-large", town: "city-small" }[place.category] ?? "location-other";
  const name = PIN_ICONS.has(place.icon) ? place.icon : fallback;
  const folder = { "#ffffff": "pins-white", [BLACK]: "pins-black", [PIN_RED]: "pins-red" }[colour];
  const own = folder && (colour === BLACK) !== isCapital(name);
  return { src: `modules/${MODULE_ID}/sprites/${own ? folder : "pins"}/${name}.png`, tint: colour === PIN_RED && !own ? colour : "#ffffff" };
}

// The wiki's icons have their own outline, so this module's pins do without Foundry's dark square and border.
// A pin's own text, shown while pointing at it, is left out when the scene already has a label with that name.
Hooks.on("refreshDrawing", (drawing) => {
  // Red and black labels get a wider outline than Foundry's and a light glow instead of a black shadow, so they stay readable.
  // Not if someone has given the label another colour since.
  const halo = drawing.document?.getFlag(MODULE_ID, "halo");
  if (!halo || !drawing.text?.style || ![RED, BLACK].includes(String(drawing.document.textColor).toLowerCase())) return;
  Object.assign(drawing.text.style, {
    stroke: halo, strokeThickness: Math.max(3, Math.round(drawing.document.fontSize / 5)), dropShadowColor: halo, lineJoin: "round"
  });
});

Hooks.on("refreshNote", (note) => {
  if (!note.document?.getFlag(MODULE_ID, "pin")) return;
  if (isUnderExtra(note.document)) note.visible = false;
  const shrink = note.document.getFlag(MODULE_ID, "shrink");
  if (shrink && note.controlIcon) note.controlIcon.size = note.document.iconSize * shrink;
  if (note.controlIcon?.bg) note.controlIcon.bg.visible = false;
  if (note.controlIcon?.border) note.controlIcon.border.alpha = 0;
  if (note.tooltip?.visible) {
    const name = note.document.text;
    const labelled = note.document.parent?.drawings?.some((d) => !d.hidden && d.text === name && d.getFlag(MODULE_ID, "label"));
    if (labelled) note.tooltip.visible = false;
  }
});

// Whether a pin lies under a legend, compass rose or scale. Foundry draws pins above all tiles, whatever their
// elevation, so such a pin is not shown at all; it comes back when the tile is moved, hidden or deleted.
function isUnderExtra(pin) {
  const reach = pin.iconSize * (pin.getFlag(MODULE_ID, "shrink") ?? 1) * 0.3;   // the icon itself, without the empty space around it
  return !!pin.parent?.tiles?.some((tile) => {
    if (tile.hidden || !tile.getFlag(MODULE_ID, "extra")) return false;
    // The pin as seen from the middle of the tile, turned along with it
    const dx = pin.x - tile.x, dy = pin.y - tile.y;
    const turn = -(tile.rotation ?? 0) * DEG;
    const x = Math.abs(dx * Math.cos(turn) - dy * Math.sin(turn)), y = Math.abs(dx * Math.sin(turn) + dy * Math.cos(turn));
    return Math.hypot(Math.max(0, x - tile.width / 2), Math.max(0, y - tile.height / 2)) < reach;
  });
}
for (const change of ["createTile", "updateTile", "deleteTile"]) {
  Hooks.on(change, (tile) => {
    if (!tile.getFlag(MODULE_ID, "extra") || tile.parent !== globalThis.canvas?.scene) return;
    for (const note of globalThis.canvas.notes?.placeables ?? []) {
      if (note.document.getFlag(MODULE_ID, "pin")) note.renderFlags.set({ refreshVisibility: true });
    }
  });
}

// One journal page per selected place, and a map note for each, placed on the map
async function createPins(scene, frame, places, sceneName, playersSee, colour, onProgress, look = markLook()) {
  onProgress?.(`Creating ${places.length} pins...`, 0.97);
  const levels = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  const pages = places.map((place, index) => ({
    name: place.name, sort: (index + 1) * 1000, type: "text",
    text: { content: journalText(place), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS?.HTML ?? 1 }
  }));
  const journal = await getDocumentClass("JournalEntry").create({
    name: `${sceneName} - places`, pages,
    ownership: { default: playersSee ? levels.OBSERVER : levels.NONE }
  });
  const ordered = journal.pages.contents.sort((a, b) => a.sort - b.sort);
  const offset = mapOffset(scene);
  const pinSize = pinSizeIn(frame, look.exportIconScale);
  // Pins below Foundry's smallest size are saved at that size, with how much smaller to show them
  const sizeOf = (place) => {
    const size = Math.round(isCapital(pinIcon(place, colour).src) ? pinSize * CAPITAL_SIZE : pinSize);
    return { iconSize: Math.max(LEAST_PIN, size), flags: { [MODULE_ID]: { pin: true, ...(size < LEAST_PIN ? { shrink: size / LEAST_PIN } : {}) } } };
  };
  const notes = places.map((place, index) => ({
    x: Math.round(place.x + offset.x), y: Math.round(place.y + offset.y), entryId: journal.id, pageId: ordered[index]?.id,
    text: place.name, texture: pinIcon(place, colour),
    ...sizeOf(place), fontSize: Math.max(18, Math.round(frame.hexPx * 0.11)),
    textAnchor: CONST.TEXT_ANCHOR_POINTS?.BOTTOM ?? 1, textColor: colour === PIN_RED ? RED : colour, global: false
  }));
  const created = await scene.createEmbeddedDocuments("Note", notes);
  return created?.length ?? scene.notes.size;
}

// How deep two boxes, which may be turned, reach into each other: 0 if they are clear of each other
function boxOverlap(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) >= Math.hypot(a.width, a.height) / 2 + Math.hypot(b.width, b.height) / 2) return 0;
  const axes = (box) => [[Math.cos(box.rotation * DEG), Math.sin(box.rotation * DEG)], [-Math.sin(box.rotation * DEG), Math.cos(box.rotation * DEG)]];
  const ofA = axes(a), ofB = axes(b);
  const half = (box, [along, across], [x, y]) => (Math.abs(along[0] * x + along[1] * y) * box.width + Math.abs(across[0] * x + across[1] * y) * box.height) / 2;
  let least = Infinity;
  for (const axis of [...ofA, ...ofB]) {
    const depth = half(a, ofA, axis) + half(b, ofB, axis) - Math.abs(dx * axis[0] + dy * axis[1]);
    if (depth <= 0) return 0;
    least = Math.min(least, depth);
  }
  return least;
}

// The spots where the name of a river, area or region may go, the best first: its own spot, then others close by
function spotsNearby({ x, y, rotation = 0, course }, width, height) {
  const spots = [];
  const add = (px, py, turn, along, across, bend = 0) => spots.push({
    bend,
    x: px - Math.sin(turn * DEG) * across, y: py + Math.cos(turn * DEG) * across, rotation: turn, far: Math.hypot(along, across * 2)
  });
  if (course?.length > 1) {
    // Along the river, turned to follow it, on the line or right beside it
    const lengths = [0];
    for (let i = 1; i < course.length; i++) lengths.push(lengths[i - 1] + Math.hypot(course[i][0] - course[i - 1][0], course[i][1] - course[i - 1][1]));
    const total = lengths.at(-1);
    const pointAt = (length) => {
      const wanted = Math.max(0, Math.min(total, length));
      const i = Math.max(1, lengths.findIndex((l) => l >= wanted));
      const part = (wanted - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return [0, 1].map((k) => course[i - 1][k] + (course[i][k] - course[i - 1][k]) * part);
    };
    const own = lengths[course.findIndex((p) => p[0] === x && p[1] === y)] ?? total / 2;
    const step = Math.max(height / 2, total / 200);
    for (let length = own % step; length <= total; length += step) {
      const [px, py] = pointAt(length), start = pointAt(length - width / 3), end = pointAt(length + width / 3);
      let turn = Math.atan2(end[1] - start[1], end[0] - start[0]) / DEG;
      if (turn > 90) turn -= 180;
      if (turn < -90) turn += 180;
      // How far the river strays from a straight name here, in lines
      let bend = 0;
      const chord = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
      for (let k = -4; k <= 4; k++) {
        const [qx, qy] = pointAt(length + (k * width) / 8);
        bend = Math.max(bend, Math.abs((end[0] - start[0]) * (qy - start[1]) - (end[1] - start[1]) * (qx - start[0])) / chord / height);
      }
      for (const across of [0, -0.8, 0.8]) add(px, py, turn, length - own, across * height, bend);
    }
  }
  else {
    const [cos, sin] = [Math.cos(rotation * DEG), Math.sin(rotation * DEG)];
    for (let across = -1; across <= 1; across += 0.25) {
      for (let along = -0.5; along <= 0.5; along += 0.125) add(x + cos * along * width, y + sin * along * width, rotation, along * width, across * height);
    }
  }
  return [{ x, y, rotation, far: 0, bend: 1 }, ...spots.sort((a, b) => a.far - b.far)];
}

// What tells a name apart, also after the map was drawn again with other pixels per hex
const labelKey = (item) => (item.kind === "place" ? item.id : `${item.category}|${item.name}`);
const MINOR_OVERLAP = 0.05;   // how much of a name, or of what it touches, may be covered

// Which part of the smaller of two boxes, which may be turned, the other covers: 0 to 1
// The box of just the letters of a name, without the space around them
const lettersOf = (box) => (box.fontPx ? { ...box, width: (box.width - 8) / 1.12, height: box.fontPx * 0.8 } : box);

function coveredShare(a, b) {
  if (!boxOverlap(a, b)) return 0;
  const [cosA, sinA, cosB, sinB] = [Math.cos(a.rotation * DEG), Math.sin(a.rotation * DEG), Math.cos(b.rotation * DEG), Math.sin(b.rotation * DEG)];
  const [across, down] = [60, 10];
  let inside = 0;
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const u = ((i + 0.5) / across - 0.5) * a.width, v = ((j + 0.5) / down - 0.5) * a.height;
      const x = a.x + u * cosA - v * sinA - b.x, y = a.y + u * sinA + v * cosA - b.y;
      if (Math.abs(x * cosB + y * sinB) < b.width / 2 && Math.abs(y * cosB - x * sinB) < b.height / 2) inside++;
    }
  }
  const area = a.width * a.height;
  return Math.min(1, ((inside / (across * down)) * area) / Math.min(area, b.width * b.height));
}

// Works out where each chosen name goes and how large it is. Used for the drawings in a scene and for the preview.
// Names that would cover another are turned off ("hidden"), except those in "showAnyway", which the user turned on.
async function placeLabels(frame, items, { exportIconScale: iconScale, exportTextScale: textScale, labelFont: family, adjustLabels = false, showAnyway = [] } = markLook()) {
  const always = new Set(showAnyway);
  const hidden = [];
  try { await Promise.all([...new Set([document, mapDocument()])].map((page) => page.fonts.load(`16px "${family}"`))); } catch (error) { /* use whatever is available */ }
  const measure = document.createElement("canvas").getContext("2d");
  // Foundry takes text from 8 to 256 pixels. The limits are for the size of all names together, so they stay in proportion.
  const townSize = Math.max(8, Math.min(256 / Math.max(...Object.values(LABEL_SIZES)), frame.hexPx * 0.2 * textScale));
  const sized = (item) => {
    const fontPx = Math.round(townSize * (item.size ?? 1));
    measure.font = `${fontPx}px "${family}", sans-serif`;
    return { fontPx, width: measure.measureText(item.name).width * 1.12 + 8, height: fontPx * 1.5 };
  };

  // Place names avoid each other, most important first
  const placed = [];
  const overlaps = (box) => placed.some((o) => box.left < o.left + o.width && box.left + box.width > o.left && box.top < o.top + o.height && box.top + box.height > o.top);
  for (const item of items.filter((i) => i.kind === "place")) {
    const { fontPx, width, height } = sized(item);
    const gap = Math.round(pinSizeIn(frame, iconScale) * (isCapital(pinIcon(item).src) ? CAPITAL_SIZE : 1) * 0.44);   // clear of its own pin
    const spots = [
      { left: item.x + gap, top: item.y - height / 2 },
      { left: item.x - gap - width, top: item.y - height / 2 },
      { left: item.x - width / 2, top: item.y + gap },
      { left: item.x - width / 2, top: item.y - gap - height }
    ];
    const spot = spots.find((o) => o.left >= 0 && o.top >= 0 && o.left + width <= frame.width && o.top + height <= frame.height && !overlaps({ ...o, width, height }));
    if (spot || always.has(labelKey(item))) {
      const { left, top } = spot ?? spots[0];
      // One that is shown anyway may cover others, but still stays in the picture
      placed.push({ item, left: Math.max(0, Math.min(frame.width - width, left)), top: Math.max(0, Math.min(frame.height - height, top)), width, height, rotation: 0, fontPx });
    }
    else hidden.push(item);
  }
  // Rivers, areas and regions sit on the wiki's own spot, turned to follow the feature. They may move a little if the user
  // wants them adjusted, or if the edge of the map would cut them off: areas about a line, rivers along their course.
  const taken = placed.map(({ left, top, width, height, fontPx }) => ({ x: left + width / 2, y: top + height / 2, width, height, rotation: 0, fontPx }));
  const pin = pinSizeIn(frame, iconScale) * 0.5;
  for (const { x, y } of items.filter((i) => i.kind === "place")) taken.push({ x, y, width: pin, height: pin, rotation: 0 });
  // Half the room a turned name takes up across and down
  const reach = ({ rotation = 0 }, width, height) => {
    const [cos, sin] = [Math.abs(Math.cos(rotation * DEG)), Math.abs(Math.sin(rotation * DEG))];
    return [(width * cos + height * sin) / 2, (width * sin + height * cos) / 2];
  };
  const sticksOut = (spot, width, height) => {
    const { x, y } = spot, [w, h] = reach(spot, width, height);
    return Math.max(0, w - x) + Math.max(0, x + w - frame.width) + Math.max(0, h - y) + Math.max(0, y + h - frame.height);
  };
  // The closest spot where a name is whole; in the middle if it is longer than the map
  const movedInside = (spot, width, height) => {
    const [w, h] = reach(spot, width, height);
    const within = (at, half, size) => (half * 2 > size ? size / 2 : Math.max(half, Math.min(size - half, at)));
    return { ...spot, x: within(spot.x, w, frame.width), y: within(spot.y, h, frame.height) };
  };
  const found = new Map();
  const turns = { region: 0, area: 1, river: 2 };   // the largest first; rivers have the most room to move
  const first = (item) => (always.has(labelKey(item)) ? 0 : 1);   // names turned on by hand stay, so others make room for them
  // Names that have to move away from the edge come last, so they do not take the place of one that stays
  const cutOff = new Set(items.filter((i) => {
    if (i.kind !== "label") return false;
    const { width, height } = sized(i);
    return sticksOut(i, width, height) > 0;
  }));
  for (const item of items.filter((i) => i.kind === "label").sort((a, b) => first(a) - first(b) || cutOff.has(a) - cutOff.has(b) || turns[a.category] - turns[b.category] || b.size - a.size)) {
    const { fontPx, width, height } = sized(item);
    const line = height * 0.8;
    const river = item.course?.length > 1;
    const limit = river ? width * 1.25 : height * 2;
    const own = { x: item.x, y: item.y, rotation: item.rotation ?? 0, far: 0 };
    let nearby = [own], edge = 1;   // how far over the edge of the map a name may go
    if (cutOff.has(item)) {
      // A river's name looks for a stretch further along; pushed straight inside it may leave its river, so that comes last
      const inside = movedInside(own, width, height);
      edge = sticksOut(inside, width, height) + 0.01;
      nearby = river ? [...spotsNearby(item, width, height), { ...inside, far: limit, bend: 1 }] : spotsNearby(inside, width, height);
    } else if (adjustLabels) nearby = spotsNearby(item, width, height);
    let best = null, least = Infinity;
    for (const spot of nearby) {
      if (spot.far > limit || sticksOut(spot, width, height) > edge) continue;
      const box = { ...spot, width, height: line, fontPx };
      let covered = 0;   // in lines
      for (const other of taken) covered += boxOverlap(box, other) / line;
      const steep = Math.max(0, Math.abs(spot.rotation) - 30) / 60;
      const score = (spot.far / limit) * 0.5 + covered * 5 + (river ? Math.min(2, spot.bend ?? 0) * 0.35 + steep * 0.4 : 0);
      if (score < least) [best, least] = [box, score];
    }
    if (!always.has(labelKey(item)) && taken.reduce((sum, other) => sum + coveredShare(lettersOf(best), lettersOf(other)), 0) > MINOR_OVERLAP) {
      hidden.push(item);
      continue;
    }
    taken.push(best);
    found.set(item, { item, left: best.x - width / 2, top: best.y - height / 2, width, height, rotation: best.rotation, fontPx });
  }
  const others = items.filter((i) => found.has(i)).map((item) => found.get(item));
  return { family, spots: [...placed, ...others], hidden };
}

// Makes each chosen label its own text drawing, so it can be selected, moved, edited, hidden or deleted
async function createLabelDrawings(scene, frame, items, { colour, halo }, playersSee, onProgress, look = markLook()) {
  onProgress?.(`Creating ${items.length} labels...`, 0.98);
  const { family, spots } = await placeLabels(frame, items, look);
  const fillNone = CONST.DRAWING_FILL_TYPES?.NONE ?? 0;
  const offset = mapOffset(scene);
  const drawings = spots.map(({ item, left, top, width, height, rotation, fontPx }) => ({
    x: Math.round(left + offset.x), y: Math.round(top + offset.y), rotation: Math.round(rotation),
    shape: { type: "r", width: Math.ceil(width), height: Math.ceil(height) },
    fillType: fillNone, fillColor: "#000000", fillAlpha: 0,
    strokeWidth: 0, strokeColor: "#000000", strokeAlpha: 0,
    text: item.name, fontFamily: family, fontSize: fontPx, textColor: colour, textAlpha: 1,
    hidden: !playersSee, locked: false,   // hidden ones are only seen by the Game Master
    flags: { [MODULE_ID]: { label: true, kind: item.category, ...(halo ? { halo } : {}) } }
  }));
  let made = 0;
  for (let i = 0; i < drawings.length; i += 150) {
    const created = await scene.createEmbeddedDocuments("Drawing", drawings.slice(i, i + 150));
    made += created?.length ?? 0;
  }
  return made;
}

/* ---------- Legend, compass rose and scale of a scene ---------- */

// Everything the legend may show that is in this frame. "picture" is a small copy of the drawn map.
function sceneContents(frame, terrain, picture) {
  const present = new Set(terrain?.seen ?? []);
  if (terrain) {
    const counts = new Array(8).fill(0);
    let land = 0;
    const deep = hexToRgb(ART.tints.deep), shallow = hexToRgb(ART.water);
    const { data } = picture.getContext("2d").getImageData(0, 0, picture.width, picture.height);
    let deepCount = 0, sampled = 0;
    for (let y = 0; y < picture.height; y++) {
      for (let x = 0; x < picture.width; x++) {
        const i = Math.min(terrain.height - 1, Math.floor(((y + 0.5) / picture.height) * terrain.height)) * terrain.width
          + Math.min(terrain.width - 1, Math.floor(((x + 0.5) / picture.width) * terrain.width));
        const code = terrain.classes[i];
        sampled++;
        counts[code]++;
        if (!code && !terrain.clear[i]) land++;
        if (code !== WATER_CODE) continue;
        const p = (y * picture.width + x) * 4;
        const far = (to) => Math.hypot(data[p] - to[0], data[p + 1] - to[1], data[p + 2] - to[2]);
        if (far(deep) < far(shallow) && far(deep) < 6) deepCount++;   // not the blended colors along shores
      }
    }
    const enough = sampled * 0.0005;   // a few stray pixels do not count
    if (land > enough) present.add("land");
    for (const { terrain: id, code } of SCATTER_KINDS) if (counts[code] > enough) present.add(id);
    if (deepCount > enough) present.add("deep");
    if (counts[WATER_CODE] - deepCount > enough) present.add("water");
  }
  return { present, north: northVaries(frame) <= 20 };
}

/* ---------- Terrain regions ---------- */

// The terrain types that can become scene regions, with how many times slower travel is there. These are the usual values
// of Pathfinder's GM Core (page 209): 1 is open, 2 difficult and 3 greater difficult terrain. Water needs a boat or
// swimming, so it does not slow anyone down by itself.
const REGION_TERRAINS = [
  { id: "land", label: "Land", cost: 1 }, { id: "forest", label: "Forest", cost: 2 }, { id: "hills", label: "Hills", cost: 2 },
  { id: "mountains", label: "Mountains", cost: 3 }, { id: "swamp", label: "Swamp", cost: 3 }, { id: "desert", label: "Desert", cost: 2 },
  { id: "ice", label: "Ice", cost: 2 }, { id: "water", label: "Water", cost: 1 }
];
const REGION_COSTS = { 1: "x1 (open)", 2: "x2 (difficult)", 3: "x3 (greater difficult)" };
const regionCosts = (saved) => Object.fromEntries(REGION_TERRAINS.map(({ id, cost }) => [id, saved?.[id] in REGION_COSTS ? Number(saved[id]) : cost]));
// Ways of moving over the ground. "travel" and "deploy" are Pathfinder's, for a party and an army.
const GROUND_MOVES = ["walk", "travel", "deploy"];

// Which hexes belong to each terrain: a hex is water if more than half of it is and it has no city, town or village
// (user's wish), and otherwise the kind of land it has most of. Foundry's own grid says which hex a spot is in, so the regions always match the hexes of the scene.
function terrainHexes(scene, frame, { terrain, frame: drawn }, settlements) {
  const offset = mapOffset(scene);
  const toScene = (frame.width / drawn.width) * 2;   // terrain keeps every second pixel of its drawing
  const step = Math.max(1, Math.floor(frame.hexPx / toScene / 24));
  const land = REGION_TERRAINS.filter(({ id }) => id !== "water").map(({ id }) => ({ id, code: SCATTER_KINDS.find((kind) => kind.terrain === id)?.code ?? 0 }));
  const hexes = new Map();
  for (let y = 0; y < terrain.height; y += step) {
    for (let x = 0; x < terrain.width; x += step) {
      const px = (x + 0.5) * toScene, py = (y + 0.5) * toScene;
      if (px >= frame.width || py >= frame.height) continue;
      const { i, j } = scene.grid.getOffset({ x: px + offset.x, y: py + offset.y });
      const key = `${i}.${j}`;
      let hex = hexes.get(key);
      if (!hex) hexes.set(key, hex = { i, j, counts: new Array(8).fill(0), all: 0 });
      const spot = y * terrain.width + x;
      const code = terrain.classes[spot];
      if (!code && terrain.mixed[spot]) continue;   // a road, a building or the line between two terrains
      hex.counts[code]++;
      hex.all++;
    }
  }
  const settled = new Set(settlements.map((place) => {
    const { i, j } = scene.grid.getOffset({ x: place.x + offset.x, y: place.y + offset.y });
    return `${i}.${j}`;
  }));
  const found = new Map(REGION_TERRAINS.map(({ id }) => [id, []]));
  for (const { i, j, counts, all } of hexes.values()) {
    const most = land.reduce((best, kind) => (counts[kind.code] > counts[best.code] ? kind : best));
    found.get(counts[WATER_CODE] > all / 2 && !settled.has(`${i}.${j}`) ? "water" : most.id).push({ i, j });
  }
  return found;
}

// One scene region for each terrain in the frame, made of whole hexes, with Foundry's own setting for movement costs
async function createTerrainRegions(scene, frame, { draft, items }, costs) {
  const moves = CONFIG.RegionBehavior?.dataModels?.modifyMovementCost?.schema?.fields?.difficulties?.fields ?? { walk: true };
  const colours = { ...ART.tints, land: ART.land, water: ART.water };
  const settlements = items.filter((i) => i.kind === "place" && ["capital", "city", "town"].includes(i.category));   // with or without a pin
  const found = terrainHexes(scene, frame, draft, settlements);
  const regions = REGION_TERRAINS.filter(({ id }) => found.get(id).length).map(({ id, label }) => ({
    name: label, color: colours[id], shapes: [{ type: "grid", offsets: found.get(id) }],
    behaviors: [{
      name: "Movement cost", type: "modifyMovementCost",
      system: { difficulties: Object.fromEntries(GROUND_MOVES.filter((move) => move in moves).map((move) => [move, costs[id]])) }
    }],
    flags: { [MODULE_ID]: { terrain: id } }
  }));
  if (regions.length) await scene.createEmbeddedDocuments("Region", regions);
  return regions.length;
}

// How far north turns away from "up" anywhere in the frame, in degrees. It is up in the middle.
function northVaries(frame) {
  let most = 0;
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const [lon, lat] = frame.toLonLat((frame.width * i) / 4, (frame.height * j) / 4);
      if (Math.abs(lat) > 89) return 180;
      const [x0, y0] = frame.toPixel(lon, lat - 0.05);
      const [x1, y1] = frame.toPixel(lon, lat + 0.05);
      most = Math.max(most, Math.abs(Math.atan2(x1 - x0, y0 - y1)) / DEG);
    }
  }
  return most;
}

const paperColour = () => mixColours(ART.land, "#ffffff", 0.65);

// A classic eight-pointed star with an N on top
function drawCompass(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(size);
  const ctx = canvas.getContext("2d");
  const unit = size / 130;
  ctx.setTransform(unit, 0, 0, unit, size / 2, size * 0.56);
  ctx.lineJoin = "round";
  const shape = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const star = [];
  for (let i = 0; i < 16; i++) {
    const reach = i % 4 === 0 ? 52 : i % 2 === 0 ? 38 : 12.7;
    star.push([Math.sin((i * Math.PI) / 8) * reach, -Math.cos((i * Math.PI) / 8) * reach]);
  }
  ctx.font = '500 20px "Signika", sans-serif';
  ctx.textAlign = "center";
  // A light edge all round keeps it readable on dark ground
  ctx.strokeStyle = paperColour();
  ctx.lineWidth = 7;
  shape(star);
  ctx.stroke();
  ctx.strokeText("N", 0, -55);
  ctx.strokeStyle = ART.ink;
  ctx.lineWidth = 1.2;
  const point = (turn, reach, side, left, right) => {
    for (const [sign, colour] of [[-1, left], [1, right]]) {
      ctx.save();
      ctx.rotate(turn * DEG);
      shape([[0, -reach], [sign * side, -side], [0, 0]]);
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };
  for (const turn of [45, 135, 225, 315]) point(turn, 38, 7, ART.tints.hills, mixColours(ART.tints.hills, ART.ink, 0.25));
  for (const turn of [0, 90, 180, 270]) point(turn, 52, 9, "#ffffff", ART.ink);
  ctx.fillStyle = ART.ink;
  ctx.fillText("N", 0, -55);
  return canvas;
}

// The rows of a scene's legend: only what is in that scene
function legendRows(present, iconPaths, symbols) {
  const { tints, land, water } = ART;
  const rows = [["land", "Land", land], ["forest", "Forest", tints.forest], ["hills", "Hills", tints.hills], ["mountains", "Mountains", tints.mountains],
    ["desert", "Desert", tints.desert], ["swamp", "Swamp", tints.swamp], ["ice", "Ice", tints.ice], ["water", "Water", water], ["deep", "Deep water", tints.deep],
    ["building", "Building", tints.building]]
    .map(([id, label, colour]) => ({ id, label, colour, type: "swatch", symbols: symbols && SCATTER_KINDS.some((kind) => kind.terrain === id) }));
  rows.push(...[["road", "Road"], ["wall", "City wall"], ["bridge", "Bridge"], ["region", "Region border", []], ["subregion", "Subregion border", [0.32, 0.16]],
    ["nation", "Nation border", []], ["province", "Province border", [0.3, 0.3]], ["district", "District border", [0.12, 0.24]]]
    .map(([id, label, dash]) => ({ id, label, colour: tints[id], type: "line", dash: dash ?? [] })));
  const kinds = new Map();
  for (const path of iconPaths) {
    const name = path.split("/").at(-1).replace(/\.\w+$/, "");
    const id = isCapital(name) ? "city-major-capital" : name.startsWith("city-") ? "city-major" : name;
    if (!kinds.has(id)) kinds.set(id, path);
  }
  return [...rows.filter((row) => present.has(row.id)),
    ...PLACE_KINDS.filter(([id]) => kinds.has(id)).map(([id, label]) => ({ id, label, type: "icon", path: kinds.get(id) }))];
}

// The largest round number of miles that fits in this many pixels
function roundMiles(frame, pixels) {
  const most = pixels / frame.pxPerMile;
  const power = 10 ** Math.floor(Math.log10(most));
  return Number((power * [5, 2, 1].find((n) => n * power <= most * 1.000001)).toPrecision(1));
}

// What one hex stands for, such as "1 hex = 12 miles"
function hexScale({ hexMiles }) {
  return `1 hex = ${+hexMiles.toFixed(2)} ${hexMiles === 1 ? "mile" : "miles"}`;
}

// Draws the legend as a boxed panel, with the scale under it. Without rows it is a box with only the scale.
// "bar" draws the scale as a bar, for a legend that is part of the picture: Foundry's hexes are missing when that is printed.
function drawLegend(frame, rows, { scale, bar, family, pictures, patterns }) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = (size, bold) => `${bold ? 600 : 400} ${size}px "${family}", sans-serif`;
  const scaleText = hexScale(frame);
  let layout;
  // As large as is easy to read, but smaller when it would cover too much of the map
  for (let unit = Math.max(12, Math.min(64, Math.min(frame.width, frame.height) * 0.028)); ; unit *= 0.92) {
    const most = Math.max(6, Math.min(8, Math.floor((frame.height * 0.5) / (unit * 1.35)) - 4));
    const columns = Math.ceil(rows.length / most);
    const perColumn = Math.max(1, Math.ceil(rows.length / Math.max(1, columns)));   // columns of even length
    ctx.font = font(unit * 0.8);
    const text = Math.max(0, ...rows.map((row) => ctx.measureText(row.label).width));
    const column = unit * 2.1 + text;
    const inner = Math.max(unit * 8, scale && !bar ? ctx.measureText(scaleText).width : 0, columns * column + Math.max(0, columns - 1) * unit * 0.8);
    const title = rows.length ? unit * 1.5 : 0;
    const height = unit * 1.2 + title + (columns ? perColumn : 0) * unit * 1.35 + (scale ? unit * (bar ? 1.9 : 1.5) : 0);
    layout = { unit, perColumn, column, title, inner, width: inner + unit * 1.4, height };
    if ((layout.width <= frame.width * 0.38 && height <= frame.height * 0.5) || unit <= 9) break;
  }
  const { unit, perColumn, column, title, inner, width, height } = layout;
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const line = Math.max(1, unit * 0.08);
  ctx.beginPath();
  ctx.roundRect(line, line, canvas.width - 2 * line, canvas.height - 2 * line, unit * 0.25);
  ctx.fillStyle = paperColour();
  ctx.fill();
  ctx.lineWidth = line * 1.5;
  ctx.strokeStyle = ART.ink;
  ctx.stroke();
  const left = unit * 0.7;
  ctx.textBaseline = "middle";
  if (title) {
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit, true);
    ctx.textAlign = "center";
    ctx.fillText("Legend", canvas.width / 2, unit * 1.2);
  }
  ctx.textAlign = "left";
  rows.forEach((row, index) => {
    const x = left + Math.floor(index / perColumn) * (column + unit * 0.8);
    const y = unit * 0.6 + title + ((index % perColumn) + 0.5) * unit * 1.35;
    const wide = unit * 1.6, high = unit;
    if (row.type === "swatch") {
      ctx.fillStyle = row.colour;
      ctx.fillRect(x, y - high / 2, wide, high);
      const pattern = row.symbols ? patterns(row.id) : null;
      if (pattern) ctx.drawImage(pattern, 300, 300, 224, 140, x, y - high / 2, wide, high);
      ctx.lineWidth = line * 0.7;
      ctx.strokeStyle = ART.ink;
      ctx.strokeRect(x, y - high / 2, wide, high);
    } else if (row.type === "line") {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + wide, y);
      ctx.lineWidth = unit * 0.16;
      ctx.strokeStyle = row.colour;
      ctx.setLineDash(row.dash.map((part) => part * wide));
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const picture = pictures.get(row.path);
      const side = unit * 1.9;   // the files have empty space around the icon
      if (picture) ctx.drawImage(picture, x + (wide - side) / 2, y - side / 2, side, side);
    }
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit * 0.8);
    ctx.fillText(row.label, x + unit * 2.1, y);
  });
  if (scale && bar) {
    const miles = roundMiles(frame, Math.min(inner, unit * 11));
    const long = miles * frame.pxPerMile;
    const x = (canvas.width - long) / 2, y = canvas.height - unit * 0.85;
    ctx.beginPath();
    for (const part of [0, 0.5, 1]) {
      ctx.moveTo(x + long * part, y - unit * 0.25);
      ctx.lineTo(x + long * part, y + unit * 0.25);
    }
    ctx.moveTo(x, y);
    ctx.lineTo(x + long, y);
    ctx.lineWidth = line * 1.5;
    ctx.strokeStyle = ART.ink;
    ctx.stroke();
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit * 0.75);
    ctx.textAlign = "center";
    ctx.fillText(`${miles} ${miles === 1 ? "mile" : "miles"}`, canvas.width / 2, y - unit * 0.72);
  } else if (scale) {
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit * 0.8);
    ctx.textAlign = "center";
    ctx.fillText(scaleText, canvas.width / 2, canvas.height - unit * 1.3);
  }
  return canvas;
}

// Loads what the extras need, and returns a function that draws the chosen ones with their place on the map
async function prepareExtras(frame, contents, iconPaths) {
  try { await Promise.all([document.fonts.load(`16px "${markLook().labelFont}"`), document.fonts.load('500 16px "Signika"')]); } catch (error) { /* use whatever is available */ }
  const pictures = await loadIconPictures(iconPaths, pinColour());
  const made = new Map();
  const patterns = (terrain) => {
    if (!made.has(terrain)) {
      const image = makePatternImage(terrain);
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext("2d").putImageData(image, 0, 0);
      made.set(terrain, canvas);
    }
    return made.get(terrain);
  };
  // "marks" are the boxes of the pins and names in the scene, to stay clear of
  const forgetSymbols = () => made.clear();   // after their style has changed
  const draw = ({ legend, compass, scale, symbols, embedExtras }, paths, marks, family) => {
    const margin = Math.round(Math.min(frame.width, frame.height) * 0.02);
    const extras = [];
    // Takes the corner with the fewest pins and names under it; the first of the list when there is a tie
    const taken = new Set();
    const place = (canvas, corners) => {
      const spots = corners.filter((corner) => !taken.has(corner)).map((corner) => {
        const left = corner.endsWith("left") ? margin : frame.width - margin - canvas.width;
        const top = corner.startsWith("top") ? margin : frame.height - margin - canvas.height;
        const covered = marks.filter((m) => m.left < left + canvas.width && m.left + m.width > left && m.top < top + canvas.height && m.top + m.height > top).length;
        return { corner, left, top, covered };
      });
      const best = spots.reduce((a, b) => (b.covered < a.covered ? b : a));
      taken.add(best.corner);
      return { canvas, left: best.left, top: best.top };
    };
    const rows = legend ? legendRows(contents.present, paths, symbols) : [];
    if (rows.length || scale) {
      const canvas = drawLegend(frame, rows, { scale, bar: embedExtras, family, pictures, patterns });
      extras.push({ id: rows.length ? "legend" : "scale", name: rows.length ? "Map legend" : "Scale", ...place(canvas, ["bottom-left", "bottom-right", "top-left", "top-right"]) });
    }
    if (compass && contents.north) {
      const canvas = drawCompass(Math.max(90, Math.min(700, Math.min(frame.width, frame.height) * 0.16)));
      extras.push({ id: "compass", name: "Compass rose", ...place(canvas, ["top-right", "top-left", "bottom-right", "bottom-left"]) });
    }
    return extras;
  };
  return { draw, pictures, forgetSymbols };
}

// Puts the extras in the scene as tiles, so they can be moved, hidden or deleted
async function createExtraTiles(scene, extras, slug) {
  const offset = mapOffset(scene);
  const tiles = [];
  for (const { id, name, canvas, left, top } of extras) {
    const blob = await canvasToBlob(canvas, "image/webp", 0.95);
    const src = await uploadFile(blob, `${slug}-${id}-${Date.now()}.webp`, sceneFolder());
    // Foundry places a tile by its middle
    tiles.push({
      name, texture: { src, anchorX: 0.5, anchorY: 0.5 }, width: canvas.width, height: canvas.height,
      x: Math.round(left + canvas.width / 2 + offset.x), y: Math.round(top + canvas.height / 2 + offset.y),
      elevation: 1,   // above the labels, which are at 0; pins are handled by isUnderExtra
      flags: { [MODULE_ID]: { extra: id } }
    });
  }
  if (tiles.length) await scene.createEmbeddedDocuments("Tile", tiles);
}

// Shows or hides every map label of the scene being viewed (a Game Master action)
async function toggleMapLabels() {
  const scene = canvas.scene;
  const labels = scene?.drawings.filter((d) => d.getFlag(MODULE_ID, "label")) ?? [];
  const tiles = scene?.tiles.filter((t) => t.getFlag(MODULE_ID, "labels")) ?? [];   // from an earlier version
  if (!labels.length && !tiles.length) {
    ui.notifications.info("Golarion Hex Map: this hex map has no map labels.");
    return;
  }
  const hide = !(labels[0] ?? tiles[0]).hidden;
  if (labels.length) await scene.updateEmbeddedDocuments("Drawing", labels.map((d) => ({ _id: d.id, hidden: hide })));
  if (tiles.length) await scene.updateEmbeddedDocuments("Tile", tiles.map((t) => ({ _id: t.id, hidden: hide })));
}

// Foundry v14 keeps a scene's background image on a Level, not on the scene itself.
async function setSceneBackground(scene, path) {
  const levelsCount = scene.levels?.size ?? 0;
  const applied = () => (scene.levels?.size ?? 0) > 0
    ? scene.levels.contents[0].background?.src
    : scene.background?.src;

  if (levelsCount > 0) await scene.levels.contents[0].update({ background: { src: path } });
  else await scene.update({ background: { src: path } });

  if (applied() !== path) {
    try {
      await scene.createEmbeddedDocuments("Level", [{ name: "Map", background: { src: path } }]);
    } catch (error) {
      console.warn("Golarion Hex Map | could not add a level:", error);
    }
  }
  if (applied() !== path) {
    throw new Error("The hex map was created, but Foundry would not accept the background image. See the console (F12) for details.");
  }
}

function downloadBlob(blob, fileName) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// Makes the Foundry scene for an image that is already saved in Foundry's data folder.
// How far the map lies from the scene's top left corner, because of the padding around it
function mapOffset(scene) {
  const { sceneX = 0, sceneY = 0 } = scene.getDimensions?.() ?? {};
  return { x: sceneX, y: sceneY };
}

async function buildScene(frame, name, imagePath) {
  const types = CONST.GRID_TYPES;
  // Foundry's names are the other way round from this module's saved "odd" and "even": in Foundry's
  // "Even" grids the first row (or column) starts with a whole hex, which is this module's "odd".
  const gridType = frame.pointy
    ? (frame.even ? types.HEXODDR : types.HEXEVENR)
    : (frame.even ? types.HEXODDQ : types.HEXEVENQ);

  const scene = await getDocumentClass("Scene").create({
    name,
    background: { src: imagePath },
    width: frame.width,
    height: frame.height,
    padding: 0.05,   // a small empty border; the smallest step Foundry has
    grid: { type: gridType, size: frame.hexPx, distance: frame.flatMiles, units: "mi" },
    flags: {
      [MODULE_ID]: {
        centreLon: frame.centreLon, centreLat: frame.centreLat, width: frame.width, height: frame.height,
        hexesWide: frame.hexesWide, hexesHigh: frame.hexesHigh,
        hexPx: frame.hexPx, hexMiles: frame.hexMiles, circumference: frame.circumference,
        pointy: frame.pointy, even: frame.even,
        projection: "true", pxPerMile: frame.pxPerMile
      }
    }
  });
  await setSceneBackground(scene, imagePath);
  return scene;
}

const DRAFT_SIDE = 1792;
// Everything the export window needs, from a small drawing of the frame that is quickly made. It is drawn from the same
// detailed map data as the large one, so no places are missing.
async function prepareExport(frame, keep) {
  const harvested = new Map();
  const harvestedLabels = new Map();
  harvestLocations.report = undefined;
  const longest = Math.max(frame.width, frame.height);
  const shrunk = Math.max(1, longest / DRAFT_SIDE);
  const detail = longest > MAX_IMAGE_SIDE ? Math.min(3, shrunk) : shrunk;   // too large to be made anyway, so roughly is enough
  const side = Math.ceil(DRAFT_SIDE / Math.ceil((DRAFT_SIDE * detail) / 8200) / 32) * 32;   // a hidden map larger than this needs too much memory
  const draft = { frame: shrunk === 1 ? frame : buildFrame(frame.centreLon, frame.centreLat, { hexesWide: frame.hexesWide, hexesHigh: frame.hexesHigh, hexPx: frame.hexPx / shrunk, skipHexes: true }) };
  draft.terrain = map?.getLayoutProperty("geometry--fill", "visibility") === "none" ? null : terrainCollector(draft.frame);
  const regionLabels = harvestRegionLabels(frame, harvestedLabels);
  regionLabels.catch(() => {});   // told below
  draft.canvas = await renderFrameImage(draft.frame, null, {
    detail, side, keep, terrain: draft.terrain, onPiece: (helper) => { harvestLocations(helper, harvested); harvestLabels(helper, harvestedLabels); }
  });

  await regionLabels;
  if (placeTextCache?.failed) placeTextCache = null;   // a hex map is worth another try
  if (searchPointCache?.failed) searchPointCache = null;
  const { places, haveText, stats } = await preparePlaces(frame, harvested);
  // Absalom is both a city and a nation: one label with the name is enough
  const placeNames = new Set(places.filter((p) => p.category !== "inside").map((p) => p.name));
  const items = [...places, ...prepareLabels(frame, harvestedLabels).filter((label) => label.category !== "region" || !placeNames.has(label.name))];
  if (placeTextCache?.failed || searchPointCache?.failed) {
    ui.notifications.warn(
      "Golarion Hex Map: some names and descriptions could not be loaded from the server, so some places have no description or are not listed. " +
      "To get them all, click Cancel and then Create Hex Map again."
    );
  } else if (haveText && stats.inside >= 5 && stats.withText < stats.inside * 0.3) {
    ui.notifications.warn(
      `Golarion Hex Map: only ${stats.withText} of the ${stats.inside} places in this frame were found in the place information files, so most pins will have no description or wiki link. ` +
      "The files with names and descriptions are probably from another version than the map. You can check them under Map Data in the module's settings."
    );
  }
  const report = harvestLocations.report ?? {};
  console.log("Golarion Hex Map | place records:", JSON.parse(JSON.stringify(report)), "| places seen by the map:", stats, "| names found:", harvestedLabels.size, "| items offered:", items.length);
  if (!places.some((p) => p.kind === "place")) {
    ui.notifications.warn(
      `Golarion Hex Map: no places could be added. The hidden map was asked ${report.calls ?? 0} times and returned ${report.rawSource ?? 0} place records ` +
      `(${report.rawRendered ?? 0} by the second method${report.error ? `; error: ${report.error}` : ""}). ` +
      `Rejected: ${JSON.stringify(report.rejected ?? {})}. Sample: ${JSON.stringify(report.sample ?? null)}. ` +
      `${stats.seen} places were kept, ${stats.inside} inside the frame, ${stats.withText} of those found in the place information files (${stats.filesLoaded} entries loaded), ` +
      `${stats.groups} were groups and ${stats.unnamed} had no name.`
    );
  }
  if (!haveText) ui.notifications.warn("Golarion Hex Map: the files with names and descriptions are missing (see Map Data in the module's settings), so only places whose names are in the map are listed.");
  const contents = sceneContents(frame, draft.terrain, smallCopy(draft.canvas, frame));
  const extras = await prepareExtras(frame, contents, pinPaths(places));
  return { frame, draft, items, contents, extras };
}

// A copy of a drawing of the frame, small enough to show all of it in the preview
function smallCopy(canvas, frame) {
  const small = Math.min(1, 900 / Math.max(frame.width, frame.height));
  const picture = document.createElement("canvas");
  picture.width = Math.round(frame.width * small);
  picture.height = Math.round(frame.height * small);
  const context = picture.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, 0, 0, picture.width, picture.height);
  return picture;
}

// Draws the full map while the choices are made. The places of the shores and terrain symbols are worked out once, for
// the preview and the finished map.
function drawFullMap(frame, withTerrain, keep) {
  const terrain = withTerrain ? terrainCollector(frame) : null;
  const plans = {};
  const job = { frame, terrain, canvas: null, stopped: false, style: 0, tell: null };
  const tell = (text, part) => job.tell?.(text, part);
  const timed = async (text, work) => {
    const start = performance.now();
    const result = await work;
    console.info(`Golarion Hex Map | ${((performance.now() - start) / 1000).toFixed(1)} s  ${text}`);
    return result;
  };
  job.shorePlan = () => (plans.shores === undefined ? (plans.shores = terrain ? planShores(frame, terrain) : null) : plans.shores);
  job.symbolPlan = () => {
    if (!plans.symbols) {
      const { style } = job;
      const plan = plans.symbols = timed("placing the terrain symbols", planTerrainSymbols(frame, terrain, tell, () => job.stopped || job.style !== style));
      plan.catch(() => { if (plans.symbols === plan) plans.symbols = undefined; });
    }
    return plans.symbols;
  };
  // All symbols at half size, painted once: there can be many thousands, too many to draw for every change of the preview
  const SHEET = 0.5;
  job.symbolSheet = () => (plans.sheet ??= (async () => {
    const { style } = job;
    const sheet = document.createElement("canvas");
    sheet.width = Math.ceil(frame.width * SHEET);
    sheet.height = Math.ceil(frame.height * SHEET);
    const ctx = sheet.getContext("2d");
    ctx.setTransform(SHEET, 0, 0, SHEET, 0, 0);
    await (await job.symbolPlan()).slowly(ctx, { x: 0, y: 0, width: frame.width, height: frame.height }, () => job.closed || job.stopped || job.style !== style);
    return sheet;
  })());
  // After a change of the terrain style, which counts for the preview and the finished map
  job.restyle = () => {
    job.style++;
    plans.shores = plans.symbols = plans.sheet = undefined;
  };
  job.forgetAhead = () => {
    if (!job.ahead) return;
    clearTimeout(job.ahead.timer);
    job.ahead.stopped = true;
    job.ahead = null;
  };
  job.stop = () => {
    job.stopped = true;
    job.forgetAhead();
  };
  job.freeMemory = () => {
    if (plans.shores) plans.shores.sheet.width = 0;
    plans.sheet = undefined;
  };
  const draw = async () => {
    try {
      await new Promise((ready) => { setTimeout(ready, 300); });   // so the window and its preview show first
      const canvas = await timed("drawing the map", renderFrameImage(frame, tell, { terrain, keep, unwanted: () => job.stopped }));
      job.picture = smallCopy(canvas, frame);
      job.canvas = canvas;
    } finally {
      forgetHiddenMap(keep);
    }
  };
  job.done = draw();
  job.done.catch(() => {});   // told to whoever waits for it
  return job;
}

// The chosen pins, labels and extras, with what of them becomes part of the picture
async function chooseMarks({ frame, items, extras }, { pins: pinIds, labels: labelIds, symbols, look, options }) {
  const pins = items.filter((i) => i.kind === "place" && pinIds.has(i.id));
  const labels = items.filter((i) => labelIds.has(i.id));
  const { family, spots } = await placeLabels(frame, labels, look);
  const chosen = extras.draw({ ...options, symbols }, pinPaths(pins), markBoxes(frame, pins, spots, look.exportIconScale), family);
  const { embedPins, embedLabels, embedExtras } = options;
  return {
    pins, labels, extras: chosen,
    embedded: { extras: embedExtras ? chosen : [], pins: embedPins ? pins : [], spots: embedLabels ? spots : [], family, pictures: extras.pictures }
  };
}

// Tells apart choices that give another picture. Pins, labels and extras only count when they are embedded.
function pictureKey({ pins, labels, symbols, grain, quality, look, options }, style) {
  const { embedPins, embedLabels, embedExtras, legend, compass, scale } = options;
  const marks = embedPins || embedLabels || embedExtras
    ? [embedPins, embedLabels, embedExtras, legend, compass, scale, look, [...pins].sort(), [...labels].sort()] : null;
  return JSON.stringify([symbols, grain, quality, style, marks]);
}

// Turns the drawn map into the finished picture: blending, shores, symbols, paper, and what is embedded
async function finishPicture(canvas, job, { symbols, grain, look }, embedded, { report = null, unwanted = () => false } = {}) {
  const { frame, terrain } = job;
  const context = canvas.getContext("2d");
  const step = (text, part) => {
    if (unwanted()) throw new Error(NOT_NEEDED);
    report?.(text, part);
  };
  if (terrain) {
    await blendGround(canvas, frame, terrain, terrainBlend(), (text, part) => step(text, 0.4 + 0.05 * part));
    step("Drawing the shores...", 0.45);
    await breathe();
    if (job.shorePlan()) paintShores(context, job.shorePlan());
    if (symbols) {
      if (report) job.tell = (text, part = 0) => report(text, 0.46 + 0.14 * part);
      const paint = await job.symbolPlan();
      step("Drawing terrain symbols...", 0.6);
      await breathe();
      await paint.slowly(context, { x: 0, y: 0, width: frame.width, height: frame.height }, unwanted);
    }
  }
  step("Finishing the picture...", 0.64);
  applyParchmentFinish(context, frame, grain);
  // After the finish, so its shading and grain do not make names and the legend harder to read
  if (embedded) drawMarks(context, frame, embedded, { iconScale: look.exportIconScale });
}

// Finishes and saves a copy of the picture while the export window is still open, once nothing in it has changed for a
// while. job.ahead then has the image file, for choices with the same key.
const AHEAD_AFTER = 1000;
const AHEAD_PIXELS = 100e6;   // larger maps would need too much memory for a copy
function saveAhead(prepared, job, choice, style, whenSaved) {
  const { frame } = job;
  if (!job.canvas || job.stopped || job.closed || frame.width * frame.height > AHEAD_PIXELS) return;
  const key = pictureKey(choice, style);
  if (job.ahead?.key === key) return;
  job.forgetAhead();
  const own = { ...choice, pins: new Set(choice.pins), labels: new Set(choice.labels), look: { ...choice.look }, options: { ...choice.options } };
  const ahead = job.ahead = { key, stopped: false, blob: null };
  const unwanted = () => ahead.stopped || job.stopped;
  const work = async () => {
    const start = performance.now();
    const copy = document.createElement("canvas");
    try {
      copy.width = frame.width;
      copy.height = frame.height;
      copy.getContext("2d").drawImage(job.canvas, 0, 0);
      const { embedded } = await chooseMarks(prepared, own);
      await finishPicture(copy, job, own, embedded, { unwanted });
      // Without enough memory a browser can leave a canvas empty without an error
      const sample = document.createElement("canvas");
      sample.width = sample.height = 8;
      const look = sample.getContext("2d", { willReadFrequently: true });
      look.drawImage(copy, 0, 0, 8, 8);
      if (look.getImageData(0, 0, 8, 8).data.some((v, i) => i % 4 === 3 && v < 250)) throw new Error("There was no room for a second picture.");
      if (unwanted()) throw new Error(NOT_NEEDED);
      const blob = await canvasToBlob(copy, "image/webp", own.quality);
      if (!unwanted()) console.info(`Golarion Hex Map | ${((performance.now() - start) / 1000).toFixed(1)} s  saving the image in the background`);
      return blob;
    } finally {
      copy.width = 0;   // gives its memory back
    }
  };
  ahead.timer = setTimeout(() => {
    ahead.blob = work();
    ahead.blob.then((blob) => { if (!unwanted()) whenSaved?.(blob); }, (error) => {
      if (error?.message !== NOT_NEEDED) console.warn("Golarion Hex Map | could not save the image in the background, so it is saved at the end:", error);
    });
  }, AHEAD_AFTER);
}

// What the export window shows of the map, and how the preview is painted: from the small drawing until the full one is ready
function exportView(prepared, job) {
  const { frame, draft, contents, extras } = prepared;
  const view = { frame, contents, extras, job, hasTerrain: !!draft.terrain, style: 0, picture: smallCopy(draft.canvas, frame) };
  const small = view.picture.width / frame.width;
  const k = draft.canvas.width / frame.width;
  let draftShores;
  view.ready = () => !!job?.canvas;
  view.saveAhead = (choice, whenSaved) => { if (job) saveAhead(prepared, job, choice, view.style, whenSaved); };
  view.restyle = () => {
    extras.forgetSymbols();
    job?.restyle();
    draftShores = undefined;
    view.style++;
  };
  // Paints one part of the map as it will be when it is made, all but the pins, names and extras
  view.paint = async (width, height, part, { symbols, grain }, unwanted, source = null) => {
    const copy = document.createElement("canvas");
    copy.width = width;
    copy.height = height;
    const ctx = copy.getContext("2d", { willReadFrequently: true });
    const wide = width / part.scale, high = height / part.scale;
    ctx.imageSmoothingQuality = "high";
    if (!view.ready()) {
      ctx.drawImage(draft.canvas, part.x * k, part.y * k, wide * k, high * k, 0, 0, width, height);
      if (draft.terrain) {
        await blendGround(copy, draft.frame, draft.terrain, terrainBlend(), undefined, { scale: part.scale / k, x: part.x * k, y: part.y * k });
        if (draftShores === undefined) draftShores = planShores(draft.frame, draft.terrain);
        ctx.setTransform(part.scale / k, 0, 0, part.scale / k, -part.x * part.scale, -part.y * part.scale);
        if (draftShores) paintShores(ctx, draftShores);
      }
      ctx.setTransform(part.scale, 0, 0, part.scale, -part.x * part.scale, -part.y * part.scale);
      applyParchmentFinish(ctx, frame, grain);
      return copy;
    }
    const { terrain, canvas } = job;
    if (source) ctx.drawImage(source.sheet, source.x, source.y, width, height, 0, 0, width, height);
    else if (part.scale <= small * 1.001) ctx.drawImage(job.picture, 0, 0, width, height);
    else ctx.drawImage(canvas, part.x, part.y, wide, high, 0, 0, width, height);
    if (terrain) await blendGround(copy, frame, terrain, terrainBlend(), undefined, part);
    ctx.setTransform(part.scale, 0, 0, part.scale, -part.x * part.scale, -part.y * part.scale);
    if (terrain && job.shorePlan()) paintShores(ctx, job.shorePlan());
    if (terrain && symbols) {
      if (part.scale <= 0.7) ctx.drawImage(await job.symbolSheet(), 0, 0, frame.width, frame.height);
      else await (await job.symbolPlan()).slowly(ctx, { x: part.x, y: part.y, width: wide, height: high }, unwanted);
    }
    applyParchmentFinish(ctx, frame, grain);
    return copy;
  };
  // About how many megabytes the image file will be: pieces from all over the map are painted and saved together
  view.megabytes = async (options, quality, unwanted) => {
    const SIDE = 256;
    const across = Math.max(1, Math.min(4, Math.floor(frame.width / SIDE))), down = Math.max(1, Math.min(4, Math.floor(frame.height / SIDE)));
    const wide = Math.min(SIDE, frame.width), high = Math.min(SIDE, frame.height);
    const makeSheet = () => {
      const sheet = document.createElement("canvas");
      sheet.width = across * wide;
      sheet.height = down * high;
      return sheet;
    };
    const pieces = [];
    for (let row = 0; row < down; row++) {
      for (let column = 0; column < across; column++) {
        const x = Math.round(((column + 0.5) / across) * frame.width - wide / 2), y = Math.round(((row + 0.5) / down) * frame.height - high / 2);
        pieces.push({ x: Math.max(0, x), y: Math.max(0, y), column: column * wide, row: row * high });
      }
    }
    // All pieces are taken from the large picture at once, as reading from it can be slow
    const taken = makeSheet(), sheet = makeSheet();
    const from = taken.getContext("2d"), ctx = sheet.getContext("2d");
    for (const { x, y, column, row } of pieces) from.drawImage(job.canvas, x, y, wide, high, column, row, wide, high);
    for (const { x, y, column, row } of pieces) {
      const piece = await view.paint(wide, high, { scale: 1, x, y }, options, unwanted, { sheet: taken, x: column, y: row });
      await pause();
      if (unwanted()) return null;
      ctx.drawImage(piece, column, row);
    }
    const { size } = await canvasToBlob(sheet, "image/webp", quality);
    return ((size / (sheet.width * sheet.height)) * frame.width * frame.height) / 1048576;
  };
  return view;
}

let making = null;   // the hex map that is being made
const MAP_CLOSED = "The map window was closed.";
async function createSceneFromFrame(frame, name, onProgress) {
  const running = { job: null, view: null, window: null, chosen: false, left: false };
  const closed = new Promise((resolve, reject) => {
    // Closing the map window is the same as Cancel. Only once the map is drawn does the rest go on without the window.
    running.leave = () => {
      if (running.chosen && running.job.canvas) return;
      if (running.chosen) ui.notifications.warn("Golarion Hex Map: the map window was closed before the map was drawn, so no hex map was made.");
      running.left = true;
      reject(new Error(MAP_CLOSED));
      running.view?.cancel?.();
      running.job?.stop();
      hiddenMaps.forEach(dropHiddenMap);
    };
  });
  making = running;
  try {
    return await Promise.race([makeHexMap(frame, name, onProgress, running), closed]);
  } finally {
    if (making === running) making = null;
    running.job?.stop();
    running.window?.close();
  }
}

async function makeHexMap(frame, name, onProgress, running) {
  let saved = {};
  try { saved = JSON.parse(game.settings.get(MODULE_ID, "exportChoices")) ?? {}; } catch (error) { /* start fresh */ }
  // Choices saved before version 2 could have groups switched off by mistake, so start those afresh
  if (saved.version !== 2) saved = { playersSee: !!saved.playersSee };
  let choices = { ...saved, symbols: symbolsWanted(), grain: savedGrain(), quality: savedImageQuality() };

  // The window opens with a quick drawing, and the full map is drawn while the choices are made. After a change of the
  // number of pixels per hex both are made again.
  let prepared, answer, view;
  for (;;) {
    onProgress?.("Loading the preview...");
    const keep = {};   // the hidden map that makes both drawings
    try {
      prepared = await prepareExport(frame, keep);
      if (running.left) throw new Error(MAP_CLOSED);
    } catch (error) {
      forgetHiddenMap(keep);
      throw error;
    }
    const tooBig = frame.width > MAX_IMAGE_SIDE || frame.height > MAX_IMAGE_SIDE;
    const job = running.job = tooBig ? null : drawFullMap(frame, !!prepared.draft.terrain, keep);
    if (tooBig) forgetHiddenMap(keep);
    onProgress?.("Waiting for your choices...");
    answer = await askWhatToExport(prepared.items, choices, view = running.view = exportView(prepared, job), answer);
    running.window = answer.window;
    if (answer.action === "cancel") throw new Error("Cancelled. No hex map was made.");
    if (answer.action === "create") break;
    job?.stop();
    choices = { ...answer.choices, look: answer.look, symbols: answer.symbols, grain: answer.grain, quality: answer.quality };
    frame = buildFrame(frame.centreLon, frame.centreLat, { hexesWide: frame.hexesWide, hexesHigh: frame.hexesHigh, hexPx: answer.hexPx });
  }
  const { job, window: exportWindow } = running;
  running.chosen = true;
  job.closed = true;   // the preview needs nothing more
  // The image may have been saved already, or be on its way
  const ahead = job.ahead?.blob && job.ahead.key === pictureKey(answer, view.style) ? job.ahead : null;
  if (!ahead) job.forgetAhead();

  // Shares out the progress bar: each step gets its own part of it
  const report = onProgress;
  onProgress = (text, part) => {
    report?.(text, part);
    exportWindow.progress(text, part);
  };
  const step = (from, to) => (text, part = 0) => onProgress(text, from + (to - from) * part);

  // Which places and names should become pins and labels?
  let selection = null;
  let tiles = [];
  let embedded = null;
  const { symbols, grain, quality, look } = answer;
  const { showAnyway, ...lookSettings } = look;   // names turned on by hand are only for this hex map
  try {
    for (const [key, value] of Object.entries({ scatterSymbols: symbols, grain, imageQuality: quality, hexPixels: frame.hexPx, ...lookSettings })) {
      if (game.settings.get(MODULE_ID, key) !== value) await game.settings.set(MODULE_ID, key, value);
    }
    await game.settings.set(MODULE_ID, "exportChoices", JSON.stringify(answer.choices));
  } catch (error) {
    console.warn("Golarion Hex Map | could not save the choices:", error);
    ui.notifications.warn("Golarion Hex Map: your choices could not be saved for next time. This hex map is made with them all the same.");
  }
  try {
    const { playersSee, playersSeeLabels, embedPins, embedLabels, embedExtras } = answer.options;
    const { pins, labels, extras: chosenExtras, embedded: inPicture } = await chooseMarks(prepared, answer);
    embedded = inPicture;
    tiles = embedExtras ? [] : chosenExtras;
    selection = { playersSee, playersSeeLabels, pins: embedPins ? [] : pins, labels: embedLabels ? [] : labels };
  } catch (error) {
    console.error("Golarion Hex Map | could not prepare pins and labels:", error);
    ui.notifications.warn("Golarion Hex Map: the pins and labels could not be prepared. The hex map will be made without them.");
  }

  let blob = null;
  if (ahead) {
    onProgress("Saving the image...", 0.65);
    blob = await ahead.blob.catch(() => null);   // then it is made below after all
  }
  if (!blob) {
    // Whatever is not finished yet
    job.tell = step(0, 0.4);
    if (!job.canvas) onProgress("Drawing the map...", 0);
    await job.done;
    await finishPicture(job.canvas, job, answer, embedded, { report: onProgress });
    job.freeMemory();
    onProgress("Saving the image...", 0.65);
    await breathe();
    blob = await canvasToBlob(job.canvas, "image/webp", quality);
  }
  const megabytes = (blob.size / 1048576).toFixed(1);
  console.log(`Golarion Hex Map | image is ${megabytes} MB`);

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hex-map";
  const fileName = `${slug}-${Date.now()}.webp`;
  onProgress?.(`Uploading the image to Foundry (${megabytes} MB)...`, 0.93);
  let path;
  try {
    path = await uploadFile(blob, fileName, sceneFolder());
  } catch (error) {
    // Keep the finished image so the long drawing step is not wasted
    downloadBlob(blob, fileName);
    throw new Error(
      `Foundry did not accept the ${megabytes} MB upload to the folder "${sceneFolder()}". If the console shows error 413, the web server in front of Foundry limits upload size. ` +
      `The image was saved to your computer's Downloads folder as ${fileName}.`
    );
  }

  onProgress?.("Creating the hex map...", 0.96);
  const scene = await buildScene(frame, name, path);

  const made = { pins: 0, labels: 0 };
  if (selection) {
    try {
      if (selection.pins.length) made.pins = await createPins(scene, frame, selection.pins, name, selection.playersSee, pinColour(), onProgress, look);
    } catch (error) {
      console.error("Golarion Hex Map | pins failed:", error);
      ui.notifications.error(`Golarion Hex Map: the hex map was made, but the pins failed: ${error?.message ?? error}`);
    }
    try {
      if (selection.labels.length) made.labels = await createLabelDrawings(scene, frame, selection.labels, sceneLabelLook(), selection.playersSeeLabels, onProgress, look);
    } catch (error) {
      console.error("Golarion Hex Map | labels failed:", error);
      ui.notifications.error(`Golarion Hex Map: the hex map was made, but the labels failed: ${error?.message ?? error}`);
    }
    if (selection.pins.length && !made.pins) {
      ui.notifications.warn(`Golarion Hex Map: ${selection.pins.length} pins were chosen but none were created. See the console (F12) for details.`);
    }
  } else {
    console.log("Golarion Hex Map | no pins or labels were chosen, so none were added.");
  }
  try {
    await createExtraTiles(scene, tiles, slug);
  } catch (error) {
    console.error("Golarion Hex Map | legend, compass or scale failed:", error);
    ui.notifications.error(`Golarion Hex Map: the hex map was made, but the legend, compass rose or scale failed: ${error?.message ?? error}`);
  }
  if (answer.options.regions && prepared.draft.terrain) {
    onProgress("Creating the terrain regions...", 0.99);
    try {
      await createTerrainRegions(scene, frame, prepared, answer.options.regionCosts);
    } catch (error) {
      console.error("Golarion Hex Map | terrain regions failed:", error);
      ui.notifications.error(`Golarion Hex Map: the hex map was made, but the terrain regions failed: ${error?.message ?? error}`);
    }
  }
  made.pins += embedded?.pins.length ?? 0;
  made.labels += embedded?.spots.length ?? 0;
  scene.ghmSummary = `${made.pins} pins and ${made.labels} labels`;
  console.log(`Golarion Hex Map | created ${scene.ghmSummary}`);
  return scene;
}

// The map data only names towns and cities when zoomed well in. This adds their names earlier, from the
// place-information files, so they can be read while choosing a frame.
function showSettlementNames(mapInstance) {
  const SOURCE = "ghm-settlements";
  let shown = "";
  const update = async () => {
    try {
      const text = await loadPlaceText();
      if (!text || mapInstance !== map || !mapInstance.isStyleLoaded()) return;
      const zoom = mapInstance.getZoom();
      const found = new Map();
      if (zoom >= 5) {
        for (const feature of mapInstance.querySourceFeatures("golarion", { sourceLayer: "locations" })) {
          const properties = feature.properties ?? {};
          const category = categoryOf(properties.icon);
          if (category === "site" || (category === "town" && zoom < 6)) continue;
          if (properties.label && zoom >= Number(properties.pregroupMinzoom ?? 0) + PLACE_NAME_ZOOM) continue;   // the map names it already
          const entry = lookupPlaceEntry(text, properties.fid);
          const position = firstPoint(feature.geometry?.coordinates);
          const name = entry === undefined ? "" : parsePlaceEntry(entry).name;
          if (!name || !position) continue;
          found.set(properties.fid, {
            type: "Feature", geometry: { type: "Point", coordinates: position },
            properties: { name, rank: { capital: 0, city: 1, town: 2 }[category] }
          });
        }
      }
      const key = [...found.keys()].sort().join();
      if (key === shown && mapInstance.getSource(SOURCE)) return;
      shown = key;
      const data = { type: "FeatureCollection", features: [...found.values()] };
      if (mapInstance.getSource(SOURCE)) {
        mapInstance.getSource(SOURCE).setData(data);
        return;
      }
      mapInstance.addSource(SOURCE, { type: "geojson", data });
      const paint = !ART.wiki
        ? { "text-color": ART.text, "text-halo-color": ART.halo, "text-halo-width": 1.5 }
        : { "text-color": "#ffffff", "text-halo-color": "#141414", "text-halo-width": 1 };
      stylePaints.set("ghm-settlements--names", paint);
      mapInstance.addLayer({
        id: "ghm-settlements--names", type: "symbol", source: SOURCE,
        layout: {
          "text-field": ["get", "name"], "text-font": ["NotoSans-Medium"], "text-size": 14,
          "text-variable-anchor": ["left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"],
          "text-radial-offset": 0.6, "text-justify": "auto", "text-padding": 1,
          "symbol-sort-key": ["get", "rank"]
        },
        paint: labelPaint(paint)
      }, mapInstance.getLayer("locations--labels") ? "locations--labels" : undefined);   // the wiki's own names get the space first
    } catch (error) {
      console.warn("Golarion Hex Map | could not add the town names:", error);
    }
  };
  mapInstance.on("idle", update);
}

const MAP_CREDITS = '<a href="https://map.pathfinderwiki.com" target="_blank">PathfinderWiki map</a>, '
  + '<a href="https://paizo.com/licenses/communityuse" target="_blank">Paizo CUP</a>, '
  + '<a href="https://github.com/pf-wikis/mapping#acknowledgments" target="_blank">Acknowledgments</a>';

const GLOBE_UNTIL = 4.3;   // from this zoom on, the globe unrolls into a flat map
// How the map window shows the world: "wiki" is a globe when zoomed far out and flat close up, "flat" is never a globe
let globeView = "wiki";
// Near a pole the globe stays, however close the view is: a flat map stretches the poles without end
let nearPole = false;

// How each kind of border is drawn. "type" is its number in the map file, "seen" gives its strength at some zoom levels,
// "width" its width likewise, and "dash" the length of its strokes and gaps, in line widths.
const BORDERS = {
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
const PLACE_NAME_ZOOM = 4.8;   // how much closer than its icon a place gets its name

function viewProjection() {
  if (globeView === "flat") return { type: "mercator" };
  if (nearPole) return { type: "vertical-perspective" };
  return { type: ["interpolate", ["linear"], ["zoom"], GLOBE_UNTIL, "vertical-perspective", GLOBE_UNTIL + 0.8, "mercator"] };
}

// Lets the view move all the way to the poles. MapLibre itself stops at 85 degrees.
function polarLimits(center, zoom) {
  const lat = Math.max(-89.9, Math.min(89.9, center.lat));
  const least = Math.log2(Math.cos(Math.min(Math.abs(lat), CAP_LATITUDE) * DEG));   // the same smallest globe as elsewhere
  return { center: new maplibregl.LngLat(center.lng, lat), zoom: Math.max(least, Math.min(22, zoom)) };
}

// Follows the view: switches the above on beyond 70 degrees and off again below 65
function watchPoles(mapInstance, latitude = Math.abs(mapInstance.getCenter().lat)) {
  const near = globeView !== "flat" && latitude > (nearPole ? 65 : 70);
  if (near === nearPole) return;
  nearPole = near;
  mapInstance.setTransformConstrain(near ? polarLimits : null);
  mapInstance.setProjection(viewProjection());
}

function setGlobeView(view) {
  globeView = view;
  const mapInstance = map;
  // The style must be loaded first; a click that comes earlier takes effect once it is
  const apply = () => {
    if (mapInstance !== map) return;
    watchPoles(mapInstance);
    mapInstance.setProjection(viewProjection());
  };
  if (mapInstance?.style?._loaded) apply();
  else mapInstance?.once("style.load", apply);
  showGlobeView();
}

// The colours of the lines and shadows along the shores of a scene
const shoreColours = () => ({ water: ART.water, ink: ART.contours, shade: ART.ink });
// Shows changed custom colours in the open map window and its legend, without opening it again
function showCustomColours(colours) {
  ART = artFromPalette(paletteFromWatabou(customPalette(colours)));
  const loaded = !!map?.style?._loaded;
  const recolour = (id, property, colour) => {
    const layer = baseStyle?.layers.find((one) => one.id === id);
    if (layer) layer.paint[property] = colour;   // hex maps are drawn from this
    if (loaded && map.getLayer(id)) map.setPaintProperty(id, property, colour);
  };
  recolour("ghm-background", "background-color", ART.tints.deep);
  for (const id of ["geometry--fill", "geometry--ice"]) recolour(id, "fill-color", groundColours());
  for (const name of ["region", "subregion", "nation", "province", "district"]) recolour(`borders--${name}s`, "line-color", ART.tints[name]);
  if (!loaded) return;
  showMarkColours();   // the light edge of names follows the land colour
  renewLegend();
}

// Draws the open legend again after its colours have changed
function renewLegend() {
  const legend = panel?.querySelector(".ghm-legend");
  if (!legend) return;
  legend.replaceChildren(...buildLegend(!!legend.dataset.icons).childNodes);
  colourLegendIcons(legend);
}

// The colour choosers of the Custom scheme
function buildCustomColours(element) {
  let colours = customColours();
  const inputs = new Map();
  const note = document.createElement("p");
  note.className = "ghm-custom-note";
  const save = () => game.settings.set(MODULE_ID, "customColours", JSON.stringify(Object.fromEntries(CUSTOM_KEYS.map((key) => [key, colours[key]]))));
  const showNote = () => {
    const names = { ...CUSTOM_COLOURS.Terrain, ...CUSTOM_COLOURS["Roads and buildings"] };
    const keys = Object.keys(names);
    const alike = [];
    keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => {
      const other = toLab(colours[b]);
      if (Math.hypot(...toLab(colours[a]).map((v, k) => v - other[k])) < 0.025) alike.push(`${names[a]} and ${names[b].toLowerCase()}`);
    }));
    note.textContent = alike.length ? `Hard to tell apart: ${alike.slice(0, 4).join("; ")}${alike.length > 4 ? "; and more" : ""}.` : "";
    note.hidden = !alike.length;
  };

  const start = document.createElement("label");
  start.className = "ghm-colour";
  const startSelect = document.createElement("select");
  startSelect.className = "ghm-custom-start";
  startSelect.add(new Option("Choose a scheme...", ""));
  for (const [key, { label }] of Object.entries(BUILTIN_PALETTES)) startSelect.add(new Option(label, key));
  startSelect.addEventListener("change", async () => {
    if (!startSelect.value) return;
    colours = schemeColours(startSelect.value);
    startSelect.value = "";
    for (const [key, input] of inputs) input.value = colours[key];
    showNote();
    showCustomColours(colours);
    await save();
  });
  start.append("Copy ", startSelect);
  element.append(start, note);

  for (const [title, group] of Object.entries(CUSTOM_COLOURS)) {
    const heading = document.createElement("div");
    heading.className = "ghm-custom-title";
    heading.textContent = title;
    const grid = document.createElement("div");
    grid.className = "ghm-custom-grid";
    for (const [key, name] of Object.entries(group)) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "color";
      input.dataset.colour = key;
      input.value = colours[key];
      input.addEventListener("input", () => {
        colours[key] = input.value;
        showCustomColours(colours);
      });
      input.addEventListener("change", async () => {
        colours[key] = input.value;
        showCustomColours(colours);
        showNote();
        await save();
      });
      inputs.set(key, input);
      label.append(input, ` ${name}`);
      grid.append(label);
    }
    element.append(heading, grid);
  }
  showNote();
}

// Makes the globe button show the current choice
function showGlobeView() {
  const button = panel?.querySelector(".ghm-globe");
  if (button) {
    const on = globeView !== "flat";
    button.classList.toggle("maplibregl-ctrl-globe", !on);
    button.classList.toggle("maplibregl-ctrl-globe-enabled", on);
    button.title = on ? "Change to flat map" : "Change to globe (seen when zoomed out)";
    button.setAttribute("aria-label", button.title);
  }
}

// First year of each era in the map file. search.json gives them: its entries carry both an era number and a year.
// Update this list together with the map data, because borders that change add an era. The last one is the present day (era 0).
const ERA_STARTS = [null, 4609, 4632, 4633, 4640, 4655, 4661, 4667, 4669, 4710, 4711, 4716, 4717, 4718, 4719, 4720, 4726];

// The name of an era, with each year linked to its wiki article
function eraName(era) {
  const index = era + ERA_STARTS.length - 1;
  const start = ERA_STARTS[index];
  const next = ERA_STARTS[index + 1];
  const year = (number) => `<a href="https://pathfinderwiki.com/wiki/${number}_AR" target="_blank" rel="noopener">${number} AR</a>`;
  if (start === undefined) return `Era ${era}`;
  if (start === null) return `before ${year(next)}`;
  if (next === undefined) return `since ${year(start)}`;
  return next - 1 === start ? year(start) : `${year(start)} - ${year(next - 1)}`;
}

// The buttons and panels the wiki shows on top of its map: timeline, globe, zoom, legend, scale and credits
function addMapControls(mapInstance, hasIcons, windowEl) {
  const control = (element) => ({ onAdd: () => element, onRemove: () => element.remove() });
  const group = (className = "") => {
    const element = document.createElement("div");
    element.className = `maplibregl-ctrl maplibregl-ctrl-group ${className}`;
    return element;
  };

  const globe = group();
  globe.innerHTML = '<button type="button" class="ghm-globe"><span class="maplibregl-ctrl-icon" aria-hidden="true"></span></button>';
  globe.firstChild.addEventListener("click", () => setGlobeView(globeView === "flat" ? "wiki" : "flat"));
  mapInstance.addControl(control(globe), "top-right");
  showGlobeView();

  // As on the wiki, the map only turns by dragging the compass button; clicking it puts north back up
  mapInstance.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
  const compass = mapInstance.getContainer().querySelector(".maplibregl-ctrl-compass");
  if (compass) {
    compass.title = "Drag to turn the map, click to put north up";
    compass.setAttribute("aria-label", compass.title);
  }
  // While the map is turned, names stay level so they can be read
  let turned = false;
  const levelNames = () => {
    const now = mapInstance.getBearing() !== 0;
    if (now === turned) return;
    turned = now;
    for (const layer of baseStyle?.layers ?? []) {
      if (layer.layout?.["text-rotation-alignment"] !== "map" || !mapInstance.getLayer(layer.id)) continue;
      mapInstance.setLayoutProperty(layer.id, "text-rotation-alignment", turned ? "viewport" : "map");
      if (layer.layout["text-rotate"] !== undefined) mapInstance.setLayoutProperty(layer.id, "text-rotate", turned ? 0 : layer.layout["text-rotate"]);
    }
  };
  mapInstance.on("rotateend", levelNames);
  mapInstance.on("style.load", levelNames);

  const addButton = (className, title, drawing, onClick) => {
    const element = group();
    element.innerHTML = `
      <button type="button" class="ghm-tool ${className}" title="${title}" aria-label="${title}" aria-expanded="false">
        <svg class="ghm-tool-icon" viewBox="0 0 24 24" aria-hidden="true">${drawing}</svg>
      </button>`;
    const button = element.querySelector("button");
    button.addEventListener("click", onClick);
    mapInstance.addControl(control(element), "top-right");
    return button;
  };

  // The legend and the style panel share one spot, so only one is open at a time
  const legend = buildLegend(hasIcons);
  colourLegendIcons(legend);
  const stylePanel = windowEl.querySelector(".ghm-style-panel");
  const show = (element, button, open) => {
    element.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  const showLegend = (open) => {
    show(legend, legendButton, open);
    if (open) show(stylePanel, styleButton, false);
  };
  const showStyle = (open) => {
    show(stylePanel, styleButton, open);
    if (open) show(legend, legendButton, false);
  };
  const legendButton = addButton("ghm-legend-toggle", "Legend",
    '<rect x="3" y="4" width="6" height="6" rx="1"/><circle cx="6" cy="17" r="3"/><path d="M13 7h8M13 17h8"/>', () => showLegend(legend.hidden));
  const styleButton = addButton("ghm-style-toggle", "Map color style and layers",
    '<path d="M12 4l9 5-9 5-9-5z"/><path d="M3 14l9 5 9-5"/>', () => showStyle(stylePanel.hidden));
  legend.dataset.icons = hasIcons ? "1" : "";
  legend.addEventListener("click", (event) => { if (event.target.closest(".ghm-legend-close")) showLegend(false); });
  stylePanel.querySelector(".ghm-legend-close").addEventListener("click", () => showStyle(false));
  windowEl.appendChild(legend);

  const era = Math.min(0, Math.max(1 - ERA_STARTS.length, Number(game.settings.get(MODULE_ID, "timeIndex")) || 0));
  const time = group("ghm-timeline");
  time.innerHTML = `<label>${eraName(era)}</label>
    <input type="range" min="${1 - ERA_STARTS.length}" max="0" step="1" value="${era}" aria-label="Year shown on the map">`;
  const slider = time.querySelector("input");
  slider.addEventListener("input", () => {
    time.querySelector("label").innerHTML = eraName(Number(slider.value));
    const apply = () => mapInstance.setGlobalStateProperty("timeIndex", Number(slider.value));
    if (mapInstance.style?._loaded) apply();
    else mapInstance.once("style.load", apply);
  });
  slider.addEventListener("change", async () => {
    const value = Number(slider.value);
    if (baseStyle?.state) baseStyle.state.timeIndex.default = value;   // scene images show the same era
    try {
      await game.settings.set(MODULE_ID, "timeIndex", value);
    } catch (error) {
      console.warn("Golarion Hex Map | could not save the year:", error);
    }
  });
  mapInstance.addControl(control(time), "top-left");

  mapInstance.addControl(new maplibregl.ScaleControl({ unit: "imperial", maxWidth: 100 }), "bottom-left");
  mapInstance.addControl(new maplibregl.ScaleControl({ unit: "metric", maxWidth: 100 }), "bottom-left");
  mapInstance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  return { addButton, showStyle, addTopLeft: (element) => mapInstance.addControl(control(element), "top-left") };
}

// The legend: the kinds of ground, borders and places on the map. Follows the chosen map style.
const PLACE_KINDS = [["city-major-capital", "Capital"], ["city-major", "City, town or village"], ["location-castle", "Castle or fort"],
  ["location-castle-ruin", "Ruined castle"], ["location-city-ruins", "Ruined settlement"], ["location-temple", "Temple"],
  ["location-tower", "Tower"], ["location-manor-house", "Manor or house"], ["location-graveyard", "Graveyard"],
  ["location-mountain", "Mountain"], ["location-other", "Other place"]];
function buildLegend(hasIcons) {
  const { tints } = ART;
  const make = (tag, className, ...children) => {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...children);
    return element;
  };
  const patch = (colour) => {
    const sample = make("i", "ghm-key-patch");
    sample.style.backgroundColor = colour;
    return sample;
  };
  // A border looks just as on the map: the same line, drawn small
  const stroke = (kind) => {
    const sample = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    sample.setAttribute("class", "ghm-key-stroke");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const { dash } = BORDERS[kind];
    const looks = { x1: 1, x2: 29, y1: 5, y2: 5, stroke: tints[kind], "stroke-width": 2, ...(dash && { "stroke-dasharray": dash.map((part) => part * 1.5).join(" ") }) };
    for (const [name, value] of Object.entries(looks)) line.setAttribute(name, value);
    sample.append(line);
    return sample;
  };
  const picture = (id) => {
    const image = make("img", "ghm-key-picture");
    image.alt = "";
    image.src = foundry.utils.getRoute(`modules/${MODULE_ID}/sprites/icons/${id}.svg`);
    return image;
  };
  const chapters = {
    Ground: [["Land", ART.land], ["Water", ART.water], ["Deep water", tints.deep], ["Forest", tints.forest], ["Hills", tints.hills],
      ["Mountains", tints.mountains], ["Swamp", tints.swamp], ["Desert", tints.desert], ["Ice", tints.ice], ["Road", tints.road],
      ["Building", tints.building], ["City wall", tints.wall], ["Bridge", tints.bridge]].map(([name, colour]) => [patch(colour), name]),
    Borders: ["nation", "province", "district", "region", "subregion"].map((kind) => [stroke(kind), kind[0].toUpperCase() + kind.slice(1)]),
    Places: hasIcons ? PLACE_KINDS.map(([id, name]) => [picture(id), name]) : []
  };

  const closer = make("button", "ghm-legend-close", "\u00d7");
  closer.type = "button";
  closer.setAttribute("aria-label", "Close the legend");
  const legend = make("aside", "ghm-legend ghm-float", make("div", "ghm-legend-header", "Legend", closer));
  legend.hidden = true;
  legend.setAttribute("aria-label", "Legend");
  for (const [title, entries] of Object.entries(chapters)) {
    if (!entries.length) continue;
    legend.append(make("div", "ghm-legend-title", title), make("ul", "ghm-key", ...entries.map((parts) => make("li", "", ...parts))));
  }
  return legend;
}

/* ---------- Right-click menu and distance measuring ---------- */

const toVector = ([lng, lat]) => [Math.cos(lat * DEG) * Math.cos(lng * DEG), Math.cos(lat * DEG) * Math.sin(lng * DEG), Math.sin(lat * DEG)];

// The angle between two places as seen from the middle of the world, in radians
function angleBetween(a, b) {
  const [u, v] = [toVector(a), toVector(b)];
  const cross = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
  return Math.atan2(cross, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]);
}

// The shortest way between two places over the globe, as a number of points. Longitudes run on past 180 degrees.
function shortestWay(a, b) {
  const angle = angleBetween(a, b);
  const [u, v] = [toVector(a), toVector(b)];
  const steps = 2 * Math.max(1, Math.ceil(angle / DEG / 2));   // an even number, so one point is the middle
  const points = [a];
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    const [x, y, z] = Math.sin(angle) < 1e-9 ? u.map((c, i) => c + (v[i] - c) * t)
      : u.map((c, i) => (Math.sin((1 - t) * angle) * c + Math.sin(t * angle) * v[i]) / Math.sin(angle));
    let lng = Math.atan2(y, x) / DEG;
    lng += 360 * Math.round((points.at(-1)[0] - lng) / 360);
    points.push([lng, Math.atan2(z, Math.hypot(x, y)) / DEG]);
  }
  return points;
}

// A distance in miles, with kilometers in brackets; short ones in feet and meters
function distanceText(miles) {
  const rounded = (value) => value.toLocaleString("en-US", { maximumFractionDigits: value < 20 ? 1 : 0 });
  if (miles < 0.2) return `${rounded(miles * 5280)} ft (${rounded(miles * 1609.344)} m)`;
  return `${rounded(miles)} mi (${rounded(miles * 1.609344)} km)`;
}

// What the map shows for a measured line: its points, the way between them and the length of each stretch
function measureFeatures(line) {
  const milesPerRadian = WORLD_CIRCUMFERENCE / (2 * Math.PI);
  const feature = (type, coordinates, properties = {}) => ({ type: "Feature", properties, geometry: { type, coordinates } });
  const features = line.map((point) => feature("Point", point, { kind: "point" }));
  let from = line[0];
  for (const to of line.slice(1)) {
    const way = shortestWay(from, to);
    features.push(feature("LineString", way), feature("Point", way[(way.length - 1) / 2], { kind: "distance", text: distanceText(angleBetween(from, to) * milesPerRadian) }));
    from = way.at(-1);
  }
  return { type: "FeatureCollection", features };
}

// Copies the place's coordinates, latitude first. Foundry's own copy function also works without https.
async function copyLatLong(lngLat) {
  const { lat, lng } = lngLat.wrap();
  const text = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  try {
    await game.clipboard.copyPlainText(text);
    ui.notifications.info(`Copied ${text}`);
  } catch (error) {
    console.warn("Golarion Hex Map | could not copy:", error);
    ui.notifications.warn(`Golarion Hex Map: the browser did not allow copying. The coordinates are ${text}`);
  }
}

// On the globe, a click beside the world gives the nearest place on its edge, which is not what was clicked
function isOnWorld(mapInstance, { point, lngLat }) {
  const back = mapInstance.project(lngLat);
  return Math.hypot(back.x - point.x, back.y - point.y) < 3;
}

// A menu with the given choices, opened by right-clicking the map
function addRightClickMenu(mapInstance, body, choices) {
  const menu = document.createElement("div");
  menu.className = "ghm-menu ghm-light";
  menu.setAttribute("role", "menu");
  menu.hidden = true;
  body.append(menu);
  let place = null;
  const { ownerDocument } = mapInstance.getContainer();
  const outside = (event) => { if (!menu.contains(event.target)) close(); };
  const close = () => {
    menu.hidden = true;
    ownerDocument.removeEventListener("pointerdown", outside, true);
  };
  for (const [label, action] of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    button.textContent = label;
    button.addEventListener("click", () => {
      close();
      mapInstance.getCanvas().focus();
      action(place);
    });
    menu.append(button);
  }
  menu.addEventListener("contextmenu", (event) => event.preventDefault());
  menu.addEventListener("keydown", (event) => {
    event.stopPropagation();   // the arrow keys would move the frame
    const buttons = [...menu.children];
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) buttons[(buttons.indexOf(ownerDocument.activeElement) + step + buttons.length) % buttons.length].focus();
    else if (event.key === "Escape") {
      close();
      mapInstance.getCanvas().focus();
    } else return;
    event.preventDefault();
  });
  mapInstance.on("contextmenu", (event) => {
    close();
    if (!isOnWorld(mapInstance, event)) return;
    place = event.lngLat;
    menu.hidden = false;
    // Next to the pointer, but always inside the window
    menu.style.left = `${Math.max(0, Math.min(event.point.x, body.clientWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(0, Math.min(event.point.y, body.clientHeight - menu.offsetHeight - 4))}px`;
    menu.firstElementChild.focus({ preventScroll: true });
    ownerDocument.addEventListener("pointerdown", outside, true);
  });
  mapInstance.on("movestart", close);
}

// Takes the map out of the window. The view is kept for the next time.
function clearMap() {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (map) {
    lastView = { center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing() };
    map.remove();
    map = null;
  }
  panel = null;
}

// The map window: an ordinary Foundry window with the map as its content. Rendering it again builds a new map in the
// same window, which is how a change of color scheme is shown.
class MapWindow extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "golarion-hexmap",
    classes: ["ghm-window"],
    window: { title: "Golarion Map", icon: "fa-solid fa-map", resizable: true },
    position: { width: 960, height: 640 }
  };

  built = null;   // settles once the map is set up

  // In a window of its own and back. The map listens to the browser window it was built in, so it is built again there.
  // Not while a scene is being made: that is drawn in the same browser window.
  _canDetach() {
    return super._canDetach() && !isMakingScene();
  }

  _canAttach() {
    return super._canAttach() && !isMakingScene();
  }

  _onDetach(...documents) {
    super._onDetach(...documents);
    rebuildMap();
  }

  _onAttach(...documents) {
    super._onAttach(...documents);
    rebuildMap();
  }

  async _renderHTML() {
    const body = document.createElement("div");
    body.className = "ghm-body";
    body.innerHTML = MAP_WINDOW_HTML;
    return body;
  }

  _replaceHTML(body, content) {
    clearMap();
    content.replaceChildren(body);
    panel = body;
  }

  // Not waited for: Foundry places the window only after this
  async _onRender(context, options) {
    await super._onRender(context, options);
    this.built = buildMap();
  }

  _onPosition(position) {
    super._onPosition(position);
    this.#keepPosition();
  }

  #keepPosition = foundry.utils.debounce(() => {
    if (this.window.windowId) return;   // the place inside its own browser window says nothing
    const { left, top, width, height } = this.position;
    if ([left, top, width, height].every(Number.isFinite)) game.settings.set(MODULE_ID, "windowPosition", { left, top, width, height });
  }, 400);

  // Escape closes all windows, but not this one while it is making a scene
  async close(options = {}) {
    if (options.closeKey && isMakingScene()) return this;
    return super.close(options);
  }

  // Before the closing animation, which hides the content anyway and is smoother without a map being drawn
  async _preClose(options) {
    await super._preClose(options);
    making?.leave();
    clearMap();
    windowState.stylePanel = false;
  }
}

// Builds the map again in the open window, with the same view and frame, after a change of color scheme or settings
let rebuildWanted = false;   // a setting was changed while a scene was being made
function rebuildMap() {
  if (!mapWindow?.rendered || !panel) return;
  if (panel.querySelector(".ghm-create").disabled) {
    rebuildWanted = true;
    return;
  }
  rebuildWanted = false;
  windowState.stylePanel = !panel.querySelector(".ghm-style-panel").hidden;
  mapWindow.render();
}

async function closeMap() {
  await mapWindow?.close();
}

async function openMap() {
  let data;
  try {
    data = await findMapData();
  } catch (error) {
    console.error("Golarion Hex Map | could not find out whether the map data is there:", error);
    ui.notifications.error("Golarion Hex Map: the server did not answer, so the map cannot be opened. Check the connection and try again.");
    return;
  }
  if (!data) {
    if (game.user.isGM) await openMapDataWindow(MapDataWindow);
    else ui.notifications.warn("Golarion Hex Map: the map data is not installed yet. A Game Master can add it.");
    return;
  }
  try {
    await loadMapLibrary();
  } catch (error) {
    console.error("Golarion Hex Map | could not load MapLibre:", error);
  }
  if (!maplibregl || typeof pmtiles === "undefined") {
    ui.notifications.error(
      "Golarion Hex Map: the MapLibre or PMTiles library did not load. Check the files in the module's lib folder."
    );
    return;
  }

  mapWindow ??= new MapWindow({ position: { ...game.settings.get(MODULE_ID, "windowPosition") } });   // Foundry keeps it on the screen
  if (mapWindow.rendered) {   // already open: restore it if minimized, and bring it to the front
    await mapWindow.maximize();
    mapWindow.bringToFront();
    return;
  }
  await mapWindow.render({ force: true });
  await mapWindow.built;
}

const MAP_WINDOW_HTML = `
  <div class="ghm-map"></div>
  <div class="ghm-message">Loading map data...</div>
  <div class="ghm-search-box ghm-light maplibregl-ctrl">
    <input type="search" class="ghm-search" placeholder="Search places..." autocomplete="off" aria-label="Search places">
    <div class="ghm-results"></div>
  </div>
  <div class="ghm-style-panel ghm-float ghm-light" hidden>
    <div class="ghm-legend-header">Map Color Style<button type="button" class="ghm-legend-close" aria-label="Close map color style">&times;</button></div>
    <select class="ghm-style" aria-label="Map Color Style"></select>
    <div class="ghm-custom" hidden></div>
    <div class="ghm-legend-title">Pins and labels</div>
    <label class="ghm-colour">Pins <select data-setting="pinColour"></select></label>
    <label class="ghm-colour">Labels <select data-setting="labelColour"></select></label>
    <div class="ghm-legend-title">Show on the map</div>
    <div class="ghm-layers"></div>
  </div>
  <div class="ghm-scene-bar ghm-light" hidden>
    <div class="ghm-scene-row">
      <button type="button" class="ghm-pick" aria-pressed="false">Place frame</button>
      <span class="ghm-size">
        <input type="number" class="ghm-hexes-wide" min="1" max="400" step="1" aria-label="Hexes wide">
        &times;
        <input type="number" class="ghm-hexes-high" min="1" max="400" step="1" aria-label="Hexes high">
        hexes
      </span>
      <span class="ghm-size" title="How far across one hex is, from flat side to flat side">
        Hex size
        <input type="number" class="ghm-hex-miles" min="0.1" max="500" step="any" aria-label="Hex size in miles">
        miles
      </span>
      <input type="text" class="ghm-scene-name" placeholder="Enter a name for the hex map" title="Without a name it is called ${DEFAULT_SCENE_NAME}" aria-label="Hex map name">
      <button type="button" class="ghm-create">Create Hex Map</button>
      <button type="button" class="ghm-legend-close ghm-bar-close" aria-label="Close hex map tools">&times;</button>
    </div>
    <div class="ghm-scene-row ghm-scene-notes">
      <span class="ghm-frame-info"></span>
      <button type="button" class="ghm-frame-clear">Remove frame</button>
    </div>
    <div class="ghm-progress" role="status"></div>
  </div>`;

// Sets up the map and all its controls in the window's content
async function buildMap() {
  const body = panel;
  const layersEl = panel.querySelector(".ghm-layers");
  const mapEl = panel.querySelector(".ghm-map");
  const messageEl = panel.querySelector(".ghm-message");

  try {
    const { source } = await findMapData();

    // Teach MapLibre how to read the .pmtiles file
    const archive = new pmtiles.PMTiles(source, undefined, unpackMapData);
    const url = archive.source.getKey();
    // Newer map files leave out tiles that add no detail. Reporting those as missing,
    // with "sparse" set on the map source, makes MapLibre use the less detailed tile above.
    const protocol = new pmtiles.Protocol({ errorOnMissingTile: true });
    protocol.add(archive);
    try { maplibregl.removeProtocol("pmtiles"); } catch (e) { /* not registered yet */ }
    maplibregl.addProtocol("pmtiles", limitConcurrency(markMissingTiles(protocol.tile.bind(protocol)), 8));

    const header = await archive.getHeader();
    const meta = await archive.getMetadata();
    console.log("Golarion Hex Map | PMTiles header:", header);
    console.log("Golarion Hex Map | PMTiles metadata:", meta);

    const spriteUrl = new URL(foundry.utils.getRoute(`modules/${MODULE_ID}/sprites/sprites`), window.location.origin).href;
    const fontsBase = new URL(foundry.utils.getRoute(`modules/${MODULE_ID}/fonts`), window.location.origin).href;
    const assets = await wikiAssetsAvailable(`${spriteUrl}.json`, `${fontsBase}/NotoSans-Medium/0-255.pbf`);
    const look = await resolveLook();
    if (panel !== body) return;   // closed or rebuilt in the meantime
    ART = look;

    const layerIds = (meta?.vector_layers ?? []).map((layer) => layer.id);
    const encoding = header.tileType === 6 ? "mlt" : "mvt";   // the two formats of map tiles
    if (!layerIds.length) {
      layersEl.textContent = "The map file does not say what it contains.";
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

    baseStyle = {
      version: 8,
      state: { timeIndex: { default: timeIndex } },
      sources: {
        golarion: { type: "vector", url: `pmtiles://${url}`, encoding, sparse: true, attribution: MAP_CREDITS },
        "ghm-ice": { type: "geojson", data: polarIce() }
      },
      layers: styleLayers
    };
    if (assets.sprites) baseStyle.sprite = spriteUrl;
    if (assets.fonts) baseStyle.glyphs = `${fontsBase}/{fontstack}/{range}.pbf`;
    map = new maplibregl.Map({
      container: mapEl,
      style: { ...JSON.parse(JSON.stringify(baseStyle)), projection: viewProjection(), sky: { "atmosphere-blend": 0.6 } },
      transformConstrain: nearPole ? polarLimits : null,
      // Starts with the Inner Sea in the middle
      center: lastView?.center ?? [-4, 34],
      zoom: lastView?.zoom ?? 4.4,
      bearing: lastView?.bearing ?? 0,
      pixelRatio: Math.max(mapDocument().defaultView.devicePixelRatio || 1, 2),
      attributionControl: false,
      // No turning or tilting by accident with the right mouse button, two fingers or the keyboard
      dragRotate: false, pitchWithRotate: false, touchPitch: false
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    lastView = null;
    installIcons(map);
    map.on("moveend", () => { if (map.style?._loaded) watchPoles(map); });
    if (assets.fonts) showSettlementNames(map);
    const tools = addMapControls(map, assets.sprites, panel);
    messageEl.hidden = true;
    map.on("error", (e) => console.warn("Golarion Hex Map | map warning:", e?.error ?? e));

    // Switches for what the map shows
    const layerNames = [
      ["geometry", "Land and water"], ["borders", "Borders"], ["locations", "Places"], ["labels", "Names of seas, forests and mountains"],
      ["line-labels", "Names of rivers and roads"], ["region-labels", "Region names"], ["subregion-labels", "Subregion names"],
      ["nation-labels", "Nation names"], ["province-labels", "Province names"]
    ];
    const known = new Map(layerNames);
    for (const id of [...known.keys(), ...layerIds.filter((layer) => !known.has(layer))]) {
      if (!drawnLayers.has(id)) continue;
      const label = document.createElement("label");
      label.className = "ghm-check";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = true;
      box.addEventListener("change", () => {
        const visibility = box.checked ? "visible" : "none";
        for (const layer of map?.getStyle().layers ?? []) {
          // The extra town and city names belong to the places
          if (layer["source-layer"] === id || (id === "locations" && layer.source === "ghm-settlements") || (id === "geometry" && layer.source === "ghm-ice")) {
            map.setLayoutProperty(layer.id, "visibility", visibility);
          }
        }
      });
      label.append(box, ` ${known.get(id) ?? id}`);
      layersEl.appendChild(label);
      if (id === "geometry") {
        for (const { setting, label: text } of GROUND_SWITCHES) {
          const groundLabel = document.createElement("label");
          groundLabel.className = "ghm-check";
          const groundBox = document.createElement("input");
          groundBox.type = "checkbox";
          groundBox.dataset.setting = setting;
          groundBox.checked = game.settings.get(MODULE_ID, setting);
          groundBox.addEventListener("change", async () => {
            await game.settings.set(MODULE_ID, setting, groundBox.checked);
            map?.setFilter("geometry--fill", groundFilter());
          });
          groundLabel.append(groundBox, ` ${text}`);
          layersEl.appendChild(groundLabel);
        }
      }
    }

    // Scene frame: shows the scene area and its hex grid on the map
    const frameInfoEl = panel.querySelector(".ghm-frame-info");
    const sceneBar = panel.querySelector(".ghm-scene-bar");
    const FRAME_HELP = "Drag the red frame, or move it with the arrow keys (Shift: five hexes, Ctrl: half a hex).";
    const showFrameInfo = () => {
      if (pickMode) frameInfoEl.textContent = "Click the map where the middle of the frame should be.";
      else if (lastFrame) frameInfoEl.textContent = `${lastFrame.shortSummary} ${FRAME_HELP}`;
      else frameInfoEl.textContent = "Place the frame to choose the area for your hex map.";
      frameInfoEl.title = lastFrame?.summary ?? "";
    };
    let pickMode = false;
    let dragState = null;
    showFrameInfo();

    // Near a pole the frame is drawn on a layer of its own over the map, as MapLibre draws no shapes beyond 85 degrees
    const overlay = document.createElement("canvas");
    overlay.className = "ghm-overlay";
    map.getCanvasContainer().append(overlay);
    const drawPolarFrame = () => {
      const shown = lastFrame?.polar && map;
      overlay.hidden = !shown;
      if (!shown) return;
      const { clientWidth: wide, clientHeight: high } = mapEl;
      const ratio = mapEl.ownerDocument.defaultView?.devicePixelRatio || 1;
      if (overlay.width !== Math.round(wide * ratio) || overlay.height !== Math.round(high * ratio)) {
        overlay.width = Math.round(wide * ratio);
        overlay.height = Math.round(high * ratio);
      }
      const ctx = overlay.getContext("2d");
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, wide, high);
      const middle = map.getCenter().toArray();
      const trace = (points) => {
        let drawing = false;
        for (const point of points) {
          if (angleBetween(middle, point) > 75 * DEG) { drawing = false; continue; }   // behind the globe
          const { x, y } = map.project(point);
          if (drawing) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          drawing = true;
        }
      };
      const outline = lastFrame.outline.geometry.coordinates;
      ctx.beginPath();
      trace(outline);
      ctx.fillStyle = "rgba(208, 0, 0, 0.05)";
      ctx.fill();
      const [a, b] = [0, lastFrame.hexPx].map((x) => map.project(lastFrame.toLonLat(lastFrame.width / 2 + x, lastFrame.height / 2)));
      if (Math.hypot(b.x - a.x, b.y - a.y) > 3) {   // smaller hexes would only be a grey haze
        ctx.strokeStyle = "#222222";
        ctx.lineWidth = 0.8;
        for (const partial of [true, false]) {
          ctx.globalAlpha = partial ? 0.28 : 0.55;
          ctx.beginPath();
          for (const { properties, geometry } of lastFrame.hexes.features) if (properties.partial === partial) trace(geometry.coordinates[0]);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      trace(outline);
      ctx.strokeStyle = "#d00000";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    };
    map.on("render", drawPolarFrame);
    // Whether a spot on the screen is inside the frame
    const isInPolarFrame = (event) => {
      if (!lastFrame?.polar || !isOnWorld(map, event) || angleBetween(event.lngLat.toArray(), [lastFrame.centreLon, lastFrame.centreLat]) > Math.PI / 2) return false;
      const [x, y] = lastFrame.toPixel(event.lngLat.lng, event.lngLat.lat);
      return x >= 0 && y >= 0 && x <= lastFrame.width && y <= lastFrame.height;
    };

    // The same as fitFrame for a frame near a pole: on the globe, with the frame upright
    const barHeight = () => Math.min(sceneBar.hidden ? 0 : sceneBar.offsetHeight + 10, mapEl.clientHeight / 2);
    const fitPolarFrame = (frame) => {
      if (globeView === "flat") setGlobeView("wiki");
      watchPoles(map, Math.abs(frame.centreLat));
      const bar = barHeight();
      const { centreLon, centreLat, width, height, pxPerMile } = frame;
      const scaleFor = (room) => Math.min((mapEl.clientWidth - 110) / width, Math.max(60, room) / height);   // screen pixels per image pixel
      let scale = scaleFor(mapEl.clientHeight - bar - 60);
      // Look a little below the frame, so that it stands above the scene bar. Not across a pole, where up and down swap.
      let center = frame.toLonLat(width / 2, height / 2 + bar / 2 / scale);
      if (Math.cos((center[0] - centreLon) * DEG) < 0.5) {
        scale = scaleFor(mapEl.clientHeight - 2 * bar - 60);
        center = [centreLon, centreLat];
      }
      const zoom = Math.log2((scale * pxPerMile * 2 * Math.PI * frame.radius * Math.cos(Math.min(Math.abs(center[1]), CAP_LATITUDE) * DEG)) / 512);
      map.jumpTo({ center, zoom, bearing: 0 });
    };

    // Zooms the map so the whole frame can be seen, leaving room for the scene bar
    const fitFrame = (frame) => {
      if (frame.polar) {
        fitPolarFrame(frame);
        return;
      }
      if (frame.bounds[1][0] - frame.bounds[0][0] >= 120) return;
      const bar = Math.min(sceneBar.hidden ? 0 : sceneBar.offsetHeight, mapEl.clientHeight / 2);
      map.fitBounds(frame.bounds, { padding: { top: 30, left: 30, right: 50, bottom: 30 + bar }, animate: false });
    };

    // Zooms to the frame only if it is hard to see, or does not fit in the window
    const fitIfNeeded = (frame) => {
      if (frame.polar) {
        const corners = [[0, 0], [frame.width, 0], [frame.width, frame.height], [0, frame.height]].map((corner) => frame.toLonLat(...corner));
        const spots = corners.map((corner) => map.project(corner));
        const [xs, ys] = ["x", "y"].map((axis) => spots.map((spot) => spot[axis]));
        const seen = nearPole && corners.every((corner) => angleBetween(map.getCenter().toArray(), corner) < 75 * DEG)
          && Math.min(...xs) >= 0 && Math.min(...ys) >= 0 && Math.max(...xs) <= mapEl.clientWidth && Math.max(...ys) <= mapEl.clientHeight - barHeight();
        if (!seen || Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 150) fitFrame(frame);
        return;
      }
      const [a, b] = frame.bounds.map((corner) => map.project(corner));
      const wide = Math.abs(b.x - a.x);
      const high = Math.abs(b.y - a.y);
      if (Math.max(wide, high) < 150 || wide > mapEl.clientWidth || high > mapEl.clientHeight) fitFrame(frame);
    };

    // Draws (or redraws) the frame and its hex grid around a point
    const showFrame = (lng, lat, { fit = false } = {}) => {
      const frame = buildFrame(lng, lat);
      lastFrame = frame;
      const area = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [frame.outline.geometry.coordinates] } };
      for (const [id, data] of [["ghm-hexes", frame.hexes], ["ghm-frame", frame.outline], ["ghm-frame-area", area]]) {
        const existing = map.getSource(id);
        const shown = frame.polar ? { type: "FeatureCollection", features: [] } : data;
        if (existing) existing.setData(shown);
        else map.addSource(id, { type: "geojson", data: shown });
      }
      if (!map.getLayer("ghm-frame-area--fill")) {
        map.addLayer({ id: "ghm-frame-area--fill", type: "fill", source: "ghm-frame-area",
          paint: { "fill-color": "#d00000", "fill-opacity": 0.05 } });
        map.addLayer({ id: "ghm-hexes--line", type: "line", source: "ghm-hexes",
          paint: { "line-color": "#222222", "line-opacity": ["case", ["boolean", ["get", "partial"], false], 0.28, 0.55], "line-width": 0.8 } });
        map.addLayer({ id: "ghm-frame--line", type: "line", source: "ghm-frame",
          paint: { "line-color": "#d00000", "line-width": 2.5 } });
      }
      if (fit) fitFrame(frame);
      map.triggerRepaint();
      showFrameInfo();
      return frame;
    };
    const guard = (action) => {
      try {
        action();
      } catch (error) {
        console.error("Golarion Hex Map | could not place the frame:", error);
        ui.notifications.warn("Golarion Hex Map: could not place the frame. Wait for the map to finish loading and try again.");
      }
    };

    // Frame size in hexes, and the size of one hex
    const wideInput = panel.querySelector(".ghm-hexes-wide");
    const highInput = panel.querySelector(".ghm-hexes-high");
    const milesInput = panel.querySelector(".ghm-hex-miles");
    const sizeInputs = [[wideInput, "hexesWide"], [highInput, "hexesHigh"], [milesInput, "hexMiles"]];
    for (const [input, key] of sizeInputs) {
      input.value = game.settings.get(MODULE_ID, key);
      input.addEventListener("change", async () => {
        const typed = Number(input.value);
        const value = key === "hexMiles"
          ? Math.min(500, Math.max(0.1, Math.round(typed * 100) / 100))
          : Math.min(400, Math.max(1, Math.round(typed)));
        // Past a quarter of the way around the world from its centre, a frame cannot be drawn flat
        const size = Object.fromEntries(sizeInputs.map(([, name]) => [name, Number(game.settings.get(MODULE_ID, name))]));
        size[key] = value;
        const reach = Math.hypot(size.hexesWide, size.hexesHigh) * size.hexMiles / 2;
        const tooBig = reach > WORLD_CIRCUMFERENCE / 4;
        if (!(typed > 0) || tooBig) {
          if (tooBig) ui.notifications.warn("Golarion Hex Map: that frame would cover more than half the world. Choose fewer or smaller hexes.");
          input.value = game.settings.get(MODULE_ID, key);
          return;
        }
        input.value = value;
        await game.settings.set(MODULE_ID, key, value);
        if (lastFrame) guard(() => fitIfNeeded(showFrame(lastFrame.centreLon, lastFrame.centreLat)));
      });
    }

    // Place the frame: click the button, then click the map or globe where it should go
    const pickButton = panel.querySelector(".ghm-pick");
    const setPick = (on) => {
      pickMode = on;
      pickButton.setAttribute("aria-pressed", String(on));
      pickButton.textContent = on ? "Cancel placing" : "Place frame";
      if (on) setMeasuring(false);
      map.getCanvas().style.cursor = restingCursor();
      showFrameInfo();
    };

    // Measuring: every click adds a point, until it is switched off again in the right-click menu or with Escape
    let measuring = false;
    let measured = [];
    const restingCursor = () => (pickMode || measuring ? "crosshair" : "");
    const showMeasured = (line) => map.getSource("ghm-measure")?.setData(measureFeatures(line));
    const setMeasuring = (on) => {
      if (on === measuring) return;
      if (on && !map.getSource("ghm-measure")) {
        const layer = { source: "ghm-measure" };
        map.addSource("ghm-measure", { type: "geojson", data: measureFeatures([]) });
        // A red line with a white edge, so it can be read on every ground
        const stretch = (id, colour, width) => map.addLayer({ ...layer, id, type: "line", filter: ["==", ["geometry-type"], "LineString"],
          paint: { "line-color": colour, "line-width": width } });
        stretch("ghm-measure--edge", "#ffffff", 5);
        stretch("ghm-measure--line", "#c81e1e", 2.5);
        map.addLayer({ ...layer, id: "ghm-measure--points", type: "circle", filter: ["==", ["get", "kind"], "point"],
          paint: { "circle-radius": 4.5, "circle-color": "#ffffff", "circle-stroke-color": "#c81e1e", "circle-stroke-width": 2.5 } });
        map.addLayer({ ...layer, id: "ghm-measure--distances", type: "symbol", filter: ["==", ["get", "kind"], "distance"],
          layout: { "text-field": ["get", "text"], "text-font": ["NotoSans-Medium"], "text-size": 15, "text-offset": [0, -1], "text-allow-overlap": true },
          paint: { "text-color": "#8f1010", "text-halo-color": "#ffffff", "text-halo-width": 2 } });
      }
      measuring = on;
      measured = [];
      showMeasured(measured);
      if (on) {
        setPick(false);
        map.doubleClickZoom.disable();
      } else map.doubleClickZoom.enable();
      map.getCanvas().style.cursor = restingCursor();
    };
    map.on("click", (event) => {
      if (!measuring || !isOnWorld(map, event)) return;
      const last = measured.at(-1) && map.project(measured.at(-1));
      if (last && Math.hypot(last.x - event.point.x, last.y - event.point.y) < 3) return;   // the second half of a double click
      measured.push([event.lngLat.lng, event.lngLat.lat]);
      showMeasured(measured);
    });
    map.on("mousemove", (event) => {
      if (measuring && measured.length && isOnWorld(map, event)) showMeasured([...measured, [event.lngLat.lng, event.lngLat.lat]]);
    });
    addRightClickMenu(map, panel, [
      ["Measure distances", () => guard(() => setMeasuring(!measuring))],
      ["Copy coordinates", copyLatLong]
    ]);
    pickButton.addEventListener("click", () => setPick(!pickMode));
    map.on("click", (event) => {
      if (!pickMode) return;
      guard(() => {
        const frame = showFrame(event.lngLat.lng, event.lngLat.lat);
        fitIfNeeded(frame);
        map.getCanvas().focus();   // so the arrow keys work straight away
      });
      // Only after the other click handlers have run, so this click does not also open a place
      setTimeout(() => { if (map) setPick(false); }, 0);
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !(pickMode || measuring)) return;
      event.stopPropagation();
      setPick(false);
      setMeasuring(false);
    });

    // The scene bar: opened with the hexagon button, or by framing a search result
    const sceneButton = tools.addButton("ghm-scene-toggle", "Create hex map",
      '<path d="M7.5 3.5h9L21 12l-4.5 8.5h-9L3 12z"/>', () => showSceneBar(sceneBar.hidden));
    const showSceneBar = (show) => {
      windowState.sceneBar = show;
      sceneBar.hidden = !show;
      sceneButton.setAttribute("aria-expanded", String(show));
      if (!show) setPick(false);
      // Lift the scale and credits above the bar
      panel.style.setProperty("--ghm-bar", show ? `${sceneBar.offsetHeight + 10}px` : "0px");
    };
    panel.querySelector(".ghm-bar-close").addEventListener("click", () => showSceneBar(false));

    // Arrow keys move the frame while the scene bar is open. Foundry must not see them, or it would move tokens.
    panel.addEventListener("keydown", (event) => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction || sceneBar.hidden || !lastFrame || event.altKey || event.metaKey) return;
      if (event.target.closest("input, select, textarea")) return;
      event.preventDefault();
      event.stopPropagation();
      const step = (event.shiftKey ? 5 : event.ctrlKey ? 0.5 : 1) * lastFrame.hexPx;
      guard(() => {
        const [lng, lat] = lastFrame.toLonLat(lastFrame.width / 2 + direction[0] * step, lastFrame.height / 2 + direction[1] * step);
        showFrame(lng, lat);
      });
    }, { capture: true });

    // Drag the frame with the mouse
    const flushDrag = () => {
      if (!dragState?.pending) return;
      const point = dragState.pending;
      dragState.pending = null;
      if (dragState.hold) {
        // Over a pole, steps in degrees mean nothing, so the frame keeps its place under the pointer on the screen
        const { lng, lat } = map.unproject([point.x - dragState.hold.x, point.y - dragState.hold.y]);
        guard(() => showFrame(lng, lat));
        return;
      }
      guard(() => showFrame(
        dragState.lng + (point.lng - dragState.start.lng),
        dragState.lat + (point.lat - dragState.start.lat)
      ));
    };
    const endDrag = () => {
      if (!dragState || !map) return;
      flushDrag();
      dragState = null;
      map.dragPan.enable();
      map.getCanvas().focus();   // so the arrow keys work straight away
      map.getCanvas().style.cursor = restingCursor();
    };
    map.on("mousedown", "ghm-frame-area--fill", (event) => {
      if (pickMode || measuring || !lastFrame || event.originalEvent.button !== 0) return;
      event.preventDefault();
      dragState = { start: event.lngLat, lng: lastFrame.centreLon, lat: lastFrame.centreLat, pending: null, timer: null };
      map.dragPan.disable();
      map.getCanvas().style.cursor = "grabbing";
    });
    map.on("mousedown", (event) => {
      if (dragState || pickMode || measuring || event.originalEvent.button !== 0 || !isInPolarFrame(event)) return;
      event.preventDefault();
      const middle = map.project([lastFrame.centreLon, lastFrame.centreLat]);
      dragState = { hold: { x: event.point.x - middle.x, y: event.point.y - middle.y }, pending: null, timer: null };
      map.dragPan.disable();
      map.getCanvas().style.cursor = "grabbing";
    });
    map.on("mousemove", (event) => {
      if (!dragState) {
        if (!lastFrame?.polar || pickMode || measuring) return;
        const { style } = map.getCanvas();
        const inside = isInPolarFrame(event);
        if (inside && !style.cursor) style.cursor = "grab";
        else if (!inside && style.cursor === "grab") style.cursor = "";
        return;
      }
      dragState.pending = dragState.hold ? event.point : event.lngLat;
      if (!dragState.timer) {
        dragState.timer = setTimeout(() => {
          if (dragState) dragState.timer = null;
          flushDrag();
        }, 60);
      }
    });
    map.on("mouseup", endDrag);
    mapDocument().addEventListener("mouseup", endDrag);
    map.on("mouseenter", "ghm-frame-area--fill", () => {
      if (!pickMode && !measuring && !dragState) map.getCanvas().style.cursor = "grab";
    });
    map.on("mouseleave", "ghm-frame-area--fill", () => {
      if (!dragState) map.getCanvas().style.cursor = restingCursor();
    });

    if (lastFrame) map.once("load", () => guard(() => showFrame(lastFrame.centreLon, lastFrame.centreLat)));

    // Style list: built-in styles plus any Watabou style files saved in the module's styles folder
    const styleSelect = panel.querySelector(".ghm-style");
    (async () => {
      const options = [...Object.entries(BUILTIN_PALETTES).map(([key, { label }]) => [key, label]), ["custom", "Custom"]];
      for (const file of await listStyleFiles()) options.push([file.value, `${file.label} (file)`]);
      const current = chosenStyle();
      for (const [value, label] of options) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.selected = value === current;
        styleSelect.appendChild(option);
      }
    })();
    for (const [setting, choices] of [["pinColour", PIN_COLOURS], ["labelColour", LABEL_COLOURS]]) {
      const select = panel.querySelector(`select[data-setting=${setting}]`);
      const current = setting === "labelColour" ? labelChoice() : game.settings.get(MODULE_ID, setting);
      for (const [value, label] of Object.entries(choices)) select.add(new Option(label, value, false, value === current));
      select.addEventListener("change", async () => {
        await game.settings.set(MODULE_ID, setting, select.value);
        showMarkColours();
      });
    }
    if (chosenStyle() === "custom") {
      const customEl = panel.querySelector(".ghm-custom");
      buildCustomColours(customEl);
      customEl.hidden = false;
    }
    // These choices are settings of the world. Foundry does not let players change them, so they cannot be used then.
    if (!game.user.can("SETTINGS_MODIFY")) {
      const only = "Only a Game Master can change this";
      for (const control of panel.querySelectorAll(".ghm-style, .ghm-custom input, .ghm-custom select, [data-setting], .ghm-size input")) {
        control.disabled = true;
        const whole = control.closest("label, .ghm-size") ?? control;
        whole.title = only;
        whole.classList.add("ghm-locked");
      }
      const note = document.createElement("p");
      note.className = "ghm-custom-note";
      note.textContent = "Only a Game Master can change the grayed-out choices.";
      panel.querySelector(".ghm-style").before(note);
    }
    styleSelect.addEventListener("change", async () => {
      // The first time, a custom scheme starts as a copy of the scheme that was in use
      if (styleSelect.value === "custom" && !game.settings.get(MODULE_ID, "customColours")) {
        await game.settings.set(MODULE_ID, "customColours", JSON.stringify(schemeColours(chosenStyle())));
      }
      await game.settings.set(MODULE_ID, "mapStyle", styleSelect.value);
      rebuildMap();
    });

    // Click a place to see its name, description and a link to its wiki article in a bubble
    const placeLayerIds = styleLayers.filter((layer) => layer["source-layer"] === "locations").map((layer) => layer.id);
    const popup = new maplibregl.Popup({ maxWidth: "320px" });
    if (placeLayerIds.length) {
      for (const id of placeLayerIds) {
        map.on("mouseenter", id, () => {
          if (!map.getCanvas().style.cursor) map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", id, () => {
          if (map.getCanvas().style.cursor === "pointer") map.getCanvas().style.cursor = "";
        });
      }
      map.on("click", async (event) => {
        const cursor = map.getCanvas().style.cursor;
        if (cursor === "crosshair" || cursor === "grabbing") return;   // another tool is in use
        const box = [[event.point.x - 10, event.point.y - 10], [event.point.x + 10, event.point.y + 10]];
        const hits = map.queryRenderedFeatures(box, { layers: placeLayerIds.filter((id) => map.getLayer(id)) });
        let nearest = null;
        let nearestDistance = Infinity;
        for (const feature of hits) {
          if (feature.geometry?.type !== "Point") continue;
          const point = map.project(feature.geometry.coordinates);
          const distance = Math.hypot(point.x - event.point.x, point.y - event.point.y);
          if (distance < nearestDistance) {
            nearest = feature;
            nearestDistance = distance;
          }
        }
        if (!nearest) return;
        try {
          const content = document.createElement("div");
          content.className = "ghm-place";
          content.append(await placePopupContent(nearest));
          if (map) popup.setLngLat(nearest.geometry.coordinates).setDOMContent(content).addTo(map);
        } catch (error) {
          console.warn("Golarion Hex Map | could not show the place:", error);
        }
      });
    }

    // Search
    const searchInput = panel.querySelector(".ghm-search");
    const resultsEl = panel.querySelector(".ghm-results");
    tools.addTopLeft(panel.querySelector(".ghm-search-box"));
    let searchTimer = null;
    let searches = 0;

    const loadSearch = async () => {
      if (searchCache) return searchCache;
      const data = await readJson((await findMapData()).search, {});
      if (!data) return null;   // not added yet
      const items = [];
      for (const group of data) {
        for (const entry of group.entries ?? []) {
          if (!entry.label || !entry.timed?.length) continue;
          items.push({ label: entry.label, lower: entry.label.toLowerCase(), category: group.category, timed: entry.timed });
        }
      }
      searchCache = items;
      return items;
    };

    // Picks the entry for the chosen era, and works out its box and centre
    const locate = (item) => {
      const era = Number(game.settings.get(MODULE_ID, "timeIndex"));
      const timed = item.timed.find((t) => t.timeIndex?.timeStart <= era && era < t.timeIndex?.timeEnd) ?? item.timed[0];
      const box = timed.bbox;
      if (!Array.isArray(box)) return null;
      if (box.length >= 4) return { box, centre: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] };
      return { box: null, centre: [box[0], box[1]] };
    };

    const goTo = (item) => {
      const place = locate(item);
      if (!place || !map) return;
      if (place.box) {
        map.fitBounds([[place.box[0], place.box[1]], [place.box[2], place.box[3]]], { padding: 40, maxZoom: 11, duration: 800 });
      } else {
        map.flyTo({ center: place.centre, zoom: Math.max(map.getZoom(), 8.5), duration: 800 });
      }
    };

    const runSearch = async () => {
      const own = ++searches;   // the list takes a moment to load, and someone may have typed on by then
      const text = searchInput.value.trim().toLowerCase();
      resultsEl.replaceChildren();
      if (text.length < 2) return;
      try {
        const items = await loadSearch();
        if (own !== searches) return;
        if (!items) {
          resultsEl.textContent = "The search list is missing. A Game Master can add it under Map Data in the module's settings.";
          return;
        }
        const starts = [];
        const contains = [];
        for (const item of items) {
          if (item.lower.startsWith(text)) starts.push(item);
          else if (item.lower.includes(text)) contains.push(item);
        }
        const found = [...starts, ...contains].slice(0, 15);
        if (!found.length) {
          resultsEl.textContent = "No matches.";
          return;
        }
        for (const item of found) {
          const row = document.createElement("div");
          row.className = "ghm-result";
          const go = document.createElement("button");
          go.type = "button";
          go.className = "ghm-result-go";
          go.append(item.label + " ");
          const tag = document.createElement("span");
          tag.className = "ghm-result-category";
          tag.textContent = item.category;
          go.append(tag);
          go.addEventListener("click", () => {
            resultsEl.replaceChildren();
            goTo(item);
          });
          const frameButton = document.createElement("button");
          frameButton.type = "button";
          frameButton.className = "ghm-result-frame";
          frameButton.textContent = "Frame";
          frameButton.title = "Go there and place the hex map frame";
          frameButton.addEventListener("click", () => {
            const place = locate(item);
            resultsEl.replaceChildren();
            showSceneBar(true);
            setPick(false);
            if (place) guard(() => showFrame(place.centre[0], place.centre[1], { fit: true }));
            map.getCanvas().focus();
          });
          row.append(go, frameButton);
          resultsEl.appendChild(row);
        }
      } catch (error) {
        console.error("Golarion Hex Map | search failed:", error);
        if (own === searches) resultsEl.textContent = "The search list could not be loaded. Check the connection to the server and try again.";
      }
    };
    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(runSearch, 150);
    });
    searchInput.addEventListener("focus", () => { if (!resultsEl.childElementCount) runSearch(); });
    searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") resultsEl.querySelector(".ghm-result-go")?.click();
      else if (event.key === "Escape" && resultsEl.hasChildNodes()) {
        event.stopPropagation();
        resultsEl.replaceChildren();
      }
    });
    map.on("click", () => resultsEl.replaceChildren());

    const progressEl = panel.querySelector(".ghm-progress");
    progressEl.textContent = windowState.message ?? "";
    delete windowState.message;
    const nameInput = panel.querySelector(".ghm-scene-name");
    nameInput.value = windowState.sceneName;
    nameInput.addEventListener("change", () => { windowState.sceneName = nameInput.value; });
    panel.querySelector(".ghm-create").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      if (!game.user.isGM) {
        ui.notifications.warn("Only a Game Master can create hex maps.");
        return;
      }
      if (!lastFrame) {
        ui.notifications.warn("Place the hex map frame on the map first.");
        return;
      }
      button.disabled = true;
      progressEl.textContent = "Loading the preview...";
      const say = (text, level) => {
        progressEl.textContent = text;
        if (panel !== body) ui.notifications[level](`Golarion Hex Map: ${text}`);   // the map window was closed
      };
      try {
        const name = nameInput.value.trim() || DEFAULT_SCENE_NAME;
        const times = [];   // how long each step took, for the console (F12)
        const scene = await createSceneFromFrame(buildFrame(lastFrame.centreLon, lastFrame.centreLat), name, (text) => {
          if (times.at(-1)?.text !== text) times.push({ text, start: performance.now() });
        });
        times.push({ start: performance.now() });
        console.info(`Golarion Hex Map | time per step:\n${times.slice(0, -1).map((t, i) => `${((times[i + 1].start - t.start) / 1000).toFixed(1)} s  ${t.text}`).join("\n")}`);
        say(`Hex map "${scene.name}" created${scene.ghmSummary ? ` with ${scene.ghmSummary}` : ""}. Find it in the Scenes tab.`, "info");
      } catch (error) {
        if (error?.message === MAP_CLOSED) return;
        console.error("Golarion Hex Map | could not create the hex map:", error);
        say(`Could not create the hex map: ${error?.message ?? error}`, "error");
      } finally {
        button.disabled = false;
        if (rebuildWanted && panel === body) {
          windowState.message = progressEl.textContent;   // still to be read after the map is built again
          rebuildMap();
        }
      }
    });
    panel.querySelector(".ghm-frame-clear").addEventListener("click", () => {
      if (!map) return;
      for (const id of ["ghm-frame-area--fill", "ghm-hexes--line", "ghm-frame--line"]) if (map.getLayer(id)) map.removeLayer(id);
      for (const id of ["ghm-frame-area", "ghm-hexes", "ghm-frame"]) if (map.getSource(id)) map.removeSource(id);
      lastFrame = null;
      map.triggerRepaint();
      showFrameInfo();
    });

    // Keep the map sized to its window when the window is resized, and the scale above the scene bar
    resizeObserver = new (mapDocument().defaultView.ResizeObserver)(() => {
      if (!mapEl.clientWidth || !mapEl.clientHeight) return;   // minimized
      map?.resize();
      if (!sceneBar.hidden) panel?.style.setProperty("--ghm-bar", `${sceneBar.offsetHeight + 10}px`);
    });
    resizeObserver.observe(mapEl);
    resizeObserver.observe(sceneBar);
    if (windowState.sceneBar) showSceneBar(true);
    if (windowState.stylePanel) tools.showStyle(true);
  } catch (error) {
    console.error("Golarion Hex Map | could not open the map:", error);
    messageEl.hidden = false;
    messageEl.textContent = "The map could not be opened. Press F12 and look at the Console tab for details.";
    ui.notifications.error("Golarion Hex Map: could not open the map. See the browser console (F12).");
  }
}
