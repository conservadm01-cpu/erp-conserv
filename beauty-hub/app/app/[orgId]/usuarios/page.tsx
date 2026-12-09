"use client";
import { useCallback, useEffect, useState } from "react";
import { useOrg } from "@/components/OrgContext";
import { Empty, Field, Loading, Modal, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { date, errorMessage } from "@/lib/format";
import { ACTION_LABEL, RESOURCE_LABEL, ROLES, ROLE_LABEL, assignableRoles, canAssignRole } from "@/lib/permissions";
import { isEmail } from "@/lib/validation";
import type { Brand, Invitation, Member, MemberRole, PermissionAction, RecordStatus } from "@/lib/types";

type Draft = { memberId: string | null; email: string; role: MemberRole; status: RecordStatus; allBrands: boolean; brandIds: string[] };

export default function UsersPage() {
  const o = useOrg();
  const supabase = getSupabase();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [brands, setBrands] = useState<Pick<Brand, "id" | "name">[]>([]);
  const [matrix, setMatrix] = useState<{ role: MemberRole; resource: string; action: PermissionAction }[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const myRole = o.access?.access_via === "member" ? o.access.role : null;
  const canInvite = o.can("members", "create") && myRole !== null;
  const canEdit = o.can("members", "update") && myRole !== null;

  const load = useCallback(async () => {
    const [m, i, b, rp] = await Promise.all([
      supabase.rpc("get_org_members", { target_org: o.orgId }),
      supabase.from("organization_invitations").select("id,email,role,status,expires_at,created_at")
        .eq("organization_id", o.orgId).eq("status", "pending").order("created_at", { ascending: false }),
      supabase.from("brands").select("id,name").eq("owner_organization_id", o.orgId).eq("status", "active").order("name"),
      supabase.from("role_permissions").select("role,resource,action"),
    ]);
    if (m.error) setMsg({ ok: "", err: errorMessage(m.error) });
    setMembers((m.data ?? []) as Member[]);
    setInvites((i.data ?? []) as Invitation[]);
    setBrands(b.data ?? []);
    setMatrix((rp.data ?? []) as typeof matrix);
  }, [o.orgId, supabase]);
  useEffect(() => { void load(); }, [load]);

  async function sendEmail(invitationId: string) {
    const res = await fetch("/api/invitations/send", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ invitationId }),
    });
    const json = await res.json().catch(() => ({}));
    return json.error ? { ok: "", err: json.error as string } : { ok: (json.message as string) ?? "", err: "" };
  }

  async function submit() {
    if (!draft) return;
    setBusy(true); setMsg({ ok: "", err: "" });
    if (!draft.allBrands && draft.brandIds.length === 0) { setMsg({ ok: "", err: "Selecione ao menos uma marca." }); setBusy(false); return; }
    if (draft.memberId) {
      const { error } = await supabase.rpc("update_member", {
        target_member: draft.memberId, p_role: draft.role, p_status: draft.status,
        p_all_brands: draft.allBrands, p_brand_ids: draft.allBrands ? [] : draft.brandIds,
      });
      if (error) setMsg({ ok: "", err: errorMessage(error) });
      else { setMsg({ ok: "Usuário atualizado.", err: "" }); setDraft(null); }
    } else {
      if (!isEmail(draft.email)) { setMsg({ ok: "", err: "E-mail inválido." }); setBusy(false); return; }
      const { data, error } = await supabase.rpc("invite_member", {
        target_org: o.orgId, p_email: draft.email.trim(), p_role: draft.role,
        p_all_brands: draft.allBrands, p_brand_ids: draft.allBrands ? [] : draft.brandIds,
      });
      if (error) setMsg({ ok: "", err: errorMessage(error) });
      else {
        const sent = await sendEmail(data as string);
        setMsg({ ok: `Convite criado. ${sent.ok}`, err: sent.err });
        setDraft(null);
      }
    }
    setBusy(false);
    await load();
  }

  async function revoke(id: string) {
    const { error } = await supabase.rpc("revoke_invitation", { target_invitation: id });
    setMsg(error ? { ok: "", err: errorMessage(error) } : { ok: "Convite cancelado.", err: "" });
    await load();
  }

  async function removeMember(m: Member) {
    if (!window.confirm(`Remover o acesso de ${m.email}?`)) return;
    const { error } = await supabase.rpc("remove_member", { target_member: m.member_id });
    setMsg(error ? { ok: "", err: errorMessage(error) } : { ok: "Acesso removido.", err: "" });
    await load();
  }

  const brandName = (id: string) => brands.find((b) => b.id === id)?.name ?? "marca";
  const roles = assignableRoles(myRole);
  const has = (role: MemberRole, resource: string, action: PermissionAction) =>
    matrix.some((p) => p.role === role && p.resource === resource && p.action === action);
  const resources = Object.keys(RESOURCE_LABEL);

  return (
    <>
      <PageHeader
        eyebrow="BH01 · Usuários e permissões"
        title="Usuários e permissões"
        subtitle={o.license?.subscription?.limits?.users !== undefined
          ? `Limite contratado: ${o.license.subscription.limits.users < 0 ? "ilimitado" : o.license.subscription.limits.users} usuário(s), incluindo convites pendentes.` : undefined}
        actions={canInvite && <button className="btn" onClick={() => { setMsg({ ok: "", err: "" });
          setDraft({ memberId: null, email: "", role: roles[roles.length - 1] ?? "viewer", status: "active", allBrands: true, brandIds: [] }); }}>Convidar usuário</button>}
      />
      {o.access?.access_via === "controller" && <Notice kind="info">Acesso pela controladora: usuários desta empresa são somente leitura.</Notice>}
      {!draft && <Notice kind="err">{msg.err}</Notice>}
      <Notice kind="ok">{msg.ok}</Notice>

      <section className="card">
        {members === null ? <Loading /> : (
          <div className="tablewrap"><table className="table">
            <thead><tr><th>Usuário</th><th>Papel</th><th>Marcas</th><th>Status</th><th>Desde</th><th /></tr></thead>
            <tbody>{members.map((m) => {
              const manageable = canEdit && m.user_id !== o.userId && canAssignRole(myRole, m.role, m.role);
              return (
                <tr key={m.member_id}>
                  <td><strong>{m.full_name || m.email}</strong><div className="muted small">{m.email}</div></td>
                  <td>{ROLE_LABEL[m.role]}</td>
                  <td className="small">{m.all_brands ? "Todas" : m.brand_ids.map(brandName).join(", ")}</td>
                  <td><StatusBadge status={m.status} /></td>
                  <td className="small">{date(m.created_at)}</td>
                  <td style={{ textAlign: "right" }}>
                    {manageable && <div className="row" style={{ justifyContent: "flex-end" }}>
                      <button className="btn small secondary" onClick={() => { setMsg({ ok: "", err: "" });
                        setDraft({ memberId: m.member_id, email: m.email, role: m.role, status: m.status, allBrands: m.all_brands, brandIds: m.brand_ids }); }}>Editar</button>
                      {m.status === "active" && <button className="btn small danger" onClick={() => removeMember(m)}>Remover</button>}
                    </div>}
                  </td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </section>

      <div className="sectionhead"><h2>Convites pendentes</h2></div>
      <section className="card">
        {invites.length === 0 ? <Empty>Nenhum convite pendente.</Empty> : (
          <table className="table"><tbody>{invites.map((i) => (
            <tr key={i.id}>
              <td><strong>{i.email}</strong><div className="muted small">{ROLE_LABEL[i.role]} · expira em {date(i.expires_at)}</div></td>
              <td style={{ textAlign: "right" }}>{canInvite && <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn small ghost" onClick={async () => setMsg(await sendEmail(i.id))}>Reenviar e-mail</button>
                <button className="btn small danger" onClick={() => revoke(i.id)}>Cancelar</button>
              </div>}</td>
            </tr>
          ))}</tbody></table>
        )}
      </section>

      <div className="sectionhead"><h2>O que cada perfil pode fazer</h2><span className="pill">Fase 1</span></div>
      <section className="card tablewrap">
        <table className="table">
          <thead><tr><th>Perfil</th>{resources.map((r) => <th key={r}>{RESOURCE_LABEL[r]}</th>)}</tr></thead>
          <tbody>{ROLES.map((role) => (
            <tr key={role}>
              <td><strong>{ROLE_LABEL[role]}</strong></td>
              {resources.map((r) => (
                <td key={r} className="small">
                  {(Object.keys(ACTION_LABEL) as PermissionAction[]).filter((a) => has(role, r, a)).map((a) => ACTION_LABEL[a]).join(", ") || "—"}
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
        <p className="muted small">A matriz é aplicada no banco de dados (RLS e funções). Esconder botões na tela é apenas conveniência.</p>
      </section>

      {draft && (
        <Modal title={draft.memberId ? "Editar usuário" : "Convidar usuário"} onClose={() => setDraft(null)} actions={<>
          <button className="btn ghost" onClick={() => setDraft(null)}>Cancelar</button>
          <button className="btn" disabled={busy} onClick={submit}>{busy ? "Salvando…" : draft.memberId ? "Salvar" : "Enviar convite"}</button>
        </>}>
          <div className="form">
            <Field label="E-mail" full>
              <input className="field" type="email" value={draft.email} disabled={Boolean(draft.memberId)} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <Field label="Papel" hint="Você só pode atribuir papéis abaixo do seu.">
              <select className="field" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as MemberRole })}>
                {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </Field>
            {draft.memberId && <Field label="Status">
              <select className="field" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as RecordStatus })}>
                <option value="active">Ativo</option><option value="inactive">Inativo</option><option value="blocked">Bloqueado</option>
              </select>
            </Field>}
            <div className="full">
              <label className="check"><input type="checkbox" checked={draft.allBrands} onChange={(e) => setDraft({ ...draft, allBrands: e.target.checked })} />Acesso a todas as marcas da organização</label>
              {!draft.allBrands && (brands.length === 0 ? <p className="hint">Nenhuma marca ativa cadastrada.</p> : brands.map((b) => (
                <label key={b.id} className="check">
                  <input type="checkbox" checked={draft.brandIds.includes(b.id)} onChange={(e) => setDraft({ ...draft,
                    brandIds: e.target.checked ? [...draft.brandIds, b.id] : draft.brandIds.filter((x) => x !== b.id) })} />
                  {b.name}
                </label>
              )))}
            </div>
          </div>
          <Notice kind="err">{msg.err}</Notice>
        </Modal>
      )}
    </>
  );
}
