// Reading the map file.

import { localize } from "../text.js";

// Checks which of the downloaded icon sheet and font files are in the module folder.
export async function wikiAssetsAvailable(spriteJsonUrl, fontUrl) {
  const check = async (url) => {
    try {
      return (await fetch(url)).ok;
    } catch (error) {
      return false;
    }
  };
  const [sprites, fonts] = await Promise.all([check(spriteJsonUrl), check(fontUrl)]);
  return { sprites, fonts };
}

// MapLibre only keeps the data of a map layer if some style layer uses it. Names and places are
// read from the map's data but drawn separately, so add invisible layers that make it keep them.
export function harvestLayers(sourceLayers) {
  return sourceLayers.map(([layer, type]) => (type === "line"
    ? { id: `ghm-harvest-${layer}`, type: "line", source: "golarion", "source-layer": layer, paint: { "line-opacity": 0, "line-width": 1 } }
    : { id: `ghm-harvest-${layer}`, type: "circle", source: "golarion", "source-layer": layer, paint: { "circle-opacity": 0, "circle-radius": 1 } }));
}

export const HARVESTED_SOURCE_LAYERS = [
  ["locations", "circle"], ["labels", "circle"], ["line-labels", "line"],
  ["nation-labels", "circle"], ["province-labels", "circle"], ["subregion-labels", "circle"], ["region-labels", "circle"]
];

// Wraps a MapLibre protocol handler so only a few tile requests run at once. Near the poles
// the map needs a huge number of very narrow tiles, and asking for them all together can
// overwhelm the browser (error ERR_INSUFFICIENT_RESOURCES).
export function limitConcurrency(handler, limit = 8) {
  let active = 0;
  const waiting = [];
  const next = () => {
    while (active < limit && waiting.length) {
      const job = waiting.shift();
      active++;
      job();
    }
  };
  return (...args) => new Promise((resolve, reject) => {
    waiting.push(() => {
      if (args[1]?.signal?.aborted) {
        active--;
        reject(new DOMException("Aborted", "AbortError"));
        next();
        return;
      }
      Promise.resolve()
        .then(() => handler(...args))
        .then(resolve, reject)
        .finally(() => { active--; next(); });
    });
    next();
  });
}

// MapLibre only treats a tile as "not there" (rather than broken) when the error has status 404
export function markMissingTiles(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error?.message === "Tile not found.") error.status = 404;
      throw error;
    }
  };
}

// Unpacks map data. Since late 2026 the wiki's map tiles are packed as "raw deflate", which the
// file marks as compression 0 (unknown). Compression 1 is none and 2 is gzip.
export async function unpackMapData(data, compression) {
  if (compression === 1) return data;
  const format = { 0: "deflate-raw", 2: "gzip" }[compression];
  if (!format) throw new Error(localize("GHM.Errors.Compression", { code: compression }));
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream(format))).arrayBuffer();
}
