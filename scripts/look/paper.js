// Paper grain over the finished picture.

import { MODULE_ID } from "../constants.js";
import { seededRandom } from "./noise.js";
import { ART, withAlpha } from "./palette.js";

// Paper grain and a gentle darkening toward the edges, applied to the finished image.
// Light grain is soft, as an image file stores soft changes in far less room than the strong grain's single specks
export const GRAINS = { off: "GHM.Choices.GrainOff", light: "GHM.Choices.GrainLight", strong: "GHM.Choices.GrainStrong" };

export const savedGrain = () => {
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

export function applyParchmentFinish(ctx, { width, height }, grain) {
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
