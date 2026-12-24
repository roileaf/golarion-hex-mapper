// Makes a hex map from a frame.

import { MODULE_ID } from "../constants.js";
import { buildFrame } from "../frame.js";
import { savedGrain } from "../look/paper.js";
import { mapState } from "../map/state.js";
import { pinColour, sceneLabelLook } from "../marks/colours.js";
import { createLabelDrawings } from "../marks/labels.js";
import { createPins } from "../marks/pins.js";
import { MAX_IMAGE_SIDE } from "../render/frame-image.js";
import { breathe, dropHiddenMap, forgetHiddenMap, hiddenMaps } from "../render/hidden-map.js";
import { askWhatToExport } from "./choose-window.js";
import { createExtraTiles } from "./extras.js";
import { canvasToBlob, downloadBlob, uploadFile } from "./files.js";
import { chooseMarks, exportView, finishPicture, pictureKey } from "./picture.js";
import { drawFullMap, prepareExport } from "./prepare.js";
import { createTerrainRegions } from "./regions.js";
import { buildScene } from "./scene.js";
import { savedImageQuality, sceneFolder, symbolsWanted } from "../settings/options.js";
import { localize, localizeCount, notify } from "../text.js";

export const MAP_CLOSED = "The map window was closed.";

export async function createSceneFromFrame(frame, name, onProgress) {
  const running = { job: null, view: null, window: null, chosen: false, left: false };
  const closed = new Promise((resolve, reject) => {
    // Closing the map window is the same as Cancel. Only once the map is drawn does the rest go on without the window.
    running.leave = () => {
      if (running.chosen && running.job.canvas) return;
      if (running.chosen) notify("warn", "GHM.Create.ClosedEarly");
      running.left = true;
      reject(new Error(MAP_CLOSED));
      running.view?.cancel?.();
      running.job?.stop();
      hiddenMaps.forEach(dropHiddenMap);
    };
  });
  mapState.making = running;
  try {
    return await Promise.race([makeHexMap(frame, name, onProgress, running), closed]);
  } finally {
    if (mapState.making === running) mapState.making = null;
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
    onProgress?.(localize("GHM.Progress.LoadingPreview"));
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
    onProgress?.(localize("GHM.Progress.Waiting"));
    answer = await askWhatToExport(prepared.items, choices, view = running.view = exportView(prepared, job), answer);
    running.window = answer.window;
    if (answer.action === "cancel") throw new Error(localize("GHM.Create.Cancelled"));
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
    console.warn("Golarion Hex Mapper | could not save the choices:", error);
    notify("warn", "GHM.Create.ChoicesNotSaved");
  }
  try {
    const { playersSee, playersSeeLabels, embedPins, embedLabels, embedExtras } = answer.options;
    const { pins, labels, extras: chosenExtras, embedded: inPicture } = await chooseMarks(prepared, answer);
    embedded = inPicture;
    tiles = embedExtras ? [] : chosenExtras;
    selection = { playersSee, playersSeeLabels, pins: embedPins ? [] : pins, labels: embedLabels ? [] : labels };
  } catch (error) {
    console.error("Golarion Hex Mapper | could not prepare pins and labels:", error);
    notify("warn", "GHM.Create.MarksFailed");
  }

  let blob = null;
  if (ahead) {
    onProgress(localize("GHM.Progress.SavingImage"), 0.65);
    blob = await ahead.blob.catch(() => null);   // then it is made below after all
  }
  if (!blob) {
    // Whatever is not finished yet
    job.tell = step(0, 0.4);
    if (!job.canvas) onProgress(localize("GHM.Progress.DrawingMap"), 0);
    await job.done;
    await finishPicture(job.canvas, job, answer, embedded, { report: onProgress });
    job.freeMemory();
    onProgress(localize("GHM.Progress.SavingImage"), 0.65);
    await breathe();
    blob = await canvasToBlob(job.canvas, "image/webp", quality);
  }
  const megabytes = (blob.size / 1048576).toFixed(1);
  console.log(`Golarion Hex Mapper | image is ${megabytes} MB`);

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hex-map";
  const fileName = `${slug}-${Date.now()}.webp`;
  onProgress?.(localize("GHM.Progress.Uploading", { size: megabytes }), 0.93);
  let path;
  try {
    path = await uploadFile(blob, fileName, sceneFolder());
  } catch (error) {
    // Keep the finished image so the long drawing step is not wasted
    downloadBlob(blob, fileName);
    throw new Error(localize("GHM.Create.UploadFailed", { size: megabytes, folder: sceneFolder(), file: fileName }), { cause: error });
  }

  onProgress?.(localize("GHM.Progress.Creating"), 0.96);
  const scene = await buildScene(frame, name, path);

  const made = { pins: 0, labels: 0 };
  if (selection) {
    try {
      if (selection.pins.length) made.pins = await createPins(scene, frame, selection.pins, name, selection.playersSee, pinColour(), onProgress, look);
    } catch (error) {
      console.error("Golarion Hex Mapper | pins failed:", error);
      notify("error", "GHM.Create.PinsFailed", { error: error?.message ?? error });
    }
    try {
      if (selection.labels.length) made.labels = await createLabelDrawings(scene, frame, selection.labels, sceneLabelLook(), selection.playersSeeLabels, onProgress, look);
    } catch (error) {
      console.error("Golarion Hex Mapper | labels failed:", error);
      notify("error", "GHM.Create.LabelsFailed", { error: error?.message ?? error });
    }
    if (selection.pins.length && !made.pins) {
      ui.notifications.warn(`Golarion Hex Mapper: ${localizeCount("GHM.Create.NoPins", selection.pins.length)}`);
    }
  } else {
    console.log("Golarion Hex Mapper | no pins or labels were chosen, so none were added.");
  }
  try {
    await createExtraTiles(scene, tiles, slug);
  } catch (error) {
    console.error("Golarion Hex Mapper | legend, compass or scale failed:", error);
    notify("error", "GHM.Create.ExtrasFailed", { error: error?.message ?? error });
  }
  if (answer.options.regions && prepared.draft.terrain) {
    onProgress(localize("GHM.Progress.Regions"), 0.99);
    try {
      await createTerrainRegions(scene, frame, prepared, answer.options.regionCosts);
    } catch (error) {
      console.error("Golarion Hex Mapper | terrain regions failed:", error);
      notify("error", "GHM.Create.RegionsFailed", { error: error?.message ?? error });
    }
  }
  made.pins += embedded?.pins.length ?? 0;
  made.labels += embedded?.spots.length ?? 0;
  scene.ghmSummary = localize("GHM.Create.Summary", { pins: localizeCount("GHM.Pins", made.pins), labels: localizeCount("GHM.Labels", made.labels) });
  console.log(`Golarion Hex Mapper | created ${scene.ghmSummary}`);
  return scene;
}
