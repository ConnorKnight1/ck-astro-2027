import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCssColor } from "./color.ts";

test("parseCssColor reads a hex token", () => {
  assert.deepEqual(parseCssColor("#c8f04d"), { r: 200, g: 240, b: 77 });
});

test("parseCssColor reads a computed rgb value", () => {
  assert.deepEqual(parseCssColor("rgb(200, 240, 77)"), { r: 200, g: 240, b: 77 });
});
