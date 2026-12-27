import assert from "node:assert/strict";
import { test } from "node:test";
import { createField, fieldPeak, paintField, splat, stepField } from "./fluid.ts";

test("splat adds density at the pointer", () => {
  const field = createField(960, 420);
  splat(field, 0.5, 0.5, 1, 0, 0.8, 3);
  const mid = Math.floor(field.cols / 2) + Math.floor(field.rows / 2) * field.cols;
  assert.ok(field.dens[mid] > 0.2);
});

test("a pointer splat fades back to a quiet field", () => {
  const field = createField(960, 420);
  assert.equal(fieldPeak(field), 0);
  splat(field, 0.5, 0.5, 1, 0, 0.8, 3);
  assert.ok(fieldPeak(field) > 0.2);

  for (let i = 0; i < 180; i += 1) stepField(field, 0.3, i / 60);
  assert.ok(fieldPeak(field) < 0.02);
});

test("paintField keeps smoke on the lime hue", () => {
  const field = createField(960, 420);
  splat(field, 0.5, 0.5, 1, 0, 0.9, 3);
  const image = {
    data: new Uint8ClampedArray(field.cols * field.rows * 4),
  } as ImageData;
  paintField(field, image, { r: 200, g: 240, b: 77 }, { r: 230, g: 232, b: 226 });
  const mid = (Math.floor(field.cols / 2) + Math.floor(field.rows / 2) * field.cols) * 4;
  assert.ok(image.data[mid + 1] > image.data[mid]);
  assert.ok(image.data[mid + 1] > image.data[mid + 2] + 80);
  assert.ok(image.data[mid + 3] > 40);
});
