// Finishes the picture of a hex map.

import { applyParchmentFinish } from "../look/paper.js";
import { drawMarks } from "../marks/draw-marks.js";
import { markBoxes, pinPaths } from "../marks/icons.js";
import { placeLabels } from "../marks/labels.js";
import { blendGround } from "../render/blend.js";
import { breathe, NOT_NEEDED, pause } from "../render/hidden-map.js";
import { paintShores, planShores } from "../render/shores.js";
import { canvasToBlob } from "./files.js";
import { smallCopy } from "./prepare.js";
import { terrainBlend } from "../settings/options.js";
import { localize } from "../text.js";

// The chosen pins, labels and extras, with what of them becomes part of the picture
export async function chooseMarks({ frame, items, extras }, { pins: pinIds, labels: labelIds, symbols, look, options }) {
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
export function pictureKey({ pins, labels, symbols, grain, quality, look, options }, style) {
  const { embedPins, embedLabels, embedExtras, legend, compass, scale } = options;
  const marks = embedPins || embedLabels || embedExtras
    ? [embedPins, embedLabels, embedExtras, legend, compass, scale, look, [...pins].sort(), [...labels].sort()] : null;
  return JSON.stringify([symbols, grain, quality, style, marks]);
}

// Turns the drawn map into the finished picture: blending, shores, symbols, paper, and what is embedded
export async function finishPicture(canvas, job, { symbols, grain, look }, embedded, { report = null, unwanted = () => false } = {}) {
  const { frame, terrain } = job;
  const context = canvas.getContext("2d");
  const step = (text, part) => {
    if (unwanted()) throw new Error(NOT_NEEDED);
    report?.(text, part);
  };
  if (terrain) {
    await blendGround(canvas, frame, terrain, terrainBlend(), (text, part) => step(text, 0.4 + 0.05 * part));
    step(localize("GHM.Progress.Shores"), 0.45);
    await breathe();
    if (job.shorePlan()) paintShores(context, job.shorePlan());
    if (symbols) {
      if (report) job.tell = (text, part = 0) => report(text, 0.46 + 0.14 * part);
      const paint = await job.symbolPlan();
      step(localize("GHM.Progress.DrawingSymbols"), 0.6);
      await breathe();
      await paint.slowly(context, { x: 0, y: 0, width: frame.width, height: frame.height }, unwanted);
    }
  }
  step(localize("GHM.Progress.Finishing"), 0.64);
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
      if (!unwanted()) console.info(`Golarion Hex Mapper | ${((performance.now() - start) / 1000).toFixed(1)} s  saving the image in the background`);
      return blob;
    } finally {
      copy.width = 0;   // gives its memory back
    }
  };
  ahead.timer = setTimeout(() => {
    ahead.blob = work();
    ahead.blob.then((blob) => { if (!unwanted()) whenSaved?.(blob); }, (error) => {
      if (error?.message !== NOT_NEEDED) console.warn("Golarion Hex Mapper | could not save the image in the background, so it is saved at the end:", error);
    });
  }, AHEAD_AFTER);
}

// What the export window shows of the map, and how the preview is painted: from the small drawing until the full one is ready
export function exportView(prepared, job) {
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
