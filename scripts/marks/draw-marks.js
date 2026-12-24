// Draws pins, labels and extras into a picture.

import { DEG } from "../geometry.js";
import { CAPITAL_SIZE, isCapital } from "./categories.js";
import { sceneLabelLook } from "./colours.js";
import { pinIcon, pinSizeIn } from "./icons.js";
import { markLook } from "../settings/options.js";

// Draws pins and names, and over them the legend and compass, onto a picture of the map: the preview, or the scene's own image
export function drawMarks(ctx, frame, { extras = [], pins = [], spots = [], family, pictures }, { scale = 1, x = 0, y = 0, iconScale = markLook().exportIconScale } = {}) {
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
