import type { SortKey, SortOrder } from "@/hooks/use-patient-list";
import type { ListResult } from "@/lib/client";
import { formatAddress, formatAge, formatDob } from "@/lib/format";
import type { Patient } from "@/lib/patient-schema";
import { StatusBadge } from "./status-badge";

export function PatientTable({
  result, loading, highlightId, sort, order, onSort,
  page, totalPages, pageSize, onPageChange,
  hasFilters, onClearFilters, onAdd, onView, onEdit,
}: {
  result: ListResult | null;
  loading: boolean;
  highlightId: string | null;
  sort: SortKey;
  order: SortOrder;
  onSort: (key: SortKey) => void;
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  onAdd: () => void;
  onView: (patient: Patient) => void;
  onEdit: (patient: Patient) => void;
}) {
  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-opacity ${loading && result ? "opacity-60" : ""}`}>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <SortableTh label="Name" active={sort === "lastName"} order={order} onClick={() => onSort("lastName")} />
              <SortableTh label="Date of birth" active={sort === "dateOfBirth"} order={order} onClick={() => onSort("dateOfBirth")} />
              <SortableTh label="Status" active={sort === "status"} order={order} onClick={() => onSort("status")} />
              <th className="hidden px-4 py-3 lg:table-cell">Address</th>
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
              // Tapping anywhere on the row opens the patient; keyboard users use the name button.
              <tr key={p.id} data-patient-id={p.id} onClick={() => onView(p)} className={`cursor-pointer ${p.id === highlightId ? "row-highlight" : "hover:bg-slate-50/70"}`}>
                <td className="px-4 py-3">
                  <button className="text-left font-medium text-slate-900 hover:text-indigo-600">
                    {p.lastName}, {p.firstName}{p.middleName ? ` ${p.middleName[0]}.` : ""}
                  </button>
                  {/* Below lg there's no room for an Address column, so it sits under the name. */}
                  <p className="text-slate-500 lg:hidden">{formatAddress(p)}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDob(p.dateOfBirth)} <span className="text-slate-400">· {formatAge(p.dateOfBirth)}</span></td>
                <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                <td className="hidden max-w-xs truncate px-4 py-3 text-slate-600 lg:table-cell">{formatAddress(p)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button onClick={(e) => { e.stopPropagation(); onEdit(p); }} className="rounded-md px-2 py-1 text-sm font-medium text-indigo-600 hover:bg-indigo-50">Edit</button>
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
            <button onClick={onClearFilters} className="mt-4 text-sm font-medium text-indigo-600 hover:underline">Clear filters</button>
          ) : (
            <button onClick={onAdd} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">Add patient</button>
          )}
        </div>
      )}

      {result && result.total > pageSize && (
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium disabled:opacity-40">Previous</button>
            <button disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

function SortableTh({ label, active, order, onClick }: { label: string; active: boolean; order: SortOrder; onClick: () => void }) {
  return (
    <th className="px-4 py-3" aria-sort={active ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button onClick={onClick} className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-900">
        {label}
        <span aria-hidden className={active ? "text-slate-900" : "text-slate-300"}>{active ? (order === "asc" ? "↑" : "↓") : "↕"}</span>
      </button>
    </th>
  );
}
