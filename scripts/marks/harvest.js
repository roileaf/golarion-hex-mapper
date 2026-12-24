// Collects places and names from a hidden map.

import { MODULE_ID } from "../constants.js";
import { mapDocument, mapState } from "../map/state.js";
import { LABEL_SIZES } from "./categories.js";
import { candidateIds, firstPoint } from "./place-files.js";
import { dropHiddenMap, hiddenMap, NOT_NEEDED, waitFor } from "../render/hidden-map.js";
import { HARVESTED_SOURCE_LAYERS, harvestLayers } from "../render/tiles.js";

export function harvestLocations(helper, store) {
  const report = (harvestLocations.report ??= {
    calls: 0, rawSource: 0, rawRendered: 0, sample: null, error: null,
    rejected: { noPosition: 0, noId: 0, duplicate: 0 }
  });
  report.calls++;
  let features = [];
  try {
    features = helper.querySourceFeatures("golarion", { sourceLayer: "locations" }) ?? [];
  } catch (error) {
    report.error = String(error?.message ?? error);
    if (!harvestLocations.warned) console.warn("Golarion Hex Mapper | could not read the places from the map:", error);
    harvestLocations.warned = true;
  }
  report.rawSource += features.length;
  if (!features.length) {
    // A second way of asking, for whatever the hidden map has drawn
    try {
      features = helper.queryRenderedFeatures({ layers: ["ghm-harvest-locations"] }) ?? [];
      report.rawRendered += features.length;
    } catch (error) {
      report.error ??= String(error?.message ?? error);
    }
  }
  if (features.length && !report.sample) {
    let geometry = null;
    try { geometry = features[0].geometry; } catch (error) { report.error ??= String(error?.message ?? error); }
    report.sample = {
      keys: Object.keys(features[0].properties ?? {}).join(","),
      fid: String(features[0].properties?.fid), propertyId: String(features[0].properties?.id), featureId: String(features[0].id),
      geometryType: geometry?.type, coordinates: JSON.stringify(geometry?.coordinates, (k, v) => (typeof v === "bigint" ? Number(v) : v))?.slice(0, 60)
    };
  }
  for (const feature of features) {
    const properties = feature.properties ?? {};
    let geometry = null;
    try { geometry = feature.geometry; } catch (error) { /* counted below */ }
    const position = firstPoint(geometry?.coordinates);
    if (!position) {
      report.rejected.noPosition++;
      continue;
    }
    const rawId = properties.fid ?? properties.id ?? feature.id;
    let id;
    if (rawId !== undefined && rawId !== null && Number.isFinite(Number(rawId))) {
      id = Number(rawId);
    } else {
      report.rejected.noId++;
      id = `at:${position[0].toFixed(5)},${position[1].toFixed(5)}`;
    }
    if (store.has(id)) {
      report.rejected.duplicate++;
      continue;
    }
    store.set(id, {
      fid: id, ids: candidateIds(feature), icon: properties.icon ?? "", importance: Number(properties.pregroupMinzoom ?? 99),
      label: properties.label ?? null, lon: position[0], lat: position[1]
    });
  }
}

// Collects area and river names that a hidden map has loaded
export function harvestLabels(helper, store) {
  for (const [layer, category] of [["labels", "area"], ["line-labels", "river"]]) {
    let features;
    try {
      features = helper.querySourceFeatures("golarion", { sourceLayer: layer });
    } catch (error) {
      continue;
    }
    for (const feature of features) {
      const label = feature.properties?.label;
      const geometry = feature.geometry;
      if (!label || !geometry) continue;
      if (category === "area" && geometry.type === "Point") {
        const [lon, lat] = geometry.coordinates;
        const key = `area|${label}|${lon.toFixed(3)},${lat.toFixed(3)}`;
        if (!store.has(key)) store.set(key, { category, label, lon, lat, angle: Number(feature.properties.angle ?? 0), size: LABEL_SIZES.area });
      } else if (category === "river" && (geometry.type === "LineString" || geometry.type === "MultiLineString")) {
        const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
        for (const line of lines) {
          if (!line?.length) continue;
          const key = `river|${label}|${line[0][0].toFixed(4)},${line[0][1].toFixed(4)}|${line.length}`;
          if (!store.has(key)) store.set(key, { category, label, line });
        }
      }
    }
  }
}

// Nation, province and region names only exist in the map at low zoom, so look at them separately
export async function harvestRegionLabels(frame, store) {
  const layers = [["nation-labels", LABEL_SIZES.nation], ["province-labels", LABEL_SIZES.province], ["subregion-labels", LABEL_SIZES.subregion], ["region-labels", LABEL_SIZES.region]];
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-20000px;top:0;width:1024px;height:1024px;pointer-events:none;";
  mapDocument().body.appendChild(holder);   // a browser window that cannot be seen draws nothing
  let helper;
  try {
    helper = hiddenMap({
      container: holder,
      style: {
        version: 8, sources: mapState.baseStyle.sources,
        layers: [
          { id: "load-tiles", type: "fill", source: "golarion", "source-layer": "geometry", paint: { "fill-opacity": 0 } },
          ...harvestLayers(HARVESTED_SOURCE_LAYERS.filter(([layer]) => layers.some(([name]) => name === layer)))
        ]
      },
      center: [frame.centreLon, frame.centreLat], zoom: 5
    });
    await waitFor(helper, "load");
    const era = Number(game.settings.get(MODULE_ID, "timeIndex"));
    for (const [layer, size] of layers) {
      for (const feature of helper.querySourceFeatures("golarion", { sourceLayer: layer })) {
        const properties = feature.properties ?? {};
        if (!properties.label || feature.geometry?.type !== "Point") continue;
        if (properties.timeIndexStart !== undefined && properties.timeIndexStart > era) continue;
        if (properties.timeIndexEnd !== undefined && !(era < properties.timeIndexEnd)) continue;
        const [lon, lat] = feature.geometry.coordinates;
        const key = `region|${layer}|${properties.label}|${lon.toFixed(2)},${lat.toFixed(2)}`;
        if (!store.has(key)) store.set(key, { category: "region", label: properties.label, lon, lat, angle: 0, size });
      }
    }
  } catch (error) {
    if (error?.message !== NOT_NEEDED) console.warn("Golarion Hex Mapper | could not read the region names:", error);
  } finally {
    dropHiddenMap(helper);
    holder.remove();
  }
}
