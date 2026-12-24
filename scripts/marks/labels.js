// The labels of a hex map, and room for them.

import { MODULE_ID } from "../constants.js";
import { DEG } from "../geometry.js";
import { mapDocument } from "../map/state.js";
import { CAPITAL_SIZE, isCapital, LABEL_SIZES } from "./categories.js";
import { pinIcon, pinSizeIn } from "./icons.js";
import { mapOffset } from "../scene/scene.js";
import { markLook } from "../settings/options.js";
import { localizeCount } from "../text.js";

// Turns the harvested names into label items positioned on the scene picture
export function prepareLabels(frame, store) {
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < frame.width && y < frame.height;
  const items = [];
  const rivers = new Map();
  for (const entry of store.values()) {
    if (entry.category === "river") {
      const points = entry.line.map(([lon, lat]) => frame.toPixel(lon, lat));
      let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      const best = rivers.get(entry.label);
      if (points.some(inside) && (!best || length > best.length)) rivers.set(entry.label, { points, length });
    } else {
      const point = frame.toPixel(entry.lon, entry.lat);
      if (!inside(point)) continue;
      items.push({
        id: `${entry.category}|${entry.label}|${Math.round(point[0])},${Math.round(point[1])}`, kind: "label",
        category: entry.category, name: entry.label, x: point[0], y: point[1], rotation: entry.angle, size: entry.size
      });
    }
  }
  for (const [name, best] of rivers) {
    const visible = best.points.filter(inside);
    const middle = Math.floor(visible.length / 2);
    // The stretch around the middle that stays in sight: the name can move along it
    const at = best.points.indexOf(visible[middle]);
    let from = at, to = at;
    while (from > 0 && inside(best.points[from - 1])) from--;
    while (to < best.points.length - 1 && inside(best.points[to + 1])) to++;
    const before = visible[Math.max(0, middle - 2)];
    const after = visible[Math.min(visible.length - 1, middle + 2)];
    let angle = (Math.atan2(after[1] - before[1], after[0] - before[0]) * 180) / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;
    items.push({ id: `river|${name}`, kind: "label", category: "river", name, x: visible[middle][0], y: visible[middle][1], rotation: angle, size: LABEL_SIZES.river, course: best.points.slice(from, to + 1) });
  }
  items.sort((a, b) => a.name.localeCompare(b.name));
  return items;
}

// How deep two boxes, which may be turned, reach into each other: 0 if they are clear of each other
function boxOverlap(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) >= Math.hypot(a.width, a.height) / 2 + Math.hypot(b.width, b.height) / 2) return 0;
  const axes = (box) => [[Math.cos(box.rotation * DEG), Math.sin(box.rotation * DEG)], [-Math.sin(box.rotation * DEG), Math.cos(box.rotation * DEG)]];
  const ofA = axes(a), ofB = axes(b);
  const half = (box, [along, across], [x, y]) => (Math.abs(along[0] * x + along[1] * y) * box.width + Math.abs(across[0] * x + across[1] * y) * box.height) / 2;
  let least = Infinity;
  for (const axis of [...ofA, ...ofB]) {
    const depth = half(a, ofA, axis) + half(b, ofB, axis) - Math.abs(dx * axis[0] + dy * axis[1]);
    if (depth <= 0) return 0;
    least = Math.min(least, depth);
  }
  return least;
}

