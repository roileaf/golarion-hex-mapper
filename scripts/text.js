// The module's texts. They are in lang/en.json, and a translation is another file beside it.
// Foundry loads them after "init", so lists that are made earlier hold the keys, and the text is looked up when it is shown.

export const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const localize = (key, data) => game.i18n.localize(key, data);

// For a text that goes into a piece of HTML
export const localizeHtml = (key, data) => escapeHtml(localize(key, data));

// For a text that depends on a number, such as "1 pin" and "2 pins". Some languages have more forms than these two.
export function localizeCount(key, count, data) {
  const form = `${key}.${game.i18n.pluralRules.select(count)}`;
  return localize(game.i18n.has(form) ? form : `${key}.other`, { count, ...data });
}

// Foundry's messages at the top of the screen, with the name of the module
export const notify = (level, key, data) => ui.notifications[level](`Golarion Hex Mapper: ${localize(key, data)}`);
