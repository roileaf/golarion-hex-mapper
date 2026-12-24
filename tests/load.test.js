import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const scripts = fileURLToPath(new URL("../scripts/", import.meta.url));

test("all files load, and the settings are registered", async () => {
  const hooks = {};
  const registered = new Map();
  const menus = [];
  const add = (name, act) => (hooks[name] ??= []).push(act);
  class ApplicationV2 {}
  globalThis.Hooks = { on: add, once: add };
  globalThis.foundry = { applications: { api: { ApplicationV2 } }, utils: { debounce: (act) => act } };
  globalThis.game = { world: { id: "test" }, settings: { register: (id, key, data) => registered.set(key, data), registerMenu: (id, key) => menus.push(key) } };
  await import("../scripts/main.js");
  for (const name of ["init", "ready", "getSceneControlButtons", "renderSceneDirectory", "refreshDrawing", "refreshNote", "createTile"]) assert.ok(hooks[name], name);
  for (const act of hooks.init) act();
  assert.deepEqual(menus, ["mapData", "restoreDefaults"]);

  // Every setting that the code reads by name exists
  const code = readdirSync(scripts, { recursive: true }).filter((file) => file.endsWith(".js")).map((file) => readFileSync(resolve(scripts, file), "utf8")).join("\n");
  for (const [, key] of code.matchAll(/settings\.[gs]et\(MODULE_ID, "(\w+)"/g)) assert.ok(registered.has(key), key);
});

test("no file imports itself through others", () => {
  const importsOf = (file) => [...readFileSync(file, "utf8").matchAll(/^import .*?"(\.[^"]+)";$/gm)].map(([, path]) => resolve(dirname(file), path));
  const done = new Set();
  const visit = (file, trail) => {
    assert.ok(!trail.includes(file), [...trail, file].join("\n-> "));
    if (done.has(file)) return;
    for (const next of importsOf(file)) visit(next, [...trail, file]);
    done.add(file);
  };
  visit(resolve(scripts, "main.js"), []);
  assert.ok(done.size > 50);
});
