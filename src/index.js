import { assignmentKeys, defaultEventType, eventTypes } from "../public/event-types.js";

const legacySlots = [
  "bus", "visitation1a", "visitation1b", "visitation2a", "visitation2b",
  "visitation3a", "visitation3b", "spotter", "entrance1", "entrance2",
  "b1a", "b1b", "albani1", "albani2",
];
const previousFootballSlots = [
  ...legacySlots, "bus2", "spotter2", "richard1a", "richard1b", "richard2a", "richard2b",
];

function assignedNames(assignments, slots) {
  return [...new Set(slots.map((key) => assignments[key]).filter(Boolean))];
}

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export function validateMatch(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const eventType = data.eventType === undefined ? defaultEventType : data.eventType;
  if (typeof eventType !== "string" || !Object.hasOwn(eventTypes, eventType)) return null;
  const slots = assignmentKeys(eventType);
  if (typeof data.opponent !== "string" || !data.opponent.trim() || data.opponent.trim().length > 100) return null;
  if (typeof data.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return null;
  const parsedDate = new Date(`${data.date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== data.date) return null;
  const meetingTime = data.meetingTime === undefined ? "" : data.meetingTime;
  if (typeof meetingTime !== "string" || (meetingTime !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(meetingTime))) return null;
  if (!data.assignments || typeof data.assignments !== "object" || Array.isArray(data.assignments)) return null;
  const providedSlots = Object.keys(data.assignments);
  const previousLayout = eventType === defaultEventType && providedSlots.length === previousFootballSlots.length &&
    previousFootballSlots.every((key) => Object.hasOwn(data.assignments, key));
  const requiredSlots = data.eventType === undefined ? legacySlots : previousLayout ? previousFootballSlots : slots;
  if (providedSlots.some((key) => !slots.includes(key)) || requiredSlots.some((key) =>
    !Object.hasOwn(data.assignments, key)
  ) || Object.values(data.assignments).some((name) => typeof name !== "string" || name.trim().length > 80)) return null;
  const assignments = Object.fromEntries(slots.map((key) => [key, (data.assignments[key] ?? "").trim()]));
  const roster = data.roster === undefined ? assignedNames(assignments, slots) : data.roster;
  if (!Array.isArray(roster) || roster.length > 50 || roster.some((name) =>
    typeof name !== "string" || !name.trim() || name.trim().length > 80
  )) return null;
  const names = roster.map((name) => name.trim());
  if (new Set(names).size !== names.length || assignedNames(assignments, slots).some((name) => !names.includes(name))) return null;
  return {
    eventType,
    opponent: data.opponent.trim(),
    date: data.date,
    meetingTime,
    assignments,
    roster: names,
  };
}

function serialize(row) {
  const { __roster, __eventType = defaultEventType, __meetingTime = "", ...stored } = JSON.parse(row.assignments);
  if (!Object.hasOwn(eventTypes, __eventType)) throw new Error(`Unknown event type: ${__eventType}`);
  const slots = assignmentKeys(__eventType);
  const assignments = Object.fromEntries(slots.map((key) => [key, stored[key] ?? ""]));
  return {
    id: row.id, eventType: __eventType, opponent: row.opponent, date: row.match_date, meetingTime: __meetingTime,
    assignments, roster: __roster ?? assignedNames(assignments, slots), revision: row.revision, updatedAt: row.updated_at,
  };
}

async function handleApi(request, env, path) {
  if (path === "/api/matches" && request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT * FROM matches ORDER BY match_date DESC, updated_at DESC").all();
    return json(results.map(serialize));
  }
  const match = path.match(/^\/api\/matches\/([0-9a-f-]{36})$/);
  if ((path === "/api/matches" && request.method === "POST") || (match && request.method === "PUT")) {
    if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Ugyldig oprindelse." }, 403);
    let data;
    try {
      const body = await request.text();
      if (body.length > 40000) return json({ error: "Indholdet er for stort." }, 400);
      data = JSON.parse(body);
    } catch {
      return json({ error: "Ugyldige data." }, 400);
    }
    const validated = validateMatch(data);
    if (!validated || (match && (!Number.isSafeInteger(data.revision) || data.revision < 1))) {
      return json({ error: "Kontrollér modstander, dato, mødetid og navneliste. Højst 50 forskellige navne er tilladt, og hvert navn må højst være 80 tegn." }, 400);
    }
    const slots = assignmentKeys(validated.eventType);
    const missingSlots = slots.some((key) => !Object.hasOwn(data.assignments, key));
    if (match && (data.roster === undefined || data.eventType === undefined || data.meetingTime === undefined || missingSlots)) {
      const previous = await env.DB.prepare("SELECT assignments FROM matches WHERE id = ?").bind(match[1]).first();
      if (!previous) return json({ error: "Kampen er ændret eller findes ikke længere. Genindlæs siden, før du prøver igen." }, 409);
      const stored = JSON.parse(previous.assignments);
      if (data.meetingTime === undefined) validated.meetingTime = stored.__meetingTime ?? "";
      if ((data.eventType === undefined || missingSlots) && (stored.__eventType ?? defaultEventType) !== validated.eventType) {
        return json({ error: "Arrangementstypen er ændret. Genindlæs siden, før du prøver igen." }, 409);
      }
      if (missingSlots) {
        for (const key of slots) {
          if (!Object.hasOwn(data.assignments, key)) validated.assignments[key] = stored[key] ?? "";
        }
      }
      const previousRoster = data.roster === undefined ? (stored.__roster ?? assignedNames(stored, slots)) : [];
      validated.roster = [...new Set([...previousRoster, ...validated.roster, ...assignedNames(validated.assignments, slots)])];
      if (validated.roster.length > 50) return json({ error: "Navnelisten er fuld. Genindlæs siden for at redigere den." }, 400);
    }
    const now = new Date().toISOString();
    // Keep metadata alongside assignments so existing D1 tables need no migration.
    const storedAssignments = JSON.stringify({ ...validated.assignments, __roster: validated.roster, __eventType: validated.eventType, __meetingTime: validated.meetingTime });
    if (!match) {
      const id = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO matches (id, opponent, match_date, assignments, updated_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, validated.opponent, validated.date, storedAssignments, now).run();
      return json({ id, ...validated, revision: 1, updatedAt: now }, 201);
    }
    const result = await env.DB.prepare("UPDATE matches SET opponent = ?, match_date = ?, assignments = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?")
      .bind(validated.opponent, validated.date, storedAssignments, now, match[1], data.revision).run();
    if (!result.meta.changes) return json({ error: "Kampen er ændret eller findes ikke længere. Genindlæs siden, før du prøver igen." }, 409);
    return json({ id: match[1], ...validated, revision: data.revision + 1, updatedAt: now });
  }
  return json({ error: "Siden findes ikke." }, 404);
}

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname;
      if (path.startsWith("/api/")) return await handleApi(request, env, path);
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "no-store");
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      console.error("Request failed", error);
      return json({ error: "Der opstod en fejl. Prøv igen eller kontakt administratoren." }, 500);
    }
  },
};
