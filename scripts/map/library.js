// Loads MapLibre when it is first needed.

// The map library (MapLibre 6). It is loaded the first time the map window is opened.
export let maplibregl = null;

export async function loadMapLibrary() {
  maplibregl ??= await import("../../lib/maplibre-gl.mjs");
}
