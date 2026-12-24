// Names of towns that the map file itself has no label for.

import { ART } from "../look/palette.js";
import { stylePaints } from "./mark-colours.js";
import { mapState } from "./state.js";
import { PLACE_NAME_ZOOM } from "./style.js";
import { categoryOf } from "../marks/categories.js";
import { labelPaint } from "../marks/colours.js";
import { firstPoint, loadPlaceText, lookupPlaceEntry } from "../marks/place-files.js";
import { parsePlaceEntry } from "../marks/wiki-text.js";

// The map data only names towns and cities when zoomed well in. This adds their names earlier, from the
// place-information files, so they can be read while choosing a frame.
export function showSettlementNames(mapInstance) {
  const SOURCE = "ghm-settlements";
  let shown = "";
  const update = async () => {
    try {
      const text = await loadPlaceText();
      if (!text || mapInstance !== mapState.map || !mapInstance.isStyleLoaded()) return;
      const zoom = mapInstance.getZoom();
      const found = new Map();
      if (zoom >= 5) {
        for (const feature of mapInstance.querySourceFeatures("golarion", { sourceLayer: "locations" })) {
          const properties = feature.properties ?? {};
          const category = categoryOf(properties.icon);
          if (category === "site" || (category === "town" && zoom < 6)) continue;
          if (properties.label && zoom >= Number(properties.pregroupMinzoom ?? 0) + PLACE_NAME_ZOOM) continue;   // the map names it already
          const entry = lookupPlaceEntry(text, properties.fid);
          const position = firstPoint(feature.geometry?.coordinates);
          const name = entry === undefined ? "" : parsePlaceEntry(entry).name;
          if (!name || !position) continue;
          found.set(properties.fid, {
            type: "Feature", geometry: { type: "Point", coordinates: position },
            properties: { name, rank: { capital: 0, city: 1, town: 2 }[category] }
          });
        }
      }
      const key = [...found.keys()].sort().join();
      if (key === shown && mapInstance.getSource(SOURCE)) return;
      shown = key;
      const data = { type: "FeatureCollection", features: [...found.values()] };
      if (mapInstance.getSource(SOURCE)) {
        mapInstance.getSource(SOURCE).setData(data);
        return;
      }
      mapInstance.addSource(SOURCE, { type: "geojson", data });
      const paint = !ART.wiki
        ? { "text-color": ART.text, "text-halo-color": ART.halo, "text-halo-width": 1.5 }
        : { "text-color": "#ffffff", "text-halo-color": "#141414", "text-halo-width": 1 };
      stylePaints.set("ghm-settlements--names", paint);
      mapInstance.addLayer({
        id: "ghm-settlements--names", type: "symbol", source: SOURCE,
        layout: {
          "text-field": ["get", "name"], "text-font": ["NotoSans-Medium"], "text-size": 14,
          "text-variable-anchor": ["left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"],
          "text-radial-offset": 0.6, "text-justify": "auto", "text-padding": 1,
          "symbol-sort-key": ["get", "rank"]
        },
        paint: labelPaint(paint)
      }, mapInstance.getLayer("locations--labels") ? "locations--labels" : undefined);   // the wiki's own names get the space first
    } catch (error) {
      console.warn("Golarion Hex Mapper | could not add the town names:", error);
    }
  };
  mapInstance.on("idle", update);
}
