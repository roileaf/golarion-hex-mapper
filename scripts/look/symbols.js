// Draws the terrain symbols: trees, mountains, hills, marshes, dunes and ice.

import { MODULE_ID } from "../constants.js";
import { makeNoise, seededRandom } from "./noise.js";
import { ART, mixColours, withAlpha } from "./palette.js";
import { mountainDensity, symbolOn, symbolSize } from "../settings/options.js";

/* Hand-drawn terrain symbols. Each one is drawn a little differently every time. x and y are the middle
   of the foot of the symbol. */

// A leafy tree with an uneven crown, or a conifer. Trees deep in a wood get lighter outlines.
function drawTree(ctx, x, y, height, rand, { conifer = false, inside = false, tone = rand() } = {}) {
  const [light, dark] = ART.trees;
  const fill = mixColours(light, dark, tone * 0.6);
  const shade = mixColours(dark, ART.ink, 0.12);
  const line = ctx.lineWidth;
  ctx.save();
  ctx.lineWidth = line * (inside ? 0.65 : 0.85);
  if (conifer) {
    const half = height * (0.24 + rand() * 0.08);
    const lean = (rand() - 0.5) * height * 0.08;
    const steps = 3;
    const side = (sign) => {
      const points = [];
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        points.push([x + lean * (1 - t) + sign * half * t * (0.9 + rand() * 0.25), y - height * (1.05 - 0.92 * t)]);
        if (k < steps) points.push([x + lean * (1 - t) + sign * half * t * 0.55, y - height * (1.08 - 0.92 * t)]);
      }
      return points;
    };
    const left = side(-1), right = side(1);
    const top = [x + lean, y - height * 1.05];
    ctx.beginPath();
    ctx.moveTo(...top);
    for (const p of right) ctx.lineTo(...p);
    for (const p of [...left].reverse()) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...top);
    for (const p of right) ctx.lineTo(...p);
    ctx.lineTo(x + half * 0.1, y - height * 0.13);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.globalAlpha = 0.6;
    ctx.fill();
  } else {
    const radius = height * (0.34 + rand() * 0.1);
    const cy = y - height * 0.58;
    const lobes = 5 + Math.floor(rand() * 3);
    const turn = rand() * Math.PI;
    const points = [];
    for (let k = 0; k < lobes; k++) {
      const angle = turn + (k / lobes) * Math.PI * 2;
      const reach = radius * (0.82 + rand() * 0.3);
      points.push([x + Math.cos(angle) * reach * 1.08, cy + Math.sin(angle) * reach * 0.92, angle]);
    }
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let k = 0; k < lobes; k++) {
        const a = points[k], b = points[(k + 1) % lobes];
        const middle = a[2] + Math.PI / lobes;
        const bulge = radius * 1.42;
        ctx.quadraticCurveTo(x + Math.cos(middle) * bulge * 1.05, cy + Math.sin(middle) * bulge * 0.92, b[0], b[1]);
      }
      ctx.closePath();
    };
    if (!inside) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * height * 0.05, y - height * 0.3);
      ctx.stroke();
    }
    crown();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shade;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(x + radius * 0.75, cy + radius * 0.6, radius * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (inside) ctx.globalAlpha = 0.75;
    crown();
    ctx.stroke();
    if (rand() < 0.5) {   // a stroke of leaves inside the crown
      const start = Math.PI * (0.9 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(x - radius * 0.1, cy + radius * 0.15, radius * 0.5, start, start + Math.PI * 0.45);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// How far down from its top a mountain is white, as a share of its height. Tall mountains and cold lands have the most
// snow; small mountains in warm lands have none. size is 1 for the tallest ones.
export function snowCover(size, latitude, wanted = game.settings.get(MODULE_ID, "snowPeaks")) {
  if (!wanted) return 0;
  const cold = Math.min(1, Math.max(0, (Math.abs(latitude) - 30) / 35));
  const warm = Math.min(1, Math.max(0, (30 - Math.abs(latitude)) / 30));
  if (size < 0.4 - 0.4 * cold + 0.4 * warm) return 0;
  return 0.12 + 0.28 * Math.min(1, size) + 0.15 * cold;
}

// Snow over the top of the mountain shape drawn just before. Its lower edge is one flowing line, with many
// slim, rounded tongues running down.
function drawSnow(ctx, x, y, height, snow, rand) {
  const low = y - height * (1 - snow);
  const half = height * (0.2 + snow);
  const points = [];
  const tongues = 6 + Math.floor(rand() * 3);
  for (let k = 0; k <= tongues * 2; k++) {
    const deep = k % 2 ? 0.15 + rand() * 0.75 : -(0.1 + rand() * 0.25);
    points.push([x - half + (half * 2 * (k + (rand() - 0.5) * 0.7)) / (tongues * 2), low + deep * snow * height]);
  }
  const edge = () => {
    ctx.lineTo(...points[0]);
    for (let k = 1; k < points.length - 1; k++) {
      const [ax, ay] = points[k], [bx, by] = points[k + 1];
      ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
    }
    ctx.lineTo(...points.at(-1));
  };
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(x - half, y - height * 1.1);
  edge();
  ctx.lineTo(x + half, y - height * 1.1);
  ctx.closePath();
  ctx.fillStyle = ART.snow;
  ctx.fill();
  ctx.lineWidth *= 0.45;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  edge();
  ctx.stroke();
  ctx.restore();
}

// Rounds off a mountain: replaces the uppermost part of both slopes (lists of points from the top down) by a curve.
// Returns the new highest point.
function roundTop(top, leftSlope, rightSlope, depth) {
  const level = top[1] + depth;
  const cut = (points) => {
    const k = Math.max(0, points.findIndex((point) => point[1] > level));
    const a = k ? points[k - 1] : top;
    const b = points[k];
    points.splice(0, k, [a[0] + ((b[0] - a[0]) * (level - a[1])) / (b[1] - a[1]), level]);
  };
  cut(leftSlope);
  cut(rightSlope);
  const [from, to] = [leftSlope[0], rightSlope[0]];
  const curve = [];
  for (let k = 1; k < 12; k++) {
    const t = k / 12;
    curve.push([0, 1].map((axis) => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * top[axis] + t * t * to[axis]));
  }
  leftSlope.unshift(...curve.slice(0, 5).reverse());
  rightSlope.unshift(...curve.slice(6));
  return curve[5];
}

// A mountain with a jagged ridge, a shaded side and slope strokes. The foot is left open so ranges run together.
function drawPeak(ctx, x, y, height, rand, { snow = 0, wide = 1, round = game.settings.get(MODULE_ID, "roundPeaks"), hatch = game.settings.get(MODULE_ID, "hatchPeaks") } = {}) {
  const left = height * wide * (0.6 + rand() * 0.35);
  const right = height * wide * (0.6 + rand() * 0.35);
  const top = [x + (rand() - 0.5) * height * 0.3, y - height];
  const slope = (footX, footY, steps) => {
    const points = [];
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const wobble = k < steps ? 1 : 0;
      const sag = Math.sin(t * Math.PI) * height * 0.07;   // slopes are a little hollow
      points.push([top[0] + (footX - top[0]) * t + wobble * (rand() - 0.5) * height * 0.1 / Math.sqrt(large), top[1] + (footY - top[1]) * t + sag + wobble * (rand() - 0.5) * height * 0.08 / Math.sqrt(large)]);
    }
    return points;
  };
  const large = Math.min(3, Math.max(1, height / (ctx.lineWidth * 40)));   // big mountains get more detail
  const steps = Math.round((ART.rugged ? 5 : 3) * (0.6 + 0.4 * large));
  const leftSlope = slope(x - left, y, steps);
  const rightSlope = slope(x + right, y - height * 0.03, steps);
  const apex = round ? roundTop(top, leftSlope, rightSlope, height * 0.26) : top;
  // The line between the bright and the shaded side goes left and right by turns
  const foot = [x + (rand() - 0.35) * height * 0.3, y + height * 0.02];
  const turns = Math.round(8 * (0.7 + 0.3 * large));
  const ridge = [];
  let side = rand() < 0.5 ? -1 : 1;
  for (let k = 1; k <= turns; k++) {
    const last = k === turns;
    const t = last ? 1 : (k + (rand() - 0.5) * 0.6) / turns;
    const swing = last ? 0 : side * height * 0.055 * (0.35 + rand() * 0.65) * Math.min(1, t * 2);
    ridge.push([apex[0] + (foot[0] - apex[0]) * t + swing, apex[1] + (foot[1] - apex[1]) * t]);
    if (rand() < 0.85) side = -side;
  }
  const trace = (points) => { for (const p of points) ctx.lineTo(...p); };
  const line = ctx.lineWidth;

  ctx.beginPath();
  ctx.moveTo(...apex);
  trace(rightSlope);
  ctx.quadraticCurveTo(x, y + height * 0.12, x - left, y);
  trace([...leftSlope].reverse());
  ctx.closePath();
  ctx.fillStyle = ART.peak;
  ctx.fill();
  if (snow > 0) drawSnow(ctx, x, y, height, snow, rand);

  ctx.beginPath();   // the side away from the light
  ctx.moveTo(...apex);
  trace(rightSlope);
  ctx.lineTo(...ridge.at(-1));
  trace([...ridge].reverse());
  ctx.closePath();
  ctx.fillStyle = withAlpha(ART.ink, hatch ? 0.05 : 0.16);
  ctx.fill();
  if (hatch) {   // fine slanted lines instead of an even shade
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    const gap = Math.max(line * 2.6, height * 0.034);
    for (let t = -height; t < height * 1.6; t += gap) {
      const from = y - height + t + (rand() - 0.5) * gap * 0.3;
      ctx.moveTo(x - height * 0.4, from - height * 0.1);
      ctx.lineTo(x + height, from + height);
    }
    ctx.lineWidth = line * 0.6;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.lineWidth = line * 0.6;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  const strokes = hatch ? 0 : Math.round((3 + rand() * 2) * large);
  for (let k = 0; k < strokes; k++) {   // strokes running down the shaded side
    const t = 0.18 + (k / strokes) * 0.62 + rand() * 0.06;
    const from = [top[0] + (rightSlope.at(-1)[0] - top[0]) * t * 0.92, top[1] + (rightSlope.at(-1)[1] - top[1]) * t + height * 0.07];
    const length = height * (0.14 + rand() * 0.2) * (1.1 - t * 0.6) / Math.sqrt(large);
    ctx.moveTo(...from);
    ctx.lineTo(from[0] - length * 0.25, Math.min(y, from[1] + length));
  }
  for (let k = 0; k < Math.round(large * 1.4); k++) {   // a few creases on the sunny side
    const t = 0.3 + rand() * 0.45;
    const from = [top[0] + (x - left - top[0]) * t * 0.7, top[1] + height * t];
    ctx.moveTo(...from);
    ctx.lineTo(from[0] - (height * 0.07) / large, from[1] + (height * (0.12 + rand() * 0.1)) / Math.sqrt(large));
  }
  ctx.moveTo(...apex);
  trace(ridge.slice(0, Math.ceil(ridge.length * 0.75)));
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = line * 1.15;
  ctx.beginPath();
  ctx.moveTo(...leftSlope.at(-1));
  trace([...leftSlope].reverse().slice(1));
  ctx.lineTo(...apex);
  trace(rightSlope);
  ctx.stroke();
  ctx.lineWidth = line;
}

// A low, lopsided hill
function drawHill(ctx, x, y, height, rand) {
  const left = height * (1.1 + rand() * 0.9);
  const right = height * (1.1 + rand() * 0.9);
  const topX = x + (rand() - 0.5) * height * 0.8;
  const tilt = (rand() - 0.5) * height * 0.4;   // the ground is not level, so the feet are not either
  const line = ctx.lineWidth;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x - left, y - tilt);
    ctx.bezierCurveTo(x - left * 0.55, y - height * 0.35 - tilt * 0.6, topX - left * 0.4, y - height, topX, y - height);
    ctx.bezierCurveTo(topX + right * 0.4, y - height, x + right * 0.6, y - height * 0.3 + tilt * 0.6, x + right, y + tilt);
  };
  outline();
  ctx.fillStyle = ART.hill;
  ctx.fill();
  ctx.lineWidth = line * 0.85;
  outline();
  ctx.stroke();
  ctx.lineWidth = line * 0.55;
  ctx.beginPath();
  const strokes = 1 + Math.floor(rand() * 4);
  for (let k = 0; k < strokes; k++) {
    const t = 0.15 + (k + rand() * 0.6) * 0.17;
    const px = topX + right * t;
    const py = y - height * (0.93 - t * t * 0.9);
    ctx.moveTo(px, py + height * 0.08);
    ctx.quadraticCurveTo(px + height * 0.12, py + height * 0.25, px + height * 0.12, py + height * (0.35 + rand() * 0.2));
  }
  ctx.stroke();
  ctx.lineWidth = line;
}

// Reeds, a water line, or both
function drawMarsh(ctx, x, y, height, rand) {
  const line = ctx.lineWidth;
  ctx.lineWidth = line * 0.7;
  const kind = rand();
  ctx.beginPath();
  if (kind > 0.25) {
    const blades = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < blades; k++) {
      const side = (k + 0.5) / blades - 0.5;
      const length = height * (0.6 + rand() * 0.5) * (1 - Math.abs(side) * 0.6);
      ctx.moveTo(x + side * height * 0.6, y);
      ctx.quadraticCurveTo(x + side * height * 0.7, y - length * 0.6, x + side * height * (1.1 + rand() * 0.6), y - length);
    }
  }
  const dashes = kind < 0.25 ? 2 : 1;
  for (let k = 0; k < dashes; k++) {
    const half = height * (0.4 + rand() * 0.6);
    const cx = x + (rand() - 0.5) * height * 0.8;
    const cy = y + height * (0.08 + k * 0.28);
    ctx.moveTo(cx - half, cy);
    ctx.quadraticCurveTo(cx, cy + height * 0.07, cx + half, cy);
  }
  ctx.globalAlpha = 0.8;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
}

