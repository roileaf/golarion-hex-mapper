import js from "@eslint/js";
import globals from "globals";

const foundry = ["game", "canvas", "ui", "Hooks", "foundry", "CONFIG", "CONST", "PIXI", "getDocumentClass", "pmtiles"];

export default [
  { ignores: ["lib/**", "storage/**", "node_modules/**"] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...Object.fromEntries(foundry.map((name) => [name, "readonly"])) }
    },
    rules: { "no-unused-vars": ["warn", { caughtErrors: "none", ignoreRestSiblings: true }], "no-empty": "off" }
  },
  { files: ["tests/**", "tools/**", "*.mjs"], languageOptions: { globals: globals.node } }
];
