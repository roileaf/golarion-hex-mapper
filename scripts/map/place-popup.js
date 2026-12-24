// The details of a place that is clicked.

import { maplibregl } from "./library.js";
import { mapState } from "./state.js";
import { candidateIds, firstPoint, loadPlaceText, placeTextCache, resolvePlaceInfo } from "../marks/place-files.js";
import { safeHtmlFragment } from "../marks/wiki-text.js";

// The details shown in a bubble when a place is clicked in the map window
async function placePopupContent(feature) {
  const properties = feature.properties ?? {};
  const text = await loadPlaceText();
  const position = firstPoint(feature.geometry?.coordinates);
  const info = text ? await resolvePlaceInfo(text, { fid: properties.fid, ids: candidateIds(feature), lon: position?.[0] ?? 0, lat: position?.[1] ?? 0, label: properties.label }) : null;
  const wrapper = document.createElement("div");
  wrapper.className = "ghm-popup-body";
  const title = document.createElement("h3");
  title.textContent = info?.name || properties.label || "Unnamed place";
  wrapper.appendChild(title);
  if (info?.link) {
    const paragraph = document.createElement("p");
    const link = document.createElement("a");
    link.href = info.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open wiki article";
    paragraph.appendChild(link);
    wrapper.appendChild(paragraph);
  }
  if (info?.isGroup) wrapper.appendChild(safeHtmlFragment(info.members));
  else if (info?.description) wrapper.appendChild(safeHtmlFragment(info.description));
  if (!info || (!info.link && !info.description && !info.isGroup)) {
    const note = document.createElement("p");
    if (!text) {
      note.textContent = "The files with names and descriptions are missing, so no wiki details are available. A Game Master can add them under Map Data in the module's settings.";
    } else if (!info && placeTextCache?.failed) {
      note.textContent = "The details of this place could not be loaded. Click it again in a moment to try once more.";
    } else if (!info) {
      note.textContent = `This place (ID ${properties.fid}) is not in the place information files. If this happens for most places, the files with names and descriptions are probably from another version than the map. A Game Master can check them under Map Data in the module's settings.`;
    } else {
      note.textContent = "The wiki has no article for this place.";
    }
    wrapper.appendChild(note);
  }
  return wrapper;
}

// The bubble with the details of a place
export function setUpPlacePopup(placeLayerIds) {
  // Click a place to see its name, description and a link to its wiki article in a bubble
  const popup = new maplibregl.Popup({ maxWidth: "320px" });
  if (placeLayerIds.length) {
    for (const id of placeLayerIds) {
      mapState.map.on("mouseenter", id, () => {
        if (!mapState.map.getCanvas().style.cursor) mapState.map.getCanvas().style.cursor = "pointer";
      });
      mapState.map.on("mouseleave", id, () => {
        if (mapState.map.getCanvas().style.cursor === "pointer") mapState.map.getCanvas().style.cursor = "";
      });
    }
    mapState.map.on("click", async (event) => {
      const cursor = mapState.map.getCanvas().style.cursor;
      if (cursor === "crosshair" || cursor === "grabbing") return;   // another tool is in use
      const box = [[event.point.x - 10, event.point.y - 10], [event.point.x + 10, event.point.y + 10]];
      const hits = mapState.map.queryRenderedFeatures(box, { layers: placeLayerIds.filter((id) => mapState.map.getLayer(id)) });
      let nearest = null;
      let nearestDistance = Infinity;
      for (const feature of hits) {
        if (feature.geometry?.type !== "Point") continue;
        const point = mapState.map.project(feature.geometry.coordinates);
        const distance = Math.hypot(point.x - event.point.x, point.y - event.point.y);
        if (distance < nearestDistance) {
          nearest = feature;
          nearestDistance = distance;
        }
      }
      if (!nearest) return;
      try {
        const content = document.createElement("div");
        content.className = "ghm-place";
        content.append(await placePopupContent(nearest));
        if (mapState.map) popup.setLngLat(nearest.geometry.coordinates).setDOMContent(content).addTo(mapState.map);
      } catch (error) {
        console.warn("Golarion Hex Mapper | could not show the place:", error);
      }
    });
  }
}
