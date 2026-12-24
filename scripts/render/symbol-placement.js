// Decides where the terrain symbols go.

import { MODULE_ID } from "../constants.js";
import { makeNoise, seededRandom } from "../look/noise.js";
import { ART } from "../look/palette.js";
import { hillGroup, SCATTER_KINDS, snowCover, treeLook } from "../look/symbols.js";
import { breathe, NOT_NEEDED, pause } from "./hidden-map.js";
import { distanceInside, largeAreas } from "./masks.js";
import { mountainDensity, NARROW_RANGES, narrowRanges, symbolOn, symbolSize, WOOD_EDGES, woodEdges } from "../settings/options.js";
import { localize } from "../text.js";

// For every spot, how large a symbol standing there may be: 100 for full size, less for smaller ones, 0 if none fits.
// free marks the pixels a symbol may cover, and size is the height of a full-size symbol.
const ROOM_PARTS = [0.3, 0.4, 0.5, 0.7, 1];
const SMALL_ROOM = 50;   // below this, symbols are only for places away from any larger ones: narrow strips and small patches

function roomFor(kind, free, width, height, size) {
  const room = new Uint8Array(free.length);
  const streak = new Uint16Array(width);   // for each column, the number of rows with enough width, up to this one
  for (const part of ROOM_PARTS) {
    const half = Math.ceil(size * part * kind.half);
    const foot = Math.ceil(size * part * (kind.foot ?? 0));
    const tall = Math.ceil(size * part) + foot;
    streak.fill(tall);   // the picture's own border is no obstacle
    for (let y = 0; y < height + foot; y++) {
      if (y < height) {
        const row = y * width;
        let blocked = 0;
        for (let x = 0; x < Math.min(half, width); x++) blocked += 1 - free[row + x];
        for (let x = 0; x < width; x++) {
          if (x + half < width) blocked += 1 - free[row + x + half];
          if (x - half - 1 >= 0) blocked -= 1 - free[row + x - half - 1];
          streak[x] = blocked ? 0 : Math.min(tall, streak[x] + 1);
        }
      }
      if (y < foot) continue;
      for (let x = 0; x < width; x++) if (streak[x] === tall) room[(y - foot) * width + x] = part * 100;
    }
  }
  const roomy = distanceInside(room.map((part) => (part < SMALL_ROOM ? 1 : 0)), width, height);
  for (let i = 0; i < room.length; i++) if (room[i] && room[i] < SMALL_ROOM && roomy[i] < size * 0.45 * 3) room[i] = 0;
  return room;
}

