"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { Empty, Loading, Notice, PageHeader } from "@/components/ui";
import { ORG_TYPE_LABEL, date, errorMessage, formatCnpjSafe } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";
import type { MemberRole, WorkspaceOrg } from "@/lib/types";

type MyInvitation = { invitation_id: string; organization_name: string; role: MemberRole; expires_at: string };

export default function WorkspacePage() {
  const supabase = getSupabase();
  const router = useRouter();
  const [orgs, setOrgs] = useState<WorkspaceOrg[] | null>(null);
  const [invites, setInvites] = useState<MyInvitation[]>([]);
  const [email, setEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [{ data: auth }, ws, inv, adm] = await Promise.all([
      supabase.auth.getUser(), supabase.rpc("get_workspace"), supabase.rpc("get_my_invitations"), supabase.rpc("is_platform_admin"),
    ]);
    setEmail(auth.user?.email ?? "");
    if (ws.error) setError(ws.error.message);
    setOrgs((ws.data ?? []) as WorkspaceOrg[]);
    setInvites((inv.data ?? []) as MyInvitation[]);
    setIsAdmin(Boolean(adm.data));
  }, [supabase]);

  useEffect(() => { void load(); }, [load]);

  async function respond(id: string, accept: boolean) {
    setBusy(true); setError("");
    const { error } = await supabase.rpc("respond_invitation", { target_invitation: id, p_accept: accept });
    if (error) setError(errorMessage(error));
    await load();
    setBusy(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <main className="main" style={{ maxWidth: 1000, margin: "0 auto" }}>
      <PageHeader
        eyebrow="Beauty Hub"
        title="Suas organizações"
        subtitle={email}
        actions={<>
          {isAdmin && <Link className="btn ghost" href="/backoffice">Backoffice</Link>}
          <Link className="btn" href="/app/nova-empresa">Cadastrar organização</Link>
          <button className="btn secondary" onClick={signOut}>Sair</button>
        </>}
      />
      <Notice kind="err">{error}</Notice>
      {invites.length > 0 && (
        <section className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ marginBottom: 8 }}>Convites pendentes</h2>
          <table className="table"><tbody>
            {invites.map((i) => (
              <tr key={i.invitation_id}>
                <td><strong>{i.organization_name}</strong><div className="muted small">{ROLE_LABEL[i.role]} · expira em {date(i.expires_at)}</div></td>
                <td style={{ textAlign: "right" }}>
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                    <button className="btn small" disabled={busy} onClick={() => respond(i.invitation_id, true)}>Aceitar</button>
                    <button className="btn small ghost" disabled={busy} onClick={() => respond(i.invitation_id, false)}>Recusar</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody></table>
        </section>
      )}
      <section className="card">
        {orgs === null ? <Loading /> : orgs.length === 0 ? (
          <Empty>Você ainda não participa de nenhuma organização. Cadastre a sua empresa ou aceite um convite.</Empty>
        ) : (
          <div className="tablewrap"><table className="table">
            <thead><tr><th>Organização</th><th>Tipo</th><th>CNPJ</th><th>Acesso</th><th /></tr></thead>
            <tbody>
              {orgs.map((o) => (
                <tr key={o.organization_id}>
                  <td><strong>{o.trade_name || o.legal_name}</strong><div className="muted small">{o.legal_name}</div></td>
                  <td>{ORG_TYPE_LABEL[o.organization_type]}</td>
                  <td className="mono">{formatCnpjSafe(o.cnpj)}</td>
                  <td>{o.access_via === "controller"
                    ? <span className="pill">Controladora · {o.access_level === "manage" ? "gestão" : "leitura"}</span>
                    : ROLE_LABEL[o.role]}</td>
                  <td style={{ textAlign: "right" }}><Link className="btn small" href={`/app/${o.organization_id}`}>Abrir</Link></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </main>
  );
}
