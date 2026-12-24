// Draws the map inside a frame.

import { MODULE_ID } from "../constants.js";
import { DEG } from "../geometry.js";
import { withGroundFilter } from "../look/ground.js";
import { mapDocument, mapState } from "../map/state.js";
import { installIcons } from "../marks/icons.js";
import { forgetHiddenMap, hiddenMap, NOT_NEEDED, pointHelperAtPiece, waitFor } from "./hidden-map.js";
import { AIM_LATITUDE, CAP_LATITUDE, capColour, paintPolarCaps } from "./polar.js";
import { CODE_LAYERS, codeLayers } from "./terrain.js";
import { HARVESTED_SOURCE_LAYERS, harvestLayers } from "./tiles.js";

export const MAX_IMAGE_SIDE = 16383;   // the most a WebP image can have

// The style used to draw a scene image: the window's style without names, place icons and terrain symbols. Names
// and pins become separate items in the scene or are drawn onto the finished picture, as the symbols are.
function buildSceneStyle() {
  const style = JSON.parse(JSON.stringify(mapState.baseStyle));
  style.layers = style.layers.filter((layer) => layer.type !== "symbol" && !layer.id.startsWith("locations--")
    && mapState.map?.getLayoutProperty(layer.id, "visibility") !== "none")
    .map((layer) => (layer.id === "geometry--fill" ? withGroundFilter(layer) : layer));
  return style;
}

// Copies a drawn piece into the picture. The globe is seen in perspective, so the map shrinks slightly toward
// the edges of a piece and neighbouring pieces would not meet. Each small square is therefore taken from
// exactly where the map shows it.
function drawStraightened(target, drawn, helper, frame, { x0, y0, extent, left, top, scale }) {
  // Copy the piece from the map once, so the squares below do not each have to fetch it again
  const canvas = document.createElement("canvas");
  canvas.width = drawn.width;
  canvas.height = drawn.height;
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(drawn, 0, 0);
  const STEP = 64;
  const MARGIN = 8;   // the squares overlap a little, or hairlines show between them
  const count = Math.ceil(extent / STEP);
  const corners = [];
  for (let row = 0; row <= count; row++) {
    for (let col = 0; col <= count; col++) {
      const point = helper.project(frame.toLonLat(x0 + col * STEP, y0 + row * STEP));
      corners.push([point.x * scale, point.y * scale]);
    }
  }
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const at = row * (count + 1) + col;
      const a = corners[at], b = corners[at + 1], c = corners[at + count + 1], d = corners[at + count + 2];
      const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0], d[0])) - MARGIN);
      const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1], d[1])) - MARGIN);
      const maxX = Math.min(canvas.width, Math.ceil(Math.max(a[0], b[0], c[0], d[0])) + MARGIN);
      const maxY = Math.min(canvas.height, Math.ceil(Math.max(a[1], b[1], c[1], d[1])) + MARGIN);
      if (!(maxX > minX && maxY > minY)) continue;
      // How far one step right and one step down in the picture moves across the drawn piece
      const ux = (b[0] - a[0] + d[0] - c[0]) / 2 / STEP, uy = (b[1] - a[1] + d[1] - c[1]) / 2 / STEP;
      const vx = (c[0] - a[0] + d[0] - b[0]) / 2 / STEP, vy = (c[1] - a[1] + d[1] - b[1]) / 2 / STEP;
      const area = ux * vy - uy * vx;
      if (!(Math.abs(area) > 1e-6)) continue;
      const middle = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];
      const px = left + col * STEP, py = top + row * STEP;
      target.save();
      target.beginPath();
      target.rect(px, py, STEP + 1, STEP + 1);
      target.clip();
      target.translate(px + STEP / 2, py + STEP / 2);
      target.transform(vy / area, -uy / area, -vx / area, ux / area, 0, 0);
      target.translate(-middle[0], -middle[1]);
      target.drawImage(canvas, minX, minY, maxX - minX, maxY - minY, minX, minY, maxX - minX, maxY - minY);
      target.restore();
    }
  }
  canvas.width = 0;   // frees the memory
}