// The spots where the name of a river, area or region may go, the best first: its own spot, then others close by
function spotsNearby({ x, y, rotation = 0, course }, width, height) {
  const spots = [];
  const add = (px, py, turn, along, across, bend = 0) => spots.push({
    bend,
    x: px - Math.sin(turn * DEG) * across, y: py + Math.cos(turn * DEG) * across, rotation: turn, far: Math.hypot(along, across * 2)
  });
  if (course?.length > 1) {
    // Along the river, turned to follow it, on the line or right beside it
    const lengths = [0];
    for (let i = 1; i < course.length; i++) lengths.push(lengths[i - 1] + Math.hypot(course[i][0] - course[i - 1][0], course[i][1] - course[i - 1][1]));
    const total = lengths.at(-1);
    const pointAt = (length) => {
      const wanted = Math.max(0, Math.min(total, length));
      const i = Math.max(1, lengths.findIndex((l) => l >= wanted));
      const part = (wanted - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return [0, 1].map((k) => course[i - 1][k] + (course[i][k] - course[i - 1][k]) * part);
    };
    const own = lengths[course.findIndex((p) => p[0] === x && p[1] === y)] ?? total / 2;
    const step = Math.max(height / 2, total / 200);
    for (let length = own % step; length <= total; length += step) {
      const [px, py] = pointAt(length), start = pointAt(length - width / 3), end = pointAt(length + width / 3);
      let turn = Math.atan2(end[1] - start[1], end[0] - start[0]) / DEG;
      if (turn > 90) turn -= 180;
      if (turn < -90) turn += 180;
      // How far the river strays from a straight name here, in lines
      let bend = 0;
      const chord = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
      for (let k = -4; k <= 4; k++) {
        const [qx, qy] = pointAt(length + (k * width) / 8);
        bend = Math.max(bend, Math.abs((end[0] - start[0]) * (qy - start[1]) - (end[1] - start[1]) * (qx - start[0])) / chord / height);
      }
      for (const across of [0, -0.8, 0.8]) add(px, py, turn, length - own, across * height, bend);
    }
  }
  else {
    const [cos, sin] = [Math.cos(rotation * DEG), Math.sin(rotation * DEG)];
    for (let across = -1; across <= 1; across += 0.25) {
      for (let along = -0.5; along <= 0.5; along += 0.125) add(x + cos * along * width, y + sin * along * width, rotation, along * width, across * height);
    }
  }
  return [{ x, y, rotation, far: 0, bend: 1 }, ...spots.sort((a, b) => a.far - b.far)];
}

// What tells a name apart, also after the map was drawn again with other pixels per hex
export const labelKey = (item) => (item.kind === "place" ? item.id : `${item.category}|${item.name}`);
const MINOR_OVERLAP = 0.05;   // how much of a name, or of what it touches, may be covered

// Which part of the smaller of two boxes, which may be turned, the other covers: 0 to 1
// The box of just the letters of a name, without the space around them
const lettersOf = (box) => (box.fontPx ? { ...box, width: (box.width - 8) / 1.12, height: box.fontPx * 0.8 } : box);

function coveredShare(a, b) {
  if (!boxOverlap(a, b)) return 0;
  const [cosA, sinA, cosB, sinB] = [Math.cos(a.rotation * DEG), Math.sin(a.rotation * DEG), Math.cos(b.rotation * DEG), Math.sin(b.rotation * DEG)];
  const [across, down] = [60, 10];
  let inside = 0;
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const u = ((i + 0.5) / across - 0.5) * a.width, v = ((j + 0.5) / down - 0.5) * a.height;
      const x = a.x + u * cosA - v * sinA - b.x, y = a.y + u * sinA + v * cosA - b.y;
      if (Math.abs(x * cosB + y * sinB) < b.width / 2 && Math.abs(y * cosB - x * sinB) < b.height / 2) inside++;
    }
  }
  const area = a.width * a.height;
  return Math.min(1, ((inside / (across * down)) * area) / Math.min(area, b.width * b.height));
}

