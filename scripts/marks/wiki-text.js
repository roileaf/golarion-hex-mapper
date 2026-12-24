// Reads the wiki's HTML safely.

export function decodeEntities(text) {
  return text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

// Reads one entry of the map's place-information files: a name linked to its wiki article,
// then either a short description, or (for a group) a count and a list of smaller places.
export function parsePlaceEntry(html) {
  const text = String(html ?? "");
  const heading = text.match(/<h3>([\s\S]*?)<\/h3>/);
  const name = heading ? decodeEntities(heading[1].replace(/<[^>]*>/g, "")).replace(/[\u2060\u200b]/g, "").trim() : "";
  let link = heading?.[1].match(/href="([^"]+)"/)?.[1] ?? "";
  if (link.includes("Map_Locations_Without_Articles")) link = "";
  const rest = heading ? text.slice(heading.index + heading[0].length) : text;
  const isGroup = /^\s*\d+\s+locations?:/.test(rest);
  const description = isGroup ? "" : rest.replace(/<hr\s*\/?>/g, "").replace(/[\u2060\u200b]/g, "").trim();
  const members = isGroup ? rest.replace(/[\u2060\u200b]/g, "").trim() : "";
  return { name, link, description, isGroup, members };
}

// Copies a piece of the wiki's HTML keeping only simple text formatting and web links, so nothing from the data can
// run code in the window, or bring along pictures or other files.
export function safeHtmlFragment(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  // The wiki's spoiler warnings end with how to switch them off, which only works on the wiki itself
  for (const advice of doc.querySelectorAll('#spoilerWarning > span:has(a[href*="Special:Preferences"])')) {
    if (advice.previousElementSibling?.tagName === "BR") advice.previousElementSibling.remove();
    advice.remove();
  }
  const allowed = new Set(["P", "B", "I", "EM", "STRONG", "A", "UL", "OL", "LI", "BR", "H3", "BLOCKQUOTE"]);
  const copyInto = (from, to) => {
    for (const child of from.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(child.textContent));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (!allowed.has(child.tagName)) {
          copyInto(child, to);   // keep the words inside tags we do not allow
          continue;
        }
        const copy = document.createElement(child.tagName.toLowerCase());
        if (child.tagName === "A") {
          const href = child.getAttribute("href") ?? "";
          if (/^https?:\/\//i.test(href)) {
            copy.href = href;
            copy.target = "_blank";
            copy.rel = "noopener noreferrer";
          }
        }
        copyInto(child, copy);
        if (child.tagName === "A" && !copy.textContent.trim()) continue;   // a link that was only a picture
        to.appendChild(copy);
      }
    }
  };
  const fragment = document.createDocumentFragment();
  copyInto(doc.body, fragment);
  return fragment;
}

// The text of a pin's journal page: what the wiki says, and the link to its article last (user's wish). Everything goes
// through safeHtmlFragment, so a journal never has pictures or anything else that is loaded from somewhere.
export function journalText({ description, link }) {
  const page = document.createElement("div");
  page.append(safeHtmlFragment(`${description}${link ? `<p><a href="${link}">PathfinderWiki article</a></p>` : ""}`));
  if (description.includes("spoilerWarning")) page.insertAdjacentHTML("afterbegin", "<p><strong>SPOILER</strong></p>");   // the wiki's own mark
  for (const a of page.querySelectorAll("a")) for (const name of ["target", "rel"]) a.removeAttribute(name);   // Foundry sees to that
  return page.innerHTML;
}

export const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
