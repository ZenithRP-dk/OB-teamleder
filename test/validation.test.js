import test from "node:test";
import assert from "node:assert/strict";
import { validateMatch } from "../src/index.js";

const keys = ["bus", "bus2", "visitation1a", "visitation1b", "visitation2a", "visitation2b", "visitation3a", "visitation3b", "spotter", "spotter2", "entrance1", "entrance2", "b1a", "b1b", "albani1", "albani2", "richard1a", "richard1b", "richard2a", "richard2b", "fan1", "fan2"];
const valid = () => ({ eventType: "football_home", opponent: "  OB  ", date: "2026-03-01", assignments: Object.fromEntries(keys.map((key) => [key, ""])) });

test("valid match preserves all positions and trims names", () => {
  const data = valid();
  data.assignments.bus = "  Anne  ";
  const result = validateMatch(data);
  assert.equal(result.opponent, "OB");
  assert.equal(result.assignments.bus, "Anne");
  assert.equal(Object.keys(result.assignments).length, 22);
});

test("meeting time is optional and must be a valid 24-hour time", () => {
  assert.equal(validateMatch(valid()).meetingTime, "");
  for (const meetingTime of ["", "00:00", "13:45", "23:59"]) {
    assert.equal(validateMatch({ ...valid(), meetingTime }).meetingTime, meetingTime);
  }
  for (const meetingTime of ["24:00", "12:60", "9:30", "12:30:00", null, 1234]) {
    assert.equal(validateMatch({ ...valid(), meetingTime }), null);
  }
});

test("invalid dates, opponents and incomplete assignments are rejected", () => {
  for (const date of ["2026-02-29", "2026-13-01", "not-a-date"]) assert.equal(validateMatch({ ...valid(), date }), null);
  assert.equal(validateMatch({ ...valid(), opponent: "   " }), null);
  const incomplete = valid();
  delete incomplete.assignments.spotter;
  assert.equal(validateMatch(incomplete), null);
  const oversized = valid();
  oversized.assignments.b1a = "a".repeat(81);
  assert.equal(validateMatch(oversized), null);
  const missingNewSlot = valid();
  delete missingNewSlot.assignments.bus2;
  assert.equal(validateMatch(missingNewSlot), null);
  const missingOneFanSlot = valid();
  delete missingOneFanSlot.assignments.fan1;
  assert.equal(validateMatch(missingOneFanSlot), null);
  delete missingOneFanSlot.assignments.fan2;
  assert.equal(validateMatch(missingOneFanSlot).assignments.fan1, "");
  assert.equal(validateMatch({ ...valid(), eventType: "unknown" }), null);
});

test("roster is validated and assignments can reuse listed names", () => {
  const data = valid();
  data.roster = ["  Anne  ", "Bo"];
  data.assignments.bus = "Anne";
  data.assignments.b1a = "Anne";
  assert.deepEqual(validateMatch(data).roster, ["Anne", "Bo"]);
  for (const roster of [["Anne", "Anne"], ["Anne", ""], ["Anne", "x".repeat(81)], ["Bo"], Array.from({ length: 51 }, (_, i) => `Navn ${i}`)]) {
    assert.equal(validateMatch({ ...data, roster }), null);
  }
});
