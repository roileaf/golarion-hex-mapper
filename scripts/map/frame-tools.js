// Placing, sizing and moving the scene frame, and measuring.

import { MODULE_ID } from "../constants.js";
import { WORLD_CIRCUMFERENCE } from "../geometry.js";
import { measureFeatures } from "./distances.js";
import { addRightClickMenu, copyLatLong, isOnWorld } from "./right-click.js";
import { mapDocument, mapState } from "./state.js";
import { localize, notify } from "../text.js";

// The boxes for the size of the frame and its hexes
export function setUpFrameSize({ showFrame, fitIfNeeded, guard }) {
  // Frame size in hexes, and the size of one hex
  const wideInput = mapState.panel.querySelector(".ghm-hexes-wide");
  const highInput = mapState.panel.querySelector(".ghm-hexes-high");
  const milesInput = mapState.panel.querySelector(".ghm-hex-miles");
  const sizeInputs = [[wideInput, "hexesWide"], [highInput, "hexesHigh"], [milesInput, "hexMiles"]];
  for (const [input, key] of sizeInputs) {
    input.value = game.settings.get(MODULE_ID, key);
    input.addEventListener("change", async () => {
      const typed = Number(input.value);
      const value = key === "hexMiles"
        ? Math.min(500, Math.max(0.1, Math.round(typed * 100) / 100))
        : Math.min(400, Math.max(1, Math.round(typed)));
      // Past a quarter of the way around the world from its centre, a frame cannot be drawn flat
      const size = Object.fromEntries(sizeInputs.map(([, name]) => [name, Number(game.settings.get(MODULE_ID, name))]));
      size[key] = value;
      const reach = Math.hypot(size.hexesWide, size.hexesHigh) * size.hexMiles / 2;
      const tooBig = reach > WORLD_CIRCUMFERENCE / 4;
      if (!(typed > 0) || tooBig) {
        if (tooBig) notify("warn", "GHM.Frame.TooBig");
        input.value = game.settings.get(MODULE_ID, key);
        return;
      }
      input.value = value;
      await game.settings.set(MODULE_ID, key, value);
      if (mapState.lastFrame) guard(() => fitIfNeeded(showFrame(mapState.lastFrame.centreLon, mapState.lastFrame.centreLat)));
    });
  }
}

// Placing the frame with a click, and measuring distances. Only one of them is on at a time.
export function setUpPickingAndMeasuring(modes, { showFrame, fitIfNeeded, showFrameInfo, guard }) {
  // Place the frame: click the button, then click the map or globe where it should go
  const pickButton = mapState.panel.querySelector(".ghm-pick");
  const setPick = (on) => {
    modes.picking = on;
    pickButton.setAttribute("aria-pressed", String(on));
    pickButton.textContent = localize(on ? "GHM.Map.CancelPlacing" : "GHM.Map.PlaceFrame");
    if (on) setMeasuring(false);
    mapState.map.getCanvas().style.cursor = restingCursor();
    showFrameInfo();
  };

  // Measuring: every click adds a point, until it is switched off again in the right-click menu or with Escape
  let measured = [];
  const restingCursor = () => (modes.picking || modes.measuring ? "crosshair" : "");
  const showMeasured = (line) => mapState.map.getSource("ghm-measure")?.setData(measureFeatures(line));
  const setMeasuring = (on) => {
    if (on === modes.measuring) return;
    if (on && !mapState.map.getSource("ghm-measure")) {
      const layer = { source: "ghm-measure" };
      mapState.map.addSource("ghm-measure", { type: "geojson", data: measureFeatures([]) });
      // A red line with a white edge, so it can be read on every ground
      const stretch = (id, colour, width) => mapState.map.addLayer({ ...layer, id, type: "line", filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": colour, "line-width": width } });
      stretch("ghm-measure--edge", "#ffffff", 5);
      stretch("ghm-measure--line", "#c81e1e", 2.5);
      mapState.map.addLayer({ ...layer, id: "ghm-measure--points", type: "circle", filter: ["==", ["get", "kind"], "point"],
        paint: { "circle-radius": 4.5, "circle-color": "#ffffff", "circle-stroke-color": "#c81e1e", "circle-stroke-width": 2.5 } });
      mapState.map.addLayer({ ...layer, id: "ghm-measure--distances", type: "symbol", filter: ["==", ["get", "kind"], "distance"],
        layout: { "text-field": ["get", "text"], "text-font": ["NotoSans-Medium"], "text-size": 15, "text-offset": [0, -1], "text-allow-overlap": true },
        paint: { "text-color": "#8f1010", "text-halo-color": "#ffffff", "text-halo-width": 2 } });
    }
    modes.measuring = on;
    measured = [];
    showMeasured(measured);
    if (on) {
      setPick(false);
      mapState.map.doubleClickZoom.disable();
    } else mapState.map.doubleClickZoom.enable();
    mapState.map.getCanvas().style.cursor = restingCursor();
  };
  mapState.map.on("click", (event) => {
    if (!modes.measuring || !isOnWorld(mapState.map, event)) return;
    const last = measured.at(-1) && mapState.map.project(measured.at(-1));
    if (last && Math.hypot(last.x - event.point.x, last.y - event.point.y) < 3) return;   // the second half of a double click
    measured.push([event.lngLat.lng, event.lngLat.lat]);
    showMeasured(measured);
  });
  mapState.map.on("mousemove", (event) => {
    if (modes.measuring && measured.length && isOnWorld(mapState.map, event)) showMeasured([...measured, [event.lngLat.lng, event.lngLat.lat]]);
  });
  addRightClickMenu(mapState.map, mapState.panel, [
    [localize("GHM.Map.Measure"), () => guard(() => setMeasuring(!modes.measuring))],
    [localize("GHM.Map.CopyCoordinates"), copyLatLong]
  ]);
  pickButton.addEventListener("click", () => setPick(!modes.picking));
  mapState.map.on("click", (event) => {
    if (!modes.picking) return;
    guard(() => {
      const frame = showFrame(event.lngLat.lng, event.lngLat.lat);
      fitIfNeeded(frame);
      mapState.map.getCanvas().focus();   // so the arrow keys work straight away
    });
    // Only after the other click handlers have run, so this click does not also open a place
    setTimeout(() => { if (mapState.map) setPick(false); }, 0);
  });
  mapState.panel.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !(modes.picking || modes.measuring)) return;
    event.stopPropagation();
    setPick(false);
    setMeasuring(false);
  });
  return { setPick, restingCursor };
}

