// Finds a place in the files with names and descriptions.

import { findMapData, readJson } from "../map-data.js";
import { decodeEntities, parsePlaceEntry } from "./wiki-text.js";

// Finds a place's entry in the place-information files. IDs are normally the same number in
// both, but also try the other ways a 32-bit ID can be written down.
export function lookupPlaceEntry(text, rawId) {
  if (!text) return undefined;
  const number = Number(rawId);
  if (!Number.isFinite(number)) return undefined;
  for (const candidate of [number, number >>> 0, Math.abs(number), number & 0x7fffffff]) {
    const entry = text.get(candidate);
    if (entry !== undefined) return entry;
  }
  return undefined;
}

// The map file and the place files can come from different builds, in which case the place IDs
// do not match. Names and positions still do, so places can also be found that way: the nearest
// "locations" entry in the search file gives the name, and the name finds the place's text.
export const normaliseName = (name) => String(name ?? "").replace(/[\u2060\u200b]/g, "").trim().toLowerCase();
let placeNameCache = null;

export function placeNameIndex(text) {
  if (placeNameCache?.source === text) return placeNameCache.index;
  const index = new Map();
  for (const [id, html] of text) {
    const info = parsePlaceEntry(html);
    if (!info.name || info.isGroup) continue;
    const key = normaliseName(info.name);
    if (!index.has(key)) index.set(key, { ...info, key: id });
  }
  placeNameCache = { source: text, index };
  return index;
}

// Some places have no text of their own and are only named, with their wiki link, in the list of a bundle
// ("Otari, 4 locations: Abomination Vaults, ..."). This collects those links, and every text for a name.
let placeLinkCache = null;

function placeLinkIndex(text) {
  if (placeLinkCache?.source === text) return placeLinkCache;
  const entries = new Map();     // name -> every text entry with that name
  const links = new Map();       // name -> every link given for that name
  const linksByTown = new Map(); // name of the bundle's main place -> (name -> link)
  const addLink = (name, link) => {
    if (!name || !link || link.includes("Map_Locations_Without_Articles")) return;
    if (!links.has(name)) links.set(name, new Set());
    links.get(name).add(link);
  };
  for (const [id, html] of text) {
    const info = parsePlaceEntry(html);
    const name = normaliseName(info.name);
    if (!name) continue;
    addLink(name, info.link);
    if (!info.isGroup) {
      if (!entries.has(name)) entries.set(name, []);
      entries.get(name).push({ ...info, key: id });
      continue;
    }
    if (!linksByTown.has(name)) linksByTown.set(name, new Map());
    for (const [, link, label] of info.members.matchAll(/<li>\s*<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g)) {
      const member = normaliseName(decodeEntities(label));
      addLink(member, link);
      if (!link.includes("Map_Locations_Without_Articles")) linksByTown.get(name).set(member, link);
    }
  }
  placeLinkCache = { source: text, entries, links, linksByTown };
  return placeLinkCache;
}

// The text and link for a place known only by name, inside a given town. Different towns can have places
// with the same name, so the town decides which one is meant. When that is not certain, no link is given.
export function placeInfoInTown(text, placeName, town) {
  const { entries, links, linksByTown } = placeLinkIndex(text);
  const name = normaliseName(placeName);
  const candidates = entries.get(name) ?? [];
  const townName = normaliseName(town);
  const listed = linksByTown.get(townName)?.get(name);
  if (listed) return candidates.find((c) => c.link === listed) ?? { link: listed, description: "" };
  if (candidates.length === 1 && (links.get(name)?.size ?? 0) <= 1) return candidates[0];
  const readable = (link) => { try { return decodeURIComponent(link); } catch (error) { return link; } };
  const mentions = (value) => readable(value).replace(/_/g, " ").toLowerCase().includes(townName);
  const local = candidates.filter((c) => mentions(c.link));
  if (local.length === 1) return local[0];
  const described = candidates.filter((c) => mentions(c.description));
  if (described.length === 1) return described[0];
  const known = [...(links.get(name) ?? [])];
  const localLinks = known.filter(mentions);
  const link = localLinks.length === 1 ? localLinks[0] : known.length === 1 ? known[0] : "";
  return candidates.find((c) => link && c.link === link) ?? { link, description: "" };
}

