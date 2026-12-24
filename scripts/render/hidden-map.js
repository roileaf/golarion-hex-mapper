// The hidden map that pictures are drawn with.

import { destinationPoint, initialBearing } from "../geometry.js";
import { maplibregl } from "../map/library.js";
import { mapDocument } from "../map/state.js";

export const NOT_NEEDED = "Cancelled. This drawing is not needed any more.";

// Aims a hidden map at one piece of the frame, and rotates and zooms
// it so the piece lines up exactly with the rest of the image.
export function pointHelperAtPiece(helper, frame, cx, cy, viewSize, aim = null) {
  const centre = frame.toLonLat(cx, cy);
  const aimPoint = aim ?? centre;
  const up = frame.toLonLat(cx, cy - frame.pxPerMile);   // one mile "up" the image
  const bearing = initialBearing(centre, up);
  helper.jumpTo({ center: aimPoint, bearing, zoom: frame.zoom });
  const probeMiles = 20;
  const probe = destinationPoint(centre, bearing, probeMiles, frame.radius);
  for (let i = 0; i < 4; i++) {
    const a = helper.project(centre);
    const b = helper.project(probe);
    const measured = Math.hypot(b.x - a.x, b.y - a.y) / probeMiles;
    if (!(measured > 0)) throw new Error("MapLibre could not measure the globe's scale here.");
    const ratio = frame.pxPerMile / measured;
    if (Math.abs(ratio - 1) < 0.0005) break;
    helper.jumpTo({ center: aimPoint, bearing, zoom: helper.getZoom() + Math.log2(ratio) });
  }
  if (helper.getProjection?.()?.type === "globe" && helper.getZoom() > 11) console.warn("Golarion Hex Mapper | zoom is high enough that the globe may blend into the flat map, which would reduce accuracy.");
  const placed = helper.project(centre);
  if (!aim && (Math.abs(placed.x - viewSize / 2) > 2 || Math.abs(placed.y - viewSize / 2) > 2)) {
    throw new Error("MapLibre could not center the globe on this spot. Try switching the hex map projection to Flat.");
  }
  return placed;
}

// The maps that draw unseen. In a browser window that is closed they are never ready, so they are thrown away then,
// which ends whatever waits for them.
export const hiddenMaps = new Set();

export function hiddenMap(options) {
  const helper = new maplibregl.Map({ interactive: false, attributionControl: false, fadeDuration: 0, ...options });
  hiddenMaps.add(helper);
  return helper;
}

export function dropHiddenMap(helper) {
  if (hiddenMaps.delete(helper)) helper.remove();
}

// Waits for something to happen to a hidden map, and does "act" in the same moment
export function waitFor(helper, eventName, act = () => {}, milliseconds = 600000) {
  return new Promise((resolve, reject) => {
    const end = (settle, value) => {
      clearTimeout(timer);
      helper.off(eventName, happened);
      helper.off("remove", removed);
      settle(value);
    };
    const happened = () => {
      try { end(resolve, act()); } catch (error) { end(reject, error); }
    };
    const removed = () => end(reject, new Error(NOT_NEEDED));
    const timer = setTimeout(() => end(reject, new Error(`Timed out waiting for the map (${eventName}).`)), milliseconds);
    helper.on(eventName, happened);
    helper.on("remove", removed);
  });
}

export function forgetHiddenMap(keep) {
  dropHiddenMap(keep.helper);
  keep.holder?.remove();
  keep.helper = keep.holder = undefined;
}

// Lets the browser show the progress before a long calculation
// Browsers slow down the clock of a window that cannot be seen, so the map's own window counts as well
export const pause = () => globalThis.scheduler?.postTask?.(() => {}) ?? breathe();   // the same, but much shorter

export const breathe = () => new Promise((resolve) => {
  setTimeout(resolve, 20);
  if (mapDocument() !== document) mapDocument().defaultView?.setTimeout(resolve, 20);
});
