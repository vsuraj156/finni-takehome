"use client";

import { useState } from "react";
import { ApiClientError } from "@/lib/client";
import { fullName } from "@/lib/format";
import type { Patient } from "@/lib/patient-schema";
import { Modal } from "./modal";

export function DeleteConfirmDialog({ patient, onCancel, onConfirm }: {
  patient: Patient;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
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
