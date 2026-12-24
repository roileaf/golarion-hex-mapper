// The kinds of places and labels.

// Capitals are a star in a ring, and both get the chosen colour
export const isCapital = (name) => name.includes("capital");
export const CAPITAL_SIZE = 1.25;   // how much larger capitals are than other places, on the map and as pins

export const PLACE_CATEGORIES = [
  { id: "pole", label: "North and south poles" },
  { id: "capital", label: "Capitals" },
  { id: "city", label: "Cities" },
  { id: "town", label: "Towns and villages" },
  { id: "site", label: "Other places and sites" },
  { id: "inside", label: "Places inside towns and cities" }
];

// Labels that are not places: they can be added as text but have no pin
export const LABEL_CATEGORIES = [
  { id: "river", label: "River labels" },
  { id: "area", label: "Forests, mountains, seas and other areas" },
  { id: "region", label: "Nations, provinces and regions" }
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
export const PLACE_KINDS = [["city-major-capital", "Capital"], ["city-major", "City, town or village"], ["location-castle", "Castle or fort"],
  ["location-castle-ruin", "Ruined castle"], ["location-city-ruins", "Ruined settlement"], ["location-temple", "Temple"],
  ["location-tower", "Tower"], ["location-manor-house", "Manor or house"], ["location-graveyard", "Graveyard"],
  ["location-mountain", "Mountain"], ["location-other", "Other place"]];
