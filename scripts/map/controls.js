// The buttons and the timeline on the map.

import { MODULE_ID } from "../constants.js";
import { setGlobeView, showGlobeView } from "./globe.js";
import { buildLegend } from "./legend.js";
import { maplibregl } from "./library.js";
import { colourLegendIcons } from "./mark-colours.js";
import { mapState } from "./state.js";
import { localize, localizeHtml } from "../text.js";

// First year of each era in the map file. search.json gives them: its entries carry both an era number and a year.
// Update this list together with the map data, because borders that change add an era. The last one is the present day (era 0).
const ERA_STARTS = [null, 4609, 4632, 4633, 4640, 4655, 4661, 4667, 4669, 4710, 4711, 4716, 4717, 4718, 4719, 4720, 4726];

// The name of an era, with each year linked to its wiki article
function eraName(era) {
  const index = era + ERA_STARTS.length - 1;
  const start = ERA_STARTS[index];
  const next = ERA_STARTS[index + 1];
  const year = (number) => `<a href="https://pathfinderwiki.com/wiki/${number}_AR" target="_blank" rel="noopener">${localizeHtml("GHM.Years.Year", { year: number })}</a>`;
  if (start === undefined) return localizeHtml("GHM.Years.Unknown", { era });
  if (start === null) return localize("GHM.Years.Before", { year: year(next) });
  if (next === undefined) return localize("GHM.Years.Since", { year: year(start) });
  return next - 1 === start ? year(start) : localize("GHM.Years.Span", { from: year(start), to: year(next - 1) });
}

// The buttons and panels the wiki shows on top of its map: timeline, globe, zoom, legend, scale and credits
export function addMapControls(mapInstance, hasIcons, windowEl) {
  const control = (element) => ({ onAdd: () => element, onRemove: () => element.remove() });
  const group = (className = "") => {
    const element = document.createElement("div");
    element.className = `maplibregl-ctrl maplibregl-ctrl-group ${className}`;
    return element;
  };

  const globe = group();
  globe.innerHTML = '<button type="button" class="ghm-globe"><span class="maplibregl-ctrl-icon" aria-hidden="true"></span></button>';
  globe.firstChild.addEventListener("click", () => setGlobeView(mapState.globeView === "flat" ? "wiki" : "flat"));
  mapInstance.addControl(control(globe), "top-right");
  showGlobeView();

  // As on the wiki, the map only turns by dragging the compass button; clicking it puts north back up
  mapInstance.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
  const compass = mapInstance.getContainer().querySelector(".maplibregl-ctrl-compass");
  if (compass) {
    compass.title = localize("GHM.Map.Compass");
    compass.setAttribute("aria-label", compass.title);
  }
  // While the map is turned, names stay level so they can be read
  let turned = false;
  const levelNames = () => {
    const now = mapInstance.getBearing() !== 0;
    if (now === turned) return;
    turned = now;
    for (const layer of mapState.baseStyle?.layers ?? []) {
      if (layer.layout?.["text-rotation-alignment"] !== "map" || !mapInstance.getLayer(layer.id)) continue;
      mapInstance.setLayoutProperty(layer.id, "text-rotation-alignment", turned ? "viewport" : "map");
      if (layer.layout["text-rotate"] !== undefined) mapInstance.setLayoutProperty(layer.id, "text-rotate", turned ? 0 : layer.layout["text-rotate"]);
    }
  };
  mapInstance.on("rotateend", levelNames);
  mapInstance.on("style.load", levelNames);

  const addButton = (className, key, drawing, onClick) => {
    const element = group();
    const title = localizeHtml(key);
    element.innerHTML = `
      <button type="button" class="ghm-tool ${className}" title="${title}" aria-label="${title}" aria-expanded="false">
        <svg class="ghm-tool-icon" viewBox="0 0 24 24" aria-hidden="true">${drawing}</svg>
      </button>`;
    const button = element.querySelector("button");
    button.addEventListener("click", onClick);
    mapInstance.addControl(control(element), "top-right");
    return button;
  };

  // The legend and the style panel share one spot, so only one is open at a time
  const legend = buildLegend(hasIcons);
  colourLegendIcons(legend);
  const stylePanel = windowEl.querySelector(".ghm-style-panel");
  const show = (element, button, open) => {
    element.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  const showLegend = (open) => {
    show(legend, legendButton, open);
    if (open) show(stylePanel, styleButton, false);
  };
  const showStyle = (open) => {
    show(stylePanel, styleButton, open);
    if (open) show(legend, legendButton, false);
  };
  const legendButton = addButton("ghm-legend-toggle", "GHM.Common.Legend",
    '<rect x="3" y="4" width="6" height="6" rx="1"/><circle cx="6" cy="17" r="3"/><path d="M13 7h8M13 17h8"/>', () => showLegend(legend.hidden));
  const styleButton = addButton("ghm-style-toggle", "GHM.Map.StyleButton",
    '<path d="M12 4l9 5-9 5-9-5z"/><path d="M3 14l9 5 9-5"/>', () => showStyle(stylePanel.hidden));
  legend.dataset.icons = hasIcons ? "1" : "";
  legend.addEventListener("click", (event) => { if (event.target.closest(".ghm-legend-close")) showLegend(false); });
  stylePanel.querySelector(".ghm-legend-close").addEventListener("click", () => showStyle(false));
  windowEl.appendChild(legend);

  const era = Math.min(0, Math.max(1 - ERA_STARTS.length, Number(game.settings.get(MODULE_ID, "timeIndex")) || 0));
  const time = group("ghm-timeline");
  time.innerHTML = `<label>${eraName(era)}</label>
    <input type="range" min="${1 - ERA_STARTS.length}" max="0" step="1" value="${era}" aria-label="${localizeHtml("GHM.Years.Slider")}">`;
  const slider = time.querySelector("input");
  slider.addEventListener("input", () => {
    time.querySelector("label").innerHTML = eraName(Number(slider.value));
    const apply = () => mapInstance.setGlobalStateProperty("timeIndex", Number(slider.value));
    if (mapInstance.style?._loaded) apply();
    else mapInstance.once("style.load", apply);
  });
  slider.addEventListener("change", async () => {
    const value = Number(slider.value);
    if (mapState.baseStyle?.state) mapState.baseStyle.state.timeIndex.default = value;   // scene images show the same era
    try {
      await game.settings.set(MODULE_ID, "timeIndex", value);
    } catch (error) {
      console.warn("Golarion Hex Mapper | could not save the year:", error);
    }
  });
  mapInstance.addControl(control(time), "top-left");

  mapInstance.addControl(new maplibregl.ScaleControl({ unit: "imperial", maxWidth: 100 }), "bottom-left");
  mapInstance.addControl(new maplibregl.ScaleControl({ unit: "metric", maxWidth: 100 }), "bottom-left");
  mapInstance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  return { addButton, showStyle, addTopLeft: (element) => mapInstance.addControl(control(element), "top-left") };
}
