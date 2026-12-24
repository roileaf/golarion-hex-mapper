// The kinds of places and labels.

// Capitals are a star in a ring, and both get the chosen colour
export const isCapital = (name) => name.includes("capital");
export const CAPITAL_SIZE = 1.25;   // how much larger capitals are than other places, on the map and as pins

export const PLACE_CATEGORIES = [
  { id: "pole", label: "GHM.Categories.Pole", tag: "GHM.CategoryTags.Pole" },
  { id: "capital", label: "GHM.Categories.Capital", tag: "GHM.CategoryTags.Capital" },
  { id: "city", label: "GHM.Categories.City", tag: "GHM.CategoryTags.City" },
  { id: "town", label: "GHM.Categories.Town", tag: "GHM.CategoryTags.Town" },
  { id: "site", label: "GHM.Categories.Site", tag: "GHM.CategoryTags.Site" },
  { id: "inside", label: "GHM.Categories.Inside", tag: "GHM.CategoryTags.Inside" }
];

// Labels that are not places: they can be added as text but have no pin
export const LABEL_CATEGORIES = [
  { id: "river", label: "GHM.Categories.River", tag: "GHM.CategoryTags.River" },
  { id: "area", label: "GHM.Categories.Area", tag: "GHM.CategoryTags.Area" },
  { id: "region", label: "GHM.Categories.Region", tag: "GHM.CategoryTags.Region" }
];

// Which group a place belongs to, from the icon the map uses for it
export function categoryOf(icon) {
  const name = String(icon ?? "");
  if (name.includes("capital")) return "capital";
  if (name === "city-major" || name === "city-large") return "city";
  if (name === "city-medium" || name === "city-small") return "town";
  return "site";
}

// How large each kind of name is next to the name of a town: the wiki map's own text sizes, where a town has 14
export const LABEL_SIZES = { area: 16 / 14, river: 16 / 14, province: 20 / 14, nation: 25 / 14, subregion: 25 / 14, region: 20 / 14 };

// The legend: the kinds of ground, borders and places on the map. Follows the chosen map style.
export const PLACE_KINDS = [["city-major-capital", "GHM.PlaceKinds.Capital"], ["city-major", "GHM.PlaceKinds.Settlement"], ["location-castle", "GHM.PlaceKinds.Castle"],
  ["location-castle-ruin", "GHM.PlaceKinds.RuinedCastle"], ["location-city-ruins", "GHM.PlaceKinds.RuinedSettlement"], ["location-temple", "GHM.PlaceKinds.Temple"],
  ["location-tower", "GHM.PlaceKinds.Tower"], ["location-manor-house", "GHM.PlaceKinds.Manor"], ["location-graveyard", "GHM.PlaceKinds.Graveyard"],
  ["location-mountain", "GHM.PlaceKinds.Mountain"], ["location-other", "GHM.PlaceKinds.Other"]];
