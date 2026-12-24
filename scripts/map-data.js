// The map data of the Pathfinder Wiki: where it is, and the window that helps to get it.
//
// The wiki does not let other websites read its files, so the module cannot fetch them by itself. The Game Master downloads
// them with ordinary links and drops them on the window, which puts them on the server. Foundry does not accept files
// ending in .pmtiles, and web servers have a size limit for uploads, so the map is saved in small parts.
// They are in the module's storage folder, which Foundry keeps when the module is updated.

import { MODULE_ID } from "./constants.js";
import { localize, localizeHtml } from "./text.js";
// The version of the wiki's map this module was made with. After raising it, renew FILES as well.
const DATA_BUILD = "1797967072";
const WIKI = `https://map.pathfinderwiki.com/${DATA_BUILD}`;
// Name, size in bytes, and a fingerprint of the first 64 KB (see fingerprint)
const FILES = [
  ["golarion-0.pmtiles", 277872640, 3029410916],
  ["golarion-1.pmtiles", 277872640, 65897981],
  ["golarion-2.pmtiles", 154772522, 4046426498],
  ["search.json", 579257, 4009058215],
  ["extra/0.json", 293812, 3617853556],
  ["extra/1.json", 260730, 3514186973],
  ["extra/2.json", 298393, 187809280],
  ["extra/3.json", 280432, 3436668734],
  ["extra/4.json", 283568, 1367605807],
  ["extra/5.json", 290728, 703003038],
  ["extra/6.json", 263196, 351188478],
  ["extra/7.json", 287799, 499375703],
  ["extra/8.json", 274749, 3714183928],
  ["extra/9.json", 295466, 4270597794]
].map(([name, size, print]) => ({ name, size, print, map: name.endsWith(".pmtiles") }));
const MAP_FILES = FILES.filter((file) => file.map);
const TEXT_FILES = FILES.filter((file) => !file.map);

const STORAGE = `modules/${MODULE_ID}/storage`;
const FOLDER = `${STORAGE}/map-${DATA_BUILD}`;
// Files put in the module folder by hand, from before there was a download window. The same data as DATA_BUILD.
const OLD_MAP_FILE = `modules/${MODULE_ID}/golarion-2026-12-22.pmtiles`;

// Many web servers refuse uploads over 1 MB unless they were set up for more, so the smaller size is the second try
const PART_SIZES = [8 * 1024 * 1024, 900 * 1024];
// Foundry accepts this ending, and servers send such files as they are, without compressing them. It is not a 3D model.
const PART_ENDING = "fbx";

const urlOf = (path) => new URL(foundry.utils.getRoute(path), window.location.origin).href;
const partPath = (folder, { name, partSize }, n) => `${folder}/${name.replace(".pmtiles", "")}-${partSize}-${String(n).padStart(3, "0")}.${PART_ENDING}`;

// Asks the server for a file. Gives null if it is not there (some servers call that "forbidden"). Everything else that
// goes wrong is an error, so that a connection that is lost for a moment does not make installed files look missing.
async function request(path, options) {
  const response = await fetch(urlOf(path), options);
  if ([403, 404, 410].includes(response.status)) return null;
  if (!response.ok) throw new Error(localize("GHM.MapData.ServerError", { status: response.status }));
  return response;
}

// The contents of a JSON file, or null if it is not there or damaged
export async function readJson(path, options = { cache: "no-store" }) {
  const text = await (await request(path, options))?.text();
  try {
    return JSON.parse(text ?? null);
  } catch (error) {
    return null;
  }
}

async function exists(path, size) {
  const response = await request(path, { method: "HEAD", cache: "no-store" });
  return !!response && (!size || Number(response.headers.get("content-length")) === size);
}

/* ---------- Reading ---------- */

// Lets PMTiles read a map that is saved in parts, as if it were one file
class PartsSource {
  constructor(folder, files) {
    this.key = urlOf(folder);
    this.parts = [];
    let start = 0;
    for (const file of files) {
      for (let n = 0, from = 0; from < file.size; n++, from += file.partSize) {
        const size = Math.min(file.partSize, file.size - from);
        this.parts.push({ url: urlOf(partPath(folder, file, n)), start, size });
        start += size;
      }
    }
  }

  getKey() {
    return this.key;
  }

