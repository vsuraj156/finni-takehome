"use client";

import { useCallback, useState } from "react";
import { usePatientList } from "@/hooks/use-patient-list";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { patientsApi } from "@/lib/client";
import { fullName } from "@/lib/format";
import type { Patient } from "@/lib/patient-schema";
import { DeleteConfirmDialog } from "./delete-confirm-dialog";
import { Modal } from "./modal";
import { PatientDetailDialog } from "./patient-detail-dialog";
import { PatientFilters } from "./patient-filters";
import { PatientForm } from "./patient-form";
import { PatientTable } from "./patient-table";
import { Toast } from "./toast";

const PAGE_SIZE = 10;

type ModalState =
  | { kind: "create" }
  | { kind: "view" | "edit" | "delete"; patient: Patient }
  | null;
type ToastState = { id: number; message: string; patient?: Patient } | null;

/** The patients page: wires the list state to the table, filters, dialogs and toasts. */
export function PatientsView() {
  const list = usePatientList(PAGE_SIZE);
  const [highlightId, setHighlightId] = useRowHighlight(list.result);
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const closeModal = useCallback(() => setModal(null), []);
  const closeToast = useCallback(() => setToast(null), []);
  const showToast = (message: string, patient?: Patient) => setToast({ id: Date.now(), message, patient });

  /** After a save: follow the patient to wherever they now sort, and flash their row. */
  const showSaved = (patient: Patient, verb: string, opts?: { clearFilters?: boolean }) => {
    closeModal();
    list.reveal(patient.id, opts);
    setHighlightId(patient.id);
    showToast(`${fullName(patient)} was ${verb}`, patient);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Patients</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle(list.result?.total, list.hasFilters)}</p>
        </div>
        <button onClick={() => setModal({ kind: "create" })} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
          Add patient
        </button>
      </header>

      <PatientFilters search={list.search} onSearchChange={list.setSearch} status={list.status} onStatusChange={list.changeStatus} />

      {list.error && (
        <div role="alert" className="mb-4 flex items-center justify-between rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{list.error}</span>
          <button onClick={list.reload} className="font-medium underline">Retry</button>
        </div>
      )}

      <PatientTable
        result={list.result}
        loading={list.loading}
        highlightId={highlightId}
        sort={list.sort}
        order={list.order}
        onSort={list.toggleSort}
        page={list.page}
        totalPages={list.totalPages}
        pageSize={PAGE_SIZE}
        onPageChange={list.setPage}
        hasFilters={list.hasFilters}
        onClearFilters={list.clearFilters}
        onAdd={() => setModal({ kind: "create" })}
        onView={(patient) => setModal({ kind: "view", patient })}
        onEdit={(patient) => setModal({ kind: "edit", patient })}
      />

      {modal?.kind === "create" && (
        <Modal title="Add patient" onClose={closeModal} wide dismissOnBackdrop={false}>
          <PatientForm
            onCancel={closeModal}
            onSubmit={async (values) => {
              const created = await patientsApi.create(values);
              // Clear filters so the new patient can't be hidden by them.
              showSaved(created, "added", { clearFilters: true });
            }}
          />
        </Modal>
      )}

      {modal?.kind === "edit" && (
        <Modal title="Edit patient" onClose={closeModal} wide dismissOnBackdrop={false}>
          <PatientForm
            patient={modal.patient}
            onCancel={closeModal}
            onSubmit={async (values) => {
              // An edit can move the row (e.g. a new last name); `reveal` follows it.
              showSaved(await patientsApi.update(modal.patient.id, values), "updated");
            }}
          />
        </Modal>
      )}

      {modal?.kind === "view" && (
        <PatientDetailDialog
          patient={modal.patient}
          onClose={closeModal}
          onEdit={() => setModal({ kind: "edit", patient: modal.patient })}
          onDelete={() => setModal({ kind: "delete", patient: modal.patient })}
        />
      )}

      {modal?.kind === "delete" && (
        <DeleteConfirmDialog
          patient={modal.patient}
          onCancel={closeModal}
          onConfirm={async () => {
            await patientsApi.remove(modal.patient.id);
            closeModal();
            list.reloadAfterDelete();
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

function subtitle(total: number | undefined, hasFilters: boolean) {
  if (total === undefined) return "Loading…";
  if (hasFilters) return `${total} ${total === 1 ? "patient matches" : "patients match"} your filters`;
  return `${total} ${total === 1 ? "patient" : "patients"}`;
}
