"use client";

import { useEffect, useState } from "react";

/**
 * Highlights a table row (via `data-patient-id`) for a few seconds and scrolls
 * it into view. `rows` is whatever data the table renders: when it changes the
 * target row may have just appeared (e.g. on another page), so we try again.
 */
export function useRowHighlight(rows: unknown, durationMs = 4000) {
  const [highlightId, setHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => setHighlightId(null), durationMs);
    return () => clearTimeout(t);
  }, [highlightId, durationMs]);

  useEffect(() => {
    if (!highlightId) return;
    const row = document.querySelector(`[data-patient-id="${highlightId}"]`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [highlightId, rows]);

  return [highlightId, setHighlightId] as const;
}
