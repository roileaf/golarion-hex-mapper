// The kinds of ground in the map file and their colors.

import { MODULE_ID } from "../constants.js";
import { ART, mixColours } from "./palette.js";

// The map file colours its land shapes directly, with no terrain names. This table says which colour
// means which terrain. It was worked out from the map file: from the colour that lies under the names of woods, hills and so on.
export const WATER_COLOUR = "#8AB4F8";

export const TERRAINS = {
  "#BBE2C6": "forest",
  "#DED4B8": "mountains",
  "#EBE3CD": "hills",
  "#B7C5BC": "swamp",
  "#FFF7BE": "desert",
  // Ice is see-through white, so its colour depends on what is under it: land, hills, mountains, water, deep water
  "#FDFBF7": "ice",
  "#F9F7F2": "ice",
  "#F6F4ED": "ice",
  "#E1ECFD": "ice",
  "#DAE7FC": "ice"
};

export const ROAD_COLOUR = "#B99D5C";
export const BUILDING_COLOUR = "#789";
export const WALL_COLOUR = "#696969";
export const BRIDGE_COLOUR = "#A9A9A9";
const DARK_FEATURE_COLOUR = "#3b331d";   // a single feature with a colour of its own

// Parts of the ground that can be switched off
export const GROUND_SWITCHES = [
  { setting: "showRoads", label: "Roads", colours: [ROAD_COLOUR] },
  { setting: "showBuildings", label: "Buildings, city walls and bridges", colours: [BUILDING_COLOUR, WALL_COLOUR, BRIDGE_COLOUR] }
];

// The filter that leaves out what is switched off, or null when everything is shown
export function groundFilter() {
  const hidden = GROUND_SWITCHES.filter(({ setting }) => !game.settings.get(MODULE_ID, setting)).flatMap(({ colours }) => colours);
  return hidden.length ? ["!", ["in", ["get", "color"], ["literal", hidden]]] : null;
}

export const withGroundFilter = ({ filter, ...layer }) => (groundFilter() ? { ...layer, filter: groundFilter() } : layer);

// What each colour in the map file looks like in a drawn style
function groundTints() {
  const { tints, land, ink } = ART;
  return {
    [WATER_COLOUR]: ART.water,
    ...Object.fromEntries(Object.entries(TERRAINS).map(([colour, terrain]) => [colour, tints[terrain] ?? land])),
    [ROAD_COLOUR]: tints.road, [BUILDING_COLOUR]: tints.building, [WALL_COLOUR]: tints.wall, [BRIDGE_COLOUR]: tints.bridge,
    [DARK_FEATURE_COLOUR]: mixColours(land, ink, 0.8),
    ...(ART.wiki ? Object.fromEntries(Object.keys(TERRAINS).map((colour) => [colour, colour])) : {})
  };
}

// The same for the map's fill layer
export const groundColours = () => ["match", ["get", "color"], ...Object.entries(groundTints()).flat(), ART.land];
