// The panel Map Color Style.

import { MODULE_ID } from "../constants.js";
import { BUILTIN_PALETTES, chosenStyle, listStyleFiles, schemeColours } from "../look/palette.js";
import { buildCustomColours } from "./custom-colours.js";
import { showMarkColours } from "./mark-colours.js";
import { rebuildMap } from "./rebuild.js";
import { mapState } from "./state.js";
import { LABEL_COLOURS, labelChoice, PIN_COLOURS } from "../marks/colours.js";
import { localize } from "../text.js";

// The choices under Map Color Style
export function setUpStylePanel() {
  // Style list: built-in styles plus any Watabou style files saved in the module's styles folder
  const styleSelect = mapState.panel.querySelector(".ghm-style");
  (async () => {
    const options = [...Object.entries(BUILTIN_PALETTES).map(([key, { label }]) => [key, localize(label)]), ["custom", localize("GHM.Schemes.Custom")]];
    for (const file of await listStyleFiles()) options.push([file.value, localize("GHM.Schemes.File", { name: file.label })]);
    const current = chosenStyle();
    for (const [value, label] of options) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = value === current;
      styleSelect.appendChild(option);
    }
  })();
  for (const [setting, choices] of [["pinColour", PIN_COLOURS], ["labelColour", LABEL_COLOURS]]) {
    const select = mapState.panel.querySelector(`select[data-setting=${setting}]`);
    const current = setting === "labelColour" ? labelChoice() : game.settings.get(MODULE_ID, setting);
    for (const [value, label] of Object.entries(choices)) select.add(new Option(localize(label), value, false, value === current));
    select.addEventListener("change", async () => {
      await game.settings.set(MODULE_ID, setting, select.value);
      showMarkColours();
    });
  }
  if (chosenStyle() === "custom") {
    const customEl = mapState.panel.querySelector(".ghm-custom");
    buildCustomColours(customEl);
    customEl.hidden = false;
  }
  // These choices are settings of the world. Foundry does not let players change them, so they cannot be used then.
  if (!game.user.can("SETTINGS_MODIFY")) {
    const only = localize("GHM.Map.OnlyGmControl");
    for (const control of mapState.panel.querySelectorAll(".ghm-style, .ghm-custom input, .ghm-custom select, [data-setting], .ghm-size input")) {
      control.disabled = true;
      const whole = control.closest("label, .ghm-size") ?? control;
      whole.title = only;
      whole.classList.add("ghm-locked");
    }
    const note = document.createElement("p");
    note.className = "ghm-custom-note";
    note.textContent = localize("GHM.Map.OnlyGmNote");
    mapState.panel.querySelector(".ghm-style").before(note);
  }
  styleSelect.addEventListener("change", async () => {
    // The first time, a custom scheme starts as a copy of the scheme that was in use
    if (styleSelect.value === "custom" && !game.settings.get(MODULE_ID, "customColours")) {
      await game.settings.set(MODULE_ID, "customColours", JSON.stringify(schemeColours(chosenStyle())));
    }
    await game.settings.set(MODULE_ID, "mapStyle", styleSelect.value);
    rebuildMap();
  });
}
