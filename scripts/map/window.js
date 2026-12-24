// The map window, and the window for its data.

import { MODULE_ID } from "../constants.js";
import { createMapDataWindow, findMapData, openMapDataWindow } from "../map-data.js";
import { buildMap } from "./build.js";
import { loadMapLibrary, maplibregl } from "./library.js";
import { rebuildMap } from "./rebuild.js";
import { isMakingScene, mapState, windowState } from "./state.js";
import { forgetPlaceFiles } from "../marks/place-files.js";
import { defaultSceneName } from "../settings/options.js";
import { localizeHtml, notify } from "../text.js";

// When map data was added: forget what was read from the old files, and show the map
export const MapDataWindow = createMapDataWindow((open) => {
  mapState.searchCache = null;
  forgetPlaceFiles();
  if (open) openMap();
  else rebuildMap();
});

// Takes the map out of the window. The view is kept for the next time.
function clearMap() {
  if (mapState.resizeObserver) {
    mapState.resizeObserver.disconnect();
    mapState.resizeObserver = null;
  }
  if (mapState.map) {
    mapState.lastView = { center: mapState.map.getCenter().toArray(), zoom: mapState.map.getZoom(), bearing: mapState.map.getBearing() };
    mapState.map.remove();
    mapState.map = null;
  }
  mapState.panel = null;
}

// The map window: an ordinary Foundry window with the map as its content. Rendering it again builds a new map in the
// same window, which is how a change of color scheme is shown.
class MapWindow extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "golarion-hex-mapper",
    classes: ["ghm-window"],
    window: { title: "GHM.Map.Title", icon: "fa-solid fa-map", resizable: true },
    position: { width: 960, height: 640 }
  };

  built = null;   // settles once the map is set up

  // In a window of its own and back. The map listens to the browser window it was built in, so it is built again there.
  // Not while a scene is being made: that is drawn in the same browser window.
  _canDetach() {
    return super._canDetach() && !isMakingScene();
  }

  _canAttach() {
    return super._canAttach() && !isMakingScene();
  }

  _onDetach(...documents) {
    super._onDetach(...documents);
    rebuildMap();
  }

  _onAttach(...documents) {
    super._onAttach(...documents);
    rebuildMap();
  }

  async _renderHTML() {
    const body = document.createElement("div");
    body.className = "ghm-body";
    body.innerHTML = mapWindowHtml();
    return body;
  }

  _replaceHTML(body, content) {
    clearMap();
    content.replaceChildren(body);
    mapState.panel = body;
  }

  // Not waited for: Foundry places the window only after this
  async _onRender(context, options) {
    await super._onRender(context, options);
    this.built = buildMap();
  }

  _onPosition(position) {
    super._onPosition(position);
    this.#keepPosition();
  }

  #keepPosition = foundry.utils.debounce(() => {
    if (this.window.windowId) return;   // the place inside its own browser window says nothing
    const { left, top, width, height } = this.position;
    if ([left, top, width, height].every(Number.isFinite)) game.settings.set(MODULE_ID, "windowPosition", { left, top, width, height });
  }, 400);

  // Escape closes all windows, but not this one while it is making a scene
  async close(options = {}) {
    if (options.closeKey && isMakingScene()) return this;
    return super.close(options);
  }

  // Before the closing animation, which hides the content anyway and is smoother without a map being drawn
  async _preClose(options) {
    await super._preClose(options);
    mapState.making?.leave();
    clearMap();
    windowState.stylePanel = false;
  }
}

export async function closeMap() {
  await mapState.mapWindow?.close();
}

