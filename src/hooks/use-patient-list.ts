"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { patientsApi, type ListResult } from "@/lib/client";
import type { PatientStatus } from "@/lib/patient-schema";

export type SortKey = "lastName" | "dateOfBirth" | "status" | "createdAt";
export type SortOrder = "asc" | "desc";

/**
 * Owns everything about the patient list: search/filter/sort/page state, the
 * debounced + abortable fetch against the API, and reloading after mutations.
 */
export function usePatientList(pageSize: number) {
  const [search, setSearch] = useState(""); // what's typed in the box
  const [q, setQ] = useState(""); // debounced value actually sent to the API
  const [status, setStatus] = useState<PatientStatus | "">("");
  const [sort, setSort] = useState<SortKey>("lastName");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // The query key of the last request that finished; `loading` is derived from it.
  const [settledKey, setSettledKey] = useState<string | null>(null);
  // One-shot: ask the API which page this patient is on (see `reveal`).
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
      .list({ q, status, sort, order, page, pageSize, focus }, controller.signal)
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
  }, [queryKey, q, status, sort, order, page, pageSize]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const changeStatus = useCallback((next: PatientStatus | "") => {
    setStatus(next);
    setPage(1);
  }, []);

  const toggleSort = useCallback((key: SortKey) => {
    if (sort === key) setOrder((o) => (o === "asc" ? "desc" : "asc"));
    else { setSort(key); setOrder("asc"); }
    setPage(1);
  }, [sort]);

  const clearFilters = useCallback(() => {
    // Set `q` directly too, so we don't wait out the debounce.
    setSearch(""); setQ(""); setStatus(""); setPage(1);
  }, []);

  /**
   * Reload and jump to the page containing `id` (the API computes it from the
   * current sort). Use after add/edit; pass `clearFilters` so a new row can't be
   * hidden by an active search or status filter.
   */
  const reveal = useCallback((id: string, { clearFilters: clear = false } = {}) => {
    focusRef.current = id;
    if (clear) clearFilters();
    reload();
  }, [clearFilters, reload]);

  /** Reload after a delete, stepping back a page if that emptied the last one. */
  const reloadAfterDelete = useCallback(() => {
    if (result && result.data.length === 1 && page > 1) setPage(page - 1);
    reload();
  }, [result, page, reload]);

  const total = result?.total ?? 0;

  return {
    // query state
    search, setSearch, status, changeStatus, sort, order, toggleSort, page, setPage, clearFilters,
    // data
    result, loading, error, total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    hasFilters: q !== "" || status !== "",
    // mutations' follow-ups
    reload, reveal, reloadAfterDelete,
  };
}
