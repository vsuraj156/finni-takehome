import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { errorResponse, handle, readJson, serializePatient, validationError } from "@/lib/api";
import { PATIENT_STATUSES, patientInputSchema } from "@/lib/patient-schema";

const SORT_FIELDS = ["lastName", "firstName", "dateOfBirth", "status", "createdAt"] as const;

const listQuerySchema = z.object({
  q: z.string().trim().optional(),
  status: z.enum(PATIENT_STATUSES).optional(),
  sort: z.enum(SORT_FIELDS).default("lastName"),
  order: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  // If set, return the page that contains this patient (overrides `page`).
  focus: z.string().min(1).optional(),
});

// GET /api/patients?q=&status=&sort=&order=&page=&pageSize=&focus=
export const GET = handle(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = listQuerySchema.safeParse(params);
  if (!parsed.success) return validationError(parsed.error);
  const { q, status, sort, order, pageSize, focus } = parsed.data;
  let page = parsed.data.page;

  const where: Prisma.PatientWhereInput = {};
  if (status) where.status = status;
  if (q) {
    // Every search word must match at least one name/address field.
    where.AND = q.split(/\s+/).map((term) => ({
      OR: [
        { firstName: { contains: term } },
        { middleName: { contains: term } },
        { lastName: { contains: term } },
        { city: { contains: term } },
        { zip: { contains: term } },
      ],
    }));
  }

  if (focus) {
    // Rank = how many matching rows sort before the target, using the same
    // (sort field, id) ordering as the query below. Unknown/filtered-out ids
    // are ignored and the requested page is used.
    const target = await db.patient.findFirst({ where: { AND: [where, { id: focus }] } });
    if (target) {
      const value = target[sort];
      const before = await db.patient.count({
        where: {
          AND: [
            where,
            {
              OR: [
                { [sort]: { [order === "asc" ? "lt" : "gt"]: value } },
                { [sort]: value, id: { lt: target.id } },
              ],
            },
          ],
        },
      });
      page = Math.floor(before / pageSize) + 1;
    }
  }

  const [total, rows] = await Promise.all([
    db.patient.count({ where }),
    db.patient.findMany({
      where,
      // Secondary sort keeps pagination stable when the primary key ties.
      orderBy: [{ [sort]: order }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return NextResponse.json({ data: rows.map(serializePatient), total, page, pageSize });
});

// POST /api/patients
export const POST = handle(async (req) => {
  const body = await readJson(req);
  if (body === undefined) return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");

  const parsed = patientInputSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const { dateOfBirth, ...rest } = parsed.data;
  const created = await db.patient.create({
    data: { ...rest, dateOfBirth: new Date(`${dateOfBirth}T00:00:00Z`) },
  });
  return NextResponse.json(serializePatient(created), { status: 201 });
});