// Works out where each chosen name goes and how large it is. Used for the drawings in a scene and for the preview.
// Names that would cover another are turned off ("hidden"), except those in "showAnyway", which the user turned on.
export async function placeLabels(frame, items, { exportIconScale: iconScale, exportTextScale: textScale, labelFont: family, adjustLabels = false, showAnyway = [] } = markLook()) {
  const always = new Set(showAnyway);
  const hidden = [];
  try { await Promise.all([...new Set([document, mapDocument()])].map((page) => page.fonts.load(`16px "${family}"`))); } catch (error) { /* use whatever is available */ }
  const measure = document.createElement("canvas").getContext("2d");
  // Foundry takes text from 8 to 256 pixels. The limits are for the size of all names together, so they stay in proportion.
  const townSize = Math.max(8, Math.min(256 / Math.max(...Object.values(LABEL_SIZES)), frame.hexPx * 0.2 * textScale));
  const sized = (item) => {
    const fontPx = Math.round(townSize * (item.size ?? 1));
    measure.font = `${fontPx}px "${family}", sans-serif`;
    return { fontPx, width: measure.measureText(item.name).width * 1.12 + 8, height: fontPx * 1.5 };
  };

  // Place names avoid each other, most important first
  const placed = [];
  const overlaps = (box) => placed.some((o) => box.left < o.left + o.width && box.left + box.width > o.left && box.top < o.top + o.height && box.top + box.height > o.top);
  for (const item of items.filter((i) => i.kind === "place")) {
    const { fontPx, width, height } = sized(item);
    const gap = Math.round(pinSizeIn(frame, iconScale) * (isCapital(pinIcon(item).src) ? CAPITAL_SIZE : 1) * 0.44);   // clear of its own pin
    const spots = [
      { left: item.x + gap, top: item.y - height / 2 },
      { left: item.x - gap - width, top: item.y - height / 2 },
      { left: item.x - width / 2, top: item.y + gap },
      { left: item.x - width / 2, top: item.y - gap - height }
    ];
    const spot = spots.find((o) => o.left >= 0 && o.top >= 0 && o.left + width <= frame.width && o.top + height <= frame.height && !overlaps({ ...o, width, height }));
    if (spot || always.has(labelKey(item))) {
      const { left, top } = spot ?? spots[0];
      // One that is shown anyway may cover others, but still stays in the picture
      placed.push({ item, left: Math.max(0, Math.min(frame.width - width, left)), top: Math.max(0, Math.min(frame.height - height, top)), width, height, rotation: 0, fontPx });
    }
    else hidden.push(item);
  }
  // Rivers, areas and regions sit on the wiki's own spot, turned to follow the feature. They may move a little if the user
  // wants them adjusted, or if the edge of the map would cut them off: areas about a line, rivers along their course.
  const taken = placed.map(({ left, top, width, height, fontPx }) => ({ x: left + width / 2, y: top + height / 2, width, height, rotation: 0, fontPx }));
  const pin = pinSizeIn(frame, iconScale) * 0.5;
  for (const { x, y } of items.filter((i) => i.kind === "place")) taken.push({ x, y, width: pin, height: pin, rotation: 0 });
  // Half the room a turned name takes up across and down
  const reach = ({ rotation = 0 }, width, height) => {
    const [cos, sin] = [Math.abs(Math.cos(rotation * DEG)), Math.abs(Math.sin(rotation * DEG))];
    return [(width * cos + height * sin) / 2, (width * sin + height * cos) / 2];
  };
  const sticksOut = (spot, width, height) => {
    const { x, y } = spot, [w, h] = reach(spot, width, height);
    return Math.max(0, w - x) + Math.max(0, x + w - frame.width) + Math.max(0, h - y) + Math.max(0, y + h - frame.height);
  };
  // The closest spot where a name is whole; in the middle if it is longer than the map
  const movedInside = (spot, width, height) => {
    const [w, h] = reach(spot, width, height);
    const within = (at, half, size) => (half * 2 > size ? size / 2 : Math.max(half, Math.min(size - half, at)));
    return { ...spot, x: within(spot.x, w, frame.width), y: within(spot.y, h, frame.height) };
  };
  const found = new Map();
  const turns = { region: 0, area: 1, river: 2 };   // the largest first; rivers have the most room to move
  const first = (item) => (always.has(labelKey(item)) ? 0 : 1);   // names turned on by hand stay, so others make room for them
  // Names that have to move away from the edge come last, so they do not take the place of one that stays
  const cutOff = new Set(items.filter((i) => {
    if (i.kind !== "label") return false;
    const { width, height } = sized(i);
    return sticksOut(i, width, height) > 0;
  }));
  for (const item of items.filter((i) => i.kind === "label").sort((a, b) => first(a) - first(b) || cutOff.has(a) - cutOff.has(b) || turns[a.category] - turns[b.category] || b.size - a.size)) {
    const { fontPx, width, height } = sized(item);
    const line = height * 0.8;
    const river = item.course?.length > 1;
    const limit = river ? width * 1.25 : height * 2;
    const own = { x: item.x, y: item.y, rotation: item.rotation ?? 0, far: 0 };
    let nearby = [own], edge = 1;   // how far over the edge of the map a name may go
    if (cutOff.has(item)) {
      // A river's name looks for a stretch further along; pushed straight inside it may leave its river, so that comes last
      const inside = movedInside(own, width, height);
      edge = sticksOut(inside, width, height) + 0.01;
      nearby = river ? [...spotsNearby(item, width, height), { ...inside, far: limit, bend: 1 }] : spotsNearby(inside, width, height);
    } else if (adjustLabels) nearby = spotsNearby(item, width, height);
    let best = null, least = Infinity;
    for (const spot of nearby) {
      if (spot.far > limit || sticksOut(spot, width, height) > edge) continue;
      const box = { ...spot, width, height: line, fontPx };
      let covered = 0;   // in lines
      for (const other of taken) covered += boxOverlap(box, other) / line;
      const steep = Math.max(0, Math.abs(spot.rotation) - 30) / 60;
      const score = (spot.far / limit) * 0.5 + covered * 5 + (river ? Math.min(2, spot.bend ?? 0) * 0.35 + steep * 0.4 : 0);
      if (score < least) [best, least] = [box, score];
    }
    if (!always.has(labelKey(item)) && taken.reduce((sum, other) => sum + coveredShare(lettersOf(best), lettersOf(other)), 0) > MINOR_OVERLAP) {
      hidden.push(item);
      continue;
    }
    taken.push(best);
    found.set(item, { item, left: best.x - width / 2, top: best.y - height / 2, width, height, rotation: best.rotation, fontPx });
  }
  const others = items.filter((i) => found.has(i)).map((item) => found.get(item));
  return { family, spots: [...placed, ...others], hidden };
}

