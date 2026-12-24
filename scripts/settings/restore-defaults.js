// Puts all settings back to their defaults.

import { MODULE_ID } from "../constants.js";
import { rebuildMap } from "../map/rebuild.js";
import { localize, localizeHtml, notify } from "../text.js";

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
      window: { title: "GHM.Restore.Title", icon: "fa-solid fa-arrow-rotate-left" },
      content: `<p>${localizeHtml("GHM.Restore.Question")}</p><p>${localizeHtml("GHM.Restore.Explanation")}</p>`,
      yes: { label: localize("GHM.Restore.Confirm"), icon: "fa-solid fa-arrow-rotate-left" }, no: { label: localize("GHM.Common.Cancel") }
    });
    if (!sure) return this;
    try {
      await restoreDefaults();
      notify("info", "GHM.Restore.Done");
    } catch (error) {
      console.error("Golarion Hex Mapper | could not restore the defaults:", error);
      notify("error", "GHM.Restore.Failed", { error: error?.message ?? error });
    }
    return this;
  }
}