// A dune crest, or a scatter of sand
function drawDune(ctx, x, y, height, rand) {
  const line = ctx.lineWidth;
  ctx.globalAlpha = 0.65;
  if (rand() < 0.55) {
    const half = height * (1 + rand() * 1.3);
    const peak = (rand() - 0.3) * half * 0.6;
    ctx.lineWidth = line * 0.75;
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.bezierCurveTo(x - half * 0.4, y - height * 0.1, x + peak - half * 0.3, y - height * 0.7, x + peak, y - height * 0.7);
    ctx.quadraticCurveTo(x + peak + half * 0.25, y - height * 0.2, x + half, y - height * 0.05);
    ctx.stroke();
  }
  ctx.fillStyle = ART.ink;
  const grains = 3 + Math.floor(rand() * 6);
  for (let k = 0; k < grains; k++) {
    ctx.beginPath();
    ctx.arc(x + (rand() - 0.4) * height * 3, y + rand() * height * 0.9, line * (0.35 + rand() * 0.25), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
}

// A crack in the ice, a snowdrift or a ridge of broken ice
function drawIce(ctx, x, y, height, rand) {
  const line = ctx.lineWidth;
  const kind = rand();
  const shade = mixColours(ART.tints.ice ?? "#ffffff", ctx.strokeStyle, 0.22);
  if (kind < 0.4) {
    ctx.lineWidth = line * 0.6;
    ctx.globalAlpha = 0.6;
    let px = x - height * (0.8 + rand() * 0.8);
    let py = y;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const parts = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < parts; k++) {
      px += height * (0.3 + rand() * 0.5);
      py += (rand() - 0.5) * height * 0.7;
      ctx.lineTo(px, py);
      if (rand() < 0.35) {
        ctx.lineTo(px + height * 0.12, py + height * 0.3);
        ctx.moveTo(px, py);
      }
    }
    ctx.stroke();
  } else if (kind < 0.8) {
    // A drift: a soft crest with a shaded hollow under it
    const half = height * (1 + rand() * 1.1);
    const top = x + (rand() - 0.5) * half * 0.8;
    const rise = height * (0.3 + rand() * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.quadraticCurveTo(top - half * 0.3, y - rise * 1.6, x + half, y);
    ctx.quadraticCurveTo(top, y - rise * 0.3, x - half, y);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.lineWidth = line * 0.5;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.quadraticCurveTo(top - half * 0.3, y - rise * 1.6, x + half, y);
    ctx.stroke();
  } else {
    // Broken ice: a few low blocks, each with a shaded side
    const blocks = 2 + Math.floor(rand() * 3);
    let left = x - height * blocks * 0.4;
    ctx.lineWidth = line * 0.6;
    for (let k = 0; k < blocks; k++) {
      const wide = height * (0.55 + rand() * 0.45);
      const high = height * (0.35 + rand() * 0.6);
      const top = left + wide * (0.3 + rand() * 0.3);
      const foot = y + (rand() - 0.5) * height * 0.15;
      ctx.beginPath();
      ctx.moveTo(left, foot);
      ctx.lineTo(top, foot - high);
      ctx.lineTo(left + wide, foot);
      ctx.fillStyle = ART.tints.ice ?? "#ffffff";
      ctx.globalAlpha = 1;
      ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(top, foot - high);
      ctx.lineTo(top + wide * 0.08, foot);
      ctx.lineTo(left + wide, foot);
      ctx.closePath();
      ctx.fillStyle = shade;
      ctx.globalAlpha = 1;
      ctx.fill();
      left += wide * 0.8;
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
}

// Evenly spread hills look like rows, so most hills get up to three smaller neighbours, higher or lower on the map.
// Gives the places of these neighbours, for a hill at a spot; unit is the width of a hex.
export function hillGroup({ x, y, scale }, unit, rand) {
  const count = [0, 0, 1, 1, 2, 3][Math.floor(rand() * 6)];
  const group = [];
  // One to each side, both higher or both lower, and the third the other way, so a group is never a line
  const side = rand() < 0.5 ? -1 : 1;
  const rise = rand() < 0.5 ? -1 : 1;
  for (let k = 0; k < count; k++) {
    const [dx, dy] = [[side, rise], [-side, rise], [side * 0.3, -rise * 1.3]][k];
    group.push({
      x: x + dx * unit * (0.1 + rand() * 0.12), y: y + dy * unit * (0.05 + rand() * 0.07),
      scale: Math.max(0.45, scale * (0.5 + rand() * 0.4))
    });
  }
  return group;
}

export const SCATTER_KINDS = [
  { terrain: "forest", code: 1, spacing: () => 0.085 / Math.sqrt(Math.max(0.3, ART.density)), height: 0.13, vary: 0.3, gaps: 0.03, half: 0.42, box: true, edge: true, draw: drawTree },
  { terrain: "mountains", code: 2, spacing: () => 0.18, height: 1.65, half: 0.88, top: 0.12, foot: 0.07, draw: drawPeak, tile: { spacing: 0.66, height: 1.05, vary: 0.32 } },
  { terrain: "hills", code: 4, spacing: () => 0.62, height: 0.09, vary: 0.5, gaps: 0.12, half: 2.1, foot: 0.2, groups: true, draw: drawHill },
  { terrain: "swamp", code: 3, spacing: () => 0.17, height: 0.07, vary: 0.4, gaps: 0.18, half: 1.4, box: true, foot: 0.5, draw: drawMarsh },
  { terrain: "desert", code: 5, spacing: () => 0.3, height: 0.07, vary: 0.5, gaps: 0.2, half: 2.2, box: true, foot: 0.9, draw: drawDune },
  { terrain: "ice", code: 6, spacing: () => 0.42, height: 0.1, vary: 0.5, gaps: 0.25, half: 2.2, box: true, foot: 0.8, draw: drawIce }
];

// How a tree looks depends on where it stands: conifers grow in groups, and in cold lands
export function treeLook(noise, x, y, unit, latitude, rand) {
  const cold = Math.min(1, Math.max(0, (Math.abs(latitude) - 38) / 22));
  return { conifer: noise(x / unit + 50, y / unit + 50) + (rand() - 0.5) * 0.25 < 0.22 + cold * 0.6, tone: noise(x / unit * 2.5, y / unit * 2.5) };
}

// Draws one large repeating tile of symbols, for the examples in a scene's legend. It joins up with itself on all sides.
export function makePatternImage(terrain, background = null) {
  const SIZE = 1024;   // device pixels, shown at 512 on screen
  const UNIT = 150;    // stands in for the width of a hex
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
  const kind = SCATTER_KINDS.find((k) => k.terrain === terrain);
  if (!kind || !symbolOn(terrain)) return ctx.getImageData(0, 0, SIZE, SIZE);
  ctx.strokeStyle = ART.lines[terrain] ?? ART.ink;
  ctx.lineWidth = Math.max(1, ART.thin * 0.95);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const rand = seededRandom(kind.code * 7919);
  const noise = makeNoise(kind.code);
  const { spacing = kind.spacing(), height = kind.height, vary = kind.vary } = kind.tile ?? {};
  const unit = UNIT * symbolSize(terrain);
  const base = (spacing * unit * (terrain === "mountains" ? 1 / Math.sqrt(mountainDensity()) : 1)) * (kind.edge ? 0.85 : 1.15);
  const points = [];
  for (let i = 0; i < 9000; i++) {
    const x = rand() * SIZE, y = rand() * SIZE;
    const scale = 1 - vary + rand() * vary * 2;
    const near = base * (0.6 + 0.4 * scale);
    const free = points.every((p) => {
      const dx = Math.abs(p.x - x), dy = Math.abs(p.y - y);
      return Math.min(dx, SIZE - dx) ** 2 + Math.min(dy, SIZE - dy) ** 2 >= near * near;
    });
    if (free) points.push({ x, y, scale, seed: Math.floor(rand() * 1e9) });
  }
  if (kind.groups) {
    for (const point of [...points]) for (const near of hillGroup(point, unit, rand)) points.push({ ...near, seed: Math.floor((0.2 + rand() * 0.8) * 1e9) });
  }
  const copies = [];
  const margin = height * unit * (1 + vary) * Math.max(1.2, kind.half);   // as far as a symbol can reach
  for (const point of points) {
    if (point.seed / 1e9 < (kind.gaps ?? 0)) continue;
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) {
      const x = point.x + dx, y = point.y + dy;
      if (x > -margin && y > -margin && x < SIZE + margin && y < SIZE + margin) copies.push({ ...point, x, y, home: point });
    }
  }
  copies.sort((a, b) => a.y - b.y);
  for (const { x, y, scale, seed, home } of copies) {
    const own = seededRandom(seed);
    const look = terrain === "forest" ? { ...treeLook(noise, home.x, home.y, 260, 40, own), inside: true }
      : terrain === "mountains" ? { snow: snowCover(scale / (1 + vary), 40) } : undefined;
    kind.draw(ctx, x, y, height * unit * scale, own, look);
  }
  return ctx.getImageData(0, 0, SIZE, SIZE);
}