export async function openMap() {
  let data;
  try {
    data = await findMapData();
  } catch (error) {
    console.error("Golarion Hex Mapper | could not find out whether the map data is there:", error);
    notify("error", "GHM.Errors.NoServer");
    return;
  }
  if (!data) {
    if (game.user.isGM) await openMapDataWindow(MapDataWindow);
    else notify("warn", "GHM.Errors.NoMapData");
    return;
  }
  try {
    await loadMapLibrary();
  } catch (error) {
    console.error("Golarion Hex Mapper | could not load MapLibre:", error);
  }
  if (!maplibregl || typeof pmtiles === "undefined") {
    notify("error", "GHM.Errors.NoLibrary");
    return;
  }

  mapState.mapWindow ??= new MapWindow({ position: { ...game.settings.get(MODULE_ID, "windowPosition") } });   // Foundry keeps it on the screen
  if (mapState.mapWindow.rendered) {   // already open: restore it if minimized, and bring it to the front
    await mapState.mapWindow.maximize();
    mapState.mapWindow.bringToFront();
    return;
  }
  await mapState.mapWindow.render({ force: true });
  await mapState.mapWindow.built;
}

const mapWindowHtml = () => `
  <div class="ghm-map"></div>
  <div class="ghm-message">${localizeHtml("GHM.Map.Loading")}</div>
  <div class="ghm-search-box ghm-light maplibregl-ctrl">
    <input type="search" class="ghm-search" placeholder="${localizeHtml("GHM.Map.SearchPlaceholder")}" autocomplete="off" aria-label="${localizeHtml("GHM.Map.Search")}">
    <div class="ghm-results"></div>
  </div>
  <div class="ghm-style-panel ghm-float ghm-light" hidden>
    <div class="ghm-legend-header">${localizeHtml("GHM.Map.StyleTitle")}<button type="button" class="ghm-legend-close" aria-label="${localizeHtml("GHM.Map.StyleClose")}">&times;</button></div>
    <select class="ghm-style" aria-label="${localizeHtml("GHM.Map.StyleTitle")}"></select>
    <div class="ghm-custom" hidden></div>
    <div class="ghm-legend-title">${localizeHtml("GHM.Common.PinsAndLabels")}</div>
    <label class="ghm-colour">${localizeHtml("GHM.Map.Pins")} <select data-setting="pinColour"></select></label>
    <label class="ghm-colour">${localizeHtml("GHM.Map.Labels")} <select data-setting="labelColour"></select></label>
    <div class="ghm-legend-title">${localizeHtml("GHM.Map.Show")}</div>
    <div class="ghm-layers"></div>
  </div>
  <div class="ghm-scene-bar ghm-light" hidden>
    <div class="ghm-scene-row">
      <button type="button" class="ghm-pick" aria-pressed="false">${localizeHtml("GHM.Map.PlaceFrame")}</button>
      <span class="ghm-size">
        <input type="number" class="ghm-hexes-wide" min="1" max="400" step="1" aria-label="${localizeHtml("GHM.Map.HexesWide")}">
        &times;
        <input type="number" class="ghm-hexes-high" min="1" max="400" step="1" aria-label="${localizeHtml("GHM.Map.HexesHigh")}">
        ${localizeHtml("GHM.Map.Hexes")}
      </span>
      <span class="ghm-size" title="${localizeHtml("GHM.Map.HexSizeHint")}">
        ${localizeHtml("GHM.Map.HexSize")}
        <input type="number" class="ghm-hex-miles" min="0.1" max="500" step="any" aria-label="${localizeHtml("GHM.Map.HexSizeLabel")}">
        ${localizeHtml("GHM.Map.Miles")}
      </span>
      <input type="text" class="ghm-scene-name" placeholder="${localizeHtml("GHM.Map.NamePlaceholder")}" title="${localizeHtml("GHM.Map.NameHint", { name: defaultSceneName() })}" aria-label="${localizeHtml("GHM.Map.Name")}">
      <button type="button" class="ghm-create">${localizeHtml("GHM.Common.CreateHexMap")}</button>
      <button type="button" class="ghm-legend-close ghm-bar-close" aria-label="${localizeHtml("GHM.Map.CloseBar")}">&times;</button>
    </div>
    <div class="ghm-scene-row ghm-scene-notes">
      <span class="ghm-frame-info"></span>
      <button type="button" class="ghm-frame-clear">${localizeHtml("GHM.Map.RemoveFrame")}</button>
    </div>
    <div class="ghm-progress" role="status"></div>
  </div>`;
