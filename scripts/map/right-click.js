// The right-click menu of the map.

import { localize, notify } from "../text.js";

// Copies the place's coordinates, latitude first. Foundry's own copy function also works without https.
export async function copyLatLong(lngLat) {
  const { lat, lng } = lngLat.wrap();
  const text = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  try {
    await game.clipboard.copyPlainText(text);
    ui.notifications.info(localize("GHM.Map.Copied", { text }));
  } catch (error) {
    console.warn("Golarion Hex Mapper | could not copy:", error);
    notify("warn", "GHM.Map.CopyFailed", { text });
  }
}

// On the globe, a click beside the world gives the nearest place on its edge, which is not what was clicked
export function isOnWorld(mapInstance, { point, lngLat }) {
  const back = mapInstance.project(lngLat);
  return Math.hypot(back.x - point.x, back.y - point.y) < 3;
}

// A menu with the given choices, opened by right-clicking the map
export function addRightClickMenu(mapInstance, body, choices) {
  const menu = document.createElement("div");
  menu.className = "ghm-menu ghm-light";
  menu.setAttribute("role", "menu");
  menu.hidden = true;
  body.append(menu);
  let place = null;
  const { ownerDocument } = mapInstance.getContainer();
  const outside = (event) => { if (!menu.contains(event.target)) close(); };
  const close = () => {
    menu.hidden = true;
    ownerDocument.removeEventListener("pointerdown", outside, true);
  };
  for (const [label, action] of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    button.textContent = label;
    button.addEventListener("click", () => {
      close();
      mapInstance.getCanvas().focus();
      action(place);
    });
    menu.append(button);
  }
  menu.addEventListener("contextmenu", (event) => event.preventDefault());
  menu.addEventListener("keydown", (event) => {
    event.stopPropagation();   // the arrow keys would move the frame
    const buttons = [...menu.children];
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) buttons[(buttons.indexOf(ownerDocument.activeElement) + step + buttons.length) % buttons.length].focus();
    else if (event.key === "Escape") {
      close();
      mapInstance.getCanvas().focus();
    } else return;
    event.preventDefault();
  });
  mapInstance.on("contextmenu", (event) => {
    close();
    if (!isOnWorld(mapInstance, event)) return;
    place = event.lngLat;
    menu.hidden = false;
    // Next to the pointer, but always inside the window
    menu.style.left = `${Math.max(0, Math.min(event.point.x, body.clientWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(0, Math.min(event.point.y, body.clientHeight - menu.offsetHeight - 4))}px`;
    menu.firstElementChild.focus({ preventScroll: true });
    ownerDocument.addEventListener("pointerdown", outside, true);
  });
  mapInstance.on("movestart", close);
}
