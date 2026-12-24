// The color schemes, and the colors that are in use now (ART).

import { MODULE_ID } from "../constants.js";
import { localize, notify } from "../text.js";

// Style files from Watabou's Perilous Shores generator are flat JSON files of named settings.
// These are the ones this module understands. Anything else in a file is ignored.
const DRAWING = {   // how the built-in color schemes are drawn
  alphaLandShadow: "0.18", widthLandShadow: "0.5", shallowSize: "1.2", shallowEdge: "0.0",
  ultraThin: "1.0", thin: "1.2", normal: "2.6", thick: "3.0", floatStroke: "1.0",
  treesDensity: "1.0", treesRegularity: "0.6", ruggedMountains: "true"
};

export const BUILTIN_PALETTES = {
  // The colours of the wiki's own map. "wiki" keeps two things a scheme cannot say: its shades of ice and its name colours.
  wiki: {
    ...DRAWING, label: "GHM.Schemes.Wiki", wiki: true, colorForeground: "#46506a", textColor: "#46506a", colorBackground: ["#f8f1e1"], outlineColor: "#f8f1e1",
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
    ...DRAWING, label: "GHM.Schemes.Vivid", colorForeground: "#2b2a3a", textColor: "#2b2a3a", colorBackground: ["#dff2bd"], outlineColor: "#dff2bd",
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
    ...DRAWING, label: "GHM.Schemes.Muted", colorForeground: "#4d4a45", textColor: "#4d4a45", colorBackground: ["#e6e1d3"], outlineColor: "#e6e1d3",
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
    ...DRAWING, label: "GHM.Schemes.Parchment", colorForeground: "#46301c", textColor: "#46301c", colorBackground: ["#f4e8cf"], outlineColor: "#f4e8cf",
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
    ...DRAWING, label: "GHM.Schemes.Blue", colorForeground: "#1f3354", textColor: "#1f3354", colorBackground: ["#c3dcf3"], outlineColor: "#e6f1fb",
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
    ...DRAWING, label: "GHM.Schemes.Grey", colorForeground: "#2b2b2b", textColor: "#2b2b2b", colorBackground: ["#eeeeee"], outlineColor: "#eeeeee",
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

export const DEFAULT_STYLE = "wiki";

// The styles there were before, and what takes their place
const OLD_STYLES = { tolkien: "parchment", atlas: "muted", haan: "muted" };

export function chosenStyle() {
  const key = game.settings.get(MODULE_ID, "mapStyle");
  return OLD_STYLES[key] ?? key;
}

// The colours that can be chosen in the Custom scheme, as shown under Map Color Style
export const CUSTOM_COLOURS = {
  terrain: {
    title: "GHM.Terrain.Title",
    colours: {
      land: "GHM.Terrain.Land", water: "GHM.Terrain.Water", deep: "GHM.Terrain.Deep", forest: "GHM.Terrain.Forest", hills: "GHM.Terrain.Hills",
      mountains: "GHM.Terrain.Mountains", desert: "GHM.Terrain.Desert", swamp: "GHM.Terrain.Swamp", ice: "GHM.Terrain.Ice"
    }
  },
  symbols: {
    title: "GHM.CustomColors.Symbols",
    colours: {
      tree: "GHM.CustomColors.Trees", peak: "GHM.Terrain.Mountains", snow: "GHM.CustomColors.Snow", hill: "GHM.Terrain.Hills", outline: "GHM.CustomColors.Outlines",
      reeds: "GHM.CustomColors.Reeds", dunes: "GHM.CustomColors.Dunes", floes: "GHM.CustomColors.IceLines", ink: "GHM.CustomColors.Ink"
    }
  },
  roads: {
    title: "GHM.CustomColors.RoadsAndBuildings",
    colours: { road: "GHM.CustomColors.Roads", building: "GHM.CustomColors.Buildings", wall: "GHM.CustomColors.Walls", bridge: "GHM.CustomColors.Bridges" }
  },
  borders: {
    title: "GHM.CustomColors.Borders",
    colours: {
      region: "GHM.CustomColors.Regions", subregion: "GHM.CustomColors.Subregions", nation: "GHM.CustomColors.Nations",
      province: "GHM.CustomColors.Provinces", district: "GHM.CustomColors.Districts"
    }
  }
};

export const CUSTOM_KEYS = Object.values(CUSTOM_COLOURS).flatMap(({ colours }) => Object.keys(colours));

// A built-in scheme as a list of colours to start a custom one from
export function schemeColours(key) {
  const { colorForeground, colorBackground, colorWater, tints, symbols } = BUILTIN_PALETTES[key] ?? BUILTIN_PALETTES.vivid;
  return {
    ...tints, land: colorBackground[0], water: colorWater, ink: colorForeground,
    tree: symbols.trees[0], peak: symbols.peak, hill: symbols.hill, snow: symbols.snow ?? "#ffffff",
    outline: symbols.lines.mountains, reeds: symbols.lines.swamp, dunes: symbols.lines.desert, floes: symbols.lines.ice
  };
}

// The saved custom colours. Anything missing or unusable is filled in.
export function customColours() {
  let saved = {};
  try { saved = JSON.parse(game.settings.get(MODULE_ID, "customColours") || "{}") ?? {}; } catch (error) { /* start afresh */ }
  const colours = schemeColours("vivid");
  for (const key of CUSTOM_KEYS) if (/^#[0-9a-f]{6}$/i.test(saved[key])) colours[key] = saved[key].toLowerCase();
  return colours;
}

export function customPalette(c) {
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
export function paletteFromWatabou(data) {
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

export function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function mixColours(a, b, amount) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const channel = (x, y) => Math.round(x + (y - x) * amount).toString(16).padStart(2, "0");
  return `#${channel(r1, r2)}${channel(g1, g2)}${channel(b1, b2)}`;
}

export function withAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function artFromPalette(palette) {
  const tints = elementColours(palette);
  const { trees, peak, hill, snow, lines } = palette.symbols;
  return {
    ...palette, land: palette.earth[0], tints, lines: lines ?? {}, peak: peak ?? tints.mountains, hill: hill ?? tints.hills, snow: snow ?? "#ffffff",
    trees: trees ?? [0.1, 0.34].map((part) => mixColours(tints.forest, "#4c6b2c", part))
  };
}

// A colour as lightness and two colour directions (OKLab), where equal distances look about equally different
export function toLab(hex) {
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
export let ART = artFromPalette(paletteFromWatabou(BUILTIN_PALETTES[DEFAULT_STYLE]));

export function setArt(art) {
  ART = art;
}

// Works out which look to use from the saved choice. Style files you add live in the module's styles folder.
export async function resolveLook() {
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
      console.warn("Golarion Hex Mapper | could not load the style file:", error);
      notify("warn", "GHM.Schemes.FileFailed", { scheme: localize(BUILTIN_PALETTES[DEFAULT_STYLE].label) });
    }
  }
  return artFromPalette(paletteFromWatabou(BUILTIN_PALETTES[DEFAULT_STYLE]));
}

// Style files found in the module's styles folder
export async function listStyleFiles() {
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

export const paperColour = () => mixColours(ART.land, "#ffffff", 0.65);

// The colours of the lines and shadows along the shores of a scene
export const shoreColours = () => ({ water: ART.water, ink: ART.contours, shade: ART.ink });
