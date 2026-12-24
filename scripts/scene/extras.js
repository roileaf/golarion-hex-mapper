// Legend, compass rose and scale of a scene.

import { MODULE_ID } from "../constants.js";
import { DEG } from "../geometry.js";
import { ART, hexToRgb, mixColours, paperColour } from "../look/palette.js";
import { makePatternImage, SCATTER_KINDS } from "../look/symbols.js";
import { isCapital, PLACE_KINDS } from "../marks/categories.js";
import { pinColour } from "../marks/colours.js";
import { loadIconPictures } from "../marks/icons.js";
import { WATER_CODE } from "../render/terrain.js";
import { canvasToBlob, uploadFile } from "./files.js";
import { mapOffset } from "./scene.js";
import { markLook, sceneFolder } from "../settings/options.js";
import { localize, localizeCount } from "../text.js";

// Everything the legend may show that is in this frame. "picture" is a small copy of the drawn map.
export function sceneContents(frame, terrain, picture) {
  const present = new Set(terrain?.seen ?? []);
  if (terrain) {
    const counts = new Array(8).fill(0);
    let land = 0;
    const deep = hexToRgb(ART.tints.deep), shallow = hexToRgb(ART.water);
    const { data } = picture.getContext("2d").getImageData(0, 0, picture.width, picture.height);
    let deepCount = 0, sampled = 0;
    for (let y = 0; y < picture.height; y++) {
      for (let x = 0; x < picture.width; x++) {
        const i = Math.min(terrain.height - 1, Math.floor(((y + 0.5) / picture.height) * terrain.height)) * terrain.width
          + Math.min(terrain.width - 1, Math.floor(((x + 0.5) / picture.width) * terrain.width));
        const code = terrain.classes[i];
        sampled++;
        counts[code]++;
        if (!code && !terrain.clear[i]) land++;
        if (code !== WATER_CODE) continue;
        const p = (y * picture.width + x) * 4;
        const far = (to) => Math.hypot(data[p] - to[0], data[p + 1] - to[1], data[p + 2] - to[2]);
        if (far(deep) < far(shallow) && far(deep) < 6) deepCount++;   // not the blended colors along shores
      }
    }
    const enough = sampled * 0.0005;   // a few stray pixels do not count
    if (land > enough) present.add("land");
    for (const { terrain: id, code } of SCATTER_KINDS) if (counts[code] > enough) present.add(id);
    if (deepCount > enough) present.add("deep");
    if (counts[WATER_CODE] - deepCount > enough) present.add("water");
  }
  return { present, north: northVaries(frame) <= 20 };
}

// How far north turns away from "up" anywhere in the frame, in degrees. It is up in the middle.
function northVaries(frame) {
  let most = 0;
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const [lon, lat] = frame.toLonLat((frame.width * i) / 4, (frame.height * j) / 4);
      if (Math.abs(lat) > 89) return 180;
      const [x0, y0] = frame.toPixel(lon, lat - 0.05);
      const [x1, y1] = frame.toPixel(lon, lat + 0.05);
      most = Math.max(most, Math.abs(Math.atan2(x1 - x0, y0 - y1)) / DEG);
    }
  }
  return most;
}

