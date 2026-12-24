// Lines and shadows along the shores.

import { MODULE_ID } from "../constants.js";
import { makeNoise } from "../look/noise.js";
import { ART, hexToRgb, mixColours, shoreColours } from "../look/palette.js";
import { closeMask, distanceInside, morphMask, smoothField, traceLevel } from "./masks.js";
import { WATER_CODE } from "./terrain.js";
import { shoreCount } from "../settings/options.js";

// Working the shores out takes long and painting them does not, so the preview and the scene share the first part
export function paintShores(ctx, { sheet, strokes }) {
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

export function planShores(frame, { classes, width, height, shoreLines }) {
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
