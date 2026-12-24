// Maths on the globe and on flat polygons. Nothing here needs Foundry.

export const DEG = Math.PI / 180;
export const WORLD_CIRCUMFERENCE = 24901;   // miles around Golarion at the equator, the same as the Earth

// Point reached by travelling a distance (in miles) from a start point on a given compass bearing.
export function destinationPoint([lon, lat], bearingDeg, miles, radius) {
  const delta = miles / radius;
  const theta = bearingDeg * DEG;
  const phi1 = lat * DEG;
  const lam1 = lon * DEG;
  const sinPhi2 = Math.sin(phi1) * Math.cos(delta) + Math.cos(phi1) * Math.sin(delta) * Math.cos(theta);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));
  const lam2 = lam1 + Math.atan2(Math.sin(theta) * Math.sin(delta) * Math.cos(phi1), Math.cos(delta) - Math.sin(phi1) * sinPhi2);
  return [lam2 / DEG, phi2 / DEG];
}

// Compass bearing you would set off on to get from the first point to the second.
export function initialBearing([lon1, lat1], [lon2, lat2]) {
  const phi1 = lat1 * DEG;
  const phi2 = lat2 * DEG;
  const dLam = (lon2 - lon1) * DEG;
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return ((Math.atan2(y, x) / DEG) + 360) % 360;
}

// Cuts a polygon down to the part inside a rectangle that runs from 0, 0 to width, height
export function clipPolygon(points, width, height) {
  const planes = [
    { inside: (p) => p[0] >= 0, cut: (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[0] <= width, cut: (a, b) => [width, a[1] + ((b[1] - a[1]) * (width - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[1] >= 0, cut: (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0] },
    { inside: (p) => p[1] <= height, cut: (a, b) => [a[0] + ((b[0] - a[0]) * (height - a[1])) / (b[1] - a[1]), height] }
  ];
  let output = points;
  for (const plane of planes) {
    const input = output;
    output = [];
    for (let i = 0; i < input.length; i++) {
      const current = input[i];
      const previous = input[(i + input.length - 1) % input.length];
      const currentInside = plane.inside(current);
      const previousInside = plane.inside(previous);
      if (currentInside) {
        if (!previousInside) output.push(plane.cut(previous, current));
        output.push(current);
      } else if (previousInside) {
        output.push(plane.cut(previous, current));
      }
    }
    if (!output.length) break;
  }
  return output;
}

export function polygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}
