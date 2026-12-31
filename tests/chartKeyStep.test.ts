import { test } from "node:test";
import assert from "node:assert/strict";
import { chartKeyStep } from "../src/lib/dashboard/chartData.ts";

test("chartKeyStep LTR: ArrowRight moves forward, ArrowLeft moves back", () => {
  assert.equal(chartKeyStep("ArrowRight", 5, false, 1), 2);
  assert.equal(chartKeyStep("ArrowLeft", 5, false, 1), 0);
});

test("chartKeyStep RTL: ArrowLeft moves forward, ArrowRight moves back", () => {
  assert.equal(chartKeyStep("ArrowLeft", 5, true, 1), 2);
  assert.equal(chartKeyStep("ArrowRight", 5, true, 1), 0);
});

test("chartKeyStep from no selection starts at the first point", () => {
  assert.equal(chartKeyStep("ArrowRight", 5, false, null), 0);
  assert.equal(chartKeyStep("ArrowLeft", 5, false, null), 0);
  assert.equal(chartKeyStep("ArrowLeft", 5, true, null), 0);
  assert.equal(chartKeyStep("ArrowRight", 5, true, null), 0);
});

test("chartKeyStep clamps at both ends in LTR", () => {
  assert.equal(chartKeyStep("ArrowRight", 5, false, 4), 4);
  assert.equal(chartKeyStep("ArrowLeft", 5, false, 0), 0);
});

test("chartKeyStep clamps at both ends in RTL", () => {
  assert.equal(chartKeyStep("ArrowLeft", 5, true, 4), 4);
  assert.equal(chartKeyStep("ArrowRight", 5, true, 0), 0);
});

test("chartKeyStep Home and End jump to the ends", () => {
  assert.equal(chartKeyStep("Home", 5, false, 3), 0);
  assert.equal(chartKeyStep("End", 5, false, 1), 4);
  assert.equal(chartKeyStep("Home", 5, true, 3), 0);
  assert.equal(chartKeyStep("End", 5, true, 1), 4);
  assert.equal(chartKeyStep("Home", 5, false, null), 0);
  assert.equal(chartKeyStep("End", 5, false, null), 4);
});

test("chartKeyStep Escape clears the selection", () => {
  assert.equal(chartKeyStep("Escape", 5, false, 2), null);
  assert.equal(chartKeyStep("Escape", 5, true, 2), null);
  assert.equal(chartKeyStep("Escape", 5, false, null), null);
});

test("chartKeyStep ignores unhandled keys", () => {
  assert.equal(chartKeyStep("Tab", 5, false, 2), undefined);
  assert.equal(chartKeyStep("ArrowUp", 5, false, 2), undefined);
  assert.equal(chartKeyStep("ArrowDown", 5, true, 2), undefined);
  assert.equal(chartKeyStep("Enter", 5, false, null), undefined);
});

test("chartKeyStep with a single point stays on it", () => {
  assert.equal(chartKeyStep("ArrowRight", 1, false, 0), 0);
  assert.equal(chartKeyStep("ArrowLeft", 1, false, 0), 0);
  assert.equal(chartKeyStep("ArrowLeft", 1, true, 0), 0);
  assert.equal(chartKeyStep("ArrowRight", 1, true, 0), 0);
  assert.equal(chartKeyStep("End", 1, false, null), 0);
});
