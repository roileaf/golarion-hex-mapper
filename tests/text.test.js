import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { localizeCount, localizeHtml, notify } from "../scripts/text.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFileSync(resolve(root, file), "utf8");
const texts = JSON.parse(read("lang/en.json"));

// A text with forms for one and for more counts as one key
const isCounted = (value) => typeof value.other === "string";
const keysOf = (value, path) => (typeof value === "string" || isCounted(value) ? [path] : Object.entries(value).flatMap(([name, inner]) => keysOf(inner, `${path}.${name}`)));
const keys = keysOf(texts.GHM, "GHM");
const find = (key) => key.split(".").reduce((value, name) => value?.[name], texts);

const code = readdirSync(resolve(root, "scripts"), { recursive: true }).filter((file) => file.endsWith(".js")).map((file) => read(`scripts/${file}`)).join("\n");

test("the code and the language file have the same keys", () => {
  const used = new Set([...code.matchAll(/"(GHM\.[\w.]+)"/g)].map(([, key]) => key));
  assert.deepEqual([...used].filter((key) => !keys.includes(key)), [], "missing in lang/en.json");
  assert.deepEqual(keys.filter((key) => !used.has(key)), [], "not used by the code");
});

test("texts that depend on a number are looked up as such, and only those", () => {
  const counted = new Set([...code.matchAll(/localizeCount\("(GHM\.[\w.]+)"/g)].map(([, key]) => key));
  assert.deepEqual([...counted].sort(), keys.filter((key) => isCounted(find(key))).sort());
});

test("counts, HTML and messages", () => {
  const said = [];
  globalThis.ui = { notifications: { warn: (text) => said.push(text) } };
  globalThis.game = {
    i18n: {
      pluralRules: new Intl.PluralRules("en"), has: (key) => typeof find(key) === "string",
      localize: (key, data) => (data ? find(key).replace(/{[^}]+}/g, (name) => data[name.slice(1, -1)]) : find(key))
    }
  };
  assert.equal(localizeCount("GHM.Pins", 1), "1 pin");
  assert.equal(localizeCount("GHM.Pins", 0), "0 pins");
  assert.equal(localizeCount("GHM.Miles", 0.5), "0.5 miles");
  assert.equal(localizeHtml("GHM.Map.NameHint", { name: '<"A&B">' }), "Without a name it is called &lt;&quot;A&amp;B&quot;&gt;");
  notify("warn", "GHM.Create.PinsFailed", { error: "x" });
  assert.deepEqual(said, ["Golarion Hex Mapper: the hex map was made, but the pins failed: x"]);
});
