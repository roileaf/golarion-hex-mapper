// Saving pictures.

import { localize } from "../text.js";

// About how big the image file will be, until pieces of the map itself can be
// tried. Measured on real maps: bytes for each pixel at some quality settings. Woods and mountains take far more than open sea.
export function estimatedMegabytes({ width, height }, { quality, grain, symbols }) {
  const measured = [[0.5, 0.05], [0.8, 0.085], [0.9, 0.125], [1, 0.42]];
  const next = Math.max(1, measured.findIndex(([q]) => q >= quality));
  const [a, b] = [measured[next - 1], measured[next]];
  const bytes = (a[1] + ((b[1] - a[1]) * (quality - a[0])) / (b[0] - a[0])) * (symbols ? 1 : 0.5) * ({ light: 1.25, strong: 2 }[grain] ?? 1);
  const [least, most] = [0.4, 1.4].map((part) => (width * height * bytes * part) / 1048576);
  return least < 0.1 ? localize("GHM.Choices.SizeLessThan", { size: niceMegabytes(Math.max(0.1, most)) }) : localize("GHM.Choices.SizeBetween", { least: niceMegabytes(least), most: niceMegabytes(most) });
}

export const niceMegabytes = (size) => (size < 10 ? size.toFixed(size < 0.1 ? 2 : 1) : String(Math.round(size)));

export async function uploadFile(blob, fileName, folder) {
  const FilePickerClass = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const parts = folder.split("/");
  for (let i = 1; i <= parts.length; i++) {
    try { await FilePickerClass.createDirectory("data", parts.slice(0, i).join("/")); } catch (error) { /* already there */ }
  }
  const response = await FilePickerClass.upload("data", folder, new File([blob], fileName, { type: blob.type }), {}, { notify: false });
  if (!response?.path) throw new Error(localize("GHM.Errors.UploadRefused", { file: fileName }));
  return response.path;
}

export const canvasToBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(localize("GHM.Errors.ImageNotSaved")))), type, quality);
});

export function downloadBlob(blob, fileName) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
