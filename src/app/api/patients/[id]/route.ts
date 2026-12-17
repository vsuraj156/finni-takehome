import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, readJson, serializePatient, validationError } from "@/lib/api";
import { patientUpdateSchema } from "@/lib/patient-schema";

type Ctx = { params: Promise<{ id: string }> };

const notFound = () => errorResponse(404, "NOT_FOUND", "Patient not found");

// GET /api/patients/:id
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const patient = await db.patient.findUnique({ where: { id } });
  return patient ? NextResponse.json(serializePatient(patient)) : notFound();
}

// PATCH /api/patients/:id  (partial update)
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await readJson(req);
  if (body === undefined) return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");

  const parsed = patientUpdateSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const { dateOfBirth, ...rest } = parsed.data;
  try {
    const updated = await db.patient.update({
      where: { id },
      data: { ...rest, ...(dateOfBirth && { dateOfBirth: new Date(`${dateOfBirth}T00:00:00Z`) }) },
    });
    return NextResponse.json(serializePatient(updated));
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") return notFound();
    throw err;
  }
}

// DELETE /api/patients/:id
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    await db.patient.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") return notFound();
    throw err;
  }
}