  async getBytes(offset, length, signal) {
    const end = offset + length;
    const needed = this.parts.filter((part) => part.start < end && part.start + part.size > offset);
    const pieces = await Promise.all(needed.map(async (part) => {
      const from = Math.max(offset, part.start) - part.start;
      const to = Math.min(end, part.start + part.size) - part.start;
      const response = await fetch(part.url, { signal, headers: { range: `bytes=${from}-${to - 1}` } });
      if (!response.ok) throw new Error(localize("GHM.MapData.ReadError", { status: response.status }));
      const data = new Uint8Array(await response.arrayBuffer());
      return response.status === 206 ? data : data.subarray(from, to);   // some servers always send the whole file
    }));
    if (pieces.length === 1 && pieces[0].byteOffset === 0 && pieces[0].byteLength === pieces[0].buffer.byteLength) return { data: pieces[0].buffer };
    const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
    let at = 0;
    for (const piece of pieces) {
      all.set(piece, at);
      at += piece.length;
    }
    return { data: all.buffer };
  }
}

let found = null;

// Where the map data is: { build, source, search, places(n) }, or null if there is none yet. Fails if the server does not answer.
// "source" is what PMTiles reads: an address or a PartsSource.
export function findMapData() {
  found ??= (async () => {
    const build = (await readJson(`${STORAGE}/map.json`))?.build;
    if (build) {
      const folder = `${STORAGE}/map-${build}`;
      const files = (await readJson(`${folder}/files.json`))?.files ?? [];
      const maps = files.filter((file) => file.name.endsWith(".pmtiles")).sort((a, b) => a.name.localeCompare(b.name));
      if (maps.length) {
        return { build, source: new PartsSource(folder, maps), search: `${folder}/search.json`, places: (n) => `${folder}/${n}.json` };
      }
    }
    if (await exists(OLD_MAP_FILE)) {
      const folder = `modules/${MODULE_ID}`;
      return { build: DATA_BUILD, source: urlOf(OLD_MAP_FILE), search: `${folder}/search.json`, places: (n) => `${folder}/extra/${n}.json` };
    }
    return null;
  })();
  return found.then((data) => {
    if (!data) found = null;   // look again next time
    return data;
  }, (error) => {
    found = null;
    throw error;
  });
}

/* ---------- Saving on the server ---------- */

// Tells whether a file is the expected one. Browsers change names ("golarion-0 (1).pmtiles"), and two parts are the same size.
async function fingerprint(file) {
  let print = 0x811c9dc5;
  for (const byte of new Uint8Array(await file.slice(0, 65536).arrayBuffer())) print = Math.imul(print ^ byte, 0x01000193);
  return print >>> 0;
}

async function recognize(file) {
  const same = FILES.filter(({ size }) => size === file.size);
  if (!same.length) return null;
  const print = await fingerprint(file);
  return same.find((known) => known.print === print) ?? null;
}

const picker = () => foundry.applications.apps.FilePicker.implementation;

async function makeFolder(path) {
  try { await picker().createDirectory("data", path); } catch (error) { /* already there */ }
}

async function upload(folder, name, blob) {
  // Foundry warns about files in a module's folder. The storage folder is meant for them, so that is not shown.
  const response = await picker().upload("data", folder, new File([blob], name, { type: blob.type }), {}, { notify: false });
  return !!response?.path;
}

const saveJson = (folder, name, data) => upload(folder, name, new Blob([JSON.stringify(data)], { type: "application/json" }));

const connectionLost = (cause) => new Error(localize("GHM.MapData.ConnectionLost"), { cause });

// Saves the map file in parts. Parts that are there already, from an upload that was broken off, are not sent again.
async function saveInParts(known, file, onProgress, stopped) {
  let there = new Set();
  try {
    there = new Set((await picker().browse("data", FOLDER)).files.map((path) => path.split("/").pop()));
  } catch (error) { /* nothing there yet */ }
  for (const partSize of PART_SIZES) {
    const record = { name: known.name, size: known.size, partSize };
    let refused = false;
    for (let n = 0, from = 0; from < file.size; n++, from += partSize) {
      if (stopped()) return null;
      const path = partPath(FOLDER, record, n);
      const name = path.split("/").pop();
      const part = file.slice(from, from + partSize);
      if (!there.has(name) || !await exists(path, part.size).catch(() => false)) {
        const done = await upload(FOLDER, name, part) || (!stopped() && await upload(FOLDER, name, part));   // a second try
        if (!done) {
          if (n > 0) throw connectionLost();
          refused = true;
          break;
        }
      }
      onProgress((from + part.size) / file.size);
    }
    if (!refused) return record;
  }
  throw new Error(localize("GHM.MapData.UploadRefused"));
}

