// Random numbers that are the same every time.

export function seededRandom(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth random values between 0 and 1 across an area, so woods and hills vary from place to place
export function makeNoise(seed) {
  const corner = (x, y) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const ease = (t) => t * t * (3 - 2 * t);
    const u = ease(x - x0), v = ease(y - y0);
    const top = corner(x0, y0) * (1 - u) + corner(x0 + 1, y0) * u;
    const bottom = corner(x0, y0 + 1) * (1 - u) + corner(x0 + 1, y0 + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}
