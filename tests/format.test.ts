import { describe, expect, it } from "vitest";
import { ageInMonths, formatAddress, formatAge, formatDob, fullName } from "@/lib/format";

const now = new Date("2026-12-17T12:00:00Z");

describe("formatAge", () => {
  it("shows years from 2 onward, counting the birthday itself", () => {
    expect(formatAge("2014-03-12", { now })).toBe("12y");
    expect(formatAge("2024-12-17", { now })).toBe("2y"); // exactly 2nd birthday today
    expect(formatAge("2024-12-18", { now })).toBe("23mo"); // day before 2nd birthday
  });

  it("shows months for infants and toddlers", () => {
    expect(formatAge("2026-04-17", { now })).toBe("8mo");
    expect(formatAge("2026-11-17", { now })).toBe("1mo");
  });

  it("shows <1mo for newborns, including a birth date of today", () => {
    expect(formatAge("2026-12-17", { now })).toBe("<1mo");
    expect(formatAge("2026-11-20", { now })).toBe("<1mo");
  });

  it("has a long form", () => {
    expect(formatAge("2014-03-12", { now, long: true })).toBe("12 years old");
    expect(formatAge("2026-04-17", { now, long: true })).toBe("8 months old");
    expect(formatAge("2026-11-17", { now, long: true })).toBe("1 month old");
    expect(formatAge("2026-12-17", { now, long: true })).toBe("newborn");
  });

  it("never goes negative", () => {
    expect(ageInMonths("2030-01-01", now)).toBe(0);
  });
});

describe("display helpers", () => {
  it("formats the date of birth without a timezone shift", () => {
    expect(formatDob("2014-03-12")).toBe("Mar 12, 2014");
    expect(formatDob("2020-01-01")).toBe("Jan 1, 2020");
  });

  it("joins names, skipping a missing middle name", () => {
    expect(fullName({ firstName: "Maya", middleName: "Rose", lastName: "Alvarez" })).toBe("Maya Rose Alvarez");
    expect(fullName({ firstName: "Ethan", middleName: null, lastName: "Brooks" })).toBe("Ethan Brooks");
  });

  it("formats addresses with and without a unit", () => {
    const base = { street: "88 Harbor St", city: "Portland", state: "OR", zip: "97201" };
    expect(formatAddress({ ...base, street2: "Apt 4B" })).toBe("88 Harbor St, Apt 4B, Portland, OR 97201");
    expect(formatAddress({ ...base, street2: null })).toBe("88 Harbor St, Portland, OR 97201");
  });
});
