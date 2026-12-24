// The window Add to the map.

import { GRAINS } from "../look/paper.js";
import { mapDocument, mapState } from "../map/state.js";
import { LABEL_CATEGORIES, PLACE_CATEGORIES } from "../marks/categories.js";
import { labelKey, placeLabels } from "../marks/labels.js";
import { MAX_IMAGE_SIDE } from "../render/frame-image.js";
import { estimatedMegabytes, niceMegabytes } from "./files.js";
import { mapPreview } from "./preview.js";
import { REGION_COSTS, REGION_TERRAINS, regionCosts } from "./regions.js";
import { fromSlider, MARK_RANGE, markLook, savedImageQuality, SLIDER_REACH, toSlider } from "../settings/options.js";
import { TerrainSymbolSettings } from "../settings/terrain-window.js";
import { localize, localizeCount, localizeHtml } from "../text.js";

// Shows the "what to add" window and waits for an answer. Places can become pins and labels;
// other names (rivers, areas, regions) can only become labels. "view" holds what the preview needs.
// "before" is the answer that asked for another number of pixels per hex: its choices are kept, and its window is replaced.
export function askWhatToExport(items, saved, view = null, before = null) {
  return new Promise((resolve) => {
    const pinCats = { pole: true, capital: true, city: true, town: true, site: false, inside: false, ...(saved?.pinCats ?? {}) };
    const labelCats = { pole: true, capital: true, city: true, town: true, site: false, inside: false, river: true, area: true, region: true, ...(saved?.labelCats ?? {}) };
    const options = {
      playersSee: !!saved?.playersSee, playersSeeLabels: saved?.playersSeeLabels ?? true, symbols: !!saved?.symbols, grain: GRAINS[saved?.grain] ? saved.grain : "off",
      legend: saved?.legend ?? true, compass: saved?.compass ?? true, scale: saved?.scale ?? true,
      embedPins: !!saved?.embedPins, embedLabels: !!saved?.embedLabels, embedExtras: !!saved?.embedExtras,
      regions: !!saved?.regions, regionCosts: regionCosts(saved?.regionCosts)
    };
    const look = saved?.look ?? markLook();   // changed here, and saved when the hex map is made
    let quality = saved?.quality ?? savedImageQuality();
    const sameAs = labelKey;
    const showAnyway = new Set(look.showAnyway);   // names that stay although they cover another
    const always = (item, on) => {
      if (on) showAnyway.add(labelKey(item));
      else showAnyway.delete(labelKey(item));
      look.showAnyway = [...showAnyway];
    };
    const chosenOf = (kept, cats) => (i) => kept?.get(sameAs(i)) ?? !!cats[i.category];
    const pins = new Set(items.filter((i) => i.kind === "place").filter(chosenOf(before?.kept.pins, pinCats)).map((i) => i.id));
    const labels = new Set(items.filter(chosenOf(before?.kept.labels, labelCats)).map((i) => i.id));

    const overlay = document.createElement("div");
    overlay.className = "ghm-modal";
    const panelBox = document.createElement("div");
    panelBox.className = "ghm-modal-box";
    overlay.appendChild(panelBox);
    let column = panelBox;   // where the next part of the window goes
    const add = (tag, text, className) => {
      const element = document.createElement(tag);
      if (text !== undefined) element.textContent = text;
      if (className) element.className = className;
      column.appendChild(element);
      return element;
    };
    const checkbox = (checked, onChange, disabled = false, name = "") => {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked;
      input.disabled = disabled;
      if (name) input.setAttribute("aria-label", name);
      input.addEventListener("change", () => { onChange(input.checked); showPreview(); });
      return input;
    };
    const spacer = () => {
      const element = document.createElement("span");
      element.className = "ghm-modal-spacer";
      return element;
    };

    add("h2", localize("GHM.Choices.Title"));
    const columns = add("div", undefined, "ghm-modal-columns");
    const choices = document.createElement("div");
    const side = document.createElement("div");
    side.className = "ghm-modal-side";
    columns.append(choices, side);

    column = side;
    let preview = null;
    if (view) {
      const holder = add("div", undefined, "ghm-modal-view");
      const canvas = document.createElement("canvas");
      canvas.className = "ghm-modal-preview";
      canvas.width = view.picture.width;
      canvas.height = view.picture.height;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", localize("GHM.Choices.Preview"));
      const busy = document.createElement("span");
      busy.className = "ghm-modal-busy";
      const showBusy = (text, part) => {
        if (view.failed) return;
        const step = `${text ?? localize(view.ready() ? "GHM.Choices.Updating" : "GHM.Choices.Details")}${part ? ` ${Math.round(part * 100)}%` : ""}`;
        busy.textContent = view.ready() ? step : localize("GHM.Choices.Quick", { step });
      };
      showBusy();
      if (view.job) {
        view.job.tell = (text, part) => showBusy(text === localize("GHM.Progress.DrawingMap") ? localize("GHM.Choices.Details") : text, part);
        view.job.done.then(() => {
          if (view.closed) return;
          showBusy();
          showPreview();
        }, (error) => {
          if (view.closed) return;
          console.error("Golarion Hex Mapper | could not draw the map:", error);
          view.failed = true;
          busy.textContent = localize("GHM.Choices.DrawFailed", { error: error?.message ?? error });
          busy.hidden = false;
        });
      }
      preview = mapPreview(canvas, view, busy);
      const tools = document.createElement("div");
      tools.className = "ghm-modal-zoom";
      for (const [icon, key, act] of [["plus", "GHM.Choices.ZoomIn", () => preview.zoom(1.6)], ["minus", "GHM.Choices.ZoomOut", () => preview.zoom(1 / 1.6)], ["expand", "GHM.Choices.ShowWhole", () => preview.whole()]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.title = localize(key);
        button.setAttribute("aria-label", button.title);
        button.innerHTML = `<i class="fa-solid fa-${icon}"></i>`;
        button.addEventListener("click", act);
        tools.append(button);
      }
      holder.append(canvas, busy);
      column.append(tools);
    }
    // The size of the image, under the preview
    let showSize = () => {}, showSaved = () => {};
    if (view) {
      const { width, height, hexPx } = view.frame;
      const pixels = document.createElement("input");
      Object.assign(pixels, { type: "number", min: 20, max: 1000, step: 1, value: hexPx, title: localize("GHM.Choices.PixelsPerHexHint") });
      pixels.addEventListener("change", () => {
        const wanted = Math.min(1000, Math.max(20, Math.round(Number(pixels.value))));   // Foundry's grid cannot be smaller than 20
        if (!(Number(pixels.value) > 0) || wanted === hexPx) pixels.value = hexPx;
        else finish("resize", wanted);
      });
      const slider = document.createElement("input");
      Object.assign(slider, { type: "range", min: 0.5, max: 1, step: 0.05, value: quality, title: localize("GHM.Choices.ImageQualityHint") });
      const shown = document.createElement("output");
      const showQuality = () => { shown.textContent = `${Math.round(quality * 100)}%`; slider.setAttribute("aria-valuetext", shown.textContent); };
      slider.addEventListener("input", () => { quality = Number(slider.value); showQuality(); showSize(); saveSoon(); });
      showQuality();
      const row = add("div", undefined, "ghm-modal-image");
      for (const [id, key, ...controls] of [["hexPixels", "GHM.Choices.PixelsPerHex", pixels], ["imageQuality", "GHM.Choices.ImageQuality", slider, shown]]) {
        const label = document.createElement("label");
        label.textContent = localize(key);
        label.htmlFor = controls[0].id = `ghm-look-${id}`;
        row.append(label, ...controls);
      }
      const info = add("p", undefined, "ghm-image-info");
      const tooBig = !view.job;
      const image = localize("GHM.Choices.ImageSize", { width: width.toLocaleString("en-US"), height: height.toLocaleString("en-US") });
      info.classList.toggle("ghm-too-big", tooBig);
      let latest = 0, waiting = 0;
      showSize = () => {
        const mine = ++latest;
        clearTimeout(waiting);
        if (tooBig) {
          info.textContent = localize("GHM.Choices.ImageTooBig", { image, most: MAX_IMAGE_SIDE.toLocaleString("en-US") });
          return;
        }
        const large = width * height > 100e6 ? ` ${localize("GHM.Choices.ImageLarge")}` : "";
        info.textContent = localize("GHM.Choices.ImageFile", { image, size: estimatedMegabytes(view.frame, { ...options, quality }) }) + large;
        if (!view.ready()) return;
        const unwanted = () => mine !== latest || view.closed;
        waiting = setTimeout(async () => {
          try {
            const megabytes = await view.megabytes({ ...options }, quality, unwanted);
            if (megabytes !== null && !unwanted()) info.textContent = localize("GHM.Choices.ImageFile", { image, size: localize("GHM.Choices.SizeAbout", { size: niceMegabytes(megabytes) }) }) + large;
          } catch (error) {
            if (!unwanted()) console.warn("Golarion Hex Mapper | could not work out the file size:", error);
          }
        }, 600);
      };
      // The size of the file itself, once it has been saved ahead
      showSaved = (blob) => {
        latest++;
        clearTimeout(waiting);
        info.textContent = localize("GHM.Choices.ImageFile", { image, size: localize("GHM.Choices.SizeExact", { size: niceMegabytes(blob.size / 1048576) }) });
      };
    }
    const saveSoon = () => view?.saveAhead({ pins, labels, symbols: options.symbols, grain: options.grain, quality, look, options }, showSaved);
    const summary = add("p");
    let turnedOff = new Set();   // the names the last preview turned off
    const updateSummary = () => {
      summary.textContent = localizeCount("GHM.Choices.Found", items.length, {
        pins: localizeCount("GHM.Pins", pins.size), labels: localizeCount("GHM.Labels", labels.size - turnedOff.size)
      });
    };
    updateSummary();
    if (view) side.querySelector(".ghm-modal-zoom").prepend(add("p", localize("GHM.Choices.PreviewNote"), "ghm-modal-note"));

    // Draws the preview again after a change; only the last of several quick changes is shown
    let turn = 0;
    let sizedFor = "";
    const showPreview = async () => {
      const mine = ++turn;
      if (!view) return;
      await new Promise((ready) => { mapDocument().defaultView.requestAnimationFrame(ready); });
      if (mine !== turn) return;
      const chosen = items.filter((i) => labels.has(i.id));
      const { family, spots, hidden } = await placeLabels(view.frame, chosen, look);
      if (mine !== turn) return;
      showTurnedOff(hidden);
      const chosenPins = items.filter((i) => i.kind === "place" && pins.has(i.id));
      await preview.update({ family, spots, pins: chosenPins, options, look });
      // Only what is in the picture itself counts for its size
      const inPicture = JSON.stringify([options.symbols, options.grain, view.style, view.ready()]);
      if (mine === turn && inPicture !== sizedFor) {
        sizedFor = inPicture;
        showSize();
      }
      if (mine === turn) saveSoon();
    };

    column = choices;

    // Choose by group. Each row keeps its list checkboxes in step.
    const pinBoxes = new Map();
    const labelBoxes = new Map();
    const cell = (text) => {
      const element = document.createElement("span");
      element.textContent = text;
      return element;
    };
    add("div", undefined, "ghm-modal-group ghm-modal-head").append(cell(localize("GHM.Choices.PlacesAndLabels")), cell(localize("GHM.Choices.Pin")), cell(localize("GHM.Choices.Label")));
    const categoryRows = [...PLACE_CATEGORIES.map((c) => ({ ...c, pin: true })), ...LABEL_CATEGORIES.map((c) => ({ ...c, pin: false }))];
    const tags = new Map(categoryRows.map(({ id, tag }) => [id, tag]));
    // Only a tick or untick of a whole group is remembered for next time, not choices of single places
    const chosenPinCats = {};
    const chosenLabelCats = {};
    for (const category of categoryRows) {
      const members = items.filter((i) => i.category === category.id);
      const row = document.createElement("div");
      row.className = "ghm-modal-group";
      const pinInput = category.pin
        ? checkbox(members.length > 0 && members.every((i) => pins.has(i.id)), (on) => {
          chosenPinCats[category.id] = on;
          for (const member of members) {
            if (on) pins.add(member.id);
            else pins.delete(member.id);
            const box = pinBoxes.get(member.id);
            if (box) box.checked = on;
          }
          updateSummary();
        }, members.length === 0, localize("GHM.Choices.PinsOf", { name: localize(category.label) }))
        : null;
      const labelInput = checkbox(members.length > 0 && members.every((i) => labels.has(i.id)), (on) => {
        chosenLabelCats[category.id] = on;
        for (const member of members) {
          if (on) labels.add(member.id);
          else {
            labels.delete(member.id);
            always(member, false);
          }
          const box = labelBoxes.get(member.id);
          if (box) box.checked = on;
        }
        updateSummary();
      }, members.length === 0, localize("GHM.Choices.LabelsOf", { name: localize(category.label) }));
      row.append(cell(`${localize(category.label)} (${members.length})`), pinInput ?? spacer(), labelInput);
      if (!members.length) row.classList.add("ghm-modal-none");
      column.appendChild(row);
    }

    // Individual choices, folded away until wanted
    const single = add("details", undefined, "ghm-modal-single");
    column = single;
    add("summary", localize("GHM.Choices.Single"));
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = localize("GHM.Choices.SingleSearch");
    search.className = "ghm-modal-search";
    single.appendChild(search);
    const list = add("div", undefined, "ghm-modal-list");
    const listHead = document.createElement("div");
    listHead.className = "ghm-modal-group ghm-modal-head ghm-modal-list-head";
    listHead.append(cell(localize("GHM.Choices.Name")), cell(localize("GHM.Choices.Pin")), cell(localize("GHM.Choices.Label")));
    list.appendChild(listHead);
    const rows = [];
    // Places inside a settlement are listed under it, hidden until its button is clicked
    const childrenOf = new Map();
    for (const item of items) {
      if (item.parent === undefined) continue;
      if (!childrenOf.has(item.parent)) childrenOf.set(item.parent, []);
      childrenOf.get(item.parent).push(item);
    }
    const open = new Set();
    const applyFilter = () => {
      const needle = search.value.trim().toLowerCase();
      for (const [row, name, parent] of rows) {
        row.hidden = needle ? !name.includes(needle) : parent !== undefined && !open.has(parent);
      }
    };
    const ordered = items.filter((i) => i.parent === undefined).flatMap((i) => [i, ...(childrenOf.get(i.id) ?? [])]);
    for (const item of ordered) {
      const row = document.createElement("label");
      row.className = item.parent === undefined ? "ghm-modal-group ghm-modal-item" : "ghm-modal-group ghm-modal-item ghm-modal-child";
      let pinInput = null;
      if (item.kind === "place") {
        pinInput = checkbox(pins.has(item.id), (on) => {
          if (on) pins.add(item.id);
          else pins.delete(item.id);
          updateSummary();
        }, false, localize("GHM.Choices.PinOf", { name: item.name }));
        pinBoxes.set(item.id, pinInput);
      }
      const labelInput = checkbox(labels.has(item.id), (on) => {
        if (on) labels.add(item.id);
        else labels.delete(item.id);
        always(item, on);   // a name chosen by itself is always shown
        updateSummary();
      }, false, localize("GHM.Choices.LabelOf", { name: item.name }));
      labelBoxes.set(item.id, labelInput);
      const tag = document.createElement("span");
      tag.className = "ghm-modal-tag";
      tag.textContent = localize(tags.get(item.category));
      const name = cell(item.name);
      name.className = "ghm-modal-name";
      const children = item.kind === "place" ? childrenOf.get(item.id) : null;
      if (children) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "ghm-modal-toggle";
        const caption = () => { toggle.textContent = localize(open.has(item.id) ? "GHM.Choices.HideInside" : "GHM.Choices.ShowInside", { count: children.length }); };
        caption();
        toggle.addEventListener("click", (event) => {
          event.preventDefault();
          if (open.has(item.id)) open.delete(item.id);
          else open.add(item.id);
          caption();
          applyFilter();
        });
        name.append(toggle);
      }
      name.append(tag);
      row.append(name, pinInput ?? spacer(), labelInput);
      list.appendChild(row);
      rows.push([row, item.name.toLowerCase(), item.parent]);
    }
    applyFilter();
    search.addEventListener("input", applyFilter);

    // The terrain style window, in front of this one. Saving it shows in the preview.
    let styleWindow = null;
    const openStyle = async () => {
      if (styleWindow?.rendered) return;
      await foundry.applications.instances.get("golarion-hex-mapper-symbols")?.close();
      styleWindow = new TerrainSymbolSettings({ classes: ["ghm-over-modal"] });
      styleWindow.onSaved = async () => {
        view.restyle();
        showPreview();
      };
      const { windowId } = mapState.mapWindow?.window ?? {};   // beside this window, also when the map is popped out
      styleWindow.render({ force: true, ...(windowId ? { window: { windowId } } : {}) });
    };

    column = choices;
    const option = (id, key, disabled = false) => {
      const row = add("label", undefined, "ghm-modal-row");
      row.dataset.option = id;
      const input = checkbox(options[id] && !disabled, (on) => { options[id] = on; showWhoSees(); }, disabled);
      row.append(input, ` ${localize(key)}`);
      return input;
    };
    // Everyone sees what is part of the picture, so then there is nothing to choose
    const seen = [];
    const showWhoSees = () => {
      for (const { input, id, embed } of seen) {
        input.disabled = options[embed];
        input.checked = options[embed] || options[id];
      }
    };
    add("h3", localize("GHM.Common.PinsAndLabels"));
    const field = (id, key, control, shown) => {
      const row = add("div", undefined, "ghm-modal-field");
      row.dataset.field = id;
      const label = document.createElement("label");
      label.textContent = localize(key);
      label.htmlFor = control.id = `ghm-look-${id}`;
      row.append(label, control);
      if (shown) row.append(shown);
    };
    const sizeField = (id, key) => {
      const input = document.createElement("input");
      input.type = "range";
      // 100% is in the middle, as in the terrain style window
      Object.assign(input, { min: -SLIDER_REACH, max: SLIDER_REACH, step: 0.5 });
      input.value = toSlider(MARK_RANGE, look[id]);
      const output = document.createElement("output");
      const show = () => {
        output.textContent = `${Math.round(look[id] * 100)}%`;
        input.setAttribute("aria-valuetext", output.textContent);
      };
      input.addEventListener("input", () => {
        look[id] = Math.round(fromSlider(MARK_RANGE, Number(input.value)) / MARK_RANGE.step) / Math.round(1 / MARK_RANGE.step);
        show();
        showPreview();
      });
      show();
      field(id, key, input, output);
    };
    sizeField("exportIconScale", "GHM.Choices.IconSize");
    sizeField("exportTextScale", "GHM.Choices.LabelSize");
    const fonts = foundry.applications.settings?.menus?.FontConfig?.getAvailableFonts?.() ?? [];
    const fontList = document.createElement("select");
    for (const name of [...new Set([look.labelFont, ...fonts])].sort((a, b) => a.localeCompare(b))) {
      const choice = new Option(name, name, false, name === look.labelFont);
      choice.style.fontFamily = `"${name}"`;
      fontList.add(choice);
    }
    fontList.addEventListener("change", () => { look.labelFont = fontList.value; showPreview(); });
    field("labelFont", "GHM.Choices.LabelFont", fontList);
    const adjustRow = add("label", undefined, "ghm-modal-row");
    adjustRow.dataset.option = "adjustLabels";
    adjustRow.append(checkbox(!!look.adjustLabels, (on) => { look.adjustLabels = on; }), ` ${localize("GHM.Choices.AdjustLabels")}`);
    // The names that were turned off, to turn them on again
    const offNote = add("p", undefined, "ghm-modal-note");
    offNote.textContent = localize("GHM.Choices.TurnedOff");
    const offList = add("div", undefined, "ghm-modal-off");
    offNote.hidden = offList.hidden = true;
    const offBoxes = new Map();
    const showTurnedOff = (hidden) => {
      turnedOff = new Set(hidden.map((i) => i.id));
      for (const item of items) {
        const box = labelBoxes.get(item.id);
        if (box) box.checked = labels.has(item.id) && !turnedOff.has(item.id);
        // A name that was turned on here stays in the list, so it can be turned off again
        const listed = labels.has(item.id) && (turnedOff.has(item.id) || (offBoxes.has(item.id) && showAnyway.has(labelKey(item))));
        if (listed && !offBoxes.has(item.id)) {
          const row = document.createElement("label");
          const input = checkbox(false, (on) => always(item, on), false, localize("GHM.Choices.ShowAnyway", { name: item.name }));
          row.append(input, ` ${item.name}`);
          offList.append(row);
          offBoxes.set(item.id, input);
        } else if (!listed && offBoxes.has(item.id)) {
          offBoxes.get(item.id).parentElement.remove();
          offBoxes.delete(item.id);
        }
        if (listed) offBoxes.get(item.id).checked = !turnedOff.has(item.id);
      }
      offNote.hidden = offList.hidden = !offBoxes.size;
      updateSummary();
    };
    add("h3", localize("GHM.Choices.InTheMap"));
    if (view) {
      const style = add("button", undefined, "ghm-modal-style");
      style.type = "button";
      style.innerHTML = `<i class="fa-solid fa-mountain"></i> ${localizeHtml("GHM.Choices.TerrainStyle")}`;
      style.addEventListener("click", openStyle);
    }
    option("symbols", "GHM.Choices.TerrainSymbols");
    const grains = document.createElement("select");
    for (const [id, text] of Object.entries(GRAINS)) grains.add(new Option(localize(text), id, false, id === options.grain));
    grains.addEventListener("change", () => { options.grain = grains.value; showPreview(); });
    field("grain", "GHM.Choices.Grain", grains);
    add("h3", localize("GHM.Choices.Extras"));
    const north = view?.contents.north ?? true;
    option("legend", "GHM.Common.Legend");
    option("compass", north ? "GHM.Choices.Compass" : "GHM.Choices.CompassNotHere", !north);
    option("scale", "GHM.Choices.Scale");
    // Regions are not in the picture, so the preview does not change with them
    add("h3", localize("GHM.Choices.Movement"));
    const terrainShown = view?.hasTerrain ?? true;
    const regionBox = option("regions", terrainShown ? "GHM.Choices.Regions" : "GHM.Choices.RegionsNotHere", !terrainShown);
    const costRows = add("div", undefined, "ghm-modal-costs");
    column = costRows;
    for (const { id, label } of REGION_TERRAINS) {
      if (view && !view.contents.present.has(id) && !(id === "water" && view.contents.present.has("deep"))) continue;
      const costs = document.createElement("select");
      for (const [cost, text] of Object.entries(REGION_COSTS)) costs.add(new Option(localize(text), cost, false, Number(cost) === options.regionCosts[id]));
      costs.addEventListener("change", () => { options.regionCosts[id] = Number(costs.value); });
      field(`cost-${id}`, label, costs);
    }
    add("p", localize("GHM.Choices.RegionsNote"), "ghm-modal-note");
    column = choices;
    const showCosts = () => { costRows.hidden = !regionBox.checked; };
    regionBox.addEventListener("change", showCosts);
    showCosts();
    add("h3", localize("GHM.Choices.PlayersSee"));
    seen.push({ id: "playersSee", embed: "embedPins", input: option("playersSee", "GHM.Choices.PlayersSeePins") },
      { id: "playersSeeLabels", embed: "embedLabels", input: option("playersSeeLabels", "GHM.Choices.PlayersSeeLabels") });
    showWhoSees();
    add("p", localize("GHM.Choices.PlayersSeeNote"), "ghm-modal-note");
    add("h3", localize("GHM.Choices.Embed"));
    option("embedPins", "GHM.Choices.EmbedPins");
    option("embedLabels", "GHM.Choices.EmbedLabels");
    option("embedExtras", "GHM.Choices.EmbedExtras");
    add("p", localize("GHM.Choices.EmbedNote"), "ghm-modal-note");

    column = panelBox;
    const buttons = add("div", undefined, "ghm-modal-buttons");
    const working = document.createElement("div");
    working.className = "ghm-modal-working";
    working.hidden = true;
    const bar = document.createElement("progress");
    Object.assign(bar, { className: "ghm-progress-bar", max: 1, value: 0 });
    bar.setAttribute("aria-label", localize("GHM.Choices.Progress"));
    const doing = document.createElement("div");
    doing.setAttribute("role", "status");
    working.append(doing, bar);
    buttons.append(working);
    const progress = (text, part) => {
      working.hidden = false;
      doing.textContent = part === undefined ? text : `${text} ${Math.round(part * 100)}%`;
      if (part === undefined) bar.removeAttribute("value");
      else bar.value = part;
    };
    const finish = (action, hexPx) => {
      turn++;   // no more previews
      preview?.stop();
      if (styleWindow?.rendered) styleWindow.close();
      // The window stays while the hex map is made, to show how far it is
      columns.inert = true;
      panelBox.classList.add("ghm-modal-done");
      for (const button of buttons.querySelectorAll("button")) button.disabled = true;
      const answer = { action, window: { progress, close: () => overlay.remove() } };
      if (action === "cancel" || !view) overlay.remove();
      if (action === "resize") progress(localize("GHM.Progress.LoadingPreview"));
      if (action === "cancel") {
        resolve(answer);
        return;
      }
      // The symbols and paper grain are settings of their own; everything else is remembered with the choices
      const { symbols, grain, ...kept } = options;
      resolve({
        ...answer, pins, labels, symbols, grain, quality, look, hexPx, options: kept,
        kept: {
          pins: new Map(items.map((i) => [sameAs(i), pins.has(i.id)])), labels: new Map(items.map((i) => [sameAs(i), labels.has(i.id)])),
          scroll: panelBox.scrollTop, single: single.open
        },
        choices: { version: 2, pinCats: { ...pinCats, ...chosenPinCats }, labelCats: { ...labelCats, ...chosenLabelCats }, ...kept }
      });
    };
    if (view) view.cancel = () => finish("cancel");   // for when the map window is closed
    for (const [action, key] of [["create", "GHM.Common.CreateHexMap"], ["cancel", "GHM.Common.Cancel"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = localize(key);
      button.disabled = action === "create" && !!view && !view.job;
      button.addEventListener("click", () => finish(action));
      buttons.appendChild(button);
    }
    mapDocument().body.appendChild(overlay);
    if (before) {
      single.open = before.kept.single;
      panelBox.scrollTop = before.kept.scroll;
      before.window.close();
    }
    showSize();
    showPreview();
  });
}
