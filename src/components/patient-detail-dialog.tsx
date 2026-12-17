import { formatAge, formatDob, fullName } from "@/lib/format";
import type { Patient } from "@/lib/patient-schema";
import { Modal } from "./modal";
import { StatusBadge } from "./status-badge";

export function PatientDetailDialog({ patient, onClose, onEdit, onDelete }: {
  patient: Patient;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Modal title={fullName(patient)} onClose={onClose}>
      <dl className="space-y-3 text-sm">
        <Detail label="Status"><StatusBadge status={patient.status} /></Detail>
        <Detail label="Date of birth">{formatDob(patient.dateOfBirth)} ({formatAge(patient.dateOfBirth, { long: true })})</Detail>
        <Detail label="Address">
          {patient.street}{patient.street2 && <><br />{patient.street2}</>}<br />
          {patient.city}, {patient.state} {patient.zip}
        </Detail>
        <Detail label="Added">{new Date(patient.createdAt).toLocaleDateString()}</Detail>
      </dl>
      <div className="mt-6 flex justify-between border-t border-slate-200 pt-4">
        <button onClick={onDelete} className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Delete</button>
        <button onClick={onEdit} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">Edit</button>
      </div>
    </Modal>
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
