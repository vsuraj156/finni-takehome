import { describe, expect, it } from "vitest";
import { dateOfBirthSchema, patientInputSchema, patientUpdateSchema } from "@/lib/patient-schema";

const valid = {
  firstName: "Maya",
  lastName: "Alvarez",
  dateOfBirth: "2014-03-12",
  status: "ACTIVE",
  street: "412 Maple Ave",
  city: "Austin",
  state: "TX",
  zip: "78701",
};

/** First error message for a field, or undefined if it passed. */
const errorFor = (input: unknown, field: string) => {
  const result = patientInputSchema.safeParse(input);
  return result.success ? undefined : result.error.issues.find((i) => i.path[0] === field)?.message;
};

const isoOffsetFromToday = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

describe("patientInputSchema", () => {
  it("accepts a minimal patient and nulls the optional fields", () => {
    const result = patientInputSchema.parse(valid);
    expect(result.middleName).toBeNull();
    expect(result.street2).toBeNull();
  });

  it("trims whitespace and treats blank optional fields as null", () => {
    const result = patientInputSchema.parse({ ...valid, firstName: "  Maya ", middleName: "   ", street2: "" });
    expect(result.firstName).toBe("Maya");
    expect(result.middleName).toBeNull();
    expect(result.street2).toBeNull();
  });

  it.each(["firstName", "lastName", "street", "city"])("requires %s (and rejects whitespace-only)", (field) => {
    expect(errorFor({ ...valid, [field]: "" }, field)).toMatch(/required/i);
    expect(errorFor({ ...valid, [field]: "   " }, field)).toMatch(/required/i);
    expect(errorFor({ ...valid, [field]: undefined }, field)).toBeTruthy();
  });

  it("caps field lengths", () => {
    expect(errorFor({ ...valid, firstName: "a".repeat(101) }, "firstName")).toMatch(/too long/i);
    expect(errorFor({ ...valid, street: "a".repeat(201) }, "street")).toMatch(/too long/i);
  });

  it("only allows the four statuses", () => {
    for (const status of ["INQUIRY", "ONBOARDING", "ACTIVE", "CHURNED"]) {
      expect(patientInputSchema.safeParse({ ...valid, status }).success).toBe(true);
    }
    expect(errorFor({ ...valid, status: "Active" }, "status")).toBeTruthy(); // case-sensitive enum
    expect(errorFor({ ...valid, status: "PENDING" }, "status")).toBeTruthy();
  });

  it("accepts 5-digit and ZIP+4 codes only", () => {
    expect(patientInputSchema.safeParse({ ...valid, zip: "78701-1234" }).success).toBe(true);
    for (const zip of ["", "1234", "123456", "7870A", "78701-12", "78701 1234"]) {
      expect(errorFor({ ...valid, zip }, "zip")).toBeTruthy();
    }
  });

  it("only accepts two-letter US state codes", () => {
    expect(patientInputSchema.safeParse({ ...valid, state: "DC" }).success).toBe(true);
    expect(errorFor({ ...valid, state: "ZZ" }, "state")).toBe("Select a state");
    expect(errorFor({ ...valid, state: "" }, "state")).toBe("Select a state");
    expect(errorFor({ ...valid, state: "tx" }, "state")).toBeTruthy();
  });
});

describe("dateOfBirthSchema", () => {
  const ok = (v: string) => dateOfBirthSchema.safeParse(v).success;
  const message = (v: string) => {
    const r = dateOfBirthSchema.safeParse(v);
    return r.success ? undefined : r.error.issues[0].message;
  };

  it("accepts real dates, including leap days", () => {
    expect(ok("2014-03-12")).toBe(true);
    expect(ok("2016-02-29")).toBe(true);
    expect(ok("1900-01-01")).toBe(true);
  });

  it("rejects impossible calendar dates", () => {
    expect(message("2015-02-29")).toBe("Not a real date");
    expect(message("2015-02-31")).toBe("Not a real date");
    expect(message("2015-13-01")).toBe("Not a real date");
    expect(message("2015-04-31")).toBe("Not a real date");
  });

  it("rejects malformed input", () => {
    expect(message("")).toBe("Date of birth is required");
    expect(message("03/12/2014")).toBe("Use YYYY-MM-DD");
    expect(message("2014-3-12")).toBe("Use YYYY-MM-DD");
    expect(message("2014-03-12T00:00:00Z")).toBe("Use YYYY-MM-DD");
  });

  it("allows today but not the future", () => {
    expect(ok(isoOffsetFromToday(0))).toBe(true);
    expect(message(isoOffsetFromToday(1))).toBe("Date of birth can't be in the future");
    expect(message("2999-01-01")).toBe("Date of birth can't be in the future");
  });

  it("rejects dates before 1900", () => {
    expect(message("1899-12-31")).toBe("Date of birth is too far in the past");
  });
});

describe("patientUpdateSchema (PATCH)", () => {
  it("accepts any subset of fields and leaves omitted ones out", () => {
    expect(patientUpdateSchema.parse({})).toEqual({});
    expect(patientUpdateSchema.parse({ status: "CHURNED" })).toEqual({ status: "CHURNED" });
  });

  it("omitted optional fields are untouched, but an empty string clears them", () => {
    expect("middleName" in patientUpdateSchema.parse({ firstName: "A" })).toBe(false);
    expect(patientUpdateSchema.parse({ middleName: "" }).middleName).toBeNull();
    expect(patientUpdateSchema.parse({ street2: "   " }).street2).toBeNull();
  });

  it("still validates the fields it is given", () => {
    expect(patientUpdateSchema.safeParse({ zip: "abc" }).success).toBe(false);
    expect(patientUpdateSchema.safeParse({ firstName: "" }).success).toBe(false);
    expect(patientUpdateSchema.safeParse({ dateOfBirth: "2999-01-01" }).success).toBe(false);
  });

  it("ignores unknown keys instead of passing them to the database", () => {
    const result = patientUpdateSchema.parse({ status: "ACTIVE", id: "hacked", createdAt: "2000-01-01" });
    expect(result).toEqual({ status: "ACTIVE" });
  });
});