// Chooses symbol positions inside a mask (from roomFor), in no particular order so no rows appear. Bigger symbols keep more
// distance. Woods first get a line of trees along their edge, so the edge is drawn by the trees themselves.
function placeSymbols(room, dist, width, height, kind, spacing, noise, rand) {
  const cell = Math.max(1, Math.floor((spacing * 0.5) / Math.SQRT2));
  const gridWidth = Math.ceil(width / cell);
  const gridHeight = Math.ceil(height / cell);
  const grid = new Int32Array(gridWidth * gridHeight).fill(-1);
  const points = [];
  const tryAdd = (x, y, radius, scale) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    const span = Math.ceil(radius / cell);
    for (let gy = Math.max(0, cy - span); gy <= Math.min(gridHeight - 1, cy + span); gy++) {
      for (let gx = Math.max(0, cx - span); gx <= Math.min(gridWidth - 1, cx + span); gx++) {
        const index = grid[gy * gridWidth + gx];
        if (index >= 0 && (points[index].x - x) ** 2 + (points[index].y - y) ** 2 < radius * radius) return;
      }
    }
    points.push({ x, y, scale, depth: dist[y * width + x] / 3 });
    grid[cy * gridWidth + cx] = points.length - 1;
  };
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };

  if (kind.edge) {
    const edge = [];
    // The edge of the places where a full-size tree fits
    for (let i = 0; i < room.length; i++) {
      if (room[i] === 100 && (room[i - 1] < 100 || room[i + 1] < 100 || room[i - width] < 100 || room[i + width] < 100)) edge.push(i);
    }
    for (const index of shuffle(edge)) {
      const x = index % width;
      tryAdd(x, (index - x) / width, spacing * (0.65 + rand() * 0.5), 0.75 + rand() * 0.4);
    }
  }

  const step = spacing * 0.4;
  const across = Math.ceil(width / step);
  const spots = new Uint32Array(across * Math.ceil(height / step));
  for (let i = 0; i < spots.length; i++) spots[i] = i;
  for (const spot of shuffle(spots)) {
    const x = Math.floor(((spot % across) + rand()) * step);
    const y = Math.floor((Math.floor(spot / across) + rand()) * step);
    if (x >= width || y >= height || room[y * width + x] < SMALL_ROOM) continue;
    const local = noise((x + y * 0.6) / (spacing * 6), (y - x * 0.6) / (spacing * 6)) * 0.55 + noise(x / (spacing * 2.3), y / (spacing * 2.3)) * 0.45;
    if (local + (rand() - 0.5) * 0.3 < kind.gaps * 1.3 + 0.08) continue;   // uneven edges, so gaps never look cut out
    const scale = 1 - kind.vary + rand() * kind.vary * 2;
    const part = room[y * width + x] / 100;
    tryAdd(x, y, spacing * (kind.edge ? 0.45 + 0.35 * scale : 0.6 + 0.4 * scale) * Math.max(0.7, part), scale * part);
  }

  // Narrow strips and small patches, where no full-size symbol fits: every spot is tried, the roomiest first
  const small = [];
  const fullAway = distanceInside(room.map((part) => (part < 100 ? 1 : 0)), width, height);
  for (let i = 0; i < room.length; i++) if (room[i] && room[i] < 100 && fullAway[i] > spacing * 3) small.push(i);
  shuffle(small).sort((a, b) => room[b] - room[a]);
  for (const index of small) {
    const part = room[index] / 100;
    const x = index % width;
    tryAdd(x, (index - x) / width, spacing * Math.max(kind.groups ? 0.75 : 0.4, part) * (1 + rand() * 0.5), part * (0.9 + rand() * 0.1));
  }
  // A patch that is still empty gets one symbol, where there is most room
  const areas = largeAreas(dist.map((away) => (away > 4 ? 1 : 0)), width, height, 1);
  const filled = new Set(points.map((p) => areas[p.y * width + p.x]));
  const best = new Map();
  for (let i = 0; i < areas.length; i++) {
    if (!areas[i] || !room[i] || filled.has(areas[i])) continue;
    const other = best.get(areas[i]);
    if (other === undefined || room[i] > room[other] || (room[i] === room[other] && dist[i] > dist[other])) best.set(areas[i], i);
  }
  for (const index of best.values()) {
    const x = index % width;
    tryAdd(x, (index - x) / width, spacing * 0.35, (room[index] / 100) * 0.95);
  }
  return points;
}

// Builds mountain ranges out of peaks as large as possible. Sizes are tried from the largest down, along the middle of
// the range first. A peak must stay within its terrain ("blocked" tells whether it would not) and must mostly stand on
// ground that is still bare, so small ones only fill real gaps and do not crowd around the large ones. Medium ones may
// also stand behind a large one, partly hidden, as long as their top shows. Where a peak of
// normal width does not fit, a steeper one may. "tallest" is the height of the largest peaks, in mask pixels. A lower
// density keeps more ground around each peak bare, a higher one lets them hide each other more.
const PEAK_SIZES = [1, 0.9, 0.8, 0.7, 0.6, 0.52, 0.45, 0.38, 0.32, 0.26, 0.21, 0.17, 0.13];

// Only for ranges too narrow for any of those, such as the ring around Tyrant's Grasp near Absalom
const NARROW_SIZES = [0.11, 0.09, 0.075, 0.062, 0.052, 0.043, 0.036];

