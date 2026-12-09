"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { Empty, Notice, StatusBadge } from "./ui";
import { ORG_TYPE_LABEL, date } from "@/lib/format";
import { formatCnpj } from "@/lib/validation";
import type { OrganizationType, RecordStatus } from "@/lib/types";

type Child = {
  organization_id: string; legal_name: string; trade_name: string | null; organization_type: OrganizationType;
  cnpj: string | null; status: RecordStatus; access_level: "read" | "manage" | null; access_valid_until: string | null;
  brand_count: number | null;
};

/** Visão consolidada da controladora: empresas vinculadas e acesso concedido por cada uma. */
export function ChildCompanies({ controllerId, canCreate }: { controllerId: string; canCreate: boolean }) {
  const [rows, setRows] = useState<Child[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getSupabase().rpc("get_controller_overview", { controller_org: controllerId }).then(({ data, error }) => {
      if (error) setError(error.message);
      setRows((data ?? []) as Child[]);
    });
  }, [controllerId]);

  return (
    <section className="card">
      <div className="sectionhead" style={{ marginTop: 0 }}>
        <h2>Empresas vinculadas</h2>
        {canCreate && <Link className="btn small" href={`/app/nova-empresa?parent=${controllerId}`}>Nova empresa</Link>}
      </div>
      <Notice kind="err">{error}</Notice>
      <p className="muted small">
        A controladora só acessa os dados de uma empresa quando ela concede acesso (leitura ou gestão), com escopo e validade.
        Usuários, concessões e licença da empresa nunca são alterados pela controladora.
      </p>
      {!rows ? null : rows.length === 0 ? <Empty>Nenhuma empresa vinculada.</Empty> : (
        <div className="tablewrap"><table className="table">
          <thead><tr><th>Empresa</th><th>Tipo</th><th>CNPJ</th><th>Marcas</th><th>Acesso concedido</th><th>Status</th><th /></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.organization_id}>
              <td><strong>{c.trade_name || c.legal_name}</strong></td>
              <td>{ORG_TYPE_LABEL[c.organization_type]}</td>
              <td className="mono">{formatCnpj(c.cnpj)}</td>
              <td>{c.brand_count ?? "—"}</td>
              <td>{c.access_level
                ? <span className="status ok">{c.access_level === "manage" ? "Gestão" : "Leitura"}{c.access_valid_until ? ` até ${date(c.access_valid_until)}` : ""}</span>
                : <span className="status neutral">Sem acesso</span>}</td>
              <td><StatusBadge status={c.status} /></td>
              <td style={{ textAlign: "right" }}>{c.access_level && <Link className="btn small ghost" href={`/app/${c.organization_id}`}>Abrir</Link>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}
