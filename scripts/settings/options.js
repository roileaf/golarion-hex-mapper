// Reads the choices for hex maps from the settings, within their limits.

import { MODULE_ID } from "../constants.js";
import { localize } from "../text.js";

// Whether terrain symbols are drawn
export const symbolsWanted = () => !!game.settings.get(MODULE_ID, "scatterSymbols");

// How large the symbols of a terrain are, as chosen in the terrain style window. 1 is the normal size.
export const SYMBOL_NAMES = {
  mountains: "GHM.TerrainStyle.Mountains", hills: "GHM.TerrainStyle.Hills", forest: "GHM.TerrainStyle.Forests",
  swamp: "GHM.TerrainStyle.Swamps", desert: "GHM.TerrainStyle.Deserts", ice: "GHM.TerrainStyle.Ice"
};
export const SYMBOL_RANGE = { min: 0.6, max: 2, step: 0.05 };

export function symbolSize(terrain) {
  const size = Number(game.settings.get(MODULE_ID, "symbolSizes")?.[terrain]) || 1;
  return Math.max(SYMBOL_RANGE.min, Math.min(SYMBOL_RANGE.max, size));
}

// Whether a terrain gets symbols at all. The switch in the map window turns all of them off together.
export const symbolOn = (terrain) => !game.settings.get(MODULE_ID, "symbolsOff")?.[terrain];

// How closely the mountains of a range stand together. 1 is normal; less leaves more open space.
export const DENSITY_RANGE = { min: 0.5, max: 1.5, step: 0.05 };
export const mountainDensity = () => Math.max(DENSITY_RANGE.min, Math.min(DENSITY_RANGE.max, Number(game.settings.get(MODULE_ID, "mountainDensity")) || 1));

// How mountains fill places too narrow for large peaks. Strict keeps every peak inside its terrain, which makes them tiny.
// The others draw fewer, larger ones that may stand a little over the edge: "share" of a peak must be on mountain
// ground, and "gap" is the space between them.
export const NARROW_RANGES = {
  strict: null,
  moderate: { sizes: [0.21, 0.17, 0.13, 0.1, 0.08], share: 0.6, gap: 0.7 },
  bold: { sizes: [0.3, 0.25, 0.2, 0.16, 0.13, 0.1, 0.08], share: 0.42, gap: 0.8 }
};

export const NARROW_NAMES = { strict: "GHM.TerrainStyle.Strict", moderate: "GHM.TerrainStyle.Moderate", bold: "GHM.TerrainStyle.Bold" };
export const narrowRanges = () => { const choice = game.settings.get(MODULE_ID, "narrowRanges"); return choice in NARROW_RANGES ? choice : "moderate"; };

// How far trees may stand over the edge of a wood, onto plain land and hills: the middle of a tree at most this far
// outside, in tree heights. Strict keeps every tree completely inside, which leaves a bare rim.
export const WOOD_EDGES = { strict: null, moderate: 0, bold: 0.45 };
export const woodEdges = () => { const choice = game.settings.get(MODULE_ID, "forestEdges"); return choice in WOOD_EDGES ? choice : "moderate"; };

// How many fine lines follow the coast
export const SHORE_RANGE = { min: 1, max: 5, step: 1 };
export const shoreCount = () => Math.max(SHORE_RANGE.min, Math.min(SHORE_RANGE.max, Math.round(Number(game.settings.get(MODULE_ID, "shoreCount"))) || 3));

// The percentage sliders run from -20 to 20 with 100% in the middle, though they reach further up than down
export const SLIDER_REACH = 20;
const sliderRange = (name) => (name === "density" ? DENSITY_RANGE : SYMBOL_RANGE);
export const toSlider = ({ min, max }, value) => (SLIDER_REACH * (value - 1)) / (value < 1 ? 1 - min : max - 1);
export const fromSlider = ({ min, max }, place) => Math.round((1 + (place / SLIDER_REACH) * (place < 0 ? 1 - min : max - 1)) * 1000) / 1000;
export const sliderValue = (input) => fromSlider(sliderRange(input.name), Number(input.value));

// The size of pins, the size of names, and the font of labels in finished hex maps. The map window always has the wiki's sizes.
export const MARK_RANGE = { min: 0.5, max: 3, step: 0.05 };

export function markLook() {
  const size = (key) => Math.max(MARK_RANGE.min, Math.min(MARK_RANGE.max, Number(game.settings.get(MODULE_ID, key)) || 1));
  return { exportIconScale: size("exportIconScale"), exportTextScale: size("exportTextScale"), labelFont: String(game.settings.get(MODULE_ID, "labelFont") || "Signika"), adjustLabels: !!game.settings.get(MODULE_ID, "adjustLabels") };
}

export const defaultSceneName = () => localize("GHM.Common.DefaultSceneName");   // for a scene without a name of its own

// In the world's own folder, beside the pictures Foundry keeps there, so a backup of the world has the hex maps too.
// "assets/golarion-hex-maps" until 2026-12-24.
export const defaultSceneFolder = () => `worlds/${game.world.id}/assets/golarion-hex-maps`;

// The chosen folder for scene images, without stray slashes and without steps out of the data folder
export function sceneFolder() {
  const parts = String(game.settings.get(MODULE_ID, "sceneFolder") ?? "").split(/[\\/]+/).map((part) => part.trim());
  return parts.filter((part) => part && part !== "." && part !== "..").join("/") || defaultSceneFolder();
}

export const savedImageQuality = () => Math.min(1, Math.max(0.5, Number(game.settings.get(MODULE_ID, "imageQuality")) || 0.9));

// How far neighbouring terrains fade into each other, as a part of a hex
export const BLENDS = { off: 0, narrow: 0.12, medium: 0.3, wide: 0.6 };
export const BLEND_NAMES = { off: "GHM.TerrainStyle.BlendOff", narrow: "GHM.TerrainStyle.BlendNarrow", medium: "GHM.TerrainStyle.BlendMedium", wide: "GHM.TerrainStyle.BlendWide" };
export const terrainBlend = () => { const choice = game.settings.get(MODULE_ID, "terrainBlend"); return choice in BLENDS ? choice : "narrow"; };
