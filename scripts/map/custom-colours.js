// The custom color scheme.

import { MODULE_ID } from "../constants.js";
import { groundColours } from "../look/ground.js";
import { ART, artFromPalette, BUILTIN_PALETTES, CUSTOM_COLOURS, CUSTOM_KEYS, customColours, customPalette, paletteFromWatabou, schemeColours, setArt, toLab } from "../look/palette.js";
import { renewLegend } from "./legend.js";
import { showMarkColours } from "./mark-colours.js";
import { mapState } from "./state.js";
import { localize } from "../text.js";

// Shows changed custom colours in the open map window and its legend, without opening it again
function showCustomColours(colours) {
  setArt(artFromPalette(paletteFromWatabou(customPalette(colours))));
  const loaded = !!mapState.map?.style?._loaded;
  const recolour = (id, property, colour) => {
    const layer = mapState.baseStyle?.layers.find((one) => one.id === id);
    if (layer) layer.paint[property] = colour;   // hex maps are drawn from this
    if (loaded && mapState.map.getLayer(id)) mapState.map.setPaintProperty(id, property, colour);
  };
  recolour("ghm-background", "background-color", ART.tints.deep);
  for (const id of ["geometry--fill", "geometry--ice"]) recolour(id, "fill-color", groundColours());
  for (const name of ["region", "subregion", "nation", "province", "district"]) recolour(`borders--${name}s`, "line-color", ART.tints[name]);
  if (!loaded) return;
  showMarkColours();   // the light edge of names follows the land colour
  renewLegend();
}

// The colour choosers of the Custom scheme
export function buildCustomColours(element) {
  let colours = customColours();
  const inputs = new Map();
  const note = document.createElement("p");
  note.className = "ghm-custom-note";
  const save = () => game.settings.set(MODULE_ID, "customColours", JSON.stringify(Object.fromEntries(CUSTOM_KEYS.map((key) => [key, colours[key]]))));
  const showNote = () => {
    const names = { ...CUSTOM_COLOURS.terrain.colours, ...CUSTOM_COLOURS.roads.colours };
    const keys = Object.keys(names);
    const alike = [];
    keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => {
      const other = toLab(colours[b]);
      if (Math.hypot(...toLab(colours[a]).map((v, k) => v - other[k])) < 0.025) alike.push(localize("GHM.CustomColors.Pair", { first: localize(names[a]), second: localize(names[b]).toLowerCase() }));
    }));
    note.textContent = alike.length ? localize(alike.length > 4 ? "GHM.CustomColors.AlikeMore" : "GHM.CustomColors.Alike", { pairs: alike.slice(0, 4).join("; ") }) : "";
    note.hidden = !alike.length;
  };

  const start = document.createElement("label");
  start.className = "ghm-colour";
  const startSelect = document.createElement("select");
  startSelect.className = "ghm-custom-start";
  startSelect.add(new Option(localize("GHM.CustomColors.Choose"), ""));
  for (const [key, { label }] of Object.entries(BUILTIN_PALETTES)) startSelect.add(new Option(localize(label), key));
  startSelect.addEventListener("change", async () => {
    if (!startSelect.value) return;
    colours = schemeColours(startSelect.value);
    startSelect.value = "";
    for (const [key, input] of inputs) input.value = colours[key];
    showNote();
    showCustomColours(colours);
    await save();
  });
  start.append(`${localize("GHM.CustomColors.Copy")} `, startSelect);
  element.append(start, note);

  for (const { title, colours: group } of Object.values(CUSTOM_COLOURS)) {
    const heading = document.createElement("div");
    heading.className = "ghm-custom-title";
    heading.textContent = localize(title);
    const grid = document.createElement("div");
    grid.className = "ghm-custom-grid";
    for (const [key, name] of Object.entries(group)) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "color";
      input.dataset.colour = key;
      input.value = colours[key];
      input.addEventListener("input", () => {
        colours[key] = input.value;
        showCustomColours(colours);
      });
      input.addEventListener("change", async () => {
        colours[key] = input.value;
        showCustomColours(colours);
        showNote();
        await save();
      });
      inputs.set(key, input);
      label.append(input, ` ${localize(name)}`);
      grid.append(label);
    }
    element.append(heading, grid);
  }
  showNote();
}
