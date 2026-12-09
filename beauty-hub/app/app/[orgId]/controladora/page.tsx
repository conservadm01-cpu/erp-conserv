"use client";
import { useCallback, useEffect, useState } from "react";
import { useOrg } from "@/components/OrgContext";
import { ChildCompanies } from "@/components/ChildCompanies";
import { Empty, Field, Notice, PageHeader } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { date, dateTime, errorMessage } from "@/lib/format";
import { RESOURCE_LABEL } from "@/lib/permissions";
import type { ControllerGrant } from "@/lib/types";

export default function ControllerAccessPage() {
  const o = useOrg();
  const supabase = getSupabase();
  const isController = o.org?.organization_type === "controller";
  const [grants, setGrants] = useState<ControllerGrant[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [level, setLevel] = useState<"read" | "manage">("read");
  const [allResources, setAllResources] = useState(true);
  const [resources, setResources] = useState<string[]>(["organizations", "brands"]);
  const [validUntil, setValidUntil] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const canGrant = o.access?.access_via === "member" && o.can("controller_access", "create");
  const canRevoke = o.access?.access_via === "member" && o.can("controller_access", "delete");

  const load = useCallback(async () => {
    const col = isController ? "controller_organization_id" : "target_organization_id";
    const { data, error } = await supabase.from("controller_access_grants").select("*").eq(col, o.orgId).order("created_at", { ascending: false });
    if (error) setMsg({ ok: "", err: errorMessage(error) });
    const rows = (data ?? []) as ControllerGrant[];
    setGrants(rows);
    const ids = [...new Set(rows.flatMap((g) => [g.controller_organization_id, g.target_organization_id]))];
    if (ids.length) {
      const { data: orgs } = await supabase.from("organizations").select("id,legal_name,trade_name").in("id", ids);
      setNames(Object.fromEntries((orgs ?? []).map((x) => [x.id, x.trade_name || x.legal_name])));
    }
  }, [isController, o.orgId, supabase]);
  useEffect(() => { void load(); }, [load]);

  async function grant(e: React.FormEvent) {
    e.preventDefault();
    if (!allResources && resources.length === 0) { setMsg({ ok: "", err: "Selecione ao menos um recurso." }); return; }
    setBusy(true); setMsg({ ok: "", err: "" });
    const { error } = await supabase.rpc("grant_controller_access", {
      target_org: o.orgId, p_access_level: level, p_resources: allResources ? null : resources,
      p_valid_until: validUntil ? new Date(`${validUntil}T23:59:59`).toISOString() : null, p_reason: reason || null,
    });
    setBusy(false);
    setMsg(error ? { ok: "", err: errorMessage(error) } : { ok: "Acesso concedido à controladora.", err: "" });
    await load();
  }

  async function revoke(id: string) {
    if (!window.confirm("Revogar este acesso?")) return;
    const { error } = await supabase.rpc("revoke_controller_access", { target_grant: id });
    setMsg(error ? { ok: "", err: errorMessage(error) } : { ok: "Acesso revogado.", err: "" });
    await load();
  }

  const isLive = (g: ControllerGrant) => g.status === "active" && (!g.valid_until || new Date(g.valid_until) > new Date());
  const active = grants.find(isLive);

  return (
    <>
      <PageHeader
        eyebrow="BH01 · Governança"
        title="Acesso da controladora"
        subtitle={isController
          ? "Acessos que as empresas vinculadas concederam a esta controladora."
          : "Defina se — e como — a controladora do grupo pode consultar ou gerir os dados desta empresa."}
      />
      <Notice kind="info">
        A controladora não tem acesso automático. Cada empresa concede leitura ou gestão, pode limitar a recursos específicos e definir validade.
        Mesmo com gestão, a controladora não altera usuários, concessões ou a licença da empresa. Toda concessão é registrada na auditoria.
      </Notice>
      <Notice kind="err">{msg.err}</Notice>
      <Notice kind="ok">{msg.ok}</Notice>

      {!isController && (
        <section className="card" style={{ marginBottom: 18 }}>
          <h2 style={{ marginBottom: 8 }}>Situação atual</h2>
          {active
            ? <p className="muted">Controladora <strong>{names[active.controller_organization_id] ?? ""}</strong> com acesso de <strong>{active.access_level === "manage" ? "gestão" : "leitura"}</strong>
                {active.resources ? <> aos recursos: {active.resources.map((r) => RESOURCE_LABEL[r] ?? r).join(", ")}</> : " a todos os recursos"}
                {active.valid_until ? <>, válido até {date(active.valid_until)}</> : ", sem prazo"}.</p>
            : <p className="muted">A controladora não tem acesso aos dados desta empresa.</p>}
          {canGrant && (
            <form onSubmit={grant} className="form" style={{ marginTop: 10 }}>
              <Field label="Nível de acesso">
                <select className="field" value={level} onChange={(e) => setLevel(e.target.value as "read" | "manage")}>
                  <option value="read">Leitura (consulta e consolidação)</option>
                  <option value="manage">Gestão (pode editar dados operacionais)</option>
                </select>
              </Field>
              <Field label="Válido até (opcional)"><input type="date" className="field" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></Field>
              <div className="full">
                <label className="check"><input type="checkbox" checked={allResources} onChange={(e) => setAllResources(e.target.checked)} />Todos os recursos (inclusive módulos das próximas fases)</label>
                {!allResources && Object.entries(RESOURCE_LABEL).map(([code, label]) => (
                  <label key={code} className="check"><input type="checkbox" checked={resources.includes(code)}
                    onChange={(e) => setResources(e.target.checked ? [...resources, code] : resources.filter((r) => r !== code))} />{label}</label>
                ))}
              </div>
              <Field label="Motivo / referência" full><input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: consolidação gerencial do grupo" /></Field>
              <div className="full row" style={{ justifyContent: "flex-end" }}>
                <button className="btn" disabled={busy}>{active ? "Substituir concessão" : "Conceder acesso"}</button>
              </div>
            </form>
          )}
        </section>
      )}

      {isController && o.access?.access_via === "member" && <ChildCompanies controllerId={o.orgId} canCreate={o.can("organizations", "create")} />}

      <div className="sectionhead"><h2>Histórico de concessões</h2></div>
      <section className="card tablewrap">
        {grants.length === 0 ? <Empty>Nenhuma concessão registrada.</Empty> : (
          <table className="table">
            <thead><tr><th>{isController ? "Empresa" : "Controladora"}</th><th>Nível</th><th>Recursos</th><th>Validade</th><th>Situação</th><th>Criada em</th><th /></tr></thead>
            <tbody>{grants.map((g) => (
              <tr key={g.id}>
                <td>{names[isController ? g.target_organization_id : g.controller_organization_id] ?? "—"}</td>
                <td>{g.access_level === "manage" ? "Gestão" : "Leitura"}</td>
                <td className="small">{g.resources ? g.resources.map((r) => RESOURCE_LABEL[r] ?? r).join(", ") : "Todos"}</td>
                <td className="small">{g.valid_until ? date(g.valid_until) : "Sem prazo"}</td>
                <td>{isLive(g) ? <span className="status ok">Ativa</span> : <span className="status neutral">{g.status === "revoked" ? "Revogada" : "Expirada"}</span>}</td>
                <td className="small">{dateTime(g.created_at)}</td>
                <td style={{ textAlign: "right" }}>{canRevoke && g.status === "active" && <button className="btn small danger" onClick={() => revoke(g.id)}>Revogar</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
