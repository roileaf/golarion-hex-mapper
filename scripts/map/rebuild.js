// Builds the map in the open window again.

import { mapState, windowState } from "./state.js";

// Builds the map again in the open window, with the same view and frame, after a change of color scheme or settings
export function rebuildMap() {
  if (!mapState.mapWindow?.rendered || !mapState.panel) return;
  if (mapState.panel.querySelector(".ghm-create").disabled) {
    mapState.rebuildWanted = true;
    return;
  }
  mapState.rebuildWanted = false;
  windowState.stylePanel = !mapState.panel.querySelector(".ghm-style-panel").hidden;
  mapState.mapWindow.render();
}
