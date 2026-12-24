// Connects the module to Foundry: settings, buttons and the module's own functions for macros.

import { MODULE_ID } from "./constants.js";
import { GROUND_SWITCHES } from "./look/ground.js";
import { DEFAULT_STYLE } from "./look/palette.js";
import { offerMapData } from "./map-data.js";
import { rebuildMap } from "./map/rebuild.js";
import { mapState } from "./map/state.js";
import { closeMap, MapDataWindow, openMap } from "./map/window.js";
import { candidateIds, firstPoint, loadPlaceText, lookupPlaceEntry, resolvePlaceInfo } from "./marks/place-files.js";
import { buildScene, setSceneBackground, toggleMapLabels } from "./scene/scene.js";
import { defaultSceneFolder } from "./settings/options.js";
import { RestoreDefaults } from "./settings/restore-defaults.js";
import { localize, localizeHtml } from "./text.js";
import "./marks/canvas-hooks.js";

Hooks.once("init", () => {
  const add = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: !!data.name, ...data });
  // Shows a changed setting at once if the map is open
  const onChange = foundry.utils.debounce(() => {
    mapState.searchCache = null;
    rebuildMap();
  }, 200);

  /* Shown in Foundry's settings, in this order. What the map window or the export window has a control for is not repeated here. */
  add("hexOrientation", {
    name: "GHM.Settings.HexOrientation.Name", type: String, default: "pointy", onChange,
    hint: "GHM.Settings.HexOrientation.Hint",
    choices: { pointy: "GHM.Settings.HexOrientation.Pointy", flat: "GHM.Settings.HexOrientation.Flat" }
  });
  add("hexOffset", {
    name: "GHM.Settings.HexOffset.Name", type: String, default: "odd", onChange,
    hint: "GHM.Settings.HexOffset.Hint",
    // The saved values keep their old names, so saved settings still give the same layout
    choices: { odd: "GHM.Settings.HexOffset.Odd", even: "GHM.Settings.HexOffset.Even" }
  });
  add("sceneFolder", {
    name: "GHM.Settings.SceneFolder.Name", type: String, default: defaultSceneFolder(), filePicker: "folder"   // its hint is added below
  });
  add("supersample", {
    name: "GHM.Settings.Supersample.Name", type: Number, default: 2,
    hint: "GHM.Settings.Supersample.Hint",
    choices: { 1: "GHM.Settings.Supersample.Off", 1.5: "GHM.Settings.Supersample.Medium", 2: "GHM.Settings.Supersample.Full" }
  });
  game.settings.registerMenu(MODULE_ID, "mapData", {
    name: "GHM.Settings.MapData.Name", label: "GHM.Settings.MapData.Label", icon: "fa-solid fa-download", type: MapDataWindow, restricted: true,
    hint: "GHM.Settings.MapData.Hint"
  });
  game.settings.registerMenu(MODULE_ID, "restoreDefaults", {
    name: "GHM.Settings.RestoreDefaults.Name", label: "GHM.Settings.RestoreDefaults.Label", icon: "fa-solid fa-arrow-rotate-left", type: RestoreDefaults, restricted: true,
    hint: "GHM.Settings.RestoreDefaults.Hint"
  });
  add("dataOffered", { type: String, default: "" });   // the version of the map data the download was offered for
  /* In the terrain style window, which opens from the export window. They only count for finished hex maps. */
  add("terrainBlend", { type: String, default: "narrow" });
  add("symbolsOff", { type: Object, default: {} });
  add("symbolSizes", { type: Object, default: {} });
  add("mountainDensity", { type: Number, default: 1 });
  add("forestEdges", { type: String, default: "moderate" });
  add("narrowRanges", { type: String, default: "moderate" });
  add("roundPeaks", { type: Boolean, default: false });
  add("hatchPeaks", { type: Boolean, default: false });
  add("snowPeaks", { type: Boolean, default: true });
  add("shoreLines", { type: Boolean, default: true });
  add("shoreShadow", { type: Boolean, default: true });
  add("riverShadow", { type: Boolean, default: true });
  add("shoreCount", { type: Number, default: 3 });

  /* Set in the map window or the "Add to the map" window */
  add("exportIconScale", { type: Number, default: 1 });
  add("adjustLabels", { type: Boolean, default: false });
  add("exportTextScale", { type: Number, default: 1 });
  add("labelFont", { type: String, default: "Signika" });
  add("paperGrain", { type: Boolean, default: false });   // from before there were two kinds of grain
  add("grain", { type: String, default: "" });
  add("imageQuality", { type: Number, default: 0.9 });
  add("hexMiles", { type: Number, default: 12 });
  add("hexPixels", { type: Number, default: 200 });
  add("hexesWide", { type: Number, default: 20 });
  add("hexesHigh", { type: Number, default: 15 });
  add("timeIndex", { type: Number, default: 0 });
  add("mapStyle", { type: String, default: DEFAULT_STYLE });
  add("customColours", { type: String, default: "" });
  add("scatterSymbols", { type: Boolean, default: true });
  for (const { setting } of GROUND_SWITCHES) add(setting, { type: Boolean, default: true });
  add("pinColour", { type: String, default: "white" });
  add("labelColour", { type: String, default: "" });
  add("exportChoices", { type: String, default: "{}" });
  // Where the map window was last, and how large. Each browser keeps its own.
  add("windowPosition", { scope: "client", type: Object, default: {} });
});