// Makes each chosen label its own text drawing, so it can be selected, moved, edited, hidden or deleted
export async function createLabelDrawings(scene, frame, items, { colour, halo }, playersSee, onProgress, look = markLook()) {
  onProgress?.(localizeCount("GHM.Progress.Labels", items.length), 0.98);
  const { family, spots } = await placeLabels(frame, items, look);
  const fillNone = CONST.DRAWING_FILL_TYPES?.NONE ?? 0;
  const offset = mapOffset(scene);
  const drawings = spots.map(({ item, left, top, width, height, rotation, fontPx }) => ({
    x: Math.round(left + offset.x), y: Math.round(top + offset.y), rotation: Math.round(rotation),
    shape: { type: "r", width: Math.ceil(width), height: Math.ceil(height) },
    fillType: fillNone, fillColor: "#000000", fillAlpha: 0,
    strokeWidth: 0, strokeColor: "#000000", strokeAlpha: 0,
    text: item.name, fontFamily: family, fontSize: fontPx, textColor: colour, textAlpha: 1,
    hidden: !playersSee, locked: false,   // hidden ones are only seen by the Game Master
    flags: { [MODULE_ID]: { label: true, kind: item.category, ...(halo ? { halo } : {}) } }
  }));
  let made = 0;
  for (let i = 0; i < drawings.length; i += 150) {
    const created = await scene.createEmbeddedDocuments("Drawing", drawings.slice(i, i + 150));
    made += created?.length ?? 0;
  }
  return made;
}
