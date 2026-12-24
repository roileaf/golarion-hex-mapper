// The poles, for which the map file has no data.

import { makeNoise } from "../look/noise.js";
import { ART } from "../look/palette.js";

export const AIM_LATITUDE = 85;        // MapLibre's globe cannot be aimed (centred) beyond about this latitude
export const CAP_LATITUDE = 85.0511;   // web map tiles contain no data beyond this latitude

// The map data ends at about 85 degrees. Around both poles that edge is ice, so the ice goes on from there. Its colour
// in the file is that of ice over land in the north and ice over the sea in the south.
export const capColour = (sign) => (!ART.wiki ? ART.tints.ice : sign > 0 ? "#FDFBF7" : "#DAE7FC");

// Fills the parts of the picture beyond the map data's northern or southern edge. scale is 0.5 for the terrain masks.
export function paintPolarCaps(context, frame, colour, scale = 1) {
  for (const sign of [1, -1]) {
    if (sign * frame.centreLat < 60) continue;
    context.save();
    context.fillStyle = colour(sign);
    context.beginPath();
    for (let i = 0; i <= 360; i++) {
      const [x, y] = frame.toPixel(frame.centreLon - 180 + i, sign * CAP_LATITUDE);
      if (i === 0) context.moveTo(x * scale, y * scale);
      else context.lineTo(x * scale, y * scale);
    }
    context.closePath();
    context.fill();
    context.restore();
  }
}

// One mountain range in the north runs into the edge of the map data, and MapLibre would stretch it to a point at the
// pole. This piece of ice covers that, so the range ends in a ragged edge of its own.
export function polarIce() {
  const noise = makeNoise(85);
  const edge = [];
  for (let lon = 4; lon <= 36; lon += 0.1) {
    const side = Math.abs(lon - 20) / 11;
    const rough = [[2.5, 0.45], [0.8, 0.2], [0.25, 0.08]].reduce((sum, [size, part]) => sum + noise(lon / size, size * 7) * part, 0);
    edge.push([lon, 84.95 - 0.5 * side ** 3 - rough]);
  }
  return { type: "Feature", properties: { color: "#FDFBF7" }, geometry: { type: "Polygon", coordinates: [[...edge, [36, 90], [4, 90], edge[0]]] } };
}
