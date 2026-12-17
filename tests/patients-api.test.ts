import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { GET as list, POST as create } from "@/app/api/patients/route";
import { DELETE as remove, GET as getOne, PATCH as update } from "@/app/api/patients/[id]/route";

const valid = {
  firstName: "Test",
  middleName: "Q",
  lastName: "Patient",
  dateOfBirth: "2015-05-05",
  status: "INQUIRY",
  street: "1 Main St",
  city: "Austin",
  state: "TX",
  zip: "78701",
};

const json = (method: string, body?: unknown) =>
  new Request("http://test/api/patients", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const get = (qs = "") => list(new Request(`http://test/api/patients${qs}`));

async function make(overrides: Record<string, unknown> = {}) {
  const res = await create(json("POST", { ...valid, ...overrides }));
  return res.json();
}

beforeEach(async () => {
  await db.patient.deleteMany();
});

describe("POST /api/patients", () => {
  it("creates a patient and returns 201 with a plain YYYY-MM-DD DOB", async () => {
    const res = await create(json("POST", valid));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({ firstName: "Test", dateOfBirth: "2015-05-05", status: "INQUIRY" });
    expect(body.id).toBeTruthy();
  });

  it("treats a blank middle name as null and trims whitespace", async () => {
    const body = await make({ middleName: "  ", firstName: "  Ann  " });
    expect(body.middleName).toBeNull();
    expect(body.firstName).toBe("Ann");
  });

  it.each([
    ["missing first name", { firstName: "" }, "firstName"],
    ["future DOB", { dateOfBirth: "2999-01-01" }, "dateOfBirth"],
    ["impossible date", { dateOfBirth: "2015-02-31" }, "dateOfBirth"],
    ["bad status", { status: "PENDING" }, "status"],
    ["bad state", { state: "ZZ" }, "state"],
    ["bad zip", { zip: "123" }, "zip"],
  ])("rejects %s with field-level errors", async (_name, override, field) => {
    const res = await create(json("POST", { ...valid, ...override }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fields[field]).toBeTruthy();
  });

  it("rejects malformed JSON", async () => {
    const res = await create(json("POST", "{nope"));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("INVALID_JSON");
  });
});

describe("GET /api/patients", () => {
  beforeEach(async () => {
    await make({ firstName: "Zed", lastName: "Alpha", status: "ACTIVE", city: "Denver" });
    await make({ firstName: "Amy", lastName: "Beta", status: "INQUIRY", city: "Boston" });
    await make({ firstName: "Cal", lastName: "Gamma", status: "ACTIVE", city: "Boston" });
  });

  it("sorts by last name by default and reports total", async () => {
    const body = await (await get()).json();
    expect(body.total).toBe(3);
    expect(body.data.map((p: { lastName: string }) => p.lastName)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("filters by status", async () => {
    const body = await (await get("?status=ACTIVE")).json();
    expect(body.total).toBe(2);
  });

  it("searches names and city, case-insensitively, combined with a filter", async () => {
    expect((await (await get("?q=amy")).json()).total).toBe(1);
    expect((await (await get("?q=boston")).json()).total).toBe(2);
    expect((await (await get("?q=boston&status=ACTIVE")).json()).data[0].firstName).toBe("Cal");
  });

  it("supports descending sort and pagination", async () => {
    const body = await (await get("?order=desc&pageSize=2&page=2")).json();
    expect(body.total).toBe(3);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].lastName).toBe("Alpha");
  });

  it("rejects an invalid status filter", async () => {
    expect((await get("?status=NOPE")).status).toBe(400);
  });
});

describe("GET /api/patients?focus=<id>", () => {
  const ids: Record<string, string> = {};

  beforeEach(async () => {
    // Alpha..Echo by last name; Alpha/Charlie/Echo are ACTIVE.
    for (const [last, status] of [["Alpha", "ACTIVE"], ["Bravo", "INQUIRY"], ["Charlie", "ACTIVE"], ["Delta", "INQUIRY"], ["Echo", "ACTIVE"]]) {
      ids[last] = (await make({ lastName: last, status })).id;
    }
  });

  const focus = async (id: string, qs = "") => (await get(`?pageSize=2&focus=${id}${qs}`)).json();

  it("returns the page containing the patient", async () => {
    expect((await focus(ids.Alpha)).page).toBe(1);
    expect((await focus(ids.Bravo)).page).toBe(1);
    const body = await focus(ids.Echo);
    expect(body.page).toBe(3);
    expect(body.data.map((p: { id: string }) => p.id)).toContain(ids.Echo);
  });

  it("respects sort order and filters", async () => {
    // Descending: Echo, Delta | Charlie, Bravo | Alpha
    expect((await focus(ids.Bravo, "&order=desc")).page).toBe(2);
    // ACTIVE only: Alpha, Charlie | Echo
    expect((await focus(ids.Echo, "&status=ACTIVE")).page).toBe(2);
  });

  it("ignores ids that are unknown or filtered out", async () => {
    expect((await focus("nope")).page).toBe(1);
    expect((await focus(ids.Bravo, "&status=ACTIVE&page=2")).page).toBe(2);
  });
});

describe("GET/PATCH/DELETE /api/patients/:id", () => {
  it("fetches one patient", async () => {
    const { id } = await make();
    const res = await getOne(json("GET"), ctx(id));
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(id);
  });

  it("partially updates without touching omitted fields, and can clear middle name", async () => {
    const { id } = await make();
    const res = await update(json("PATCH", { status: "ACTIVE" }), ctx(id));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ACTIVE", middleName: "Q", lastName: "Patient" });

    const cleared = await (await update(json("PATCH", { middleName: "" }), ctx(id))).json();
    expect(cleared.middleName).toBeNull();
  });

  it("validates updates", async () => {
    const { id } = await make();
    const res = await update(json("PATCH", { zip: "abc" }), ctx(id));
    expect(res.status).toBe(400);
  });

  it("deletes a patient, then 404s", async () => {
    const { id } = await make();
    expect((await remove(json("DELETE"), ctx(id))).status).toBe(204);
    expect((await getOne(json("GET"), ctx(id))).status).toBe(404);
    expect((await remove(json("DELETE"), ctx(id))).status).toBe(404);
  });

  it("404s on updating an unknown id", async () => {
    expect((await update(json("PATCH", { status: "ACTIVE" }), ctx("nope"))).status).toBe(404);
  });
});

describe("unexpected errors", () => {
  it("returns the standard error shape with a generic 500 and no internals", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.patient, "findMany").mockRejectedValueOnce(new Error("secret db detail"));

    const res = await get();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(body)).not.toContain("secret db detail");
    expect(log).toHaveBeenCalled(); // details go to the server log instead

    vi.restoreAllMocks();
  });

  it("also covers the single-patient routes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.patient, "findUnique").mockRejectedValueOnce(new Error("boom"));
    expect((await getOne(json("GET"), ctx("any"))).status).toBe(500);
    vi.restoreAllMocks();
  });
});
