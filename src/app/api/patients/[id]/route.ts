import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, handle, readJson, serializePatient, validationError } from "@/lib/api";
import { patientUpdateSchema } from "@/lib/patient-schema";

type Ctx = { params: Promise<{ id: string }> };

// A missing row on update/delete throws Prisma's P2025, which `handle` turns into a 404.

// GET /api/patients/:id
export const GET = handle<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const patient = await db.patient.findUnique({ where: { id } });
  if (!patient) return errorResponse(404, "NOT_FOUND", "Patient not found");
  return NextResponse.json(serializePatient(patient));
});

// PATCH /api/patients/:id  (partial update)
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const body = await readJson(req);
  if (body === undefined) return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");

  const parsed = patientUpdateSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const { dateOfBirth, ...rest } = parsed.data;
  const updated = await db.patient.update({
    where: { id },
    data: { ...rest, ...(dateOfBirth && { dateOfBirth: new Date(`${dateOfBirth}T00:00:00Z`) }) },
  });
  return NextResponse.json(serializePatient(updated));
});

// DELETE /api/patients/:id
export const DELETE = handle<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  await db.patient.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
});
