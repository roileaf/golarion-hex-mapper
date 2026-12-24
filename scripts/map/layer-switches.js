// The switches for what the map shows.

import { MODULE_ID } from "../constants.js";
import { GROUND_SWITCHES, groundFilter } from "../look/ground.js";
import { mapState } from "./state.js";
import { localize } from "../text.js";

// The checkboxes for the layers of the map
export function addLayerSwitches(layersEl, { layerIds, drawnLayers }) {
  // Switches for what the map shows
  const layerNames = [
    ["geometry", "GHM.Layers.Ground"], ["borders", "GHM.Layers.Borders"], ["locations", "GHM.Layers.Places"], ["labels", "GHM.Layers.AreaNames"],
    ["line-labels", "GHM.Layers.LineNames"], ["region-labels", "GHM.Layers.RegionNames"], ["subregion-labels", "GHM.Layers.SubregionNames"],
    ["nation-labels", "GHM.Layers.NationNames"], ["province-labels", "GHM.Layers.ProvinceNames"]
  ];
  const known = new Map(layerNames);
  for (const id of [...known.keys(), ...layerIds.filter((layer) => !known.has(layer))]) {
    if (!drawnLayers.has(id)) continue;
    const label = document.createElement("label");
    label.className = "ghm-check";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    box.addEventListener("change", () => {
      const visibility = box.checked ? "visible" : "none";
      for (const layer of mapState.map?.getStyle().layers ?? []) {
        // The extra town and city names belong to the places
        if (layer["source-layer"] === id || (id === "locations" && layer.source === "ghm-settlements") || (id === "geometry" && layer.source === "ghm-ice")) {
          mapState.map.setLayoutProperty(layer.id, "visibility", visibility);
        }
      }
    });
    label.append(box, ` ${known.has(id) ? localize(known.get(id)) : id}`);
    layersEl.appendChild(label);
    if (id === "geometry") {
      for (const { setting, label: text } of GROUND_SWITCHES) {
        const groundLabel = document.createElement("label");
        groundLabel.className = "ghm-check";
        const groundBox = document.createElement("input");
        groundBox.type = "checkbox";
        groundBox.dataset.setting = setting;
        groundBox.checked = game.settings.get(MODULE_ID, setting);
        groundBox.addEventListener("change", async () => {
          await game.settings.set(MODULE_ID, setting, groundBox.checked);
          mapState.map?.setFilter("geometry--fill", groundFilter());
        });
        groundLabel.append(groundBox, ` ${localize(text)}`);
        layersEl.appendChild(groundLabel);
      }
    }
  }
}
