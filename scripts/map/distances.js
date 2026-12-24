// Distances over the globe.

import { DEG, WORLD_CIRCUMFERENCE } from "../geometry.js";
import { localize } from "../text.js";

const toVector = ([lng, lat]) => [Math.cos(lat * DEG) * Math.cos(lng * DEG), Math.cos(lat * DEG) * Math.sin(lng * DEG), Math.sin(lat * DEG)];

// The angle between two places as seen from the middle of the world, in radians
export function angleBetween(a, b) {
  const [u, v] = [toVector(a), toVector(b)];
  const cross = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
  return Math.atan2(cross, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]);
}

// The shortest way between two places over the globe, as a number of points. Longitudes run on past 180 degrees.
function shortestWay(a, b) {
  const angle = angleBetween(a, b);
  const [u, v] = [toVector(a), toVector(b)];
  const steps = 2 * Math.max(1, Math.ceil(angle / DEG / 2));   // an even number, so one point is the middle
  const points = [a];
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    const [x, y, z] = Math.sin(angle) < 1e-9 ? u.map((c, i) => c + (v[i] - c) * t)
      : u.map((c, i) => (Math.sin((1 - t) * angle) * c + Math.sin(t * angle) * v[i]) / Math.sin(angle));
    let lng = Math.atan2(y, x) / DEG;
    lng += 360 * Math.round((points.at(-1)[0] - lng) / 360);
    points.push([lng, Math.atan2(z, Math.hypot(x, y)) / DEG]);
  }
  return points;
}

// A distance in miles, with kilometers in brackets; short ones in feet and meters
function distanceText(miles) {
  const rounded = (value) => value.toLocaleString("en-US", { maximumFractionDigits: value < 20 ? 1 : 0 });
  if (miles < 0.2) return localize("GHM.Map.ShortDistance", { feet: rounded(miles * 5280), meters: rounded(miles * 1609.344) });
  return localize("GHM.Map.Distance", { miles: rounded(miles), kilometers: rounded(miles * 1.609344) });
}

// What the map shows for a measured line: its points, the way between them and the length of each stretch
export function measureFeatures(line) {
  const milesPerRadian = WORLD_CIRCUMFERENCE / (2 * Math.PI);
  const feature = (type, coordinates, properties = {}) => ({ type: "Feature", properties, geometry: { type, coordinates } });
  const features = line.map((point) => feature("Point", point, { kind: "point" }));
  let from = line[0];
  for (const to of line.slice(1)) {
    const way = shortestWay(from, to);
    features.push(feature("LineString", way), feature("Point", way[(way.length - 1) / 2], { kind: "distance", text: distanceText(angleBetween(from, to) * milesPerRadian) }));
    from = way.at(-1);
  }
  return { type: "FeatureCollection", features };
}
