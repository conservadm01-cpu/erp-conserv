"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useOrg } from "@/components/OrgContext";
import { Empty, Field, Loading, Modal, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { SALES_MODEL_LABEL, errorMessage } from "@/lib/format";
import { isHexColor, isValidSlug, slugify } from "@/lib/validation";
import type { Brand, RecordStatus } from "@/lib/types";

type BrandForm = Omit<Brand, "id" | "owner_organization_id" | "created_at">;
const EMPTY: BrandForm = {
  name: "", slug: "", description: "", logo_url: "", primary_color: "#273B56", secondary_color: "#D7A9C4",
  website_url: "", default_sales_model: "mixed", status: "active",
};

function validate(f: BrandForm): string {
  if (f.name.trim().length < 2) return "Informe o nome da marca.";
  if (!isValidSlug(f.slug)) return "Identificador inválido: use letras minúsculas, números e hífens.";
  if (f.primary_color && !isHexColor(f.primary_color)) return "Cor primária inválida.";
  if (f.secondary_color && !isHexColor(f.secondary_color)) return "Cor secundária inválida.";
  if (f.logo_url && !/^https:\/\//i.test(f.logo_url)) return "O logo deve ser um endereço https://";
  if (f.website_url && !/^https?:\/\//i.test(f.website_url)) return "O site deve começar com http:// ou https://";
  return "";
}

export default function BrandsPage() {
  const o = useOrg();
  const supabase = getSupabase();
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; form: BrandForm; slugTouched: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const licensed = o.hasModule("BH02");
  const canCreate = licensed && o.can("brands", "create");
  const canUpdate = licensed && o.can("brands", "update");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("brands").select("*").eq("owner_organization_id", o.orgId).order("name");
    if (error) setError(errorMessage(error));
    setBrands((data ?? []) as Brand[]);
  }, [o.orgId, supabase]);
  useEffect(() => { void load(); }, [load]);

  const limit = o.license?.subscription?.limits?.brands;
  const activeCount = (brands ?? []).filter((b) => b.status === "active").length;

  async function save() {
    if (!editing) return;
    const f = editing.form;
    const invalid = validate(f);
    if (invalid) { setError(invalid); return; }
    setBusy(true); setError(""); setOk("");
    const payload = {
      name: f.name.trim(), slug: f.slug, description: f.description?.trim() || null, logo_url: f.logo_url?.trim() || null,
      primary_color: f.primary_color || null, secondary_color: f.secondary_color || null,
      website_url: f.website_url?.trim() || null, default_sales_model: f.default_sales_model, status: f.status,
    };
    const res = editing.id
      ? await supabase.from("brands").update(payload).eq("id", editing.id).select("id")
      : await supabase.from("brands").insert({ ...payload, owner_organization_id: o.orgId }).select("id");
    setBusy(false);
    if (res.error) { setError(errorMessage(res.error)); return; }
    if (!res.data?.length) { setError("Alteração não permitida para o seu perfil ou escopo de marcas."); return; }
    setOk(editing.id ? "Marca atualizada." : "Marca cadastrada.");
    setEditing(null);
    await load();
  }

  const setField = <K extends keyof BrandForm>(k: K, v: BrandForm[K]) => setEditing((e) => {
    if (!e) return e;
    const form = { ...e.form, [k]: v };
    if (k === "name" && !e.slugTouched && !e.id) form.slug = slugify(String(v));
    return { ...e, form, slugTouched: e.slugTouched || k === "slug" };
  });

  return (
    <>
      <PageHeader
        eyebrow="BH02 · Gestão de marcas"
        title="Marcas"
        subtitle={limit !== undefined ? `${activeCount} ativa(s) · limite contratado: ${limit < 0 ? "ilimitado" : limit}` : undefined}
        actions={canCreate && <button className="btn" onClick={() => { setError(""); setEditing({ id: null, form: { ...EMPTY }, slugTouched: false }); }}>Nova marca</button>}
      />
      {!licensed && (
        <Notice>
          O módulo BH02 não está licenciado para esta organização: as marcas existentes ficam disponíveis para consulta, mas não podem ser cadastradas ou editadas.{" "}
          {o.license?.can_manage && <Link href={`/app/${o.orgId}/licenca`}>Ver licença e módulos</Link>}
        </Notice>
      )}
      <Notice kind="ok">{ok}</Notice>
      {!editing && <Notice kind="err">{error}</Notice>}
      {brands === null ? <Loading /> : brands.length === 0 ? <div className="card"><Empty>Nenhuma marca cadastrada.</Empty></div> : (
        <div className="grid cols-3">
          {brands.map((b) => (
            <article key={b.id} className="card brandcard">
              <div className="brandband" style={{ background: `linear-gradient(120deg, ${b.primary_color || "#22324a"}, ${b.secondary_color || b.primary_color || "#22324a"})` }}>
                <span style={{ textShadow: "0 1px 2px rgba(0,0,0,.35)" }}>{b.name}</span>
              </div>
              <div className="brandbody">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="muted small mono">{b.slug}</span>
                <StatusBadge status={b.status} />
              </div>
              {b.description && <p className="muted small">{b.description}</p>}
              <div className="row small" style={{ margin: "8px 0" }}>
                <span className="swatch" style={{ background: b.primary_color ?? "transparent" }} title={b.primary_color ?? ""} />
                <span className="swatch" style={{ background: b.secondary_color ?? "transparent" }} title={b.secondary_color ?? ""} />
                <span className="pill">{SALES_MODEL_LABEL[b.default_sales_model]}</span>
              </div>
              {canUpdate && (
                <button className="btn small secondary" onClick={() => {
                  setError("");
                  setEditing({ id: b.id, slugTouched: true, form: {
                    name: b.name, slug: b.slug, description: b.description ?? "", logo_url: b.logo_url ?? "",
                    primary_color: b.primary_color ?? "", secondary_color: b.secondary_color ?? "",
                    website_url: b.website_url ?? "", default_sales_model: b.default_sales_model, status: b.status } });
                }}>Editar</button>
              )}
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? "Editar marca" : "Nova marca"} onClose={() => setEditing(null)} actions={<>
          <button className="btn ghost" onClick={() => setEditing(null)}>Cancelar</button>
          <button className="btn" disabled={busy} onClick={save}>{busy ? "Salvando…" : "Salvar"}</button>
        </>}>
          <div className="form">
            <Field label="Nome da marca"><input className="field" value={editing.form.name} onChange={(e) => setField("name", e.target.value)} maxLength={120} /></Field>
            <Field label="Identificador (URL)" hint="Usado em endereços da loja e do portal.">
              <input className="field mono" value={editing.form.slug} onChange={(e) => setField("slug", slugify(e.target.value))} />
            </Field>
            <Field label="Descrição" full><textarea className="field" rows={3} value={editing.form.description ?? ""} onChange={(e) => setField("description", e.target.value)} /></Field>
            <Field label="Cor primária">
              <div className="row"><input type="color" value={editing.form.primary_color || "#000000"} onChange={(e) => setField("primary_color", e.target.value.toUpperCase())} />
                <input className="field mono" style={{ flex: 1 }} value={editing.form.primary_color ?? ""} onChange={(e) => setField("primary_color", e.target.value)} /></div>
            </Field>
            <Field label="Cor secundária">
              <div className="row"><input type="color" value={editing.form.secondary_color || "#000000"} onChange={(e) => setField("secondary_color", e.target.value.toUpperCase())} />
                <input className="field mono" style={{ flex: 1 }} value={editing.form.secondary_color ?? ""} onChange={(e) => setField("secondary_color", e.target.value)} /></div>
            </Field>
            <Field label="Logo (URL https)"><input className="field" value={editing.form.logo_url ?? ""} onChange={(e) => setField("logo_url", e.target.value)} placeholder="https://" /></Field>
            <Field label="Site"><input className="field" value={editing.form.website_url ?? ""} onChange={(e) => setField("website_url", e.target.value)} placeholder="https://" /></Field>
            <Field label="Modelo de venda padrão">
              <select className="field" value={editing.form.default_sales_model} onChange={(e) => setField("default_sales_model", e.target.value as BrandForm["default_sales_model"])}>
                {Object.entries(SALES_MODEL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select className="field" value={editing.form.status} onChange={(e) => setField("status", e.target.value as RecordStatus)}>
                <option value="active">Ativa</option><option value="inactive">Inativa</option>
              </select>
            </Field>
          </div>
          <Notice kind="err">{error}</Notice>
        </Modal>
      )}
    </>
  );
}
