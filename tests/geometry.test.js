import assert from "node:assert/strict";
import { test } from "node:test";
import { clipPolygon, destinationPoint, initialBearing, polygonArea, WORLD_CIRCUMFERENCE } from "../scripts/geometry.js";

const RADIUS = WORLD_CIRCUMFERENCE / (2 * Math.PI);
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

test("a quarter of the way around the world", () => {
  const [lon, lat] = destinationPoint([0, 0], 90, WORLD_CIRCUMFERENCE / 4, RADIUS);
  near(lon, 90);
  near(lat, 0);
  near(destinationPoint([0, 0], 0, WORLD_CIRCUMFERENCE / 4, RADIUS)[1], 90);
});

test("bearings along the compass directions", () => {
  near(initialBearing([0, 0], [0, 10]), 0);
  near(initialBearing([0, 0], [10, 0]), 90);
  near(initialBearing([0, 0], [0, -10]), 180);
  near(initialBearing([0, 0], [-10, 0]), 270);
});

test("the bearing to a destination is the bearing travelled", () => {
  for (const bearing of [10, 135, 300]) near(initialBearing([-8, 43], destinationPoint([-8, 43], bearing, 200, RADIUS)), bearing);
});

test("polygons are cut at the edges of the rectangle", () => {
  const inside = [[1, 1], [3, 1], [3, 3], [1, 3]];
  assert.deepEqual(clipPolygon(inside, 10, 10), inside);
  near(polygonArea(clipPolygon([[-5, -5], [5, -5], [5, 5], [-5, 5]], 10, 10)), 25);
  assert.equal(clipPolygon([[20, 20], [30, 20], [30, 30]], 10, 10).length, 0);
});

test("the area does not depend on the direction of the points", () => {
  const triangle = [[0, 0], [4, 0], [0, 3]];
  near(polygonArea(triangle), 6);
  near(polygonArea([...triangle].reverse()), 6);
});