// Draws the scene frame into one big image, a piece at a time. options.detail makes a small picture that shows
// everything a picture that many times as large does: the hidden map is as large as for that one, but has fewer pixels.
// options.keep is an object that keeps the hidden map for the next drawing of the same frame, with all it has loaded.
export async function renderFrameImage(frame, onProgress, options = {}) {
  const PIECE = 2048;
  const detail = options.detail ?? 1;
  const side = options.side ?? PIECE;
  const close = detail === 1 ? frame : {
    ...frame, zoom: frame.zoom + Math.log2(detail), pxPerMile: frame.pxPerMile * detail, toLonLat: (x, y) => frame.toLonLat(x / detail, y / detail)
  };
  if (frame.width > MAX_IMAGE_SIDE || frame.height > MAX_IMAGE_SIDE) {
    throw new Error(`The picture would be ${frame.width} x ${frame.height} pixels, which is too big to draw. Choose fewer hexes or fewer pixels per hex.`);
  }
  const output = document.createElement("canvas");
  output.width = frame.width;
  output.height = frame.height;
  const context = output.getContext("2d");
  if (!context) throw new Error(`The browser could not make a ${frame.width} x ${frame.height} pixel image.`);

  context.imageSmoothingEnabled = true;
  // Not "medium" or "high": with those, some browsers leave out pieces larger than 2048 pixels without an error.
  // At half size or more, "low" looks the same.
  context.imageSmoothingQuality = "low";
  const supersample = detail > 1 ? 1 : Math.min(2, Math.max(1, Number(game.settings.get(MODULE_ID, "supersample")) || 1));

  const style = buildSceneStyle();
  if (options.terrain) style.layers.push(...codeLayers());
  style.transition = { duration: 0, delay: 0 };
  if (options.onPiece) style.layers.push(...harvestLayers(HARVESTED_SOURCE_LAYERS));
  // Pieces are drawn from the flat map and straightened to true scale afterwards (drawStraightened). The globe
  // is only used where the flat map stretches too much: near the poles, and for frames of very large areas.
  const reach = side / (frame.radius * frame.pxPerMile);   // how far one piece goes around the world
  const farthest = Math.max(Math.abs(frame.bounds[0][1]), Math.abs(frame.bounds[1][1]));
  const onGlobe = (frame.polar || farthest > 75 || reach > 0.15);
  if (onGlobe) style.projection = { type: "globe" };

  const keep = options.keep ?? {};
  if (keep.onGlobe !== onGlobe) forgetHiddenMap(keep);
  const holder = keep.holder ?? document.createElement("div");
  if (!keep.holder) {
    holder.style.cssText = `position:fixed;left:-20000px;top:0;width:${PIECE}px;height:${PIECE}px;pointer-events:none;`;
    mapDocument().body.appendChild(holder);   // a browser window that cannot be seen draws nothing
  }
  let helper = keep.helper;
  Object.assign(keep, { holder, onGlobe });

  const setViewSize = (css, ratio) => {
    holder.style.width = `${css * detail}px`;
    holder.style.height = `${css * detail}px`;
    try { helper.setPixelRatio(ratio / detail); } catch (e) { /* older MapLibre versions */ }
    helper.resize();
    // The map shrinks its picture when the graphics card has no room for it, which would spoil the scene
    if (helper.getCanvas().width < css * 0.9) {
      throw new Error("The graphics card ran out of memory. Close other browser tabs and try again, or set Edge smoothing to Off in the module's settings.");
    }
  };
  const capture = (draw) => {
    const drawn = waitFor(helper, "render", () => draw(helper.getCanvas()));
    helper.triggerRepaint();
    return drawn;
  };
  // True when a whole square lies beyond the map data's edge (nothing to draw there)
  const isCapOnly = (x0, y0, extent) => {
    for (let i = 0; i <= 6; i++) {
      for (let j = 0; j <= 6; j++) {
        const lat = frame.toLonLat(x0 + (extent * i) / 6, y0 + (extent * j) / 6)[1];
        if (Math.abs(lat) < CAP_LATITUDE) return false;
      }
    }
    return true;
  };

  let done = 0;
  // The pieces, smaller at the right and bottom edges where less is needed
  const pieces = [];
  for (let y = 0; y < frame.height; y += side) {
    for (let x = 0; x < frame.width; x += side) pieces.push([x, y, Math.min(side, Math.ceil(Math.max(frame.width - x, frame.height - y) / 256) * 256)]);
  }
  const total = pieces.reduce((sum, [, , extent]) => sum + extent * extent, 0);
  const drawRegion = async (x0, y0, extent) => {
    if (options.unwanted?.()) throw new Error(NOT_NEEDED);
    const cx = x0 + extent / 2;
    const cy = y0 + extent / 2;
    let aim = null;
    let viewCss = extent + 16;   // a little more than the piece, so its edges are complete
    if (!onGlobe) {
      // The flat map grows toward the poles, so look at a little more than the piece itself
      viewCss = Math.ceil(extent * (1.03 + (extent / side) * reach * Math.tan(farthest * DEG)) / 2) * 2 + 16;
    }
    if (onGlobe) {
      if (isCapOnly(x0, y0, extent)) {
        done += extent * extent;
        return;
      }
      // A piece must not reach too far around the globe, or its edges are seen at a slant
      if (extent > 128 && extent > 0.4 * frame.radius * frame.pxPerMile) {
        const half = extent / 2;
        for (const [dx, dy] of [[0, 0], [half, 0], [0, half], [half, half]]) await drawRegion(x0 + dx, y0 + dy, half);
        return;
      }
      const target = frame.toLonLat(cx, cy);
      if (Math.abs(target[1]) > AIM_LATITUDE) {
        // The globe cannot be aimed this far north (or south), so aim at the nearest point it
        // can reach, draw a larger view, and cut the piece we want out of it.
        if (extent > 1024) {
          const half = extent / 2;
          for (const [dx, dy] of [[0, 0], [half, 0], [0, half], [half, half]]) await drawRegion(x0 + dx, y0 + dy, half);
          return;
        }
        aim = [target[0], Math.sign(target[1]) * AIM_LATITUDE];
        const offsetPixels = (Math.abs(target[1]) - AIM_LATITUDE) * DEG * frame.radius * frame.pxPerMile;
        viewCss = Math.ceil(2 * (offsetPixels + extent / 2)) + 32;
        if (viewCss > 6144) throw new Error("Part of this frame is too far beyond 85 degrees latitude to draw.");
      }
    }
    const ratio = Math.max(1, Math.min(supersample, Math.floor(6144 / viewCss)));
    setViewSize(viewCss, ratio);
    onProgress?.("Drawing the map...", done / total);
    pointHelperAtPiece(helper, close, cx * detail, cy * detail, viewCss * detail, aim);
    await waitFor(helper, "idle");
    try {
      options.onPiece?.(helper);
    } catch (error) {
      console.warn("Golarion Hex Mapper | could not read the places in a piece:", error);
    }
    options.terrain?.addBorders(helper);
    options.terrain?.addFeatures(helper);
    await capture((canvas) => drawStraightened(context, canvas, helper, frame, { x0, y0, extent, left: x0, top: y0, scale: canvas.width / viewCss / detail }));
    if (options.terrain) {
      // The same piece once more, showing terrain codes. Three extra pixels all round, so lines traced in
      // neighbouring pieces meet exactly.
      const size = extent + 6;
      const part = document.createElement("canvas");
      part.width = size;
      part.height = size;
      const target = part.getContext("2d", { willReadFrequently: true });
      target.imageSmoothingEnabled = false;   // colours are codes here, so they must not blend
      setViewSize(viewCss, 1);   // codes need no extra quality, and this is a quarter of the work
      for (const [id, property] of Object.entries(CODE_LAYERS)) helper.setPaintProperty(id, property, 1);
      // The very next picture may not show the codes yet, so wait until the map has finished
      await waitFor(helper, "idle");
      await capture((canvas) => drawStraightened(target, canvas, helper, frame, { x0: x0 - 3, y0: y0 - 3, extent: size, left: 0, top: 0, scale: canvas.width / viewCss / detail }));
      for (const [id, property] of Object.entries(CODE_LAYERS)) helper.setPaintProperty(id, property, 0);
      options.terrain.add(target.getImageData(0, 0, size, size).data, x0 - 3, y0 - 3, size);
    }
    done += extent * extent;
    onProgress?.("Drawing the map...", done / total);
  };

  try {
    if (!helper) {
    helper = keep.helper = hiddenMap({
      container: holder, style, center: frame.toLonLat(0, 0), maxTileCacheZoomLevels: 40, maxTileCacheSize: 400, zoom: close.zoom,
      pixelRatio: supersample / detail, antialias: true, preserveDrawingBuffer: true,
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true }
    });
    installIcons(helper);
    await waitFor(helper, "load");
    }

    for (const piece of pieces) await drawRegion(...piece);
  } finally {
    if (!options.keep) forgetHiddenMap(keep);
  }

  paintPolarCaps(context, frame, capColour);
  options.terrain?.addCaps();
  return output;
}
