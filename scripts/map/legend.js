// The legend of the map window.

import { MODULE_ID } from "../constants.js";
import { ART } from "../look/palette.js";
import { colourLegendIcons } from "./mark-colours.js";
import { mapState } from "./state.js";
import { BORDERS } from "./style.js";
import { PLACE_KINDS } from "../marks/categories.js";

// Draws the open legend again after its colours have changed
export function renewLegend() {
  const legend = mapState.panel?.querySelector(".ghm-legend");
  if (!legend) return;
  legend.replaceChildren(...buildLegend(!!legend.dataset.icons).childNodes);
  colourLegendIcons(legend);
}

export function buildLegend(hasIcons) {
  const { tints } = ART;
  const make = (tag, className, ...children) => {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...children);
    return element;
  };
  const patch = (colour) => {
    const sample = make("i", "ghm-key-patch");
    sample.style.backgroundColor = colour;
    return sample;
  };
  // A border looks just as on the map: the same line, drawn small
  const stroke = (kind) => {
    const sample = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    sample.setAttribute("class", "ghm-key-stroke");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const { dash } = BORDERS[kind];
    const looks = { x1: 1, x2: 29, y1: 5, y2: 5, stroke: tints[kind], "stroke-width": 2, ...(dash && { "stroke-dasharray": dash.map((part) => part * 1.5).join(" ") }) };
    for (const [name, value] of Object.entries(looks)) line.setAttribute(name, value);
    sample.append(line);
    return sample;
  };
  const picture = (id) => {
    const image = make("img", "ghm-key-picture");
    image.alt = "";
    image.src = foundry.utils.getRoute(`modules/${MODULE_ID}/sprites/icons/${id}.svg`);
    return image;
  };
  const chapters = {
    Ground: [["Land", ART.land], ["Water", ART.water], ["Deep water", tints.deep], ["Forest", tints.forest], ["Hills", tints.hills],
      ["Mountains", tints.mountains], ["Swamp", tints.swamp], ["Desert", tints.desert], ["Ice", tints.ice], ["Road", tints.road],
      ["Building", tints.building], ["City wall", tints.wall], ["Bridge", tints.bridge]].map(([name, colour]) => [patch(colour), name]),
    Borders: ["nation", "province", "district", "region", "subregion"].map((kind) => [stroke(kind), kind[0].toUpperCase() + kind.slice(1)]),
    Places: hasIcons ? PLACE_KINDS.map(([id, name]) => [picture(id), name]) : []
  };

  const closer = make("button", "ghm-legend-close", "\u00d7");
  closer.type = "button";
  closer.setAttribute("aria-label", "Close the legend");
  const legend = make("aside", "ghm-legend ghm-float", make("div", "ghm-legend-header", "Legend", closer));
  legend.hidden = true;
  legend.setAttribute("aria-label", "Legend");
  for (const [title, entries] of Object.entries(chapters)) {
    if (!entries.length) continue;
    legend.append(make("div", "ghm-legend-title", title), make("ul", "ghm-key", ...entries.map((parts) => make("li", "", ...parts))));
  }
  return legend;
}
