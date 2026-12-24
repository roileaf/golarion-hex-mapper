import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { buildFrame, imageSize } from "../scripts/frame.js";
import { polygonArea } from "../scripts/geometry.js";

let settings;
globalThis.game = { settings: { get: (id, key) => settings[key] } };
beforeEach(() => {
  settings = { hexPixels: 200, hexesWide: 17, hexesHigh: 14, hexMiles: 12, hexOrientation: "pointy", hexOffset: "odd" };
});
const near = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);
const LAYOUTS = ["pointy", "flat"].flatMap((hexOrientation) => ["odd", "even"].map((hexOffset) => ({ hexOrientation, hexOffset })));

test("shifted rows get half a hex of extra room", () => {
  const r = 200 / Math.sqrt(3);
  assert.deepEqual(imageSize(), { width: 3500, height: Math.round(r * 21.5) });
  assert.equal(imageSize({ hexesHigh: 1 }).width, 3400);   // no second row, so nothing is shifted
  settings.hexOffset = "even";
  assert.equal(imageSize({ hexesHigh: 1 }).width, 3500);
});

test("flat hexes swap the two directions", () => {
  const pointy = imageSize({ hexesWide: 9, hexesHigh: 6 });
  settings.hexOrientation = "flat";
  assert.deepEqual(imageSize({ hexesWide: 6, hexesHigh: 9 }), { width: pointy.height, height: pointy.width });
});

test("pixels and map positions convert both ways, near the poles too", () => {
  for (const [lon, lat] of [[-8, 43], [170, -60], [30, 88]]) {
    const frame = buildFrame(lon, lat, { skipHexes: true });
    for (const [x, y] of [[0, 0], [frame.width, 0], [1234, 567], [frame.width / 2, frame.height / 2]]) {
      const [px, py] = frame.toPixel(...frame.toLonLat(x, y));
      near(px, x, 0.01);
      near(py, y, 0.01);
    }
  }
});

test("each layout draws the chosen number of whole hexes", () => {
  for (const layout of LAYOUTS) {
    Object.assign(settings, layout);
    const { hexes } = buildFrame(-8, 43);
    assert.equal(hexes.features.filter((hex) => !hex.properties.partial).length, 17 * 14, JSON.stringify(layout));
  }
});

test("the drawn hexes cover the whole frame", () => {
  for (const layout of LAYOUTS) {
    Object.assign(settings, layout);
    const frame = buildFrame(-8, 43);
    const covered = frame.hexes.features.reduce((sum, hex) => sum + polygonArea(hex.geometry.coordinates[0].slice(0, -1).map((point) => frame.toPixel(...point))), 0);
    near(covered / (frame.width * frame.height), 1, 0.001);
  }
});

test("only frames near a pole are polar", () => {
  assert.equal(buildFrame(0, 43, { skipHexes: true }).polar, false);
  assert.equal(buildFrame(0, 89, { skipHexes: true }).polar, true);
});
