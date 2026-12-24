// The places inside a frame.

import { categoryOf } from "./categories.js";
import { loadPlaceText, loadSearchPoints, normaliseName, placeInfoInTown, placeNameIndex, resolvePlaceInfo } from "./place-files.js";
import { escapeHtml, localize, localizeHtml } from "../text.js";

// The heading above the list of places in a town, on its journal page
const placesHere = () => `<h3>${localizeHtml("GHM.Journal.PlacesHere")}</h3>`;

// How far (in miles) places can be from a settlement's centre and still count as inside it
function settlementRadius(icon) {
  const name = String(icon ?? "");
  if (name.includes("major")) return 5;
  if (name.includes("large")) return 3;
  return name.includes("medium") ? 2 : 1;
}

// A big city has dozens of shops, temples and towers that would all be pinned in one hex. Those become
// the category "inside" and remember their settlement, so the export window can offer them separately.
// Only places within half a hex of the settlement are folded, so a close-up map of a city keeps its pins.
async function foldIntoSettlements(frame, places, text) {
  const settlements = places.filter((p) => ["capital", "city", "town"].includes(p.category));
  if (!settlements.length) return;
  const reach = new Map(settlements.map((s) => [s, Math.min(settlementRadius(s.icon) * frame.pxPerMile, frame.hexPx / 2)]));
  // The settlement a spot belongs to: the one it is deepest inside, if any
  const homeOf = (x, y) => {
    let home = null;
    let best = 1;
    for (const [settlement, radius] of reach) {
      const depth = Math.hypot(settlement.x - x, settlement.y - y) / radius;
      if (depth <= best) { best = depth; home = settlement; }
    }
    return home;
  };
  const inside = new Map();
  const file = (home, place) => {
    place.category = "inside";
    place.parent = home.id;
    if (!inside.has(home)) inside.set(home, []);
    inside.get(home).push(place);
  };
  const known = places.map((p) => ({ name: normaliseName(p.name), x: p.x, y: p.y }));
  for (const place of places) {
    if (place.category !== "site") continue;
    const home = homeOf(place.x, place.y);
    if (home) file(home, place);
  }
  // At this scale the map leaves out most places inside a city. The search file has them all.
  if (text) {
    for (const point of await loadSearchPoints()) {
      if (!settlements.some((s) => Math.abs(point.lat - s.lat) < 0.1)) continue;
      const [x, y] = frame.toPixel(point.lon, point.lat);
      if (!(x >= 0 && y >= 0 && x < frame.width && y < frame.height)) continue;
      const home = homeOf(x, y);
      if (!home) continue;
      const name = normaliseName(point.name);
      if (known.some((k) => k.name === name && Math.hypot(k.x - x, k.y - y) < 3 * frame.pxPerMile)) continue;
      known.push({ name, x, y });
      const info = placeInfoInTown(text, point.name, home.name);
      const place = {
        id: `inside|${point.name}|${point.lon},${point.lat}`, kind: "place", fid: info?.key, name: point.name,
        link: info?.link ?? "", description: info?.description ?? "", importance: 99, x, y
      };
      places.push(place);
      file(home, place);
    }
  }
  // List them on the settlement's own journal page, whether or not they get pins
  for (const [home, members] of inside) {
    members.sort((a, b) => a.name.localeCompare(b.name));
    const list = members.map((m) => `<li>${m.link ? `<a href="${escapeHtml(m.link)}">${escapeHtml(m.name)}</a>` : escapeHtml(m.name)}</li>`).join("");
    home.description = `${home.description.split(placesHere())[0]}${placesHere()}<ul>${list}</ul>`;
  }
}

// Turns the harvested places into a list for the scene: only those inside the frame, with names and descriptions
export async function preparePlaces(frame, harvested) {
  const text = await loadPlaceText();
  const places = [];
  const stats = { seen: harvested.size, inside: 0, withText: 0, groups: 0, unnamed: 0, filesLoaded: text?.size ?? 0 };
  for (const place of harvested.values()) {
    let [x, y] = frame.toPixel(place.lon, place.lat);
    // A place right on the frame's edge looks inside it in the preview, so include it, moved just inside
    const edge = (frame.hexPx ?? 0) * 0.1;
    if (!(x >= -edge && y >= -edge && x < frame.width + edge && y < frame.height + edge)) continue;
    x = Math.min(frame.width - 1, Math.max(0, x));
    y = Math.min(frame.height - 1, Math.max(0, y));
    stats.inside++;
    const info = text ? await resolvePlaceInfo(text, place) : null;
    if (info) {
      stats.withText++;
      stats.matchedBy ??= {};
      stats.matchedBy[info.via] = (stats.matchedBy[info.via] ?? 0) + 1;
    }
    let description = info?.description ?? "";
    if (info?.isGroup) {
      // The map bundles nearby places under the main one ("Korvosa, 65 locations"). The main place is
      // real, so keep it, with its own text if it has one and the list of the places bundled with it.
      stats.groups++;
      const own = placeNameIndex(text).get(normaliseName(info.name));
      description = `${own && own.link === info.link ? own.description : ""}${placesHere()}${info.members}`;
    }
    const name = info?.name || place.label;
    if (!name) {
      stats.unnamed++;
      continue;
    }
    places.push({
      id: place.fid, kind: "place", fid: place.fid, name, link: info?.link ?? "", description,
      category: categoryOf(place.icon), importance: place.importance, x, y, bundled: !!info?.isGroup,
      icon: place.icon, lon: place.lon, lat: place.lat
    });
  }
  // The same place can be in the map several times, bundled with different neighbours. Keep one:
  // the unbundled record if there is one, otherwise the most important.
  const near = 3 * (frame.pxPerMile ?? 1);
  const unique = [];
  for (const place of places.sort((a, b) => a.bundled - b.bundled || a.importance - b.importance)) {
    const twin = unique.some((other) => other.name === place.name && Math.hypot(other.x - place.x, other.y - place.y) < near &&
      (other.bundled || place.bundled));
    if (!twin) unique.push(place);
  }
  places.splice(0, places.length, ...unique);
  await foldIntoSettlements(frame, places, text);
  // The poles are not in the map data, so add them when the frame covers one
  for (const [name, text, latitude] of [["GHM.Journal.NorthPole", "GHM.Journal.NorthPoleText", 90], ["GHM.Journal.SouthPole", "GHM.Journal.SouthPoleText", -90]]) {
    const [x, y] = frame.toPixel(frame.centreLon, latitude);
    if (x >= 0 && y >= 0 && x < frame.width && y < frame.height) {
      places.push({ id: `pole-${latitude}`, kind: "place", fid: `pole-${latitude}`, name: localize(name), link: "", description: `<p>${localizeHtml(text)}</p>`, category: "pole", importance: -1, x, y });
    }
  }
  const order = { pole: -1, capital: 0, city: 1, town: 2, site: 3, inside: 4 };
  places.sort((a, b) => order[a.category] - order[b.category] || a.importance - b.importance || a.name.localeCompare(b.name));
  stats.named = places.filter((p) => p.kind === "place" && !String(p.id).startsWith("pole-")).length;
  return { places, haveText: !!text, stats };
}
