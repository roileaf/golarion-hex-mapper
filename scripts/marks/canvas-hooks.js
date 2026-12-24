// How pins and labels look on Foundry's canvas.

import { MODULE_ID } from "../constants.js";
import { DEG } from "../geometry.js";
import { BLACK, RED } from "./colours.js";

// The wiki's icons have their own outline, so this module's pins do without Foundry's dark square and border.
// A pin's own text, shown while pointing at it, is left out when the scene already has a label with that name.
Hooks.on("refreshDrawing", (drawing) => {
  // Red and black labels get a wider outline than Foundry's and a light glow instead of a black shadow, so they stay readable.
  // Not if someone has given the label another colour since.
  const halo = drawing.document?.getFlag(MODULE_ID, "halo");
  if (!halo || !drawing.text?.style || ![RED, BLACK].includes(String(drawing.document.textColor).toLowerCase())) return;
  Object.assign(drawing.text.style, {
    stroke: halo, strokeThickness: Math.max(3, Math.round(drawing.document.fontSize / 5)), dropShadowColor: halo, lineJoin: "round"
  });
});

Hooks.on("refreshNote", (note) => {
  if (!note.document?.getFlag(MODULE_ID, "pin")) return;
  if (isUnderExtra(note.document)) note.visible = false;
  const shrink = note.document.getFlag(MODULE_ID, "shrink");
  if (shrink && note.controlIcon) note.controlIcon.size = note.document.iconSize * shrink;
  if (note.controlIcon?.bg) note.controlIcon.bg.visible = false;
  if (note.controlIcon?.border) note.controlIcon.border.alpha = 0;
  if (note.tooltip?.visible) {
    const name = note.document.text;
    const labelled = note.document.parent?.drawings?.some((d) => !d.hidden && d.text === name && d.getFlag(MODULE_ID, "label"));
    if (labelled) note.tooltip.visible = false;
  }
});

// Whether a pin lies under a legend, compass rose or scale. Foundry draws pins above all tiles, whatever their
// elevation, so such a pin is not shown at all; it comes back when the tile is moved, hidden or deleted.
function isUnderExtra(pin) {
  const reach = pin.iconSize * (pin.getFlag(MODULE_ID, "shrink") ?? 1) * 0.3;   // the icon itself, without the empty space around it
  return !!pin.parent?.tiles?.some((tile) => {
    if (tile.hidden || !tile.getFlag(MODULE_ID, "extra")) return false;
    // The pin as seen from the middle of the tile, turned along with it
    const dx = pin.x - tile.x, dy = pin.y - tile.y;
    const turn = -(tile.rotation ?? 0) * DEG;
    const x = Math.abs(dx * Math.cos(turn) - dy * Math.sin(turn)), y = Math.abs(dx * Math.sin(turn) + dy * Math.cos(turn));
    return Math.hypot(Math.max(0, x - tile.width / 2), Math.max(0, y - tile.height / 2)) < reach;
  });
}

for (const change of ["createTile", "updateTile", "deleteTile"]) {
  Hooks.on(change, (tile) => {
    if (!tile.getFlag(MODULE_ID, "extra") || tile.parent !== globalThis.canvas?.scene) return;
    for (const note of globalThis.canvas.notes?.placeables ?? []) {
      if (note.document.getFlag(MODULE_ID, "pin")) note.renderFlags.set({ refreshVisibility: true });
    }
  });
}
