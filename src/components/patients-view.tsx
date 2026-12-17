"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, patientsApi, type ListResult } from "@/lib/client";
import { PATIENT_STATUSES, STATUS_LABELS, type Patient, type PatientStatus } from "@/lib/patient-schema";
import { Modal } from "./modal";
import { PatientForm } from "./patient-form";
import { StatusBadge } from "./status-badge";
import { Toast } from "./toast";

const PAGE_SIZE = 10;

type SortKey = "lastName" | "dateOfBirth" | "status" | "createdAt";
type ToastState = { id: number; message: string; patient?: Patient } | null;
type ModalState =
  | { kind: "create" }
  | { kind: "view" | "edit" | "delete"; patient: Patient }
  | null;

const fullName = (p: Patient) => [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ");
const formatDob = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const formatAddress = (p: Patient) =>
  `${p.street}${p.street2 ? `, ${p.street2}` : ""}, ${p.city}, ${p.state} ${p.zip}`;

function age(iso: string) {
  const dob = new Date(`${iso}T00:00:00Z`);
  const now = new Date();
  let years = now.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday = now.getUTCMonth() < dob.getUTCMonth() || (now.getUTCMonth() === dob.getUTCMonth() && now.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) years--;
  return years;
}

export function PatientsView() {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PatientStatus | "">("");
  const [sort, setSort] = useState<SortKey>("lastName");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ListResult | null>(null);
  // The query key of the last request that finished; `loading` is derived from it.
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState<ToastState>(null);
  // Row to flash after an add/edit, and a one-shot request for the API to
  // tell us which page that row is on.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const focusRef = useRef<string | null>(null);

  // Debounce the search box so we don't hit the API on every keystroke.
  useEffect(() => {
    const next = search.trim();
    if (next === q) return;
    const t = setTimeout(() => { setQ(next); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [search, q]);

  const queryKey = JSON.stringify([q, status, sort, order, page, reloadKey]);
  const loading = settledKey !== queryKey;

  useEffect(() => {
    const controller = new AbortController();
    const focus = focusRef.current ?? undefined;
    patientsApi
      .list({ q, status, sort, order, page, pageSize: PAGE_SIZE, focus }, controller.signal)
      .then((r) => {
        setResult(r);
        setError(null);
        if (focus) {
          // Cleared only on success so StrictMode's double-run / aborts don't lose it.
          focusRef.current = null;
          if (r.page !== page) setPage(r.page);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load patients");
      })
      .finally(() => { if (!controller.signal.aborted) setSettledKey(queryKey); });
    return () => controller.abort();
  }, [queryKey, q, status, sort, order, page]);

  // Fade the highlight after a few seconds.
  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(t);
  }, [highlightId]);

  // Scroll the highlighted row into view once it's rendered (it may arrive on a later page).
  useEffect(() => {
    if (!highlightId) return;
    const row = document.querySelector(`[data-patient-id="${highlightId}"]`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [highlightId, result]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const closeModal = useCallback(() => setModal(null), []);
  const closeToast = useCallback(() => setToast(null), []);
  const showToast = (message: string, patient?: Patient) => setToast({ id: Date.now(), message, patient });

  function toggleSort(key: SortKey) {
    if (sort === key) setOrder((o) => (o === "asc" ? "desc" : "asc"));
    else { setSort(key); setOrder("asc"); }
    setPage(1);
  }

  const total = result?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = q !== "" || status !== "";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Patients</h1>
          <p className="mt-1 text-sm text-slate-500">
            {result
              ? hasFilters
                ? `${total} ${total === 1 ? "patient matches" : "patients match"} your filters`
                : `${total} ${total === 1 ? "patient" : "patients"}`
              : "Loading…"}
          </p>
        </div>
        <button onClick={() => setModal({ kind: "create" })} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
          Add patient
        </button>
      </header>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, city or ZIP…"
          aria-label="Search patients"
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 sm:max-w-sm"
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {([["", "All"], ...PATIENT_STATUSES.map((s) => [s, STATUS_LABELS[s]])] as [PatientStatus | "", string][]).map(([value, label]) => (
            <button
              key={value || "all"}
              onClick={() => { setStatus(value); setPage(1); }}
              aria-pressed={status === value}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition ${status === value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={reload} className="font-medium underline">Retry</button>
        </div>
      )}

      <div className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-opacity ${loading && result ? "opacity-60" : ""}`}>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableTh label="Name" active={sort === "lastName"} order={order} onClick={() => toggleSort("lastName")} />
                <SortableTh label="Date of birth" active={sort === "dateOfBirth"} order={order} onClick={() => toggleSort("dateOfBirth")} />
                <SortableTh label="Status" active={sort === "status"} order={order} onClick={() => toggleSort("status")} />
                <th className="hidden px-4 py-3 md:table-cell">Address</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!result && loading && Array.from({ length: 5 }, (_, i) => (
                <tr key={i}>{Array.from({ length: 5 }, (_, j) => (
                  <td key={j} className="px-4 py-4"><div className="h-4 animate-pulse rounded bg-slate-100" /></td>
                ))}</tr>
              ))}
              {result?.data.map((p) => (
                <tr key={p.id} data-patient-id={p.id} className={p.id === highlightId ? "row-highlight" : "hover:bg-slate-50/70"}>
                  <td className="px-4 py-3">
                    <button onClick={() => setModal({ kind: "view", patient: p })} className="text-left font-medium text-slate-900 hover:text-indigo-600">
                      {p.lastName}, {p.firstName}{p.middleName ? ` ${p.middleName[0]}.` : ""}
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDob(p.dateOfBirth)} <span className="text-slate-400">· {age(p.dateOfBirth)}y</span></td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="hidden max-w-xs truncate px-4 py-3 text-slate-600 md:table-cell">{formatAddress(p)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button onClick={() => setModal({ kind: "edit", patient: p })} className="rounded-md px-2 py-1 text-sm font-medium text-indigo-600 hover:bg-indigo-50">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {result && result.data.length === 0 && (
          <div className="px-6 py-14 text-center">
            <p className="font-medium text-slate-900">{hasFilters ? "No patients match your filters" : "No patients yet"}</p>
            <p className="mt-1 text-sm text-slate-500">
              {hasFilters ? "Try a different search or clear the filters." : "Add your first patient to get started."}
            </p>
            {hasFilters ? (
              <button onClick={() => { setSearch(""); setStatus(""); }} className="mt-4 text-sm font-medium text-indigo-600 hover:underline">Clear filters</button>
            ) : (
              <button onClick={() => setModal({ kind: "create" })} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">Add patient</button>
            )}
          </div>
        )}

        {result && total > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium disabled:opacity-40">Previous</button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {modal?.kind === "create" && (
        <Modal title="Add patient" onClose={closeModal} wide>
          <PatientForm
            onCancel={closeModal}
            onSubmit={async (values) => {
              const created = await patientsApi.create(values);
              closeModal();
              // Clear filters (immediately, not via the debounce) so the new patient
              // is visible, then have the API find which page they landed on.
              setSearch(""); setQ(""); setStatus(""); setPage(1);
              focusRef.current = created.id;
              setHighlightId(created.id);
              reload();
              showToast(`${fullName(created)} was added`, created);
            }}
          />
        </Modal>
      )}

      {modal?.kind === "edit" && (
        <Modal title="Edit patient" onClose={closeModal} wide>
          <PatientForm
            patient={modal.patient}
            onCancel={closeModal}
            onSubmit={async (values) => {
              const updated = await patientsApi.update(modal.patient.id, values);
              closeModal();
              // An edit can move the row (e.g. a new last name), so follow it.
              focusRef.current = updated.id;
              setHighlightId(updated.id);
              reload();
              showToast(`${fullName(updated)} was updated`, updated);
            }}
          />
        </Modal>
      )}

      {modal?.kind === "view" && (
        <Modal title={fullName(modal.patient)} onClose={closeModal}>
          <dl className="space-y-3 text-sm">
            <Detail label="Status"><StatusBadge status={modal.patient.status} /></Detail>
            <Detail label="Date of birth">{formatDob(modal.patient.dateOfBirth)} ({age(modal.patient.dateOfBirth)} years old)</Detail>
            <Detail label="Address">
              {modal.patient.street}{modal.patient.street2 && <><br />{modal.patient.street2}</>}<br />
              {modal.patient.city}, {modal.patient.state} {modal.patient.zip}
            </Detail>
            <Detail label="Added">{new Date(modal.patient.createdAt).toLocaleDateString()}</Detail>
          </dl>
          <div className="mt-6 flex justify-between border-t border-slate-200 pt-4">
            <button onClick={() => setModal({ kind: "delete", patient: modal.patient })} className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Delete</button>
            <button onClick={() => setModal({ kind: "edit", patient: modal.patient })} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">Edit</button>
          </div>
        </Modal>
      )}

      {modal?.kind === "delete" && (
        <DeleteConfirm
          patient={modal.patient}
          onCancel={closeModal}
          onConfirm={async () => {
            await patientsApi.remove(modal.patient.id);
            closeModal();
            // If that emptied the last page, step back one.
            if (result && result.data.length === 1 && page > 1) setPage(page - 1);
            reload();
            showToast(`${fullName(modal.patient)} was deleted`);
          }}
        />
      )}

      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          actionLabel={toast.patient ? "View" : undefined}
          onAction={toast.patient ? () => setModal({ kind: "view", patient: toast.patient! }) : undefined}
          onClose={closeToast}
        />
      )}
    </div>
  );
}

function SortableTh({ label, active, order, onClick }: { label: string; active: boolean; order: "asc" | "desc"; onClick: () => void }) {
  return (
    <th className="px-4 py-3" aria-sort={active ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button onClick={onClick} className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-900">
        {label}
        <span aria-hidden className={active ? "text-slate-900" : "text-slate-300"}>{active ? (order === "asc" ? "↑" : "↓") : "↕"}</span>
      </button>
    </th>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 text-slate-900">{children}</dd>
    </div>
  );
}

function DeleteConfirm({ patient, onCancel, onConfirm }: { patient: Patient; onCancel: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal title="Delete patient?" onClose={onCancel}>
      <p className="text-sm text-slate-600">
        This permanently removes <strong className="text-slate-900">{fullName(patient)}</strong>. This can&apos;t be undone.
        If they&apos;re no longer a patient, consider setting their status to Churned instead.
      </p>
      {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</button>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await onConfirm(); }
            catch (e) { setErr(e instanceof ApiClientError ? e.message : "Couldn't delete patient"); setBusy(false); }
          }}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-60"
        >
          {busy ? "Deleting…" : "Delete"}
        </button>
      </div>
    </Modal>
  );
}
