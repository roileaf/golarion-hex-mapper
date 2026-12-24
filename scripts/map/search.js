// The search box.

import { MODULE_ID } from "../constants.js";
import { findMapData, readJson } from "../map-data.js";
import { mapState } from "./state.js";

// The search box and its results
export function setUpSearch(tools, { showSceneBar, setPick, showFrame, guard }) {
  const searchInput = mapState.panel.querySelector(".ghm-search");
  const resultsEl = mapState.panel.querySelector(".ghm-results");
  tools.addTopLeft(mapState.panel.querySelector(".ghm-search-box"));
  let searchTimer = null;
  let searches = 0;

  const loadSearch = async () => {
    if (mapState.searchCache) return mapState.searchCache;
    const data = await readJson((await findMapData()).search, {});
    if (!data) return null;   // not added yet
    const items = [];
    for (const group of data) {
      for (const entry of group.entries ?? []) {
        if (!entry.label || !entry.timed?.length) continue;
        items.push({ label: entry.label, lower: entry.label.toLowerCase(), category: group.category, timed: entry.timed });
      }
    }
    mapState.searchCache = items;
    return items;
  };

  // Picks the entry for the chosen era, and works out its box and centre
  const locate = (item) => {
    const era = Number(game.settings.get(MODULE_ID, "timeIndex"));
    const timed = item.timed.find((t) => t.timeIndex?.timeStart <= era && era < t.timeIndex?.timeEnd) ?? item.timed[0];
    const box = timed.bbox;
    if (!Array.isArray(box)) return null;
    if (box.length >= 4) return { box, centre: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] };
    return { box: null, centre: [box[0], box[1]] };
  };

  const goTo = (item) => {
    const place = locate(item);
    if (!place || !mapState.map) return;
    if (place.box) {
      mapState.map.fitBounds([[place.box[0], place.box[1]], [place.box[2], place.box[3]]], { padding: 40, maxZoom: 11, duration: 800 });
    } else {
      mapState.map.flyTo({ center: place.centre, zoom: Math.max(mapState.map.getZoom(), 8.5), duration: 800 });
    }
  };

  const runSearch = async () => {
    const own = ++searches;   // the list takes a moment to load, and someone may have typed on by then
    const text = searchInput.value.trim().toLowerCase();
    resultsEl.replaceChildren();
    if (text.length < 2) return;
    try {
      const items = await loadSearch();
      if (own !== searches) return;
      if (!items) {
        resultsEl.textContent = "The search list is missing. A Game Master can add it under Map Data in the module's settings.";
        return;
      }
      const starts = [];
      const contains = [];
      for (const item of items) {
        if (item.lower.startsWith(text)) starts.push(item);
        else if (item.lower.includes(text)) contains.push(item);
      }
      const found = [...starts, ...contains].slice(0, 15);
      if (!found.length) {
        resultsEl.textContent = "No matches.";
        return;
      }
      for (const item of found) {
        const row = document.createElement("div");
        row.className = "ghm-result";
        const go = document.createElement("button");
        go.type = "button";
        go.className = "ghm-result-go";
        go.append(item.label + " ");
        const tag = document.createElement("span");
        tag.className = "ghm-result-category";
        tag.textContent = item.category;
        go.append(tag);
        go.addEventListener("click", () => {
          resultsEl.replaceChildren();
          goTo(item);
        });
        const frameButton = document.createElement("button");
        frameButton.type = "button";
        frameButton.className = "ghm-result-frame";
        frameButton.textContent = "Frame";
        frameButton.title = "Go there and place the hex map frame";
        frameButton.addEventListener("click", () => {
          const place = locate(item);
          resultsEl.replaceChildren();
          showSceneBar(true);
          setPick(false);
          if (place) guard(() => showFrame(place.centre[0], place.centre[1], { fit: true }));
          mapState.map.getCanvas().focus();
        });
        row.append(go, frameButton);
        resultsEl.appendChild(row);
      }
    } catch (error) {
      console.error("Golarion Hex Mapper | search failed:", error);
      if (own === searches) resultsEl.textContent = "The search list could not be loaded. Check the connection to the server and try again.";
    }
  };
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 150);
  });
  searchInput.addEventListener("focus", () => { if (!resultsEl.childElementCount) runSearch(); });
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") resultsEl.querySelector(".ghm-result-go")?.click();
    else if (event.key === "Escape" && resultsEl.hasChildNodes()) {
      event.stopPropagation();
      resultsEl.replaceChildren();
    }
  });
  mapState.map.on("click", () => resultsEl.replaceChildren());
}