// This hint names a folder, so it is put together once the texts are loaded
Hooks.once("i18nInit", () => {
  game.settings.settings.get(`${MODULE_ID}.sceneFolder`).hint = localize("GHM.Settings.SceneFolder.Hint", { folder: defaultSceneFolder() });
});

// A button in the Tiles tools that shows or hides the map labels layer (Game Master only)
Hooks.on("getSceneControlButtons", (controls) => {
  try {
    const layer = controls.tiles ?? controls.notes;
    if (!layer?.tools) return;
    layer.tools.ghmLabels = {
      name: "ghmLabels", title: "GHM.Common.ToggleLabels", icon: "fa-solid fa-font", button: true,
      visible: game.user.isGM, order: Object.keys(layer.tools).length, onChange: () => toggleMapLabels()
    };
  } catch (error) {
    console.warn("Golarion Hex Mapper | could not add the labels button:", error);
  }
});

Hooks.once("ready", () => {
  offerMapData(MapDataWindow);
  const mod = game.modules.get(MODULE_ID);
  mod.api = {
    // Checks whether the places in the map window can be found in the place information files
    checkData: async () => {
      if (!mapState.map) return "Open the map window first.";
      const text = await loadPlaceText();
      let features = mapState.map.querySourceFeatures("golarion", { sourceLayer: "locations" });
      if (!features.length) {
        // Nothing is loaded here, so look at the Inner Sea for a moment
        mapState.map.jumpTo({ center: [-7.9, 43.5], zoom: 6 });
        await new Promise((resolve) => { const timer = setTimeout(resolve, 15000); mapState.map.once("idle", () => { clearTimeout(timer); resolve(); }); });
        features = mapState.map.querySourceFeatures("golarion", { sourceLayer: "locations" });
      }
      const keys = text ? [...text.keys()] : [];
      const sources = { fid: [], id: [], featureId: [] };
      for (const feature of features) {
        for (const { source, value } of candidateIds(feature)) sources[source].push(value);
      }
      const summary = {};
      for (const [source, values] of Object.entries(sources)) {
        const unique = [...new Set(values)];
        summary[source] = {
          distinct: unique.length,
          foundInPlaceFiles: unique.filter((v) => lookupPlaceEntry(text, v) !== undefined).length,
          samples: unique.slice(0, 4)
        };
      }
      // For several places: the ids the map gives them, and the key the same place has in the files (found by name)
      const pairs = [];
      for (const feature of features) {
        if (pairs.length >= 8) break;
        const position = firstPoint(feature.geometry?.coordinates);
        if (!position || !text) continue;
        const info = await resolvePlaceInfo(text, { fid: NaN, ids: [], lon: position[0], lat: position[1], label: feature.properties?.label });
        if (info?.key === undefined) continue;
        pairs.push({
          name: info.name, keyInFiles: info.key,
          mapIds: Object.fromEntries(candidateIds(feature).map(({ source, value }) => [source, value])),
          anIdEqualsKey: candidateIds(feature).some(({ value }) => value === info.key)
        });
      }
      // Every property the places carry, with a few example values, so any id under another name shows up
      const names = {};
      for (const feature of features) {
        for (const [name, value] of Object.entries(feature.properties ?? {})) {
          const entry = (names[name] ??= { type: typeof value, examples: [] });
          if (entry.examples.length < 3 && !entry.examples.includes(String(value).slice(0, 40))) entry.examples.push(String(value).slice(0, 40));
        }
      }
      const result = {
        placeFilesLoaded: !!text, entriesInPlaceFiles: keys.length, placesInView: features.length,
        byKindOfId: summary, pairs: pairs.map((p) => ({ name: p.name, keyInFiles: p.keyInFiles, mapIds: p.mapIds, anIdEqualsKey: p.anIdEqualsKey })),
        samplePlaceFileKeys: keys.slice(0, 4), largestPlaceFileKey: keys.length ? Math.max(...keys) : null,
        propertiesOnPlaces: names,
        firstFeatureId: features[0] ? { value: String(features[0].id), type: typeof features[0].id } : null,
        firstPlaceProperties: features[0] ? { ...features[0].properties } : null
      };
      // One line of plain text, so it can be copied whole
      console.log("Golarion Hex Mapper | checkData: " + JSON.stringify(result, (key, value) => (typeof value === "bigint" ? Number(value) : value)));
      return result;
    },
    // Looks at the places the visible map window can see, to check that reading them works
    debugPlaces: () => {
      if (!mapState.map) return "Open the map window first.";
      const found = mapState.map.querySourceFeatures("golarion", { sourceLayer: "locations" });
      const first = found[0];
      const result = {
        placesInView: found.length,
        firstProperties: first ? { ...first.properties } : null,
        geometryType: first?.geometry?.type,
        coordinatesAreArray: Array.isArray(first?.geometry?.coordinates),
        layersUsingPlaces: (mapState.map.getStyle().layers ?? []).filter((l) => l["source-layer"] === "locations").map((l) => l.id)
      };
      console.log("Golarion Hex Mapper | debugPlaces:", result);
      return result;
    },
    toggleMapLabels,
    openMap,
    closeMap,
    // Attaches an already-saved image to an existing scene (by name or id)
    // Creates a scene from the last placed frame using an image you copied into Foundry's data folder yourself
    createSceneFromImage: async (name, imagePath) => {
      if (!mapState.lastFrame) throw new Error("Place the hex map frame in the map window first.");
      return buildScene(mapState.lastFrame, name, imagePath);
    },
    attachBackground: async (sceneNameOrId, imagePath) => {
      const scene = game.scenes.get(sceneNameOrId) ?? game.scenes.getName(sceneNameOrId);
      if (!scene) throw new Error(`No hex map found called "${sceneNameOrId}".`);
      await setSceneBackground(scene, imagePath);
      return scene;
    }
  };
  console.log("Golarion Hex Mapper | ready. Open the map with the Golarion Map button in the Scenes tab, or run: game.modules.get('golarion-hex-mapper').api.openMap()");
});

Hooks.on("renderSceneDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".ghm-open-button")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghm-open-button";
  button.innerHTML = `<i class="fa-solid fa-map"></i> ${localizeHtml("GHM.Common.OpenMap")}`;
  button.addEventListener("click", () => openMap());
  const target =
    root.querySelector(".header-actions") ??
    root.querySelector(".directory-header") ??
    root.querySelector("header");
  if (target) target.appendChild(button);
});
