// Puts all settings back to their defaults.

import { MODULE_ID } from "../constants.js";
import { rebuildMap } from "../map/rebuild.js";

// Puts every setting of the module back to its default. What is not a choice stays: which map data was offered.
async function restoreDefaults() {
  const own = [...game.settings.settings.values()].filter(({ namespace, key }) => namespace === MODULE_ID && key !== "dataOffered");
  for (const { key, default: usual } of own) {
    const value = foundry.utils.deepClone(usual);
    if (JSON.stringify(game.settings.get(MODULE_ID, key)) !== JSON.stringify(value)) await game.settings.set(MODULE_ID, key, value);
  }
  // Windows that are open still show the old choices, and saving them would bring those back
  const { instances } = foundry.applications;
  await instances.get("golarion-hex-mapper-symbols")?.close();
  if (instances.get("settings-config")?.rendered) await instances.get("settings-config").render({ force: true });
  rebuildMap();
}

// The button in the module's settings. Foundry opens a window for each such button, and this one is only a question.
export class RestoreDefaults extends foundry.applications.api.ApplicationV2 {
  async render() {
    const sure = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Golarion Hex Mapper: Restore Default Settings", icon: "fa-solid fa-arrow-rotate-left" },
      content: `<p>Put all settings of Golarion Hex Mapper back to their defaults?</p>
        <p>This includes your choices in the map window, "Add to the map" and "Terrain Style", and your own Custom colors.
        Your hex maps and the downloaded map data stay as they are.</p>`,
      yes: { label: "Restore Defaults", icon: "fa-solid fa-arrow-rotate-left" }, no: { label: "Cancel" }
    });
    if (!sure) return this;
    try {
      await restoreDefaults();
      ui.notifications.info("Golarion Hex Mapper: all settings are back to their defaults.");
    } catch (error) {
      console.error("Golarion Hex Mapper | could not restore the defaults:", error);
      ui.notifications.error(`Golarion Hex Mapper: not all settings could be put back: ${error?.message ?? error}`);
    }
    return this;
  }
}
