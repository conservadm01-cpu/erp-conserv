"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { Loading, Notice, PageHeader } from "@/components/ui";
import { date, errorMessage, money } from "@/lib/format";
import { LIMIT_LABEL, SUBSCRIPTION_STATUS_LABEL } from "@/lib/licensing";
import type { Plan, SubscriptionStatus } from "@/lib/types";

type Mod = { code: string; name: string; phase: number; is_core: boolean; monthly_price: number; is_active: boolean; price_approved: boolean; is_released: boolean };
type Sub = {
  id: string; organization_id: string; plan_code: string; status: SubscriptionStatus; trial_ends_at: string | null;
  contract_started_at: string | null; contract_ends_at: string | null; next_billing_date: string | null; monthly_base_price: number;
  organization: { legal_name: string; trade_name: string | null; cnpj: string | null } | null;
};
const LIMIT_CODES = ["users", "brands", "child_organizations"];

export default function Backoffice() {
  const supabase = getSupabase();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [mods, setMods] = useState<Mod[]>([]);
  const [composition, setComposition] = useState<Set<string>>(new Set());
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [subs, setSubs] = useState<Sub[]>([]);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: admin } = await supabase.rpc("is_platform_admin");
    setAllowed(Boolean(admin));
    if (!admin) return;
    const [p, m, pm, pl, s] = await Promise.all([
      supabase.from("plans").select("*").order("sort_order"),
      supabase.from("modules").select("code,name,phase,is_core,monthly_price,is_active,price_approved,is_released").order("sort_order"),
      supabase.from("plan_modules").select("plan_code,module_code"),
      supabase.from("plan_limits").select("plan_code,limit_code,limit_value"),
      supabase.from("subscriptions").select("id,organization_id,plan_code,status,trial_ends_at,contract_started_at,contract_ends_at,next_billing_date,monthly_base_price,organization:organizations(legal_name,trade_name,cnpj)")
        .order("created_at", { ascending: false }).limit(200),
    ]);
    setPlans((p.data ?? []) as Plan[]);
    setMods((m.data ?? []) as Mod[]);
    setComposition(new Set((pm.data ?? []).map((x) => `${x.plan_code}:${x.module_code}`)));
    setLimits(Object.fromEntries((pl.data ?? []).map((x) => [`${x.plan_code}:${x.limit_code}`, x.limit_value])));
    setSubs((s.data ?? []) as unknown as Sub[]);
  }, [supabase]);
  useEffect(() => { void load(); }, [load]);

  async function run(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setBusy(true); setMsg({ ok: "", err: "" });
    const { error } = await fn();
    setBusy(false);
    setMsg(error ? { ok: "", err: errorMessage(error) } : { ok, err: "" });
    await load();
  }

  if (allowed === null) return <main className="main"><Loading /></main>;
  if (!allowed) return <main className="main"><Notice kind="err">Área restrita à equipe Beauty Hub. <Link href="/app">Voltar</Link></Notice></main>;

  const setPlan = (code: string, patch: Partial<Plan>) => setPlans((ps) => ps.map((p) => (p.code === code ? { ...p, ...patch } : p)));
  const togglePM = (plan: string, mod: string, on: boolean) => run(() => on
    ? supabase.from("plan_modules").insert({ plan_code: plan, module_code: mod })
    : supabase.from("plan_modules").delete().eq("plan_code", plan).eq("module_code", mod), "Composição atualizada.");

  return (
    <main className="main">
      <PageHeader eyebrow="Plataforma" title="Backoffice Beauty Hub"
        subtitle="Catálogo comercial, pacotes, limites e contratos. Esta área não dá acesso a dados operacionais dos clientes."
        actions={<>
          <button className="btn ghost" disabled={busy} onClick={() => run(() => supabase.rpc("refresh_subscription_statuses"), "Situações atualizadas.")}>Atualizar vencimentos</button>
          <Link className="btn secondary" href="/app">Voltar</Link>
        </>} />
      <Notice>Os valores permanecem configuráveis até a aprovação comercial. Ativação paga só é permitida com “preço aprovado”. A taxa sobre vendas é fixada em 0% pelo banco.</Notice>
      <Notice kind="err">{msg.err}</Notice>
      <Notice kind="ok">{msg.ok}</Notice>

      <div className="sectionhead"><h2>Pacotes</h2></div>
      <section className="card tablewrap"><table className="table">
        <thead><tr><th>Pacote</th><th>Mensalidade base</th><th>Preço aprovado</th><th>Ativo</th><th>Público</th><th /></tr></thead>
        <tbody>{plans.map((p) => (
          <tr key={p.code}>
            <td><input className="field" value={p.name} onChange={(e) => setPlan(p.code, { name: e.target.value })} /><span className="mono small">{p.code}</span></td>
            <td><input className="field" type="number" min={0} step="0.01" value={p.base_monthly_price} onChange={(e) => setPlan(p.code, { base_monthly_price: Number(e.target.value) })} /></td>
            <td><input type="checkbox" checked={p.price_approved} onChange={(e) => setPlan(p.code, { price_approved: e.target.checked })} /></td>
            <td><input type="checkbox" checked={p.is_active} onChange={(e) => setPlan(p.code, { is_active: e.target.checked })} /></td>
            <td><input type="checkbox" checked={p.is_public} onChange={(e) => setPlan(p.code, { is_public: e.target.checked })} /></td>
            <td><button className="btn small" disabled={busy} onClick={() => run(() => supabase.from("plans").update({
              name: p.name, base_monthly_price: p.base_monthly_price, price_approved: p.price_approved, is_active: p.is_active, is_public: p.is_public,
            }).eq("code", p.code), `${p.name} salvo.`)}>Salvar</button></td>
          </tr>
        ))}</tbody>
      </table></section>

      <div className="sectionhead"><h2>Composição dos pacotes e preço avulso dos módulos</h2></div>
      <section className="card tablewrap"><table className="table">
        <thead><tr><th>Módulo</th><th>Avulso (mês)</th><th>Preço aprovado</th><th>Lançado</th>{plans.map((p) => <th key={p.code}>{p.name}</th>)}</tr></thead>
        <tbody>{mods.map((m) => (
          <tr key={m.code}>
            <td><strong>{m.code}</strong> {m.name}<div className="muted small">Fase {m.phase}{m.is_core ? " · base" : ""}</div></td>
            <td>{m.is_core ? "Incluso" : (
              <div className="row"><input className="field" style={{ width: 110 }} type="number" min={0} step="0.01" defaultValue={m.monthly_price}
                onBlur={(e) => Number(e.target.value) !== Number(m.monthly_price) &&
                  run(() => supabase.from("modules").update({ monthly_price: Number(e.target.value) }).eq("code", m.code), `Preço de ${m.code} salvo.`)} /></div>
            )}</td>
            <td>{!m.is_core && <input type="checkbox" disabled={busy} checked={m.price_approved}
              onChange={(e) => run(() => supabase.from("modules").update({ price_approved: e.target.checked }).eq("code", m.code), "Módulo atualizado.")} />}</td>
            <td>{!m.is_core && <input type="checkbox" disabled={busy} checked={m.is_released}
              onChange={(e) => run(() => supabase.from("modules").update({ is_released: e.target.checked }).eq("code", m.code), "Módulo atualizado.")} />}</td>
            {plans.map((p) => <td key={p.code}>{m.is_core ? "✓" : (
              <input type="checkbox" disabled={busy} checked={composition.has(`${p.code}:${m.code}`)} onChange={(e) => togglePM(p.code, m.code, e.target.checked)} />
            )}</td>)}
          </tr>
        ))}</tbody>
      </table></section>

      <div className="sectionhead"><h2>Limites por pacote</h2><span className="muted small">-1 = ilimitado</span></div>
      <section className="card tablewrap"><table className="table">
        <thead><tr><th>Limite</th>{plans.map((p) => <th key={p.code}>{p.name}</th>)}</tr></thead>
        <tbody>{LIMIT_CODES.map((l) => (
          <tr key={l}><td>{LIMIT_LABEL[l]}</td>{plans.map((p) => (
            <td key={p.code}><input className="field" style={{ width: 90 }} type="number" min={-1} defaultValue={limits[`${p.code}:${l}`] ?? ""}
              onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== limits[`${p.code}:${l}`] &&
                run(() => supabase.from("plan_limits").upsert({ plan_code: p.code, limit_code: l, limit_value: Number(e.target.value) }), "Limite salvo.")} /></td>
          ))}</tr>
        ))}</tbody>
      </table>
      <p className="muted small">Limites valem para novos testes/contratos. Contratos existentes mantêm os limites registrados.</p></section>

      <div className="sectionhead"><h2>Assinaturas</h2></div>
      <section className="card tablewrap"><table className="table">
        <thead><tr><th>Organização</th><th>Pacote</th><th>Situação</th><th>Teste até</th><th>Contrato</th><th>Ações</th></tr></thead>
        <tbody>{subs.map((s) => (
          <tr key={s.id}>
            <td><strong>{s.organization?.trade_name || s.organization?.legal_name}</strong><div className="muted small mono">{s.organization?.cnpj}</div></td>
            <td>{s.plan_code}<div className="muted small">{money(s.monthly_base_price)}</div></td>
            <td>{SUBSCRIPTION_STATUS_LABEL[s.status]}</td>
            <td className="small">{date(s.trial_ends_at)}</td>
            <td className="small">{s.contract_started_at ? `${date(s.contract_started_at)} – ${date(s.contract_ends_at)}` : "—"}</td>
            <td><div className="row">
              {["trialing", "expired"].includes(s.status) && <button className="btn small" disabled={busy}
                onClick={() => window.confirm("Ativar contrato anual (12 meses, cobrança mensal) a partir de hoje? Use após confirmação do pagamento/aceite.") &&
                  run(() => supabase.rpc("platform_activate_subscription", { target_subscription: s.id }), "Contrato ativado.")}>Ativar contrato</button>}
              {["active", "past_due", "suspended"].includes(s.status) && (
                <select className="field" style={{ width: 170 }} defaultValue="" disabled={busy} onChange={(e) => {
                  const status = e.target.value as SubscriptionStatus; e.target.value = "";
                  const reason = status && window.prompt(`Motivo para "${SUBSCRIPTION_STATUS_LABEL[status]}":`);
                  if (status && reason) void run(() => supabase.rpc("platform_set_subscription_status", { target_subscription: s.id, p_status: status, p_reason: reason }), "Situação alterada.");
                }}>
                  <option value="">Alterar situação…</option>
                  <option value="past_due">Pagamento pendente</option>
                  <option value="suspended">Suspender</option>
                  <option value="canceled">Cancelar</option>
                </select>
              )}
            </div></td>
          </tr>
        ))}</tbody>
      </table></section>
    </main>
  );
}