/* ---------- Acknowledgments ---------- */

const web = (address, text) => `<a href="${address}" target="_blank" rel="noopener">${text}</a>`;

// Paizo's Community Use Policy prescribes the wording of the first paragraph (checked 2026-12-23). Do not change it.
// That is also why it is here and not with the texts that can be translated.
const acknowledgments = () => `
  <section class="ghm-data-credits">
    <h3>${localizeHtml("GHM.Credits.Title")}</h3>
    <p><strong>Paizo.</strong> Golarion Hex Mapper uses trademarks and/or copyrights owned by Paizo Inc., used under Paizo's Community Use Policy
      (${web("https://paizo.com/licenses/communityuse", "paizo.com/licenses/communityuse")}). We are expressly prohibited from charging you to use or
      access this content. Golarion Hex Mapper is not published, endorsed, or specifically approved by Paizo. For more information about Paizo Inc. and
      Paizo products, visit ${web("https://paizo.com", "paizo.com")}.</p>
    <p>${localize("GHM.Credits.Wiki", {
      wiki: web("https://pathfinderwiki.com", "PathfinderWiki"),
      copyrights: web("https://pathfinderwiki.com/wiki/PathfinderWiki:Copyrights", localizeHtml("GHM.Credits.Copyrights")),
      disclaimer: web("https://pathfinderwiki.com/wiki/PathfinderWiki:General_disclaimer", localizeHtml("GHM.Credits.Disclaimer"))
    })}</p>
    <p>${localize("GHM.Credits.Project", {
      map: web("https://map.pathfinderwiki.com", localizeHtml("GHM.Credits.Map")),
      about: web("https://pathfinderwiki.com/wiki/Map", localizeHtml("GHM.Credits.About")),
      source: web("https://github.com/pf-wikis/mapping", localizeHtml("GHM.Credits.Source")),
      license: web("https://creativecommons.org/licenses/by-nc-sa/4.0/", "CC BY-NC-SA 4.0"),
      mechalas: web("https://www.dungeonetics.com/golarion-geography/index.html", "John Mechalas"),
      acknowledgments: web("https://github.com/pf-wikis/mapping#acknowledgments", localizeHtml("GHM.Credits.TheirAcknowledgments"))
    })}</p>
    <p>${localize("GHM.Credits.Software", {
      maplibre: web("https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt", "MapLibre GL JS"),
      pmtiles: web("https://github.com/protomaps/PMTiles/blob/main/LICENSE", "PMTiles"),
      noto: web("https://github.com/notofonts/latin-greek-cyrillic/blob/main/OFL.txt", "Noto Sans")
    })}</p>
    <p>${localize("GHM.Credits.Contact", {
      author: web("https://github.com/ditzer252", "ditzer252"), maintainer: web("https://github.com/roileaf/golarion-hex-mapper", "RoiLeaf")
    })}</p>
  </section>`;

/* ---------- The window ---------- */

const megabytes = (bytes) => localizeHtml("GHM.MapData.Megabytes", { size: bytes < 1e6 ? "0.3" : Math.round(bytes / 1048576) });
let mapDataWindow = null;

