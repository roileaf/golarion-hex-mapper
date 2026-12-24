// The globe, the flat map, and the view near the poles.

import { DEG } from "../geometry.js";
import { maplibregl } from "./library.js";
import { mapState } from "./state.js";
import { CAP_LATITUDE } from "../render/polar.js";
import { localize } from "../text.js";

const GLOBE_UNTIL = 4.3;   // from this zoom on, the globe unrolls into a flat map

export function viewProjection() {
  if (mapState.globeView === "flat") return { type: "mercator" };
  if (mapState.nearPole) return { type: "vertical-perspective" };
  return { type: ["interpolate", ["linear"], ["zoom"], GLOBE_UNTIL, "vertical-perspective", GLOBE_UNTIL + 0.8, "mercator"] };
}

// Lets the view move all the way to the poles. MapLibre itself stops at 85 degrees.
export function polarLimits(center, zoom) {
  const lat = Math.max(-89.9, Math.min(89.9, center.lat));
  const least = Math.log2(Math.cos(Math.min(Math.abs(lat), CAP_LATITUDE) * DEG));   // the same smallest globe as elsewhere
  return { center: new maplibregl.LngLat(center.lng, lat), zoom: Math.max(least, Math.min(22, zoom)) };
}

// Follows the view: switches the above on beyond 70 degrees and off again below 65
export function watchPoles(mapInstance, latitude = Math.abs(mapInstance.getCenter().lat)) {
  const near = mapState.globeView !== "flat" && latitude > (mapState.nearPole ? 65 : 70);
  if (near === mapState.nearPole) return;
  mapState.nearPole = near;
  mapInstance.setTransformConstrain(near ? polarLimits : null);
  mapInstance.setProjection(viewProjection());
}

export function setGlobeView(view) {
  mapState.globeView = view;
  const mapInstance = mapState.map;
  // The style must be loaded first; a click that comes earlier takes effect once it is
  const apply = () => {
    if (mapInstance !== mapState.map) return;
    watchPoles(mapInstance);
    mapInstance.setProjection(viewProjection());
  };
  if (mapInstance?.style?._loaded) apply();
  else mapInstance?.once("style.load", apply);
  showGlobeView();
}

// Makes the globe button show the current choice
export function showGlobeView() {
  const button = mapState.panel?.querySelector(".ghm-globe");
  if (button) {
    const on = mapState.globeView !== "flat";
    button.classList.toggle("maplibregl-ctrl-globe", !on);
    button.classList.toggle("maplibregl-ctrl-globe-enabled", on);
    button.title = localize(on ? "GHM.Map.ToFlat" : "GHM.Map.ToGlobe");
    button.setAttribute("aria-label", button.title);
  }
}
