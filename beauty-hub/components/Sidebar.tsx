"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useOrg } from "./OrgContext";
import { getSupabase } from "@/lib/supabase/client";
import { ORG_TYPE_LABEL } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";

type Item = { href: string; label: string; show: boolean; module?: string };

export function Sidebar() {
  const o = useOrg();
  const path = usePathname();
  const router = useRouter();
  const base = `/app/${o.orgId}`;
  const isController = o.org?.organization_type === "controller";
  const hasParent = Boolean(o.org?.parent_organization_id);

  const gestao: Item[] = [
    { href: base, label: "Visão geral", show: true },
    { href: `${base}/empresa`, label: isController ? "Controladoria e empresas" : "Dados da empresa", show: o.can("organizations", "read"), module: "BH01" },
    { href: `${base}/marcas`, label: "Marcas", show: o.can("brands", "read") && o.org?.organization_type !== "salon", module: "BH02" },
  ];
  const admin: Item[] = [
    { href: `${base}/usuarios`, label: "Usuários e permissões", show: o.can("members", "read") },
    { href: `${base}/controladora`, label: "Acesso da controladora", show: (isController || hasParent) && o.can("controller_access", "read") },
    { href: `${base}/licenca`, label: "Licença e módulos", show: o.can("organizations", "read") },
    { href: `${base}/auditoria`, label: "Auditoria", show: o.can("audit", "read") },
  ];
  const upcoming = (o.license?.modules ?? []).filter((m) => m.phase >= 2);

  const link = (i: Item) => {
    const active = i.href === base ? path === base : path.startsWith(i.href);
    const locked = i.module && !o.hasModule(i.module);
    return (
      <Link key={i.href} href={i.href} className={`navitem ${active ? "active" : ""} ${locked ? "locked" : ""}`}>
        {i.label}
        {locked && <span className="tag">BLOQUEADO</span>}
      </Link>
    );
  };

  async function signOut() {
    await getSupabase().auth.signOut();
    router.replace("/login");
  }

  return (
    <aside className="sidebar">
      <div className="logo">BEAUTY <span>HUB</span></div>
      <div className="sublogo">ECOSSISTEMA DA BELEZA</div>
      <Link href="/app" className="orgswitch" title="Trocar de organização">
        <strong>{o.org?.trade_name || o.org?.legal_name || "…"}</strong>
        <small>
          {o.org ? ORG_TYPE_LABEL[o.org.organization_type] : ""}
          {o.access ? ` · ${o.access.access_via === "controller" ? `Controladora (${o.access.access_level === "manage" ? "gestão" : "leitura"})` : ROLE_LABEL[o.access.role]}` : ""}
        </small>
      </Link>
      <div className="navtitle">GESTÃO</div>
      {gestao.filter((i) => i.show).map(link)}
      <div className="navtitle">ADMINISTRAÇÃO</div>
      {admin.filter((i) => i.show).map(link)}
      {o.isPlatformAdmin && <Link href="/backoffice" className="navitem">Backoffice Beauty Hub</Link>}
      <div className="navtitle">PRÓXIMAS FASES</div>
      {upcoming.map((m) => (
        <div key={m.code} className="navitem locked" title={m.description ?? ""}>
          {m.name}
          <span className="tag">FASE {m.phase}</span>
        </div>
      ))}
      <div className="spacer" />
      <div className="userbox">
        <div>{o.userEmail}</div>
        <button className="btn small ghost" style={{ marginTop: 8, color: "#d9e0ea" }} onClick={signOut}>Sair</button>
      </div>
    </aside>
  );
}