export function createMapDataWindow(whenReady) {
  return class MapDataWindow extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: "golarion-hex-mapper-data",
      window: { title: "GHM.MapData.Title", icon: "fa-solid fa-download" },
      position: { width: 680 }
    };

    saved = [];        // what files.json says is on the server
    unknown = false;   // files.json could not be read, so "saved" says nothing
    waiting = [];      // files still to be saved
    busy = false;
    closed = false;

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      try {
        await this.readSaved();
      } catch (error) {
        console.warn("Golarion Hex Mapper | could not read which files are there:", error);
      }
      return context;
    }

    // Finds out which files are on the server
    async readSaved() {
      this.unknown = true;
      const complete = await findMapData();
      this.older = !!complete && complete.build !== DATA_BUILD;
      this.saved = (await readJson(`${FOLDER}/files.json`))?.files ?? [];
      // Put in the module folder by hand: nothing left to do
      if (complete?.build === DATA_BUILD && typeof complete.source === "string") this.saved = FILES.map(({ name }) => ({ name }));
      this.unknown = false;
    }

    // Adds a file that was just saved to the list on the server. The list is read again right before, as another Game
    // Master may be adding files too.
    async remember(record) {
      const listed = await readJson(`${FOLDER}/files.json`).catch((error) => { throw connectionLost(error); });
      const files = [...(listed?.files ?? []).filter(({ name }) => name !== record.name), record];
      if (!await saveJson(FOLDER, "files.json", { build: DATA_BUILD, files })) throw connectionLost();
      this.saved = files;
    }

    async _renderHTML() {
      const link = (file, text) => `<li data-file="${file.name}"><i class="fa-regular fa-circle"></i>
        <a href="${WIKI}/${file.name}" target="_blank" rel="noopener">${text}</a></li>`;
      const body = document.createElement("div");
      body.className = "ghm-data";
      body.innerHTML = `
        <p>${localizeHtml(this.older ? "GHM.MapData.Newer" : "GHM.MapData.Intro")}</p>
        ${acknowledgments()}
        <h3>${localizeHtml("GHM.MapData.Step1", { size: megabytes(MAP_FILES.reduce((sum, file) => sum + file.size, 0)) })}</h3>
        <p>${localizeHtml("GHM.MapData.Step1Text")}</p>
        <ul class="ghm-data-files ghm-data-maps">${MAP_FILES.map((file, i) => link(file, localizeHtml("GHM.MapData.MapPiece", { number: i, size: megabytes(file.size) }))).join("")}</ul>
        <h3>${localizeHtml("GHM.MapData.Step2")}</h3>
        <p>${localize("GHM.MapData.Step2Text")}</p>
        <ul class="ghm-data-files ghm-data-small">${TEXT_FILES.map((file, i) => link(file, i ? localizeHtml("GHM.MapData.Places", { number: i - 1 }) : localizeHtml("GHM.MapData.SearchList"))).join("")}</ul>
        <h3>${localizeHtml("GHM.MapData.Step3")}</h3>
        <label class="ghm-data-drop"><input type="file" multiple>
          <span>${localizeHtml("GHM.MapData.Drop")}</span></label>
        <progress class="ghm-progress-bar" max="1" value="0" hidden></progress>
        <p class="ghm-data-status" role="status"></p>
        <div class="ghm-data-buttons">
          <button type="button" data-do="later">${localizeHtml("GHM.MapData.NotNow")}</button>
          <button type="button" data-do="open"><i class="fa-solid fa-map"></i> ${localizeHtml("GHM.MapData.Open")}</button>
        </div>`;
      const drop = body.querySelector(".ghm-data-drop");
      const input = drop.querySelector("input");
      input.addEventListener("change", () => {
        this.add([...input.files]);
        input.value = "";
      });
      for (const type of ["dragover", "dragleave", "drop"]) {
        body.addEventListener(type, (event) => {
          event.preventDefault();
          drop.classList.toggle("ghm-data-over", type === "dragover");
          if (type === "drop") this.add([...event.dataTransfer.files]);
        });
      }
      // Foundry turns off the browser's right-click menu for the whole page, but some people prefer "Save link as..." in it
      body.addEventListener("contextmenu", (event) => { if (event.target.closest("a")) event.stopPropagation(); });
      body.querySelector('[data-do="later"]').addEventListener("click", () => this.close());
      body.querySelector('[data-do="open"]').addEventListener("click", async () => {
        if (!await this.finish()) {
          this.say(localize("GHM.MapData.NotFinished"));
          return;
        }
        await this.close();
        whenReady(true);
      });
      return body;
    }

    _replaceHTML(body, content) {
      content.replaceChildren(body);
      this.body = body;
      mapDataWindow = this;   // Foundry's settings open it without openMapDataWindow
      this.showState();
      if (this.unknown) this.say(this.summary());
    }

    has(file) {
      return this.saved.some(({ name }) => name === file.name);
    }

    say(text, part = null) {
      this.body.querySelector(".ghm-data-status").textContent = text;
      const bar = this.body.querySelector("progress");
      bar.hidden = part === null;
      bar.value = part ?? 0;
    }

    showState() {
      for (const row of this.body.querySelectorAll("[data-file]")) {
        const done = this.has({ name: row.dataset.file });
        row.classList.toggle("ghm-data-done", done);
        row.querySelector("i").className = done ? "fa-solid fa-circle-check" : "fa-regular fa-circle";
        row.querySelector("i").ariaLabel = localize(done ? "GHM.MapData.Added" : "GHM.MapData.NotAdded");
      }
      this.body.querySelector('[data-do="open"]').disabled = this.busy || !MAP_FILES.every((file) => this.has(file));
      this.body.querySelector('[data-do="later"]').textContent = localize(FILES.every((file) => this.has(file)) ? "GHM.MapData.Close" : "GHM.MapData.NotNow");
    }

    summary() {
      if (this.unknown) return localize("GHM.MapData.Unknown");
      const maps = MAP_FILES.filter((file) => !this.has(file)).length;
      const texts = TEXT_FILES.filter((file) => !this.has(file)).length;
      if (!maps && !texts) return localize("GHM.MapData.Complete");
      if (!maps) return localize("GHM.MapData.MissingTexts", { texts });
      return localize(texts ? "GHM.MapData.MissingBoth" : "GHM.MapData.MissingMaps", { maps, texts });
    }

    async add(files) {
      this.waiting.push(...files);
      if (this.busy || !files.length) return;
      this.busy = true;
      this.showState();
      let problem = "";
      let finished = true;
      try {
        await this.readSaved();
        this.showState();
        await makeFolder(STORAGE);
        await makeFolder(FOLDER);
        while (this.waiting.length && !this.closed) {
          const file = this.waiting.shift();
          this.say(localize("GHM.MapData.Checking", { file: file.name }), 0);
          const known = await recognize(file);
          if (!known) {
            problem += `${localize("GHM.MapData.WrongFile", { file: file.name })} `;
            continue;
          }
          if (this.has(known)) continue;
          const record = await this.save(known, file);
          if (!record) break;
          await this.remember(record);
          this.showState();
        }
        if (FILES.every((file) => this.has(file))) finished = await this.finish();
      } catch (error) {
        console.error("Golarion Hex Mapper | could not save the map data:", error);
        if (!this.unknown) problem += error?.message ?? error;   // the summary tells that the server did not answer
        this.waiting = [];
      }
      this.busy = false;
      if (this.closed) return;
      this.showState();
      this.say([problem.trim(), finished ? this.summary() : localize("GHM.MapData.NotFinished")].filter(Boolean).join(" "));
    }

    async save(known, file) {
      const text = localize("GHM.MapData.Saving", { file: file.name });
      this.say(text, 0);
      if (known.map) return saveInParts(known, file, (part) => this.say(`${text} ${Math.floor(part * 100)}%`, part), () => this.closed);
      if (!await upload(FOLDER, known.name.split("/").pop(), new Blob([file], { type: "application/json" }))) {
        throw new Error(localize("GHM.MapData.SmallUploadRefused"));
      }
      return { name: known.name, size: known.size };
    }

    // From now on the map uses these files. Tells whether that worked.
    async finish() {
      try {
        if ((await findMapData())?.build !== DATA_BUILD) {
          if (!await saveJson(STORAGE, "map.json", { build: DATA_BUILD })) return false;
          found = null;
        }
      } catch (error) {
        console.error("Golarion Hex Mapper | could not finish adding the map:", error);
        return false;
      }
      whenReady(false);
      return true;
    }

    async _preClose(options) {
      await super._preClose(options);
      this.closed = true;
    }

    _onClose(options) {
      super._onClose(options);
      mapDataWindow = null;
      game.settings.set(MODULE_ID, "dataOffered", DATA_BUILD);   // not shown by itself again for this version
    }
  };
}

export async function openMapDataWindow(WindowClass) {
  if (mapDataWindow) return mapDataWindow.bringToFront();
  mapDataWindow = new WindowClass();
  return mapDataWindow.render({ force: true });
}

// When a world starts: offers the download once to a Game Master, if there is no map data yet or a newer version of it
export async function offerMapData(WindowClass) {
  if (!game.user.isGM || game.settings.get(MODULE_ID, "dataOffered") === DATA_BUILD) return;
  let data;
  try {
    data = await findMapData();
  } catch (error) {
    console.warn("Golarion Hex Mapper | could not find out whether the map data is there:", error);   // the next start asks again
    return;
  }
  if (data?.build !== DATA_BUILD) await openMapDataWindow(WindowClass);
}
