import type { Patient } from "@/lib/patient-schema";

export const fullName = (p: Pick<Patient, "firstName" | "middleName" | "lastName">) =>
  [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ");

/** `iso` is a YYYY-MM-DD calendar date; format it in UTC so it never shifts a day. */
export const formatDob = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

export const formatAddress = (p: Pick<Patient, "street" | "street2" | "city" | "state" | "zip">) =>
  `${p.street}${p.street2 ? `, ${p.street2}` : ""}, ${p.city}, ${p.state} ${p.zip}`;

/** Whole months between a YYYY-MM-DD date of birth and `now` (UTC calendar dates). */
export function ageInMonths(iso: string, now = new Date()) {
  const dob = new Date(`${iso}T00:00:00Z`);
  let months = (now.getUTCFullYear() - dob.getUTCFullYear()) * 12 + (now.getUTCMonth() - dob.getUTCMonth());
  if (now.getUTCDate() < dob.getUTCDate()) months--;
  return Math.max(0, months);
}

/**
 * Age for display. Years once past 2 (matching pediatric convention), otherwise
 * months, so a newborn reads "<1mo" instead of "0y".
 *   short: "12y" · "8mo" · "<1mo"      long: "12 years old" · "8 months old" · "newborn"
 */
export function formatAge(iso: string, { long = false, now = new Date() }: { long?: boolean; now?: Date } = {}) {
  const months = ageInMonths(iso, now);
  if (months >= 24) {
    const years = Math.floor(months / 12);
    return long ? `${years} years old` : `${years}y`;
  }
  if (months < 1) return long ? "newborn" : "<1mo";
  return long ? `${months} ${months === 1 ? "month" : "months"} old` : `${months}mo`;
}