// A classic eight-pointed star with an N on top
function drawCompass(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(size);
  const ctx = canvas.getContext("2d");
  const unit = size / 130;
  ctx.setTransform(unit, 0, 0, unit, size / 2, size * 0.56);
  ctx.lineJoin = "round";
  const shape = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const star = [];
  for (let i = 0; i < 16; i++) {
    const reach = i % 4 === 0 ? 52 : i % 2 === 0 ? 38 : 12.7;
    star.push([Math.sin((i * Math.PI) / 8) * reach, -Math.cos((i * Math.PI) / 8) * reach]);
  }
  ctx.font = '500 20px "Signika", sans-serif';
  ctx.textAlign = "center";
  // A light edge all round keeps it readable on dark ground
  ctx.strokeStyle = paperColour();
  ctx.lineWidth = 7;
  shape(star);
  ctx.stroke();
  ctx.strokeText(localize("GHM.Scene.North"), 0, -55);
  ctx.strokeStyle = ART.ink;
  ctx.lineWidth = 1.2;
  const point = (turn, reach, side, left, right) => {
    for (const [sign, colour] of [[-1, left], [1, right]]) {
      ctx.save();
      ctx.rotate(turn * DEG);
      shape([[0, -reach], [sign * side, -side], [0, 0]]);
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };
  for (const turn of [45, 135, 225, 315]) point(turn, 38, 7, ART.tints.hills, mixColours(ART.tints.hills, ART.ink, 0.25));
  for (const turn of [0, 90, 180, 270]) point(turn, 52, 9, "#ffffff", ART.ink);
  ctx.fillStyle = ART.ink;
  ctx.fillText(localize("GHM.Scene.North"), 0, -55);
  return canvas;
}

// The rows of a scene's legend: only what is in that scene
function legendRows(present, iconPaths, symbols) {
  const { tints, land, water } = ART;
  const rows = [["land", "GHM.Terrain.Land", land], ["forest", "GHM.Terrain.Forest", tints.forest], ["hills", "GHM.Terrain.Hills", tints.hills],
    ["mountains", "GHM.Terrain.Mountains", tints.mountains], ["desert", "GHM.Terrain.Desert", tints.desert], ["swamp", "GHM.Terrain.Swamp", tints.swamp],
    ["ice", "GHM.Terrain.Ice", tints.ice], ["water", "GHM.Terrain.Water", water], ["deep", "GHM.Terrain.Deep", tints.deep], ["building", "GHM.Legend.Building", tints.building]]
    .map(([id, label, colour]) => ({ id, label, colour, type: "swatch", symbols: symbols && SCATTER_KINDS.some((kind) => kind.terrain === id) }));
  rows.push(...[["road", "GHM.Legend.Road"], ["wall", "GHM.Legend.Wall"], ["bridge", "GHM.Legend.Bridge"], ["region", "GHM.Legend.RegionBorder", []],
    ["subregion", "GHM.Legend.SubregionBorder", [0.32, 0.16]], ["nation", "GHM.Legend.NationBorder", []], ["province", "GHM.Legend.ProvinceBorder", [0.3, 0.3]],
    ["district", "GHM.Legend.DistrictBorder", [0.12, 0.24]]]
    .map(([id, label, dash]) => ({ id, label, colour: tints[id], type: "line", dash: dash ?? [] })));
  const kinds = new Map();
  for (const path of iconPaths) {
    const name = path.split("/").at(-1).replace(/\.\w+$/, "");
    const id = isCapital(name) ? "city-major-capital" : name.startsWith("city-") ? "city-major" : name;
    if (!kinds.has(id)) kinds.set(id, path);
  }
  return [...rows.filter((row) => present.has(row.id)),
    ...PLACE_KINDS.filter(([id]) => kinds.has(id)).map(([id, label]) => ({ id, label, type: "icon", path: kinds.get(id) }))]
    .map((row) => ({ ...row, label: localize(row.label) }));
}

// The largest round number of miles that fits in this many pixels
function roundMiles(frame, pixels) {
  const most = pixels / frame.pxPerMile;
  const power = 10 ** Math.floor(Math.log10(most));
  return Number((power * [5, 2, 1].find((n) => n * power <= most * 1.000001)).toPrecision(1));
}

// What one hex stands for, such as "1 hex = 12 miles"
function hexScale({ hexMiles }) {
  return localize("GHM.Scene.HexScale", { distance: localizeCount("GHM.Miles", +hexMiles.toFixed(2)) });
}

// Draws the legend as a boxed panel, with the scale under it. Without rows it is a box with only the scale.
// "bar" draws the scale as a bar, for a legend that is part of the picture: Foundry's hexes are missing when that is printed.
function drawLegend(frame, rows, { scale, bar, family, pictures, patterns }) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = (size, bold) => `${bold ? 600 : 400} ${size}px "${family}", sans-serif`;
  const scaleText = hexScale(frame);
  let layout;
  // As large as is easy to read, but smaller when it would cover too much of the map
  for (let unit = Math.max(12, Math.min(64, Math.min(frame.width, frame.height) * 0.028)); ; unit *= 0.92) {
    const most = Math.max(6, Math.min(8, Math.floor((frame.height * 0.5) / (unit * 1.35)) - 4));
    const columns = Math.ceil(rows.length / most);
    const perColumn = Math.max(1, Math.ceil(rows.length / Math.max(1, columns)));   // columns of even length
    ctx.font = font(unit * 0.8);
    const text = Math.max(0, ...rows.map((row) => ctx.measureText(row.label).width));
    const column = unit * 2.1 + text;
    const inner = Math.max(unit * 8, scale && !bar ? ctx.measureText(scaleText).width : 0, columns * column + Math.max(0, columns - 1) * unit * 0.8);
    const title = rows.length ? unit * 1.5 : 0;
    const height = unit * 1.2 + title + (columns ? perColumn : 0) * unit * 1.35 + (scale ? unit * (bar ? 1.9 : 1.5) : 0);
    layout = { unit, perColumn, column, title, inner, width: inner + unit * 1.4, height };
    if ((layout.width <= frame.width * 0.38 && height <= frame.height * 0.5) || unit <= 9) break;
  }
  const { unit, perColumn, column, title, inner, width, height } = layout;
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const line = Math.max(1, unit * 0.08);
  ctx.beginPath();
  ctx.roundRect(line, line, canvas.width - 2 * line, canvas.height - 2 * line, unit * 0.25);
  ctx.fillStyle = paperColour();
  ctx.fill();
  ctx.lineWidth = line * 1.5;
  ctx.strokeStyle = ART.ink;
  ctx.stroke();
  const left = unit * 0.7;
  ctx.textBaseline = "middle";
  if (title) {
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit, true);
    ctx.textAlign = "center";
    ctx.fillText(localize("GHM.Common.Legend"), canvas.width / 2, unit * 1.2);
  }
  ctx.textAlign = "left";
  rows.forEach((row, index) => {
    const x = left + Math.floor(index / perColumn) * (column + unit * 0.8);
    const y = unit * 0.6 + title + ((index % perColumn) + 0.5) * unit * 1.35;
    const wide = unit * 1.6, high = unit;
    if (row.type === "swatch") {
      ctx.fillStyle = row.colour;
      ctx.fillRect(x, y - high / 2, wide, high);
      const pattern = row.symbols ? patterns(row.id) : null;
      if (pattern) ctx.drawImage(pattern, 300, 300, 224, 140, x, y - high / 2, wide, high);
      ctx.lineWidth = line * 0.7;
      ctx.strokeStyle = ART.ink;
      ctx.strokeRect(x, y - high / 2, wide, high);
    } else if (row.type === "line") {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + wide, y);
      ctx.lineWidth = unit * 0.16;
      ctx.strokeStyle = row.colour;
      ctx.setLineDash(row.dash.map((part) => part * wide));
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const picture = pictures.get(row.path);
      const side = unit * 1.9;   // the files have empty space around the icon
      if (picture) ctx.drawImage(picture, x + (wide - side) / 2, y - side / 2, side, side);
    }
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit * 0.8);
    ctx.fillText(row.label, x + unit * 2.1, y);
  });
  if (scale && bar) {
    const miles = roundMiles(frame, Math.min(inner, unit * 11));
    const long = miles * frame.pxPerMile;
    const x = (canvas.width - long) / 2, y = canvas.height - unit * 0.85;
    ctx.beginPath();
    for (const part of [0, 0.5, 1]) {
      ctx.moveTo(x + long * part, y - unit * 0.25);
      ctx.lineTo(x + long * part, y + unit * 0.25);
    }
    ctx.moveTo(x, y);
    ctx.lineTo(x + long, y);
    ctx.lineWidth = line * 1.5;
    ctx.strokeStyle = ART.ink;
    ctx.stroke();
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit * 0.75);
    ctx.textAlign = "center";
    ctx.fillText(localizeCount("GHM.Miles", miles), canvas.width / 2, y - unit * 0.72);
  } else if (scale) {
    ctx.fillStyle = ART.ink;
    ctx.font = font(unit * 0.8);
    ctx.textAlign = "center";
    ctx.fillText(scaleText, canvas.width / 2, canvas.height - unit * 1.3);
  }
  return canvas;
}

