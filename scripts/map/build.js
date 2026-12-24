// Builds the map and all its tools in the window.

import { MODULE_ID } from "../constants.js";
import { resolveLook, setArt } from "../look/palette.js";
import { findMapData } from "../map-data.js";
import { addMapControls } from "./controls.js";
import { setUpFrameMoving, setUpFrameSize, setUpPickingAndMeasuring } from "./frame-tools.js";
import { createFrameView } from "./frame-view.js";
import { polarLimits, viewProjection, watchPoles } from "./globe.js";
import { addLayerSwitches } from "./layer-switches.js";
import { maplibregl } from "./library.js";
import { setUpPlacePopup } from "./place-popup.js";
import { setUpCreating, setUpSceneBar } from "./scene-bar.js";
import { setUpSearch } from "./search.js";
import { showSettlementNames } from "./settlement-names.js";
import { mapDocument, mapState, windowState } from "./state.js";
import { setUpStylePanel } from "./style-panel.js";
import { buildBaseStyle } from "./style.js";
import { installIcons } from "../marks/icons.js";
import { limitConcurrency, markMissingTiles, unpackMapData, wikiAssetsAvailable } from "../render/tiles.js";

// Sets up the map and all its controls in the window's content
export async function buildMap() {
  const body = mapState.panel;
  const layersEl = mapState.panel.querySelector(".ghm-layers");
  const mapEl = mapState.panel.querySelector(".ghm-map");
  const messageEl = mapState.panel.querySelector(".ghm-message");

  try {
    const { source } = await findMapData();

    // Teach MapLibre how to read the .pmtiles file
    const archive = new pmtiles.PMTiles(source, undefined, unpackMapData);
    const url = archive.source.getKey();
    // Newer map files leave out tiles that add no detail. Reporting those as missing,
    // with "sparse" set on the map source, makes MapLibre use the less detailed tile above.
    const protocol = new pmtiles.Protocol({ errorOnMissingTile: true });
    protocol.add(archive);
    try { maplibregl.removeProtocol("pmtiles"); } catch (e) { /* not registered yet */ }
    maplibregl.addProtocol("pmtiles", limitConcurrency(markMissingTiles(protocol.tile.bind(protocol)), 8));

    const header = await archive.getHeader();
    const meta = await archive.getMetadata();
    console.log("Golarion Hex Mapper | PMTiles header:", header);
    console.log("Golarion Hex Mapper | PMTiles metadata:", meta);

    const spriteUrl = new URL(foundry.utils.getRoute(`modules/${MODULE_ID}/sprites/sprites`), window.location.origin).href;
    const fontsBase = new URL(foundry.utils.getRoute(`modules/${MODULE_ID}/fonts`), window.location.origin).href;
    const assets = await wikiAssetsAvailable(`${spriteUrl}.json`, `${fontsBase}/NotoSans-Medium/0-255.pbf`);
    const look = await resolveLook();
    if (mapState.panel !== body) return;   // closed or rebuilt in the meantime
    setArt(look);

    const { layerIds, drawnLayers, placeLayerIds } = buildBaseStyle({ header, meta, url, assets, spriteUrl, fontsBase, layersEl });
    mapState.map = new maplibregl.Map({
      container: mapEl,
      style: { ...JSON.parse(JSON.stringify(mapState.baseStyle)), projection: viewProjection(), sky: { "atmosphere-blend": 0.6 } },
      transformConstrain: mapState.nearPole ? polarLimits : null,
      // Starts with the Inner Sea in the middle
      center: mapState.lastView?.center ?? [-4, 34],
      zoom: mapState.lastView?.zoom ?? 4.4,
      bearing: mapState.lastView?.bearing ?? 0,
      pixelRatio: Math.max(mapDocument().defaultView.devicePixelRatio || 1, 2),
      attributionControl: false,
      // No turning or tilting by accident with the right mouse button, two fingers or the keyboard
      dragRotate: false, pitchWithRotate: false, touchPitch: false
    });
    mapState.map.touchZoomRotate.disableRotation();
    mapState.map.keyboard.disableRotation();
    mapState.lastView = null;
    installIcons(mapState.map);
    mapState.map.on("moveend", () => { if (mapState.map.style?._loaded) watchPoles(mapState.map); });
    if (assets.fonts) showSettlementNames(mapState.map);
    const tools = addMapControls(mapState.map, assets.sprites, mapState.panel);
    messageEl.hidden = true;
    mapState.map.on("error", (e) => console.warn("Golarion Hex Mapper | map warning:", e?.error ?? e));

    addLayerSwitches(layersEl, { layerIds, drawnLayers });

    // What the mouse is doing on the map, shared by the tools below
    const modes = { picking: false, measuring: false, drag: null };
    const frameView = createFrameView(mapEl, modes);
    const { showFrame, showFrameInfo, guard } = frameView;
    setUpFrameSize(frameView);
    const { setPick, restingCursor } = setUpPickingAndMeasuring(modes, frameView);
    const showSceneBar = setUpSceneBar(tools, setPick);
    setUpFrameMoving(modes, frameView, restingCursor);
    if (mapState.lastFrame) mapState.map.once("load", () => guard(() => showFrame(mapState.lastFrame.centreLon, mapState.lastFrame.centreLat)));

    setUpStylePanel();
    setUpPlacePopup(placeLayerIds);
    setUpSearch(tools, { showSceneBar, setPick, showFrame, guard });
    setUpCreating(body, showFrameInfo);

    const sceneBar = mapState.panel.querySelector(".ghm-scene-bar");
    // Keep the map sized to its window when the window is resized, and the scale above the scene bar
    mapState.resizeObserver = new (mapDocument().defaultView.ResizeObserver)(() => {
      if (!mapEl.clientWidth || !mapEl.clientHeight) return;   // minimized
      mapState.map?.resize();
      if (!sceneBar.hidden) mapState.panel?.style.setProperty("--ghm-bar", `${sceneBar.offsetHeight + 10}px`);
    });
    mapState.resizeObserver.observe(mapEl);
    mapState.resizeObserver.observe(sceneBar);
    if (windowState.sceneBar) showSceneBar(true);
    if (windowState.stylePanel) tools.showStyle(true);
  } catch (error) {
    console.error("Golarion Hex Mapper | could not open the map:", error);
    messageEl.hidden = false;
    messageEl.textContent = "The map could not be opened. Press F12 and look at the Console tab for details.";
    ui.notifications.error("Golarion Hex Mapper: could not open the map. See the browser console (F12).");
  }
}
