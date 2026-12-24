// The pins of a hex map.

import { MODULE_ID } from "../constants.js";
import { CAPITAL_SIZE, isCapital } from "./categories.js";
import { PIN_RED, RED } from "./colours.js";
import { LEAST_PIN, pinIcon, pinSizeIn } from "./icons.js";
import { journalText } from "./wiki-text.js";
import { mapOffset } from "../scene/scene.js";
import { markLook } from "../settings/options.js";
import { localize, localizeCount } from "../text.js";

// One journal page per selected place, and a map note for each, placed on the map
export async function createPins(scene, frame, places, sceneName, playersSee, colour, onProgress, look = markLook()) {
  onProgress?.(localizeCount("GHM.Progress.Pins", places.length), 0.97);
  const levels = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  const pages = places.map((place, index) => ({
    name: place.name, sort: (index + 1) * 1000, type: "text",
    text: { content: journalText(place), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS?.HTML ?? 1 }
  }));
  const journal = await getDocumentClass("JournalEntry").create({
    name: localize("GHM.Journal.Name", { scene: sceneName }), pages,
    ownership: { default: playersSee ? levels.OBSERVER : levels.NONE }
  });
  const ordered = journal.pages.contents.sort((a, b) => a.sort - b.sort);
  const offset = mapOffset(scene);
  const pinSize = pinSizeIn(frame, look.exportIconScale);
  // Pins below Foundry's smallest size are saved at that size, with how much smaller to show them
  const sizeOf = (place) => {
    const size = Math.round(isCapital(pinIcon(place, colour).src) ? pinSize * CAPITAL_SIZE : pinSize);
    return { iconSize: Math.max(LEAST_PIN, size), flags: { [MODULE_ID]: { pin: true, ...(size < LEAST_PIN ? { shrink: size / LEAST_PIN } : {}) } } };
  };
  const notes = places.map((place, index) => ({
    x: Math.round(place.x + offset.x), y: Math.round(place.y + offset.y), entryId: journal.id, pageId: ordered[index]?.id,
    text: place.name, texture: pinIcon(place, colour),
    ...sizeOf(place), fontSize: Math.max(18, Math.round(frame.hexPx * 0.11)),
    textAnchor: CONST.TEXT_ANCHOR_POINTS?.BOTTOM ?? 1, textColor: colour === PIN_RED ? RED : colour, global: false
  }));
  const created = await scene.createEmbeddedDocuments("Note", notes);
  return created?.length ?? scene.notes.size;
}
