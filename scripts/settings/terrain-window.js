// The window Terrain Style, with its examples.

import { MODULE_ID } from "../constants.js";
import { seededRandom } from "../look/noise.js";
import { ART, shoreColours, withAlpha } from "../look/palette.js";
import { SCATTER_KINDS, snowCover } from "../look/symbols.js";
import { BLEND_NAMES, BLENDS, DENSITY_RANGE, mountainDensity, NARROW_NAMES, narrowRanges, SHORE_RANGE, shoreCount, SLIDER_REACH, sliderValue, SYMBOL_NAMES, SYMBOL_RANGE, symbolOn, symbolSize, terrainBlend, toSlider, woodEdges } from "./options.js";
import { localize, localizeHtml } from "../text.js";

// A narrow strip of mountains, filled as chosen
function drawNarrowExample(canvas, choice, shown, look) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const middle = (x) => height * 0.62 + 12 * Math.sin(x / 45);
  ctx.fillStyle = ART.land;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  for (let x = 0; x <= width; x += 5) ctx.lineTo(x, middle(x) - 12);
  for (let x = width; x >= 0; x -= 5) ctx.lineTo(x, middle(x) + 12);
  ctx.fillStyle = ART.tints.mountains;
  ctx.fill();
  if (!shown) return;
  const kind = SCATTER_KINDS.find((k) => k.terrain === "mountains");
  const tall = { strict: 15, moderate: 32, bold: 48 }[choice];
  ctx.strokeStyle = ART.lines.mountains ?? ART.ink;
  ctx.lineWidth = choice === "strict" ? 1 : 1.6;
  ctx.lineJoin = ctx.lineCap = "round";
  const rand = seededRandom(5);
  for (let x = tall * 0.7; x < width; x += tall * (1.05 + rand() * 0.35)) kind.draw(ctx, x, middle(x) + 8, tall * (0.85 + rand() * 0.3), seededRandom(Math.round(x)), look);
}

// The lower edge of a wood, with trees as chosen
function drawWoodExample(canvas, choice, shown) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const edge = (x) => height * 0.55 + 8 * Math.sin(x / 38);
  ctx.fillStyle = ART.land;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= width; x += 5) ctx.lineTo(x, edge(x));
  ctx.lineTo(width, 0);
  ctx.fillStyle = ART.tints.forest;
  ctx.fill();
  if (!shown) return;
  const kind = SCATTER_KINDS.find((k) => k.terrain === "forest");
  ctx.strokeStyle = ART.lines.forest ?? ART.ink;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = ctx.lineCap = "round";
  const rand = seededRandom(11);
  const lowest = { strict: -5, moderate: 14, bold: 28 }[choice];   // where the foot of the front row stands, below the edge
  for (let row = 5; row >= 0; row--) {
    for (let x = (row % 2) * 12 - 4; x < width + 12; x += 21 + rand() * 6) kind.draw(ctx, x, edge(x) + lowest - row * 17 + rand() * 4, 30 + rand() * 6, seededRandom(Math.round(x * 5 + row)), { inside: row > 0 });
  }
}