// Moving the frame with the arrow keys and the mouse
export function setUpFrameMoving(modes, { showFrame, isInPolarFrame, guard }, restingCursor) {
  const sceneBar = mapState.panel.querySelector(".ghm-scene-bar");

  // Arrow keys move the frame while the scene bar is open. Foundry must not see them, or it would move tokens.
  mapState.panel.addEventListener("keydown", (event) => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction || sceneBar.hidden || !mapState.lastFrame || event.altKey || event.metaKey) return;
    if (event.target.closest("input, select, textarea")) return;
    event.preventDefault();
    event.stopPropagation();
    const step = (event.shiftKey ? 5 : event.ctrlKey ? 0.5 : 1) * mapState.lastFrame.hexPx;
    guard(() => {
      const [lng, lat] = mapState.lastFrame.toLonLat(mapState.lastFrame.width / 2 + direction[0] * step, mapState.lastFrame.height / 2 + direction[1] * step);
      showFrame(lng, lat);
    });
  }, { capture: true });

  // Drag the frame with the mouse
  const flushDrag = () => {
    if (!modes.drag?.pending) return;
    const point = modes.drag.pending;
    modes.drag.pending = null;
    if (modes.drag.hold) {
      // Over a pole, steps in degrees mean nothing, so the frame keeps its place under the pointer on the screen
      const { lng, lat } = mapState.map.unproject([point.x - modes.drag.hold.x, point.y - modes.drag.hold.y]);
      guard(() => showFrame(lng, lat));
      return;
    }
    guard(() => showFrame(
      modes.drag.lng + (point.lng - modes.drag.start.lng),
      modes.drag.lat + (point.lat - modes.drag.start.lat)
    ));
  };
  const endDrag = () => {
    if (!modes.drag || !mapState.map) return;
    flushDrag();
    modes.drag = null;
    mapState.map.dragPan.enable();
    mapState.map.getCanvas().focus();   // so the arrow keys work straight away
    mapState.map.getCanvas().style.cursor = restingCursor();
  };
  mapState.map.on("mousedown", "ghm-frame-area--fill", (event) => {
    if (modes.picking || modes.measuring || !mapState.lastFrame || event.originalEvent.button !== 0) return;
    event.preventDefault();
    modes.drag = { start: event.lngLat, lng: mapState.lastFrame.centreLon, lat: mapState.lastFrame.centreLat, pending: null, timer: null };
    mapState.map.dragPan.disable();
    mapState.map.getCanvas().style.cursor = "grabbing";
  });
  mapState.map.on("mousedown", (event) => {
    if (modes.drag || modes.picking || modes.measuring || event.originalEvent.button !== 0 || !isInPolarFrame(event)) return;
    event.preventDefault();
    const middle = mapState.map.project([mapState.lastFrame.centreLon, mapState.lastFrame.centreLat]);
    modes.drag = { hold: { x: event.point.x - middle.x, y: event.point.y - middle.y }, pending: null, timer: null };
    mapState.map.dragPan.disable();
    mapState.map.getCanvas().style.cursor = "grabbing";
  });
  mapState.map.on("mousemove", (event) => {
    if (!modes.drag) {
      if (!mapState.lastFrame?.polar || modes.picking || modes.measuring) return;
      const { style } = mapState.map.getCanvas();
      const inside = isInPolarFrame(event);
      if (inside && !style.cursor) style.cursor = "grab";
      else if (!inside && style.cursor === "grab") style.cursor = "";
      return;
    }
    modes.drag.pending = modes.drag.hold ? event.point : event.lngLat;
    if (!modes.drag.timer) {
      modes.drag.timer = setTimeout(() => {
        if (modes.drag) modes.drag.timer = null;
        flushDrag();
      }, 60);
    }
  });
  mapState.map.on("mouseup", endDrag);
  mapDocument().addEventListener("mouseup", endDrag);
  mapState.map.on("mouseenter", "ghm-frame-area--fill", () => {
    if (!modes.picking && !modes.measuring && !modes.drag) mapState.map.getCanvas().style.cursor = "grab";
  });
  mapState.map.on("mouseleave", "ghm-frame-area--fill", () => {
    if (!modes.drag) mapState.map.getCanvas().style.cursor = restingCursor();
  });
}
