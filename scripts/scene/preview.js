// The preview in the window Add to the map.

import { drawMarks } from "../marks/draw-marks.js";
import { markBoxes, pinPaths } from "../marks/icons.js";
import { NOT_NEEDED } from "../render/hidden-map.js";

// The preview in the "Add to the map" window: the map just as it will be made, to zoom into and move around
export function mapPreview(canvas, view, busy) {
  const { frame } = view;
  const ctx = canvas.getContext("2d");
  const whole = canvas.width / frame.width;
  const closest = Math.max(1, whole * 3);
  const spot = { scale: whole, x: 0, y: 0 };   // the part in sight: its corner in the scene, and its scale
  let marks = null, options = {};
  let ground = null;   // the last finished picture of the ground, and the part it shows
  let turn = 0, timer = 0;

  const show = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (ground) {
      const { part } = ground, grown = spot.scale / part.scale;
      ctx.drawImage(ground.canvas, (part.x - spot.x) * spot.scale, (part.y - spot.y) * spot.scale, canvas.width * grown, canvas.height * grown);
    }
    if (marks) drawMarks(ctx, frame, marks, { ...spot, iconScale: marks.iconScale });
  };
  // Paints the ground again if it has changed or another part is in sight. Until then the old picture is moved along.
  const renew = async () => {
    const mine = ++turn;
    const part = { ...spot };
    const stage = `${view.ready()} ${view.style}`;   // from the quick drawing or the full one, and in which terrain style
    const key = JSON.stringify([part, !!options.symbols, options.grain, stage]);
    if (ground?.key === key) return;
    busy.hidden = false;
    try {
      const unwanted = () => mine !== turn;
      // The first time in each stage, the map is shown without its symbols until those are ready
      if (options.symbols && ground?.stage !== stage) {
        const plain = await view.paint(canvas.width, canvas.height, part, { ...options, symbols: false }, unwanted);
        if (unwanted()) return;
        ground = { canvas: plain, part, key: "", stage };
        show();
      }
      const painted = await view.paint(canvas.width, canvas.height, part, options, unwanted);
      if (unwanted()) return;
      ground = { canvas: painted, part, key, stage };
      show();
    } catch (error) {
      if (mine === turn && error?.message !== NOT_NEEDED) console.error("Golarion Hex Mapper | could not draw the preview:", error);
    } finally {
      if (mine === turn) busy.hidden = view.ready() || (!view.job && !view.failed);
    }
  };
  const move = (scale, x, y) => {
    spot.scale = Math.max(whole, Math.min(closest, scale));
    spot.x = Math.max(0, Math.min(frame.width - canvas.width / spot.scale, x));
    spot.y = Math.max(0, Math.min(frame.height - canvas.height / spot.scale, y));
    canvas.classList.toggle("ghm-zoomed", spot.scale > whole);
    show();
    clearTimeout(timer);
    timer = setTimeout(renew, 150);
  };
  // Zooms while the point at px, py on the canvas stays where it is
  const zoom = (factor, px = canvas.width / 2, py = canvas.height / 2) => {
    const scale = Math.max(whole, Math.min(closest, spot.scale * factor));
    move(scale, spot.x + px / spot.scale - px / scale, spot.y + py / spot.scale - py / scale);
  };
  const at = (event) => {
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) * canvas.width) / box.width, ((event.clientY - box.top) * canvas.height) / box.height];
  };
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoom(2 ** (-Math.sign(event.deltaY) * 0.4), ...at(event));
  }, { passive: false });
  let grip = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    grip = at(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!grip) return;
    const now = at(event);
    move(spot.scale, spot.x - (now[0] - grip[0]) / spot.scale, spot.y - (now[1] - grip[1]) / spot.scale);
    grip = now;
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => { grip = null; });

  return {
    zoom, whole: () => move(whole, 0, 0),
    update: ({ family, spots, pins, options: chosen, look }) => {
      options = { ...chosen };
      const extras = view.extras.draw(options, pinPaths(pins), markBoxes(frame, pins, spots, look.exportIconScale), family);
      marks = { extras, pins, spots, family, pictures: view.extras.pictures, iconScale: look.exportIconScale };
      show();
      return renew();
    },
    stop: () => { turn++; clearTimeout(timer); view.closed = true; }
  };
}
