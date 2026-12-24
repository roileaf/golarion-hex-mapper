// The wiki's place icons, in other colors.

import { MODULE_ID } from "../constants.js";
import { hexToRgb } from "../look/palette.js";
import { isCapital } from "./categories.js";
import { BLACK, PIN_RED } from "./colours.js";

// MapLibre asks for each icon by name the first time it needs it.
export function installIcons(mapInstance) {
  mapInstance.setMissingStyleImageResolver((name) => {
    const id = String(name);
    if (!id.startsWith("ghm-") || mapInstance.hasImage(id)) return;
    const wanted = /^ghm-(red|black|white)-(.+)$/.exec(id);
    if (wanted) {
      const white = mapInstance.getImage(wanted[2]);
      if (!white?.data) return;
      const colour = { red: PIN_RED, black: BLACK, white: "#ffffff" }[wanted[1]];
      mapInstance.addImage(id, recolourIcon(white.data, colour, wanted[2]), { pixelRatio: white.pixelRatio });
      return;
    }
  });
}

// Gives one of the wiki's icons (white with a dark outline) the chosen colour. Takes and returns raw pixels.
// Red works the way Foundry tints a pin. Black is the icon inverted, which gives a light outline. Exceptions:
// - capitals: the star and the ring get the colour. Black is the wiki's own icon; white is that inverted, with a
//   black circle around it, so the result is a little larger
// - the black temple: inverted it would be mostly light lines, so it is all black with a light outer edge
function recolourIcon({ width, height, data }, colour, name) {
  const capital = isCapital(name);
  const pixels = new Uint8ClampedArray(data);
  const red = hexToRgb(PIN_RED);
  const inverted = colour === (capital ? "#ffffff" : BLACK);
  for (let i = 0; i < data.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      // The wiki's dark is not quite black (20), so a capital's white is stretched to be really white
      if (inverted) pixels[i + k] = capital ? 275 - data[i + k] * 1.08 : 255 - data[i + k];
      else if (colour === PIN_RED) pixels[i + k] = capital ? Math.max(data[i + k], red[k]) : (data[i + k] * red[k]) / 255;
    }
  }
  const temple = colour === BLACK && name.includes("temple");
  if (!temple && !(capital && inverted)) return { width, height, data: pixels };

  // The part of the picture the icon takes up
  const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 127;
  let first = width, last = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (solid(x, y)) { first = Math.min(first, x); last = Math.max(last, x); }
  const line = Math.max(1.5, (last - first + 1) * 0.075);
  const reach = Math.ceil(line + 1);
  // How much of a line along the edge covers this spot, from 0 to 1
  const around = [];   // the spots within reach, nearest first
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (Math.hypot(dx, dy) < line + 0.5) around.push([dx, dy, Math.hypot(dx, dy)]);
  around.sort((a, b) => a[2] - b[2]);
  const edge = (x, y, isEdge) => {
    const nearest = around.find(([dx, dy]) => isEdge(x + dx, y + dy))?.[2] ?? Infinity;
    return Math.min(1, Math.max(0, line + 0.5 - nearest));
  };

  if (temple) {
    // Everything around the temple, but not the gaps between its pillars
    const w = width + 2, h = height + 2;
    const outside = new Uint8Array(w * h);
    const queue = [0];
    outside[0] = 1;
    while (queue.length) {
      const at = queue.pop();
      const x = at % w, y = (at - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || outside[ny * w + nx] || solid(nx - 1, ny - 1)) continue;
        outside[ny * w + nx] = 1;
        queue.push(ny * w + nx);
      }
    }
    const isOutside = (x, y) => x < 0 || y < 0 || x >= width || y >= height || outside[(y + 1) * w + x + 1] === 1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels.fill(235 * edge(x, y, isOutside), (y * width + x) * 4, (y * width + x) * 4 + 3);
    return { width, height, data: pixels };
  }

  const pad = first < reach ? reach : 0;   // room for the circle, if the icon fills its picture
  const w = width + pad * 2, h = height + pad * 2;
  const result = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x - pad, py = y - pad, to = (y * w + x) * 4, from = (py * width + px) * 4;
      const own = px >= 0 && py >= 0 && px < width && py < height ? data[from + 3] / 255 : 0;
      const all = own === 1 ? 1 : own + edge(px, py, solid) * (1 - own);
      if (all > 0) for (let k = 0; k < 3; k++) result[to + k] = own ? (pixels[from + k] * own) / all : 0;
      result[to + 3] = all * 255;
    }
  }
  return { width: w, height: h, data: result };
}

// The same for a loaded picture
export function tintPicture(image, colour, name, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth * scale;
  canvas.height = image.naturalHeight * scale;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width, height, data } = recolourIcon(ctx.getImageData(0, 0, canvas.width, canvas.height), colour, name);
  canvas.width = width;
  canvas.height = height;
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
}

// Loads icon files in the chosen colour. A file that cannot be loaded gives null.
export async function loadIconPictures(paths, colour) {
  const pictures = new Map();
  await Promise.all([...new Set(paths)].map(async (path) => {
    const image = new Image();
    image.src = foundry.utils.getRoute(path);
    pictures.set(path, await image.decode().then(() => tintPicture(image, colour, path), () => null));
  }));
  return pictures;
}

// The boxes that pins and names take up in the scene
export const LEAST_PIN = 32;   // the smallest pin Foundry can save
export const pinSizeIn = (frame, iconScale) => Math.max(LEAST_PIN, frame.hexPx * 0.16) * 2 * iconScale;   // at 100% twice the wiki's size, as names are

export const markBoxes = (frame, pins, spots, iconScale) => {
  const size = pinSizeIn(frame, iconScale);
  return [...spots, ...pins.map((pin) => ({ left: pin.x - size / 2, top: pin.y - size / 2, width: size, height: size }))];
};

// The icon files a scene's legend has to explain
export const pinPaths = (pins) => pins.map((pin) => pinIcon(pin).src);

// The wiki map's own icon for each kind of place. Foundry does not allow pins under 32 pixels, so the
// pictures have empty space around the icon: a 32 pixel pin shows it at twice the wiki's size.
const PIN_ICONS = new Set([
  "city-major", "city-major-capital", "city-large", "city-large-capital", "city-medium", "city-medium-capital",
  "city-small", "city-small-capital", "location-castle", "location-castle-ruin", "location-city-ruins", "location-graveyard",
  "location-manor-house", "location-mountain", "location-other", "location-temple", "location-tower"
]);

// The picture and tint for a place in the chosen colour. Foundry's tint only colours the white parts, so black icons
// and most capitals have pictures of their own.
export function pinIcon(place, colour = "#ffffff") {
  const fallback = { capital: "city-large-capital", city: "city-large", town: "city-small" }[place.category] ?? "location-other";
  const name = PIN_ICONS.has(place.icon) ? place.icon : fallback;
  const folder = { "#ffffff": "pins-white", [BLACK]: "pins-black", [PIN_RED]: "pins-red" }[colour];
  const own = folder && (colour === BLACK) !== isCapital(name);
  return { src: `modules/${MODULE_ID}/sprites/${own ? folder : "pins"}/${name}.png`, tint: colour === PIN_RED && !own ? colour : "#ffffff" };
}