function drawShoreExample(ctx, width, height, count, shadow) {
  ctx.fillStyle = shoreColours().water;
  ctx.fillRect(0, 0, width, height);
  const coast = (away) => {
    ctx.beginPath();
    for (let x = -10; x <= width + 10; x += 5) ctx.lineTo(x, height * 0.72 - away + 9 * Math.sin(x / 26) + 4 * Math.sin(x / 9));
  };
  ctx.strokeStyle = shoreColours().ink;
  ctx.lineWidth = 1.6;
  for (let k = 1; k <= count; k++) {
    coast(k * 10);
    ctx.globalAlpha = 0.7 * (1 - (k - 1) / (count + 0.5));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  coast(0);
  ctx.strokeStyle = ART.ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.lineTo(width + 10, height);
  ctx.lineTo(-10, height);
  ctx.fillStyle = ART.land;
  ctx.fill();
  if (!shadow) return;
  ctx.save();
  ctx.clip();
  coast(0);
  ctx.strokeStyle = withAlpha(shoreColours().shade, 0.07);
  for (let wide = 4; wide <= 28; wide += 4) {
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  ctx.restore();
}

// Three terrains side by side, faded as chosen
function drawBlendExample(canvas, choice) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const half = (BLENDS[choice] * 130) / 2 / width;   // as if a hex were 130 pixels wide
  const colours = [ART.tints.forest, ART.land, ART.tints.mountains];
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  for (const [i, at] of [1 / 3, 2 / 3].entries()) {
    gradient.addColorStop(at - half, colours[i]);
    gradient.addColorStop(at + half, colours[i + 1]);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

// The switches in the window below and the settings they belong to
const SYMBOL_SWITCHES = { round: "roundPeaks", snow: "snowPeaks", hatch: "hatchPeaks", shadow: "shoreShadow", rivers: "riverShadow", shore: "shoreLines" };

// The window behind the "Adjust Terrain Style" button in the export window: a size for each kind of symbol, with an example
export class TerrainSymbolSettings extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "golarion-hex-mapper-symbols",
    tag: "form",
    window: { title: "GHM.TerrainStyle.Title", icon: "fa-solid fa-mountain", contentClasses: ["standard-form"] },
    position: { width: 560 },
    form: { handler: TerrainSymbolSettings.#save, closeOnSubmit: true },
    actions: { reset: TerrainSymbolSettings.#reset }
  };

  async _renderHTML() {
    const sliders = Object.entries(SYMBOL_NAMES).map(([terrain, name]) => [terrain, name, SYMBOL_RANGE, symbolSize(terrain)]);
    sliders.splice(1, 0, ["density", "GHM.TerrainStyle.Density", DENSITY_RANGE, mountainDensity()]);
    sliders.push(["shoreCount", "GHM.TerrainStyle.ShoreCount", SHORE_RANGE, shoreCount()]);
    const rows = sliders.map(([terrain, name, limits, size]) => {
      const percent = terrain !== "shoreCount";
      const range = percent ? { min: -SLIDER_REACH, max: SLIDER_REACH, step: 0.5 } : limits;
      const value = percent ? toSlider(limits, size) : size;
      const row = document.createElement("div");
      row.className = "form-group";
      row.innerHTML = `<label for="ghm-size-${terrain}">${localizeHtml(name)}</label>
        <div class="form-fields ghm-example-row">
          <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="${terrain}"></canvas>
          <input type="range" id="ghm-size-${terrain}" name="${terrain}" min="${range.min}" max="${range.max}" step="${range.step}">
          <output></output>
        </div>`;
      row.querySelector("input").value = value;
      if (SYMBOL_NAMES[terrain]) {
        const box = document.createElement("input");
        box.type = "checkbox";
        box.name = `show-${terrain}`;
        box.checked = symbolOn(terrain);
        box.ariaLabel = box.title = localize("GHM.TerrainStyle.DrawSymbols", { name: localize(name) });
        row.querySelector(".form-fields").prepend(box);
      }
      return row;
    });
    const switches = (title, boxes) => {
      const row = document.createElement("div");
      row.className = "form-group";
      row.innerHTML = `<label>${localizeHtml(title)}</label><div class="form-fields ghm-switches">${boxes.map(([name, text]) => `<label class="checkbox"><input type="checkbox" name="${name}"> ${localizeHtml(text)}</label>`).join("")}</div>`;
      for (const [name] of boxes) row.querySelector(`[name="${name}"]`).checked = game.settings.get(MODULE_ID, SYMBOL_SWITCHES[name]);
      return row;
    };
    rows.splice(rows.length - 1, 0, switches("GHM.TerrainStyle.Coast", [["shadow", "GHM.TerrainStyle.CoastShadow"], ["rivers", "GHM.TerrainStyle.RiverShadow"], ["shore", "GHM.TerrainStyle.ShoreLines"]]));
    rows.splice(2, 0, switches("GHM.TerrainStyle.MountainStyle", [["round", "GHM.TerrainStyle.Rounded"], ["snow", "GHM.TerrainStyle.Snow"], ["hatch", "GHM.TerrainStyle.Hatched"]]));
    const narrow = document.createElement("div");
    narrow.className = "form-group";
    narrow.innerHTML = `<label for="ghm-narrow-ranges">${localizeHtml("GHM.TerrainStyle.Narrow")}</label>
      <div class="form-fields ghm-example-row">
        <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="narrow"></canvas>
        <select id="ghm-narrow-ranges" name="narrow">${Object.entries(NARROW_NAMES).map(([id, name]) => `<option value="${id}">${localizeHtml(name)}</option>`).join("")}</select>
      </div>
      <p class="hint">${localizeHtml("GHM.TerrainStyle.NarrowHint")}</p>`;
    narrow.querySelector("select").value = narrowRanges();
    rows.splice(2, 0, narrow);
    const wood = document.createElement("div");
    wood.className = "form-group";
    wood.innerHTML = `<label for="ghm-forest-edges">${localizeHtml("GHM.TerrainStyle.ForestEdges")}</label>
      <div class="form-fields ghm-example-row">
        <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="wood"></canvas>
        <select id="ghm-forest-edges" name="wood">${Object.entries(NARROW_NAMES).map(([id, name]) => `<option value="${id}">${localizeHtml(name)}</option>`).join("")}</select>
      </div>
      <p class="hint">${localizeHtml("GHM.TerrainStyle.ForestEdgesHint")}</p>`;
    wood.querySelector("select").value = woodEdges();
    rows.splice(rows.findIndex((row) => row.querySelector('[data-terrain="forest"]')) + 1, 0, wood);
    const blend = document.createElement("div");
    blend.className = "form-group";
    blend.innerHTML = `<label for="ghm-terrain-blend">${localizeHtml("GHM.TerrainStyle.Blend")}</label>
      <div class="form-fields ghm-example-row">
        <canvas class="ghm-symbol-example" width="280" height="112" data-terrain="blend"></canvas>
        <select id="ghm-terrain-blend" name="blend">${Object.entries(BLEND_NAMES).map(([id, name]) => `<option value="${id}">${localizeHtml(name)}</option>`).join("")}</select>
      </div>
      <p class="hint">${localizeHtml("GHM.TerrainStyle.BlendHint")}</p>`;
    blend.querySelector("select").value = terrainBlend();
    rows.unshift(blend);
    const footer = document.createElement("footer");
    footer.className = "form-footer";
    footer.innerHTML = `<button type="button" data-action="reset"><i class="fa-solid fa-arrow-rotate-left"></i> ${localizeHtml("GHM.TerrainStyle.UseDefaults")}</button>
      <button type="submit"><i class="fa-solid fa-floppy-disk"></i> ${localizeHtml("GHM.TerrainStyle.Save")}</button>`;
    return [...rows, footer];
  }

  _replaceHTML(parts, content) {
    content.replaceChildren(...parts);
    content.addEventListener("input", () => this.#showExamples());
    this.#showExamples();
  }

  // Draws each symbol at the size its slider stands at, in the colors of the current scheme
  #showExamples() {
    const { elements } = this.form;
    for (const canvas of this.form.querySelectorAll(".ghm-symbol-example")) {
      const { terrain } = canvas.dataset;
      if (terrain === "blend") {
        drawBlendExample(canvas, elements.blend.value);
        continue;
      }
      if (terrain === "wood") {
        const shown = elements["show-forest"].checked;
        elements.wood.disabled = !shown;
        drawWoodExample(canvas, elements.wood.value, shown);
        continue;
      }
      if (terrain === "narrow") {
        const shown = elements["show-mountains"].checked;
        elements.narrow.disabled = !shown;
        drawNarrowExample(canvas, elements.narrow.value, shown, { snow: 0, round: elements.round.checked, hatch: elements.hatch.checked });
        continue;
      }
      const size = terrain === "shoreCount" ? Number(elements[terrain].value) : sliderValue(elements[terrain]);
      const shownSize = terrain === "shoreCount" ? String(size) : `${Math.round(size * 100)}%`;
      canvas.parentElement.querySelector("output").textContent = shownSize;
      elements[terrain].setAttribute("aria-valuetext", shownSize);
      const ctx = canvas.getContext("2d");
      if (terrain === "shoreCount") {
        elements[terrain].disabled = !elements.shore.checked;
        drawShoreExample(ctx, canvas.width, canvas.height, elements.shore.checked ? size : 0, elements.shadow.checked);
        continue;
      }
      const ground = terrain === "density" ? "mountains" : terrain;
      const kind = SCATTER_KINDS.find((k) => k.terrain === ground);
      ctx.fillStyle = ART.tints[ground] ?? ART.land;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const shown = elements[`show-${ground}`].checked;
      elements[terrain].disabled = !shown;
      if (ground === "mountains") for (const name of ["round", "snow", "hatch"]) elements[name].disabled = !shown;
      if (!shown) continue;
      ctx.strokeStyle = ART.lines[ground] ?? ART.ink;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = ctx.lineCap = "round";
      const look = ground === "mountains" ? { snow: snowCover(1, 45, elements.snow.checked), round: elements.round.checked, hatch: elements.hatch.checked } : undefined;
      if (terrain === "density") {   // a small range
        const rand = seededRandom(8);
        const step = 46 / size;
        for (let y = 40; y < canvas.height + 30; y += step * 0.75) {
          for (let x = rand() * step - 10; x < canvas.width + 20; x += step * (0.8 + rand() * 0.4)) kind.draw(ctx, x, y + rand() * 8, 30 + rand() * 14, seededRandom(Math.round(x * 7 + y)), look);
        }
        continue;
      }
      const height = (terrain === "mountains" ? 50 : terrain === "forest" ? 34 : 18) * size;
      const middle = canvas.height / 2 + height * (0.5 - (kind.foot ?? 0) / 2);
      for (const [k, x] of [0.2, 0.5, 0.8].entries()) kind.draw(ctx, canvas.width * x, middle, height, seededRandom(40 + k), look);
    }
  }

  // Only moves the sliders; nothing changes until they are saved
  static #reset() {
    for (const name of [...Object.keys(SYMBOL_NAMES), "density"]) this.form.elements[name].value = 0;   // 100%
    for (const terrain of Object.keys(SYMBOL_NAMES)) this.form.elements[`show-${terrain}`].checked = true;
    this.form.elements.shoreCount.value = 3;
    this.form.elements.narrow.value = game.settings.settings.get(`${MODULE_ID}.narrowRanges`).default;
    this.form.elements.wood.value = game.settings.settings.get(`${MODULE_ID}.forestEdges`).default;
    this.form.elements.blend.value = game.settings.settings.get(`${MODULE_ID}.terrainBlend`).default;
    for (const [name, setting] of Object.entries(SYMBOL_SWITCHES)) this.form.elements[name].checked = game.settings.settings.get(`${MODULE_ID}.${setting}`).default;
    this.#showExamples();
  }

  static async #save(event, form) {
    const sizes = Object.fromEntries(Object.keys(SYMBOL_NAMES).map((terrain) => [terrain, sliderValue(form.elements[terrain])]));
    await game.settings.set(MODULE_ID, "symbolSizes", sizes);
    await game.settings.set(MODULE_ID, "symbolsOff", Object.fromEntries(Object.keys(SYMBOL_NAMES).filter((terrain) => !form.elements[`show-${terrain}`].checked).map((terrain) => [terrain, true])));
    await game.settings.set(MODULE_ID, "mountainDensity", sliderValue(form.elements.density));
    await game.settings.set(MODULE_ID, "narrowRanges", form.elements.narrow.value);
    await game.settings.set(MODULE_ID, "forestEdges", form.elements.wood.value);
    await game.settings.set(MODULE_ID, "terrainBlend", form.elements.blend.value);
    await game.settings.set(MODULE_ID, "shoreCount", Number(form.elements.shoreCount.value));
    for (const [name, setting] of Object.entries(SYMBOL_SWITCHES)) await game.settings.set(MODULE_ID, setting, form.elements[name].checked);
    await this.onSaved?.();
  }
}
