// Fills lib/ with the browser builds of MapLibre and PMTiles from node_modules, and their licenses.
import { cp, mkdir, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const FILES = {
  "node_modules/maplibre-gl/dist/maplibre-gl.mjs": "lib/maplibre-gl.mjs",
  "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs": "lib/maplibre-gl-worker.mjs",
  "node_modules/maplibre-gl/dist/maplibre-gl.css": "lib/maplibre-gl.css",
  "node_modules/pmtiles/dist/pmtiles.js": "lib/pmtiles.js",
  "licenses": "lib/licenses"
};

await rm(new URL("lib/", root), { recursive: true, force: true });
await mkdir(new URL("lib/", root), { recursive: true });
for (const [from, to] of Object.entries(FILES)) await cp(new URL(from, root), new URL(to, root), { recursive: true });
console.log(`lib/ is ready (${Object.keys(FILES).length} entries).`);