// The numbers of the first "count" values, from the highest value to the lowest. Sorting plain numbers is many times
// faster than sorting with a comparison, so each value and its number are packed into one number.
function highestFirst(values, count) {
  let highest = 0;
  for (let i = 0; i < count; i++) highest = Math.max(highest, values[i]);
  const steps = 2 ** Math.max(0, 52 - Math.ceil(Math.log2(count + 1))) - 1;
  const packed = new Float64Array(count);
  for (let i = 0; i < count; i++) packed[i] = Math.floor((1 - values[i] / (highest || 1)) * (steps - 1)) * (count + 1) + i;
  packed.sort();
  const result = new Uint32Array(count);
  for (let i = 0; i < count; i++) result[i] = packed[i] % (count + 1);
  // Values that are nearly the same can be packed into the same step, so put those right
  for (let i = 1; i < count; i++) {
    const own = result[i];
    let k = i;
    for (; k && values[result[k - 1]] < values[own]; k--) result[k] = result[k - 1];
    result[k] = own;
  }
  return result;
}

async function placeRange(mask, dist, width, height, tallest, rand, blocked, fits, density = 1, loose = null, fitsLoosely = null) {
  const points = [];
  let ranges = null;
  let real = null;
  // Thin arms: ground too far from any place with room for a disc of this width. Small peaks fill these closely.
  const core = tallest * 0.1;
  const toCore = distanceInside(dist.map((away) => (away > core * 3 ? 0 : 1)), width, height);
  const thin = (x, y) => toCore[y * width + x] > (core + tallest * 0.03) * 3;
  const covered = new Uint8Array(mask.length);
  // The peaks so far, by squares of the map, so each new one is only compared with those near it
  const wideSquare = Math.max(1, Math.max(...PEAK_SIZES) * 1.05 * (0.95 + 1 / 1.6) * tallest + 1);
  const nearby = () => {
    const across = Math.ceil(width / wideSquare) + 3;
    const squares = [];
    const at = (x, y) => (Math.floor(y / wideSquare) + 2) * across + Math.floor(x / wideSquare) + 1;
    return {
      add: (point, x, y) => { (squares[at(x, y)] ??= []).push(point); },
      some: (x, y, test) => {
        const middle = at(x, y);
        for (let row = middle - across; row <= middle + across; row += across) {
          for (let k = row - 1; k <= row + 1; k++) {
            const square = squares[k];
            if (square) for (let i = 0; i < square.length; i++) if (test(square[i])) return true;
          }
        }
        return false;
      }
    };
  };
  const bigPeaks = nearby(), realPeaks = nearby();
  let rest = performance.now();
  const half = (size, wide, share) => size * wide * (0.08 + 0.72 * share);   // half the width of a peak, share of the way down
  // How much of a peak's face would stand on bare ground, from a sample of spots
  const bareShare = (x, y, size, wide) => {
    let bare = 0, all = 0;
    for (let row = 1; row <= 9; row++) {
      const reach = half(size, wide, row / 9);
      const v = Math.round(y - size + (size * row) / 9);
      for (let k = -row; k <= row; k += 2) {
        const u = Math.round(x + (reach * k) / row);
        if (u < 0 || v < 0 || u >= width || v >= height) continue;   // outside the picture
        all++;
        if (!covered[v * width + u]) bare++;
      }
    }
    return all ? bare / all : 0;
  };
  // For the narrow ranges setting: loose rows of fewer, larger peaks, in thin arms and wherever no peak is near
  const placeLooseRows = async () => {
    const placed = nearby();
    for (const p of points) placed.add(p, p.x, p.y);
    // How much of a peak's face stands on mountain ground
    const onTerrain = (x, y, size, wide) => {
      let on = 0, all = 0;
      for (let row = 1; row <= 9; row++) {
        const reach = half(size, wide, row / 9);
        const v = Math.round(y - size + (size * row) / 9);
        for (let k = -row; k <= row; k += 2) {
          const u = Math.round(x + (reach * k) / row);
          if (u < 0 || v < 0 || u >= width || v >= height) continue;
          all++;
          if (mask[v * width + u]) on++;
        }
      }
      return all ? on / all : 0;
    };
    // Whether nothing, such as a river or border, lies between a spot and a peak. Across one, a strip gets peaks of its own.
    const together = (x, y, p) => {
      const steps = Math.ceil(Math.hypot(p.x - x, p.y - y));
      for (let k = 1; k < steps; k++) if (!mask[Math.round(y + ((p.y - y) * k) / steps) * width + Math.round(x + ((p.x - x) * k) / steps)]) return false;
      return true;
    };
    for (const scale of loose.sizes) {
      const size = tallest * scale;
      const step = Math.max(1, size * 0.14);
      const spots = [];
      for (let gy = 0; gy < height + step; gy += step) {
        if (performance.now() - rest > 40) {
          await pause();
          rest = performance.now();
        }
        for (let gx = 0; gx < width; gx += step) {
          const x = Math.floor(gx + rand() * step), y = Math.floor(gy + rand() * step);
          if (x >= width || y >= height || !mask[y * width + x]) continue;
          if (!thin(x, y) && placed.some(x, y, (p) => (p.x - x) ** 2 + (p.y - y) ** 2 < ((0.15 + p.scale) * tallest) ** 2 && together(x, y, p))) continue;
          spots.push([x, y, Math.min(dist[Math.max(0, Math.round(y - size * 0.25)) * width + x] / 3, size) + rand() * size * 0.3]);
        }
      }
      spots.sort((a, b) => b[2] - a[2]);
      for (const [x, y] of spots) {
        if (performance.now() - rest > 40) {
          await pause();
          rest = performance.now();
        }
        const own = scale * (0.9 + rand() * 0.2), tall = own * tallest, seed = rand();
        if (placed.some(x, y, (p) => {
          const reach = ((p.scale * p.wide + own) / 2) * tallest * (loose.gap / density);
          return ((p.x - x) / (1.6 * reach)) ** 2 + ((p.y - y) / (0.95 * reach)) ** 2 < 1;
        })) continue;
        const wide = [1, 0.84, 0.7].find((part) => onTerrain(x, y, tall, part) >= loose.share && bareShare(x, y, tall, part) >= 0.7 && fitsLoosely(x, y, tall, part, seed));
        if (!wide) continue;
        const point = { x, y, scale: own, wide, seed, loose: true, depth: dist[y * width + x] / 3 };
        points.push(point);
        placed.add(point, x, y);
        for (let v = Math.max(0, Math.floor(y - tall)); v <= Math.min(height - 1, y); v++) {
          const reach = half(tall, wide, (v - y + tall) / tall);
          covered.fill(1, v * width + Math.max(0, Math.round(x - reach)), v * width + Math.min(width, Math.round(x + reach) + 1));
        }
      }
    }
  };
  for (const scale of loose ? PEAK_SIZES : [...PEAK_SIZES, ...NARROW_SIZES]) {
    const narrow = scale <= NARROW_SIZES[0];
    if (narrow && !ranges) {
      ranges = largeAreas(mask, width, height, (tallest * 0.08) ** 2);
      real = new Set(points.filter((p) => p.scale > 0.23).map((p) => ranges[p.y * width + p.x]));   // these have real peaks
    }
    const size = tallest * scale;
    const step = Math.max(narrow ? 1 : 2, size * (narrow ? 0.14 : 0.2));
    const medium = scale > 0.3 && scale < 0.75;
    // Every possible spot: its place in the mask, and its turn. There can be millions, so these are plain lists of numbers.
    let count = 0;
    let spots = new Uint32Array(65536), orders = new Float64Array(65536);
    for (let gy = 0; gy < height + step; gy += step) {
      if (performance.now() - rest > 40) {
        await pause();
        rest = performance.now();
      }
      for (let gx = 0; gx < width; gx += step) {
        const x = Math.floor(gx + rand() * step);
        const y = Math.floor(gy + rand() * step);
        if (x >= width || y >= height || !mask[y * width + x] || (narrow && !ranges[y * width + x])) continue;
        const middle = Math.max(0, Math.round(y - size * 0.4));
        if (count === spots.length) {
          const [moreSpots, moreOrders] = [new Uint32Array(count * 2), new Float64Array(count * 2)];
          moreSpots.set(spots);
          moreOrders.set(orders);
          [spots, orders] = [moreSpots, moreOrders];
        }
        spots[count] = y * width + x;
        orders[count++] = Math.min(dist[middle * width + x] / 3, size) + rand() * size * 0.6;
      }
    }
    for (const at of highestFirst(orders, count)) {
      const x = spots[at] % width, y = (spots[at] - x) / width;
      if (performance.now() - rest > 40) {
        await pause();
        rest = performance.now();
      }
      const own = scale * (0.95 + rand() * 0.1);
      const tall = own * tallest;
      const larger = Math.max(0.4, own * 1.6);
      const beside = (p) => p.scale > larger && (p.x - x) ** 2 + (p.y - p.scale * tallest * 0.3 - y) ** 2 < ((p.scale * 0.95 + own) * tallest) ** 2;
      const arm = scale < 0.3 && thin(x, Math.max(0, Math.round(y - tall * 0.3)));
      if (arm && loose) continue;   // thin arms get their loose rows below
      if (scale < 0.3 && !arm && bigPeaks.some(x, y, beside)) continue;   // no small peaks around much larger ones
      // In a range that has real peaks, the smallest are only for its empty ends
      const range = narrow ? ranges[y * width + x] : 0;
      if (narrow && !arm && real.has(range) && realPeaks.some(x, y, (p) => (p.x - x) ** 2 + (p.y - y) ** 2 < ((0.06 + p.scale) * tallest) ** 2 && ranges[p.y * width + p.x] === range)) continue;
      const inFront = medium && bigPeaks.some(x, y, (p) => beside(p) && y > p.y - p.scale * tallest * 0.15);
      const share = arm ? 0.5 : narrow ? 0.6 : !medium ? (scale > 0.6 ? 0.55 : 0.8) : inFront ? 0.65 : 0.38;   // of its face on bare ground
      const needed = Math.max(0.2, 1 - (1 - share) * density);
      const top = Math.round(y - tall * 0.75);
      if (medium && (top < 0 || covered[top * width + x])) continue;
      const seed = arm ? rand() : 0;   // in thin arms the drawing itself is tested, so it must be the same one later
      const wide = (narrow || arm ? [1, 0.84, 0.7, 0.58] : [1, 0.84, 0.7]).find((part) => bareShare(x, y, tall, part) >= needed && (arm ? fits(x, y, tall, part, seed) : !blocked(x, y, tall, part)));
      if (!wide) continue;
      const point = { x, y, scale: own, wide, seed: arm ? seed : undefined, depth: dist[y * width + x] / 3 };
      points.push(point);
      if (own > 0.4) bigPeaks.add(point, x, y - own * tallest * 0.3);
      if (own > 0.12) realPeaks.add(point, x, y);
      const kept = tall * Math.max(1, 1 / density);
      for (let v = Math.max(0, Math.floor(y - kept)); v <= Math.min(height - 1, Math.floor(y + kept - tall)); v++) {
        const reach = half(kept, wide, Math.min(1, (v - y + kept) / kept));
        covered.fill(1, v * width + Math.max(0, Math.round(x - reach)), v * width + Math.min(width, Math.round(x + reach) + 1));
      }
    }
  }
  if (loose) await placeLooseRows();
  return points;
}

