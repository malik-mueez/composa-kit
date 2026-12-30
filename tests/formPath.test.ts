// Run: npm test. Dotted form path helpers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { getIn, setIn } from "../src/lib/components/formPath.ts";

test("getIn reads nested object and array paths", () => {
  const values = { a: { b: 4 }, list: [{ name: "one" }, { name: "two" }, { name: "three" }] };
  assert.equal(getIn(values, "a.b"), 4);
  assert.equal(getIn(values, "list.2.name"), "three");
});

test("getIn returns undefined for missing paths", () => {
  assert.equal(getIn({ a: {} }, "a.b.c"), undefined);
  assert.equal(getIn(undefined, "a.b"), undefined);
});

test("setIn creates missing object and array levels without mutating input", () => {
  const values = { profile: { name: "Ada" }, other: { keep: true } };
  const before = structuredClone(values);
  const updated = setIn(values, "guests.2.name", "Lin");
  assert.deepEqual(values, before);
  assert.equal(getIn(updated, "guests.2.name"), "Lin");
  assert.equal(updated.guests.length, 3);
  assert.equal(0 in updated.guests, false);
  assert.equal(1 in updated.guests, false);
  assert.deepEqual(updated.guests[2], { name: "Lin" });
  assert.strictEqual(updated.other, values.other);
});

test("setIn replaces a nested value and keeps unchanged siblings by identity", () => {
  const values = { account: { name: "Ada", contact: { email: "ada@example.com" } }, untouched: [1, 2] };
  const before = structuredClone(values);
  const updated = setIn(values, "account.name", "Grace");
  assert.deepEqual(values, before);
  assert.equal(updated.account.name, "Grace");
  assert.strictEqual(updated.account.contact, values.account.contact);
  assert.strictEqual(updated.untouched, values.untouched);
});
