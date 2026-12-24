// Soft edges between terrains.

import { ART, hexToRgb } from "../look/palette.js";
import { SCATTER_KINDS } from "../look/symbols.js";
import { breathe } from "./hidden-map.js";
import { BLENDS } from "../settings/options.js";
import { localize } from "../text.js";

// Fades the ground colours of neighbouring terrains into each other. Water, roads, buildings, borders and shores stay
// as they are. The picture may also be a smaller copy of the scene. It is done in squares, to save memory.
export async function blendGround(canvas, frame, terrain, choice, onProgress, part = { scale: canvas.width / frame.width, x: 0, y: 0 }) {
  const fade = BLENDS[choice] * frame.hexPx / 2;   // in the pixels of "terrain", which has every second one
  if (!fade) return;
  const { scale } = part;   // the canvas can show a part of the map: from x, y in the frame, at this scale
  const partX = part.x * scale, partY = part.y * scale;
  const { width, height, classes, clear, mixed } = terrain;
  // The colours are averaged in cells, large ones for wide fades, and then blurred three times
  const cell = Math.max(1, Math.floor(fade / 12), Math.floor(0.5 / scale));
  const radius = Math.round(fade / 3.4 / cell);
  if (!radius) return;   // too small to see
  const margin = 3 * radius + 2;

  const colours = new Array(8).fill(null);
  colours[0] = hexToRgb(ART.land);
  for (const { terrain: id, code } of SCATTER_KINDS) colours[code] = hexToRgb(ART.tints[id]);
  const list = colours.filter(Boolean);
  const between = [];
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => between.push([a, b.map((v, k) => v - a[k])])));
  // 2: exactly a ground colour, 1: a mix of two, as on the edge between them, 0: something else
  const known = new Map();
  const groundKind = (r, g, b) => {
    if (list.some((c) => Math.max(Math.abs(r - c[0]), Math.abs(g - c[1]), Math.abs(b - c[2])) < 3)) return 2;
    return between.some(([a, v]) => {
      const t = Math.max(0, Math.min(1, ((r - a[0]) * v[0] + (g - a[1]) * v[1] + (b - a[2]) * v[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1)));
      return Math.hypot(r - a[0] - t * v[0], g - a[1] - t * v[1], b - a[2] - t * v[2]) < 5;
    }) ? 1 : 0;
  };

  const context = canvas.getContext("2d");
  const cellPixels = cell * 2 * scale;   // the size of a cell in the picture
  const across = Math.max(1, Math.min(Math.floor(1024 / cellPixels), Math.ceil(Math.max(canvas.width, canvas.height) / cellPixels) + 1));   // cells per square
  const cellX = Math.floor(partX / cellPixels), cellY = Math.floor(partY / cellPixels);   // the first cell in sight
  const columns = Math.ceil(((canvas.width + partX) / cellPixels - cellX) / across), rows = Math.ceil(((canvas.height + partY) / cellPixels - cellY) / across);
  const side = across + 2 * margin;
  const planes = [0, 1, 2, 3].map(() => new Float32Array(side * side));
  const line = new Float32Array(side);
  const smooth = (plane, start, stride) => {
    for (let k = 0; k < side; k++) line[k] = plane[start + k * stride];
    let sum = 0;
    for (let k = 0; k <= radius; k++) sum += line[k];
    for (let k = 0; k < side; k++) {
      plane[start + k * stride] = sum / (2 * radius + 1);
      sum += (k + radius + 1 < side ? line[k + radius + 1] : 0) - (k - radius >= 0 ? line[k - radius] : 0);
    }
  };
  let rest = performance.now();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (performance.now() - rest > 100) {   // keeps the browser responsive
        onProgress?.(localize("GHM.Progress.Blending"), (row * columns + column) / (rows * columns));
        await breathe();
        rest = performance.now();
      }
      // The colours of the ground in and around this square; the last plane counts how much ground there is
      const firstX = cellX + column * across - margin, firstY = cellY + row * across - margin;
      for (const plane of planes) plane.fill(0);
      let first = -1, varied = false;
      for (let cy = 0; cy < side; cy++) {
        for (let cx = 0; cx < side; cx++) {
          const x0 = (firstX + cx) * cell, y0 = (firstY + cy) * cell;
          const at = cy * side + cx;
          for (let y = Math.max(0, y0); y < Math.min(height, y0 + cell); y++) {
            for (let x = Math.max(0, x0); x < Math.min(width, x0 + cell); x++) {
              const i = y * width + x;
              const code = classes[i];
              const colour = colours[code];
              if (!colour || mixed[i] || (!code && clear[i])) continue;
              if (first < 0) first = code;
              else if (code !== first) varied = true;
              planes[0][at] += colour[0];
              planes[1][at] += colour[1];
              planes[2][at] += colour[2];
              planes[3][at]++;
            }
          }
        }
      }
      if (!varied) continue;   // one kind of ground only, so nothing to fade
      for (const plane of planes) {
        for (let pass = 0; pass < 3; pass++) {
          for (let k = 0; k < side; k++) smooth(plane, k * side, 1);
          for (let k = 0; k < side; k++) smooth(plane, k, side);
        }
      }
      const left = Math.max(0, Math.round((cellX + column * across) * cellPixels - partX)), top = Math.max(0, Math.round((cellY + row * across) * cellPixels - partY));
      const w = Math.min(canvas.width, Math.round((cellX + (column + 1) * across) * cellPixels - partX)) - left;
      const h = Math.min(canvas.height, Math.round((cellY + (row + 1) * across) * cellPixels - partY)) - top;
      if (w <= 0 || h <= 0) continue;
      const image = context.getImageData(left, top, w, h);
      const { data } = image;
      const [red, green, blue, amount] = planes;
      let lastColour = -1, lastKind = 0;
      for (let y = 0; y < h; y++) {
        const fy = (top + y + 0.5 + partY) / cellPixels - 0.5 - firstY;
        const iy = Math.floor(fy), v = fy - iy;
        const mapRow = Math.min(height - 1, Math.floor((top + y + 0.5 + partY) / scale / 2)) * width;
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const colour = (data[p] << 16) | (data[p + 1] << 8) | data[p + 2];
          if (colour !== lastColour) {
            lastColour = colour;
            lastKind = known.get(colour) ?? groundKind(data[p], data[p + 1], data[p + 2]);
            known.set(colour, lastKind);
          }
          if (!lastKind) continue;
          // Beside water, roads and borders a mix of colours may be the edge of those
          if (lastKind === 1 && clear[mapRow + Math.min(width - 1, Math.floor((left + x + 0.5 + partX) / scale / 2))]) continue;
          const fx = (left + x + 0.5 + partX) / cellPixels - 0.5 - firstX;
          const ix = Math.floor(fx), u = fx - ix;
          const i = iy * side + ix;
          const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
          const sum = amount[i] * a + amount[i + 1] * b + amount[i + side] * c + amount[i + side + 1] * d;
          if (sum < 1e-3) continue;
          data[p] = (red[i] * a + red[i + 1] * b + red[i + side] * c + red[i + side + 1] * d) / sum;
          data[p + 1] = (green[i] * a + green[i + 1] * b + green[i + side] * c + green[i + side + 1] * d) / sum;
          data[p + 2] = (blue[i] * a + blue[i + 1] * b + blue[i + side] * c + blue[i + side + 1] * d) / sum;
        }
      }
      context.putImageData(image, left, top);
    }
  }
}
