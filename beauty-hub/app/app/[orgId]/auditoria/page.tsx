"use client";
import { useCallback, useEffect, useState } from "react";
import { useOrg } from "@/components/OrgContext";
import { Empty, Loading, Notice, PageHeader } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, errorMessage } from "@/lib/format";
import type { AuditLog } from "@/lib/types";

const TABLE_LABEL: Record<string, string> = {
  organizations: "Organização", organization_members: "Usuário", organization_invitations: "Convite",
  brands: "Marca", controller_access_grants: "Acesso da controladora", subscriptions: "Assinatura",
  member_brand_scopes: "Escopo de marcas",
};
const ACTION_LABEL: Record<string, string> = { insert: "Criação", update: "Alteração", delete: "Exclusão", brand_scope: "Escopo" };
const IGNORED = new Set(["updated_at", "created_at"]);

function changes(l: AuditLog): string {
  if (!l.old_data || !l.new_data) return "";
  return Object.keys(l.new_data)
    .filter((k) => !IGNORED.has(k) && JSON.stringify(l.old_data![k]) !== JSON.stringify(l.new_data![k]))
    .map((k) => `${k}: ${JSON.stringify(l.old_data![k])} → ${JSON.stringify(l.new_data![k])}`)
    .join("; ");
}

export default function AuditPage() {
  const o = useOrg();
  const supabase = getSupabase();
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [actors, setActors] = useState<Record<string, string>>({});
  const [table, setTable] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    let q = supabase.from("audit_logs").select("*").eq("organization_id", o.orgId).order("created_at", { ascending: false }).limit(200);
    if (table) q = q.eq("entity_table", table);
    const { data, error } = await q;
    if (error) setError(errorMessage(error));
    setLogs((data ?? []) as AuditLog[]);
    if (o.can("members", "read")) {
      const { data: m } = await supabase.rpc("get_org_members", { target_org: o.orgId });
      setActors(Object.fromEntries(((m ?? []) as { user_id: string; email: string }[]).map((x) => [x.user_id, x.email])));
    }
  }, [o, supabase, table]);
  useEffect(() => { void load(); }, [load]);

  return (
    <>
      <PageHeader eyebrow="Governança" title="Auditoria" subtitle="Últimos 200 eventos. Registros imutáveis, gravados pelo banco de dados."
        actions={<select className="field" value={table} onChange={(e) => setTable(e.target.value)} style={{ minWidth: 220 }}>
          <option value="">Todos os registros</option>
          {Object.entries(TABLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>} />
      <Notice kind="err">{error}</Notice>
      <section className="card tablewrap">
        {logs === null ? <Loading /> : logs.length === 0 ? <Empty>Nenhum evento.</Empty> : (
          <table className="table">
            <thead><tr><th>Data</th><th>Usuário</th><th>Registro</th><th>Ação</th><th>Detalhes</th></tr></thead>
            <tbody>{logs.map((l) => (
              <tr key={l.id}>
                <td className="small">{dateTime(l.created_at)}</td>
                <td className="small">{l.actor_user_id ? actors[l.actor_user_id] ?? `${l.actor_user_id.slice(0, 8)}…` : "Sistema"}</td>
                <td>{TABLE_LABEL[l.entity_table] ?? l.entity_table}</td>
                <td>{ACTION_LABEL[l.action] ?? l.action}</td>
                <td className="small mono" style={{ maxWidth: 520, wordBreak: "break-word" }}>{changes(l)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
