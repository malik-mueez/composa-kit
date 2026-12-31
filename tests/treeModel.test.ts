import { test } from "node:test";
import assert from "node:assert/strict";
import { moveTreeNode, type TreeNode } from "../src/lib/components/treeModel.ts";

const node = (key: string, children?: TreeNode[]): TreeNode => ({ key, title: key, children });

test("moves before and after a sibling without changing the original order", () => {
  const tree = [node("a"), node("b"), node("c")];
  const original = structuredClone(tree);
  assert.deepEqual(moveTreeNode(tree, { dragKey: "c", dropKey: "a", position: "before" }), [node("c"), node("a"), node("b")]);
  assert.deepEqual(moveTreeNode(tree, { dragKey: "a", dropKey: "c", position: "after" }), [node("b"), node("c"), node("a")]);
  assert.deepEqual(tree, original);
});

test("moves a subtree between levels and appends it after existing children", () => {
  const branch = node("b", [node("c")]);
  const tree = [node("a", [branch]), node("d"), node("e", [node("f")])];
  const original = structuredClone(tree);
  const moved = moveTreeNode(tree, { dragKey: "b", dropKey: "d", position: "inside" });
  assert.deepEqual(moved, [node("a", []), node("d", [branch]), node("e", [node("f")])]);
  const nested = moveTreeNode(moved, { dragKey: "d", dropKey: "e", position: "inside" });
  assert.deepEqual(nested, [node("a", []), node("e", [node("f"), node("d", [branch])])]);
  assert.deepEqual(tree, original);
});

test("dropping on itself, a descendant or a missing target keeps the tree intact", () => {
  const tree = [node("a", [node("b")])];
  for (const dropKey of ["a", "b", "missing"]) {
    assert.equal(moveTreeNode(tree, { dragKey: "a", dropKey, position: "inside" }), tree);
  }
  assert.deepEqual(tree, [node("a", [node("b")])]);
});
