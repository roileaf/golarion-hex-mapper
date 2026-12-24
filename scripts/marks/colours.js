// The colors of pins and labels.

import { MODULE_ID } from "../constants.js";
import { ART, mixColours } from "../look/palette.js";

// Colours to choose from for pins and labels, under Map Color Style. They count for the map window and for new scenes.
// The red is dark enough for Foundry to give the text a light outline.
export const RED = "#981a1d";
export const PIN_RED = "#b81e22";   // brighter, as the icons are small and have black outlines
export const BLACK = "#000000";
export const PIN_COLOURS = { white: "GHM.Colors.White", black: "GHM.Colors.Black", red: "GHM.Colors.Red" };
export const LABEL_COLOURS = { black: "GHM.Colors.Black", white: "GHM.Colors.White", red: "GHM.Colors.Red" };
export const pinColour = () => ({ red: PIN_RED, black: BLACK })[game.settings.get(MODULE_ID, "pinColour")] ?? "#ffffff";

// Until a label colour is chosen, names are white in the Wiki scheme, as on the wiki, and black in the others
export const labelChoice = () => {
  const choice = game.settings.get(MODULE_ID, "labelColour");
  return LABEL_COLOURS[choice] ? choice : ART.wiki ? "white" : "black";
};

const lightHalo = () => mixColours(ART.halo, "#ffffff", 0.5);

// The colour of label drawings in a scene, with the colour of their outline if it is not Foundry's own
export function sceneLabelLook() {
  const choice = labelChoice();
  return choice === "white" ? { colour: "#ffffff" } : { colour: choice === "red" ? RED : BLACK, halo: lightHalo() };
}

// The colours of names in the map window. White in the Wiki scheme means the wiki's own colours, which are nearly all white.
export function labelPaint(paint) {
  const choice = labelChoice();
  if (choice === "white" && ART.wiki) return paint;
  const width = paint["text-halo-width"];
  return {
    ...paint, "text-color": { white: "#ffffff", black: BLACK, red: RED }[choice], "text-halo-color": choice === "white" ? "#1c1c1c" : lightHalo(),
    "text-halo-width": typeof width === "number" ? Math.max(1.5, width) : width
  };
}

// Which icon the map window shows for a place; all but white ones are made by installIcons, and white capitals too
export const placeIconImage = () => {
  const colour = pinColour();
  if (colour === "#ffffff") return ["case", ["in", "capital", ["get", "icon"]], ["concat", "ghm-white-", ["get", "icon"]], ["get", "icon"]];
  return ["concat", colour === BLACK ? "ghm-black-" : "ghm-red-", ["get", "icon"]];
};
