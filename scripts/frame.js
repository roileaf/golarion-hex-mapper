// The size of a hex map, and the hex grid inside its frame. Reads the saved choices from Foundry's settings.

import { MODULE_ID } from "./constants.js";
import { clipPolygon, DEG, destinationPoint, initialBearing, polygonArea, WORLD_CIRCUMFERENCE } from "./geometry.js";

// The picture is exactly big enough for the chosen number of whole hexes. Every other row
// (or column) is shifted by half a hex, so there is half a hex of extra room for that,
// but only when a shifted row (or column) actually exists.
export function imageSize({
  hexPx = game.settings.get(MODULE_ID, "hexPixels"),
  hexesWide = Math.max(1, Math.round(Number(game.settings.get(MODULE_ID, "hexesWide")) || 20)),
  hexesHigh = Math.max(1, Math.round(Number(game.settings.get(MODULE_ID, "hexesHigh")) || 15))
} = {}) {
  const pointy = game.settings.get(MODULE_ID, "hexOrientation") === "pointy";
  const even = game.settings.get(MODULE_ID, "hexOffset") === "even";
  const r = hexPx / Math.sqrt(3);
  const extra = even || (pointy ? hexesHigh : hexesWide) >= 2 ? 0.5 : 0;
  return {
    width: Math.round(pointy ? hexPx * (hexesWide + extra) : r * (1.5 * hexesWide + 0.5)),
    height: Math.round(pointy ? r * (1.5 * hexesHigh + 0.5) : hexPx * (hexesHigh + extra))
  };
}

