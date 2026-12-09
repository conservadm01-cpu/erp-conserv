import { NextResponse, type NextRequest } from "next/server";
import { getAdminSupabase, getServerSupabase } from "@/lib/supabase/server";

/**
 * Envia o e-mail de convite do Supabase Auth para um convite já criado (invite_member).
 * A autorização é verificada com a sessão do próprio usuário; a chave secreta é usada
 * apenas para a chamada de envio de e-mail, que o Supabase restringe ao servidor.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { invitationId?: string };
  if (!body.invitationId || !/^[0-9a-f-]{36}$/i.test(body.invitationId)) {
    return NextResponse.json({ error: "Convite inválido." }, { status: 400 });
  }
  const supabase = await getServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data: inv } = await supabase.from("organization_invitations")
    .select("id,organization_id,email,status,expires_at").eq("id", body.invitationId).maybeSingle();
  if (!inv || inv.status !== "pending" || new Date(inv.expires_at) <= new Date()) {
    return NextResponse.json({ error: "Convite não encontrado ou não está pendente." }, { status: 404 });
  }
  const { data: allowed } = await supabase.rpc("has_direct_org_permission", {
    target_org: inv.organization_id, p_resource: "members", p_action: "create",
  });
  if (!allowed) return NextResponse.json({ error: "Sem permissão." }, { status: 403 });

  const admin = getAdminSupabase();
  if (!admin) {
    return NextResponse.json({
      sent: false, reason: "not_configured",
      message: "Envio de e-mail não configurado (SUPABASE_SECRET_KEY). Peça ao convidado para criar a conta com este e-mail e aceitar o convite em /app.",
    });
  }
  const origin = request.nextUrl.origin;
  const { error } = await admin.auth.admin.inviteUserByEmail(inv.email, { redirectTo: `${origin}/auth/callback?next=/app` });
  if (error) {
    if (/already been registered|already registered|exists/i.test(error.message)) {
      return NextResponse.json({ sent: false, reason: "existing",
        message: "Este e-mail já possui conta: o convite aparecerá para o usuário ao entrar no Beauty Hub." });
    }
    return NextResponse.json({ error: error.message }, { status: 502 });
  }
  return NextResponse.json({ sent: true, message: `Convite enviado para ${inv.email}.` });
}
