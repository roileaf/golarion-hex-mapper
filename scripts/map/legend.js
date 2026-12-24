// The legend of the map window.

import { MODULE_ID } from "../constants.js";
import { ART } from "../look/palette.js";
import { colourLegendIcons } from "./mark-colours.js";
import { mapState } from "./state.js";
import { BORDERS } from "./style.js";
import { PLACE_KINDS } from "../marks/categories.js";
import { localize } from "../text.js";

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
  const chapters = [
    ["GHM.Legend.Ground", [["GHM.Terrain.Land", ART.land], ["GHM.Terrain.Water", ART.water], ["GHM.Terrain.Deep", tints.deep], ["GHM.Terrain.Forest", tints.forest],
      ["GHM.Terrain.Hills", tints.hills], ["GHM.Terrain.Mountains", tints.mountains], ["GHM.Terrain.Swamp", tints.swamp], ["GHM.Terrain.Desert", tints.desert],
      ["GHM.Terrain.Ice", tints.ice], ["GHM.Legend.Road", tints.road], ["GHM.Legend.Building", tints.building], ["GHM.Legend.Wall", tints.wall],
      ["GHM.Legend.Bridge", tints.bridge]].map(([name, colour]) => [patch(colour), localize(name)])],
    ["GHM.Legend.Borders", [["nation", "GHM.Legend.Nation"], ["province", "GHM.Legend.Province"], ["district", "GHM.Legend.District"], ["region", "GHM.Legend.Region"],
      ["subregion", "GHM.Legend.Subregion"]].map(([kind, name]) => [stroke(kind), localize(name)])],
    ["GHM.Legend.Places", hasIcons ? PLACE_KINDS.map(([id, name]) => [picture(id), localize(name)]) : []]
  ];

  const closer = make("button", "ghm-legend-close", "\u00d7");
  closer.type = "button";
  closer.setAttribute("aria-label", localize("GHM.Legend.Close"));
  const legend = make("aside", "ghm-legend ghm-float", make("div", "ghm-legend-header", localize("GHM.Common.Legend"), closer));
  legend.hidden = true;
  legend.setAttribute("aria-label", localize("GHM.Common.Legend"));
  for (const [title, entries] of chapters) {
    if (!entries.length) continue;
    legend.append(make("div", "ghm-legend-title", localize(title)), make("ul", "ghm-key", ...entries.map((parts) => make("li", "", ...parts))));
  }
  return legend;
}