// Looks for your own symbols (symbols/forest.svg, mountains.svg, hills.svg in the module folder)
async function loadCustomSymbols() {
  const found = {};
  // Look which files there are first, as asking for a missing one leaves an error in the console
  let files = [];
  try {
    const FilePickerClass = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const folder = `modules/${MODULE_ID}/symbols`;
    const parent = await FilePickerClass.browse("data", `modules/${MODULE_ID}`);
    if ((parent.dirs ?? []).some((dir) => decodeURIComponent(dir) === folder)) files = (await FilePickerClass.browse("data", folder)).files ?? [];
  } catch (error) { /* no custom symbols */ }
  for (const name of ["forest", "mountains", "hills"]) {
    if (!files.some((file) => file.endsWith(`/${name}.svg`))) continue;
    try {
      const url = new URL(foundry.utils.getRoute(`modules/${MODULE_ID}/symbols/${name}.svg`), window.location.origin).href;
      const response = await fetch(url);
      if (!response.ok) continue;
      const image = new Image();
      image.src = URL.createObjectURL(await response.blob());
      await image.decode();
      if (image.naturalWidth > 0 && image.naturalHeight > 0) found[name] = image;
    } catch (error) { /* no custom symbol of this kind */ }
  }
  return found;
}

// Finds a place for every symbol, which takes long, and returns a function that paints them, or only those in one part of the map
export async function planTerrainSymbols(frame, terrain, onProgress, unwanted) {
  const { classes, clear, width, height } = terrain;
  const custom = await loadCustomSymbols();
  const symbols = [];
  const lineWidth = Math.max(1, ART.thin * (frame.hexPx / 200));
  const draw = (ctx, { kind, x, y, size, seed, look }) => {
    const own = custom[kind.terrain];
    if (own) {
      const ratio = own.naturalWidth / own.naturalHeight;
      ctx.drawImage(own, x - (size * ratio) / 2, y - size, size * ratio, size);
      return;
    }
    ctx.lineWidth = lineWidth * Math.max(0.6, Math.min(1, size / (0.075 * frame.hexPx)));   // finer lines for tiny ones
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = ART.lines[kind.terrain] ?? ART.ink;
    kind.draw(ctx, x, y, size, seededRandom(Math.floor(seed * 1e9)), look);
  };
  // No symbol may reach into anything but its own terrain. "taken" counts, along each row, the pixels a symbol of the
  // current kind must not cover: other terrain, water, roads, buildings and borders, and one pixel around them.
  const taken = new Uint16Array((width + 1) * height);
  // How far trees may stand over the edge of a wood: the middle of a tree this far outside, in tree heights. Null: not at all.
  const woods = WOOD_EDGES[woodEdges()];
  const openGround = (terrains) => {
    const ground = new Set([0, ...SCATTER_KINDS.filter((k) => terrains.includes(k.terrain)).map((k) => k.code)]);
    return distanceInside(classes.map((code, i) => (!clear[i] && ground.has(code) ? 1 : 0)), width, height).map((away) => (away > 4 ? 1 : 0));
  };
  const countRows = (open) => {
    const counts = new Uint16Array((width + 1) * height);
    for (let row = 0, i = 0, k = 0; row < height; row++) {
      counts[k++] = 0;
      for (let col = 0; col < width; col++, i++, k++) counts[k] = counts[k - 1] + 1 - open[i];
    }
    return counts;
  };
  const byWoods = woods !== null && symbolOn("forest") ? openGround(["forest", "hills"]) : null;
  const neverTrees = byWoods && countRows(byWoods);
  const roomForTrees = (kind, free, size) => {
    const room = roomFor(kind, byWoods, width, height, size);
    const away = distanceInside(free.map((v) => 1 - v), width, height);
    const up = Math.round(size * 0.5);
    for (let i = 0; i < room.length; i++) if (away[i >= up * width ? i - up * width : i] / 3 > woods * size) room[i] = 0;
    return room;
  };
  // The loose rows of narrow mountain ranges may also stand on plain land and hills, but never on anything else
  const rows = NARROW_RANGES[narrowRanges()];
  const never = rows && symbolOn("mountains") ? new Uint16Array((width + 1) * height) : null;
  if (never) {
    const ground = new Set([0, ...SCATTER_KINDS.filter((k) => ["mountains", "hills"].includes(k.terrain)).map((k) => k.code)]);
    const away = distanceInside(classes.map((code, i) => (!clear[i] && ground.has(code) ? 1 : 0)), width, height);
    for (let row = 0, i = 0, k = 0; row < height; row++) {
      never[k++] = 0;
      for (let col = 0; col < width; col++, i++, k++) never[k] = never[k - 1] + (away[i] > 4 ? 0 : 1);
    }
  }
  const isFree = (row, from, to, counts = taken) => {
    if (row < 0 || row >= height) return true;
    const start = row * (width + 1);
    return counts[start + Math.min(width, Math.max(0, to + 1))] === counts[start + Math.max(0, Math.min(width, from))];
  };
  // A quick test with the rough outline of a mountain
  const outlineBlocked = (kind, x, y, size, wide) => {
    for (let row = Math.floor(y - size); row <= Math.ceil(y + size * kind.foot); row++) {
      const half = size * wide * Math.min(kind.half, kind.top + (kind.half * (row - (y - size))) / size);
      if (!isFree(row, Math.floor(x - half), Math.ceil(x + half))) return true;
    }
    return false;
  };
  // The strict test: draws the symbol on a scrap of paper at the size of the masks and looks at every pixel it touches
  const scrap = document.createElement("canvas");
  const scrapCtx = scrap.getContext("2d", { willReadFrequently: true });
  const staysInside = (symbol, counts = taken) => {
    const { kind, size } = symbol;
    const [x, y, tall] = [symbol.x / 2, symbol.y / 2, size / 2];
    const own = custom[kind.terrain];
    const side = Math.ceil(tall * (own ? own.naturalWidth / own.naturalHeight / 2 : Math.max(0.8, kind.half * 1.4)) + lineWidth + 2);
    const above = Math.ceil(tall * 1.4 + lineWidth + 2);
    const below = Math.ceil(tall * ((kind.foot ?? 0) + 0.4) + lineWidth + 2);
    let clear = true;
    for (let row = y - above; clear && row < y + below; row++) clear = isFree(row, x - side, x + side, counts);
    if (clear) return true;   // nothing else anywhere near
    const [wide, high] = [side * 2, above + below];
    if (scrap.width < wide || scrap.height < high) {
      scrap.width = Math.max(scrap.width, wide);
      scrap.height = Math.max(scrap.height, high);
    }
    scrapCtx.setTransform(1, 0, 0, 1, 0, 0);
    scrapCtx.clearRect(0, 0, wide, high);
    scrapCtx.setTransform(0.5, 0, 0, 0.5, side - x, above - y);
    draw(scrapCtx, symbol);
    const pixels = scrapCtx.getImageData(0, 0, wide, high).data;
    for (let row = 0, i = 3; row < high; row++) {
      for (let col = 0; col < wide; col++, i += 4) {
        const at = x - side + col;
        if (pixels[i] && !isFree(y - above + row, at, at, counts)) return false;
      }
    }
    return true;
  };
  // The same for a mountain not placed yet, in mask pixels. The middle of its body is looked at first, which is quick.
  const exactFit = (kind, counts = taken) => (x, y, size, wide, seed) => {
    for (const share of [0.15, 0.5, 0.9]) {
      const half = size * wide * 0.6 * share;
      if (!isFree(Math.round(y - size * (1 - share)), Math.round(x - half), Math.round(x + half), counts)) return false;
    }
    return staysInside({ kind, x: x * 2, y: y * 2, size: size * 2, seed, look: { wide } }, counts);
  };
  for (const [index, kind] of SCATTER_KINDS.entries()) {
    onProgress?.(localize("GHM.Progress.PlacingSymbols"), (0.7 * index) / SCATTER_KINDS.length);
    await breathe();
    if (unwanted?.()) throw new Error(NOT_NEEDED);
    if (!symbolOn(kind.terrain)) continue;
    const free = new Uint8Array(classes.length);
    let found = 0;
    for (let i = 0; i < classes.length; i++) {
      if (classes[i] === kind.code && !clear[i]) {
        free[i] = 1;
        found++;
      }
    }
    if (!found) continue;
    const dist = distanceInside(free, width, height);
    for (let row = 0, i = 0, k = 0; row < height; row++) {
      taken[k++] = 0;
      for (let col = 0; col < width; col++, i++, k++) {
        free[i] = dist[i] > 4 ? 1 : 0;   // one pixel away from everything else
        taken[k] = taken[k - 1] + 1 - free[i];
      }
    }
    const unit = (frame.hexPx * symbolSize(kind.terrain)) / 2;   // one hex in mask pixels
    const spacing = kind.spacing() * unit;
    const seed = Math.floor(frame.centreLon * 1000) * 31 + Math.floor(frame.centreLat * 1000) + kind.code;
    const rand = seededRandom(seed);
    const noise = makeNoise(seed);
    const points = kind.terrain === "mountains"
      ? await placeRange(free, dist, width, height, kind.height * unit, rand, (...place) => outlineBlocked(kind, ...place), exactFit(kind), mountainDensity(), rows, exactFit(kind, never))
      : placeSymbols(kind.terrain === "forest" && byWoods ? roomForTrees(kind, free, kind.height * unit) : roomFor(kind, free, width, height, kind.height * unit), dist, width, height, kind, spacing, noise, rand);
    if (kind.groups) {
      for (const point of [...points]) {
        for (const near of hillGroup(point, unit, rand)) {
          const x = Math.round(near.x), y = Math.round(near.y);
          if (x >= 0 && y >= 0 && x < width && y < height && free[y * width + x]) points.push({ x, y, scale: near.scale, depth: dist[y * width + x] / 3 });
        }
      }
    }
    let rest = performance.now();
    for (const point of points) {
      if (performance.now() - rest > 40) {
        await pause();
        rest = performance.now();
      }
      // At the edge of its terrain a symbol is drawn smaller, or left out
      const full = kind.height * unit * point.scale * 2;
      const [x, y, seed] = [point.x * 2, point.y * 2, point.seed ?? rand()];
      const look = kind.terrain === "forest"
        ? { ...treeLook(noise, point.x, point.y, spacing * 14, frame.centreLat, rand), inside: point.depth > spacing * 1.2 } : {};
      for (const part of [1, 0.9, 0.8, 0.7, 0.6]) {
        if (kind.terrain === "mountains") {
          if (point.scale * part < (point.scale < 0.12 ? 0.03 : 0.09)) break;
          look.wide = point.wide;
          look.snow = snowCover(point.scale * part, frame.toLonLat(x, y)[1]);
        }
        const symbol = { kind, x, y, size: full * part, seed, look };
        if (!staysInside(symbol, point.loose ? never : kind.terrain === "forest" && byWoods ? neverTrees : taken)) continue;
        symbols.push(symbol);
        break;
      }
    }
  }

  symbols.sort((a, b) => a.y - b.y);   // northern symbols first, so southern ones overlap them
  const paint = (ctx) => {
    ctx.save();
    for (const symbol of symbols) draw(ctx, symbol);
    ctx.restore();
  };
  // The same with pauses, for the preview: only what is in one part of the map, and no further once it is not needed
  paint.slowly = async (ctx, { x, y, width: wide, height: high }, unwanted) => {
    let rest = performance.now();
    ctx.save();
    for (const symbol of symbols) {
      if (performance.now() - rest > 40) {
        await pause();
        if (unwanted()) break;
        rest = performance.now();
      }
      const reach = symbol.size * 3;
      if (symbol.x < x - reach || symbol.x > x + wide + reach || symbol.y < y - reach || symbol.y > y + high + reach) continue;
      draw(ctx, symbol);
    }
    ctx.restore();
  };
  return paint;
}
