// The bar for making a hex map.

import { buildFrame } from "../frame.js";
import { rebuildMap } from "./rebuild.js";
import { mapState, windowState } from "./state.js";
import { createSceneFromFrame, MAP_CLOSED } from "../scene/make.js";
import { defaultSceneName } from "../settings/options.js";
import { localize } from "../text.js";

// The bar for making a hex map, and its button
export function setUpSceneBar(tools, setPick) {
  const sceneBar = mapState.panel.querySelector(".ghm-scene-bar");
  // The scene bar: opened with the hexagon button, or by framing a search result
  const sceneButton = tools.addButton("ghm-scene-toggle", "GHM.Map.OpenBar",
    '<path d="M7.5 3.5h9L21 12l-4.5 8.5h-9L3 12z"/>', () => showSceneBar(sceneBar.hidden));
  const showSceneBar = (show) => {
    windowState.sceneBar = show;
    sceneBar.hidden = !show;
    sceneButton.setAttribute("aria-expanded", String(show));
    if (!show) setPick(false);
    // Lift the scale and credits above the bar
    mapState.panel.style.setProperty("--ghm-bar", show ? `${sceneBar.offsetHeight + 10}px` : "0px");
  };
  mapState.panel.querySelector(".ghm-bar-close").addEventListener("click", () => showSceneBar(false));
  return showSceneBar;
}

// The buttons "Create Hex Map" and "Remove frame"
export function setUpCreating(body, showFrameInfo) {
  const progressEl = mapState.panel.querySelector(".ghm-progress");
  progressEl.textContent = windowState.message ?? "";
  delete windowState.message;
  const nameInput = mapState.panel.querySelector(".ghm-scene-name");
  nameInput.value = windowState.sceneName;
  nameInput.addEventListener("change", () => { windowState.sceneName = nameInput.value; });
  mapState.panel.querySelector(".ghm-create").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (!game.user.isGM) {
      ui.notifications.warn(localize("GHM.Create.OnlyGm"));
      return;
    }
    if (!mapState.lastFrame) {
      ui.notifications.warn(localize("GHM.Create.NoFrame"));
      return;
    }
    button.disabled = true;
    progressEl.textContent = localize("GHM.Progress.LoadingPreview");
    const say = (text, level) => {
      progressEl.textContent = text;
      if (mapState.panel !== body) ui.notifications[level](`Golarion Hex Mapper: ${text}`);   // the map window was closed
    };
    try {
      const name = nameInput.value.trim() || defaultSceneName();
      const times = [];   // how long each step took, for the console (F12)
      const scene = await createSceneFromFrame(buildFrame(mapState.lastFrame.centreLon, mapState.lastFrame.centreLat), name, (text) => {
        if (times.at(-1)?.text !== text) times.push({ text, start: performance.now() });
      });
      times.push({ start: performance.now() });
      console.info(`Golarion Hex Mapper | time per step:\n${times.slice(0, -1).map((t, i) => `${((times[i + 1].start - t.start) / 1000).toFixed(1)} s  ${t.text}`).join("\n")}`);
      say(localize(scene.ghmSummary ? "GHM.Create.DoneWith" : "GHM.Create.Done", { name: scene.name, summary: scene.ghmSummary }), "info");
    } catch (error) {
      if (error?.message === MAP_CLOSED) return;
      console.error("Golarion Hex Mapper | could not create the hex map:", error);
      say(localize("GHM.Create.Failed", { error: error?.message ?? error }), "error");
    } finally {
      button.disabled = false;
      if (mapState.rebuildWanted && mapState.panel === body) {
        windowState.message = progressEl.textContent;   // still to be read after the map is built again
        rebuildMap();
      }
    }
  });
  mapState.panel.querySelector(".ghm-frame-clear").addEventListener("click", () => {
    if (!mapState.map) return;
    for (const id of ["ghm-frame-area--fill", "ghm-hexes--line", "ghm-frame--line"]) if (mapState.map.getLayer(id)) mapState.map.removeLayer(id);
    for (const id of ["ghm-frame-area", "ghm-hexes", "ghm-frame"]) if (mapState.map.getSource(id)) mapState.map.removeSource(id);
    mapState.lastFrame = null;
    mapState.map.triggerRepaint();
    showFrameInfo();
  });
}
