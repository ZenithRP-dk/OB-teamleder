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
  const assignments = Object.fromEntries(["bus", "visitation1a", "visitation1b", "visitation2a", "visitation2b", "visitation3a", "visitation3b", "spotter", "entrance1", "entrance2", "b1a", "b1b", "albani1", "albani2"].map((key) => [key, ""]));
  const payload = { opponent: "Modstander", date: "2026-03-01", assignments, roster: ["Anne", "Bo"] };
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
  assert.deepEqual((await (await request("/api/matches")).json())[0].roster, ["Anne", "Bo"]);
  const updated = await request(`/api/matches/${saved.id}`, write("PUT", {
    ...payload, assignments: { ...assignments, bus: "Anne", b1a: "Anne" }, revision: 1,
  }));
  assert.equal(updated.status, 200);
  const loaded = (await (await request("/api/matches")).json())[0];
  assert.deepEqual(loaded.roster, ["Anne", "Bo"]);
  assert.equal(loaded.assignments.bus, "Anne");
  assert.equal(loaded.assignments.b1a, "Anne");
  assert.equal(loaded.assignments.__roster, undefined);
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", { ...payload, revision: 1 }))).status, 409);

  const legacyWrite = { opponent: payload.opponent, date: payload.date, assignments: { ...assignments, bus: "Anne" }, revision: 2 };
  assert.equal((await request(`/api/matches/${saved.id}`, write("PUT", legacyWrite))).status, 200);
  assert.deepEqual((await (await request("/api/matches")).json())[0].roster, ["Anne", "Bo"]);

  row.assignments = JSON.stringify({ ...assignments, bus: "Anne", b1a: "Anne", b1b: "Bo" });
  const legacy = (await (await request("/api/matches")).json())[0];
  assert.deepEqual(legacy.roster, ["Anne", "Bo"]);
});
