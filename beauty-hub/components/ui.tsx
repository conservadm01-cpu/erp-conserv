"use client";
import type { ReactNode } from "react";
import type { RecordStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/format";

export function Notice({ kind = "warn", children }: { kind?: "warn" | "ok" | "err" | "info"; children: ReactNode }) {
  if (!children) return null;
  return <div className={`notice ${kind === "warn" ? "" : kind}`} role={kind === "err" ? "alert" : "status"}>{children}</div>;
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow: string; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="topbar">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {subtitle && <div className="muted">{subtitle}</div>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Field({ label, hint, children, full }: { label: string; hint?: ReactNode; children: ReactNode; full?: boolean }) {
  return (
    <div className={full ? "full" : undefined}>
      <label className="flabel">
        {label}
        {children}
      </label>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: RecordStatus }) {
  const cls = status === "active" ? "ok" : status === "pending" ? "warn" : status === "blocked" ? "err" : "neutral";
  return <span className={`status ${cls}`}>{STATUS_LABEL[status].toUpperCase()}</span>;
}

export function Modal({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2 style={{ marginBottom: 12 }}>{title}</h2>
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted" style={{ margin: 0 }}>{children}</p>;
}

export function Loading() {
  return <p className="muted">Carregando…</p>;
}
