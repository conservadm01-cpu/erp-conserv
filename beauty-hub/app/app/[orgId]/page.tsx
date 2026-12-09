"use client";
import Link from "next/link";
import { useOrg } from "@/components/OrgContext";
import { Notice, PageHeader } from "@/components/ui";
import { ChildCompanies } from "@/components/ChildCompanies";
import { ORG_TYPE_LABEL, date } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";
import { SUBSCRIPTION_STATUS_LABEL, trialDaysLeft } from "@/lib/licensing";
import { formatCnpj } from "@/lib/validation";

export default function Overview() {
  const o = useOrg();
  if (!o.org) return null;
  const sub = o.license?.subscription;
  const licensed = (o.license?.modules ?? []).filter((m) => m.has_access);
  const days = trialDaysLeft(sub?.trial_ends_at);
  const base = `/app/${o.orgId}`;

  return (
    <>
      <PageHeader
        eyebrow={ORG_TYPE_LABEL[o.org.organization_type]}
        title={o.org.trade_name || o.org.legal_name}
        subtitle={<>{o.org.legal_name} · CNPJ {formatCnpj(o.org.cnpj)}</>}
      />
      {o.access?.access_via === "controller" && (
        <Notice kind="info">
          Você está acessando esta empresa pela controladora, com permissão de {o.access.access_level === "manage" ? "gestão" : "somente leitura"}, concedida pela própria empresa.
        </Notice>
      )}
      {o.license?.source === "none" && o.license.can_manage && (
        <Notice>
          Nenhum pacote ativo. {o.license.trial_used ? "O teste gratuito desta organização já foi utilizado." : "Inicie o teste gratuito de 7 dias para liberar os módulos do pacote escolhido."}{" "}
          <Link href={`${base}/licenca`}>Ver licença e módulos</Link>
        </Notice>
      )}
      {sub?.status === "trialing" && (
        <Notice kind="info">Teste gratuito: {days} {days === 1 ? "dia restante" : "dias restantes"} (até {date(sub.trial_ends_at)}).</Notice>
      )}

      <div className="grid">
        <div className="card"><div className="klabel">Seu acesso</div><div className="kvalue" style={{ fontSize: 20 }}>
          {o.access?.access_via === "controller" ? "Controladora" : o.access ? ROLE_LABEL[o.access.role] : "—"}</div></div>
        <div className="card"><div className="klabel">Licença</div><div className="kvalue" style={{ fontSize: 20 }}>
          {sub ? SUBSCRIPTION_STATUS_LABEL[sub.status] : o.license?.source === "controller" ? "Contrato do grupo" : "Sem pacote"}</div>
          <div className="khint">{sub?.plan_name ?? ""}</div></div>
        <div className="card"><div className="klabel">Módulos liberados</div><div className="kvalue">{licensed.length}</div>
          <div className="khint">de {o.license?.modules.length ?? 0} no catálogo</div></div>
        <div className="card"><div className="klabel">Taxa sobre vendas do e-commerce</div><div className="kvalue">0%</div>
          <div className="khint">Receita do Beauty Hub é só a mensalidade</div></div>
      </div>

      <div className="grid cols-3">
        {o.can("organizations", "read") && <Link className="card" href={`${base}/empresa`} style={{ textDecoration: "none" }}>
          <h3>BH01 · {o.org.organization_type === "controller" ? "Controladoria e empresas" : "Dados da empresa"}</h3>
          <p className="muted small">Cadastro, dados fiscais básicos{o.org.organization_type === "controller" ? " e empresas vinculadas" : ""}.</p></Link>}
        {o.can("brands", "read") && o.org.organization_type !== "salon" && <Link className="card" href={`${base}/marcas`} style={{ textDecoration: "none" }}>
          <h3>BH02 · Marcas {!o.hasModule("BH02") && <span className="status neutral">NÃO LICENCIADO</span>}</h3>
          <p className="muted small">Marcas, identidade visual e modelo de venda.</p></Link>}
        {o.can("members", "read") && <Link className="card" href={`${base}/usuarios`} style={{ textDecoration: "none" }}>
          <h3>Usuários e permissões</h3>
          <p className="muted small">Convites, papéis e acesso por marca.</p></Link>}
      </div>

      {o.org.organization_type === "controller" && o.access?.access_via === "member" && (
        <ChildCompanies controllerId={o.orgId} canCreate={o.can("organizations", "create")} />
      )}
    </>
  );
}