// Works out the square scene area centred on a point, and the hex grid inside it.
// Everything is laid out in image pixels first, then converted back to map positions.
// The image is a patch of the globe seen from above the centre point
// (distances from the center are exact), so it works at any latitude.
export function buildFrame(centreLon, centreLat, overrides = {}) {
  centreLat = Math.max(-89.9, Math.min(89.9, centreLat));
  const circumference = WORLD_CIRCUMFERENCE;
  const hexMiles = game.settings.get(MODULE_ID, "hexMiles");
  const hexPx = overrides.hexPx ?? game.settings.get(MODULE_ID, "hexPixels");
  const hexesWide = Math.max(1, Math.round(overrides.hexesWide ?? (Number(game.settings.get(MODULE_ID, "hexesWide")) || 20)));
  const hexesHigh = Math.max(1, Math.round(overrides.hexesHigh ?? (Number(game.settings.get(MODULE_ID, "hexesHigh")) || 15)));
  const pointy = game.settings.get(MODULE_ID, "hexOrientation") === "pointy";
  const even = game.settings.get(MODULE_ID, "hexOffset") === "even";
  const shifted = even ? 0 : 1;   // which rows or columns are moved by half a hex

  const radius = circumference / (2 * Math.PI);
  const flatMiles = hexMiles;                           // hex width, flat to flat, in miles
  const pxPerMile = hexPx / flatMiles;                  // image pixels per true mile

  const r = hexPx / Math.sqrt(3);                       // corner distance from hex centre, in pixels
  const { width, height } = imageSize({ hexPx, hexesWide, hexesHigh });

  const toLonLat = (px, py) => {
    const x = (px - width / 2) / pxPerMile;   // miles east of the centre
    const y = (height / 2 - py) / pxPerMile;  // miles north of the centre
    const distance = Math.hypot(x, y);
    if (distance < 1e-9) return [centreLon, centreLat];
    return destinationPoint([centreLon, centreLat], Math.atan2(x, y) / DEG, distance, radius);
  };
  const zoom = Math.log2((pxPerMile * circumference) / 512);   // a starting guess; corrected while drawing
  const toPixel = (lon, lat) => {
    const phi1 = centreLat * DEG;
    const phi2 = lat * DEG;
    const dLam = (lon - centreLon) * DEG;
    const cosAngle = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLam);
    const miles = Math.acos(Math.max(-1, Math.min(1, cosAngle))) * radius;
    const bearing = initialBearing([centreLon, centreLat], [lon, lat]) * DEG;
    return [width / 2 + miles * pxPerMile * Math.sin(bearing), height / 2 - miles * pxPerMile * Math.cos(bearing)];
  };

  const startAngle = pointy ? 30 : 0;
  const stepX = pointy ? hexPx : 1.5 * r;
  const stepY = pointy ? 1.5 * r : hexPx;
  // Every hex that touches the frame is drawn. Hexes that run past the edge are cut off at it,
  // the way Foundry shows the grid, and are marked as partial.
  const hexFeatures = [];
  const parity = (n) => ((n % 2) + 2) % 2;
  const firstColumn = overrides.skipHexes ? 0 : -1;
  const lastColumn = overrides.skipHexes ? -1 : Math.ceil(width / stepX) + 1;
  for (let i = firstColumn; i <= lastColumn; i++) {
    for (let j = -1; j <= Math.ceil(height / stepY) + 1; j++) {
      let cx;
      let cy;
      if (pointy) {
        cx = hexPx / 2 + hexPx * i + (parity(j) === shifted ? hexPx / 2 : 0);
        cy = r + stepY * j;
      } else {
        cx = r + stepX * i;
        cy = hexPx / 2 + hexPx * j + (parity(i) === shifted ? hexPx / 2 : 0);
      }
      const corners = [];
      for (let k = 0; k < 6; k++) {
        const angle = (startAngle + 60 * k) * DEG;
        corners.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
      }
      const partial = corners.some(([x, y]) => x < -1 || y < -1 || x > width + 1 || y > height + 1);
      const shape = partial ? clipPolygon(corners, width, height) : corners;
      if (shape.length < 3 || polygonArea(shape) < 4) continue;
      const ring = [...shape, shape[0]].map(([x, y]) => toLonLat(x, y));
      hexFeatures.push({ type: "Feature", properties: { partial }, geometry: { type: "Polygon", coordinates: [ring] } });
    }
  }

  // The frame's edges are curved on a globe, so draw them as many short steps
  const steps = 48;
  const outlinePoints = [];
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat((width * i) / steps, 0));
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat(width, (height * i) / steps));
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat(width - (width * i) / steps, height));
  for (let i = 0; i < steps; i++) outlinePoints.push(toLonLat(0, height - (height * i) / steps));
  outlinePoints.push(outlinePoints[0]);
  const lons = outlinePoints.map((c) => c[0]);
  const lats = outlinePoints.map((c) => c[1]);
  const topLat = Math.max(...lats);
  const bottomLat = Math.min(...lats);

  const farthest = Math.hypot(width / 2, height / 2) / pxPerMile / radius;   // corner distance, in radians
  const distortion = (farthest / Math.sin(farthest) - 1) * 100;
  const accuracy = `True-scale image: distances from the center are exact and the corners are stretched by about ${distortion.toFixed(2)}%.`;

  return {
    pxPerMile, radius, zoom,
    // Whether the frame is so close to a pole that the map cannot draw it as a shape of its own
    polar: (Math.max(topLat, -bottomLat) > 80 || [90, -90].some((pole) => {
      const [x, y] = toPixel(centreLon, pole);
      return Math.sign(pole) === Math.sign(centreLat) && x >= 0 && y >= 0 && x <= width && y <= height;
    })),
    wikiZoom: Math.log2((pxPerMile * Math.cos(centreLat * DEG) * circumference) / 512),
    hexes: { type: "FeatureCollection", features: hexFeatures },
    outline: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: outlinePoints } },
    bounds: [[Math.min(...lons), bottomLat], [Math.max(...lons), topLat]],
    // Values the scene builder needs later
    toLonLat, toPixel, width, height, hexesWide, hexesHigh, hexPx, hexMiles, flatMiles, pointy, even, circumference, centreLon, centreLat,
    shortSummary: `${[width, height].map((side) => (side / pxPerMile).toFixed(side / pxPerMile < 10 ? 1 : 0)).join(" x ")} miles.`,
    summary:
      `Hex map frame: ${hexesWide} x ${hexesHigh} hexes, about ` +
      `${(width / pxPerMile).toFixed(0)} x ${(height / pxPerMile).toFixed(0)} miles, each hex ${flatMiles} miles flat to flat. ` +
      `Center: ${centreLat.toFixed(2)}, ${centreLon.toFixed(2)}. ${accuracy}`
  };
}
