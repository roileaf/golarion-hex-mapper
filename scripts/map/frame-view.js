// The scene frame on the map.

import { buildFrame } from "../frame.js";
import { DEG } from "../geometry.js";
import { angleBetween } from "./distances.js";
import { setGlobeView, watchPoles } from "./globe.js";
import { isOnWorld } from "./right-click.js";
import { mapState } from "./state.js";
import { CAP_LATITUDE } from "../render/polar.js";
import { localize, notify } from "../text.js";

// The size of the frame, and everything about it for its tooltip
function frameSize({ width, height, pxPerMile }) {
  const [wide, high] = [width, height].map((side) => (side / pxPerMile).toFixed(side / pxPerMile < 10 ? 1 : 0));
  return localize("GHM.Frame.Size", { width: wide, height: high });
}

function frameSummary({ hexesWide, hexesHigh, width, height, pxPerMile, flatMiles, centreLat, centreLon, distortion }) {
  return localize("GHM.Frame.Summary", {
    hexesWide, hexesHigh, width: (width / pxPerMile).toFixed(0), height: (height / pxPerMile).toFixed(0), hexMiles: flatMiles,
    latitude: centreLat.toFixed(2), longitude: centreLon.toFixed(2), distortion: distortion.toFixed(2)
  });
}

// Shows the scene frame on the map, and fits the view to it
export function createFrameView(mapEl, modes) {
  // Scene frame: shows the scene area and its hex grid on the map
  const frameInfoEl = mapState.panel.querySelector(".ghm-frame-info");
  const sceneBar = mapState.panel.querySelector(".ghm-scene-bar");
  const showFrameInfo = () => {
    if (modes.picking) frameInfoEl.textContent = localize("GHM.Frame.Picking");
    else if (mapState.lastFrame) frameInfoEl.textContent = `${frameSize(mapState.lastFrame)} ${localize("GHM.Frame.Help")}`;
    else frameInfoEl.textContent = localize("GHM.Frame.None");
    frameInfoEl.title = mapState.lastFrame ? frameSummary(mapState.lastFrame) : "";
  };
  showFrameInfo();

  // Near a pole the frame is drawn on a layer of its own over the map, as MapLibre draws no shapes beyond 85 degrees
  const overlay = document.createElement("canvas");
  overlay.className = "ghm-overlay";
  mapState.map.getCanvasContainer().append(overlay);
  const drawPolarFrame = () => {
    const shown = mapState.lastFrame?.polar && mapState.map;
    overlay.hidden = !shown;
    if (!shown) return;
    const { clientWidth: wide, clientHeight: high } = mapEl;
    const ratio = mapEl.ownerDocument.defaultView?.devicePixelRatio || 1;
    if (overlay.width !== Math.round(wide * ratio) || overlay.height !== Math.round(high * ratio)) {
      overlay.width = Math.round(wide * ratio);
      overlay.height = Math.round(high * ratio);
    }
    const ctx = overlay.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, wide, high);
    const middle = mapState.map.getCenter().toArray();
    const trace = (points) => {
      let drawing = false;
      for (const point of points) {
        if (angleBetween(middle, point) > 75 * DEG) { drawing = false; continue; }   // behind the globe
        const { x, y } = mapState.map.project(point);
        if (drawing) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        drawing = true;
      }
    };
    const outline = mapState.lastFrame.outline.geometry.coordinates;
    ctx.beginPath();
    trace(outline);
    ctx.fillStyle = "rgba(208, 0, 0, 0.05)";
    ctx.fill();
    const [a, b] = [0, mapState.lastFrame.hexPx].map((x) => mapState.map.project(mapState.lastFrame.toLonLat(mapState.lastFrame.width / 2 + x, mapState.lastFrame.height / 2)));
    if (Math.hypot(b.x - a.x, b.y - a.y) > 3) {   // smaller hexes would only be a grey haze
      ctx.strokeStyle = "#222222";
      ctx.lineWidth = 0.8;
      for (const partial of [true, false]) {
        ctx.globalAlpha = partial ? 0.28 : 0.55;
        ctx.beginPath();
        for (const { properties, geometry } of mapState.lastFrame.hexes.features) if (properties.partial === partial) trace(geometry.coordinates[0]);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    trace(outline);
    ctx.strokeStyle = "#d00000";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };
  mapState.map.on("render", drawPolarFrame);
  // Whether a spot on the screen is inside the frame
  const isInPolarFrame = (event) => {
    if (!mapState.lastFrame?.polar || !isOnWorld(mapState.map, event) || angleBetween(event.lngLat.toArray(), [mapState.lastFrame.centreLon, mapState.lastFrame.centreLat]) > Math.PI / 2) return false;
    const [x, y] = mapState.lastFrame.toPixel(event.lngLat.lng, event.lngLat.lat);
    return x >= 0 && y >= 0 && x <= mapState.lastFrame.width && y <= mapState.lastFrame.height;
  };

  // The same as fitFrame for a frame near a pole: on the globe, with the frame upright
  const barHeight = () => Math.min(sceneBar.hidden ? 0 : sceneBar.offsetHeight + 10, mapEl.clientHeight / 2);
  const fitPolarFrame = (frame) => {
    if (mapState.globeView === "flat") setGlobeView("wiki");
    watchPoles(mapState.map, Math.abs(frame.centreLat));
    const bar = barHeight();
    const { centreLon, centreLat, width, height, pxPerMile } = frame;
    const scaleFor = (room) => Math.min((mapEl.clientWidth - 110) / width, Math.max(60, room) / height);   // screen pixels per image pixel
    let scale = scaleFor(mapEl.clientHeight - bar - 60);
    // Look a little below the frame, so that it stands above the scene bar. Not across a pole, where up and down swap.
    let center = frame.toLonLat(width / 2, height / 2 + bar / 2 / scale);
    if (Math.cos((center[0] - centreLon) * DEG) < 0.5) {
      scale = scaleFor(mapEl.clientHeight - 2 * bar - 60);
      center = [centreLon, centreLat];
    }
    const zoom = Math.log2((scale * pxPerMile * 2 * Math.PI * frame.radius * Math.cos(Math.min(Math.abs(center[1]), CAP_LATITUDE) * DEG)) / 512);
    mapState.map.jumpTo({ center, zoom, bearing: 0 });
  };

  // Zooms the map so the whole frame can be seen, leaving room for the scene bar
  const fitFrame = (frame) => {
    if (frame.polar) {
      fitPolarFrame(frame);
      return;
    }
    if (frame.bounds[1][0] - frame.bounds[0][0] >= 120) return;
    const bar = Math.min(sceneBar.hidden ? 0 : sceneBar.offsetHeight, mapEl.clientHeight / 2);
    mapState.map.fitBounds(frame.bounds, { padding: { top: 30, left: 30, right: 50, bottom: 30 + bar }, animate: false });
  };

  // Zooms to the frame only if it is hard to see, or does not fit in the window
  const fitIfNeeded = (frame) => {
    if (frame.polar) {
      const corners = [[0, 0], [frame.width, 0], [frame.width, frame.height], [0, frame.height]].map((corner) => frame.toLonLat(...corner));
      const spots = corners.map((corner) => mapState.map.project(corner));
      const [xs, ys] = ["x", "y"].map((axis) => spots.map((spot) => spot[axis]));
      const seen = mapState.nearPole && corners.every((corner) => angleBetween(mapState.map.getCenter().toArray(), corner) < 75 * DEG)
        && Math.min(...xs) >= 0 && Math.min(...ys) >= 0 && Math.max(...xs) <= mapEl.clientWidth && Math.max(...ys) <= mapEl.clientHeight - barHeight();
      if (!seen || Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 150) fitFrame(frame);
      return;
    }
    const [a, b] = frame.bounds.map((corner) => mapState.map.project(corner));
    const wide = Math.abs(b.x - a.x);
    const high = Math.abs(b.y - a.y);
    if (Math.max(wide, high) < 150 || wide > mapEl.clientWidth || high > mapEl.clientHeight) fitFrame(frame);
  };

  // Draws (or redraws) the frame and its hex grid around a point
  const showFrame = (lng, lat, { fit = false } = {}) => {
    const frame = buildFrame(lng, lat);
    mapState.lastFrame = frame;
    const area = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [frame.outline.geometry.coordinates] } };
    for (const [id, data] of [["ghm-hexes", frame.hexes], ["ghm-frame", frame.outline], ["ghm-frame-area", area]]) {
      const existing = mapState.map.getSource(id);
      const shown = frame.polar ? { type: "FeatureCollection", features: [] } : data;
      if (existing) existing.setData(shown);
      else mapState.map.addSource(id, { type: "geojson", data: shown });
    }
    if (!mapState.map.getLayer("ghm-frame-area--fill")) {
      mapState.map.addLayer({ id: "ghm-frame-area--fill", type: "fill", source: "ghm-frame-area",
        paint: { "fill-color": "#d00000", "fill-opacity": 0.05 } });
      mapState.map.addLayer({ id: "ghm-hexes--line", type: "line", source: "ghm-hexes",
        paint: { "line-color": "#222222", "line-opacity": ["case", ["boolean", ["get", "partial"], false], 0.28, 0.55], "line-width": 0.8 } });
      mapState.map.addLayer({ id: "ghm-frame--line", type: "line", source: "ghm-frame",
        paint: { "line-color": "#d00000", "line-width": 2.5 } });
    }
    if (fit) fitFrame(frame);
    mapState.map.triggerRepaint();
    showFrameInfo();
    return frame;
  };
  const guard = (action) => {
    try {
      action();
    } catch (error) {
      console.error("Golarion Hex Mapper | could not place the frame:", error);
      notify("warn", "GHM.Frame.Failed");
    }
  };
  return { showFrame, fitIfNeeded, isInPolarFrame, showFrameInfo, guard };
}
