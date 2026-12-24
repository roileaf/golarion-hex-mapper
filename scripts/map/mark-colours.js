// The colors of pins and labels in the map window.

import { mapState } from "./state.js";
import { isCapital } from "../marks/categories.js";
import { labelPaint, pinColour, placeIconImage } from "../marks/colours.js";
import { tintPicture } from "../marks/icons.js";

// Applies the chosen colours to the open map window and its legend
export const stylePaints = new Map();   // the map style's own colours, by layer

export function showMarkColours() {
  for (const [id, paint] of stylePaints) {
    if (!mapState.map?.getLayer(id)) continue;
    for (const [property, value] of Object.entries(labelPaint(paint))) mapState.map.setPaintProperty(id, property, value);
  }
  if (mapState.map?.getLayer("locations--icons")) mapState.map.setLayoutProperty("locations--icons", "icon-image", placeIconImage());
  colourLegendIcons(mapState.panel?.querySelector(".ghm-legend"));
}

export function colourLegendIcons(legend) {
  const colour = pinColour();
  for (const icon of legend?.querySelectorAll(".ghm-legend-icon img") ?? []) {
    icon.dataset.white ??= icon.getAttribute("src");
    if (colour === "#ffffff" && !isCapital(icon.dataset.white)) {
      icon.src = icon.dataset.white;
      continue;
    }
    const image = new Image();
    image.src = icon.dataset.white;
    image.decode().then(() => { if (pinColour() === colour) icon.src = tintPicture(image, colour, icon.dataset.white, 8).toDataURL(); }).catch(() => {});
  }
}
