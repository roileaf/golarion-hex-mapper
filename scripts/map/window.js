// The map window, and the window for its data.

import { MODULE_ID } from "../constants.js";
import { createMapDataWindow, findMapData, openMapDataWindow } from "../map-data.js";
import { buildMap } from "./build.js";
import { loadMapLibrary, maplibregl } from "./library.js";
import { rebuildMap } from "./rebuild.js";
import { isMakingScene, mapState, windowState } from "./state.js";
import { forgetPlaceFiles } from "../marks/place-files.js";
import { DEFAULT_SCENE_NAME } from "../settings/options.js";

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
    window: { title: "Golarion Map", icon: "fa-solid fa-map", resizable: true },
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
    body.innerHTML = MAP_WINDOW_HTML;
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
    ui.notifications.error("Golarion Hex Mapper: the server did not answer, so the map cannot be opened. Check the connection and try again.");
    return;
  }
  if (!data) {
    if (game.user.isGM) await openMapDataWindow(MapDataWindow);
    else ui.notifications.warn("Golarion Hex Mapper: the map data is not installed yet. A Game Master can add it.");
    return;
  }
  try {
    await loadMapLibrary();
  } catch (error) {
    console.error("Golarion Hex Mapper | could not load MapLibre:", error);
  }
  if (!maplibregl || typeof pmtiles === "undefined") {
    ui.notifications.error(
      "Golarion Hex Mapper: the MapLibre or PMTiles library did not load. Check the files in the module's lib folder."
    );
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

const MAP_WINDOW_HTML = `
  <div class="ghm-map"></div>
  <div class="ghm-message">Loading map data...</div>
  <div class="ghm-search-box ghm-light maplibregl-ctrl">
    <input type="search" class="ghm-search" placeholder="Search places..." autocomplete="off" aria-label="Search places">
    <div class="ghm-results"></div>
  </div>
  <div class="ghm-style-panel ghm-float ghm-light" hidden>
    <div class="ghm-legend-header">Map Color Style<button type="button" class="ghm-legend-close" aria-label="Close map color style">&times;</button></div>
    <select class="ghm-style" aria-label="Map Color Style"></select>
    <div class="ghm-custom" hidden></div>
    <div class="ghm-legend-title">Pins and labels</div>
    <label class="ghm-colour">Pins <select data-setting="pinColour"></select></label>
    <label class="ghm-colour">Labels <select data-setting="labelColour"></select></label>
    <div class="ghm-legend-title">Show on the map</div>
    <div class="ghm-layers"></div>
  </div>
  <div class="ghm-scene-bar ghm-light" hidden>
    <div class="ghm-scene-row">
      <button type="button" class="ghm-pick" aria-pressed="false">Place frame</button>
      <span class="ghm-size">
        <input type="number" class="ghm-hexes-wide" min="1" max="400" step="1" aria-label="Hexes wide">
        &times;
        <input type="number" class="ghm-hexes-high" min="1" max="400" step="1" aria-label="Hexes high">
        hexes
      </span>
      <span class="ghm-size" title="How far across one hex is, from flat side to flat side">
        Hex size
        <input type="number" class="ghm-hex-miles" min="0.1" max="500" step="any" aria-label="Hex size in miles">
        miles
      </span>
      <input type="text" class="ghm-scene-name" placeholder="Enter a name for the hex map" title="Without a name it is called ${DEFAULT_SCENE_NAME}" aria-label="Hex map name">
      <button type="button" class="ghm-create">Create Hex Map</button>
      <button type="button" class="ghm-legend-close ghm-bar-close" aria-label="Close hex map tools">&times;</button>
    </div>
    <div class="ghm-scene-row ghm-scene-notes">
      <span class="ghm-frame-info"></span>
      <button type="button" class="ghm-frame-clear">Remove frame</button>
    </div>
    <div class="ghm-progress" role="status"></div>
  </div>`;
