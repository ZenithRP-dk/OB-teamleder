import test from "node:test";
import assert from "node:assert/strict";
import { changeAssignment } from "../public/assignment-changes.js";

test("replaces or clears one position without changing other assignments", () => {
  const assignments = { b1a: "Anne", b1b: "Bo", bus: "Anne" };
  assert.deepEqual(changeAssignment(assignments, "b1a", { type: "replace", name: "Clara" }), { b1a: "Clara", b1b: "Bo", bus: "Anne" });
  assert.deepEqual(changeAssignment(assignments, "b1a", { type: "replace", name: "" }), { b1a: "", b1b: "Bo", bus: "Anne" });
  assert.equal(assignments.b1a, "Anne");
});

test("swaps exactly two occupied positions and rejects invalid swaps", () => {
  const assignments = { b1a: "Anne", b1b: "Bo", bus: "Anne", vacant: "" };
  assert.deepEqual(changeAssignment(assignments, "b1a", { type: "swap", otherSlot: "b1b" }), { b1a: "Bo", b1b: "Anne", bus: "Anne", vacant: "" });
  assert.deepEqual(changeAssignment(assignments, "bus", { type: "swap", otherSlot: "b1b" }), { b1a: "Anne", b1b: "Anne", bus: "Bo", vacant: "" });
  for (const otherSlot of ["b1a", "vacant", "unknown"]) {
    assert.throws(() => changeAssignment(assignments, "b1a", { type: "swap", otherSlot }));
  }
  assert.throws(() => changeAssignment(assignments, "unknown", { type: "replace", name: "Bo" }));
});