// Reads a file with names or descriptions. If the server does not answer, it is asked a second time. Gives null if the
// file is not there.
async function readTextFile(path) {
  try {
    return await readJson(path, {});
  } catch (error) {
    await new Promise((ready) => { setTimeout(ready, 1000); });
    return readJson(path, {});
  }
}

// What could only be read in part counts for ten seconds. Then it is read again, but not every time, as some ask very often.
const keepUntil = (failed) => (failed ? Date.now() + 10000 : Infinity);
export let searchPointCache = null;

export async function loadSearchPoints() {
  if (Date.now() < searchPointCache?.until) return searchPointCache.points;
  const points = [];
  let failed = 0;
  try {
    const data = await findMapData();
    if (!data) return [];
    for (const group of (await readTextFile(data.search)) ?? []) {
      if (group.category !== "locations") continue;
      for (const entry of group.entries ?? []) {
        const box = entry.timed?.[0]?.bbox;
        if (entry.label && Array.isArray(box) && box.length === 2) points.push({ name: entry.label, lon: box[0], lat: box[1] });
      }
    }
  } catch (error) {
    console.warn("Golarion Hex Mapper | could not read the search list:", error);
    failed = 1;
  }
  searchPointCache = { points, failed, until: keepUntil(failed) };
  return points;
}

// The text for one place: by its ID if the files match the map, otherwise by position and name
export async function resolvePlaceInfo(text, place) {
  if (!text) return null;
  const ids = place.ids?.length ? place.ids : [{ source: "fid", value: Number(place.fid) }];
  for (const { source, value } of ids) {
    const entry = lookupPlaceEntry(text, value);
    if (entry !== undefined) return { ...parsePlaceEntry(entry), via: `id:${source}` };
  }
  const points = await loadSearchPoints();
  let nearest = null;
  let nearestDistance = 0.02;   // degrees, about a mile and a half
  const scale = Math.cos((place.lat * Math.PI) / 180) || 1;
  for (const point of points) {
    const distance = Math.hypot((point.lon - place.lon) * scale, point.lat - place.lat);
    if (distance < nearestDistance) {
      nearest = point;
      nearestDistance = distance;
    }
  }
  const byName = placeNameIndex(text);
  const match = byName.get(normaliseName(nearest?.name ?? place.label));
  return match ? { ...match, via: "position" } : null;
}

// Loads the ten files with place information (once)
export let placeTextCache = null;

// Forgets what was read from the place files, so that they are read again
export function forgetPlaceFiles({ onlyFailed = false } = {}) {
  if (!onlyFailed || placeTextCache?.failed) placeTextCache = null;
  if (!onlyFailed || searchPointCache?.failed) searchPointCache = null;
}

export async function loadPlaceText() {
  if (Date.now() < placeTextCache?.until) return placeTextCache.all;
  const files = await findMapData();
  if (!files) return null;
  // For each file its entries, null if it is not there, or undefined if it could not be read
  const parts = await Promise.all(Array.from({ length: 10 }, (_, n) => readTextFile(files.places(n)).catch((error) => {
    console.warn(`Golarion Hex Mapper | could not read the place information file ${n}.json:`, error);
  })));
  if (parts.every((part) => part === null)) return null;
  const all = new Map();
  for (const part of parts) for (const [id, html] of Object.entries(part ?? {})) all.set(Number(id), html);
  const failed = parts.filter((part) => part === undefined).length;
  placeTextCache = { all, failed, until: keepUntil(failed) };
  return all;
}

// Collects the places (positions, importance, icon) that a hidden map has loaded
// A place record can carry more than one ID: a "fid" property, an "id" property, and the
// feature's own ID. Any of them could be the key used in the place-information files.
export function candidateIds(feature) {
  const properties = feature?.properties ?? {};
  return [["fid", properties.fid], ["id", properties.id], ["featureId", feature?.id]]
    .filter(([, value]) => value !== undefined && value !== null && Number.isFinite(Number(value)))
    .map(([source, value]) => ({ source, value: Number(value) }));
}

// Finds the first x, y pair in coordinates of any nesting
export function firstPoint(coordinates) {
  let current = coordinates;
  while (current && current.length && typeof current[0] !== "number" && typeof current[0] !== "bigint") current = current[0];
  if (!current || current.length < 2) return null;
  const x = Number(current[0]);
  const y = Number(current[1]);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}
