"use client";
import { useEffect, useState } from "react";
import { useOrg } from "@/components/OrgContext";
import { Notice, PageHeader, StatusBadge } from "@/components/ui";
import { OrganizationForm, orgToForm, validateOrgForm, type OrgFormValues } from "@/components/OrganizationForm";
import { ChildCompanies } from "@/components/ChildCompanies";
import { getSupabase } from "@/lib/supabase/client";
import { ORG_TYPE_LABEL, dateTime, errorMessage } from "@/lib/format";
import { normalizeCnpj } from "@/lib/validation";

export default function CompanyPage() {
  const o = useOrg();
  const [form, setForm] = useState<OrgFormValues | null>(null);
  const [parentName, setParentName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const canEdit = o.can("organizations", "update");

  useEffect(() => { if (o.org) setForm(orgToForm(o.org)); }, [o.org]);
  useEffect(() => {
    if (!o.org?.parent_organization_id) return;
    getSupabase().from("organizations").select("legal_name,trade_name").eq("id", o.org.parent_organization_id).maybeSingle()
      .then(({ data }) => setParentName(data ? data.trade_name || data.legal_name : "Controladora (sem acesso aos dados)"));
  }, [o.org?.parent_organization_id]);

  if (!o.org || !form) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const invalid = validateOrgForm(form);
    if (invalid) { setMsg({ ok: "", err: invalid }); return; }
    setBusy(true); setMsg({ ok: "", err: "" });
    const { data, error } = await getSupabase().from("organizations").update({
      legal_name: form.legal_name.trim(),
      trade_name: form.trade_name.trim() || null,
      cnpj: form.cnpj ? normalizeCnpj(form.cnpj) : null,
      tax_regime: form.tax_regime || null,
      state_registration: form.state_registration || null,
      municipal_registration: form.municipal_registration || null,
      state: form.state || null,
      city: form.city.trim() || null,
      email: form.email.trim().toLowerCase() || null,
      phone: form.phone.trim() || null,
    }).eq("id", o.orgId).select("id");
    setBusy(false);
    if (error) setMsg({ ok: "", err: errorMessage(error) });
    else if (!data?.length) setMsg({ ok: "", err: "Alteração não permitida para o seu perfil." });
    else { setMsg({ ok: "Dados atualizados.", err: "" }); await o.reload(); }
  }

  return (
    <>
      <PageHeader
        eyebrow="BH01 · Controladoria e empresas"
        title={o.org.organization_type === "controller" ? "Controladoria" : "Dados da empresa"}
        subtitle={<>{ORG_TYPE_LABEL[o.org.organization_type]} · cadastrada em {dateTime(o.org.created_at)} · <StatusBadge status={o.org.status} /></>}
      />
      {o.org.parent_organization_id && <Notice kind="info">Empresa vinculada à controladora: <strong>{parentName}</strong>.</Notice>}
      <form className="card" onSubmit={save}>
        <fieldset disabled={!canEdit || busy} style={{ border: 0, padding: 0, margin: 0 }}>
          <OrganizationForm value={form} onChange={setForm} allowedTypes={[o.org.organization_type]} typeLocked
            cnpjLocked={Boolean(o.license?.trial_used)} />
        </fieldset>
        {o.license?.trial_used && <p className="hint">O CNPJ fica bloqueado após o início do teste/contrato. Para corrigir, contate o suporte Beauty Hub.</p>}
        <Notice kind="err">{msg.err}</Notice>
        <Notice kind="ok">{msg.ok}</Notice>
        {canEdit ? (
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
            <button className="btn" disabled={busy}>{busy ? "Salvando…" : "Salvar alterações"}</button>
          </div>
        ) : <p className="muted small">Seu perfil permite apenas visualizar estes dados.</p>}
      </form>
      {o.org.organization_type === "controller" && o.access?.access_via === "member" && (
        <div style={{ marginTop: 18 }}>
          <ChildCompanies controllerId={o.orgId} canCreate={o.can("organizations", "create")} />
        </div>
      )}
    </>
  );
}
