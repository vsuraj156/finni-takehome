"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  PATIENT_STATUSES,
  STATUS_LABELS,
  US_STATES,
  patientInputSchema,
  type Patient,
  type PatientFormValues,
  type PatientInput,
} from "@/lib/patient-schema";
import { ApiClientError } from "@/lib/client";

const EMPTY: PatientFormValues = {
  firstName: "",
  middleName: "",
  lastName: "",
  dateOfBirth: "",
  status: "INQUIRY",
  street: "",
  street2: "",
  city: "",
  state: "" as PatientFormValues["state"],
  zip: "",
};

const input =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 aria-[invalid=true]:border-red-400";

function Field({ label, error, optional, children, className = "" }: {
  label: string; error?: string; optional?: boolean; children: React.ReactNode; className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {optional && <span className="ml-1 font-normal text-slate-400">(optional)</span>}
      </span>
      {children}
      {error && <span role="alert" className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export function PatientForm({ patient, onSubmit, onCancel }: {
  patient?: Patient;
  onSubmit: (values: PatientInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PatientFormValues, unknown, PatientInput>({
    resolver: zodResolver(patientInputSchema),
    defaultValues: patient
      ? { ...patient, middleName: patient.middleName ?? "", street2: patient.street2 ?? "", state: patient.state as PatientFormValues["state"] }
      : EMPTY,
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      if (err instanceof ApiClientError && err.fields) {
        // Surface server-side validation next to the offending inputs.
        for (const [name, message] of Object.entries(err.fields)) {
          setError(name as keyof PatientFormValues, { message });
        }
      }
      setFormError(err instanceof Error ? err.message : "Something went wrong");
    }
  });

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-6">
        <legend className="sr-only">Patient</legend>
        <Field label="First name" error={errors.firstName?.message} className="sm:col-span-2">
          <input {...register("firstName")} data-autofocus autoComplete="off" aria-invalid={!!errors.firstName} className={input} />
        </Field>
        <Field label="Middle name" optional error={errors.middleName?.message} className="sm:col-span-2">
          <input {...register("middleName")} autoComplete="off" aria-invalid={!!errors.middleName} className={input} />
        </Field>
        <Field label="Last name" error={errors.lastName?.message} className="sm:col-span-2">
          <input {...register("lastName")} autoComplete="off" aria-invalid={!!errors.lastName} className={input} />
        </Field>
        <Field label="Date of birth" error={errors.dateOfBirth?.message} className="sm:col-span-3">
          <input type="date" max={today} {...register("dateOfBirth")} aria-invalid={!!errors.dateOfBirth} className={input} />
        </Field>
        <Field label="Status" error={errors.status?.message} className="sm:col-span-3">
          <select {...register("status")} className={input}>
            {PATIENT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </Field>
      </fieldset>

      <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-6">
        <legend className="mb-2 text-sm font-semibold text-slate-900">Address</legend>
        <Field label="Street address" error={errors.street?.message} className="sm:col-span-4">
          <input {...register("street")} autoComplete="off" aria-invalid={!!errors.street} className={input} />
        </Field>
        <Field label="Apt / unit" optional error={errors.street2?.message} className="sm:col-span-2">
          <input {...register("street2")} autoComplete="off" aria-invalid={!!errors.street2} className={input} />
        </Field>
        <Field label="City" error={errors.city?.message} className="sm:col-span-3">
          <input {...register("city")} autoComplete="off" aria-invalid={!!errors.city} className={input} />
        </Field>
        <Field label="State" error={errors.state?.message} className="sm:col-span-1">
          <select {...register("state")} aria-invalid={!!errors.state} className={input}>
            <option value="">—</option>
            {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="ZIP" error={errors.zip?.message} className="sm:col-span-2">
          <input {...register("zip")} inputMode="numeric" autoComplete="off" aria-invalid={!!errors.zip} className={input} />
        </Field>
      </fieldset>

      {formError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
      )}

      <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60">
          {isSubmitting ? "Saving…" : patient ? "Save changes" : "Add patient"}
        </button>
      </div>
    </form>
  );
}