// Loads what the extras need, and returns a function that draws the chosen ones with their place on the map
export async function prepareExtras(frame, contents, iconPaths) {
  try { await Promise.all([document.fonts.load(`16px "${markLook().labelFont}"`), document.fonts.load('500 16px "Signika"')]); } catch (error) { /* use whatever is available */ }
  const pictures = await loadIconPictures(iconPaths, pinColour());
  const made = new Map();
  const patterns = (terrain) => {
    if (!made.has(terrain)) {
      const image = makePatternImage(terrain);
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext("2d").putImageData(image, 0, 0);
      made.set(terrain, canvas);
    }
    return made.get(terrain);
  };
  // "marks" are the boxes of the pins and names in the scene, to stay clear of
  const forgetSymbols = () => made.clear();   // after their style has changed
  const draw = ({ legend, compass, scale, symbols, embedExtras }, paths, marks, family) => {
    const margin = Math.round(Math.min(frame.width, frame.height) * 0.02);
    const extras = [];
    // Takes the corner with the fewest pins and names under it; the first of the list when there is a tie
    const taken = new Set();
    const place = (canvas, corners) => {
      const spots = corners.filter((corner) => !taken.has(corner)).map((corner) => {
        const left = corner.endsWith("left") ? margin : frame.width - margin - canvas.width;
        const top = corner.startsWith("top") ? margin : frame.height - margin - canvas.height;
        const covered = marks.filter((m) => m.left < left + canvas.width && m.left + m.width > left && m.top < top + canvas.height && m.top + m.height > top).length;
        return { corner, left, top, covered };
      });
      const best = spots.reduce((a, b) => (b.covered < a.covered ? b : a));
      taken.add(best.corner);
      return { canvas, left: best.left, top: best.top };
    };
    const rows = legend ? legendRows(contents.present, paths, symbols) : [];
    if (rows.length || scale) {
      const canvas = drawLegend(frame, rows, { scale, bar: embedExtras, family, pictures, patterns });
      extras.push({ id: rows.length ? "legend" : "scale", name: localize(rows.length ? "GHM.Scene.Legend" : "GHM.Scene.Scale"), ...place(canvas, ["bottom-left", "bottom-right", "top-left", "top-right"]) });
    }
    if (compass && contents.north) {
      const canvas = drawCompass(Math.max(90, Math.min(700, Math.min(frame.width, frame.height) * 0.16)));
      extras.push({ id: "compass", name: localize("GHM.Scene.Compass"), ...place(canvas, ["top-right", "top-left", "bottom-right", "bottom-left"]) });
    }
    return extras;
  };
  return { draw, pictures, forgetSymbols };
}

// Puts the extras in the scene as tiles, so they can be moved, hidden or deleted
export async function createExtraTiles(scene, extras, slug) {
  const offset = mapOffset(scene);
  const tiles = [];
  for (const { id, name, canvas, left, top } of extras) {
    const blob = await canvasToBlob(canvas, "image/webp", 0.95);
    const src = await uploadFile(blob, `${slug}-${id}-${Date.now()}.webp`, sceneFolder());
    // Foundry places a tile by its middle
    tiles.push({
      name, texture: { src, anchorX: 0.5, anchorY: 0.5 }, width: canvas.width, height: canvas.height,
      x: Math.round(left + canvas.width / 2 + offset.x), y: Math.round(top + canvas.height / 2 + offset.y),
      elevation: 1,   // above the labels, which are at 0; pins are handled by isUnderExtra
      flags: { [MODULE_ID]: { extra: id } }
    });
  }
  if (tiles.length) await scene.createEmbeddedDocuments("Tile", tiles);
}
