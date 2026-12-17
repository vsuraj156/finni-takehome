"use client";

import { useEffect, useState } from "react";

const DURATION_MS = 5000; // only used for the reduced-motion fallback; keep in sync with .toast-countdown in globals.css

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Success/info toast. Its border is a countdown: a green outline that shrinks
 * around the card over DURATION_MS, then the card animates out. The CSS
 * animation is the single timer (so outline and dismissal can't drift), and it
 * pauses while the toast is hovered or focused. Render with `key={id}` so each
 * new toast starts fresh. `onClose` must be referentially stable.
 */
export function Toast({ message, actionLabel, onAction, onClose }: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}) {
  const [leaving, setLeaving] = useState(false);

  // With reduced motion there are no animations (so no animationend); use a plain timer.
  useEffect(() => {
    if (!prefersReducedMotion()) return;
    const t = setTimeout(onClose, DURATION_MS);
    return () => clearTimeout(t);
  }, [onClose]);

  const dismiss = () => (prefersReducedMotion() ? onClose() : setLeaving(true));

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <div
        role="status"
        // Remove from the DOM only once the exit animation has finished.
        onAnimationEnd={(e) => { if (e.animationName === "toast-out") onClose(); }}
        className={`toast-card relative flex items-center gap-3 rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-2 text-sm shadow-lg ${leaving ? "toast-out pointer-events-none" : "toast-in pointer-events-auto"}`}
      >
        <svg aria-hidden className="pointer-events-none absolute -inset-px h-[calc(100%+2px)] w-[calc(100%+2px)] overflow-visible">
          <rect
            className="toast-countdown"
            x="0.5"
            y="0.5"
            rx="7.5"
            pathLength={100}
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="100"
            style={{ width: "calc(100% - 1px)", height: "calc(100% - 1px)" }}
            onAnimationEnd={() => setLeaving(true)}
          />
        </svg>
        <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.5l2.5 2.5 4.5-5" /></svg>
        </span>
        <span className="font-medium text-slate-900">{message}</span>
        {actionLabel && onAction && (
          <button
            onClick={() => { onAction(); onClose(); }}
            className="rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50"
          >
            {actionLabel}
          </button>
        )}
        <button onClick={dismiss} aria-label="Dismiss" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 3l8 8M11 3l-8 8" /></svg>
        </button>
      </div>
    </div>
  );
}
