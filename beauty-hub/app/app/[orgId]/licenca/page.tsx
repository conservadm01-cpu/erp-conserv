"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useOrg } from "@/components/OrgContext";
import { Notice, PageHeader } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { date, errorMessage, money } from "@/lib/format";
import { LIMIT_LABEL, SUBSCRIPTION_STATUS_LABEL, TRIAL_DAYS, formatLimit, trialDaysLeft } from "@/lib/licensing";
import type { Plan } from "@/lib/types";

type PlanInfo = Plan & { modules: string[]; limits: Record<string, number> };

export default function LicensePage() {
  const o = useOrg();
  const supabase = getSupabase();
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [planCode, setPlanCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const lic = o.license;
  const sub = lic?.subscription;
  const own = lic?.source === "own";
  const canManage = Boolean(lic?.can_manage) && o.access?.access_via === "member";

  useEffect(() => {
    Promise.all([
      supabase.from("plans").select("*").order("sort_order"),
      supabase.from("plan_modules").select("plan_code,module_code"),
      supabase.from("plan_limits").select("plan_code,limit_code,limit_value"),
    ]).then(([p, pm, pl]) => {
      const list = ((p.data ?? []) as Plan[]).filter((x) => x.is_active && x.is_public).map((x) => ({
        ...x,
        modules: (pm.data ?? []).filter((m) => m.plan_code === x.code).map((m) => m.module_code as string),
        limits: Object.fromEntries((pl.data ?? []).filter((l) => l.plan_code === x.code).map((l) => [l.limit_code, l.limit_value])),
      }));
      setPlans(list);
      if (list[0]) setPlanCode((c) => c || list[0].code);
    });
  }, [supabase]);

  async function run(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setBusy(true); setMsg({ ok: "", err: "" });
    const { error } = await fn();
    setBusy(false);
    setMsg(error ? { ok: "", err: errorMessage(error) } : { ok, err: "" });
    await o.reload();
  }

  const moduleName = (code: string) => lic?.modules.find((m) => m.code === code)?.name ?? code;
  const subActive = sub && ["trialing", "active"].includes(sub.status);

  return (
    <>
      <PageHeader eyebrow="Licenciamento" title="Licença e módulos"
        subtitle={`Contrato anual com cobrança mensal · teste gratuito de ${TRIAL_DAYS} dias · sem comissão sobre vendas do e-commerce.`} />
      <Notice kind="err">{msg.err}</Notice>
      <Notice kind="ok">{msg.ok}</Notice>

      {lic?.source === "controller" && (
        <Notice kind="info">Esta empresa está coberta pelo contrato da controladora do grupo. Os módulos liberados abaixo seguem esse contrato.</Notice>
      )}

      {sub ? (
        <div className="grid">
          <div className="card"><div className="klabel">Pacote</div><div className="kvalue" style={{ fontSize: 20 }}>{sub.plan_name}</div>
            <div className="khint">{SUBSCRIPTION_STATUS_LABEL[sub.status]}</div></div>
          <div className="card"><div className="klabel">{sub.status === "trialing" ? "Fim do teste" : "Vigência do contrato"}</div>
            <div className="kvalue" style={{ fontSize: 20 }}>{sub.status === "trialing" ? date(sub.trial_ends_at) : `${date(sub.contract_started_at)} – ${date(sub.contract_ends_at)}`}</div>
            <div className="khint">{sub.status === "trialing" ? `${trialDaysLeft(sub.trial_ends_at)} dia(s) restante(s)` : `Próxima cobrança: ${date(sub.next_billing_date)}`}</div></div>
          <div className="card"><div className="klabel">Mensalidade</div><div className="kvalue">{money(sub.monthly_total)}</div>
            <div className="khint">Base {money(sub.monthly_base_price)} + avulsos</div></div>
          <div className="card"><div className="klabel">Taxa sobre vendas</div><div className="kvalue">{(Number(sub.transaction_fee_rate) * 100).toFixed(0)}%</div>
            <div className="khint">Sem comissão no e-commerce</div></div>
        </div>
      ) : lic?.source === "none" && (
        <section className="card" style={{ margin: "18px 0" }}>
          <h2 style={{ marginBottom: 6 }}>{lic.trial_used ? "Sem pacote ativo" : "Iniciar teste gratuito"}</h2>
          {lic.trial_used ? (
            <p className="muted">O teste gratuito desta organização já foi utilizado{lic.last_status ? ` (situação: ${SUBSCRIPTION_STATUS_LABEL[lic.last_status]})` : ""}. Para contratar, fale com a equipe comercial Beauty Hub.</p>
          ) : !canManage ? (
            <p className="muted">Somente o proprietário ou administrador da organização pode iniciar o teste.</p>
          ) : (
            <>
              {!o.org?.cnpj && <Notice>Cadastre o CNPJ da organização em <Link href={`/app/${o.orgId}/empresa`}>Dados da empresa</Link> antes de iniciar o teste.</Notice>}
              <div className="grid cols-2">
                {plans.map((p) => (
                  <label key={p.code} className="card" style={{ cursor: "pointer", outline: planCode === p.code ? "2px solid #87516f" : undefined }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <strong><input type="radio" name="plan" checked={planCode === p.code} onChange={() => setPlanCode(p.code)} /> {p.name}</strong>
                      <span className="pill">{p.price_approved ? `${money(p.base_monthly_price)}/mês` : "Preço em aprovação"}</span>
                    </div>
                    <p className="muted small">{p.description}</p>
                    <div className="small">{p.modules.map(moduleName).join(" · ")}</div>
                    <div className="muted small" style={{ marginTop: 6 }}>
                      {Object.entries(p.limits).map(([k, v]) => `${LIMIT_LABEL[k] ?? k}: ${formatLimit(v)}`).join(" · ")}
                    </div>
                  </label>
                ))}
              </div>
              <button className="btn" disabled={busy || !planCode || !o.org?.cnpj}
                onClick={() => run(() => supabase.rpc("start_plan_trial", { target_org: o.orgId, p_plan_code: planCode }),
                  `Teste gratuito de ${TRIAL_DAYS} dias iniciado.`)}>
                Iniciar teste gratuito de {TRIAL_DAYS} dias
              </button>
              <p className="muted small">O teste pode ser usado uma única vez por organização. Ao final, a contratação é anual com cobrança mensal.</p>
            </>
          )}
        </section>
      )}

      {sub && own && Object.keys(sub.limits).length > 0 && (
        <section className="card" style={{ marginBottom: 18 }}>
          <h3>Limites contratados</h3>
          <div className="row small">{Object.entries(sub.limits).map(([k, v]) => <span key={k} className="pill">{LIMIT_LABEL[k] ?? k}: {formatLimit(v)}</span>)}</div>
        </section>
      )}

      <div className="sectionhead"><h2>Módulos</h2><span className="pill">{lic?.modules.filter((m) => m.has_access).length ?? 0} liberado(s)</span></div>
      <div className="grid cols-3">
        {lic?.modules.map((m) => (
          <article key={m.code} className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{m.name}</strong><span className="pill">{m.code}</span>
            </div>
            <p className="muted small">{m.description}</p>
            <div className="row small">
              {m.has_access
                ? <span className="status ok">{m.is_core ? "Base do sistema" : m.source === "addon" ? "Avulso" : "No pacote"}</span>
                : <span className="status neutral">Não licenciado</span>}
              {m.status === "scheduled_cancel" && <span className="status warn">Cancelado ao fim do contrato ({date(m.ends_at)})</span>}
              <span className="muted">Fase {m.phase}{m.is_released ? "" : " · em desenvolvimento"}</span>
            </div>
            {canManage && own && subActive && !m.is_core && (
              <div style={{ marginTop: 10 }}>
                {!m.has_access && !m.is_released && <span className="muted small">Contratação avulsa após o lançamento do módulo.</span>}
                {!m.has_access && m.is_released && !m.price_approved && <span className="muted small">Preço avulso em aprovação comercial.</span>}
                {!m.has_access && m.is_released && m.price_approved && (
                  <button className="btn small secondary" disabled={busy}
                    onClick={() => window.confirm(`Contratar ${m.name} por ${money(m.monthly_price)}/mês (valor de catálogo)?`) &&
                      run(() => supabase.rpc("request_module_addon", { target_subscription: sub!.id, p_module: m.code }), `${m.name} adicionado.`)}>
                    Contratar avulso · {money(m.monthly_price)}/mês
                  </button>
                )}
                {m.source === "addon" && m.status === "active" && (
                  <button className="btn small danger" disabled={busy}
                    onClick={() => window.confirm(sub!.status === "active"
                      ? `O módulo seguirá ativo até o fim do contrato anual (${date(sub!.contract_ends_at)}). Confirmar cancelamento?`
                      : "Cancelar este módulo avulso?") &&
                      run(() => supabase.rpc("cancel_module_addon", { target_subscription: sub!.id, p_module: m.code }), "Cancelamento registrado.")}>
                    Cancelar avulso
                  </button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      <p className="muted small" style={{ marginTop: 16 }}>
        A ativação do contrato anual e a cobrança mensal dependem da integração com o gateway de pagamento (etapa seguinte); até lá, a ativação é feita pela equipe Beauty Hub no backoffice.
        Valores dos pacotes permanecem configuráveis até a aprovação comercial.
      </p>
    </>
  );
}
