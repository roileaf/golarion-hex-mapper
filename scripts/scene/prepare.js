// Draws what a hex map needs: first small, then in full.

import { buildFrame } from "../frame.js";
import { mapState } from "../map/state.js";
import { harvestLabels, harvestLocations, harvestRegionLabels } from "../marks/harvest.js";
import { pinPaths } from "../marks/icons.js";
import { prepareLabels } from "../marks/labels.js";
import { forgetPlaceFiles, placeTextCache, searchPointCache } from "../marks/place-files.js";
import { preparePlaces } from "../marks/places.js";
import { MAX_IMAGE_SIDE, renderFrameImage } from "../render/frame-image.js";
import { forgetHiddenMap } from "../render/hidden-map.js";
import { planShores } from "../render/shores.js";
import { planTerrainSymbols } from "../render/symbol-placement.js";
import { terrainCollector } from "../render/terrain.js";
import { prepareExtras, sceneContents } from "./extras.js";

const DRAFT_SIDE = 1792;

// Everything the export window needs, from a small drawing of the frame that is quickly made. It is drawn from the same
// detailed map data as the large one, so no places are missing.
export async function prepareExport(frame, keep) {
  const harvested = new Map();
  const harvestedLabels = new Map();
  harvestLocations.report = undefined;
  const longest = Math.max(frame.width, frame.height);
  const shrunk = Math.max(1, longest / DRAFT_SIDE);
  const detail = longest > MAX_IMAGE_SIDE ? Math.min(3, shrunk) : shrunk;   // too large to be made anyway, so roughly is enough
  const side = Math.ceil(DRAFT_SIDE / Math.ceil((DRAFT_SIDE * detail) / 8200) / 32) * 32;   // a hidden map larger than this needs too much memory
  const draft = { frame: shrunk === 1 ? frame : buildFrame(frame.centreLon, frame.centreLat, { hexesWide: frame.hexesWide, hexesHigh: frame.hexesHigh, hexPx: frame.hexPx / shrunk, skipHexes: true }) };
  draft.terrain = mapState.map?.getLayoutProperty("geometry--fill", "visibility") === "none" ? null : terrainCollector(draft.frame);
  const regionLabels = harvestRegionLabels(frame, harvestedLabels);
  regionLabels.catch(() => {});   // told below
  draft.canvas = await renderFrameImage(draft.frame, null, {
    detail, side, keep, terrain: draft.terrain, onPiece: (helper) => { harvestLocations(helper, harvested); harvestLabels(helper, harvestedLabels); }
  });

  await regionLabels;
  forgetPlaceFiles({ onlyFailed: true });   // a hex map is worth another try
  const { places, haveText, stats } = await preparePlaces(frame, harvested);
  // Absalom is both a city and a nation: one label with the name is enough
  const placeNames = new Set(places.filter((p) => p.category !== "inside").map((p) => p.name));
  const items = [...places, ...prepareLabels(frame, harvestedLabels).filter((label) => label.category !== "region" || !placeNames.has(label.name))];
  if (placeTextCache?.failed || searchPointCache?.failed) {
    ui.notifications.warn(
      "Golarion Hex Mapper: some names and descriptions could not be loaded from the server, so some places have no description or are not listed. " +
      "To get them all, click Cancel and then Create Hex Map again."
    );
  } else if (haveText && stats.inside >= 5 && stats.withText < stats.inside * 0.3) {
    ui.notifications.warn(
      `Golarion Hex Mapper: only ${stats.withText} of the ${stats.inside} places in this frame were found in the place information files, so most pins will have no description or wiki link. ` +
      "The files with names and descriptions are probably from another version than the map. You can check them under Map Data in the module's settings."
    );
  }
  const report = harvestLocations.report ?? {};
  console.log("Golarion Hex Mapper | place records:", JSON.parse(JSON.stringify(report)), "| places seen by the map:", stats, "| names found:", harvestedLabels.size, "| items offered:", items.length);
  if (!places.some((p) => p.kind === "place")) {
    ui.notifications.warn(
      `Golarion Hex Mapper: no places could be added. The hidden map was asked ${report.calls ?? 0} times and returned ${report.rawSource ?? 0} place records ` +
      `(${report.rawRendered ?? 0} by the second method${report.error ? `; error: ${report.error}` : ""}). ` +
      `Rejected: ${JSON.stringify(report.rejected ?? {})}. Sample: ${JSON.stringify(report.sample ?? null)}. ` +
      `${stats.seen} places were kept, ${stats.inside} inside the frame, ${stats.withText} of those found in the place information files (${stats.filesLoaded} entries loaded), ` +
      `${stats.groups} were groups and ${stats.unnamed} had no name.`
    );
  }
  if (!haveText) ui.notifications.warn("Golarion Hex Mapper: the files with names and descriptions are missing (see Map Data in the module's settings), so only places whose names are in the map are listed.");
  const contents = sceneContents(frame, draft.terrain, smallCopy(draft.canvas, frame));
  const extras = await prepareExtras(frame, contents, pinPaths(places));
  return { frame, draft, items, contents, extras };
}

// A copy of a drawing of the frame, small enough to show all of it in the preview
export function smallCopy(canvas, frame) {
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
export function drawFullMap(frame, withTerrain, keep) {
  const terrain = withTerrain ? terrainCollector(frame) : null;
  const plans = {};
  const job = { frame, terrain, canvas: null, stopped: false, style: 0, tell: null };
  const tell = (text, part) => job.tell?.(text, part);
  const timed = async (text, work) => {
    const start = performance.now();
    const result = await work;
    console.info(`Golarion Hex Mapper | ${((performance.now() - start) / 1000).toFixed(1)} s  ${text}`);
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
