// The Foundry scene of a hex map.

import { MODULE_ID } from "../constants.js";

// Shows or hides every map label of the scene being viewed (a Game Master action)
export async function toggleMapLabels() {
  const scene = canvas.scene;
  const labels = scene?.drawings.filter((d) => d.getFlag(MODULE_ID, "label")) ?? [];
  const tiles = scene?.tiles.filter((t) => t.getFlag(MODULE_ID, "labels")) ?? [];   // from an earlier version
  if (!labels.length && !tiles.length) {
    ui.notifications.info("Golarion Hex Mapper: this hex map has no map labels.");
    return;
  }
  const hide = !(labels[0] ?? tiles[0]).hidden;
  if (labels.length) await scene.updateEmbeddedDocuments("Drawing", labels.map((d) => ({ _id: d.id, hidden: hide })));
  if (tiles.length) await scene.updateEmbeddedDocuments("Tile", tiles.map((t) => ({ _id: t.id, hidden: hide })));
}

// Foundry v14 keeps a scene's background image on a Level, not on the scene itself.
export async function setSceneBackground(scene, path) {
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
      console.warn("Golarion Hex Mapper | could not add a level:", error);
    }
  }
  if (applied() !== path) {
    throw new Error("The hex map was created, but Foundry would not accept the background image. See the console (F12) for details.");
  }
}

// Makes the Foundry scene for an image that is already saved in Foundry's data folder.
// How far the map lies from the scene's top left corner, because of the padding around it
export function mapOffset(scene) {
  const { sceneX = 0, sceneY = 0 } = scene.getDimensions?.() ?? {};
  return { x: sceneX, y: sceneY };
}

export async function buildScene(frame, name, imagePath) {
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
