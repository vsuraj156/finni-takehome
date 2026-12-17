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

const isPrismaNotFound = (err: unknown) => (err as { code?: string } | null)?.code === "P2025";

/** Routes with no dynamic segment take just `(req)`; dynamic ones also take `{ params }`. */
type RouteArgs<Ctx> = unknown extends Ctx ? [req: Request] : [req: Request, ctx: Ctx];

/**
 * Wrap a route handler so every failure leaves the API in its documented error
 * shape: Prisma's "record not found" becomes a 404, anything unexpected becomes
 * a generic 500 (details go to the server log, never to the client).
 */
export function handle<Ctx = unknown>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (...args: RouteArgs<Ctx>): Promise<Response> => {
    const [req, ctx] = args as [Request, Ctx];
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (isPrismaNotFound(err)) return errorResponse(404, "NOT_FOUND", "Patient not found");
      console.error(`Unhandled error in ${req.method} ${new URL(req.url).pathname}:`, err);
      return errorResponse(500, "INTERNAL_ERROR", "Something went wrong on our side. Please try again.");
    }
  };
}
