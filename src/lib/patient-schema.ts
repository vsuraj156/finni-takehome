import { z } from "zod";

export const PATIENT_STATUSES = ["INQUIRY", "ONBOARDING", "ACTIVE", "CHURNED"] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

export const STATUS_LABELS: Record<PatientStatus, string> = {
  INQUIRY: "Inquiry",
  ONBOARDING: "Onboarding",
  ACTIVE: "Active",
  CHURNED: "Churned",
};

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME",
  "MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI",
  "SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
] as const;

const todayISO = () => new Date().toISOString().slice(0, 10);

const requiredText = (label: string, max = 100) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

/** Empty strings from the form are treated as "not provided". */
const optionalText = (max = 100) =>
  z
    .string()
    .trim()
    .max(max, "Too long")
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const dateOfBirthSchema = z
  .string()
  .min(1, "Date of birth is required")
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), "Not a real date")
  .refine((v) => v <= todayISO(), "Date of birth can't be in the future")
  .refine((v) => v >= "1900-01-01", "Date of birth is too far in the past");

export const patientInputSchema = z.object({
  firstName: requiredText("First name"),
  middleName: optionalText(),
  lastName: requiredText("Last name"),
  dateOfBirth: dateOfBirthSchema,
  status: z.enum(PATIENT_STATUSES),
  street: requiredText("Street address", 200),
  street2: optionalText(200),
  city: requiredText("City"),
  state: z.enum(US_STATES, { message: "Select a state" }),
  zip: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Use a 5-digit ZIP (or ZIP+4)"),
});

export const patientUpdateSchema = patientInputSchema.partial();

/** What the form edits (pre-transform). */
export type PatientFormValues = z.input<typeof patientInputSchema>;
export type PatientInput = z.output<typeof patientInputSchema>;

/** Shape returned by the API. */
export interface Patient {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  dateOfBirth: string; // YYYY-MM-DD
  status: PatientStatus;
  street: string;
  street2: string | null;
  city: string;
  state: string;
  zip: string;
  createdAt: string;
  updatedAt: string;
}
