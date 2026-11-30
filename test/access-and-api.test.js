import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("visitors can read and edit without login, with validation and concurrent update protection", async () => {
  let row;
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              async run() {
                if (sql.startsWith("INSERT")) {
                  row = { id: args[0], opponent: args[1], match_date: args[2], assignments: args[3], revision: 1, updated_at: args[4] };
                  return { meta: { changes: 1 } };
                }
                if (!row || row.id !== args[4] || row.revision !== args[5]) return { meta: { changes: 0 } };
                Object.assign(row, { opponent: args[0], match_date: args[1], assignments: args[2], updated_at: args[3], revision: row.revision + 1 });
                return { meta: { changes: 1 } };
              },
              async first() {
                return row && row.id === args[0] ? { assignments: row.assignments } : null;
              },
            };
          },
          async all() { return { results: row ? [row] : [] }; },
        };
      },
    },
    ASSETS: { async fetch() { return new Response("asset"); } },
  };
  function request(path, options = {}) {
    return worker.fetch(new Request(`https://example.com${path}`, options), env);
  }
  const legacyKeys = ["bus", "visitation1a", "visitation1b", "visitation2a", "visitation2b", "visitation3a", "visitation3b", "spotter", "entrance1", "entrance2", "b1a", "b1b", "albani1", "albani2"];
  const assignments = Object.fromEntries([...legacyKeys, "bus2", "spotter2", "richard1a", "richard1b", "richard2a", "richard2b", "fan1", "fan2"].map((key) => [key, ""]));
  const payload = { eventType: "football_home", opponent: "Modstander", date: "2026-03-01", meetingTime: "14:30", assignments, roster: ["Anne", "Bo"] };
  const write = (method, body, origin = "https://example.com") => ({
    method, headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });

  assert.equal((await request("/")).status, 200);
  assert.equal((await (await request("/api/matches")).json()).length, 0);
  assert.equal((await request("/api/matches", write("POST", payload, "https://other.example"))).status, 403);
  assert.equal((await request("/api/matches", write("POST", { ...payload, date: "2026-02-30" }))).status, 400);
  const created = await request("/api/matches", write("POST", payload));
  assert.equal(created.status, 201);
  const saved = await created.json();
  assert.equal(saved.meetingTime, "14:30");
  assert.deepEqual((await (await request("/api/matches")).json())[0].roster, ["Anne", "Bo"]);
  const updated = await request(`/api/matches/${saved.id}`, write("PUT", {
    ...payload, assignments: { ...assignments, bus: "Anne", b1a: "Anne", bus2: "Bo", spotter2: "Bo", richard1a: "Bo", richard2b: "Anne", fan1: "Anne", fan2: "Bo" }, revision: 1,
  }));
  assert.equal(updated.status, 200);
  const loaded = (await (await request("/api/matches")).json())[0];
  assert.deepEqual(loaded.roster, ["Anne", "Bo"]);
  assert.equal(loaded.assignments.bus, "Anne");
  assert.equal(loaded.assignments.b1a, "Anne");
  assert.equal(loaded.eventType, "football_home");
  assert.equal(loaded.meetingTime, "14:30");
  assert.equal(loaded.assignments.bus2, "Bo");
  assert.equal(loaded.assignments.spotter2, "Bo");
  assert.equal(loaded.assignments.richard1a, "Bo");
  assert.equal(loaded.assignments.richard2b, "Anne");
  assert.equal(loaded.assignments.fan1, "Anne");
  assert.equal(loaded.assignments.fan2, "Bo");
  assert.equal(loaded.assignments.__roster, undefined);
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", { ...payload, revision: 1 }))).status, 409);

  const oldAssignments = Object.fromEntries(legacyKeys.map((key) => [key, key === "bus" ? "Anne" : ""]));
  const legacyWrite = { opponent: payload.opponent, date: payload.date, assignments: oldAssignments, revision: 2 };
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", legacyWrite))).status, 200);
  const afterLegacyWrite = (await (await request("/api/matches")).json())[0];
  assert.deepEqual(afterLegacyWrite.roster, ["Anne", "Bo"]);
  assert.equal(afterLegacyWrite.assignments.bus2, "Bo");
  assert.equal(afterLegacyWrite.assignments.spotter2, "Bo");
  assert.equal(afterLegacyWrite.assignments.richard1a, "Bo");
  assert.equal(afterLegacyWrite.assignments.richard2b, "Anne");
  assert.equal(afterLegacyWrite.assignments.fan1, "Anne");
  assert.equal(afterLegacyWrite.assignments.fan2, "Bo");
  assert.equal(afterLegacyWrite.meetingTime, "14:30");

  const legacyRosterWrite = { ...legacyWrite, roster: ["Anne"], revision: 3 };
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", legacyRosterWrite))).status, 200);
  const afterLegacyRosterWrite = (await (await request("/api/matches")).json())[0];
  assert.equal(afterLegacyRosterWrite.assignments.bus2, "Bo");
  assert.deepEqual(afterLegacyRosterWrite.roster, ["Anne", "Bo"]);

  const previousAssignments = { ...assignments };
  delete previousAssignments.fan1;
  delete previousAssignments.fan2;
  const previousClientWrite = { ...payload, assignments: previousAssignments, roster: [], revision: 4 };
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", previousClientWrite))).status, 200);
  const afterPreviousWrite = (await (await request("/api/matches")).json())[0];
  assert.equal(afterPreviousWrite.assignments.fan1, "Anne");
  assert.equal(afterPreviousWrite.assignments.fan2, "Bo");
  assert.deepEqual(afterPreviousWrite.roster, ["Anne", "Bo"]);
  const { meetingTime, ...oldFullClientPayload } = payload;
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", { ...oldFullClientPayload, revision: 5 }))).status, 200);
  assert.equal((await (await request("/api/matches")).json())[0].meetingTime, "14:30");
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", { ...payload, meetingTime: "", revision: 6 }))).status, 200);
  assert.equal((await (await request("/api/matches")).json())[0].meetingTime, "");

  row.assignments = JSON.stringify({ ...oldAssignments, b1a: "Anne", b1b: "Bo" });
  const legacy = (await (await request("/api/matches")).json())[0];
  assert.deepEqual(legacy.roster, ["Anne", "Bo"]);
  assert.equal(legacy.eventType, "football_home");
  assert.equal(legacy.meetingTime, "");
  assert.equal(legacy.assignments.bus, "Anne");
  assert.equal(legacy.assignments.bus2, "");
  assert.equal(legacy.assignments.spotter2, "");
  assert.equal(legacy.assignments.richard2b, "");
  assert.equal(legacy.assignments.fan1, "");
  assert.equal(legacy.assignments.fan2, "");
});
