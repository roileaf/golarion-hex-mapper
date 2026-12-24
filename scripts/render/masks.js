// Tools for areas in a grid: growing, shrinking, distances and outlines.

// Grows (or shrinks) a mask by one pixel in every direction
export function morphMask(source, width, height, grow) {
  const combine = (a, b, c) => (grow ? (a | b | c) : (a & b & c));
  const middle = new Uint8Array(source.length);
  const result = new Uint8Array(source.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const here = source[row + x];
      middle[row + x] = combine(x > 0 ? source[row + x - 1] : here, here, x < width - 1 ? source[row + x + 1] : here);
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const here = middle[i];
      result[i] = combine(y > 0 ? middle[i - width] : here, here, y < height - 1 ? middle[i + width] : here);
    }
  }
  return result;
}

// Fills one-pixel gaps (such as seams between map tiles) so they do not look like edges
export const closeMask = (mask, width, height) => morphMask(morphMask(mask, width, height, true), width, height, false);

// For every pixel inside the mask, the distance to the nearest pixel outside it (in thirds of a pixel).
// The picture's own border does not count as an edge.
export function distanceInside(mask, width, height) {
  const far = 65000;
  const dist = new Uint16Array(width * height);
  for (let i = 0; i < dist.length; i++) dist[i] = mask[i] ? far : 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let value = dist[i];
      if (value === 0) continue;
      if (x > 0) value = Math.min(value, dist[i - 1] + 3);
      if (y > 0) {
        value = Math.min(value, dist[i - width] + 3);
        if (x > 0) value = Math.min(value, dist[i - width - 1] + 4);
        if (x < width - 1) value = Math.min(value, dist[i - width + 1] + 4);
      }
      dist[i] = value;
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      let value = dist[i];
      if (value === 0) continue;
      if (x < width - 1) value = Math.min(value, dist[i + 1] + 3);
      if (y < height - 1) {
        value = Math.min(value, dist[i + width] + 3);
        if (x < width - 1) value = Math.min(value, dist[i + width + 1] + 4);
        if (x > 0) value = Math.min(value, dist[i + width - 1] + 4);
      }
      dist[i] = value;
    }
  }
  return dist;
}

// Numbers the connected areas of a mask that have at least this many pixels; 0 is everything else
export function largeAreas(mask, width, height, least) {
  const result = new Uint32Array(mask.length);
  const seen = new Uint8Array(mask.length);
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const area = [start];
    seen[start] = 1;
    const look = (near) => {
      if (near < 0 || near >= mask.length || seen[near] || !mask[near]) return;
      seen[near] = 1;
      area.push(near);
    };
    for (let k = 0; k < area.length; k++) {
      const i = area[k], x = i % width;
      if (x) look(i - 1);
      if (x < width - 1) look(i + 1);
      look(i - width);
      look(i + width);
    }
    if (area.length >= least) for (const i of area) result[i] = start + 1;
  }
  return result;
}

// Traces the line where a field of numbers crosses a level, such as the shore between water and land.
// "keep" can leave parts out, which makes a broken, hand-drawn line.
export function traceLevel(field, width, height, level, scale, sample, left, top, keep) {
  const path = new Path2D();
  // The middle of a sampled pixel, in scene pixels
  const at = (value, start) => start + value * scale + sample / 2;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      const a = field[i] - level, b = field[i + 1] - level, c = field[i + width + 1] - level, d = field[i + width] - level;
      const inside = (a > 0) + (b > 0) + (c > 0) + (d > 0);
      if (inside === 0 || inside === 4 || (keep && !keep(x, y))) continue;
      const cuts = [];
      if (a > 0 !== b > 0) cuts.push(x + a / (a - b), y);
      if (b > 0 !== c > 0) cuts.push(x + 1, y + b / (b - c));
      if (d > 0 !== c > 0) cuts.push(x + d / (d - c), y + 1);
      if (a > 0 !== d > 0) cuts.push(x, y + a / (a - d));
      for (let k = 0; k + 3 < cuts.length; k += 4) {
        path.moveTo(at(cuts[k], left), at(cuts[k + 1], top));
        path.lineTo(at(cuts[k + 2], left), at(cuts[k + 3], top));
      }
    }
  }
  return path;
}

// Averages every number with its neighbours, so lines traced from it are smooth
export function smoothField(source, width, height) {
  const across = new Float32Array(source.length);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) across[i] = (source[x ? i - 1 : i] + 2 * source[i] + source[x < width - 1 ? i + 1 : i]) / 4;
  }
  const result = new Float32Array(source.length);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) result[i] = (across[y ? i - width : i] + 2 * across[i] + across[y < height - 1 ? i + width : i]) / 4;
  }
  return result;
}
