import type { Patient, PatientInput, PatientStatus } from "@/lib/patient-schema";
import type { ApiError } from "@/lib/api";

/** Error thrown for any non-2xx API response. */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiClientError("Couldn't reach the server. Check your connection and try again.", 0);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (body as ApiError | null)?.error;
    throw new ApiClientError(e?.message ?? "Something went wrong", res.status, e?.fields);
  }
  return body as T;
}

export interface ListParams {
  q?: string;
  status?: PatientStatus | "";
  sort?: string;
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  /** Return the page that contains this patient id (server overrides `page`). */
  focus?: string;
}

export interface ListResult {
  data: Patient[];
  total: number;
  page: number;
  pageSize: number;
}

export const patientsApi = {
  list(params: ListParams, signal?: AbortSignal) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
    return request<ListResult>(`/api/patients?${qs}`, { signal });
  },
  create: (input: PatientInput) =>
    request<Patient>("/api/patients", { method: "POST", body: JSON.stringify(input) }),
  update: (id: string, input: Partial<PatientInput>) =>
    request<Patient>(`/api/patients/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: string) => request<void>(`/api/patients/${id}`, { method: "DELETE" }),
};
