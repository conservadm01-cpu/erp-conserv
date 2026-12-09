"use client";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { useOrg } from "@/components/OrgContext";
import { Notice, PageHeader } from "@/components/ui";
import { ChildCompanies } from "@/components/ChildCompanies";
import { Icon, type IconName } from "@/components/icons";
import { getSupabase } from "@/lib/supabase/client";
import { ORG_TYPE_LABEL, date } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";
import { LIMIT_LABEL, SUBSCRIPTION_STATUS_LABEL, TRIAL_DAYS, trialDaysLeft } from "@/lib/licensing";
import { formatCnpj } from "@/lib/validation";

type Usage = { users: number; brands: number; child_organizations: number };

export default function Overview() {
  const o = useOrg();
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    if (!o.org) return;
    const sb = getSupabase();
    const id = o.orgId;
    Promise.all([
      sb.from("organization_members").select("id", { count: "exact", head: true }).eq("organization_id", id).eq("status", "active"),
      sb.from("brands").select("id", { count: "exact", head: true }).eq("owner_organization_id", id).eq("status", "active"),
      sb.from("organizations").select("id", { count: "exact", head: true }).eq("parent_organization_id", id).neq("status", "inactive"),
    ]).then(([m, b, c]) => setUsage({ users: m.count ?? 0, brands: b.count ?? 0, child_organizations: c.count ?? 0 }));
  }, [o.org, o.orgId]);

  if (!o.org) return null;
  const sub = o.license?.subscription;
  const modules = o.license?.modules ?? [];
  const licensed = modules.filter((m) => m.has_access);
  const days = trialDaysLeft(sub?.trial_ends_at);
  const base = `/app/${o.orgId}`;
  const isController = o.org.organization_type === "controller";

  const phases = Array.from(new Set(modules.map((m) => m.phase))).sort((a, b) => a - b);
  const limits = sub?.limits ?? {};
  const meterKeys = (["users", "brands", "child_organizations"] as const).filter((k) => k in limits && (k !== "child_organizations" || isController));

  const quick: { href: string; icon: IconName; title: string; text: string; show: boolean; locked?: boolean }[] = [
    { href: `${base}/empresa`, icon: "building", title: isController ? "Controladoria e empresas" : "Dados da empresa", text: `Cadastro e dados fiscais básicos${isController ? ", empresas vinculadas" : ""}.`, show: o.can("organizations", "read") },
    { href: `${base}/marcas`, icon: "tag", title: "Marcas", text: "Identidade visual e modelo de venda de cada marca.", show: o.can("brands", "read") && o.org.organization_type !== "salon", locked: !o.hasModule("BH02") },
    { href: `${base}/usuarios`, icon: "users", title: "Usuários e permissões", text: "Convites, papéis e acesso por marca.", show: o.can("members", "read") },
  ];

  return (
    <>
      <PageHeader
        eyebrow={ORG_TYPE_LABEL[o.org.organization_type]}
        title={o.org.trade_name || o.org.legal_name}
        subtitle={<>{o.org.legal_name} · CNPJ {formatCnpj(o.org.cnpj)}</>}
        actions={<span className="pill">{o.access?.access_via === "controller" ? "Acesso pela controladora" : o.access ? ROLE_LABEL[o.access.role] : ""}</span>}
      />
      {o.access?.access_via === "controller" && (
        <Notice kind="info">
          Você está acessando esta empresa pela controladora, com permissão de {o.access.access_level === "manage" ? "gestão" : "somente leitura"}, concedida pela própria empresa.
        </Notice>
      )}

      <section className="hero" aria-label="Licença">
        <div className="pane">
          <div className="label">{sub ? SUBSCRIPTION_STATUS_LABEL[sub.status] : o.license?.source === "controller" ? "Coberto pelo contrato do grupo" : "Sem pacote ativo"}</div>
          <div className="plan">{sub?.plan_name ?? (o.license?.source === "controller" ? "Contrato da controladora" : "Nenhum pacote")}</div>
          <div className="sub">
            {sub?.status === "trialing" && <>{days} {days === 1 ? "dia restante" : "dias restantes"} · termina em {date(sub.trial_ends_at)}</>}
            {sub?.status === "active" && <>Contrato de {date(sub.contract_started_at)} a {date(sub.contract_ends_at)} · próxima cobrança {date(sub.next_billing_date)}</>}
            {!sub && o.license?.source === "none" && (o.license.trial_used
              ? "O teste gratuito desta organização já foi utilizado."
              : <>Teste gratuito de {TRIAL_DAYS} dias, sem cartão. <Link href={`${base}/licenca`}>Escolher pacote</Link></>)}
            {sub && !["trialing", "active"].includes(sub.status) && <Link href={`${base}/licenca`}>Ver situação da licença</Link>}
          </div>
          {sub?.status === "trialing" && (
            <div className="days" aria-label={`Dia ${TRIAL_DAYS - days + 1} de ${TRIAL_DAYS} do teste`}>
              {Array.from({ length: TRIAL_DAYS }, (_, i) => {
                const today = TRIAL_DAYS - days;
                return <span key={i} className={i < today ? "used" : i === today ? "today" : ""}>{i + 1}</span>;
              })}
            </div>
          )}
          <div className="sub" style={{ marginTop: 14 }}>
            {licensed.length} de {modules.length} módulos liberados · 0% de taxa sobre vendas do e-commerce
          </div>
        </div>
        <div className="pane">
          <div className="label">Uso do pacote</div>
          {meterKeys.length === 0 && <p className="sub">Os limites aparecem quando houver um pacote ativo.</p>}
          {meterKeys.map((k) => {
            const lim = limits[k];
            const used = usage?.[k] ?? 0;
            const pct = lim < 0 ? 8 : lim === 0 ? 100 : Math.min(100, (used / lim) * 100);
            return (
              <div className="meter" key={k}>
                <div className="top"><span>{LIMIT_LABEL[k]}</span><b>{usage ? used : "…"} de {lim < 0 ? "ilimitado" : lim}</b></div>
                <div className="track"><div className={`fill ${lim >= 0 && used >= lim ? "full" : ""}`} style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid cols-3">
        {quick.filter((q) => q.show).map((q) => (
          <Link key={q.href} className="card quick" href={q.href}>
            <span className="ico"><Icon name={q.icon} /></span>
            <span>
              <h3>{q.title} {q.locked && <span className="status neutral">Não licenciado</span>}</h3>
              <span className="muted small">{q.text}</span>
            </span>
          </Link>
        ))}
      </div>

      {modules.length > 0 && (
        <>
          <div className="sectionhead">
            <h2>Seus módulos no ecossistema</h2>
            <Link className="small" href={`${base}/licenca`}>Licença e módulos</Link>
          </div>
          <div className="card">
            <div className="modmap" style={{ "--cols": phases.length } as CSSProperties}>
              {phases.map((p) => (
                <div className="phase" key={p}>
                  <div className="ph">Fase {p}</div>
                  {modules.filter((m) => m.phase === p).map((m) => (
                    <div key={m.code} className={`mod ${m.is_core ? "core" : m.has_access ? "on" : ""}`} title={m.description ?? ""}>
                      <b>{m.code}</b>{m.name}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="legend">
              <span><i style={{ background: "var(--primary)" }} />Base do sistema</span>
              <span><i style={{ background: "var(--accent-bg)" }} />Liberado na sua licença</span>
              <span><i style={{ background: "var(--surface-2)" }} />Não contratado ou em desenvolvimento</span>
            </div>
          </div>
        </>
      )}

      {isController && o.access?.access_via === "member" && (
        <ChildCompanies controllerId={o.orgId} canCreate={o.can("organizations", "create")} />
      )}
    </>
  );
}
