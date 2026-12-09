"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useOrg } from "./OrgContext";
import { getSupabase } from "@/lib/supabase/client";
import { ORG_TYPE_LABEL } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";
import { BrandMark, Icon, type IconName } from "./icons";

type Item = { href: string; label: string; icon: IconName; show: boolean; module?: string };

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const o = useOrg();
  const path = usePathname();
  const router = useRouter();
  const base = `/app/${o.orgId}`;
  const isController = o.org?.organization_type === "controller";
  const hasParent = Boolean(o.org?.parent_organization_id);

  // Fecha o menu móvel ao navegar.
  useEffect(() => { onClose(); }, [path, onClose]);

  const gestao: Item[] = [
    { href: base, label: "Visão geral", icon: "home", show: true },
    { href: `${base}/empresa`, label: isController ? "Controladoria e empresas" : "Dados da empresa", icon: "building", show: o.can("organizations", "read"), module: "BH01" },
    { href: `${base}/marcas`, label: "Marcas", icon: "tag", show: o.can("brands", "read") && o.org?.organization_type !== "salon", module: "BH02" },
  ];
  const admin: Item[] = [
    { href: `${base}/usuarios`, label: "Usuários e permissões", icon: "users", show: o.can("members", "read") },
    { href: `${base}/controladora`, label: "Acesso da controladora", icon: "shield", show: (isController || hasParent) && o.can("controller_access", "read") },
    { href: `${base}/licenca`, label: "Licença e módulos", icon: "key", show: o.can("organizations", "read") },
    { href: `${base}/auditoria`, label: "Auditoria", icon: "list", show: o.can("audit", "read") },
  ];
  const upcoming = (o.license?.modules ?? []).filter((m) => m.phase >= 2);

  const link = (i: Item) => {
    const active = i.href === base ? path === base : path.startsWith(i.href);
    const locked = i.module && !o.hasModule(i.module);
    return (
      <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}
        className={`navitem ${active ? "active" : ""} ${locked ? "locked" : ""}`}>
        <Icon name={i.icon} />
        <span className="lbl">{i.label}</span>
        {locked && <span className="tag">Bloqueado</span>}
      </Link>
    );
  };

  async function signOut() {
    await getSupabase().auth.signOut();
    router.replace("/login");
  }

  const orgName = o.org?.trade_name || o.org?.legal_name || "…";
  const accessLabel = o.access
    ? o.access.access_via === "controller"
      ? `Controladora · ${o.access.access_level === "manage" ? "gestão" : "leitura"}`
      : ROLE_LABEL[o.access.role]
    : "";

  return (
    <>
      <div className={`scrim ${open ? "open" : ""}`} onClick={onClose} />
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Menu principal">
        <Link href="/app" className="brandmark">
          <BrandMark />
          <div><div className="logo">BEAUTY <span>HUB</span></div><div className="sublogo">Ecossistema da beleza</div></div>
        </Link>
        <Link href="/app" className="orgswitch" title="Trocar de organização">
          <span className="avatar">{orgName.slice(0, 1).toUpperCase()}</span>
          <span style={{ minWidth: 0 }}>
            <strong>{orgName}</strong>
            <small>{o.org ? ORG_TYPE_LABEL[o.org.organization_type] : ""}{accessLabel ? ` · ${accessLabel}` : ""}</small>
          </span>
          <Icon name="chevron" size={16} className="chev" />
        </Link>

        <div className="navtitle">Gestão</div>
        {gestao.filter((i) => i.show).map(link)}
        <div className="navtitle">Administração</div>
        {admin.filter((i) => i.show).map(link)}
        {o.isPlatformAdmin && (
          <Link href="/backoffice" className="navitem"><Icon name="settings" /><span className="lbl">Backoffice Beauty Hub</span></Link>
        )}

        {upcoming.length > 0 && (
          <details className="roadmap">
            <summary className="navitem">
              <Icon name="layers" />
              <span className="lbl">Próximas fases</span>
              <span className="tag">{upcoming.length}</span>
              <Icon name="chevron" size={14} className="chev" />
            </summary>
            {upcoming.map((m) => (
              <div key={m.code} className="navitem locked" title={m.description ?? ""}>
                <Icon name="lock" size={14} />
                <span className="lbl">{m.name}</span>
                <span className="tag">Fase {m.phase}</span>
              </div>
            ))}
          </details>
        )}

        <div className="spacer" />
        <div className="userbox">
          <span className="who" title={o.userEmail}>{o.userEmail}</span>
          <button className="btn small" onClick={signOut} title="Sair"><Icon name="logout" size={15} />Sair</button>
        </div>
      </aside>
    </>
  );
}

export function MobileBar({ onOpen }: { onOpen: () => void }) {
  return (
    <header className="mobilebar">
      <span className="row" style={{ gap: 8 }}><BrandMark size={24} /><span className="logo">BEAUTY <span>HUB</span></span></span>
      <button onClick={onOpen} aria-label="Abrir menu"><Icon name="menu" /></button>
    </header>
  );
}
