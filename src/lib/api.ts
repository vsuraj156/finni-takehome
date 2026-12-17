import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { Patient as DbPatient } from "@/generated/prisma/client";
import type { Patient } from "@/lib/patient-schema";

export function serializePatient(p: DbPatient): Patient {
  return {
    ...p,
    dateOfBirth: p.dateOfBirth.toISOString().slice(0, 10),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export type ApiError = {
  error: { code: string; message: string; fields?: Record<string, string> };
};

export function errorResponse(status: number, code: string, message: string, fields?: Record<string, string>) {
  return NextResponse.json<ApiError>({ error: { code, message, fields } }, { status });
}

export function validationError(err: ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return errorResponse(400, "VALIDATION_ERROR", "Some fields are invalid", fields);
}

export async function readJson(req: Request): Promise<unknown | undefined> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
