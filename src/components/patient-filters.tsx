import { PATIENT_STATUSES, STATUS_LABELS, type PatientStatus } from "@/lib/patient-schema";

const OPTIONS: [PatientStatus | "", string][] = [["", "All"], ...PATIENT_STATUSES.map((s): [PatientStatus, string] => [s, STATUS_LABELS[s]])];

export function PatientFilters({ search, onSearchChange, status, onStatusChange }: {
  search: string;
  onSearchChange: (value: string) => void;
  status: PatientStatus | "";
  onStatusChange: (value: PatientStatus | "") => void;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
      <input
        type="search"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search by name, city or ZIP…"
        aria-label="Search patients"
        className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 lg:max-w-sm"
      />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {OPTIONS.map(([value, label]) => (
          <button
            key={value || "all"}
            onClick={() => onStatusChange(value)}
            aria-pressed={status === value}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition ${status === value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
