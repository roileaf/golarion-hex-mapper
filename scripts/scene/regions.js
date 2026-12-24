// Terrain regions with movement costs.

import { MODULE_ID } from "../constants.js";
import { ART } from "../look/palette.js";
import { SCATTER_KINDS } from "../look/symbols.js";
import { WATER_CODE } from "../render/terrain.js";
import { mapOffset } from "./scene.js";
import { localize } from "../text.js";

// The terrain types that can become scene regions, with how many times slower travel is there. These are the usual values
// of Pathfinder's GM Core (page 209): 1 is open, 2 difficult and 3 greater difficult terrain. Water needs a boat or
// swimming, so it does not slow anyone down by itself.
export const REGION_TERRAINS = [
  { id: "land", label: "GHM.Terrain.Land", cost: 1 }, { id: "forest", label: "GHM.Terrain.Forest", cost: 2 }, { id: "hills", label: "GHM.Terrain.Hills", cost: 2 },
  { id: "mountains", label: "GHM.Terrain.Mountains", cost: 3 }, { id: "swamp", label: "GHM.Terrain.Swamp", cost: 3 }, { id: "desert", label: "GHM.Terrain.Desert", cost: 2 },
  { id: "ice", label: "GHM.Terrain.Ice", cost: 2 }, { id: "water", label: "GHM.Terrain.Water", cost: 1 }
];

export const REGION_COSTS = { 1: "GHM.Choices.CostOpen", 2: "GHM.Choices.CostDifficult", 3: "GHM.Choices.CostGreater" };
export const regionCosts = (saved) => Object.fromEntries(REGION_TERRAINS.map(({ id, cost }) => [id, saved?.[id] in REGION_COSTS ? Number(saved[id]) : cost]));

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
export async function createTerrainRegions(scene, frame, { draft, items }, costs) {
  const moves = CONFIG.RegionBehavior?.dataModels?.modifyMovementCost?.schema?.fields?.difficulties?.fields ?? { walk: true };
  const colours = { ...ART.tints, land: ART.land, water: ART.water };
  const settlements = items.filter((i) => i.kind === "place" && ["capital", "city", "town"].includes(i.category));   // with or without a pin
  const found = terrainHexes(scene, frame, draft, settlements);
  const regions = REGION_TERRAINS.filter(({ id }) => found.get(id).length).map(({ id, label }) => ({
    name: localize(label), color: colours[id], shapes: [{ type: "grid", offsets: found.get(id) }],
    behaviors: [{
      name: localize("GHM.Scene.MovementCost"), type: "modifyMovementCost",
      system: { difficulties: Object.fromEntries(GROUND_MOVES.filter((move) => move in moves).map((move) => [move, costs[id]])) }
    }],
    flags: { [MODULE_ID]: { terrain: id } }
  }));
  if (regions.length) await scene.createEmbeddedDocuments("Region", regions);
  return regions.length;
}
